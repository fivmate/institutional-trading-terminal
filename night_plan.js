/**
 * Institutional Trading Terminal // Night plan, live
 * Keeps the real nights of gold and the Nasdaq and says what the plan does now. The rule itself lives in overnight.js.
 *
 * Three sources, the later one wins: the nights that came with the terminal (futures, night_data.js), what this browser has written down, and the newest hour candles.
 * The price source keeps only seven days of hour candles. After a longer pause the missing nights come from the second source.
 */
window.NightPlan = (function () {
  'use strict';
  const A = window.App, F = window.Feeds, O = window.Overnight, E = window.ICTEngine, N = window.NewsRadar, DAY = 864e5, HOUR = 36e5, MIN = 6e4, KEY = 'ict_v7_nights', SET = 'ict_v7_night_set', KEEP = 1300 /* nights of each market, about five years */;
  const my = { on: true, ...A.read(SET, {}) }, log = new Map(O.LIST.map((m) => [m.id, new Map()])), run = new Map(); let ready = false, busy = null, asked = 0, hole = 0;

  /* New York days without a stock market */
  let offs = null, offAt = 0; const off = () => { if (!offs || Date.now() - offAt > 10 * MIN) { offAt = Date.now(); offs = new Set(N.forMarket('QQQ').filter((e) => e.allDay).map((e) => E.ny(e.ts + DAY / 2).day)); } return offs; };

  /* a night of the futures has no price of the broker, only its move: it is written with a buy price of 1 */
  (function open() {
    const D = window.NIGHT_DATA, saved = A.read(KEY, {}); for (const m of O.LIST) { const l = log.get(m.id), r = D && D.recent[m.id]; if (r) for (const [k, a, b] of r.list) l.set(r.first + k, [r.first + k, 1, 1 + a / 1e5, 1 + b / 1e5]);
      for (const x of Array.isArray(saved[m.id]) ? saved[m.id] : []) if (Array.isArray(x) && x.length === 4 && x.every((v) => Number.isFinite(v)) && x[1] > 0 && x[2] > 0 && x[3] > 0) l.set(x[0], x); }
  })();
  const save = () => { const o = {}; for (const m of O.LIST) o[m.id] = [...log.get(m.id).values()].filter((x) => x[1] !== 1).sort((a, b) => a[0] - b[0]).slice(-KEEP); A.write(KEY, o); };

  function take(id, h1, now) {
    let news = false; const l = log.get(id); run.delete(id); for (const x of O.nights(h1, off(), now)) { if (x[2] == null) { run.set(id, x); continue; } const was = l.get(x[0]); if (!was || was[1] === 1 || was[2] !== x[2]) { l.set(x[0], x); news = true; } } return news;
  }
  /* evenings since `from` that have no price yet. A holiday of an earlier year is not known here, such a day is only asked for once */
  function missing(id, from, to) { const l = log.get(id), o = []; for (let d = E.ny(from).day; d <= E.ny(to).day; d++) if (O.allowed(d, off()) && O.buyAt(d) >= from && O.sellAt(d) < to && !l.has(d)) o.push(d); return o; }
  async function load(since = 0) {
    if (busy) return busy; return (busy = (async () => {
      let news = false; const t = F.now(); try {
        await Promise.all(O.LIST.map(async (m) => {
          const h1 = await F.candles(m.id, '1h', { rank: 3 }); if (take(m.id, h1, t)) news = true; if (!h1.length || !since) return;
          const gone = missing(m.id, Math.max(since - HOUR, t - 80 * DAY), h1[0].time); if (!gone.length || t - hole < 6 * HOUR) return; let before = h1[0].time, list = [];
          for (let k = 0; k < 4 && before > O.buyAt(gone[0]); k++) { const r = await F.older(m.id, '1h', before).catch(() => ({ bars: [], end: true })); if (!r.bars.length) break; list = r.bars.concat(list); before = r.bars[0].time; if (r.end) break; } if (list.length && take(m.id, list.concat(h1), t)) news = true;
        })); if (since) hole = t; ready = true; if (news) save();
      } catch (_) { /* the next round tries again */ } finally { asked = Date.now(); busy = null; }
      A.emit('nights');
    })());
  }

  /* is every day before this evening finished? Before that the decision can still change */
  function sure(z, d, t) { if (z.time + DAY > t) return false; for (let k = z.time / DAY + 1; k < d; k++) { const w = (k + 4) % 7; if (w > 0 && w < 6 && !off().has(k)) return false; } return true; }
  const daysOf = (id) => { const q = F.quotes.get(id); return (q && q.days) || null; };
  /* what the plan does now: { id: buy, hold, sell or wait, d: the evening, buy, sell: when, list: [{ id, name, z: decision, size, sure, price, night }], next: when it can buy again } */
  function state(t = F.now()) {
    const p = O.phase(t, off()); if (p.d == null) return null; const read = (d) => O.LIST.map((m) => { const days = daysOf(m.id), q = F.quotes.get(m.id), z = days ? O.decide(days, d) : null, r = run.get(m.id), x = log.get(m.id).get(d) || (r && r[0] === d ? r : undefined); return { ...m, z, size: my.on && z ? z.size : 0, sure: z ? sure(z, d, t) : false, price: (q && q.price) || (z && z.close) || 0, night: x && z && z.size ? O.settle(x, z.size, m.cost, q && q.price) : null }; });
    const o = { ...p, buy: O.buyAt(p.d), sell: O.sellAt(p.d), list: read(p.d) }; o.after = p.next != null && p.next !== p.d ? { d: p.next, buy: O.buyAt(p.next), sell: O.sellAt(p.next), list: read(p.next) } : null; return o;
  }
  /* every night of the plan since a moment, with its size and result. The running one counts with the price of now */
  function book(from, t = F.now()) {
    const raw = {}, days = {}, price = {}; for (const m of O.LIST) { const l = [...log.get(m.id).values()], r = run.get(m.id); raw[m.id] = r && !log.get(m.id).has(r[0]) ? [...l, r] : l; days[m.id] = window.Playbook.whole(m.id, daysOf(m.id)) || []; const q = F.quotes.get(m.id); price[m.id] = q && q.price; } return my.on ? O.book(raw, days, { from, price }) : [];
  }

  /* new candles: a moment after the start, every ten minutes while the page is seen, and right after the buy and the sell hour */
  let since = 0; const watched = () => !document.hidden && ['floor', 'playbook'].includes(document.body.dataset.room); setTimeout(() => load(since), 4500);
  A.on('minute', () => { const p = E.ny(F.now()).mins, hot = (p > O.BUY && p < O.BUY + 6) || (p > O.SELL && p < O.SELL + 6); if (hot || (watched() && Date.now() - asked > 10 * MIN)) load(since); });

  return {
    state, book, load, missing, get ready() { return ready; }, get on() { return my.on; }, set on(v) { my.on = !!v; A.write(SET, my); A.emit('nights'); }, follow(t) { if (t && t !== since) { since = t; if (asked) load(since); } }, off
  };
})();
