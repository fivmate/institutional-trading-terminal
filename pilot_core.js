/**
 * Institutional Trading Terminal // AI Pilot, the thinking part
 *
 * Only arithmetic, no page and no network. The 24 year exam ran through exactly this file, day by day, and the page uses the same file,
 * so what you see live is what was tested.
 *
 *   1. Eyes    : every finished day of every market, seen by mind_day.js as 53 numbers.
 *   2. Ways    : 13 ways to trade the day chart. Each has a rule to go in, a stop and a rule to go out.
 *   3. Records : how every way did so far on indices, metals, currencies and coins. A way may only trade while its record is good enough.
 *   4. Brain   : one linear brain that learns from every finished trade, exactly and without forgetting. It breaks ties and warns.
 *   5. Choice  : the best trade of the day, never more than the limits allow.
 */
(function (root) {
  'use strict';
  const MD = root.MindDay, DAY = 864e5, CLASS = ['index', 'metal', 'fx', 'crypto'], clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  /* ============================================================ the 35 markets. The group keeps the record: US share indices behave differently from the others, so they have their own */
  const GROUPS = { us: 'QQQ SPY US30', index: 'DE30 UK100 JP225 HK50 FR40 STOXX50 AUS200', metal: 'XAU/USD XAGUSD XCUUSD XPTUSD USOIL UKOIL XNGUSD', fx: 'EUR/USD GBP/USD USDJPY AUDUSD USDCAD USDCHF NZDUSD EURGBP EURJPY GBPJPY', crypto: 'BTCUSDT ETHUSDT SOLUSDT XRPUSDT LTCUSDT ADAUSDT DOGEUSDT BNBUSDT' };
  const MARKETS = Object.entries(GROUPS).flatMap(([g, l]) => l.split(' ').map((id) => ({ id, g, c: g === 'us' ? 'index' : g }))), of = (id) => MARKETS.find((m) => m.id === id) || null;

  /* ============================================================ costs: spread and fees for the round trip, and what every night costs */
  /* a broker takes the short interest rate plus about 2.5% a year. Share indices give their dividends back, about 1.5% */
  const TRIP = { index: 0.00008, metal: 0.00015, fx: 0.0001, crypto: 0.001 }, /* measured in December 2026: some markets are dearer than their group */ OWN = { XPTUSD: 0.00245, XNGUSD: 0.00243, XCUUSD: 0.00041, XAGUSD: 0.00034, HK50: 0.00026, STOXX50: 0.00018, AUS200: 0.00013, FR40: 0.0001, NZDUSD: 0.00021, EURGBP: 0.00012, USDCHF: 0.00012, AUDUSD: 0.00011, SOLUSDT: 0.0015, XRPUSDT: 0.0015, LTCUSDT: 0.0015, ADAUSDT: 0.0015, DOGEUSDT: 0.0015, BNBUSDT: 0.0015 }, trip = (id, cls) => OWN[id] || TRIP[cls];
  const night = (cls, side, rate) => Math.max(0, cls === 'index' ? (side > 0 ? rate + 1 : 4 - rate) : cls === 'metal' ? (side > 0 ? rate + 2.5 : 2.5 - rate) : cls === 'fx' ? 1.5 : side > 0 ? 11 : 0) / 36500;

  /* ============================================================ one market: rows [day, open, high, low, close] */
  function prep(rows) {
    const n = rows.length, t = rows.map((r) => r[0]), o = rows.map((r) => r[1]), h = rows.map((r) => r[2]), l = rows.map((r) => r[3]), c = rows.map((r) => r[4]), cum = [0], atr = new Float64Array(n), rsi = new Float64Array(n), place = new Float64Array(n), up = new Float64Array(n), dn = new Float64Array(n); let u = 0, d = 0;
    for (let i = 0; i < n; i++) { cum.push(cum[i] + c[i]); const tr = i ? Math.max(h[i], c[i - 1]) - Math.min(l[i], c[i - 1]) : h[i] - l[i], m = i ? c[i] - c[i - 1] : 0; atr[i] = i < 14 ? (i ? (atr[i - 1] * i + tr) / (i + 1) : tr) : atr[i - 1] + (tr - atr[i - 1]) / 14; u = (u + Math.max(m, 0)) / 2; d = (d + Math.max(-m, 0)) / 2; up[i] = u; dn[i] = d; rsi[i] = u + d ? (100 * u) / (u + d) : 50; place[i] = h[i] > l[i] ? (c[i] - l[i]) / (h[i] - l[i]) : 0.5; }
    const avg = (i, k) => (i + 1 < k ? NaN : (cum[i + 1] - cum[i + 1 - k]) / k), hi = (i, k) => { let x = -Infinity; for (let j = Math.max(0, i - k + 1); j <= i; j++) if (h[j] > x) x = h[j]; return x; }, lo = (i, k) => { let x = Infinity; for (let j = Math.max(0, i - k + 1); j <= i; j++) if (l[j] < x) x = l[j]; return x; };
    return { n, t, o, h, l, c, atr, rsi, up, dn, place, avg, hi, lo };
  }
  /* weekdays left in the month after day i, by the calendar (on the day itself nobody can see which candles will be missing), and how many trading days there were with it */
  const month = (t) => new Date(t).getUTCMonth(), busy = (t, all) => { const w = new Date(t).getUTCDay(); return all || (w > 0 && w < 6); };
  function left(b, i, all) { const M = month(b.t[i]); let k = 0; for (let t = b.t[i] + DAY; month(t) === M; t += DAY) if (busy(t, all)) k++; return k; }
  function gone(b, i) { const M = month(b.t[i]); let k = 0; for (let j = i; j >= 0 && month(b.t[j]) === M; j--) k++; return k; }
  const above = (b, i) => b.c[i] > b.avg(i, 50) && b.c[i] > b.avg(i, 100) && b.c[i] > b.avg(i, 200), top = (b, i, n) => { let x = -Infinity; for (let j = i - n + 1; j <= i; j++) if (b.c[j] > x) x = b.c[j]; return x; }, low = (b, i, n) => { let x = Infinity; for (let j = i - n + 1; j <= i; j++) if (b.c[j] < x) x = b.c[j]; return x; };

  /* ============================================================ the 13 ways. go(b, i): day i is finished, go in at the next open. out(b, i, e): leave at the next open. stop: in usual day ranges */
  const WAYS = {
    dip: { side: 1, stop: 2, most: 2.5, go: (b, i) => b.c[i] > b.avg(i, 200) && b.rsi[i] < 12, out: (b, i, e) => b.c[i] > b.avg(i, 5) || i - e >= 9 },
    deep: { side: 1, stop: 2, most: 2.5, go: (b, i) => b.c[i] <= b.avg(i, 200) && b.rsi[i] < 6, out: (b, i, e) => b.c[i] > b.avg(i, 5) || i - e >= 9 },
    sweeplow: { side: 1, stop: 2, most: 2.5, go: (b, i) => b.l[i] < b.lo(i - 1, 10) && b.c[i] > b.lo(i - 1, 10), out: (b, i, e) => i - e >= 5 || b.c[i] > b.hi(i - 1, 5) },
    weakclose: { side: 1, stop: 2, most: 2.5, go: (b, i) => b.place[i] < 0.15 && b.c[i] < b.avg(i, 5) && b.rsi[i] >= 12 && b.c[i] > b.avg(i, 200), out: (b, i, e) => b.place[i] > 0.75 || b.c[i] > b.avg(i, 5) || i - e >= 6 },
    monthturn: { side: 1, stop: 2.5, most: 2.5, go: (b, i, all) => left(b, i, all) <= 3 && left(b, i - 1, all) > 3 /* is the third last day a holiday, it is the next candle */, out: (b, i, e) => i > e + 1 && gone(b, i) >= 3 && gone(b, i) < 12 },
    strong: { side: 1, stop: 2, most: 2.5, go: (b, i) => b.c[i] > b.avg(i, 50) && b.rsi[i] > 85 && b.place[i] > 0.8, out: (b, i, e) => i - e >= 3 },
    rest: { side: 1, stop: 2, most: 2.5, go: (b, i) => b.c[i] > b.avg(i, 100) && b.l[i] <= b.avg(i, 20) && b.c[i] > b.avg(i, 20) && b.c[i - 1] > b.avg(i - 1, 20), out: (b, i, e) => i - e >= 8 || b.c[i] >= top(b, i - 1, 20) },
    breakout: { side: 1, stop: 2, most: 4, go: (b, i) => b.c[i] >= b.hi(i - 1, 50), out: (b, i, e) => b.c[i] < b.lo(i - 1, 10) || i - e >= 20 },
    longrun: { side: 1, stop: 3, most: 10, long: true, go: (b, i) => above(b, i) && !above(b, i - 1), out: (b, i) => b.c[i] < b.avg(i, 100) },
    rip: { side: -1, stop: 2, most: 2.5, go: (b, i) => b.c[i] < b.avg(i, 200) && b.rsi[i] > 88, out: (b, i, e) => b.c[i] < b.avg(i, 5) || i - e >= 9 },
    sweephigh: { side: -1, stop: 2, most: 2.5, go: (b, i) => b.h[i] > b.hi(i - 1, 10) && b.c[i] < b.hi(i - 1, 10), out: (b, i, e) => i - e >= 5 || b.c[i] < b.lo(i - 1, 5) },
    breakdown: { side: -1, stop: 2, most: 4, go: (b, i) => b.c[i] <= b.lo(i - 1, 50), out: (b, i, e) => b.c[i] > b.hi(i - 1, 10) || i - e >= 20 },
    weakrest: { side: -1, stop: 2, most: 2.5, go: (b, i) => b.c[i] < b.avg(i, 100) && b.h[i] >= b.avg(i, 20) && b.c[i] < b.avg(i, 20) && b.c[i - 1] < b.avg(i - 1, 20), out: (b, i, e) => i - e >= 8 || b.c[i] <= low(b, i - 1, 20) }
  }, KEYS = Object.keys(WAYS), FIRST = 210;

  /* one trade from its first day on. part: the last row is today, which is not finished: only the stop works in it */
  function run(b, T, cls, rateAt, part, trip = TRIP[cls]) {
    const W = WAYS[T.way], s = T.side, fee = (d) => T.en * (trip + Math.round((d - T.t) / DAY) * night(cls, s, rateAt(T.t))), end = (i, px, stop) => Object.assign(T, { x: i, end: b.t[i], px, stop, r: (s * (px - T.en) - fee(b.t[i])) / T.risk });
    for (let i = T.e; i < b.n; i++) {
      /* a gap over the stop is filled at the open */
      if (s > 0 ? b.l[i] <= T.sl : b.h[i] >= T.sl) return end(i, s > 0 ? Math.min(T.sl, b.o[i]) : Math.max(T.sl, b.o[i]), true);
      if (part && i === b.n - 1) break; if (W.out(b, i, T.e)) { if (i + 1 < b.n) return end(i + 1, b.o[i + 1], false); T.leave = true; }
    }
    return Object.assign(T, { x: null, open: true, r: (s * (b.c[b.n - 1] - T.en) - fee(b.t[b.n - 1])) / T.risk });
  }
  /* every trade of one way on one market, one at a time. next: decided, it goes in at the open that comes.
     was: a trade that was still running the last time. A browser keeps about 440 days, but a long run can last longer. Without this it would be out of sight before it ends, and those are the best ones */
  function trades(b, way, cls, rateAt, part = false, was = null, pay = TRIP[cls]) {
    const W = WAYS[way], s = W.side, all = cls === 'crypto', list = []; let from = FIRST;
    if (was) { const e = b.t.findIndex((t) => t >= was.t), T = { way, side: s, ...was, i: b.t.indexOf(was.d), e, old: true }; list.push(e < 0 ? Object.assign(T, { x: null, open: true, r: 0 }) : run(b, T, cls, rateAt, part, pay)); if (T.x == null) return list; from = Math.max(FIRST, T.stop ? T.x + 1 : T.x); }
    for (let i = from; i < b.n - (part ? 1 : 0); i++) {
      if (!W.go(b, i, all)) continue; const risk = W.stop * b.atr[i], e = i + 1; if (!(risk > b.c[i] * 0.0005)) continue;
      if (e >= b.n) { list.push({ way, side: s, i, d: b.t[i], e: null, risk, atr: b.atr[i], next: true }); break; }
      const T = run(b, { way, side: s, i, d: b.t[i], e, t: b.t[e], en: b.o[e], risk, sl: b.o[e] - s * risk, atr: b.atr[i] }, cls, rateAt, part, pay); list.push(T); if (T.open) break; i = T.stop ? T.x : T.x - 1;
    } return list;
  }

  /* ============================================================ the records: [trades, sum, sums by day for the doubt, won] */
  const blank = () => [0, 0, 0, 0, 0, 0];
  const book = {
    /* all trades that ended on the same day are one proof, because markets move together */
    add(R, day) { const m = new Map(); for (const x of day) { const k = `${x.g}|${x.way}`, v = clamp(x.r, -1.5, WAYS[x.way].most), a = m.get(k) || m.set(k, [0, 0, 0]).get(k); a[0]++; a[1] += v; if (x.r > 0) a[2]++; } for (const [k, [n, s, w]] of m) { const a = R[k] || (R[k] = blank()); a[0] += n; a[1] += s; a[2] += s * s; a[3] += s * n; a[4] += n * n; a[5] += w; } },
    /* n trades, average result, how sure (2 = rarely luck), share won */
    see(R, k) { const a = R[k]; if (!a || a[0] < 2) return { n: a ? a[0] : 0, m: 0, sure: 0, won: 0 }; const m = a[1] / a[0], v = a[2] - 2 * m * a[3] + m * m * a[4]; return { n: a[0], m, sure: (m * a[0]) / Math.sqrt(Math.max(1e-9, v)), won: a[5] / a[0] }; }
  }, NEED = { n: 80, sure: 1.5 }, passed = (v) => v.n >= NEED.n && v.sure >= NEED.sure;

  /* ============================================================ the brain. It sees 53 numbers of the day and which way it is. P is its exact memory of everything it has seen */
  const BLIND = new Set(['vix', 'vixmove', 'vix5', 'rate5', 'rate20']), USE = MD ? MD.NAMES.map((n, i) => i).filter((i) => !BLIND.has(MD.NAMES[i])) : [], D = USE.length + KEYS.length + 1, DOUBT = 1000;
  const brain = {
    D, names: [...USE.map((i) => (MD ? MD.NAMES[i] : '')), ...KEYS],
    fresh() { const P = new Float64Array(D * D); for (let i = 0; i < D; i++) P[i * D + i] = i === D - 1 ? 1 : 1 / DOUBT; return { w: new Float64Array(D), P, n: 0 }; },
    /* what it sees at a trade: X are the rows of mind_day.js, i the day before the trade */
    look(X, i, way) { const v = new Float64Array(D), F = MD.NAMES.length; USE.forEach((k, j) => { v[j] = X[i * F + k]; }); v[USE.length + KEYS.indexOf(way)] = 1; v[D - 1] = 1; return v; },
    think(B, v) { let p = 0; for (let a = 0; a < D; a++) p += B.w[a] * v[a]; return p; },
    learn(B, v, r, most) { const { P, w } = B, g = new Float64Array(D), y = clamp(r, -1.5, Math.min(2.5, most)); let s = 1, e = y; for (let a = 0; a < D; a++) { let q = 0; const o = a * D; for (let b = 0; b < D; b++) q += P[o + b] * v[b]; g[a] = q; } for (let a = 0; a < D; a++) { s += v[a] * g[a]; e -= w[a] * v[a]; } for (let a = 0; a < D; a++) { const f = g[a] / s; w[a] += f * e; const o = a * D; for (let b = 0; b < D; b++) P[o + b] -= f * g[b]; } B.n++; return e; }
  };

  /* ============================================================ the choice. ideas: { id, c, way, p (brain) }, open: what runs already */
  const LIMIT = { day: 1, long: 1, open: 6, longOpen: 5, cls: 3, longCls: 2 };
  function choose(ideas, open, R, lim = LIMIT) {
    const out = [], run = open.slice(), l = ideas.map((x) => { const rec = book.see(R, `${x.g}|${x.way}`); return { ...x, rec, ok: passed(rec), score: rec.m + 0.5 * (x.p || 0) }; }).sort((a, b) => b.score - a.score); let d = 0, g = 0;
    for (const x of l) {
      const L = WAYS[x.way].long, same = run.filter((q) => !!WAYS[q.way].long === !!L); let no = '';
      if (!x.ok) no = 'record'; else if (run.some((q) => q.id === x.id)) no = 'busy'; else if (same.length >= (L ? lim.longOpen : lim.open)) no = 'full'; else if (same.filter((q) => q.c === x.c).length >= (L ? lim.longCls : lim.cls)) no = 'class'; else if ((L ? g : d) >= (L ? lim.long : lim.day)) no = 'second';
      x.no = no; if (!no) { run.push(x); if (L) g++; else d++; } out.push(x);
    } return out;
  }

  /* ============================================================ one morning. t: the new day. ended: all trades that ended since the last morning, fresh: the new ideas, price(id): the open of today */
  const RISK = 0.005, start = (R, B, day) => ({ day, R, B, cash: 1, live: [], done: [], curve: [] }), sameTrade = (a, b) => a.id === b.id && a.way === b.way && a.d === b.d; /* d: the finished day that gave the idea */
  function morning(S, t, { ended, fresh, price }, { risk = RISK, lim = LIMIT, pick = choose, take = true } = {}) {
    const days = new Map(); for (const q of ended) (days.get(q.end) || days.set(q.end, []).get(q.end)).push(q);
    for (const d of [...days.keys()].sort((a, b) => a - b)) { const l = days.get(d).filter((q) => q.v); book.add(S.R, l); for (const q of l) brain.learn(S.B, q.v, q.r, WAYS[q.way].most); }
    for (let k = S.live.length - 1; k >= 0; k--) { const q = S.live[k]; if (q.x != null && q.end < t) { S.cash += q.usd * q.r; S.live.splice(k, 1); S.done.push(q); } }
    const eq = S.cash + S.live.reduce((a, q) => { const p = q.t < t ? price(q.id) : null; if (p) q.now = (q.side * (p - q.en)) / q.risk; return a + q.usd * (q.now || 0); }, 0); S.curve.push([t, eq]);
    const l = pick(fresh.map((q) => ({ id: q.id, c: q.c, g: q.g, way: q.way, p: brain.think(S.B, q.v), q })), S.live, S.R, lim); if (take) for (const x of l) if (!x.no) S.live.push(Object.assign(x.q, { usd: eq * risk, p: x.p, rec: x.rec, score: x.score, m: t })); S.day = t; return l;
  }

  /* ============================================================ the work of the page: all markets at once, then morning after morning until today */
  /* rows: Map id > [[day, open, high, low, close]], the last one may be today. Every way of every market is followed, also those the bot did not take: it learns from all of them */
  function around(rows, today) { const past = (id) => (rows.get(id) || []).filter((r) => r[0] < today); const many = [...GROUPS.us.split(' '), ...GROUPS.index.split(' ')].map(past).filter((r) => r.length > 210); /* fewer than five share indices say nothing about all of them */ return MD.mood({ spx: past('SPY'), usd: past('DXY'), many: many.length > 4 ? many : [] }); }
  function survey(rows, today, rateAt, runs) {
    const ctx = around(rows, today), M = new Map(), all = [];
    for (const m of MARKETS) all.push(...one(m, rows.get(m.id), today, rateAt, ctx, M, Infinity, runs)); align(M, today); return { M, all, today };
  }
  /* read: the day on which its candles were read the last time. runs: the long trades that are still running, see remember() */
  function one(m, r, today, rateAt, ctx, M, read = Infinity, runs = null) {
    if (!r || r.length < 262) return []; const part = r[r.length - 1][0] >= Math.min(today, read), b = prep(r), X = MD.see(r, m.c, ctx).X, out = []; M.set(m.id, { ...m, b, X, part, last: b.n - (part ? 2 : 1), read, upto: read });
    for (const way of KEYS) { const y = WAYS[way].long && runs ? runs[`${m.id}|${way}`] : null, z = y && !(r[0][0] > y.u + 7 * DAY) ? y : null; /* u: its last known day. If days in between are missing, nobody knows what the trade did there */ for (const q of trades(b, way, m.c, rateAt, part, z ? { ...z, v: unpack(z.v) } : null, trip(m.id, m.c))) if (q.old || q.i >= 260) out.push(Object.assign(q, { id: m.id, c: m.c, g: m.g, v: q.old ? q.v : brain.look(X, q.i, way) })); } return out;
  }
  /* after a morning: the long trade of every market that still runs, or whose end is not in the records yet, with everything that is needed to follow it on */
  function remember(S, { M, all }) {
    const runs = S.runs || (S.runs = {}); for (const m of M.values()) for (const way of KEYS) if (WAYS[way].long) { const k = `${m.id}|${way}`, from = S.got[m.id] ?? S.day, q = all.filter((x) => x.id === m.id && x.way === way && !x.next && (x.x == null || x.end >= from)).sort((a, b) => a.t - b.t)[0]; if (q) runs[k] = { d: q.d, t: q.t, en: q.en, sl: q.sl, risk: q.risk, atr: q.atr, v: pack(q.v), u: m.b.t[m.last] }; else delete runs[k]; }
  }
  const weekday = (t) => { const w = new Date(t).getUTCDay(); return w > 0 && w < 6; };
  /* upto: the candles of a market are complete until this day. Was it not read today, or is it behind the others of its group (a late source, a holiday), then only until its last candle */
  function align(M, today) { const last = {}; for (const m of M.values()) if (m.read >= today) last[m.g] = Math.max(last[m.g] || 0, m.b.t[m.last]); for (const m of M.values()) { const z = m.b.t[m.last]; m.upto = m.read >= today ? (z < last[m.g] ? z + DAY : Infinity) : m.read; } }
  /* is this an idea of the morning t? One that is only planned needs complete candles until yesterday. Otherwise it is an old idea of a market that is late */
  const between = (a, b) => { let n = 0; for (let t = a + DAY; t < b; t += DAY) if (weekday(t)) n++; return n; };
  function isNew({ M, today }, q, t) { const m = M.get(q.id); if (m && m.off) return false; /* only read, not one of your markets */ if (!q.next) return q.t === t || (q.c !== 'crypto' && q.d < t && t < q.t && weekday(t) && between(q.d, t) <= 2); return t === today && !!m && m.upto >= t && (q.c === 'crypto' ? q.d === t - DAY : weekday(t) && between(q.d, t) <= 2); }
  /* an open practice trade is followed with the newest candles. A planned one gets its price at the first open */
  function follow(q, W, rateAt) {
    const m = W.M.get(q.id), from = q.m || 0; if (!m || q.gone) return q; const z = W.all.find((x) => sameTrade(x, q) && (x.next || x.t >= from)), take = (T) => { for (const k of ['t', 'e', 'en', 'sl', 'x', 'end', 'px', 'stop', 'r', 'open', 'leave']) q[k] = T[k]; q.next = !!T.next; return q; }; if (z) return q.en && (z.next || (q.x != null && z.x == null && m.read < W.today)) ? q : take(z); /* candles from before its entry or its end take nothing back */
    /* never on a day before the one on which it was chosen: nobody can go in yesterday */
    const e = m.b.t.findIndex((t) => t > q.d && t >= from), old = q.en && q.t < m.b.t[0]; if (e < 0) return q; const en = old ? q.en : m.b.o[e]; /* older than the candles: its own entry counts */ return take(run(m.b, { way: q.way, side: q.side, e, t: old ? q.t : m.b.t[e], en, risk: q.risk, sl: en - q.side * q.risk }, q.c, rateAt, m.part, trip(q.id, q.c)));
  }
  function catchUp(S, W, rateAt, take = true) {
    /* got: until which day the results of a market are in the records. A market that did not answer is booked later, so nothing it did gets lost */
    const { M, all, today } = W, res = [], got = S.got || (S.got = {}), /* what went into the records in the last 20 days: a candle that is corrected later, a source that is late or a clock that is turned back can neither lose a trade nor count it twice */ seen = S.seen || (S.seen = {}), key = (q) => `${q.id}|${q.way}|${q.d / DAY}`, since = S.since || (S.since = S.day), full = (id, t) => { const m = M.get(id); return !!m && !m.off && m.upto >= t; }; for (let t = S.day + DAY; t <= today; t += DAY) {
      for (const q of S.live) follow(q, W, rateAt);
      const was = S.day, ended = all.filter((q) => q.x != null && q.end < t && (q.end >= (got[q.id] ?? was) || q.end >= Math.max(since, t - 12 * DAY)) && !seen[key(q)] && full(q.id, t)), fresh = all.filter((q) => isNew(W, q, t) && !S.live.some((x) => sameTrade(x, q))), lic = Object.keys(S.R).filter((k) => passed(book.see(S.R, k)));
      const l = morning(S, t, { ended, fresh, price: (id) => { const m = M.get(id), j = m ? m.b.t.indexOf(t) : -1; return j < 0 ? null : m.b.o[j]; } }, { take }), now = Object.keys(S.R).filter((k) => passed(book.see(S.R, k))); res.push({ t, markets: [...M.values()].filter((m) => !m.off && (m.b.t.includes(t) || t === W.today && m.upto >= t && (m.c === 'crypto' || weekday(t)))).length, ended: ended.length, ideas: l.length, took: take ? l.filter((x) => !x.no) : [], won: now.filter((k) => !lic.includes(k)), lost: lic.filter((k) => !now.includes(k)), list: l });
      for (const q of ended) seen[key(q)] = t / DAY; for (const k in seen) if (seen[k] < t / DAY - 20) delete seen[k];
      /* booked until its last finished candle, not until today. Never back */ for (const m of MARKETS) { const z = M.get(m.id), g = got[m.id] ?? was; got[m.id] = full(m.id, t) ? Math.max(g, Math.min(t, z.b.t[z.last] + DAY)) : g; }
    } remember(S, W); return res;
  }

  /* ============================================================ what would make a trade tomorrow: the price at which the day would have to close */
  function trigger(b, way, cls, i = b.n - 1) {
    const c = b.c[i], a200 = b.avg(i, 200), W = WAYS[way]; if (W.go(b, i, cls === 'crypto')) return null; const at = (price, how) => (price > 0 ? { way, price, how, far: (price - c) / b.atr[i] } : null);
    /* the closing price that would push the 2 day RSI under x: solved by hand */
    const rsiTo = (x) => { const u = b.up[i], d = b.dn[i]; return c - Math.max(0, (u * (100 - x)) / x - d); };
    if (way === 'dip') { const p = rsiTo(12); return p > (a200 * 200 - b.c[i - 199] + p) / 200 ? at(p, 'below') : null; }
    if (way === 'deep') { const p = rsiTo(6); return p < a200 ? at(p, 'below') : null; }
    if (way === 'sweeplow') return at(b.lo(i, 10), 'sweep'); if (way === 'sweephigh') return at(b.hi(i, 10), 'sweep'); if (way === 'breakout') return at(b.hi(i, 50), 'above'); if (way === 'breakdown') return at(b.lo(i, 50), 'below');
    if (way === 'longrun') { const p = Math.max(b.avg(i, 50), b.avg(i, 100), a200); return above(b, i) ? null : at(p, 'above'); }
    if (way === 'monthturn') { const k = left(b, i, cls === 'crypto'); if (k <= 3) return null; let t = b.t[i], m = k - 3; while (m > 0) { t += DAY; if (busy(t, cls === 'crypto')) m--; } return { way, date: t, how: 'date', far: (k - 3) / 4 }; }
    return null;
  }

  /* numbers as short text, for the data file and for the memory of the browser */
  const pack = (a, T = Float64Array) => { const u = new Uint8Array(T.from(a).buffer); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); }, unpack = (s, T = Float64Array) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
  const half = (P) => { const o = new Float64Array((D * (D + 1)) / 2); let k = 0; for (let a = 0; a < D; a++) for (let b = a; b < D; b++) o[k++] = P[a * D + b]; return o; }, full = (h) => { const P = new Float64Array(D * D); let k = 0; for (let a = 0; a < D; a++) for (let b = a; b < D; b++) P[a * D + b] = P[b * D + a] = h[k++]; return P; };

  const api = { DAY, CLASS, GROUPS, MARKETS, of, WAYS, KEYS, TRIP, trip, NEED, LIMIT, RISK, FIRST, night, prep, run, trades, start, morning, sameTrade, around, one, survey, align, isNew, follow, catchUp, remember, weekday, book, passed, brain, choose, trigger, left, pack, unpack, half, full, clamp }; root.PilotCore = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
