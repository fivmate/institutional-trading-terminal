/**
 * Institutional Trading Terminal // The ICT setup that held
 *
 * Every trade idea of the lessons was written down as a complete trade and tested with fees on one minute prices: gold from 2009, the Nasdaq from the end of 2010.
 * Then the list was closed, and the years 2023 to 2026, not looked at until then, were opened once. One setup passed, on the Nasdaq:
 *
 *   first : the first 5 minute gap between 09:30 and 11:00, when at least three of the four signs of the day chart point its way.
 *
 * In at the price right after the gap, stop behind its first two candles, half out at three times the risk, the rest at 16:00. The stop never moves.
 *
 * A second one (a gap once the day already runs far from its open) seemed to pass as well. A later check found that ten of its trades stood on days without an opening price.
 * Without them it made +0.27R a trade over all years, but -0.10R in 2023 to 2025. So it did not hold, and it is not traded. On gold no complete trade of the lessons passed.
 * All hours are New York time. Only arithmetic here: no page, no network. The tests: test_tools/audit2/lab (PROOF_LIST.md, prove.mjs, same3.mjs).
 */
(function (root) {
  'use strict';
  const E = root.ICTEngine, MIN = 6e4, DAY = 864e5, OUT = 960 /* 16:00 */, FROM = 570 /* 09:30 */, TO = 660 /* 11:00 */;
  const RULE = { first: { ids: ['QQQ'], signs: 3, aim: 3, share: 0.5 } };

  /* what the finished days say. days: [{ t, o, h, l, c }], oldest first. flow: the newest swing of the day chart that was taken by a close, up or down */
  const memo = new WeakMap();
  function flowOf(days) {
    const old = memo.get(days); if (old && old.length === days.length) return old; const f = new Int8Array(days.length); let was = 0;
    for (let q = 0; q < days.length; q++) {
      const p = days[q]; let sh = 0, sl = 0;
      for (let j = q - 2; j >= Math.max(1, q - 13) && !(sh && sl); j--) { const a = days[j - 1], m = days[j], z = days[j + 1]; if (!sh && m.h > a.h && m.h > z.h) sh = m.h; if (!sl && m.l < a.l && m.l < z.l) sl = m.l; }
      if (sh && p.h > sh && p.c > sh) was = 1; else if (sl && p.l < sl && p.c < sl) was = -1; f[q] = was;
    } memo.set(days, f); return f;
  }
  const weekOf = (day) => Math.floor((day + 3) / 7);
  /* today: the number of the New York day the question is about. Only days before it count */
  function signs(days, today) {
    let n = days.length; while (n && Math.round(days[n - 1].t / DAY) >= today) n--; if (n < 24) return null;
    const p = days[n - 1]; let r = 0, s = 0; for (let i = n - 20; i < n; i++) { const b = days[i]; r += b.h - b.l; s += b.c; }
    const W = weekOf(today); let z = n - 1; while (z >= 0 && weekOf(Math.round(days[z].t / DAY)) >= W) z--; let a = z; while (a > 0 && weekOf(Math.round(days[a - 1].t / DAY)) === weekOf(Math.round(days[z].t / DAY))) a--;
    return { adr: r / 20, close: p.c, d5: Math.sign(p.c - days[n - 6].c), d20: Math.sign(p.c - s / 20), flow: flowOf(days)[n - 1], week: z >= 0 ? Math.sign(days[z].c - days[a].o) : 0 };
  }
  const agree = (g, s) => (g.d5 === s) + (g.d20 === s) + (g.flow === s) + (g.week === s);
  /* the side that at least three of the four signs name: 1 up, -1 down, 0 none */
  const side = (g) => (!g ? 0 : agree(g, 1) >= 3 ? 1 : agree(g, -1) >= 3 ? -1 : 0);

  /* a gap between the first and the third of three candles in a row, all of them between 09:30 and 11:00: 1 up, -1 down, 0 none */
  const T5 = 5 * MIN, gapAt = (C, i) => { if (i < 2) return 0; const a = C[i - 2], z = C[i], p = E.ny(z.time); return p.mins < FROM || p.mins + 5 > TO || z.time - a.time !== 2 * T5 || E.ny(a.time).mins < FROM ? 0 : z.low > a.high ? 1 : z.high < a.low ? -1 : 0; };
  /* the first gap of a day, whatever its side. When it is there, the day is decided. hole: a candle of the morning is missing, so nobody can say which gap was the first */
  function first(C, day, now) { const a = E.nyAt(day, FROM), z = E.nyAt(day, TO); let i = C.length; while (i && C[i - 1].time >= a) i--; for (let w = a; i < C.length && C[i].time + T5 <= Math.min(now, z); i++, w += T5) { if (C[i].time !== w) return { s: 0, t: C[i].time + T5, hole: 1 }; const s = gapAt(C, i); if (s) return { s, t: C[i].time + T5 }; } return null; }

  /* one watcher per chart of 5 minutes. It gets every finished candle in turn and answers with the setup of that candle, if there is one. One gap a day counts: the first.
     Which one was the first can only be said when every candle since 09:30 is there. A list that begins in the middle of a morning, or has a hole in it, gives no trade for that day */
  function watch({ id, tfMs }) {
    const R = RULE.first; if (tfMs !== T5 || !R.ids.includes(id)) return null; let day = -1, G = null, seen = false, want = 0;
    return function next(C, i, now, feed) {
      const p = E.ny(C[i].time), out = []; if (p.wd < 1 || p.wd > 5) return out;
      if (p.day !== day) { day = p.day; G = signs(feed.daily.days, day); seen = false; want = E.nyAt(day, FROM); } if (!G || seen || p.mins < FROM || p.mins + 5 > TO) return out;
      if (C[i].time !== want) { seen = true; return out; } want += tfMs; const s = gapAt(C, i); if (!s) return out; seen = true; const a = C[i - 2], m = C[i - 1], z = C[i];
      const px = z.close, n = agree(G, s), stop = (s > 0 ? Math.min(a.low, m.low) : Math.max(a.high, m.high)) * (1 - s * 5e-5), risk = (px - stop) * s; if (n < R.signs || risk <= px * 1.5e-4) return out;
      out.push({ key: 'first', s, entry: px, stop, risk, tp: px + s * R.aim * risk, share: R.share, out: E.nyAt(day, OUT), gap: { top: s > 0 ? z.low : a.low, bottom: s > 0 ? a.high : z.high, t: m.time }, facts: { n, signs: { d5: G.d5, d20: G.d20, flow: G.flow, week: G.week }, adr: G.adr } });
      return out;
    };
  }

  root.ICTSetups = { RULE, FROM, TO, OUT, signs, agree, side, first, watch, KEYS: Object.keys(RULE) }; if (typeof module !== 'undefined' && module.exports) module.exports = root.ICTSetups;
})(typeof window !== 'undefined' ? window : globalThis);
