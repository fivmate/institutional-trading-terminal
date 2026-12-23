/**
 * Institutional Trading Terminal // Daily Playbook engine: trend + dip
 *
 * This is NOT an ICT rule. It is the simple long-only daily rule that held up best in the
 * 25-year test on Nasdaq, S&P 500 and gold (see the Track Record page for the full numbers).
 *
 *   Trend : one third of the position for each of the 50, 100 and 200 day averages that price closes above.
 *   Dip   : in a long up-trend (close above the 200 day average), after a sharp 2-day fall
 *           (2-day RSI under 10), hold the full position until price closes above its 5 day average.
 *   Sweep : the one daily ICT idea that did well: yesterday took the 10-day low and closed back above it in an up-trend.
 *           Falls that stayed below the low did just as well, so it is the dip and not the sweep, and as an extra trigger it
 *           moved the 25-year result only from 8.4% to 8.6% a year. Shown for study, never used in the plan.
 *
 * A decision is made only when a day has CLOSED and is filled at the NEXT day's open.
 */
(function (root) {
  'use strict';
  const DAY = 864e5;

  /* Index and gold feeds print a tiny Sunday candle. It belongs to Monday. */
  function mergeSundays(bars) {
    const out = [];
    let carry = null;
    for (const b of bars) {
      const wd = new Date(b.time).getUTCDay();
      if (wd === 0) { carry = { ...b }; continue; }
      if (wd === 6) continue;
      if (carry && b.time - carry.time <= 3 * DAY) {
        out.push({ time: b.time, open: carry.open, high: Math.max(carry.high, b.high), low: Math.min(carry.low, b.low), close: b.close });
      } else out.push({ time: b.time, open: b.open, high: b.high, low: b.low, close: b.close });
      carry = null;
    }
    /* Sunday evening: Monday has not printed yet, keep the Sunday candle as the open day */
    if (carry) out.push({ time: carry.time + DAY, open: carry.open, high: carry.high, low: carry.low, close: carry.close });
    return out;
  }

  function build(days) {
    const n = days.length;
    const cum = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) cum[i + 1] = cum[i] + days[i].close;
    const sma = (i, k) => (i + 1 < k ? NaN : (cum[i + 1] - cum[i + 1 - k]) / k);
    const rows = new Array(n);
    let up = 0, dn = 0, dip = false, sweepLeft = 0;
    for (let i = 0; i < n; i++) {
      const d = days[i];
      const ch = i ? d.close - days[i - 1].close : 0;
      up = (up + Math.max(ch, 0)) / 2;
      dn = (dn + Math.max(-ch, 0)) / 2;
      const rsi = up + dn ? (100 * up) / (up + dn) : 50;
      const s5 = sma(i, 5), s50 = sma(i, 50), s100 = sma(i, 100), s200 = sma(i, 200);
      const ready = i >= 199;
      const above = [d.close > s50, d.close > s100, d.close > s200];
      const trend = ready ? above.filter(Boolean).length : 0;
      const longUp = ready && above[2];
      if (dip && d.close > s5) dip = false;
      if (!dip && longUp && rsi < 10) dip = true;

      let sweep = false;
      if (sweepLeft > 0) { sweepLeft--; if (d.close > days[i - 1].high) sweepLeft = 0; }
      if (longUp && i > 10) {
        let lo = Infinity;
        for (let j = i - 10; j < i; j++) lo = Math.min(lo, days[j].low);
        if (d.low < lo && d.close > lo) { sweepLeft = 5; sweep = true; }
      }
      rows[i] = { time: d.time, close: d.close, rsi, s5, s50, s100, s200, above, trend, dip, sweep, sweepOn: sweepLeft > 0, ready };
    }
    return rows;
  }

  /* 0..1: how much of this market's share the rule holds */
  function exposure(row, useTrend, useDip) {
    if (!row || !row.ready) return 0;
    const t = useTrend ? row.trend / 3 : 0;
    return Math.max(t, useDip && row.dip ? 1 : 0);
  }

  /* What the rule says now. The last candle is still open unless `lastIsClosed`. */
  function today(rawDays, { useDip = true, lastIsClosed = false } = {}) {
    const days = rawDays;
    const rows = build(days);
    const li = lastIsClosed ? days.length - 1 : days.length - 2;
    const row = rows[li], prev = rows[li - 1];
    if (!row || !row.ready) return null;
    const hold = exposure(row, true, useDip), was = exposure(prev, true, useDip);
    const price = days[days.length - 1].close;
    /* if the open day closed at the current price, what would change? */
    const live = lastIsClosed ? row : rows[days.length - 1];
    return {
      row, prev, hold, was, price, live, liveHold: exposure(live, true, useDip),
      changed: Math.abs(hold - was) > 1e-9,
      since: sinceChange(rows, li, useDip), rows, days, index: li
    };
  }
  function sinceChange(rows, i, useDip) {
    const now = exposure(rows[i], true, useDip);
    let k = i;
    while (k > 0 && rows[k - 1].ready && Math.abs(exposure(rows[k - 1], true, useDip) - now) < 1e-9) k--;
    return rows[k].time;
  }

  /**
   * Paper account that follows the rule, rebuilt from the daily candles every time.
   * It never needs the page to stay open, and it can never "remember" a better past.
   * markets: [{id, days, useDip, cost, sizes}]   cost = full round trip as a fraction of price
   * sizes: learned size for the day after each candle (0.25 to 1), leave it out for the full size
   */
  function paper(markets, startMs, startBalance, { size = 1, feeYear = 0 } = {}) {
    const M = markets.map((m) => {
      const rows = build(m.days), map = new Map();
      m.days.forEach((d, i) => map.set(d.time, i));
      return { ...m, rows, map };
    });
    const all = new Set();
    M.forEach((m) => m.days.forEach((d) => { if (d.time >= startMs) all.add(d.time); }));
    const times = [...all].sort((a, b) => a - b);
    const pos = M.map(() => ({ units: 0, last: null, w: 0 }));
    let cash = startBalance;
    const curve = [], log = [];
    const worth = (useClose, t) => cash + pos.reduce((a, p, k) => {
      const i = M[k].map.get(t);
      const px = i == null ? p.last : (useClose ? M[k].days[i].close : M[k].days[i].open);
      return a + (p.units && px ? p.units * px : 0);
    }, 0);
    let prevT = null;
    for (const t of times) {
      /* overnight fee on what was held */
      if (feeYear && prevT != null) {
        const held = pos.reduce((a, p) => a + Math.abs(p.units) * (p.last || 0), 0);
        cash -= held * feeYear * ((t - prevT) / (365 * DAY));
        if (cash < 0 && held > 0) { const k = 1 + cash / held; pos.forEach((p) => { p.units *= k; }); cash = 0; } /* nothing is borrowed: what the cash cannot pay is taken out of the positions */
      }
      const eq = worth(false, t), jobs = []; let turn = false;
      M.forEach((m, k) => {
        const i = m.map.get(t);
        if (i == null || i < 1) return;
        const base = exposure(m.rows[i - 1], true, m.useDip), cut = m.sizes ? m.sizes[i - 1] ?? 1 : 1, want = base * size * cut;
        const px = m.days[i].open;
        if (Math.abs(want - pos[k].w) > 1e-9) {
          log.push({ time: t, id: m.id, from: pos[k].w, to: want, price: px, why: reason(m.rows[i - 1], m.useDip, pos[k].base || 0, base, pos[k].cut ?? cut, cut) });
          pos[k].w = want; turn = true;
        }
        pos[k].base = base; pos[k].cut = cut;
      });
      /* three equal parts, nothing borrowed: on a day with a change every part goes back to its share. Sales come first, their money can buy */
      if (turn) M.forEach((m, k) => { const i = m.map.get(t); if (i != null && i >= 1) { const px = m.days[i].open; jobs.push({ m, p: pos[k], px, diff: (eq / M.length) * pos[k].w / px - pos[k].units }); } });
      jobs.sort((a, b) => (a.diff > 0) - (b.diff > 0));
      for (const { m, p, px, diff } of jobs) { const d = diff > 0 ? Math.min(diff, Math.max(0, cash) / (px * (1 + m.cost / 2))) : diff; cash -= d * px + Math.abs(d * px) * (m.cost / 2); p.units += d; }
      pos.forEach((p, k) => { const i = M[k].map.get(t); if (i != null) p.last = M[k].days[i].close; });
      curve.push({ time: t, equity: worth(true, t) });
      prevT = t;
    }
    return { curve, log, positions: pos.map((p, k) => ({ id: M[k].id, units: p.units, weight: p.w, last: p.last })), equity: curve.length ? curve[curve.length - 1].equity : startBalance };
  }
  /* the share of the rule (r) and the learned size (c) can change on the same day. Then the one that decided is named */
  function reason(row, useDip, r0, r1, c0, c1) {
    const more = r1 * c1 > r0 * c0; if (r1 === r0 || r1 > r0 !== more) return c1 < c0 ? 'Wilder than usual: smaller size' : 'Calmer again: bigger size';
    if (more) return useDip && row.dip && row.trend < 3 ? 'Dip buy: sharp 2-day fall inside a long up-trend' : `Trend: above ${row.trend} of 3 averages`;
    return row.trend === 0 ? 'Below all 3 averages: step aside' : `Trend: above only ${row.trend} of 3 averages`;
  }

  root.TrendEngine = { mergeSundays, build, exposure, today, paper };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.TrendEngine;
})(typeof window !== 'undefined' ? window : globalThis);
