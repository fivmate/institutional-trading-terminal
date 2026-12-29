/**
 * Institutional Trading Terminal // Newswire
 *
 * 1. Calendar : release dates copied from the official pages (read on 22 December 2026)
 *      Jobs, CPI, PPI  bls.gov/schedule/2027        PCE and GDP   bea.gov/news/schedule
 *      Fed decisions   federalreserve.gov           Retail sales  census.gov/retail/release_schedule.html
 *      ECB decisions   ecb.europa.eu                Bank of England decisions  bankofengland.co.uk
 *      UK inflation, jobs and growth  ons.gov.uk/releasecalendar
 *      Euro area inflation and growth  ec.europa.eu/eurostat, release calendar (it gives the day, 11:00 is the usual hour)
 *      US holidays     nyse.com/markets/hours-calendars
 * 2. Shield   : tells the engine when to stand aside (the rules are in ict_engine.js, newsGuard)
 * 3. Wire     : headlines from your own feed address, your own flashes, and what the terminal sees
 */
window.NewsRadar = (function () {
  'use strict';
  const E = window.ICTEngine, MIN = 6e4, DAY = 864e5;
  const KEY = { custom: 'ict_v45_custom_news', prefs: 'ict_v45_news_prefs', wire: 'ict_v47_breaking_wire', url: 'ict_v47_wire_url', panic: 'ict_v47_panic_until' };
  const LAST_DAY = '2027-12-31';
  const now = () => (window.Feeds ? window.Feeds.now() : Date.now());
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (_) { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* storage full or blocked */ } };

  const dayOf = (iso) => Math.round(Date.parse(iso + 'T00:00:00Z') / DAY);
  const isoOf = (day) => new Date(day * DAY).toISOString().slice(0, 10);
  /* European clocks change on the last Sunday of March and October at 01:00 UTC */
  const lastSunday = (y, m) => { const d = new Date(Date.UTC(y, m + 1, 0)); return Date.UTC(y, m, d.getUTCDate() - d.getUTCDay(), 1); };
  const summerEU = (t) => { const y = new Date(t).getUTCFullYear(); return t >= lastSunday(y, 2) && t < lastSunday(y, 9); };
  const europe = (iso, h, m, winterOffset) => { const t = Date.parse(iso + 'T00:00:00Z') + h * 36e5 + m * MIN; return t - (winterOffset + (summerEU(t) ? 1 : 0)) * 36e5; };

  const Y = (y, list) => list.split(' ').map((d) => `${y}-${d}`);
  const NY = (code, title, mins, dates, impact = 'HIGH', cur = 'USD') => dates.map((d) => ({ code, title, cur, impact, ts: E.nyAt(dayOf(d), mins) }));
  const HOLIDAYS = { '2026-12-25': 'Christmas Day', '2027-01-01': 'New Year', '2027-01-18': 'Martin Luther King Day', '2027-02-15': "Presidents' Day", '2027-03-26': 'Good Friday', '2027-05-31': 'Memorial Day', '2027-06-18': 'Juneteenth (observed)', '2027-07-05': 'Independence Day (observed)', '2027-09-06': 'Labor Day', '2027-11-25': 'Thanksgiving', '2027-12-24': 'Christmas (observed)' };

  function usual() {
    /* not on an official list here: the usual weekday, medium importance */
    const out = [], end = dayOf(LAST_DAY);
    for (let d = dayOf('2026-12-24'); d <= end; d++) if ((d + 4) % 7 === 4) { const h = HOLIDAYS[isoOf(d)]; out.push({ code: 'CLAIMS', title: 'Weekly jobless claims', cur: 'USD', impact: 'MED', usual: true, ts: E.nyAt(h ? d - 1 : d, 510) }); }
    for (let m = 0; m < 12; m++) {
      let d = Math.round(Date.UTC(2027, m, 1) / DAY), k = 0;
      for (; k < 3; d++) { const wd = (d + 4) % 7; if (wd === 0 || wd === 6 || HOLIDAYS[isoOf(d)]) continue; k++; if (k === 1) out.push({ code: 'ISM', title: 'ISM factory survey', cur: 'USD', impact: 'MED', usual: true, ts: E.nyAt(d, 600) }); if (k === 3) out.push({ code: 'ISM', title: 'ISM services survey', cur: 'USD', impact: 'MED', usual: true, ts: E.nyAt(d, 600) }); }
    }
    return out;
  }

  const OFFICIAL = [
    ...NY('NFP', 'US jobs report (NFP)', 510, Y(2027, '01-08 02-05 03-05 04-02 05-07 06-04 07-02 08-06 09-03 10-08 11-05 12-03')),
    ...NY('CPI', 'US inflation (CPI)', 510, Y(2027, '01-13 02-11 03-10 04-13 05-12 06-10 07-14 08-11 09-14 10-14 11-10 12-10')),
    ...NY('PPI', 'US producer prices (PPI)', 510, Y(2027, '01-14 02-12 03-12 04-14 05-13 06-11 07-15 08-10 09-10 10-15 11-12 12-15')),
    ...NY('FOMC', 'Fed rate decision', 840, Y(2027, '01-27 03-17 04-28 06-09 07-28 09-15 11-17')),
    ...NY('PCE', 'US PCE inflation and GDP', 510, ['2026-12-23', ...Y(2027, '01-28 02-25 03-31 04-29 05-27 06-25 07-29 08-25 09-30 10-28 11-24 12-22')]),
    ...NY('RETAIL', 'US retail sales', 510, Y(2027, '01-15 02-17 03-16 04-16 05-14 06-16 07-16 08-16 09-16 10-15 11-16 12-15')),
    ...Y(2027, '02-04 03-18 04-29 06-10 07-22 09-09 10-28 12-16').map((d) => ({ code: 'ECB', title: 'ECB rate decision', cur: 'EUR', impact: 'HIGH', ts: europe(d, 14, 15, 1) })),
    ...Y(2027, '02-04 03-18 04-29 06-17 07-29 09-16 11-04 12-16').map((d) => ({ code: 'BOE', title: 'Bank of England decision', cur: 'GBP', impact: 'HIGH', ts: europe(d, 12, 0, 0) })),
    /* 07:00 in London is 02:00 in New York: the first minutes of the London killzone */
    ...Y(2027, '01-20 02-17 03-24 04-21 05-19 06-16 07-21 08-18 09-15 10-20 11-17 12-15').map((d) => ({ code: 'UKCPI', title: 'UK inflation (CPI)', cur: 'GBP', impact: 'HIGH', ts: europe(d, 7, 0, 0) })),
    ...Y(2027, '01-19 02-16 03-16 04-20 05-18 06-15 07-20 08-17 09-14 10-19 11-16 12-14').map((d) => ({ code: 'UKJOBS', title: 'UK jobs report', cur: 'GBP', impact: 'HIGH', ts: europe(d, 7, 0, 0) })),
    ...Y(2027, '01-15 02-12 03-11 04-14 05-14 06-17 07-14 08-13 09-10 10-14 11-12 12-10').map((d) => ({ code: 'UKGDP', title: 'UK growth (GDP)', cur: 'GBP', impact: 'MED', ts: europe(d, 7, 0, 0) })),
    ...Y(2027, '01-06 02-02 03-02 04-01 05-03 06-01 07-01 08-03 09-01 10-01 11-04 12-01').map((d) => ({ code: 'EUCPI', title: 'Euro area inflation, first count', cur: 'EUR', impact: 'HIGH', usual: true, ts: europe(d, 11, 0, 1) })),
    ...Y(2027, '01-29 04-30 07-30 10-29').map((d) => ({ code: 'EUGDP', title: 'Euro area growth (GDP), first count', cur: 'EUR', impact: 'MED', usual: true, ts: europe(d, 11, 0, 1) })),
    /* this week, kept from the old calendar */
    ...NY('CONF', 'US consumer confidence', 600, ['2026-12-22']),
    ...NY('DGO', 'US durable goods orders', 510, ['2026-12-23']),
    ...NY('HOMES', 'US new home sales', 600, ['2026-12-23'], 'MED'),
    ...NY('EARLY', 'US markets close early, at 13:00 New York time', 780, ['2026-12-24', '2027-11-26'], 'MED'),
    ...Object.entries(HOLIDAYS).map(([d, n]) => ({ code: 'HOL', title: n, cur: 'USD', impact: 'HIGH', allDay: true, ts: E.nyAt(dayOf(d), 0) })),
    ...usual()
  ].map((e) => ({ id: `${e.code}-${e.ts}`, ...e }));

  /* ------------------------------------------------ your own events */
  let all = null;
  function events() {
    if (!all) {
      const mine = [].concat(read(KEY.custom, [])).filter((e) => e && e.id).map((e) => ({ id: e.id, code: 'OWN', title: e.title, cur: e.cur || 'USD', impact: e.impact === 'MED' ? 'MED' : 'HIGH', ts: Date.parse(e.iso), custom: true })).filter((e) => Number.isFinite(e.ts));
      all = [...OFFICIAL, ...mine].sort((a, b) => a.ts - b.ts);
    }
    return all;
  }
  function addEvent({ date, time, cur, impact, title }) {
    const [h, m] = String(time || '').split(':').map(Number), name = String(title || '').trim().slice(0, 60);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || !Number.isFinite(h) || !Number.isFinite(m) || !name) return null;
    const e = { id: 'c_' + now(), iso: new Date(E.nyAt(dayOf(date), h * 60 + m)).toISOString(), cur: String(cur || 'USD').toUpperCase(), impact: impact === 'MED' ? 'MED' : 'HIGH', title: name, custom: true };
    write(KEY.custom, [...[].concat(read(KEY.custom, [])).filter((e) => e && e.id), e]); all = null; return e;
  }
  function removeEvent(id) { write(KEY.custom, [].concat(read(KEY.custom, [])).filter((e) => e && e.id).filter((e) => e.id !== id)); all = null; }

  /* US news moves everything. Euro and pound news only matter where the euro or the pound is one side of the price. */
  const touches = (e, marketId) => !marketId || e.cur === 'USD' || e.cur === 'XAU' || String(marketId).includes(e.cur) || (((window.Feeds && window.Feeds.market(marketId)) || {}).cur || '') === e.cur;
  const forMarket = (marketId) => events().filter((e) => touches(e, marketId));
  function upcoming({ med = true, marketId = null, count = 8, from = now() } = {}) {
    return events().filter((e) => (e.allDay ? e.ts + DAY > from : e.ts > from - 15 * MIN) && (med || e.impact === 'HIGH') && touches(e, marketId)).slice(0, count);
  }
  const between = (a, b, marketId) => events().filter((e) => e.ts >= a && e.ts < b && touches(e, marketId));

  function countdown(ts, t = now()) {
    const m = Math.round((ts - t) / MIN);
    if (m <= 0) return m > -15 ? 'now' : ago(ts, t);
    if (m < 60) return `in ${m} min`;
    if (m < 1440) return `in ${Math.floor(m / 60)} h ${m % 60} min`;
    const day = (x) => (window.Clock && window.App && window.App.set ? window.Clock.parts(x, window.App.set).day : Math.floor(x / DAY)), d = Math.max(1, day(ts) - day(t)); return `in ${d} day${d > 1 ? 's' : ''}`; /* days on the calendar */
  }
  function ago(ts, t = now()) {
    const s = Math.max(0, Math.round((t - ts) / 1000));
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.floor(s / 60)} min ago`;
    if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
    const d = Math.floor(s / 86400); return `${d} day${d > 1 ? 's' : ''} ago`;
  }

  /* ------------------------------------------------ pause button */
  let held = null; /* only used when the browser does not let the page save */
  const pausedFor = (t = now()) => { let u = held || 0; if (held == null) { try { u = +localStorage.getItem(KEY.panic) || 0; } catch (_) { /* blocked */ } } return u > t ? Math.ceil((u - t) / MIN) : 0; };
  const pause = (mins) => { const u = mins ? now() + mins * MIN : 0; try { localStorage.setItem(KEY.panic, String(u)); held = null; } catch (_) { held = u; } };

  const prefs = () => ({ includeMed: false, shieldEnabled: true, open: false, tab: 'calendar', wireCat: 'ALL', ...read(KEY.prefs, {}) });
  const setPrefs = (p) => write(KEY.prefs, { ...prefs(), ...p });

  /* ------------------------------------------------ headline wire */
  const wireAll = () => { const w = read(KEY.wire, []); return Array.isArray(w) ? w.filter((x) => x && x.text && !/^w_seed/.test(x.id || '')) : []; };
  function wire(cat = 'ALL') {
    const l = wireAll().sort((a, b) => (b.ts || 0) - (a.ts || 0));
    return cat === 'URGENT' ? l.filter((x) => x.urgent) : cat === 'ALL' ? l : l.filter((x) => x.tag === cat);
  }
  /* news: a headline of a news desk, with its address, its topic and the markets it can move. They have their own room in the list, so they never push out your own lines */
  function post({ tag = 'MACRO', source = 'You', text = '', urgent = false, key = null, ts = now(), url = '', topic = '', mk = null, news = false }) {
    const clean = String(text).replace(/\s+/g, ' ').trim().slice(0, 260), list = wireAll();
    if (!clean || (key && list.some((x) => x.dedupKey === key))) return null;
    const x = { id: `w_${ts}_${Math.random().toString(36).slice(2, 7)}`, ts, tag, source: String(source).slice(0, 24), text: clean, urgent: !!urgent, dedupKey: key, ...(url ? { url: String(url).slice(0, 300) } : {}), ...(topic ? { topic } : {}), ...(mk ? { mk } : {}), ...(news ? { news: true } : {}) };
    const l = [x, ...list].sort((a, b) => b.ts - a.ts); let a = 0, b = 0; write(KEY.wire, l.filter((q) => (q.news ? ++a <= 110 : ++b <= 60))); return x;
  }
  const mark = (id, o) => write(KEY.wire, wireAll().map((x) => (x.id === id ? { ...x, ...o } : x)));
  const unpost = (id) => write(KEY.wire, wireAll().filter((x) => x.id !== id));

  /* whole words only: "whether" is not "eth", "award" is not "war" */
  const tagOf = (s) => (/\b(gold|xau|silver|bullion|paxg)\b/i.test(s) ? 'GOLD' : /\b(btc|bitcoin|crypto|cryptocurrency|eth|ether|ethereum|solana|stablecoins?)\b/i.test(s) ? 'CRYPTO' : 'MACRO');
  const isUrgent = (s) => /\b(breaking|just in|urgent|fed|fomc|powell|cpi|pce|nfp|payrolls|war|tariffs?|rate (cut|hike)s?)\b/i.test(s);
  let heldUrl = '';
  const wireUrl = () => { try { return (localStorage.getItem(KEY.url) || '').trim(); } catch (_) { return heldUrl; } };
  function setWireUrl(u) {
    const s = String(u || '').trim();
    if (s && !/^https:\/\//i.test(s) && !/^http:\/\/(localhost|127\.0\.0\.1)/i.test(s)) return false;
    try { localStorage.setItem(KEY.url, s); } catch (_) { heldUrl = s; } return true;
  }
  async function pollWire() {
    const url = wireUrl(); if (!url) return { ok: false, added: 0 };
    try {
      const d = await window.Feeds.getJSON(url, 9000), rows = Array.isArray(d) ? d : d.items || d.articles || d.data || [];
      let added = 0;
      for (const r of rows.slice(0, 15)) {
        const h = r && (r.title || r.headline || r.text); if (!h) continue;
        const when = Date.parse(r.pubDate || r.publishedAt || r.date || r.time || '');
        const ts = Number.isFinite(when) && when <= now() + MIN ? when : now();
        if (now() - ts > 3 * DAY) continue;
        if (post({ tag: tagOf(h), source: (r.source && r.source.name) || r.author || 'Your feed', text: h, urgent: isUrgent(h), key: 'ext_' + String(h).slice(0, 60), ts })) added++;
      }
      return { ok: true, added };
    } catch (_) { return { ok: false, added: 0 }; }
  }

  /* what a piece of news moves, in words */
  const moves = (e) => ({ EUR: 'the euro', GBP: 'the pound', JPY: 'the yen', XAU: 'gold' }[e.cur] || 'gold, the indices and the dollar');
  /* the news list for the calendar of a phone, with reminders. before: minutes, for example [60, 15] */
  function ics(list, { before = [15], name = 'Big news for traders', made = now() } = {}) {
    const two = (n) => String(n).padStart(2, '0'), stamp = (t) => { const d = new Date(t); return `${d.getUTCFullYear()}${two(d.getUTCMonth() + 1)}${two(d.getUTCDate())}T${two(d.getUTCHours())}${two(d.getUTCMinutes())}00Z`; }, words = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'), size = (c) => { const p = c.codePointAt(0); return p < 128 ? 1 : p < 2048 ? 2 : p < 65536 ? 3 : 4; };
    const fold = (l) => { let o = '', n = 0; for (const c of l) { const k = size(c); if (n + k > 73) { o += '\r\n '; n = 1; } o += c; n += k; } return o; }, date = (d) => isoOf(d).replace(/-/g, '');
    const one = (e) => { const id = `${e.custom ? e.id : `${e.code}-${stamp(e.ts)}`}@institutional-trading-terminal`, d = E.ny(e.ts).day; return ['BEGIN:VEVENT', `UID:${id}`, `DTSTAMP:${stamp(made)}`, ...(e.allDay ? [`DTSTART;VALUE=DATE:${date(d)}`, `DTEND;VALUE=DATE:${date(d + 1)}`] : [`DTSTART:${stamp(e.ts)}`, `DTEND:${stamp(e.ts + 15 * MIN)}`]), `SUMMARY:${words(e.allDay ? `${e.title}: US markets closed` : e.title)}`, `DESCRIPTION:${words(e.allDay ? 'No trades on this day.' : `Moves ${moves(e)}.${e.impact === 'HIGH' ? ' Stand aside before it and right after it.' : ''}${e.usual ? ' Usual time, it can still move.' : ''}`)}`, 'TRANSP:TRANSPARENT', ...(e.allDay ? [] : before.flatMap((m) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `TRIGGER:-PT${m}M`, `DESCRIPTION:${words(`${e.title} in ${m} minutes`)}`, 'END:VALARM'])), 'END:VEVENT']; };
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Institutional Trading Terminal//Big news//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${words(name)}`, 'REFRESH-INTERVAL;VALUE=DURATION:P1D', 'X-PUBLISHED-TTL:P1D', ...list.flatMap(one), 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
  }

  return { events, touches, moves, ics, forMarket, upcoming, between, addEvent, removeEvent, countdown, ago, pausedFor, pause, prefs, setPrefs, wire, post, mark, unpost, tagOf, isUrgent, wireUrl, setWireUrl, pollWire, HOLIDAYS, LAST_DAY };
})();
