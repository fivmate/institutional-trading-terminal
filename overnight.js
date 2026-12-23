/**
 * Institutional Trading Terminal // Night plan
 *
 * This is NOT an ICT rule. In 21 years of tests gold and the Nasdaq rose mostly while New York slept.
 *
 *   What  : gold and Nasdaq 100, only to buy, only while the last finished day closed above its 200 day average.
 *   When  : buy at 19:00 New York, Monday to Thursday evening. Sell at 9:00 the next morning, before the stock exchange opens.
 *           The broker books its night fee at 17:00 New York, so this plan never pays it. No weekend and no holiday is held.
 *   Size  : a calm market gets more, a wild one less: 9% divided by the yearly swing of the last 40 days, in steps of 5%, never more than the account.
 *   Safety: an emergency stop 3% under the buy price.
 *
 * The decision uses the day before, so it is known a whole day ahead. The 21 year test uses two funds (night_data.js). They trade other hours than a broker:
 * on 763 nights since August 2024 that both have, the hours of a broker brought two thirds of the gain. The test therefore takes 0.03% off every night, that is the spread and the missing part.
 */
(function (root) {
  'use strict';
  const DAY = 864e5, HOUR = 36e5, MIN = 6e4, BUY = 19 * 60, SELL = 9 * 60, GOAL = 0.09, STEP = 0.05, STOP = 0.03, SPAN = 40, LONG = 200;
  const LIST = [{ id: 'XAU/USD', name: 'Gold', cost: 0.00015 }, { id: 'QQQ', name: 'Nasdaq 100', cost: 0.0001 }];
  const E = () => root.ICTEngine, wd = (d) => (((d + 4) % 7) + 7) % 7;

  /* ============================================================ the clock. An evening is the number of a New York day */
  const buyAt = (d) => E().nyAt(d, BUY), sellAt = (d) => E().nyAt(d + 1, SELL);
  /* off: New York days without a stock market. Neither the evening before such a day nor its own evening is traded */
  const allowed = (d, off) => wd(d) >= 1 && wd(d) <= 4 && !(off && (off.has(d) || off.has(d + 1)));
  /* buy: the first hour, hold: until the morning, sell: the first hour after it, wait: everything else. d: the evening it is about, next: the evening after that */
  function phase(t, off) {
    const p = E().ny(t), ahead = (d) => { for (let i = 0; i < 12; i++) if (allowed(d + i, off)) return d + i; return null; };
    if (p.mins >= BUY && allowed(p.day, off)) return { id: p.mins < BUY + 60 ? 'buy' : 'hold', d: p.day, next: ahead(p.day + 1) };
    if (p.mins < SELL && allowed(p.day - 1, off)) return { id: 'hold', d: p.day - 1, next: ahead(p.day) };
    if (p.mins >= SELL && p.mins < SELL + 60 && allowed(p.day - 1, off)) return { id: 'sell', d: p.day - 1, next: ahead(p.day) };
    const n = ahead(p.mins >= BUY ? p.day + 1 : p.day); return { id: 'wait', d: n, next: n };
  }

  /* ============================================================ the decision for one evening, from finished day candles (UTC days, a Sunday belongs to its Monday) */
  const last = (days, d) => { let a = 0, b = days.length; while (a < b) { const m = (a + b) >> 1; if (days[m].time < d * DAY) a = m + 1; else b = m; } return a - 1; };
  function decide(days, d) {
    const i = last(days, d); if (i < LONG - 1 || i < SPAN) return null; let s = 0, m = 0, q = 0; for (let k = i - LONG + 1; k <= i; k++) s += days[k].close;
    for (let k = i - SPAN + 1; k <= i; k++) { const r = days[k].close / days[k - 1].close - 1; m += r; q += r * r; } const swing = Math.sqrt(Math.max(1e-12, q / SPAN - (m / SPAN) ** 2) * 252), avg = s / LONG, close = days[i].close, up = close > avg, full = Math.min(1, Math.round(GOAL / swing / STEP) * STEP);
    /* need: the next close must be above this price, then it is over its new average */
    return { i, time: days[i].time, close, avg, up, swing, full, size: up ? full : 0, need: (s - days[i - LONG + 1].close) / (LONG - 1) };
  }

  /* ============================================================ real nights out of hour candles: [evening, buy price, sell price or null, lowest price] */
  function nights(h1, off, now = Infinity) {
    const out = [], n = h1.length; if (!n) return out; const at = new Map(h1.map((b, i) => [b.time, i])); for (let d = E().ny(h1[0].time).day; d <= E().ny(h1[n - 1].time).day; d++) {
      if (!allowed(d, off)) continue; const a = buyAt(d), b = sellAt(d), i = at.get(a); if (i == null) continue; let lo = Infinity, j = i; while (j < n && h1[j].time < b) { lo = Math.min(lo, h1[j].low); j++; }
      if (j < n && h1[j].time - b > 2 * HOUR) continue; /* no price near the morning: such a night does not count */ if (j >= n && now >= b + 2 * HOUR) continue; out.push([d, h1[i].open, j < n ? h1[j].open : null, lo]);
    } return out;
  }
  /* a night with its size. price: the newest price, for a night that still runs */
  function settle([d, en, ex, lo], size, cost, price) {
    const hit = lo <= en * (1 - STOP), out = hit ? en * (1 - STOP) * 0.9995 : ex ?? price ?? en, open = !hit && ex == null, move = out / en - 1; return { d, en, ex: out, open, hit, size, move, r: size * (move - cost) };
  }
  /* raw: { id: [[evening, buy, sell, low], ...] }, days: { id: day candles }. Every night since `from` with a size, the oldest first */
  function book(raw, days, { from = 0, to = Infinity, price = {} } = {}) {
    const out = []; for (const m of LIST) for (const x of raw[m.id] || []) { if (buyAt(x[0]) < from || buyAt(x[0]) >= to) continue; const z = decide(days[m.id] || [], x[0]); if (!z || !z.size) continue; out.push({ id: m.id, name: m.name, ...settle(x, z.size, m.cost, price[m.id]) }); }
    return out.sort((a, b) => a.d - b.d || (a.id < b.id ? -1 : 1));
  }

  /* ============================================================ one account for both plans: every day adds the result of the day plan and of the night that ended on it */
  function account(base, start, curve, list) {
    const map = new Map(); let was = base; for (const p of curve) { map.set(Math.floor(p.time / DAY), [p.equity / was - 1, 0]); was = p.equity; } for (const x of list) { const k = x.d + 1, o = map.get(k) || [0, 0]; o[1] += x.r; map.set(k, o); }
    let e = base, top = base, fall = 0, day = 0, night = 0; const days = [...map].sort((a, b) => a[0] - b[0]).map(([k, [a, b]]) => { day += e * a; night += e * b; e = Math.max(0, e * (1 + a + b)); top = Math.max(top, e); fall = Math.max(fall, 1 - e / top); return { time: k * DAY, e }; });
    return { base, start, days, e, day, night, top, fall, now: 1 - e / top, months: months(days, base) };
  }
  const monthOf = (t) => { const d = new Date(t); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
  function months(days, base) { const out = []; let was = base; for (const p of days) { const k = monthOf(p.time); if (!out.length || out[out.length - 1].k !== k) { if (out.length) was = out[out.length - 1].e; out.push({ k, from: was, e: p.e }); } const o = out[out.length - 1]; o.e = p.e; o.usd = o.e - o.from; o.r = o.from ? o.e / o.from - 1 : 0; } return out; }

  /* ============================================================ 21 years: the day plan (proof_data.js) and the night plan (night_data.js), day by day */
  const bytes = (b64) => { const s = atob(b64), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }, kept = new Map();
  function test({ night = true, size = 'learn', fee = 0.03 } = {}) {
    const key = `${night}|${size}|${fee}`; if (kept.has(key)) return kept.get(key); const D = root.NIGHT_DATA, x = root.TrackRecord.run(root.PROOF_DATA, { size, fee, rule: 'PLAY' }), map = new Map(), first = D.from * DAY;
    x.times.forEach((t, i) => { if (i && t >= first) map.set(Math.floor(t / DAY), x.equity[i] / x.equity[i - 1] - 1); });
    if (night) { const g = bytes(D.gaps), r = new Int16Array(bytes(D.r).buffer); let d = D.first; for (let i = 0; i < D.n; i++) { d += i ? g[i - 1] : 0; if (d >= D.from && r[i]) map.set(d, (map.get(d) || 0) + r[i] * D.unit); } }
    let e = 1, top = 1, fall = 0; const list = [...map].sort((a, b) => a[0] - b[0]), days = list.map(([d, r]) => { e *= 1 + r; top = Math.max(top, e); fall = Math.max(fall, 1 - e / top); return { time: d * DAY, e }; }), m = months(days, 1), span = (days[days.length - 1].time - days[0].time) / (365.25 * DAY), v = { days, months: m, fall, growth: e ** (1 / span) - 1, span, ...facts(m.map((q) => q.r)) }; kept.set(key, v); return v;
  }
  const part = (a, p) => { const s = [...a].sort((x, y) => x - y), i = (s.length - 1) * p, l = Math.floor(i); return s[l] + (s[Math.min(l + 1, s.length - 1)] - s[l]) * (i - l); };
  function facts(r) { let row = 0, most = 0; for (const x of r) { row = x < 0 ? row + 1 : 0; most = Math.max(most, row); } return { avg: r.reduce((a, b) => a + b, 0) / r.length, mid: part(r, 0.5), good: part(r, 0.9), bad: part(r, 0.1), best: Math.max(...r), worst: Math.min(...r), lost: r.filter((x) => x < 0).length / r.length, row: most, n: r.length }; }
  /* where an account stood after 1, 2, 3 ... months in the test: 1 in 10 was lower than lo, 1 in 10 higher than hi */
  function road(m, count) { const r = m.map((x) => x.r), out = [{ m: 0, lo: 1, mid: 1, hi: 1 }]; for (let h = 1; h <= count; h++) { const v = []; for (let i = 0; i + h <= r.length; i++) { let e = 1; for (let k = i; k < i + h; k++) e *= 1 + r[k]; v.push(e); } out.push({ m: h, lo: part(v, 0.1), mid: part(v, 0.5), hi: part(v, 0.9) }); } return out; }

  root.Overnight = { LIST, BUY, SELL, STOP, GOAL, buyAt, sellAt, allowed, phase, decide, nights, settle, book, account, months, monthOf, test, facts, road, part };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.Overnight;
})(typeof window !== 'undefined' ? window : globalThis);
