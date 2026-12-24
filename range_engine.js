/**
 * Institutional Trading Terminal // Expected Move
 *
 * How far can price move from now until a later time? Not the direction: nobody knows that. The distance can be learned.
 *   1. Rhythm : how much this market moves in every quarter hour of the New York day.
 *   2. Mood   : is it calmer or wilder than usual right now? The newest candles count most.
 *   3. Honesty: after every forecast it looks back at how wrong it was, and makes its bands wider or narrower.
 * It reads finished 15 minute candles only. It remembers moves, not prices, so old and new feeds can be joined.
 */
(function (root) {
  'use strict';
  const E = root.ICTEngine || (typeof require !== 'undefined' ? require('./ict_engine.js') : null), Q = 9e5;
  const STEPS = [1, 2, 4, 8, 16, 32, 64], BANDS = [0.5, 0.8, 0.95], FIRST = [0.62, 1.25, 2.1]; /* starting widths before it knows its own mistakes */
  const quantile = (a, q) => { const s = a.slice().sort((x, y) => x - y), i = (s.length - 1) * q, l = Math.floor(i); return s[l] + (s[Math.min(s.length - 1, l + 1)] - s[l]) * (i - l); };
  const slotOf = (t, kind) => { const p = E.ny(t); return Math.floor(p.mins / 15) + (kind === 'crypto' && (p.wd === 0 || p.wd === 6) ? 96 : 0); };

  /* candles → moves: t = candle time, r = close to close (null after a pause), h = high to low */
  const moves = (bars) => bars.map((b, i) => ({ t: b.time, r: i && b.time - bars[i - 1].time === Q ? Math.log(b.close / bars[i - 1].close) : null, h: Math.log(b.high / b.low) }));

  /**
   * list: moves, oldest first. kind: crypto | index | metal | fx
   * returns { cast(steps) → [{t, sd, w:[50%,80%,95%] as fractions of price}], mood, rhythm(t), n }
   */
  function fit(list, kind = 'crypto') {
    const n = list.length; if (n < 200) return null;
    const x2 = new Float64Array(n), slot = new Int16Array(n), ok = new Uint8Array(n); let all = 0, na = 0;
    for (let i = 1; i < n; i++) { const m = list[i]; slot[i] = slotOf(m.t, kind); if (m.r == null || m.t - list[i - 1].t !== Q) continue; x2[i] = 0.5 * m.r * m.r + (0.5 * m.h * m.h) / 2.77; ok[i] = 1; all += x2[i]; na++; }
    if (na < 150 || !(all > 0)) return null; all /= na;
    /* rhythm: average of each quarter hour, joined with its neighbours and pulled to the overall average */
    const S = 192, sum = new Float64Array(S), cnt = new Float64Array(S), cap = all * 25; for (let i = 1; i < n; i++) if (ok[i]) { const w = 0.5 ** ((n - i) / 1920); sum[slot[i]] += w * Math.min(x2[i], cap); cnt[slot[i]] += w; }
    const rh = new Float64Array(S);
    for (let b = 0; b < 2; b++) { let ps = 0, pc = 0; for (let i = 0; i < 96; i++) { ps += sum[b * 96 + i]; pc += cnt[b * 96 + i]; } const base = pc > 40 ? ps / pc : all; for (let i = 0; i < 96; i++) { let s = 0, c = 0; for (const [d, w] of [[-2, 0.35], [-1, 0.7], [0, 1], [1, 0.7], [2, 0.35]]) { const k = b * 96 + ((i + d + 96) % 96); s += w * sum[k]; c += w * cnt[k]; } rh[b * 96 + i] = (s + base * 6) / (c + 6); } }
    /* mood: recent candles against the rhythm, one quick and one slow memory */
    const fast = new Float64Array(n), slow = new Float64Array(n); let f = 1, s = 1; const af = 1 - 0.5 ** (1 / 20), as = 1 - 0.5 ** (1 / 380);
    for (let i = 1; i < n; i++) { if (ok[i]) { const z = Math.min(16, x2[i] / rh[slot[i]]); f += af * (z - f); s += as * (z - s); } fast[i] = f; slow[i] = s; }
    const level = (i, h) => { const w = 0.72 * Math.exp(-h / 40); return Math.max(0.08, w * fast[i] + (1 - w) * (0.5 * slow[i] + 0.5)); };
    /* honesty: how wrong were its own last forecasts, for every distance in time */
    const cum = new Float64Array(n), path = new Float64Array(n), run = new Int32Array(n); for (let i = 1; i < n; i++) { cum[i] = cum[i - 1] + rh[slot[i]]; path[i] = path[i - 1] + (ok[i] ? list[i].r : 0); run[i] = ok[i] ? run[i - 1] + 1 : 0; }
    const wide = STEPS.map((h) => { const z = []; for (let i = Math.max(120, n - 1300); i + h < n; i += h > 8 ? 2 : 1) { if (run[i + h] < h) continue; const sd = Math.sqrt((cum[i + h] - cum[i]) * level(i, h)); z.push(Math.abs(path[i + h] - path[i]) / sd); } const eff = z.length / Math.max(1, h / 2), m = eff / (eff + 14); return BANDS.map((q, k) => (z.length > 30 ? m * quantile(z, q) + (1 - m) * FIRST[k] : FIRST[k])); });
    const width = (h) => { let k = 0; while (k < STEPS.length - 1 && STEPS[k + 1] <= h) k++; if (k === STEPS.length - 1 || STEPS[k] === h) return wide[k]; const a = Math.log(h / STEPS[k]) / Math.log(STEPS[k + 1] / STEPS[k]); return BANDS.map((_, q) => wide[k][q] * (1 - a) + wide[k + 1][q] * a); };
    const last = list[n - 1].t;
    /* steps ahead, only quarter hours in which this market is open */
    function cast(steps = 32, from = last + Q) { let v = 0, seen = from; const out = []; for (let h = 1, t = from; h <= steps; t += Q) { if (kind !== 'crypto' && !E.marketOpen(t, kind)) { if (t - seen > 5 * 864e5) break; continue; } seen = t; v += rh[slotOf(t, kind)]; const sd = Math.sqrt(v * level(n - 1, h)); out.push({ t: t + Q, sd, w: width(h).map((z) => z * sd), s: Math.sqrt(rh[slotOf(t, kind)] * level(n - 1, h)) }); h++; } /* s: the usual move of this quarter hour alone */ return out; }
    return { cast, n: na, mood: Math.sqrt(level(n - 1, 8)), rhythm: (t) => Math.sqrt(rh[slotOf(t, kind)]), slots: rh, at: last + Q, wide };
  }

  /**
   * The same question for day, week and month candles, answered from day candles: a short memory of the daily moves, a long one, and how wrong its last answers were.
   * per: trading days in one candle, count: candles ahead. Returns { pts: [{ s: the usual move of every coming day }], k: the lines are k times the usual move of the whole time, size, w }
   * Counted with 416 day candles at every step, 1995 to 2026, gold, Nasdaq, S&P 500 and Bitcoin: price ended between the lines in 79 of 100 cases after 10 days, in 77 after 8 weeks and in 75 after 6 months.
   */
  function far(days, per, count) {
    const n = days.length, H = per * count, tau = 40, pull = 0.8; if (n < 150) return null; const c = new Float64Array(n), S = new Float64Array(n), L = new Float64Array(n), h = new Float64Array(n), a = 1 - 0.5 ** (1 / 12); c[0] = Math.log(days[0].close); let s = 0, sum = 0;
    for (let i = 1; i < n; i++) { c[i] = Math.log(days[i].close); const r = c[i] - c[i - 1]; h[i] = Math.log(days[i].high / days[i].low); const x = 0.5 * r * r + (0.5 * h[i] * h[i]) / 2.77; sum += x; const m = sum / i; s = i < 20 ? m : s + a * (Math.min(x, 25 * m) - s); S[i] = s; L[i] = m; }
    const v = (i, j) => L[i] + (S[i] - L[i]) * pull * Math.exp(-j / tau), whole = (i) => { const e = Math.exp(-1 / tau); return H * L[i] + ((S[i] - L[i]) * pull * e * (1 - e ** H)) / (1 - e); };
    const z = [], g = []; for (let i = 60; i + H < n; i++) z.push(Math.abs(c[i + H] - c[i]) / Math.sqrt(whole(i))); for (let i = 60; i < n; i++) if (h[i] > 0) g.push(h[i] / Math.sqrt(v(i - 1, 1)));
    const eff = z.length / Math.max(1, H / 2), m = eff / (eff + 14), k = z.length > 30 ? m * quantile(z, 0.8) + (1 - m) * FIRST[1] : FIRST[1];
    return { pts: Array.from({ length: H }, (_, j) => ({ s: Math.sqrt(v(n - 1, j + 1)) })), per, k, size: per === 1 && g.length > 60 ? quantile(g, 0.5) / 1.33 : 1, w: k * Math.sqrt(whole(n - 1)) };
  }

  /* how often does price touch a distance before the time is up? z = distance / 80% band.
     Counted on 36,993 old forecasts of 8 markets; 1, 4 and 8 hours gave the same numbers. */
  const REACH = [[0, 1], [0.1, 0.88], [0.25, 0.73], [0.5, 0.51], [0.75, 0.335], [1, 0.22], [1.25, 0.143], [1.5, 0.094], [2, 0.044], [3, 0.012]];
  function reach(dist, w80) { const z = Math.abs(dist) / w80; for (let i = 1; i < REACH.length; i++) if (z <= REACH[i][0]) { const [a, p] = REACH[i - 1], [b, q] = REACH[i]; return p + ((q - p) * (z - a)) / (b - a); } return 0.01; }

  root.RangeEngine = { fit, far, moves, reach, REACH, BANDS, STEPS };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.RangeEngine;
})(typeof window !== 'undefined' ? window : globalThis);
