/**
 * Institutional Trading Terminal // ICT plan, live
 * Watches the Nasdaq for the setup of ict_setups.js, follows every trade to its end and says what to do now. It does not need the open chart.
 *
 * Between 09:30 and 11:00 New York time it looks at every finished 5 minute candle. A trade is followed on one minute candles until the stop, or until 16:00.
 * On the first visit it works out the last two weeks, so the newest results are there from the beginning. Days without a full stock market and the Christmas week are left out.
 */
window.ICTPlan = (function () {
  'use strict';
  const A = window.App, F = window.Feeds, E = window.ICTEngine, U = window.ICTSetups, N = window.NewsRadar, MIN = 6e4, DAY = 864e5, T5 = 5 * MIN, KEY = 'ict_v8_plan', SET = 'ict_v8_plan_set';
  const ID = 'QQQ', BACK = 15 /* days of the first visit */, LATE = T5 /* later than this a trade is no longer worth it */, KEEP = 500, SCALE = 0.5 /* of your risk */;
  /* what the exam said, after fees: test_tools/audit2/lab, same3.mjs (2011 to 2025) and same26.mjs (2026, the days with prices), both with DAYS=utc: days from midnight to midnight UTC, as the price source gives them. One trade a day at the most, so won is also the share of the days in plus */
  const EXAM = { from: 2011, to: 2025, n: 1534, won: 0.398, win: 1.75, loss: -0.99, avg: 0.1, sum: 154, fall: 30, share: 14, row: 11, months: 0.56, new3: 0.094, now: { y: 2026, n: 49, avg: -0.12 }, years: [8.9, 21.6, -25.1, 8.4, 5.3, 12.1, 4.8, 30.3, 8, 6.9, 15.2, 29.7, 4.1, 9.6, 14], xmas: { n: 34, avg: -0.05 }, january: { n: 137, avg: 0.14 },
    /* one account with the day plan and the night plan, without and with this one: percent a year, deepest fall, green days a year (2011 to 2025), and this year. swarm/_learn/together.mjs */
    mix: { year: [10.7, 16.2], fall: [20.4, 17.7], green: [136, 130], now: [-3.2, -6.1] } };
  const NAME = { first: 'First gap' }, my = { on: true, ...A.read(SET, {}) };
  const fine = (g) => g && typeof g.id === 'string' && U.RULE[g.key] && [g.d, g.t, g.entry, g.stop, g.risk, g.tp, g.out, g.r].every(Number.isFinite) && g.risk > 0 && (g.s === 1 || g.s === -1);
  const saved = A.read(KEY, null) || {}, log = new Map((Array.isArray(saved.list) ? saved.list : []).filter(fine).map((g) => [g.id, g])); let upto = Number.isFinite(saved.upto) ? saved.upto : 0, seen = 0, ready = false, busy = null, asked = 0, came = {} /* the first gap of today, whatever its side */;
  const save = () => A.write(KEY, { v: 1, upto, list: list().slice(-KEEP) }), list = () => [...log.values()].sort((a, b) => a.t - b.t);

  /* New York days without a full stock market. In the Christmas week the lessons rest, and so does the plan */
  let offs = null, offAt = 0; const off = () => { if (!offs || Date.now() - offAt > 10 * MIN) { offAt = Date.now(); offs = new Set(); for (const e of N.forMarket(ID)) if (e.allDay) offs.add(E.ny(e.ts + DAY / 2).day); else if (e.code === 'EARLY') offs.add(E.ny(e.ts).day); } return offs; };
  const rests = (d) => (E.season(E.nyAt(d, 600)) || {}).id === 'xmas', works = (d) => { const w = (((d + 4) % 7) + 7) % 7; return w > 0 && w < 6 && !off().has(d) && !rests(d); }, nextDay = (d) => { do d++; while (!works(d)); return d; };

  const join = (a, ms) => { const o = []; for (const b of a) { const t = Math.floor(b.time / ms) * ms, l = o[o.length - 1]; if (l && l.time === t) { l.high = Math.max(l.high, b.high); l.low = Math.min(l.low, b.low); l.close = b.close; } else o.push({ time: t, open: b.open, high: b.high, low: b.low, close: b.close }); } return o; };
  const feedOf = (c5) => { const q = F.quotes.get(ID), d1 = q && q.days; return d1 && d1.length > 30 ? E.makeFeed({ m15: join(c5, 15 * MIN), d1, kind: 'index' }) : null; };
  let memo = { at: 0, k: '', v: null }; const daysNow = () => { const q = F.quotes.get(ID), d = q && q.days; if (!d || d.length < 30) return null; const k = `${d.length}|${d[d.length - 1].time}`; if (memo.k !== k || Date.now() - memo.at > MIN) memo = { at: Date.now(), k, v: E.makeFeed({ d1: d, m15: [], kind: 'index' }).daily.days }; return memo.v; };

  /* every setup of these candles. The watcher sees them one by one, like on the day itself */
  function find(C, feed, now) {
    const W = U.watch({ id: ID, tfMs: T5 }), out = []; for (let i = 0; i < C.length; i++) { const end = C[i].time + T5; if (end > now) break; const got = W(C, i, end, feed); if (!got.length) continue; const d = E.ny(C[i].time).day; if (works(d)) for (const g of got) out.push({ id: `${ID}|${d}|${g.key}`, m: ID, d, t: end, ...g, st: 'RUN', r: 0 }); } return out;
  }
  const tradeOf = (g) => E.Desk.make({ side: g.s > 0 ? 'BULL' : 'BEAR', entry: g.entry, sl: g.stop, tp: g.tp, tp2: g.tp, qty: 1 / g.risk, cost: F.market(ID).cost, openedAt: g.t, own: { share: g.share, hold: true, out: g.out } });
  /* a trade from its first to its last candle, always worked out anew. r: the result in units of the risk, after fees */
  function follow(g, bars, ms, now) {
    const t = tradeOf(g); g.half = 0; for (const b of bars) {
      if (b.time < g.t) continue; if (b.time + ms > now) break; const had = t.partialTaken, r = E.Desk.step(t, { open: b.open, high: b.high, low: b.low, close: b.close, time: b.time, end: b.time + ms }); if (!had && t.partialTaken) g.half = b.time + ms;
      if (r.closed) return Object.assign(g, { st: 'DONE', r: t.pnl, px: t.exitPrice, end: Math.min(r.list.includes('clock') ? g.out : b.time + ms, now), how: r.list.includes('clock') ? 'clock' : 'stop' });
    }
    const q = F.quotes.get(ID), last = bars[bars.length - 1], px = q && q.price > 0 && Math.abs(q.price / g.entry - 1) < 0.2 ? q.price : last ? last.close : g.entry; return Object.assign(g, { st: t.partialTaken ? 'HALF' : 'RUN', r: E.Desk.worth(t, px), px, hit: 0 });
  }

  /* new setups of these candles. Gives them, or null while the day candles are missing */
  function seek(C, now) {
    const feed = feedOf(C), d = E.ny(now).day; if (!feed) return null; const out = []; for (const g of find(C, feed, now)) if (!log.has(g.id)) { g.live = now - g.t <= LATE; log.set(g.id, g); out.push(g); }
    came = { d, gap: works(d) ? U.first(C, d, now) : null, upto: C[C.length - 1].time + T5 }; return out;
  }
  /* every open trade up to now, on minutes where there are some. Gives those that took a step */
  function walk(C, one, now) { const out = []; for (const g of list()) { if (g.st === 'DONE') continue; const was = g.st, fine = one.length && one[0].time <= g.t; if (!fine && C[0].time > g.t) { if (now - g.t > (BACK + 5) * DAY) log.delete(g.id); continue; } follow(g, fine ? one : C, fine ? MIN : T5, now); if (g.st !== was) out.push(g); } return out; }
  /* both at once, for the phone helper: it has candles, but no page */
  function look(C, now) { const l = seek(C, now); if (l) { walk(C, [], now); ready = true; upto = Math.max(upto, C[C.length - 1].time + T5); save(); } return l; }

  let telling = ''; /* the trade that is announced in this moment */
  async function load() {
    if (busy) return busy; return (busy = (async () => {
      const fresh = []; try {
        const now = F.now(); let C = F.closed(await F.candles(ID, '5m', { maxAge: 900, rank: 1 }), T5, now); if (!C.length) return;
        const need = E.nyAt(E.ny(Math.max(upto, now - BACK * DAY)).day, 0); let miss = false; for (let k = 0; k < 9 && C[0].time > need; k++) { const r = await F.older(ID, '5m', C[0].time).catch(() => null); if (!r) { miss = true; break; } if (!r.bars.length) break; C = r.bars.concat(C); if (r.end) break; }
        const got = seek(C, now); if (!got) return; fresh.push(...got.filter((g) => g.live)); const open = list().filter((g) => g.st !== 'DONE'), one = open.some((g) => now - g.t < 8 * 36e5) ? F.closed(await F.candles(ID, '1m', { maxAge: 900, rank: 1 }).catch(() => []), MIN, now) : [], step = walk(C, one, now); for (const g of step) if (g.st === 'DONE' || g.st === 'HALF') A.emit('ict-step', g);
        const end = C[C.length - 1].time + T5, news = got.length || step.length || end > upto; seen = end; if (!miss) upto = Math.max(upto, end); ready = true; if (news) save();
      } catch (_) { /* the next round tries again */ } finally { asked = ready ? Date.now() : 0; busy = null; }
      for (const g of fresh) { telling = g.id; act(g); telling = ''; A.emit('ict-new', g); } A.emit('ict');
    })());
  }
  /* the demo account takes the trade when the bot may trade. A price that is on its way is asked for again, but never longer than five minutes */
  async function act(g) {
    while (my.on && g.st !== 'DONE' && !g.hit && A.lead && A.bot.level === 'trade' && F.now() - g.t <= LATE && !A.account.list.some((t) => t.signalId === g.id)) {
      const q = F.quotes.get(ID), px = q && !q.aid && !N.pausedFor() && q.price, r = px ? A.account.place({ market: F.market(ID), tf: '5m', side: g.s > 0 ? 'BULL' : 'BEAR', type: 'MARKET', entry: px, sl: g.stop, tp: g.tp, tp2: g.tp, price: px, priceAt: q.at, mode: 'ICT', model: NAME[g.key], note: 'ICT plan', session: 'New York morning', signalId: g.id, scale: SCALE, own: { share: g.share, hold: true, out: g.out }, why: story(g) }) : { wait: true };
      if (r.trade || !r.wait) { if (r.error) { g.no = r.error; save(); A.emit('ict'); } return; } await A.wait(4000);
    }
    if (my.on && A.lead && A.bot.level === 'trade' && g.st !== 'DONE' && !A.account.list.some((t) => t.signalId === g.id)) { g.no = N.pausedFor() ? 'You pressed pause.' : 'There was no fresh price.'; save(); A.emit('ict'); }
  }

  /* the reasons of a trade for the window "Why?" (trade_story.js): 1 for it, -1 against it. e entry, s stop, t target. Saved with the demo trade, worked out anew for the others */
  const SIGN = [['d5', 'The last day closed', 'higher than five days before', 'lower than five days before'], ['d20', 'The last close is', 'above the average of 20 days', 'below the average of 20 days'], ['flow', 'The day chart broke its last swing', 'upwards', 'downwards'], ['week', 'Last week closed', 'above its opening price', 'below its opening price']];
  const signs = (g, s) => SIGN.map(([k, a, up, dn]) => [g[k] === s ? 1 : g[k] ? -1 : 0, `${a} ${g[k] > 0 ? up : g[k] < 0 ? dn : 'without a clear side'}`]);
  function story(g) {
    const m = F.market(g.m), p = (v) => A.price(v, m), x = g.facts || {}, up = g.s > 0, z = g.gap || {}, f = [];
    if (z.t) f.push([1, 'e', `The first gap after the New York open, ${p(z.bottom)} to ${p(z.top)}`]); if (x.signs) for (const [k, t] of signs(x.signs, g.s)) f.push([k, 'e', t]);
    f.push([1, 's', `It stands ${up ? 'under' : 'over'} the first two candles of the gap. Back there the idea is wrong`]);
    f.push([1, 't', 'Half goes out at three times the risk'], [1, 't', 'The rest goes out at 16:00 in New York, nothing stays open overnight']);
    return { v: 1, k: 'ict', s: g.key, f, ev: [], z: z.t ? [z.top, z.bottom, z.t] : null, w: 0.4, no: [] };
  }

  /* what the plan does now. phase: off (no full trading day), before, watch (09:30 to 11:00, or until the first gap has come), after. side: the side that three of the four signs name.
     none: today is over without a trade. s: the side of the first gap (0: there was none), side: the side that was wanted (0: the signs did not agree) */
  function state(t = F.now()) {
    const p = E.ny(t), d = p.day, open = works(d), mine = list().filter((x) => x.d === d), gap = came.d === d ? came.gap : null, over = p.mins >= U.TO, phase = !open ? 'off' : p.mins < U.FROM ? 'before' : !over && !gap && !mine.length ? 'watch' : 'after', w = phase === 'before' || phase === 'watch' ? d : nextDay(d), days = daysNow(), g = days ? U.signs(days, phase === 'after' && t < w * DAY ? d : phase === 'off' && (Math.floor(t / DAY) + 3) % 7 < 5 ? Math.min(Math.floor(t / DAY), w) : w) : null, none = phase === 'after' && !mine.length && days && came.d === d && (gap || came.upto >= E.nyAt(d, U.TO)) ? { s: gap ? gap.s : 0, hole: !!(gap && gap.hole), t: gap ? gap.t : E.nyAt(d, U.TO), side: U.side(U.signs(days, d)) } : null;
    return { on: my.on, d, phase, none, rest: rests(d), day: w, from: E.nyAt(w, U.FROM), to: E.nyAt(w, U.TO), out: E.nyAt(w, U.OUT), signs: g, side: U.side(g), up: g ? U.agree(g, 1) : 0, known: w === d || t >= w * DAY, blind: phase === 'watch' && p.mins > U.FROM + 16 && t - seen > 11 * MIN, list: mine, open: list().filter((x) => x.st !== 'DONE') };
  }
  const record = (n = 60) => { const l = list().filter((g) => g.st === 'DONE').slice(-n); return { list: l, n: l.length, won: l.filter((g) => g.r > 0).length, sum: l.reduce((a, g) => a + g.r, 0) }; };

  /* right after every 5 minutes of the window the finished candle is asked for until it is there, a running trade is looked at every minute */
  async function hot(end) { for (let k = 0; k < 16; k++) { const C = F.closed(await F.candles(ID, '5m', { maxAge: 900, rank: 1 }).catch(() => []), T5, F.now()), l = C[C.length - 1]; if (l && l.time + T5 >= end && (!l.lent || k > 9)) break; await A.wait(1200); } return load(); }
  const watched = () => !document.hidden && ['floor', 'playbook', 'desk'].includes(document.body.dataset.room); { const p = E.ny(F.now()); setTimeout(() => my.on && load(), works(p.day) && p.mins >= U.FROM && p.mins <= U.OUT ? 1200 : 6500); /* in its hours it does not let you wait */ }
  A.on('quote', (id) => { const q = id === ID && my.on && F.quotes.get(ID), g = q && !q.aid && list().slice(-1)[0]; if (g && g.st !== 'DONE' && !g.hit && q.price > 0 && g.s * (q.price - g.stop) <= 0) { g.hit = 1; A.emit('ict'); } });
  A.on('minute', () => { if (!my.on) return list().some((g) => g.st !== 'DONE') ? load() : undefined; /* switched off while a trade runs: it is followed to its end */ const t = F.now(), p = E.ny(t), mark = Math.floor(t / T5) * T5; if (works(p.day) && p.mins >= U.FROM + 15 && p.mins < U.TO + 5 && (p.mins % 5 === 0 || seen < mark)) return hot(mark); if (!ready || list().some((g) => g.st !== 'DONE') || Date.now() - asked > (watched() ? 10 : 60) * MIN) load(); });

  addEventListener('storage', (e) => { if (e.key === SET) { my.on = (A.read(SET, null) || {}).on !== false; if (my.on) load(); A.emit('ict'); } });

  /* what the demo account did with it: one trade has one story and one result. Closed by your own hand it says nothing about the plan */
  const took = (g) => A.account.list.find((t) => t.signalId === g.id), ref = (g) => (took(g) ? `demo:${took(g).id}` : `ict:${A.esc(g.id)}`), rOf = (g) => { const t = took(g); return t && g.st === 'DONE' && !A.account.active(t) && !/^CLOSED/.test(t.status) ? A.account.rOf(t) : g.r; };
  return { ID, NAME, EXAM, LATE, SCALE, ref, rOf, signs, story, state, load, look, record, find, follow, works, off, rests, get ready() { return ready; }, get telling() { return telling; }, get list() { return list(); }, get on() { return my.on; }, set on(v) { my.on = !!v; A.write(SET, my); if (my.on) load(); A.emit('ict'); } };
})();
