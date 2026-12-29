/**
 * Institutional Trading Terminal // Price engine
 * Reads price the way the ICT lessons teach it: time first, then liquidity, then the shift, then the gap.
 *
 * How it stays honest
 *  - Candles are pushed in one by one. The engine never sees a later candle, so it cannot look ahead,
 *    and a finished signal can never change afterwards.
 *  - Only CLOSED candles are pushed. A candle that is still moving never makes a signal.
 *  - BUY and SELL run through the same code. The SELL side reads the price upside down,
 *    so both sides always follow exactly the same rules.
 *  - Every price level comes from the exact candle that defines it. If that candle is missing, the level is empty.
 *
 * There are no indicators in this file. The daily plan (trend_engine.js) uses averages and is labelled "not ICT".
 */
(function (root) {
  'use strict';

  const MIN = 6e4, HOUR = 36e5, DAY = 864e5, M15 = 15 * MIN;
  const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const pad = (n) => (n < 10 ? '0' : '') + n;
  const hm = (m) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;

  /* ================================================================== 1. New York time */

  /* US clocks: forward on the 2nd Sunday of March, back on the 1st Sunday of November */
  const dst = new Map();
  function dstRange(y) {
    let r = dst.get(y);
    if (!r) {
      const mar = new Date(Date.UTC(y, 2, 1)).getUTCDay(), nov = new Date(Date.UTC(y, 10, 1)).getUTCDay();
      r = [Date.UTC(y, 2, 8 + ((7 - mar) % 7), 7), Date.UTC(y, 10, 1 + ((7 - nov) % 7), 6)];
      dst.set(y, r);
    }
    return r;
  }
  function nyOffset(ms) {
    const r = dstRange(new Date(ms).getUTCFullYear());
    return ms >= r[0] && ms < r[1] ? -4 * HOUR : -5 * HOUR;
  }
  const nyDay = (ms) => Math.floor((ms + nyOffset(ms)) / DAY);
  function nyMins(ms) { const l = ms + nyOffset(ms); return Math.floor((l - Math.floor(l / DAY) * DAY) / MIN); }
  /* the moment (UTC ms) of a New York clock time on a New York day */
  function nyAt(day, mins) { const g = day * DAY + mins * MIN; return g - nyOffset(g + 5 * HOUR); }
  function ny(ms) {
    const l = ms + nyOffset(ms), day = Math.floor(l / DAY), sec = Math.floor((l - day * DAY) / 1000);
    const mins = Math.floor(sec / 60), wd = (((day + 4) % 7) + 7) % 7;
    return { day, mins, wd, weekday: WD[wd], hour: Math.floor(mins / 60), minute: mins % 60, second: sec % 60, shortHM: hm(mins), dateKey: new Date(day * DAY).toISOString().slice(0, 10) };
  }
  function getNYTimeParts(date = new Date()) {
    const p = ny(+date);
    return { ...p, formatted: `${p.shortHM}:${pad(p.second)} NY` };
  }

  /* ================================================================== 2. Clock rules */

  const SESSIONS = [
    { id: 'overnight', name: 'Overnight', from: 0, to: 120, kind: 'quiet' },
    { id: 'london', name: 'London killzone', from: 120, to: 300, kind: 'prime' },
    { id: 'ldnlunch', name: 'London lunch', from: 300, to: 420, kind: 'avoid' },
    { id: 'nyam', name: 'New York morning', from: 420, to: 690, kind: 'prime' },
    { id: 'lunch', name: 'New York lunch', from: 690, to: 810, kind: 'avoid' },
    { id: 'nypm', name: 'New York afternoon', from: 810, to: 960, kind: 'prime' },
    { id: 'after', name: 'After the close', from: 960, to: 1200, kind: 'quiet' },
    { id: 'asia', name: 'Asian range', from: 1200, to: 1440, kind: 'range' }
  ];
  /* Macros: ten minutes before the hour to ten minutes after it, plus the last-hour ones */
  const MACROS = [];
  for (let h = 1; h <= 14; h++) MACROS.push({ from: h * 60 + 50, to: h * 60 + 70, name: `${hm(h * 60 + 50)}–${hm(h * 60 + 70)}` });
  MACROS.push({ from: 915, to: 945, name: '15:15–15:45' }, { from: 950, to: 960, name: '15:50–16:00 close' });
  const SILVER = [{ from: 180, to: 240 }, { from: 600, to: 660 }, { from: 840, to: 900 }];
  const SILVER4 = { from: 900, to: 960 };

  const DEFAULTS = {
    openWait: true,      // index futures with a small opening gap: stand aside 09:30-10:00
    killzoneOnly: true,  // signals only inside killzones
    lunchBlock: true,    // stand aside 11:30-13:30 and 05:00-07:00
    nfpRule: true,       // jobs report: none on its day and the day before, two days before it only until 11:00
    newsGuard: true,     // stand aside around big news
    fourthSilver: false, // extra Silver Bullet hour 15:00-16:00
    cbdr: '14-20',       // or '16-20'
    flout: '15-24',      // or '16-24'
    onePerDay: true,     // one trade per day for students
    minScore: 78,
    priceHalf: false,    // true = buy only in the cheap half of the move that shifted, sell only in the expensive half
    needTarget: true,    // no signal without a named price to aim at: an old high or low, an open gap
    maxFee: 0.25,        // most that spread and fees may eat, as a share of the risk
    partial: 'model12',  // 'model12' = 80% at the first target, '2016' = 25%
    stopSteps: false     // the stop stays until the first part is taken. true = the older 25/50/75 rule of 2017
  };
  const MAJOR = new Set(['NFP', 'CPI', 'PPI']);

  function marketOpen(ms, kind) {
    if (kind === 'crypto') return true;
    const p = ny(ms), open = kind === 'fx' ? 1020 : 1080;
    if (kind === 'stock') return p.wd > 0 && p.wd < 6 && p.mins >= 570 && p.mins < 960; /* shares: only while the exchange itself is open */
    if (p.wd === 6) return false;
    if (p.wd === 0) return p.mins >= open;
    if (p.wd === 5) return p.mins < 1020;
    return kind === 'fx' || p.mins < 1020 || p.mins >= 1080;
  }

  /* Weeks the lessons stay away from: Christmas week, January, and an easy start until the middle of February.
     Shown and used by the Autopilot, never scored, so every test result stays what it is. */
  function season(ms) {
    const day = ny(ms).day, d = new Date(day * DAY), y = d.getUTCFullYear(), at = (yy, m, n) => Math.round(Date.UTC(yy, m, n) / DAY), xmas = at(y, 11, 25), mon = xmas - ((xmas + 3) % 7);
    if (day >= mon || day === at(y, 0, 1)) return { id: 'xmas', name: 'Christmas week', until: day >= mon ? at(y + 1, 0, 1) : day };
    if (day <= at(y, 0, 31)) return { id: 'january', name: 'January', until: at(y, 0, 31) };
    if (day <= at(y, 1, 14)) return { id: 'ease', name: 'Easy start of the year', until: at(y, 1, 14) };
    return null;
  }

  /* Big news: returns why we stand aside, or null. After the jobs report, CPI and PPI half an hour, after every other number a quarter of an hour, medium ones too */
  function newsGuard(ms, events, set, kind) {
    if (!events || !events.length) return null;
    const p = ny(ms);
    let hit = null;
    for (const e of events) {
      const d = nyDay(e.ts) - p.day;
      if (d < -1 || d > 3) continue;
      if (e.allDay) { if (d === 0) return { id: 'holiday', text: `${e.title}: market holiday`, event: e }; continue; }
      if (e.code === 'EARLY') { if (d === 0 && ms >= e.ts) return { id: 'early', text: 'US markets closed early today', event: e }; continue; }
      if (set.nfpRule && e.code === 'NFP') {
        if (d === 0) return { id: 'nfp', text: 'Jobs report day: no trading', event: e };
        if (d === 1) return { id: 'nfp', text: 'Day before the jobs report: no new trades', event: e };
        if (d === 2 && p.mins >= (kind === 'fx' ? 420 : 660)) return { id: 'nfp', text: `Two days before the jobs report: only until ${kind === 'fx' ? '07:00' : '11:00'}`, event: e };
      }
      if (!set.newsGuard || (e.impact !== 'HIGH' && e.impact !== 'MED')) continue;
      if (e.code === 'FOMC' && d === 0 && p.mins >= 630 && p.mins < 885) hit = { id: 'fomc', text: 'Fed day: done at 10:30, again from 14:45', event: e };
      const after = (ms - e.ts) / MIN, big = MAJOR.has(e.code), before = big ? 120 : 15;
      if (after >= -before && after < (big ? 30 : 15)) hit = { id: 'news', text: after < 0 ? `${e.title} in ${Math.ceil(-after)} min: hands off` : `${e.title} just came out: hands off`, event: e };
    }
    return hit;
  }

  /* gap: size of the opening gap as a share of the price. Index futures with a gap of 0.2% or more have their best half hour right after the open */
  function timeContext(ms, { kind = 'crypto', settings = DEFAULTS, events = null, gap = null } = {}) {
    const p = ny(ms), m = p.mins;
    const session = SESSIONS.find((x) => m >= x.from && m < x.to);
    const macro = MACROS.find((x) => m >= x.from && m < x.to) || null;
    const nextMacro = MACROS.find((x) => x.from > m) || null;
    const sbs = settings.fourthSilver ? [...SILVER, SILVER4] : SILVER;
    const silver = sbs.find((x) => m >= x.from && m < x.to) || null;
    const open = marketOpen(ms, kind);
    const weekend = p.wd === 6 || (p.wd === 0 && m < 1080) || (p.wd === 5 && m >= 1020);
    const news = newsGuard(ms, events, settings, kind), today = () => (events || []).filter((e) => nyDay(e.ts) === p.day);
    /* currencies: London and 07:00 to 10:00. After that only with a big 10:00 number, after noon only on a Fed day */
    const late = kind === 'fx' && settings.killzoneOnly && ((m >= 600 && m < 690 && !today().some((e) => e.impact === 'HIGH' && nyMins(e.ts) === 600)) || (m >= 810 && m < 960 && !today().some((e) => e.code === 'FOMC')));

    let block = null;
    if (news && (news.id === 'holiday' || news.id === 'early') && !weekend) block = news;
    else if (!open) block = { id: 'closed', text: kind === 'stock' ? `The exchange is closed until ${p.wd === 6 || p.wd === 0 || (p.wd === 5 && m >= 960) ? 'Monday ' : ''}09:30` : weekend ? `Market closed until Sunday ${kind === 'fx' ? '17:00' : '18:00'}` : 'Daily break until 18:00' };
    else if (news) block = news;
    else if (weekend) block = { id: 'weekend', text: 'Weekend: no killzones, thin trading' };
    else if (settings.lunchBlock && session.id === 'lunch') block = { id: 'lunch', text: (events || []).some((e) => e.code === 'EARLY' && nyDay(e.ts) === p.day) ? 'New York lunch, then US markets close early at 13:00' : 'New York lunch: stand aside until 13:30' };
    else if (settings.lunchBlock && session.id === 'ldnlunch') block = { id: 'ldnlunch', text: 'London lunch: stand aside until 07:00' };
    else if (settings.openWait && kind === 'index' && m >= 570 && m < 600 && !(gap >= 0.002)) block = { id: 'open', text: `First 30 minutes${gap == null ? '' : ' with a small opening gap'}: watch until 10:00` };
    else if (m >= 950 && m < 960) block = { id: 'close', text: 'From 15:50 nothing new' };
    else if (late) block = { id: 'late', text: m < 690 ? 'Currencies: nothing new after 10:00 without a big 10:00 number' : 'Currencies: nothing new after noon' };
    else if (settings.killzoneOnly && session.kind !== 'prime') block = { id: 'quiet', text: session.id === 'asia' ? 'Asian range: mark the high and low, do not chase' : 'Outside the killzones: wait' };

    return {
      ms, ny: p, session, prime: session.kind === 'prime' && !weekend && open && !late, macro, nextMacro, silver, open, weekend, news, block,
      label: !open ? 'Closed' : weekend ? 'Weekend' : silver ? 'Silver Bullet hour' : session.name,
      minsLeft: session.to - m
    };
  }

  /* ================================================================== 3. Exact price levels */

  /* A calm 15 minute feed (plus hourly and daily candles for older days) gives every New York level.
     All key times fall on a 15 minute line, so these opens and closes are exact on every chart timeframe. */
  function makeFeed({ m15 = [], h1 = [], d1 = [], kind = 'crypto' } = {}) {
    let s = 0;
    while (s < m15.length && m15[s].time % HOUR) s++;
    const first = s < m15.length ? m15[s].time : Infinity, bars = [];
    for (const b of h1) if (b.time + HOUR <= first) bars.push({ t: b.time, e: b.time + HOUR, o: b.open, h: b.high, l: b.low, c: b.close });
    for (let i = s; i < m15.length; i++) { const b = m15[i]; bars.push({ t: b.time, e: b.time + M15, o: b.open, h: b.high, l: b.low, c: b.close }); }
    return { kind, bars, daily: prepDaily(d1, kind) };
  }

  function prepDaily(d1, kind) {
    const crypto = kind === 'crypto', days = [], weeks = new Map(), nwogs = [], months = new Map();
    let sun = null;
    d1.forEach((b, i) => {
      const dn = Math.round(b.time / DAY), wd = (dn + 4) % 7;
      const wk = Math.floor((dn + (crypto ? 3 : 4)) / 7);
      let w = weeks.get(wk);
      if (!w) weeks.set(wk, (w = { hi: -Infinity, lo: Infinity, hiT: 0, loT: 0, open: b.open, from: b.time, to: b.time + DAY }));
      if (b.high > w.hi) { w.hi = b.high; w.hiT = b.time; }
      if (b.low < w.lo) { w.lo = b.low; w.loT = b.time; }
      w.to = b.time + DAY;
      /* a Sunday evening belongs to the Monday after it, also when a new month starts there */
      const mk = new Date(!crypto && wd === 0 ? b.time + DAY : b.time).toISOString().slice(0, 7);
      let mo = months.get(mk); if (!mo) months.set(mk, (mo = { p: b.open, t: b.time, hi: -Infinity, lo: Infinity, hiT: 0, loT: 0 }));
      if (b.high > mo.hi) { mo.hi = b.high; mo.hiT = b.time; } if (b.low < mo.lo) { mo.lo = b.low; mo.loT = b.time; }
      if (!crypto && i && b.time - d1[i - 1].time > 1.5 * DAY) {
        const a = d1[i - 1].close, o = b.open;
        nwogs.push({ top: Math.max(a, o), bottom: Math.min(a, o), ce: (a + o) / 2, t: nyAt(dn, kind === 'fx' ? 1020 : 1080), up: o > a });
      }
      if (!crypto && wd === 0) { sun = b; return; }
      if (sun && b.time - sun.time <= 2 * DAY) days.push({ t: b.time, o: sun.open, h: Math.max(b.high, sun.high), l: Math.min(b.low, sun.low), c: b.close });
      else days.push({ t: b.time, o: b.open, h: b.high, l: b.low, c: b.close });
      sun = null;
    });
    return { days, weeks, nwogs, months };
  }

  function lowerBound(bars, t) {
    let a = 0, b = bars.length;
    while (a < b) { const m = (a + b) >> 1; if (bars[m].t < t) a = m + 1; else b = m; }
    return a;
  }
  /* high and low between two moments, using only candles that had closed by `now` */
  function range(feed, from, to, now) {
    const B = feed.bars; let hi = -Infinity, lo = Infinity, hiT = 0, loT = 0, bh = -Infinity, bl = Infinity, n = 0;
    for (let i = lowerBound(B, from); i < B.length; i++) {
      const b = B[i];
      if (b.t >= to || b.e > now) break;
      if (b.h > hi) { hi = b.h; hiT = b.t; }
      if (b.l < lo) { lo = b.l; loT = b.t; }
      const u = b.o > b.c ? b.o : b.c, d = b.o > b.c ? b.c : b.o;
      if (u > bh) bh = u; if (d < bl) bl = d;
      n++;
    }
    return n ? { hi, lo, hiT, loT, bh, bl, n, from, to, eq: (hi + lo) / 2, done: now >= to } : null;
  }
  const openAt = (feed, t, now) => { const b = feed.bars[lowerBound(feed.bars, t)]; return b && b.t === t && t <= now ? { p: b.o, t } : null; };
  const closeBefore = (feed, t, now) => { const b = feed.bars[lowerBound(feed.bars, t) - 1]; return b && b.e === t && t <= now ? { p: b.c, t } : null; };

  /* the trading day a moment belongs to, as the daily candle shows it */
  function tradeDay(ms, kind) {
    if (kind === 'crypto') { const from = Math.floor(ms / DAY) * DAY; return { id: from / DAY, from, to: from + DAY }; }
    const shift = kind === 'fx' ? 7 : 6, id = Math.floor((ms + nyOffset(ms) + shift * HOUR) / DAY);
    return { id, from: nyAt(id - 1, kind === 'fx' ? 1020 : 1080), to: nyAt(id, 1020) };
  }
  function tradeDayById(id, kind) {
    if (kind === 'crypto') return { id, from: id * DAY, to: (id + 1) * DAY };
    return { id, from: nyAt(id - 1, kind === 'fx' ? 1020 : 1080), to: nyAt(id, 1020) };
  }

  function levelsAt(feed, now, set = DEFAULTS) {
    const kind = feed.kind, p = ny(now), D = p.day, m = p.mins;
    const td = tradeDay(now, kind);
    let pd = null, back = null; const past = [], keep = feed.past || (feed.past = new Map()); /* a finished day never changes, so it is worked out once */
    for (let k = 1; k <= 8 && past.length < 3; k++) { const q = tradeDayById(td.id - k, kind); let r = keep.get(q.id); if (r === undefined) { r = range(feed, q.from, q.to, now); if (r && r.n < 4) r = null; if (now >= q.to) keep.set(q.id, r); } if (r) { past.push({ ...r, day: q.id }); if (!pd) { pd = r; back = q; } } else if (!back && k === 5) back = q; }
    let start3 = back;
    for (let k = 1, c = 0; k <= 5 && c < 1 && back; k++) { const q = tradeDayById(back.id - k, kind); if (range(feed, q.from, q.from + 6 * HOUR, now)) { start3 = q; c++; } }

    const at = (mins, d = D) => nyAt(d, mins);
    const sess = {};
    const put = (id, from, to, d = D) => { if (now >= at(from, d)) { const r = range(feed, at(from, d), at(to, d), now); if (r) sess[id] = r; } };
    /* from 20:00 on, the "Asian range" is the new one that is still building */
    put('asia', 1200, 1440, m >= 1200 ? D : D - 1);
    put('london', 120, 300); put('pre', 420, 540); put('nyam', 510, 690); put('lunch', 690, 810); put('nypm', 810, 960);
    put('mor', 0, 30); put('or30', 570, 600);

    const cb = set.cbdr === '16-20' ? [960, 1200] : [840, 1200], fl = set.flout === '16-24' ? [960, 1440] : [900, 1440];
    const cd = m >= 1200 ? D : D - 1;
    const cbdr = range(feed, at(cb[0], cd), at(cb[1], cd), now), flout = range(feed, at(fl[0], D - 1), at(fl[1], D - 1), now);

    const opens = {
      midnight: openAt(feed, at(0), now), o830: openAt(feed, at(510), now), o930: openAt(feed, at(570), now), o1330: openAt(feed, at(810), now),
      day: openAt(feed, td.from, now)
    };

    /* opening range gap: yesterday's 16:15 price to today's 09:30 open. Stock indices only. */
    let org = null;
    if (kind === 'index' && opens.o930 && p.wd >= 1 && p.wd <= 5) {
      let cl = null; for (let k = 1; k <= 5 && !cl; k++) cl = closeBefore(feed, at(975, D - k), now); /* the last 16:15, also after a holiday */
      if (cl) {
        const a = cl.p, o = opens.o930.p, r = range(feed, opens.o930.t, now, now);
        const top = Math.max(a, o), bottom = Math.min(a, o), span = top - bottom || 1e-9;
        const fill = r ? Math.max(0, Math.min(1, o > a ? (top - r.lo) / span : (r.hi - bottom) / span)) : 0;
        org = { top, bottom, ce: (top + bottom) / 2, t: opens.o930.t, up: o > a, fill };
      }
    }
    /* daily opening gaps: 17:00 close to 18:00 open. Only where the market really stops. */
    const ndogs = [];
    if (kind === 'index' || kind === 'metal') {
      for (let k = 0; k <= 7 && ndogs.length < 5; k++) {
        const d = D - k, wd = (((d + 4) % 7) + 7) % 7;
        if (wd < 1 || wd > 4) continue;
        const cl = closeBefore(feed, at(1020, d), now), o = openAt(feed, at(1080, d), now);
        if (cl && o) ndogs.push({ top: Math.max(cl.p, o.p), bottom: Math.min(cl.p, o.p), ce: (cl.p + o.p) / 2, t: o.t, up: o.p > cl.p });
      }
    }

    const dy = feed.daily, dn = Math.floor(now / DAY), wk = Math.floor((dn + (kind === 'crypto' ? 3 : 4)) / 7);
    const pw = dy.weeks.get(wk - 1) || null, cw = dy.weeks.get(wk);
    opens.week = cw && cw.from <= now ? { p: cw.open, t: kind === 'crypto' ? cw.from : nyAt(Math.round(cw.from / DAY), kind === 'fx' ? 1020 : 1080) } : null;
    const M = new Date(now), mo = dy.months.get(M.toISOString().slice(0, 7)), lm = dy.months.get(new Date(Date.UTC(M.getUTCFullYear(), M.getUTCMonth() - 1, 1)).toISOString().slice(0, 7));
    opens.month = mo && mo.t <= now ? { p: mo.p, t: mo.t } : null;
    /* last month, if the candles reach back to its first days */
    const pm = lm && Math.abs(lm.t - Date.UTC(M.getUTCFullYear(), M.getUTCMonth() - 1, 1)) <= 4 * DAY ? { hi: lm.hi, lo: lm.lo, hiT: lm.hiT, loT: lm.loT, eq: (lm.hi + lm.lo) / 2 } : null;
    let e = dy.days.length;
    while (e > 0 && dy.days[e - 1].t + DAY > now) e--;
    let adr = null;
    if (e >= 5) {
      let s = 0; for (let i = e - 5; i < e; i++) s += dy.days[i].h - dy.days[i].l;
      const v = s / 5, r = range(feed, td.from, now, now);
      if (r) adr = { v, used: (r.hi - r.lo) / v, hi: r.lo + v, lo: r.hi - v };
    }
    const ipda = {};
    for (const n of [20, 40, 60]) if (e >= n) {
      let hi = -Infinity, lo = Infinity, hiT = 0, loT = 0;
      for (let i = e - n; i < e; i++) { const b = dy.days[i]; if (b.h > hi) { hi = b.h; hiT = b.t; } if (b.l < lo) { lo = b.l; loT = b.t; } }
      ipda[n] = { hi, lo, hiT, loT, eq: (hi + lo) / 2 };
    }
    const nwogs = dy.nwogs.filter((g) => g.t <= now).slice(-5);
    const dealing = start3 ? range(feed, start3.from, now, now) : null;

    return {
      now, day: D, mins: m, kind, opens, pd, past, pw: pw && { ...pw, eq: (pw.hi + pw.lo) / 2 }, pm, sess, cbdr, flout, org, ndogs, nwogs, adr, ipda, dealing,
      epoch: `${td.id}:${D}:${[120, 300, 510, 540, 690, 810, 960, 1200].filter((x) => m >= x).length}`
    };
  }

  /* The shape of the week, as the lesson "Defining Weekly Range Profiles" names it.
     days: Monday first, each { o, h, l, c } or null. The last one may still be running. adr = the average size of a day.
     A raid here means: the day ran past the high or low of the days before it and came back. */
  function weekProfile(days, adr) {
    const real = days.filter(Boolean), n = days.length; if (!real.length) return null;
    const up = [], dn = [], open = real[0].o, px = real[real.length - 1].c; let hi = -Infinity, lo = Infinity, H = 0, W = 0, id = 'none', side = 0;
    days.forEach((d, i) => {
      if (!d) return;
      if (d.l < lo) { if (lo < Infinity && d.c > lo) dn.push({ i, p: lo }); lo = d.l; W = i; }
      if (d.h > hi) { if (hi > -Infinity && d.c < hi) up.push({ i, p: hi }); hi = d.h; H = i; }
    });
    /* quiet: the first two days together stayed inside 1.25 average days, the first three inside 1.6 */
    const quiet = (k) => { let a = -Infinity, b = Infinity; for (let i = 0; i <= k; i++) { const d = days[i]; if (!d) return null; a = Math.max(a, d.h); b = Math.min(b, d.l); } return adr > 0 && a - b <= adr * (k > 1 ? 1.6 : 1.25) ? { hi: a, lo: b } : null; };
    const raid = (list, i) => list.find((x) => x.i === i), early = (list) => list.some((x) => x.i <= 3), is = (a, b) => { id = a; side = b; }, q = n > 3 ? quiet(2) : null, d1 = raid(dn, 1), u1 = raid(up, 1), d2 = raid(dn, 2), u2 = raid(up, 2);
    if (early(up) && early(dn)) is('seek', 0);
    else if (q && W === 3 && raid(dn, 3) && px > q.lo) is('thuLow', 1); else if (q && H === 3 && raid(up, 3) && px < q.hi) is('thuHigh', -1);
    else if (q && px > q.hi) is('rally', 1); else if (q && px < q.lo) is('decline', -1);
    else if (W === 1 && d1 && px > d1.p) is('tueLow', 1); else if (H === 1 && u1 && px < u1.p) is('tueHigh', -1);
    else if (W === 2 && d2 && px > d2.p) is(quiet(1) ? 'wedUp' : 'wedLow', 1); else if (H === 2 && u2 && px < u2.p) is(quiet(1) ? 'wedDown' : 'wedHigh', -1);
    return { id, side, hiDay: H, loDay: W, hi, lo, open, px };
  }
  /* this week so far, from closed candles. young = quarter hours after them, also the one that still runs. q = each trading day cut into twelve parts, for the picture */
  function weekShape(feed, now, young = []) {
    const kind = feed.kind, B = young.length ? feed.bars.filter((b) => b.e <= now).concat(young.map((b) => ({ t: b.time, e: now, o: b.open, h: b.high, l: b.low, c: b.close }))) : feed.bars, D = feed.daily.days, len = kind === 'crypto' ? 7 : 5, id = tradeDay(now, kind).id, mon = id - (((((id + 4) % 7) + 7) % 7 + 6) % 7), start = tradeDayById(mon, kind).from, days = [];
    for (let i = 0; i < len; i++) {
      const t = tradeDayById(mon + i, kind); let d = null; if (t.from >= now) break;
      for (let k = lowerBound(B, t.from); k < B.length; k++) {
        const b = B[k]; if (b.t >= t.to || b.e > now) break;
        if (!d) d = { o: b.o, h: b.h, l: b.l, c: b.c, q: new Array(12).fill(null), done: now >= t.to }; d.h = Math.max(d.h, b.h); d.l = Math.min(d.l, b.l); d.c = b.c;
        const z = Math.min(11, Math.floor(((b.t - t.from) / (t.to - t.from)) * 12)), e = d.q[z]; if (e) { e.h = Math.max(e.h, b.h); e.l = Math.min(e.l, b.l); } else d.q[z] = { h: b.h, l: b.l };
      }
      days.push(d);
    }
    let s = 0, c = 0; for (let i = D.length - 1; i >= 0 && c < 20; i--) if (D[i].t + DAY <= start + 7 * HOUR) { s += D[i].h - D[i].l; c++; }
    const p = weekProfile(days, c > 9 ? s / c : 0); return p && { ...p, days, len, today: days.length - 1, over: now >= tradeDayById(mon + len - 1, kind).to };
  }

  /* First presented gap: 1 minute chart, first clear gap after the window opens.
     The candle that makes the gap, the middle one, is the 09:31 candle or a later one. "Strong" means that the move takes out the last small high or low. */
  function firstPresented(m1, day) {
    const out = [];
    for (const from of [90, 420, 570, 810]) {
      const a = nyAt(day, from), b = nyAt(day, from + 30);
      let first = null, disp = null;
      for (let i = 2; i < m1.length; i++) {
        const x = m1[i - 2], y = m1[i - 1], z = m1[i];
        if (x.time < a) continue;
        if (z.time >= b) break;
        if (z.time - x.time !== 2 * MIN) continue;
        const s = z.low > x.high ? 1 : z.high < x.low ? -1 : 0;
        if (!s) continue;
        let r = 0, n = 0;
        for (let k = Math.max(1, i - 21); k < i - 1; k++) { r += m1[k].high - m1[k].low; n++; }
        r = n ? r / n : 0;
        const top = s > 0 ? z.low : x.low, bottom = s > 0 ? x.high : z.high;
        if (top - bottom < r * 0.25) continue;
        let sw = null; for (let k = i - 2; k > Math.max(1, i - 30) && sw == null; k--) { const v = (q) => (s > 0 ? m1[q].high : -m1[q].low); if (v(k) > v(k - 1) && v(k) > v(k + 1)) sw = v(k); }
        const g = { win: hm(from), t: y.time, s, top, bottom, ce: (top + bottom) / 2, disp: sw != null && Math.max(s > 0 ? y.high : -y.low, s > 0 ? z.high : -z.low) > sw };
        if (!first) first = g;
        if (!disp && g.disp) { disp = g; break; }
      }
      if (first) out.push(first);
      if (disp && disp !== first) out.push({ ...disp, second: true });
    }
    return out;
  }

  /* Standard deviation targets of a price leg, in order: 0.25, 0.5, 1, 1.5, 2, 2.5, 4 */
  const SD_STEPS = [0.25, 0.5, 1, 1.5, 2, 2.5, 4];
  function project(hi, lo, dir) {
    const span = hi - lo;
    return SD_STEPS.map((k) => ({ k, p: dir > 0 ? hi + k * span : lo - k * span }));
  }

  /* ================================================================== 4. Bigger picture direction */

  function biasTrack(bars, ms, label) {
    const n = bars.length, dir = new Int8Array(n), pts = new Float32Array(n);
    let sh = null, sl = null, ph = null, pl = null, st = 0, bull = [], bear = [];
    for (let i = 0; i < n; i++) {
      const b = bars[i], j = i - 2;
      if (j >= 2) {
        const x = bars[j];
        if (x.high >= bars[j - 1].high && x.high >= bars[j - 2].high && x.high > bars[j + 1].high && x.high > b.high) { ph = sh; sh = x.high; }
        if (x.low <= bars[j - 1].low && x.low <= bars[j - 2].low && x.low < bars[j + 1].low && x.low < b.low) { pl = sl; sl = x.low; }
      }
      if (sh != null && b.close > sh) st = 1;
      if (sl != null && b.close < sl) st = -1;
      bull = bull.filter((g) => b.close >= g.b && i - g.i < 40);
      bear = bear.filter((g) => b.close <= g.t && i - g.i < 40);
      if (i >= 2) {
        const a = bars[i - 2];
        if (b.low > a.high) bull.push({ i, b: a.high });
        if (b.high < a.low) bear.push({ i, t: a.low });
      }
      const seq = ph != null && pl != null ? (sh > ph && sl > pl ? 1 : sh < ph && sl < pl ? -1 : 0) : 0;
      const p = 2 * st + Math.sign(bull.length - bear.length) + seq;
      pts[i] = p; dir[i] = p >= 2 ? 1 : p <= -2 ? -1 : 0;
    }
    let cur = 0;
    return {
      label,
      at(t) {
        if (cur >= n || (cur && bars[cur].time + ms > t)) cur = 0;
        while (cur + 1 < n && bars[cur + 1].time + ms <= t) cur++;
        if (!n || bars[cur].time + ms > t || cur < 12) return { dir: 0, pts: 0, ready: false };
        return { dir: dir[cur], pts: pts[cur], ready: true };
      }
    };
  }

  /* The side of the day chart, the way the lessons read it. A gap of the day chart that is touched and keeps its middle speaks for its own side,
     a candle body beyond the middle speaks for the other side. The last three of these answers decide. Are they even, the last small high or low
     (three candles) that a daily close went through decides. Only finished days count. */
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], AGED = /^Old |^\d+[- ]day | of \w+day$/;
  function dayTrack(bars, ms, label) {
    const n = bars.length, dir = new Int8Array(n), say = []; let up = [], dn = [], sh = null, sl = null, st = 0;
    for (let i = 0; i < n; i++) {
      const b = bars[i], lo = Math.min(b.open, b.close), hi = Math.max(b.open, b.close);
      const t = []; for (const g of up) if (b.low < g.t) { if (lo < g.m) { g.x = true; t.push(-1); } else t.push(1); }
      for (const g of dn) if (b.high > g.b) { if (hi > g.m) { g.x = true; t.push(1); } else t.push(-1); }
      say.push(...t.sort((x, y) => (x - y) * (b.close - b.open)));
      up = up.filter((g) => !g.x && i - g.i < 60); dn = dn.filter((g) => !g.x && i - g.i < 60);
      if (i > 1) {
        const a = bars[i - 2], j = bars[i - 1];
        if (b.low > a.high) up.push({ i, t: b.low, m: (b.low + a.high) / 2 }); if (b.high < a.low) dn.push({ i, b: b.high, m: (a.low + b.high) / 2 });
        if (sh != null && b.close > sh) st = 1; if (sl != null && b.close < sl) st = -1;
        if (j.high >= a.high && j.high > b.high) sh = j.high; if (j.low <= a.low && j.low < b.low) sl = j.low;
      }
      dir[i] = Math.sign(say.slice(-3).reduce((v, q) => v + q, 0)) || st;
    }
    let cur = 0;
    return { label, at(t) { if (cur >= n || (cur && bars[cur].time + ms > t)) cur = 0; while (cur + 1 < n && bars[cur + 1].time + ms <= t) cur++; return !n || bars[cur].time + ms > t || cur < 12 ? { dir: 0, pts: 0, ready: false } : { dir: dir[cur], pts: dir[cur], ready: true }; } };
  }

  /* ================================================================== 5. The streaming engine */

  const mkSide = (s) => ({ s, o: [], h: [], l: [], c: [], lows: [], highs: [], pools: [], keys: new Set(), raid: null, raids: [], shifts: [], fvgs: [], ifvgs: [], obs: [], brks: [], props: [], rejs: [], susp: [], vis: [], bprs: [], epoch: '' });

  /**
   * cfg: { id, tfMs, kind, cost, settings, feed, htf:{bars,ms,label}, daily:{bars}, corr:{bars,sign,name}, events, first, quiet: zones and levels only, no signals }
   */
  function create(cfg) {
    const set = { ...DEFAULTS, ...(cfg.settings || {}) }, tfMs = cfg.tfMs, kind = cfg.kind || 'crypto', cost = cfg.cost || 0;
    const C = [], A = [], P = mkSide(1), N = mkSide(-1), signals = [];
    let L = null, active = null, coolUntil = 0, bias = null, tc = null, fills = new Map(), evs = null;
    let htf = null, dly = null, corr = null;
    const hold = Math.max(45 * MIN, 9 * tfMs);

    /* Newer candles for the calm feeds. Give it CLOSED candles only: then the past can never change. */
    function refresh(x) {
      Object.assign(cfg, x);
      if (x.htf) htf = x.htf.bars && x.htf.bars.length ? biasTrack(x.htf.bars, x.htf.ms, x.htf.label) : null;
      if (x.daily) dly = x.daily.bars && x.daily.bars.length > 14 ? dayTrack(x.daily.bars, DAY, 'Daily') : null;
      if (x.corr) { corr = null; if (x.corr.bars && x.corr.bars.length > 20) { corr = new Map(); x.corr.bars.forEach((b) => corr.set(b.time, b)); } }
    }
    refresh(cfg);

    /* ---- patterns for one side; "low" always means the side we buy from ---- */
    function update(S, i, now) {
      const { s, o, h, l, c } = S, b = C[i], a = A[i];
      if (s > 0) { o.push(b.open); h.push(b.high); l.push(b.low); c.push(b.close); }
      else { o.push(-b.open); h.push(-b.low); l.push(-b.high); c.push(-b.close); }
      S.inverted = null;
      if (i < 4) return;

      /* a swing is three candles: a higher low (or lower high) on each side. Known one candle later, never earlier */
      const j = i - 1;
      if (l[j] <= l[j - 1] && l[j] < l[i]) {
        S.lows.push({ i: j, p: l[j] }); if (S.lows.length > 60) S.lows.shift();
        const tol = a * 0.12, twin = S.pools.find((q) => q.st === 'live' && q.sw && j - q.i > 2 && j - q.i < 80 && Math.abs(q.p - l[j]) <= tol);
        if (twin) { twin.p = Math.min(twin.p, l[j]); twin.name = s > 0 ? 'Equal lows' : 'Equal highs'; twin.w = 3; twin.i2 = j; }
        else S.pools.push({ sw: true, i: j, t: C[j].time, p: l[j], w: 1, name: s > 0 ? 'Short-term low' : 'Short-term high', st: 'live' });
        const body = Math.min(o[j], c[j]);
        if (body - l[j] >= A[j] * 0.5) { S.rejs.push({ t: C[j].time, i: j, top: body, bot: l[j], st: 'open' }); if (S.rejs.length > 8) S.rejs.shift(); }
      }
      if (h[j] >= h[j - 1] && h[j] > h[i]) { S.highs.push({ i: j, p: h[j] }); if (S.highs.length > 60) S.highs.shift(); const R = S.raid; if (R && R.mss && !R.leg && j > R.x) R.leg = { i: j, hi: h[j] }; }
      /* an old low (intermediate term) has a higher small low on both sides */
      const ls = S.lows, y3 = ls.length - 1;
      if (y3 > 1 && ls[y3].i === j && ls[y3 - 1].p < ls[y3].p && ls[y3 - 1].p < ls[y3 - 2].p) { const q = S.pools.find((x) => x.sw && x.i === ls[y3 - 1].i && x.w === 1); if (q) { q.w = 2; q.name = s > 0 ? 'Old low' : 'Old high'; } }
      if (L && L.epoch !== S.epoch) { S.epoch = L.epoch; syncLevels(S, now); }

      /* liquidity: a raid pokes through and closes back within 3 candles; otherwise the level is broken and done */
      let got = null;
      for (const q of S.pools) {
        if (q.st !== 'live') continue;
        if (q.pend) {
          if (l[i] < q.pend.ext) { q.pend.ext = l[i]; q.pend.x = i; }
          if (c[i] > q.p) { q.st = 'swept'; q.end = b.time; if (!got || q.w > got.w) got = { w: q.w, q, ext: q.pend.ext, x: q.pend.x }; }
          else if (i - q.pend.i >= 3) { q.st = 'broken'; q.end = b.time; }
        } else if (l[i] < q.p) {
          if (c[i] > q.p) { q.st = 'swept'; q.end = b.time; if (!got || q.w > got.w) got = { w: q.w, q, ext: l[i], x: i }; }
          else q.pend = { i, ext: l[i], x: i };
        }
      }
      if (S.pools.length > 110) S.pools = [...S.pools.filter((q) => !q.sw && (q.st === 'live' || i - q.i < 260)).slice(-40), ...S.pools.filter((q) => q.sw && (q.st === 'live' ? i - q.i < 600 : i - (q.i2 ?? q.i) < 260)).slice(-60)];

      let r = S.raid;
      if (got) {
        const same = r && !r.used && !r.mss && i - r.x <= 12;
        if (same) { r.names.push(got.q.name); if (got.w >= r.w) { r.w = got.w; r.name = got.q.name; r.level = got.q.p; r.from = got.q.t; } if (got.ext < r.ext) { r.ext = got.ext; r.x = got.x; } r.i = i; }
        else { r = S.raid = { i, w: got.w, name: got.q.name, names: [got.q.name], level: got.q.p, from: got.q.t, ext: got.ext, x: got.x, under: 0, top: h[i], cisd: null, mss: null, used: false }; }
        shiftLevels(S, r);
        S.raids.push({ t: C[r.x].time, p: r.ext, level: got.q.p, name: got.q.name, w: got.w, from: got.q.t }); if (S.raids.length > 24) S.raids.shift();
      }
      if (r) {
        if (l[i] < r.ext) { const z = S.raids[S.raids.length - 1]; if (z) { z.deep = l[i]; z.at = C[i].time; } r.ext = l[i]; r.x = i; r.top = h[i]; r.cisd = r.mss = null; shiftLevels(S, r); if (r.used) r = S.raid = null; }
        if (r) {
          r.under = c[i] < r.level ? r.under + 1 : 0;
          if (h[i] > r.top) r.top = h[i];
          const big = c[i] - o[i] >= a;
          /* trading through is enough, no close is needed. Two limits: on the candle of the extreme itself only the close counts, and a wick that ends inside an open gap of the other side is no shift */
          const thru = (p) => c[i] > p || (i > r.x && h[i] > p && !(S.opp || []).some((f) => f.st === 'open' && h[i] >= -f.top && h[i] <= -f.bot));
          if (!r.cisd && thru(r.cl)) { r.cisd = { i, p: r.cl, big }; S.shifts.push({ t: b.time, type: 'CISD', p: r.cl, from: C[r.x].time }); }
          if (!r.mss && r.ml != null && thru(r.ml)) { r.mss = { i, p: r.ml, big }; S.shifts.push({ t: b.time, type: 'MSS', p: r.ml, from: C[r.mi].time }); makeBreaker(S, r, i); }
          if (S.shifts.length > 24) S.shifts.shift();
          if (r.under >= 3 || i - r.x > 40) S.raid = null;
        }
      }

      /* fair value gaps */
      for (const f of S.fvgs) {
        if (f.st !== 'open') continue;
        if (l[i] < f.top) { if (!f.in) { f.in = true; f.touch++; } f.deep = Math.max(f.deep, Math.min(1, (f.top - l[i]) / (f.top - f.bot))); } else f.in = false;
        if (c[i] < (f.top + f.bot) / 2) f.weak = true; /* a body beyond the middle: the gap is no longer an entry */
        if (c[i] < f.bot) { f.st = 'inv'; f.end = b.time; f.endI = i; (S.inverted = S.inverted || []).push(f); }
      }
      kill(S.ifvgs, c[i], b.time); for (const q of S.obs) if (q.st === 'open' && c[i] < q.mt) { q.st = 'dead'; q.end = b.time; } /* an order block ends at the first close beyond its middle */ kill(S.brks, c[i], b.time); kill(S.rejs, c[i], b.time); kill(S.susp, c[i], b.time); kill(S.bprs, c[i], b.time);
      for (const q of S.vis) if (q.st === 'open' && Math.min(o[i], c[i]) <= q.bot && Math.max(o[i], c[i]) >= q.top) { q.st = 'dead'; q.end = b.time; } /* a volume imbalance works from both sides until one body covers it */
      for (const q of S.props) if (q.st === 'open' && c[i] < q.mt) { q.st = 'dead'; q.end = b.time; }

      const gap = l[i] - h[i - 2];
      if (gap >= A[i - 1] * 0.15) {
        const B1 = Math.max(o[i - 2], c[i - 2]), lo2 = Math.min(o[i - 1], c[i - 1]), hi2 = Math.max(o[i - 1], c[i - 1]), lo3 = Math.min(o[i], c[i]);
        const f = { i, t: C[i - 1].time, top: lo3 > hi2 ? lo3 : l[i], bot: lo2 > B1 ? B1 : h[i - 2], disp: c[i - 1] - o[i - 1] >= A[i - 2], st: 'open', deep: 0, touch: 0, in: false };
        S.fvgs.push(f); if (S.fvgs.length > 40) S.fvgs.shift();
        if (f.disp) makeOrderBlock(S, i);
        S.born = f;
      } else S.born = null;

      /* propulsion: a down candle dips into an order block, holds its middle, then price trades back through its open */
      const y = i - 1;
      if (c[y] < o[y] && c[i] > o[y]) {
        const ob = S.obs.find((q) => q.st === 'open' && q.e < y - 1 && l[y] <= q.top && l[y] >= q.bot && c[y] >= q.mt);
        if (ob && !ob.prop) { ob.prop = true; S.props.push({ t: C[y].time, i: y, top: o[y], bot: l[y], mt: (o[y] + c[y]) / 2, st: 'open' }); if (S.props.length > 6) S.props.shift(); }
      }
      /* volume imbalance and suspension block: gaps between candle bodies */
      const bl = (n) => Math.min(o[n], c[n]), bh = (n) => Math.max(o[n], c[n]);
      if (bl(i) - bh(y) >= a * 0.05 && l[i] <= h[y]) { S.vis.push({ t: b.time, i, top: bl(i), bot: bh(y), st: 'open' }); if (S.vis.length > 5) S.vis.shift(); }
      if (bl(y) - bh(y - 1) >= a * 0.04 && bl(i) - bh(y) >= a * 0.04) { S.susp.push({ t: C[y].time, i: y, top: bl(i), bot: bh(y - 1), st: 'open' }); /* from the close of the candle before to the open of the candle after */ if (S.susp.length > 6) S.susp.shift(); }
    }

    const kill = (list, close, t) => { for (const q of list) if (q.st === 'open' && close < q.bot) { q.st = 'dead'; q.end = t; } };

    function shiftLevels(S, r) {
      const { o, h, c } = S;
      /* change in state of delivery: the opening price of the run of candles that made the raid */
      let q = r.x; if (c[q] >= o[q]) q--;
      let z = q; while (z >= 0 && q - z < 15 && c[z] < o[z]) z--;
      /* which opening price: the first candle of the run. Only when the last candle is clearly the largest or the smallest one, its own */
      let hiB = 0, loB = Infinity; for (let k = z + 1; k < q; k++) { hiB = Math.max(hiB, o[k] - c[k]); loB = Math.min(loB, o[k] - c[k]); }
      const v = z < q ? o[q] - c[q] : 0; r.cl = z >= q ? h[r.x] : q > z + 1 && (v > hiB * 1.15 || v < loB * 0.85) ? o[q] : o[z + 1];
      /* market structure shift: the last short-term high before the raid */
      r.ml = null; r.mi = null;
      for (let n = S.highs.length - 1; n >= 0; n--) if (S.highs[n].i < r.x && S.highs[n].p > c[r.x]) { r.ml = S.highs[n].p; r.mi = S.highs[n].i; break; }
    }
    /* breaker: low, high, LOWER low (liquidity taken), then a close above that high */
    function makeBreaker(S, r, i) {
      if (r.from >= C[r.mi].time) return;
      let k = r.mi; while (k > r.mi - 4 && k > 0 && S.c[k] <= S.o[k]) k--;
      if (S.c[k] <= S.o[k]) return;
      S.brks.push({ t: C[k].time, i, top: S.h[k], bot: S.l[k], st: 'open' }); if (S.brks.length > 8) S.brks.shift();
    }
    /* order block: the whole run of opposite candles before a strong move that leaves a gap */
    function makeOrderBlock(S, i) {
      const { o, h, l, c } = S;
      let e = i - 2; while (e > i - 6 && e > 0 && c[e] >= o[e]) e--;
      if (c[e] >= o[e]) return;
      let z = e, low = l[e]; while (z > 0 && e - z < 8 && c[z - 1] < o[z - 1]) { z--; low = Math.min(low, l[z]); }
      const top = o[z];
      if (h[i] <= top || S.obs.some((q) => q.z === z)) return;
      const raid = !!(S.raid && S.raid.x >= z - 1 && S.raid.x <= i);
      S.obs.push({ t: C[z].time, z, e, i, top, bot: low, mt: (top + c[e]) / 2, raid, st: 'open' }); if (S.obs.length > 12) S.obs.shift();
    }
    function syncLevels(S, now) {
      const s = S.s, add = (id, name, r, w) => {
        if (!r) return;
        const key = `${id}:${r.from}`; if (S.keys.has(key)) return; S.keys.add(key);
        for (const q of S.pools) if (q.key === id && q.st === 'live') q.name = s > 0 ? 'Old low' : 'Old high'; /* the one before has lost its name */
        const p = s > 0 ? r.lo : -r.hi, t = s > 0 ? r.loT : r.hiT;
        const twin = S.pools.find((q) => q.st === 'live' && !q.sw && Math.abs(q.p - p) <= Math.abs(p) * 1e-7); if (twin) { if (!/^[dp]\d/.test(id) && (AGED.test(twin.name) || w >= twin.w)) { twin.name = name; twin.key = id; } twin.w = Math.max(twin.w, w); return; } /* the same price under two names counts once */
        /* already taken before we could see it? */
        const B = cfg.feed.bars; for (let i = lowerBound(B, r.to); i < B.length && B[i].e < now; i++) if (s > 0 ? B[i].l < p : -B[i].h < p) return;
        S.pools.push({ sw: false, i: C.length - 1, t, p, w, name, st: 'live', key: id });
      };
      const e = s > 0 ? 'low' : 'high';
      /* the highs and lows of 60, 40 and 20 finished days and of the last three days are the references a day trade starts from and aims at */
      const far = [60, 40, 20].filter((n) => L.ipda[n]), days = (L.past || []).slice(1), dayName = (r) => `${s > 0 ? 'Low' : 'High'} of ${DAYS[(((r.day + 4) % 7) + 7) % 7]}`;
      for (const n of far) { const d = L.ipda[n], at = s > 0 ? d.loT : d.hiT; add('d' + n, `${n}-day ${e}`, { ...d, from: at, to: cfg.feed.kind === 'crypto' ? at + DAY : nyAt(Math.round(at / DAY), 1020) }, 4); } for (const r of days) add('p' + r.day, dayName(r), r, 3);
      add('pd', `Yesterday's ${e}`, L.pd, 4); add('pw', `Last week's ${e}`, L.pw, 4);
      for (const [id, name] of [['asia', 'Asian'], ['london', 'London'], ['pre', 'Pre-market'], ['nyam', 'Morning'], ['lunch', 'Lunch'], ['nypm', 'Afternoon']]) { const r = L.sess[id]; if (r && r.done) add(id, `${name} ${e}`, r, 3); }
      /* an older level says what it is as of now: the low of 20, 40 or 60 days, the low of a weekday, else simply an old low */
      const is = (q, r) => Math.abs(q.p - (s > 0 ? r.lo : -r.hi)) <= Math.abs(q.p) * 1e-7;
      for (const q of S.pools) if (!q.sw && q.st === 'live' && AGED.test(q.name)) { const n = far.find((k) => is(q, L.ipda[k])), r = n ? null : days.find((x) => is(q, x)); q.name = n ? `${n}-day ${e}` : r ? dayName(r) : s > 0 ? 'Old low' : 'Old high'; }
    }

    /* balanced price range and inversion gaps need both sides, so they are made after both have updated */
    function crossSides(S, O, i) {
      for (const q of O.ifvgs) if (q.st === 'dead' && q.f && !q.back) { q.back = true; if (S.fvgs.includes(q.f)) Object.assign(q.f, { st: 'open', deep: 0, weak: false, in: false, end: null, again: true }); } /* closed back through: the gap has its first side again */
      if (O.inverted) for (const f of O.inverted) { S.ifvgs.push({ t: f.t, i, top: -f.bot, bot: -f.top, st: 'open', deep: 0, inv: C[i].time, f }); if (S.ifvgs.length > 12) S.ifvgs.shift(); }
      if (S.born) for (const f of O.fvgs) {
        if (i - f.i > 20) continue;
        const ft = -f.bot, fb = -f.top, top = Math.min(ft, S.born.top), bot = Math.max(fb, S.born.bot);
        if (top > bot) { S.bprs.push({ t: Math.min(f.t, S.born.t), i, top, bot, oTop: Math.max(ft, S.born.top), oBot: Math.min(fb, S.born.bot), st: 'open' }); S.born.bpr = true; if (S.bprs.length > 6) S.bprs.shift(); break; }
      }
    }

    /* SMT: at the moment of the raid the paired market refuses to make the new extreme too */
    function smt(S, i) {
      if (!corr || S.lows.length < 2) return null;
      const b = S.lows[S.lows.length - 1]; let a = null;
      for (let n = S.lows.length - 2; n >= 0; n--) if (b.i - S.lows[n].i >= 5) { a = S.lows[n]; break; }
      if (!a || i - b.i > 30 || b.i - a.i > 60 || !S.raid || Math.abs(b.i - S.raid.x) > 3) return null;
      const g = S.s * (cfg.corr.sign || 1);
      const at = (n) => { let v = Infinity; for (let z = n - 2; z <= n + 2; z++) { const x = C[z] && corr.get(C[z].time); if (x) v = Math.min(v, g > 0 ? x.low : -x.high); } return v; };
      const x = at(a.i), y = at(b.i);
      if (!isFinite(x) || !isFinite(y)) return null;
      if ((b.p < a.p && y > x) || (b.p > a.p && y < x)) return { t1: C[a.i].time, t2: C[b.i].time, p1: S.s * a.p, p2: S.s * b.p, name: cfg.corr.name };
      return null;
    }

    /* the move after the raid measured on candle bodies: lowest body at the raid, highest body since */
    function legOf(S, r, i) { let lo = Infinity, hi = -Infinity; for (let k = Math.max(0, r.x - 2); k <= Math.min(i, r.x + 2); k++) lo = Math.min(lo, S.o[k], S.c[k]); const end = r.leg ? Math.min(i, r.leg.i + 1) : i; for (let k = r.x; k <= end; k++) hi = Math.max(hi, S.o[k], S.c[k]); return { lo, hi }; }
    function chop(i) {
      if (i < 40) return false;
      let path = 0; for (let k = i - 19; k <= i; k++) path += Math.abs(C[k].close - C[k - 1].close);
      const eff = path ? Math.abs(C[i].close - C[i - 20].close) / path : 0, since = C[i - 30].time;
      return eff < 0.15 && P.raids.some((r) => r.t >= since) && N.raids.some((r) => r.t >= since);
    }

    /* ---- score one side ---- */
    function judge(S, O, i, now) {
      const s = S.s, r = S.raid, a = A[i], px = S.c[i], parts = [];
      const say = (id, name, ok, detail, pts) => parts.push({ id, name, ok, detail, pts });
      let score = 0; const add = (n) => { score += n; return n; };
      const buy = s > 0;

      /* six rules must hold: together 78 points. Price and the helpers only add to that */
      const biasOk = bias.dir === s;
      say('bias', 'The day chart gives the side', biasOk ? true : bias.dir === 0 ? null : false, bias.text, biasOk ? add(18) : 0);

      const raidOk = !!r && r.w >= 3;
      say('raid', buy ? 'Lows were swept' : 'Highs were swept', raidOk, r ? `${r.name}${raidOk ? '' : ': too small, a named old level is needed'}` : 'Not yet', r ? add(raidOk ? 18 : 6) : 0);

      /* the move that breaks the last small high must leave a gap, or it was only another run on stops */
      const inLeg = (f) => r && r.mss && f.i - 1 > r.x && f.i - 1 <= r.mss.i, sh = !!(r && r.mss && S.fvgs.some(inLeg));
      say('shift', 'Price shifted back', sh ? true : r && r.cisd && !r.mss ? null : false, sh ? (r.mss.big ? 'Structure shift with a gap, strong candle' : 'Structure shift with a gap') : r && r.mss ? 'Broken, but the move left no gap' : r && r.cisd ? 'Change in delivery (CISD), waiting for the shift' : 'Waiting for a shift', sh ? add(16) : r && (r.mss || r.cisd) ? add(6) : 0);

      /* entry zone: a gap of the other side that the move closed through, else the first gap of the move. Wicks may go in, a body beyond the middle may not */
      let z = null, uni = null, turned = null;
      if (sh) for (const f of S.fvgs) if (inLeg(f) && f.st === 'open' && !f.weak && f.top < px) { z = f; break; }
      if (sh) for (const q of S.ifvgs) if (q.st === 'open' && q.i > r.x && q.i <= r.mss.i + 1 && q.f && q.f.i <= r.x + 1 && q.top < px) { turned = q; break; }
      if (z && !turned) for (const q of S.brks) if (q.st === 'open' && Math.min(q.top, z.top) > Math.max(q.bot, z.bot)) uni = { top: Math.min(q.top, z.top), bot: Math.max(q.bot, z.bot), t: z.t };
      if (uni && uni.top >= px) uni = null; /* price is already inside it: then the gap alone counts */
      const zone = turned || uni || z, entry = zone ? zone.top : null; /* the near edge: a strong move does not come back to the middle */
      say('zone', 'Fresh entry gap', !!zone, zone ? (turned ? 'Turned gap: closed through, now the entry' : uni ? 'Unicorn: breaker + gap' : z.disp ? 'First gap of the move, strong candle' : 'First gap of the move') : 'No fresh gap', zone ? add(10) : 0);

      /* cheap or expensive: the half of the move that shifted, and the opening price of this part of the day */
      const M = tc.ny.mins, day0 = L && L.opens, op = !day0 ? null : M >= 810 && day0.o1330 ? ['13:30', day0.o1330] : M >= 570 && M < 810 && (kind === 'index' || kind === 'stock') && day0.o930 ? ['09:30', day0.o930] : M >= 510 && M < 570 && day0.o830 ? ['08:30', day0.o830] : day0.midnight ? ['midnight', day0.midnight] : null;
      const ref = entry ?? px, eq = r ? (r.top + r.ext) / 2 : null, mo = op ? s * op[1].p : null, cheap = eq != null && ref < eq, moOk = mo != null && ref < mo;
      say('price', buy ? 'Buying low (discount)' : 'Selling high (premium)', eq == null ? null : cheap || moOk ? true : false, eq == null ? 'No move to measure yet' : `${cheap ? 'Cheaper' : 'Dearer'} half of the move${mo != null ? `, ${moOk === buy ? 'below' : 'above'} the ${op[0]} open` : ''}`.replace(/^(Cheaper|Dearer)/, (v) => (buy ? v : v === 'Cheaper' ? 'Dearer' : 'Cheaper')), (cheap ? add(4) : 0) + (moOk ? add(2) : 0));

      /* currencies: a wide Asian range has often used up what London could move. The lessons then skip London, here it costs ten points */
      const wideAsia = !!(kind === 'fx' && L && L.adr && L.sess.asia && L.sess.asia.done && tc.session.id === 'london' && L.sess.asia.hi - L.sess.asia.lo > L.adr.v * 0.4);
      const timeOk = !tc.block;
      say('time', 'Right time of day', timeOk ? (tc.prime ? true : null) : false, tc.block ? tc.block.text : `${tc.label}${wideAsia ? ', but Asia already moved a lot: 10 points off' : ''}`, (timeOk ? (tc.prime ? add(8) : 0) : 0) - (wideAsia ? 10 : 0));

      let stop = null, risk = null, tp1 = null, tp2 = null, costR = 0, aim = null, road = null, wall = false;
      if (entry != null) {
        const floor = Math.max(a * 0.6, Math.abs(entry) * 0.0004);
        stop = Math.min(r.ext - a * 0.05, entry - floor); risk = entry - stop; costR = (cost * Math.abs(entry)) / risk;
        /* the road: named prices ahead. Old highs, open gaps of the other side, the middle of the opening gap and of the week gap */
        const T = []; for (const q of O.pools) if (q.st === 'live') T.push({ p: -q.p, name: q.name, w: q.w });
        for (const f of O.fvgs) if (f.st === 'open' && !f.weak && i - f.i <= 300) { const p = -f.top; T.push({ p, name: 'Open gap', w: 2 }); if (p > Math.max(entry, px) && p < entry + risk) wall = true; }
        if (L && L.org && L.org.fill < 0.5) T.push({ p: s * L.org.ce, name: 'Middle of the opening gap', w: 3 }); if (L) for (const g of L.nwogs.slice(-2)) T.push({ p: s * g.ce, name: 'Middle of the week gap', w: 3 });
        T.sort((q, v) => q.p - v.p); aim = T.find((q) => q.w >= 2 && q.p > px && q.p >= entry + 2 * risk && q.p <= entry + 8 * risk) || null; S.draw = aim;
        tp2 = aim ? aim.p : entry + 3 * risk; const near = T.find((q) => q.p > px && q.p >= entry + risk && q.p <= tp2 - 0.4 * risk); tp1 = near ? near.p : aim && tp2 < entry + 2.4 * risk ? tp2 : entry + 2 * risk;
        /* high or low resistance run: how many old highs and lows stand between the entry and the first target. Shown, never scored: it made no difference in the tests */
        let k = 0; for (const Q of [S.highs, S.lows]) for (const q of Q) if (q.i > i - 160 && q.p > entry && q.p < tp1) k++; road = { n: k, kind: k <= 5 ? 'low' : k >= 16 ? 'high' : 'mid', near: near ? near.name : null, wall };
      }
      const clean = !!aim;
      say('path', 'A clear target ahead', entry == null ? null : clean, entry == null ? '–' : clean ? `${aim.name}, ${((aim.p - entry) / risk).toFixed(1)} times the risk away${wall ? '. A gap on the way can slow price down' : ''}` : 'No old high, low or open gap at twice the risk or more', clean ? add(8) : 0);

      /* helpers: small bonuses only */
      let bonus = 0; const notes = [];
      if (tc.silver || tc.macro) { bonus += 2; notes.push(tc.silver ? 'Silver Bullet hour' : 'macro time'); }
      if (uni) { bonus += 4; notes.push('unicorn'); }
      if (turned) notes.push('turned gap');
      if (z && z.bpr) { bonus += 2; notes.push('balanced range'); }
      const lg = r ? legOf(S, r, i) : null; if (entry != null && lg && lg.hi > lg.lo) { const ret = (lg.hi - entry) / (lg.hi - lg.lo); if (ret >= 0.62 && ret <= 0.79) { bonus += 4; notes.push('OTE'); } }
      if (entry != null && S.obs.some((q) => q.st === 'open' && entry >= q.mt && entry <= q.top + a * 0.2)) { bonus += 3; notes.push('order block'); }
      const fp = zone && cfg.first && cfg.first.find((g) => g.s === s && g.t + 2 * MIN <= now && Math.min(s > 0 ? g.top : -g.bottom, zone.top) > Math.max(s > 0 ? g.bottom : -g.top, zone.bot));
      if (fp) { bonus += 5; notes.push('first presented gap'); }
      const sm = smt(S, i); if (sm) { notes.push(`SMT with ${sm.name}`); add(5); }
      add(Math.min(9, bonus));
      say('extra', 'Extra confluence', notes.length ? true : null, notes.length ? notes.join(', ') : 'None', Math.min(9, bonus) + (sm ? 5 : 0));

      /* both sides can be argued: the other side has its own sweep of a named level and its own shift. Then there is no trade */
      const both = !!(O.raid && O.raid.w >= 3 && O.raid.mss && raidOk && sh);
      const isChop = chop(i);
      if (isChop || both) score -= 36;
      if (wideAsia) score -= 10;
      const held = !biasOk && score > 55 ? 'bias' : !timeOk && score > 60 ? 'time' : score > 98 ? 'top' : ''; /* what holds the score down, for the words beside it */
      if (!timeOk) score = Math.min(score, 60);
      if (!biasOk) score = Math.min(score, 55);
      score = Math.max(0, Math.min(98, Math.round(score)));
      const costOk = costR <= set.maxFee, sizeOk = risk == null || risk <= a * 6, halfOk = !set.priceHalf || cheap, aimOk = !set.needTarget || !!aim, gone = tp1 != null && px >= tp1;
      const ready = !!(biasOk && raidOk && sh && zone && timeOk && !isChop && !both && costOk && sizeOk && halfOk && aimOk && !gone && !r.used && score >= set.minScore);
      let why = null;
      if (!ready) why = tc.block ? tc.block.text : bias.dir === 0 ? 'The day chart has no clear side' : !biasOk ? 'Against the day chart' : !raidOk ? (buy ? 'Waiting for a sweep of lows' : 'Waiting for a sweep of highs') : !sh ? (r.mss ? 'Broken without a gap: no real shift' : 'Swept. Waiting for a shift with a gap') : !zone ? (S.fvgs.some((f) => inLeg(f) && f.st === 'open' && !f.weak) ? 'Shifted. Waiting for price to leave the gap' : 'Shifted, but the gap of the move is used up') : both ? 'Both sides can be argued: no trade' : isChop ? 'Seek and destroy: both sides are being raided' : !clean ? 'No old high or low in reach to aim at' : !costOk ? `Fees would eat ${Math.round(costR * 100)}% of the risk` : !sizeOk ? 'Stop would be too wide' : !halfOk ? `Price is in the ${buy ? 'expensive' : 'cheap'} half of the move` : !aimOk ? 'No old high or low in reach to aim at' : gone ? 'Price is already at the first target: too late' : r.used ? 'This sweep was already used' : 'Not enough points yet';
      let model = 'Sweep + shift';
      if (uni) model = 'Unicorn'; else if (fp) model = 'First presented gap'; else if (tc.silver) model = 'Silver Bullet'; else if (turned) model = 'Turned gap'; else if (r && day0 && ((kind === 'index' || kind === 'stock') ? M >= 570 && M < 660 && day0.o930 && r.ext < s * day0.o930.p && C[r.x].time >= day0.o930.t : M >= 0 && M < 420 && day0.midnight && r.ext < s * day0.midnight.p && C[r.x].time >= day0.midnight.t)) model = 'Judas swing';
      return { s, side: buy ? 'BULL' : 'BEAR', score, need: set.minScore, held, parts, ready, why, model, entry, stop, risk, tp1, tp2, costR, notes, smt: sm, chop: isChop, both, zone, raid: r, draw: S.draw, road };
    }

    /* ---- one closed candle ---- */
    function push(b) {
      const i = C.length; C.push(b);
      const pc = i ? C[i - 1].close : b.open, tr = Math.max(b.high - b.low, Math.abs(b.high - pc), Math.abs(b.low - pc));
      const pa = i ? A[i - 1] : tr; A.push(i < 14 ? (pa * i + tr) / (i + 1) : (pa * 13 + tr) / 14);
      const now = b.time + tfMs;
      if (cfg.feed) L = levelsAt(cfg.feed, now, set);
      update(P, i, now); update(N, i, now);
      if (i < 4) return null;
      crossSides(P, N, i); crossSides(N, P, i); P.opp = N.fvgs; N.opp = P.fvgs;
      const gapNow = L && L.org ? (L.org.top - L.org.bottom) / L.org.ce : null;
      tc = timeContext(now, { kind, settings: set, events: cfg.events, gap: gapNow });
      const x = htf ? htf.at(now) : { dir: 0, ready: false }, y = dly ? dly.at(now) : { dir: 0, ready: false };
      const dir = y.ready ? y.dir : x.dir; /* the hour chart only speaks while the day chart is not there yet */
      const word = (q) => (!q.ready ? 'loading' : q.dir > 0 ? 'up' : q.dir < 0 ? 'down' : 'sideways');
      bias = { dir, htf: x, daily: y, text: `Day chart ${word(y)}${cfg.htf && cfg.htf.ms === DAY && y.ready ? '' : `, ${cfg.htf ? cfg.htf.label : 'HTF'} ${word(x)}`}` };

      let event = null;
      if (active) event = follow(b, now);
      evs = { 1: judge(P, N, i, now), '-1': judge(N, P, i, now) };
      if (!cfg.quiet && !active && i >= 60 && now >= coolUntil) {
        const e = evs[1].ready && evs[-1].ready ? null : evs[1].ready ? evs[1] : evs[-1].ready ? evs[-1] : null;
        if (e && !(set.onePerDay && fills.get(tc.ny.day))) event = arm(e, i, now);
      }
      return event;
    }

    function arm(e, i, now) {
      const s = e.s, R = e.raid, m = tc.ny.mins, stop = m < 300 ? 300 : m < 690 ? 690 : m < 960 ? 960 : 0; /* a waiting order of the morning is pulled at 11:30, nothing works into the lunch */
      active = {
        id: `${cfg.id || ''}|${now}|${e.side}`, time: now, barTime: C[i].time, side: e.side, model: e.model, score: e.score, grade: e.score >= 88 ? 'A+' : 'A',
        entry: s * e.entry, sl: s * e.stop, tp1: s * e.tp1, tp2: s * e.tp2, risk: e.risk, costR: e.costR, notes: e.notes, raid: e.raid.name, draw: e.draw ? e.draw.name : null,
        session: tc.label, expires: stop && kind !== 'crypto' ? Math.max(now + tfMs, Math.min(now + hold, nyAt(tc.ny.day, stop))) : now + hold, st: 'ARMED', r: null, miss: e.parts.filter((x) => x.id !== 'extra' && x.ok !== true).map((x) => x.id),
        /* the rules as they stood at this moment. The setup check and the story show these, not the rules of a later candle */
        rules: { need: e.need, held: e.held, parts: e.parts.map(({ id, name, ok, detail, pts }) => ({ id, name, ok, detail, pts })), raid: { name: R.name, from: R.from, p: s * R.ext, t: C[R.x].time }, zone: e.zone ? { top: e.zone.top, bot: e.zone.bot, t: e.zone.t } : null }
      };
      e.raid.used = true;
      signals.push(active);
      return { type: 'armed', signal: active };
    }
    function follow(b, now) {
      const g = active, was = g.st, type = track(g, b, now, set, cost);
      if (was === 'ARMED' && g.filledAt) { const d = nyDay(b.time); fills.set(d, (fills.get(d) || 0) + 1); }
      if (type === 'over' || type === 'closed') { active = null; if (g.r < 0) coolUntil = now + 15 * MIN; }
      return type && { type, signal: g };
    }

    /* ---- what the screen needs, in real prices and times ---- */
    function zonesOf(S) {
      const s = S.s, out = [], put = (kind, q, extra) => out.push({ kind, s, top: s > 0 ? q.top : -q.bot, bottom: s > 0 ? q.bot : -q.top, t: q.t, end: q.st === 'open' ? null : q.end, ...extra });
      for (const f of S.fvgs) if (f.st === 'open') put('FVG', f, { deep: f.deep, disp: f.disp, touch: f.touch, idx: f.i });
      for (const f of S.ifvgs) if (f.st === 'open') put('IFVG', f, { idx: f.i, inv: f.inv });
      for (const q of S.obs) if (q.st === 'open') put('OB', q, { mt: s * q.mt, raid: q.raid, idx: q.i });
      for (const q of S.brks) if (q.st === 'open') put('BRK', q, { idx: q.i });
      for (const q of S.props) if (q.st === 'open') put('PROP', q, { mt: s * q.mt, idx: q.i });
      for (const q of S.rejs) if (q.st === 'open') put('REJ', q, { idx: q.i });
      for (const q of S.susp) if (q.st === 'open') put('SUSP', q, { idx: q.i });
      for (const q of S.vis) if (q.st === 'open') put('VI', q, { idx: q.i });
      for (const q of S.bprs) if (q.st === 'open') put('BPR', q, { idx: q.i });
      for (const q of S.brks) if (q.st === 'open') for (const f of S.fvgs) if (f.st === 'open') { const top = Math.min(q.top, f.top), bot = Math.max(q.bot, f.bot); if (top > bot) put('UNI', { top, bot, t: f.t, st: 'open' }, { idx: f.i }); }
      return out;
    }
    function view() {
      const n = C.length; if (n < 30 || !evs) return null;
      const focus = active ? (active.side === 'BULL' ? 1 : -1) : bias.dir || (evs[1].score >= evs[-1].score ? 1 : -1), ev = evs[focus], S = focus > 0 ? P : N, r = S.raid;
      let ote = null, sd = null;
      if (r && r.top - r.ext > A[n - 1]) {
        const g = legOf(S, r, n - 1), w = g.hi - g.lo, f = (k) => S.s * (g.hi - k * w);
        if (r.mss && w > 0) ote = { s: S.s, a: f(0.62), mid: f(0.705), b: f(0.79), t: C[r.x].time };
        /* the first leg after the raid is over when a small high stands. From then on it does not move any more */
        if (r.leg) sd = { s: S.s, t: C[r.x].time, list: project(S.s > 0 ? r.leg.hi : -r.ext, S.s > 0 ? r.ext : -r.leg.hi, S.s) };
      }
      const pools = [];
      for (const X of [P, N]) for (const q of X.pools) if (q.st === 'live' && (q.w >= 2 || n - q.i < 60)) pools.push({ s: X.s, p: X.s * q.p, t: q.t, w: q.w, name: q.name });
      const px = C[n - 1].close, up = pools.filter((q) => q.s < 0 && q.p > px && q.w >= 2).sort((a, b) => a.p - b.p)[0] || null, dn = pools.filter((q) => q.s > 0 && q.p < px && q.w >= 2).sort((a, b) => b.p - a.p)[0] || null;
      const flat = (X, k) => X[k].map((q) => ({ ...q, s: X.s, p: X.s * q.p, level: q.level != null ? X.s * q.level : undefined, deep: q.deep != null ? X.s * q.deep : undefined }));
      return {
        n, price: px, atr: A[n - 1], lastTime: C[n - 1].time, closed: C[n - 1].time + tfMs, tc, bias, levels: L, week: cfg.feed ? weekShape(cfg.feed, C[n - 1].time + tfMs) : null, pools, above: up, below: dn, draw: bias.dir > 0 ? up : bias.dir < 0 ? dn : null,
        zones: [...zonesOf(P), ...zonesOf(N)], raids: [...flat(P, 'raids'), ...flat(N, 'raids')].sort((a, b) => a.t - b.t), shifts: [...flat(P, 'shifts'), ...flat(N, 'shifts')].sort((a, b) => a.t - b.t),
        ote, sd, first: cfg.first || [], focus: focus > 0 ? 'BULL' : 'BEAR', ev, other: evs[-focus], smt: evs[1].smt ? { ...evs[1].smt, s: 1 } : evs[-1].smt ? { ...evs[-1].smt, s: -1 } : null,
        chop: ev.chop, signal: active, signals
      };
    }

    return { push, view, refresh, signals, get bars() { return C; }, get openGap() { return L && L.org ? (L.org.top - L.org.bottom) / L.org.ce : null; }, get active() { return active; }, stats: () => record(signals), config: cfg, settings: set, sides: { P, N } };
  }

  /* Moves one signal forward by one closed candle. The engine and the saved history both use this. */
  function track(g, b, now, set, cost) {
    const s = g.side === 'BULL' ? 1 : -1;
    const over = (st) => { g.st = st; g.endedAt = now; return 'over'; };
    const closed = () => { g.st = 'DONE'; g.endedAt = now; g.r = g.trade.pnl; g.out = g.trade.status; return 'closed'; };
    if (g.st === 'ARMED') {
      if (b.time >= g.expires) return over('EXPIRED'); /* it ran out while the market was closed */
      /* a touch is not a fill: price must trade through the order */
      const hit = s > 0 ? b.low < g.entry : b.high > g.entry, gone = s > 0 ? b.high >= g.tp1 : b.low <= g.tp1;
      if (!hit) return gone ? over('MISSED') : now >= g.expires ? over('EXPIRED') : null;
      g.st = 'FILLED'; g.filledAt = b.time;
      g.trade = Desk.make({ side: g.side, entry: g.entry, sl: g.sl, tp: g.tp1, tp2: g.tp2, qty: 1 / g.risk, cost, openedAt: b.time, ...(g.own ? { own: g.own } : {}) });
      /* same candle: only a stop can count, never a profit */
      return Desk.step(g.trade, { open: g.entry, high: s > 0 ? g.entry : b.high, low: s > 0 ? b.low : g.entry, close: b.close, time: b.time, end: now }, set).closed ? closed() : 'filled';
    }
    const ev = Desk.step(g.trade, g.own ? { open: b.open, high: b.high, low: b.low, close: b.close, time: b.time, end: now } : b, set);
    return ev.closed ? closed() : ev.list.length ? 'update' : null;
  }

  /* honest record: only filled signals, after costs */
  function record(list) {
    const done = list.filter((g) => g.st === 'DONE'), n = done.length;
    let w = 0, sum = 0, gp = 0, gl = 0, eq = 0, pk = 0, dd = 0;
    for (const g of done) { if (g.r > 0.02) w++; sum += g.r; if (g.r > 0) gp += g.r; else gl -= g.r; eq += g.r; pk = Math.max(pk, eq); dd = Math.max(dd, pk - eq); }
    return { all: list.length, n, wins: w, winRate: n ? w / n : 0, avg: n ? sum / n : 0, sum, pf: gl ? gp / gl : gp ? 99 : 0, dd };
  }

  /* ================================================================== 6. Trade manager
     One set of code runs demo trades, practice trades, engine signals and long tests.
     If one candle touches both the stop and a target, the stop counts.
     own: a trade can bring its own rule, { share, hold, out }: the part that is taken at the target, whether the stop stays where it is,
     and the moment at which everything that is left is closed at the price of that moment. Then the settings for partials and stop steps do not count. */
  const Desk = {
    isOpen: (t) => /^(OPEN|RUN)/.test(t.status || ''),
    /* a trade must have the stop on the losing side and the targets on the winning side */
    check({ side, entry, sl, tp, tp2, plain }) {
      const s = side === 'BULL' ? 1 : -1; if (plain) tp = entry + s * Math.abs(entry - sl), tp2 = null; /* plain: no target, a rule closes it */
      if (![entry, sl, tp].every((v) => Number.isFinite(v) && v > 0)) return 'Fill in entry, stop and target';
      if (s * (entry - sl) <= 0) return `Stop must be ${s > 0 ? 'below' : 'above'} the entry for a ${s > 0 ? 'buy' : 'sell'}`;
      if (s * (tp - entry) <= 0) return `Target must be ${s > 0 ? 'above' : 'below'} the entry for a ${s > 0 ? 'buy' : 'sell'}`;
      if (tp2 != null && s * (tp2 - tp) < 0) return 'The second target must be further than the first';
      return null;
    },
    make(o) {
      const risk = Math.abs(o.entry - o.sl);
      const t = { ...o, initSL: o.sl, initTP: o.tp, initRisk: risk, tp2: o.tp2 ?? o.tp, halfCutDone: false, partialTaken: false, realizedPnl: 0, left: 1, step: 0, status: 'OPEN', pnl: 0 };
      t.realizedPnl -= (t.qty * t.entry * (o.cost || 0)) / 2;
      return t;
    },
    pay(t, part, px) {
      const s = t.side === 'BULL' ? 1 : -1, q = t.qty * part;
      t.realizedPnl += s * (px - t.entry) * q - (q * px * (t.cost || 0)) / 2;
      t.left = Math.max(0, (t.left ?? (t.partialTaken ? 0.2 : 1)) - part);
    },
    /* profit or loss if the trade closed at this price, fees included */
    worth(t, px) {
      const s = t.side === 'BULL' ? 1 : -1, left = t.left ?? (t.partialTaken ? 0.2 : 1), q = t.qty * left;
      return (t.realizedPnl || 0) + s * (px - t.entry) * q - (q * px * (t.cost || 0)) / 2;
    },
    finish(t, px, status, time) { Desk.pay(t, t.left ?? (t.partialTaken ? 0.2 : 1), px); t.left = 0; t.pnl = t.realizedPnl; t.exitPrice = px; t.status = status; t.closedAt = time; },
    step(t, b, set = DEFAULTS) {
      const s = t.side === 'BULL' ? 1 : -1, list = [], fav = s > 0 ? b.high : b.low, adv = s > 0 ? b.low : b.high;
      const own = t.own || null, share = own && own.share ? own.share : set.partial === '2016' ? 0.25 : 0.8, tag = `${Math.round(share * 100)}%`;
      const done = () => ({ closed: true, list }), end = b.end || b.time;
      /* the clock was first: this price is the first one after the hour at which the trade had to end */
      if (own && own.out && b.time >= own.out) { Desk.finish(t, b.open, 'CLOCK', b.time); t.status = t.pnl >= 0 ? 'CLOCK (+)' : 'CLOCK (−)'; list.push('clock'); return done(); }
      if (s * (adv - t.sl) <= 0) {
        const px = s * (b.open - t.sl) < 0 ? b.open : t.sl, R = (s * (px - t.entry)) / t.initRisk;
        Desk.finish(t, px, t.partialTaken ? (own ? `WIN (${t.tag || tag}, stop)` : `WIN (${t.tag || tag}+BE)`) : R > -0.05 ? 'FLAT (BE)' : R > -0.6 ? 'LOSS (-½R)' : R > -0.9 ? 'LOSS (-¾R)' : 'LOSS (SL)', b.time);
        list.push('stop'); return done();
      }
      if (t.plain) return { closed: false, list };
      if (own) {
        if (!t.partialTaken && s * (fav - t.tp) >= 0) {
          if (share > 0.999) { Desk.finish(t, t.tp, 'WIN (TP2)', b.time); list.push('tp2'); return done(); }
          Desk.pay(t, share, t.tp); t.partialTaken = true; t.tag = tag; t.status = `RUN (${tag} ✓)`; list.push('tp1');
        }
        if (own.out && end >= own.out) { Desk.finish(t, b.close, 'CLOCK', end); t.status = t.pnl >= 0 ? 'CLOCK (+)' : 'CLOCK (−)'; list.push('clock'); return done(); }
        return { closed: false, list };
      }
      if (!t.partialTaken && s * (fav - t.tp) >= 0) {
        Desk.pay(t, share, t.tp); t.partialTaken = true; t.tag = tag; t.status = `RUN (${tag} ✓)`; list.push('tp1');
        const be = t.entry + s * t.entry * (t.cost || 0); if (s * (be - t.sl) > 0) t.sl = be;
        if (s * (fav - t.tp2) >= 0 && (t.tp2 === t.tp || s * (adv - t.sl) > 0)) { /* one target only: nothing can come in between */ Desk.finish(t, t.tp2, 'WIN (TP2)', b.time); list.push('tp2'); return done(); }
      } else if (t.partialTaken && s * (fav - t.tp2) >= 0) { Desk.finish(t, t.tp2, 'WIN (TP2)', b.time); list.push('tp2'); return done(); }
      if (!t.partialTaken && set.stopSteps) {
        const go = (s * (fav - t.entry)) / (s * (t.tp - t.entry)), want = go >= 0.75 ? 3 : go >= 0.5 ? 2 : go >= 0.25 ? 1 : 0;
        if (want > (t.step || 0)) {
          t.step = want; const sl = want === 3 ? t.entry : t.entry - s * t.initRisk * (want === 2 ? 0.5 : 0.75);
          if (s * (sl - t.sl) > 0) { t.sl = sl; if (want >= 2) t.halfCutDone = true; list.push(want === 3 ? 'be' : 'trim'); }
        }
      }
      return { closed: false, list };
    }
  };

  function stripTimestamps(str) {
    if (!str) return '';
    const t = String(str).replace(/[\[\(]?\b\d{1,2}:\d{2}(:\d{2})?\b[\]\)]?/g, ' ').replace(/\[[^\]]+\]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^[^A-Za-z]+/, '');
    return t.length > 1 ? t[0].toUpperCase() + t.slice(1) : t;
  }

  root.ICTEngine = {
    MIN, HOUR, DAY, ny, nyDay, nyMins, nyAt, nyOffset, hm, getNYTimeParts, stripTimestamps,
    SESSIONS, MACROS, SILVER, DEFAULTS, timeContext, newsGuard, marketOpen, season,
    makeFeed, levelsAt, tradeDay, weekProfile, weekShape, firstPresented, project, biasTrack, dayTrack, create, track, record, Desk
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.ICTEngine;
})(typeof window !== 'undefined' ? window : globalThis);
