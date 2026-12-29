/**
 * Institutional Trading Terminal // Night Shift, the part that learns
 *
 * After every New York trading day (17:00), or the next time the page is open, it studies all eight markets:
 *   Range     : how far did price move, and was yesterday's forecast right?            range_engine.js
 *   Mood      : is the market wilder than usual? Then the daily plan gets smaller.
 *   Fees      : what do spread and fees do to a setup?
 *   Setups    : which kind of setup does worse than the rest? Also the ones nobody traded.
 *   Reactions : what does price do after a level was swept?
 *
 * Every subject has an exam on days it had not seen. Only a passed exam may change something, and it may only make things smaller:
 * skip a setup or cut the size. No lesson can raise the risk, move a stop or switch a rule off.
 * It starts with tested cases (night_school.js: gold, the Nasdaq and Bitcoin since 2019) and adds your own days.
 */
(function (root) {
  'use strict';
  const DAY = 864e5, Q = 9e5, CHECK = 0.3; /* the newest 30% of the cases are kept apart to check every idea */
  const E = root.ICTEngine || (typeof require !== 'undefined' ? require('./ict_engine.js') : null);
  const cap = (r) => Math.max(-2, Math.min(5, r));

  /* ============================================================ 1. facts about a setup */
  const fee = (c) => (c < 0.05 ? 'Fees under 5% of the risk' : c < 0.1 ? 'Fees 5 to 10% of the risk' : c < 0.15 ? 'Fees 10 to 15% of the risk' : 'Fees over 15% of the risk');
  const FACTS = {
    fee: { name: 'Fees', of: (x) => fee(x.cost) },
    trend: { name: 'Daily trend', of: (x) => (x.up > 0 ? 'With the daily trend' : x.up < 0 ? 'Against the daily trend' : null) },
    hour: { name: 'Time of day', of: (x) => x.ses },
    model: { name: 'Setup', of: (x) => x.model },
    level: { name: 'Swept level', of: (x) => (x.raid ? `After a sweep: ${x.raid}` : null) },
    mood: { name: 'Market mood', of: (x) => (!(x.vol > 0) ? null : x.vol < 0.8 ? 'In a calm week' : x.vol > 1.25 ? 'In a wild week' : 'In a normal week') },
    chart: { name: 'Chart', of: (x) => ({ 1: '1 minute chart', 5: '5 minute chart', 15: '15 minute chart', 60: '1 hour chart', 240: '4 hour chart' })[x.tf] || null },
    market: { name: 'Market', of: (x) => ({ crypto: 'Crypto', metal: 'Gold', index: 'Stock indices', fx: 'Currencies' })[x.kind] || null },
    side: { name: 'Direction', of: (x) => (x.side > 0 ? 'Buy setups' : 'Sell setups') },
    day: { name: 'Weekday', of: (x) => ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'][x.wd] || null }
  }, KEYS = Object.keys(FACTS);

  /* average and spread of a pile of results */
  const pile = () => ({ n: 0, s: 0, q: 0 }), put = (p, v) => { p.n++; p.s += v; p.q += v * v; }, avg = (p) => (p.n ? p.s / p.n : 0), vari = (p) => (p.n > 1 ? Math.max(1e-9, (p.q - (p.s * p.s) / p.n) / (p.n - 1)) : 0), less = (a, b) => ({ n: a.n - b.n, s: a.s - b.s, q: a.q - b.q });
  /* how far apart are two piles, counted in their own noise (2 = rarely luck) */
  const gap = (a, b) => (a.n < 2 || b.n < 2 ? 0 : (avg(a) - avg(b)) / Math.sqrt(vari(a) / a.n + vari(b) / b.n));

  /* ============================================================ 2. lessons: found in the older cases, checked on the newest */
  function review(rows) {
    const cut = Math.floor(rows.length * (1 - CHECK)), old = {}, neu = {}, allOld = pile(), allNeu = pile();
    rows.forEach((x, i) => { const r = cap(x.r), T = i < cut ? old : neu; put(i < cut ? allOld : allNeu, r); for (const k of KEYS) { const v = FACTS[k].of(x); if (v) put((T[k + '|' + v] = T[k + '|' + v] || pile()), r); } });
    const out = [];
    for (const id of new Set([...Object.keys(old), ...Object.keys(neu)])) {
      const a = old[id] || pile(), b = neu[id] || pile(), ta = gap(a, less(allOld, a)), tb = gap(b, less(allNeu, b)), [k, name] = id.split('|'), dir = ta < 0 ? -1 : 1, all = { n: a.n + b.n, s: a.s + b.s };
      const found = a.n >= 80 && Math.abs(ta) >= 2, held = b.n >= 30 && dir * tb >= 0.5, failed = b.n >= 30 && dir * tb < 0;
      const state = a.n < 80 ? 'few' : !found ? 'same' : held ? 'proven' : failed ? 'dropped' : 'idea';
      out.push({ id, way: k, kind: FACTS[k].name, name, n: all.n, avg: avg(all), old: { n: a.n, avg: avg(a), t: ta }, fresh: { n: b.n, avg: avg(b), t: tb }, state, worse: dir < 0, sure: Math.abs(ta) });
    }
    return { lessons: out.sort((a, b) => b.sure - a.sure), n: rows.length, avg: avg({ n: allOld.n + allNeu.n, s: allOld.s + allNeu.s }), cut: rows[cut] ? rows[cut].t : null };
  }
  /* what these lessons would skip: proven, worse than the rest, and losing money both times */
  const bans = (v) => v.lessons.filter((l) => l.state === 'proven' && l.worse && l.old.avg < 0 && l.fresh.avg < 0);
  const banned = (x, list) => list.find((l) => FACTS[l.way].of(x) === l.name) || null;

  /* ============================================================ 3. exams on cases the lessons had not seen */
  /* setups: at the start of every month review everything finished so far, then use those lessons on that month only */
  function setupExam(rows) {
    const byEnd = rows, byStart = rows.slice().sort((a, b) => a.t - b.t), yes = pile(), no = pile(), curve = []; if (rows.length < 400) return { yes, no, curve, pass: false, t: 0 };
    let k = 0, j = 0, y = new Date(byStart[0].t).getUTCFullYear(), m = new Date(byStart[0].t).getUTCMonth() + 1; const end = byStart[byStart.length - 1].t;
    for (; Date.UTC(y, m, 1) <= end; m++) {
      const a = Date.UTC(y, m, 1), b = Date.UTC(y, m + 1, 1); while (k < byEnd.length && byEnd[k].end < a) k++; while (j < byStart.length && byStart[j].t < a) j++; if (k < 300) continue;
      const list = bans(review(byEnd.slice(0, k))); for (let i = j; i < byStart.length && byStart[i].t < b; i++) put(banned(byStart[i], list) ? no : yes, cap(byStart[i].r)); curve.push({ t: Math.min(b, end), yes: avg(yes), no: no.n > 20 ? avg(no) : NaN, all: avg({ n: yes.n + no.n, s: yes.s + no.s }), sum: yes.s, sumAll: yes.s + no.s });
    }
    const t = gap(yes, no); return { yes: { n: yes.n, avg: avg(yes) }, no: { n: no.n, avg: avg(no) }, curve, t, pass: no.n >= 200 && t >= 2 };
  }
  /* fees: a setup that pays 10% of its risk in fees against one that does not */
  function feeExam(rows) { const lo = pile(), hi = pile(); for (const x of rows) put(x.cost < 0.1 ? lo : hi, cap(x.r)); const t = gap(lo, hi); return { lo: { n: lo.n, avg: avg(lo) }, hi: { n: hi.n, avg: avg(hi) }, t, pass: t >= 2 && avg(hi) < 0 }; }

  /* ============================================================ 4. mood: today's daily swing against what is usual for this market */
  /* days: closed daily candles. Returns the size for the day after each of them, in clear 25% steps, never above 100%. */
  function mood(days, usual, perYear = 252) {
    const n = days.length, size = new Float64Array(n).fill(1); let v = 0, cur = 1, c = 0; if (!(usual > 0) || n < 62) return { size, now: null, usual, last: 1, ratio: 1 };
    for (let i = 1; i < n; i++) { const x = days[i].close / days[i - 1].close - 1; v = c < 60 ? v + (x * x - v) / (c + 1) : 0.94 * v + 0.06 * x * x; c++; if (c >= 30) { const s = Math.min(1, (1.2 * usual) / Math.sqrt(v * perYear)); if (Math.abs(s - cur) > 0.18) cur = Math.max(0.25, Math.round(s * 4) / 4); } size[i] = cur; }
    const now = Math.sqrt(v * perYear); return { size, now, usual, last: cur, ratio: now / usual };
  }
  /* the week's mood and the daily trend at the moment of a setup, from finished days only */
  function dayFacts(d1, t) {
    let i = d1.length - 1; while (i >= 0 && d1[i].time + DAY > t) i--; if (i < 55) return { up: 0, vol: 1 };
    const sma = (n) => { let s = 0; for (let k = i - n + 1; k <= i; k++) s += d1[k].close; return s / n; }, rng = (n) => { let s = 0; for (let k = i - n + 1; k <= i; k++) s += (d1[k].high - d1[k].low) / d1[k].close; return s / n; };
    return { up: d1[i].close > sma(50) ? 1 : -1, vol: rng(5) / rng(50) };
  }

  /* ============================================================ 5. small packing: numbers as short text */
  const b36 = (v, w) => Math.max(0, Math.min(36 ** w - 1, Math.round(v))).toString(36).padStart(w, '0'), un = (s, i, w) => parseInt(s.slice(i, i + w), 36);
  /* cases: 18 letters each. words = the lists that the numbers point to */
  const CASE = 18, ROOM = { m: 9, tf: 5, ses: 12, model: 8, raid: 24 };
  /* a result in two letters: -2R to +7R by the hundredth. A price can jump over a stop, so bigger losses go on top in steps of 0.05R */
  const packR = (r) => (r < -2 ? 900 + Math.min(395, Math.round((-r - 2) * 20)) : Math.min(899, (r + 2) * 100)), openR = (v) => (v >= 900 ? -2 - (v - 900) / 20 : v / 100 - 2);
  /* older levels are put together, or every weekday would be a pile of its own */
  const levelName = (n) => { const e = /high/i.test(n) ? 'High' : 'Low'; return /^\d+[- ]day /.test(n) ? `${e} of 20 days or more` : / of \w+day$/.test(n) ? `${e} two or three days old` : n; };
  function packCases(rows, words) {
    let out = ''; const at = (k, v) => { let i = words[k].indexOf(v); if (i < 0) { words[k].push(v); i = words[k].length - 1; } return i; };
    for (const x of rows) { if (Object.entries(ROOM).some(([k, n]) => words[k].length >= n && !words[k].includes(x[k] || ''))) continue; const t = Math.round(x.t / 3e5), c = [[at('m', x.m), 9], [at('tf', x.tf), 5], [at('ses', x.ses), 12], [at('model', x.model), 8], [at('raid', x.raid || ''), 24], [x.side > 0 ? 1 : 0, 2], [Math.sign(x.up) + 1, 3]].reduce((a, [v, n]) => a * n + v, 0); out += b36(t, 5) + b36((x.end - x.t) / 3e5, 3) + b36(c, 4) + b36(x.cost * 1000, 2) + b36(x.vol * 100, 2) + b36(packR(x.r), 2); }
    return out;
  }
  function openCases(s, words, kindOf) {
    const rows = []; for (let i = 0; i + CASE <= s.length; i += CASE) { const t = un(s, i, 5) * 3e5; let c = un(s, i + 8, 4); const take = (n) => { const v = c % n; c = Math.floor(c / n); return v; }, up = take(3) - 1, side = take(2) ? 1 : -1, raid = words.raid[take(24)], model = words.model[take(8)], ses = words.ses[take(12)], tf = words.tf[take(5)], m = words.m[take(9)]; rows.push({ t, end: t + un(s, i + 5, 3) * 3e5, m, kind: kindOf(m), tf, ses, model, raid, side, up, cost: un(s, i + 12, 2) / 1000, vol: un(s, i + 14, 2) / 100, r: openR(un(s, i + 16, 2)), wd: E.ny(t).wd }); }
    return rows;
  }
  /* moves of 15 minute candles: 7 letters each, a pause is written as z + its length */
  function packMoves(list) { let o = ''; list.forEach((m, i) => { const d = i ? Math.round((m.t - list[i - 1].t) / Q) : 0; o += d === 1 && m.r != null ? '1' + b36(m.r * 1e5 + 23328, 3) : 'z' + b36(d, 3); o += b36(m.h * 1e5, 3); }); return { t: list.length ? list[0].t : 0, d: o }; }
  function openMoves(p) { const out = []; if (!p || !p.d) return out; let t = p.t; for (let i = 0; i + 7 <= p.d.length; i += 7) { const z = p.d[i] === 'z', v = un(p.d, i + 1, 3); if (i) t += (z ? v : 1) * Q; out.push({ t, r: z ? null : (v - 23328) / 1e5, h: un(p.d, i + 4, 3) / 1e5 }); } return out; }
  const join = (a, b, keep = 1400) => { const last = a.length ? a[a.length - 1].t : -1, i = b.findIndex((x) => x.t > last); return (i < 0 ? a : a.concat(b.slice(i))).slice(-keep); };

  /* ============================================================ 6. what price did after each sweep: +1 candle range back, or 1 further? */
  function reactions(eng, bars, from = 0) {
    const got = [], last = { P: '', N: '' }; let atr = 0;
    bars.forEach((b, i) => { eng.push(b); const tr = i ? Math.max(b.high, bars[i - 1].close) - Math.min(b.low, bars[i - 1].close) : b.high - b.low; atr = i < 14 ? atr + tr / 14 : atr + (tr - atr) / 14; for (const k of ['P', 'N']) { const l = eng.sides[k].raids, r = l[l.length - 1]; if (!r) continue; const id = `${r.t}|${r.level}|${r.name}`; if (id !== last[k]) { last[k] = id; if (i > 60) got.push({ i, s: k === 'P' ? 1 : -1, name: r.name, atr }); } } });
    const out = []; for (const g of got) { const p = bars[g.i].close; for (let k = g.i + 1; k < bars.length && k <= g.i + 96; k++) { const up = g.s > 0 ? bars[k].high - p : p - bars[k].low, dn = g.s > 0 ? p - bars[k].low : bars[k].high - p; if (dn >= g.atr || up >= g.atr) { const end = bars[k].time + Q; if (end > from) out.push({ name: g.name, turned: dn >= g.atr ? 0 : 1, end }); break; } } }
    return out;
  }

  const Core = { CASE, review, bans, banned, setupExam, feeExam, mood, dayFacts, packCases, openCases, packMoves, openMoves, join, reactions, levelName, FACTS, KEYS, cap };
  root.NightCore = Core; if (typeof module !== 'undefined' && module.exports) module.exports = Core;
})(typeof window !== 'undefined' ? window : globalThis);

/* ====================================================================== the part that runs in the page: one study after every trading day */
(function () {
  'use strict';
  if (typeof window === 'undefined' || !window.App || !window.NIGHT_SCHOOL || !window.RangeEngine) return;
  const A = window.App, E = window.ICTEngine, F = window.Feeds, R = window.RangeEngine, K = window.NightCore, S = window.NIGHT_SCHOOL, { read, write, wait, copy, live } = A, DAY = 864e5, Q = 9e5;
  const KEY = { cases: 'ict_v8_cases', moves: 'ict_v5_moves', night: 'ict_v5_night' }, FEE = 0.1, TF = [['15m', 15], ['5m', 5], ['1h', 60]];
  const WIDE = { ...E.DEFAULTS, killzoneOnly: false, lunchBlock: false, openWait: false, onePerDay: false, minScore: 60 }; /* it looks at every setup of every hour, also those the desk would never show */
  const kindOf = (id) => (id === 'PAXGUSDT' ? 'metal' : (F.market(id) || {}).kind || 'crypto'), sizeText = (v) => `${Math.round(v * 100)}%`;

  /* ============================================================ memory */
  let own, night, mem = {}, rowsNow = null, book = null, busy = null; const fits = new Map(), moods = new Map(), lastBar = {};
  const seedEnd = Object.fromEntries(Object.entries(S.moves).map(([id, p]) => { const l = K.openMoves(p); return [id, l.length ? l[l.length - 1].t : 0]; }));
  function load() {
    const c = read(KEY.cases, null), n = read(KEY.night, null), m = read(KEY.moves, null) || {};
    own = c && typeof c.d === 'string' && c.words && c.upto ? c : { words: copy(S.words), d: '', upto: {} }; if (own.d && own.base !== S.made) own.d = K.packCases(K.openCases(own.d, own.words, kindOf).filter((x) => x.end > S.upto), own.words); own.base = S.made; /* days the new base knows already */
    night = { act: true, size: true, at: 0, nights: [], range: {}, graded: {}, react: {}, state: null, run: null, ...(n && typeof n === 'object' ? n : {}) }; if (night.base !== S.made) { night.base = S.made; night.state = null; night.run = null; night.range = {}; night.graded = {}; night.react = {}; } /* a new base: its lessons are not news */
    mem = {}; for (const x of F.MARKETS) mem[x.id] = K.openMoves(m[x.id] || S.moves[x.id]); rowsNow = book = null; fits.clear();
  }
  const keep = () => write(KEY.night, night);
  const rows = () => { if (rowsNow) return rowsNow; const seen = new Set(), first = (x) => { const k = `${x.m}|${x.tf}|${x.t}|${x.side}`; return !seen.has(k) && seen.add(k); }; /* the same setup in the base and in your own days counts once */ return (rowsNow = K.openCases(S.cases, S.words, kindOf).concat(K.openCases(own.d, own.words, kindOf)).filter((x) => Number.isFinite(x.r) && x.t > 0 && x.m && first(x)).sort((a, b) => a.end - b.end)); };
  /* all lessons and exams, worked out again whenever new cases came in */
  function exam() { if (!book) { const r = rows(), v = K.review(r); book = { n: r.length, own: own.d.length / K.CASE, review: v, setups: K.setupExam(r), fees: K.feeExam(r) }; } return book; }

  /* ============================================================ what the subjects say */
  const add = (id, ...src) => { const a = [0, 0, 0, 0]; for (const m of F.MARKETS) if (!id || m.id === id) for (const s of src) (s[m.id] || []).forEach((v, i) => { a[i] += v; }); return a; };
  const rangeScore = (id) => { const [n, a, b, c] = add(id, S.range, night.range); return { n, half: n ? a / n : 0, in80: n ? b / n : 0, in95: n ? c / n : 0, own: add(id, night.range), pass: n >= 300 && Math.abs(b / n - 0.8) <= 0.05 }; };
  function reactions() { const out = []; for (const name of new Set([...Object.keys(S.react), ...Object.keys(night.react)])) { const a = S.react[name] || [0, 0], b = night.react[name] || [0, 0], n = a[0] + b[0]; if (n) out.push({ name, n, own: b[0], turned: (a[1] + b[1]) / n }); } return out.sort((a, b) => b.n - a.n); }
  function mood(id) {
    const q = F.quotes.get(id), d = q && q.days; if (!d || d.length < 70 || !S.usual[id]) return null; const n = d[d.length - 1].time + DAY <= F.now() ? d.length : d.length - 1, k = d[n - 1].time, c = moods.get(id); if (c && c.k === k) return c.v;
    const v = K.mood(d.slice(0, n), S.usual[id], F.market(id).kind === 'crypto' ? 365 : 252); moods.set(id, { k, v }); return v;
  }
  const size = (id) => { const m = night.size && mood(id); return m ? m.last : 1; };

  /* the newest expected move of a market; the open market also uses its own live candles */
  function fitOf(id) {
    const m = F.market(id), shut = id === live.id && live.m15.length ? F.closed(live.m15, Q) : [], list = shut.length > 2 ? K.join(mem[id] || [], R.moves(shut)) : mem[id] || [], end = list.length ? list[list.length - 1].t : 0, c = fits.get(id);
    if (c && c.end === end) return c.v; const price = shut.length ? shut[shut.length - 1].close : lastBar[id] && lastBar[id].time === end ? lastBar[id].close : null; if (!price) return null; /* its candles are still on the way: nothing to remember */ const f = R.fit(list, m.kind), v = f ? { f, id, at: end + Q, price } : null; fits.set(id, { end, v }); return v;
  }
  function cone(id = live.id, steps = 32) {
    const v = fitOf(id); if (!v) return null; const pts = v.f.cast(steps).map((p) => ({ t: p.t, w: p.w, s: p.s, lo50: v.price * Math.exp(-p.w[0]), hi50: v.price * Math.exp(p.w[0]), lo: v.price * Math.exp(-p.w[1]), hi: v.price * Math.exp(p.w[1]), lo95: v.price * Math.exp(-p.w[2]), hi95: v.price * Math.exp(p.w[2]) }));
    return { id, at: v.at, price: v.price, mood: v.f.mood, pts };
  }
  /* fetches fresh candles for a market that is not open on the desk */
  async function look(id) { const b = F.closed(await F.candles(id, '15m'), Q); if (b.length > 2) { mem[id] = K.join(mem[id] || [], R.moves(b)); lastBar[id] = b[b.length - 1]; fits.delete(id); } return { cone: cone(id), bars: b }; }
  /* how often normal movement alone touches a price within some quarter hours */
  function chance(from, to, steps = 16, id = live.id) { const v = fitOf(id); if (!v || !(from > 0) || !(to > 0)) return null; const c = v.f.cast(steps); return c.length ? R.reach(Math.log(to / from), c[c.length - 1].w[1]) : null; }
  /* half of all hours move more than this, for every hour of the New York day (share of price) */
  function rhythm(id) { const v = fitOf(id); if (!v) return null; const s = v.f.slots, k = v.f.wide[2][0], kind = window.Feeds.market(id).kind, wed = Date.UTC(2026, 9, 14) / DAY, out = []; for (let h = 0; h < 24; h++) { if (!E.marketOpen(E.nyAt(wed, h * 60 + 30), kind)) { out.push(0); continue; } let a = 0; for (let q = 0; q < 4; q++) a += s[h * 4 + q]; out.push(k * Math.sqrt(a)); } return out; }

  /* ============================================================ what a lesson may do: skip or make smaller, nothing else */
  function rules() {
    if (!night.act) return []; const x = exam(), out = []; if (x.fees.pass) out.push({ id: 'fee', text: `Skips setups that pay more than ${sizeText(FEE)} of their risk in fees` });
    if (x.setups.pass) for (const l of K.bans(x.review)) out.push({ id: l.id, text: `Skips: ${l.name}` }); return out;
  }
  const factsOf = (g, m, tf, d1) => { const s = g.side === 'BULL' ? 1 : -1, d = K.dayFacts(d1, g.time); return { t: g.time, end: g.endedAt, m: m.id, kind: kindOf(m.id), tf, ses: g.session, model: g.model, raid: K.levelName((g.raid && (g.raid.name || g.raid)) || ''), side: s, up: d.up * s, cost: g.costR, vol: d.vol, r: g.r, wd: E.ny(g.time).wd }; };
  function veto(g, m = live.m, tf = live.tf) {
    if (!night.act || !g) return null; const x = exam(); if (x.fees.pass && g.costR > FEE) return `Lesson: fees would eat ${sizeText(g.costR)} of the risk, so this setup is skipped`;
    if (x.setups.pass) { const q = F.quotes.get(m.id), l = K.banned(factsOf(g, m, F.TF[tf] / 6e4, (q && q.days) || []), K.bans(x.review)); if (l) return `Lesson: “${l.name}” did worse in old and in new cases, so this setup is skipped`; } return null;
  }

  /* ============================================================ the study */
  const lastClose = (t) => { const p = E.ny(t), c = E.nyAt(p.day, 1020); return c <= t ? c : E.nyAt(p.day - 1, 1020); };
  /* old forecasts against what came: every four hours, made only from the candles before that moment */
  function grade(id, list) {
    const from = night.graded[id] || seedEnd[id] || 0, kind = F.market(id).kind, g = [0, 0, 0, 0]; let last = from;
    for (let i = 300; i + 16 < list.length; i++) {
      const t = list[i].t; if (t <= from || (t / Q) % 16 !== 15) continue; let s = 0, ok = true; for (let k = 1; k <= 16; k++) { const m = list[i + k]; if (m.r == null || m.t !== t + k * Q) { ok = false; break; } s += m.r; } if (!ok) continue;
      const f = R.fit(list.slice(Math.max(0, i - 1400), i + 1), kind), c = f && f.cast(16)[15]; if (!c) continue; g[0]++; c.w.forEach((w, k) => { if (Math.abs(s) <= w) g[k + 1]++; }); last = t;
    }
    return { g, last };
  }
  async function one(m, run) {
    const cases = [], upto = {}; let sweeps = [], list = null;
    for (const [tf, mins] of TF) {
      const p = await F.pack(m.id, tf, { rank: 3 }), ms = F.TF[tf], shut = F.closed(p.bars, ms, p.asOf), key = `${m.id}|${tf}`, from = Math.max(own.upto[key] || 0, S.upto); if (shut.length < 150) continue;
      const e = E.create({ id: m.id, tfMs: ms, kind: m.kind, cost: m.cost, settings: WIDE, feed: p.feed, htf: p.htf, daily: p.daily, corr: p.corr, first: p.first, events: A.events(m.id) });
      if (tf === '15m') { sweeps = K.reactions(e, shut, from); list = K.join(mem[m.id] || [], R.moves(shut)); lastBar[m.id] = shut[shut.length - 1]; } else for (let i = 0; i < shut.length; i++) { e.push(shut[i]); if (i % 150 === 149) await wait(0); }
      const t0 = shut[100].time, d1 = (F.quotes.get(m.id) || {}).days || p.daily.bars; for (const g of e.signals) if (g.st === 'DONE' && g.endedAt > from && g.time > t0 && Number.isFinite(g.r)) cases.push(factsOf(g, m, mins, d1));
      upto[key] = shut[shut.length - 1].time + ms; await wait(500);
    }
    /* everything of this market is saved together, so a closed page never counts anything twice */
    own.d += K.packCases(cases.sort((a, b) => a.end - b.end), own.words); if (own.d.length > 12000 * K.CASE) own.d = own.d.slice(-12000 * K.CASE); Object.assign(own.upto, upto); run.n += cases.length;
    for (const s of sweeps) { const n = K.levelName(s.name), a = night.react[n] || (night.react[n] = [0, 0]); a[0]++; a[1] += s.turned; run.sw++; run.st += s.turned; }
    if (list) { const { g, last } = grade(m.id, list); night.graded[m.id] = last; const a = night.range[m.id] || (night.range[m.id] = [0, 0, 0, 0]); g.forEach((v, i) => { a[i] += v; run.g[i] += v; }); mem[m.id] = list; }
    run.done.push(m.id); night.run = run; write(KEY.cases, own); write(KEY.moves, Object.fromEntries(F.MARKETS.map((x) => [x.id, K.packMoves(mem[x.id] || [])]))); keep(); rowsNow = book = null; fits.delete(m.id);
  }
  async function study() {
    if (busy || !A.lead) return false; const t0 = F.now(), cut = lastClose(t0), old = night.run, run = old && old.cut === cut ? old : { cut, n: 0, g: [0, 0, 0, 0], sw: 0, st: 0, done: [] }, todo = F.MARKETS.filter((m) => !run.done.includes(m.id));
    if (!night.state) night.state = Object.fromEntries(exam().review.lessons.map((l) => [l.id, l.state])); busy = { i: 0, of: todo.length, name: '' }; A.emit('night', 'start'); let ok = false;
    try {
      for (const m of todo) { busy.i++; busy.name = m.name; A.emit('night', 'step'); try { await one(m, run); } catch (e) { console.warn('night shift', m.id, e.message); } await wait(700); }
      if (run.done.length >= Math.min(6, F.MARKETS.length)) {
        const now = exam().review.lessons, was = night.state || {}, ch = now.filter((l) => was[l.id] && was[l.id] !== l.state && (l.state === 'proven' || l.state === 'dropped' || was[l.id] === 'proven')).map((l) => [l.state === 'proven' || l.state === 'dropped' ? l.state : 'open', l.name, l.worse ? 1 : 0]), sz = {}, last = night.nights[night.nights.length - 1]; for (const m of F.MARKETS) { const q = mood(m.id); if (q) sz[m.id] = q.last; }
        const rep = { t: F.now(), cut, n: run.n, k: run.done.length, g: run.g, sw: run.sw, st: run.st, ch, sz, all: exam().n }; if (last && last.cut === cut) { rep.n += last.n; rep.sw += last.sw; rep.st += last.st; rep.g = rep.g.map((v, i) => v + last.g[i]); rep.ch = last.ch.concat(ch); night.nights.pop(); }
        night.nights.push(rep); night.nights = night.nights.slice(-400); night.state = Object.fromEntries(now.map((l) => [l.id, l.state])); night.at = rep.t; night.run = null; ok = keep();
      }
    } finally { busy = null; A.emit('night', ok ? 'done' : 'fail'); }
    return ok;
  }
  let failAt = 0; const check = () => { if (!busy && A.lead && night.at < lastClose(F.now()) && Date.now() - failAt > 15 * 6e4) study().then((ok) => { if (!ok) failAt = Date.now(); }); };
  load(); setTimeout(check, 22e3); A.on('minute', () => { if (performance.now() > 25e3) check(); });
  addEventListener('storage', (e) => { if (Object.values(KEY).includes(e.key)) { load(); A.emit('night', 'done'); } });

  window.NightShift = {
    FEE, study, rows, exam, rules, veto, mood, size, cone, look, chance, rhythm, reactions, rangeScore, lastClose, sizeText, usual: S.usual, seeds: S,
    get busy() { return busy; }, get nights() { return night.nights; }, get at() { return night.at; }, get act() { return night.act; }, set act(v) { night.act = !!v; keep(); A.emit('night', 'switch'); }, get useSize() { return night.size; }, set useSize(v) { night.size = !!v; keep(); A.emit('night', 'switch'); },
    /* forget the own days and start again from the tested cases */
    reset() { for (const k of Object.values(KEY)) { try { localStorage.removeItem(k); } catch (_) { /* blocked */ } } load(); A.emit('night', 'done'); }
  };
})();
