/**
 * Institutional Trading Terminal // Similar Moments
 *
 * Which way did price go after the moments of the past that looked most like this one?
 *   1. Picture : the last 24 finished candles, seen from the newest close and measured in the usual move of their own time.
 *   2. Search  : every past moment of this market on the same chart size is compared with it. The 30 most similar ones are kept, never two from the same few candles.
 *   3. Answer  : the way price really took after each of them. Nothing is smoothed and nothing is left out.
 * Tested on real candles before it was built in: it is right about as often as a coin. So it is a picture of the past and not a signal, nothing in the terminal trades on it, and it is off until you switch it on.
 */
(function (root) {
  'use strict';
  const LOOK = 24, TAKE = 30, APART = 8, CALM = 120;

  /**
   * c: closes of finished candles, oldest first. ahead: how many candles to follow. now: the place of the newest one
   * returns { n, up, down, ways: [Float64Array(ahead) of moves in usual moves], mid, usual } or null
   */
  function near(c, ahead, now = c.length - 1) {
    const first = LOOK + 40, last = now - ahead; if (last - first < 300) return null; /* only moments whose whole future is known */
    const n = now + 1, l = new Float64Array(n), sq = new Float64Array(n); l[0] = Math.log(c[0]); for (let i = 1; i < n; i++) { l[i] = Math.log(c[i]); const r = l[i] - l[i - 1]; sq[i] = sq[i - 1] + r * r; }
    const usual = (i) => { const a = Math.max(0, i - CALM); return Math.sqrt(Math.max(1e-16, (sq[i] - sq[a]) / (i - a))); }, me = new Float64Array(LOOK), u0 = usual(now); for (let j = 1; j <= LOOK; j++) me[j - 1] = (l[now - j] - l[now]) / u0;
    const far = []; for (let i = first; i <= last; i++) { const u = usual(i); let s = 0; for (let j = 1; j <= LOOK; j++) { const d = (l[i - j] - l[i]) / u - me[j - 1]; s += d * d; } far.push([s, i]); }
    far.sort((a, b) => a[0] - b[0]); const at = []; for (const [, i] of far) { if (at.some((k) => Math.abs(k - i) < APART)) continue; at.push(i); if (at.length === TAKE) break; }
    if (at.length < TAKE) return null; const ways = at.map((i) => { const u = usual(i), w = new Float64Array(ahead); for (let h = 1; h <= ahead; h++) w[h - 1] = (l[i + h] - l[i]) / u; return w; });
    const mid = Float64Array.from({ length: ahead }, (_, h) => { const s = ways.map((w) => w[h]).sort((a, b) => a - b), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; });
    let up = 0, down = 0; for (const w of ways) { if (w[ahead - 1] > 0) up++; else if (w[ahead - 1] < 0) down++; }
    return { n: at.length, up, down, ways, mid, usual: u0, at };
  }

  /* ------------------------------------------------ in the page: the past candles of the open chart. They are loaded only while the layer is on */
  const AHEAD = { '1m': 15, '2m': 15, '3m': 15, '5m': 12, '10m': 12, '15m': 16, '30m': 16, '45m': 11, '1h': 16, '2h': 12, '3h': 12, '4h': 12, '6h': 12, '8h': 12, '12h': 10, '1d': 10 }, ENOUGH = 1000, POOL = 2600, kept = new Map(); /* one answer of the second source is enough, so nobody waits long and it is asked seldom */
  /* counted with this file and 1,000 past candles at every step: 290,404 answers on 1 minute to 12 hour candles and 19,193 on day candles, of gold, Nasdaq, S&P 500, euro and Bitcoin */
  const right = (tf) => (tf === '1d' ? 'Right 54 of 100 times, always saying up 58.' : 'Right 51 of 100 times, a coin flip.');
  async function load(id, tf, before, need) { const F = root.Feeds; let l = []; for (let i = 0; i < 3 && l.length < need; i++) { const r = await F.older(id, tf, l.length ? l[0].time : before); if (r.bars.length) l = r.bars.concat(l); if (r.end || !r.bars.length) break; } return l; }
  /* c: the open chart. Tells at once what is known: busy, late (did not come), few, big (week and month), ok. again() is called when there is news */
  function read(c, again) {
    const F = root.Feeds, ahead = AHEAD[c.tf], ms = F.TF[c.tf]; if (!ahead) return { state: 'big' }; const shut = F.closed(c.bars, ms); if (!shut.length) return { state: 'busy' };
    const key = `${c.id}|${c.tf}`, open = shut.length < c.bars.length; let k = kept.get(key); if (!k) { k = { list: [], busy: false, done: false, rest: 0, more: 0, seen: '', r: null }; kept.set(key, k); if (kept.size > 12) kept.delete(kept.keys().next().value); }
    /* the candles of the chart always win: another source may have come meanwhile, with a longer list. Older ones are only kept while both parts touch, so there is never a hole */
    const past = c.past || [], end = shut[shut.length - 1], from = shut[0].time, seen = [from, shut.length, end.time, end.close, shut[0].close, past.length, k.more].join('|'), fresh = k.seen !== seen;
    if (fresh) { const n = k.list.length, touch = n && k.list[n - 1].time >= from; if (n && !touch) k.done = false; let l = (touch ? k.list.filter((b) => b.time < from) : []).concat(shut); const t = l[0].time; if (past.length && past[0].time < t) l = past.filter((b) => b.time < t).concat(l); k.list = l.slice(-POOL); k.seen = seen; k.r = null; }
    if (k.list.length >= ENOUGH) k.done = true;
    if (!k.done && !k.busy && Date.now() > k.rest) { k.busy = true; load(c.id, c.tf, k.list[0].time, ENOUGH - k.list.length).then((l) => { const t = k.list[0].time; k.list = l.filter((b) => b.time < t).concat(k.list); k.done = true; k.more++; }).catch(() => { k.rest = Date.now() + 60e3; setTimeout(again, 60500); }).then(() => { k.busy = false; again(); }); }
    if (!k.done) return { state: k.busy ? 'busy' : 'late' }; if (!k.r) k.r = near(k.list.map((b) => b.close), ahead) || 'few';
    return k.r === 'few' ? { state: 'few' } : { state: 'ok', ...k.r, ahead, open, since: end.time, right: right(c.tf) };
  }

  root.Moments = { near, read, right, LOOK, TAKE, AHEAD };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.Moments;
})(typeof window !== 'undefined' ? window : globalThis);
