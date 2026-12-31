/**
 * Institutional Trading Terminal // AI Pilot, the daily work
 *
 * Every new day (00:00 UTC, 19:00 in New York in winter) it
 *   1. reads the finished day candles of your markets: 35, or the ones you ticked (pilot_pick.js),
 *   2. learns from every trade that ended, also from those it did not take,
 *   3. looks for new ideas, grades them and takes the best one with practice money,
 *   4. at the level "Trade the demo account" also places it there, with half of your risk, and closes it when its rule says so.
 * Days when the page was closed are worked through one by one and in the right order, so nothing is ever decided with later knowledge.
 * The thinking itself is in pilot_core.js, the same file that went through the 24 year exam. This file can only reach the demo account.
 */
window.Pilot = (function () {
  'use strict';
  const A = window.App, C = window.PilotCore, F = window.Feeds, E = window.ICTEngine, N = window.NewsRadar, DATA = window.PILOT_DATA, DAY = 864e5, MIN = 6e4, KEY = 'ict_v6_pilot', ROWS = 'itt_pilot_days', FAR = 0.25;
  const rateAt = () => DATA.rate, dayOf = (t) => Math.floor(t / DAY) * DAY, dirOf = (s) => (s > 0 ? 'BULL' : 'BEAR'), num = (v) => Math.round(v).toLocaleString('en-US'), pc = (v) => `${Math.round(v * 100)}%`;

  /* ============================================================ the 13 ways in words */
  const WAY = {
    dip: ['Dip in a rise', 'It fell hard for two days, inside a long rise.', 'the first day that closes above its 5 day average, after 10 days at the latest'],
    deep: ['Deep fall', 'It fell very hard, below its 200 day average.', 'the first day that closes above its 5 day average, after 10 days at the latest'],
    sweeplow: ['Swept low', 'It went under the low of ten days and closed back above it.', 'a close above the high of five days, or after six days'],
    weakclose: ['Weak close', 'It closed at the bottom of its day, inside a long rise.', 'a strong close or a close above the 5 day average, after seven days at the latest'],
    monthturn: ['Turn of the month', 'The last three trading days of the month begin.', 'the third trading day of the new month'],
    strong: ['Strong push', 'Strong days in a row, and it closed near its high.', 'the fourth day'],
    rest: ['Rest on the average', 'It came back to its 20 day average and closed above it.', 'a new high of 20 days, or after nine days'],
    breakout: ['Breakout', 'It closed at its highest price in 50 days.', 'a close under the low of ten days, or after 21 days'],
    longrun: ['Long run', 'It closed above its 50, 100 and 200 day averages.', 'a close below the 100 day average, often months later'],
    rip: ['Jump in a fall', 'It jumped for two days, inside a long fall.', 'the first day that closes below its 5 day average, after 10 days at the latest'],
    sweephigh: ['Swept high', 'It went over the high of ten days and closed back below it.', 'a close under the low of five days, or after six days'],
    breakdown: ['Breakdown', 'It closed at its lowest price in 50 days.', 'a close above the high of ten days, or after 21 days'],
    weakrest: ['Weak bounce', 'It came up to its 20 day average and closed below it.', 'a new low of 20 days, or after nine days']
  }, GROUP = { us: 'US indices', index: 'Other indices', metal: 'Metals and energy', fx: 'Currencies', crypto: 'Coins' };
  const nameOf = (id) => (F.market(id) || { name: id }).name, grade = (v) => (v >= 0.18 ? 'A+' : v >= 0.1 ? 'A' : v >= 0.05 ? 'B' : v > 0 ? 'C' : 'D');

  /* ============================================================ the markets you chose. Without a choice it works with all of them. off: a market that is only read, for the mood of all markets or because a trade still runs there */
  const ALL = C.MARKETS.map((m) => m.id), mine = () => { const l = A.bot.markets, o = l ? ALL.filter((id) => l.includes(id)) : []; return o.length ? o : ALL; }, as = (m) => (mine().includes(m.id) ? m : { ...m, off: true });
  const runs = () => [...((S || A.read(KEY, null) || {}).live || []).filter((q) => q.x == null).map((q) => q.id), ...A.account.list.filter((d) => d.rule && C.WAYS[d.rule.way] && A.account.active(d)).map((d) => A.account.idOf(d))], only = (l) => C.MARKETS.filter((m) => l.includes(m.id));
  const ours = () => only([...mine(), ...runs()]), need = () => [...only([...mine(), ...runs(), 'SPY']), { id: 'DXY', c: 'fx' }], have = () => { const l = need(); return l.filter((m) => rows.has(m.id)).length >= Math.max(1, l.length - Math.ceil(l.length / 6)); };
  /* a few silent markets are no reason to wait, but with a small choice every one counts */
  const silent = (tries) => { const n = ours().length; return tries < 4 ? (n > 12 ? Math.ceil(n / 6) : 0) : n > 12 ? Math.round(n * 0.69) : n - 1; };

  /* ============================================================ day candles. Sundays belong to Monday. They are kept in this browser, so only the newest days are asked again */
  const rows = new Map(), upto = new Map(), when = new Map(), fr = Math.fround; let kept = 0; /* upto: the day on which a market was read the last time. when: the same to the minute, only since the page was opened */
  const merge = (l, coin) => { if (coin) return l; const o = []; let sun = null; for (const b of l) { if (!C.weekday(b[0])) { sun = sun ? [sun[0], sun[1], Math.max(sun[2], b[2]), Math.min(sun[3], b[3]), b[4]] : b; continue; } o.push(sun && b[0] - sun[0] <= 2 * DAY ? [b[0], sun[1], Math.max(sun[2], b[2]), Math.min(sun[3], b[3]), b[4]] : b); sun = null; } return o; };
  function openRows() { const k = A.read(ROWS, null); if (!k || k.v !== 2) return; /* 2: since the lost days are filled in */ try { for (const [id, [d0, d, v]] of Object.entries(k.o)) { const n = C.unpack(d, Uint16Array), x = C.unpack(v, Float32Array); rows.set(id, [...n].map((q, i) => [(d0 + q) * DAY, x[i * 4], x[i * 4 + 1], x[i * 4 + 2], x[i * 4 + 3]])); upto.set(id, k.u && k.u[id] ? k.u[id] * DAY : dayOf(k.at)); } kept = k.at; } catch (_) { rows.clear(); } }
  function keepRows() { const o = {}; for (const [id, r] of rows) { const back = S && S.got && S.got[id] ? r.length - r.findIndex((x) => x[0] >= S.got[id]) : 0, l = r.slice(-Math.max(440, back + 270)), d0 = l[0][0] / DAY; o[id] = [d0, C.pack(l.map((x) => x[0] / DAY - d0), Uint16Array), C.pack(l.flatMap((x) => x.slice(1)), Float32Array)]; } kept = F.now(); A.write(ROWS, { v: 2, at: kept, u: Object.fromEntries([...upto].map(([id, d]) => [id, d / DAY])), o }); }
  /* a candle that was read on its own day was not finished yet. Did the market not answer since then, the picture of all markets does without it */
  const good = (id, today) => { const r = rows.get(id), u = upto.get(id); return r && u < today ? r.filter((x) => x[0] < u) : r; };
  async function read(id, coin, rank = 3) {
    const at = dayOf(F.now()), old = rows.get(id), gap = old ? (at - old[old.length - 1][0]) / DAY : 999, limit = old && old.length > 300 && gap >= 0 && gap < 60 ? Math.ceil(gap) + 12 : 500, l = await F.candles(id, '1d', limit < 500 ? { limit, rank, whole: true } : { rank, whole: true });
    const was = new Map((old || []).map((x) => [x[0], x[4]])), u = upto.get(id) || 0, fits = (r) => old && old.length > 300 && r.length > 2 && old[old.length - 1][0] >= r[2][0] && !r.slice(2).some((x) => x[0] < u && was.has(x[0]) && Math.abs(was.get(x[0]) / x[4] - 1) > 0.003); /* a finished day has another price now: the source has repaired or moved its past */
    let raw = lines(l, coin), tie = fits(raw); if (!tie && limit < 500) { raw = lines(await F.candles(id, '1d', { rank, whole: true }), coin); tie = fits(raw); } const fresh = tie ? raw.slice(2) : raw; if (!fresh.length) throw new Error('no candles'); rows.set(id, tie ? [...old.filter((r) => r[0] < fresh[0][0]), ...fresh] : fresh); upto.set(id, at); if (F.synced) when.set(id, F.now()); else when.delete(id);
  }

  /* ============================================================ what it remembers */
  let S = null, W = null, view = null, busy = null, failed = 0, retry = 0, missing = [], begun = false, why = '';
  const THIN = ['id', 'c', 'g', 'way', 'side', 'd', 't', 'en', 'sl', 'risk', 'atr', 'x', 'end', 'px', 'stop', 'r', 'open', 'leave', 'next', 'usd', 'p', 'score', 'm', 'demo', 'hold', 'now', 'gone'], thin = (q) => { const o = {}; for (const k of THIN) if (q[k] != null && q[k] !== false) o[k] = q[k]; o.rec = { n: q.rec.n, m: +q.rec.m.toFixed(4), sure: +q.rec.sure.toFixed(2), won: +q.rec.won.toFixed(3) }; return o; };
  const far = (runs) => Object.fromEntries(Object.entries(runs || {}).filter(([k, q]) => { const r = rows.get(k.split('|')[0]), i = r ? r.findIndex((x) => x[0] >= q.d) : -1; return i < 270; })); /* a long trade that began before its candles cannot be found in them again, so it goes along */
  const first = (runs) => ({ ...C.start(A.copy(DATA.R), { w: C.unpack(DATA.brain.w), P: C.full(C.unpack(DATA.brain.P)), n: DATA.brain.n }, DATA.last), log: [], runs: far(runs) });
  function load() { const s = A.read(KEY, null); try { if (s && s.v === 1 && s.from === DATA.last) S = { day: s.day, cash: s.cash, R: s.R, B: { w: C.unpack(s.w), P: C.full(C.unpack(s.P)), n: s.n }, live: s.live, done: s.done, curve: s.curve, log: s.log, got: s.got || {}, deaf: s.deaf || {}, cut: s.cut || null, runs: s.runs || {}, seen: s.seen || {}, since: s.since || 0 }; /* one number that is none would spoil every guess from then on */ if (S && !(S.B.w.length === C.unpack(DATA.brain.w).length && [S.day, S.cash, S.B.n, ...S.B.w, ...S.B.P, ...Object.values(S.R).flat()].every(Number.isFinite) && [S.live, S.done, S.curve, S.log].every(Array.isArray))) S = null; } catch (_) { S = null; }
    /* a saved account that cannot be read is put aside, not thrown away. The page says so */
    if (!S) { try { const raw = localStorage.getItem(KEY); if (raw) { localStorage.setItem(`${KEY}_old`, raw); begun = true; } } catch (_) { /* no room or blocked */ } S = first(s && s.runs); } S.live = S.live.filter((q) => !idle(q)); }
  const idle = (q) => !q.t && !mine().includes(q.id); /* planned only, and its market was taken out */
  /* old results leave the list, but not the sum */
  function trim() { const c = S.cut || { n: 0, won: 0, sum: 0, top: 1, fall: 0 }, a = S.done.length - 400, b = S.curve.length - 900; if (a <= 0 && b <= 0) return; if (a > 0) for (const q of S.done.splice(0, a)) { c.n++; if (q.r > 0) c.won++; c.sum += q.r; } if (b > 0) for (const [, v] of S.curve.splice(0, b)) { c.top = Math.max(c.top, v); c.fall = Math.max(c.fall, 1 - v / c.top); } S.cut = c; }
  let unsaved = false; const save = () => { trim(); const put = () => A.write(KEY, { v: 1, from: DATA.last, day: S.day, cash: S.cash, n: S.B.n, w: C.pack(S.B.w), P: C.pack(C.half(S.B.P)), R: Object.fromEntries(Object.entries(S.R).map(([k, a]) => [k, a.map((v) => +v.toFixed(4))])), live: S.live.map(thin), done: S.done.map(thin), curve: S.curve.map(([t, v]) => [t, +v.toFixed(5)]), log: (S.log = S.log.slice(-90).map((x, i, l) => (x.no && i < l.length - 14 ? { ...x, no: undefined } : x))), got: S.got || {}, deaf: S.deaf || {}, cut: S.cut || null, runs: S.runs || {}, seen: S.seen || {}, since: S.since || 0 }); unsaved = !put(); if (unsaved) { /* no room: the candles can be read again, what it learned cannot */ try { localStorage.removeItem(ROWS); } catch (_) { /* blocked */ } unsaved = !put(); } return !unsaved; };

  /* ============================================================ the study */
  function sense() { const today = dayOf(F.now()), ctx = C.around(new Map(need().map((m) => m.id).filter((id) => rows.has(id)).map((id) => [id, good(id, today)])), today), M = new Map(), all = []; const own = new Set(mine()); return { one(m) { all.push(...C.one(own.has(m.id) ? m : { ...m, off: true }, rows.get(m.id), today, rateAt, ctx, M, upto.get(m.id), S && S.runs)); }, end() { C.align(M, today); W = { M, all, today, ctx }; } }; }
  /* a later survey wins: when you change the markets while one is running, the older one stops */
  let round = 0; async function survey() { const my = ++round, k = sense(); for (const m of need()) if (m.id !== 'DXY') { k.one(m); await A.wait(0); if (my !== round) return false; } k.end(); return true; }
  const late = (t = dayOf(F.now())) => ours().filter((m) => { const r = rows.get(m.id); return !r || !(upto.get(m.id) >= t) || t - r[r.length - 1][0] > 5 * DAY; }).map((m) => m.id);
  /* a clock that was ahead has made days that did not happen yet. They are taken back as soon as the right time is known */
  function clock() {
    const t = dayOf(F.now()); if (!F.synced || !S) return; for (const [id, u] of upto) if (u > t) { const r = rows.get(id); upto.set(id, Math.min(t, r ? r[r.length - 1][0] : t)); } if (S.day <= t) return;
    S.day = t; for (const q of S.live) if (q.m > t) q.m = t; for (const id in S.got) S.got[id] = Math.min(S.got[id], t); S.curve = S.curve.filter((p) => p[0] <= t); S.log = S.log.filter((x) => x.t <= t); save();
  }
  /* a market that has been silent for twelve days is gone. Its practice trade ends at the last price that is known, a planned one is dropped */
  function bury(read) {
    const t = dayOf(F.now()), d = S.deaf || (S.deaf = {}), l = ours(); for (const m of C.MARKETS) if ((read.has(m.id) && (rows.get(m.id) || []).length >= 262 /* fewer days are not enough to follow a trade */) || !l.includes(m)) delete d[m.id]; else { d[m.id] = d[m.id] || [t, 0]; d[m.id][1]++; }
    S.live = S.live.filter((q) => { if (q.x != null) return true; const r = rows.get(q.id), z = r && r[r.length - 1], k = d[q.id]; if (!(k ? k[1] >= 5 && t - k[0] >= 12 * DAY : z && t - z[0] > 12 * DAY)) return true; if (!q.en) return false; Object.assign(q, { x: 0, end: z ? Math.max(z[0], q.t) : q.t, px: z ? z[4] : q.en, r: q.r || 0, stop: false, gone: true, open: false }); return true; });
  }
  const begun1 = (read) => Math.max(0, ...['BTCUSDT', 'ETHUSDT'].filter((id) => read.has(id)).map((id) => rows.get(id)[rows.get(id).length - 1][0]));
  function learn(short) { const res = C.catchUp(S, W, rateAt, A.bot.level !== 'watch'); if (!short && A.bot.level === 'trade') for (const x of res) for (const y of x.took) if (y.q.t && y.q.t < S.day && !y.q.demo) y.q.demo = 'This page was closed that day'; if (!res.length) S.live.forEach((q) => C.follow(q, W, rateAt)); for (const x of res) S.log.push({ t: x.t, k: x.markets, e: x.ended, i: x.ideas, took: x.took.map((q) => [q.id, q.way]), won: x.won, lost: x.lost, ...(short ? {} : { no: x.list.filter((q) => !x.took.includes(q)).slice(0, 120).map((q) => [q.id, q.way, q.no || 'watch', +q.score.toFixed(4), q.rec.n, +q.rec.m.toFixed(4)]) }) }); return res; }
  /* what it saw on an earlier day and left alone, and what has become of it since. A day from before this list was kept is worked out again from the candles, with the records of today */
  function left(t) {
    const n = S && S.log.find((x) => x.t === t); if (!n || !W) return []; const of = (id, way) => W.all.find((q) => q.id === id && q.way === way && q.t === t); if (n.no) return n.no.map(([id, way, no, score, k, m]) => ({ id, way, no, score, side: C.WAYS[way].side, rec: { n: k, m }, q: of(id, way) }));
    const open = [...S.live, ...S.done].filter((q) => q.t && q.t < t && !(q.x != null && q.end < t)); return C.choose(W.all.filter((q) => q.t === t).map((q) => ({ id: q.id, c: q.c, g: q.g, way: q.way, p: C.brain.think(S.B, q.v), q })), open, S.R).filter((x) => !n.took.some(([id, way]) => id === x.id && way === x.way)).map((x) => ({ ...x, no: x.no || 'other', side: C.WAYS[x.way].side }));
  }
  /* a day that is far from the close before and gone again at the next open is a misprint of the source and is left out. The newest one waits for the next day: a real crash is still there then */
  const real = (l, coin) => { const k = coin ? 6 : 2, o = []; l.forEach((b, i) => { const p = o[o.length - 1] /* the last one that stayed */, n = l[i + 1], off = (v) => v > p[4] * k || v < p[4] / k; if (!p || !b.slice(1).some(off) || (n && off(n[1]))) o.push(b); }); return o; };
  const lines = (l, coin) => real(merge(l.map((b) => [dayOf(b.time), fr(b.open), fr(b.high), fr(b.low), fr(b.close)]), coin), coin);
  /* the whole study in one go, without a page: the phone helper in your Google account brings the candles of all markets with it, and the saved practice.
     inside: only a look at the running trades, with the candles of their markets */
  function quick(bars, inside = false, tries = 4) {
    load(); const read = new Set(), today = dayOf(F.now()); for (const [id, l] of bars) { const r = lines(l, (C.of(id) || {}).c === 'crypto'); if (!r.length) continue; rows.set(id, r); upto.set(id, today); read.add(id); }
    if (inside) { if (!read.size) throw new Error('no market answered'); } else { missing = late(); const day = begun1(read); if (day && day < today) throw new Error('the new day has not begun there'); if (missing.length > silent(tries)) throw new Error('too many markets did not answer'); bury(read); }
    const k = sense(); for (const m of need()) if (m.id !== 'DXY' && (!inside || read.has(m.id))) k.one(m); k.end(); let res = []; if (inside) S.live.forEach((q) => { if (read.has(q.id)) C.follow(q, W, rateAt); }); else res = learn(true); save(); return { res, missing: inside ? [] : missing };
  }
  async function study() {
    if (busy || !A.lead) return false; clock(); const l = need(); busy = { i: 0, of: l.length, name: '', read: new Set(), first: l.some((m) => !rows.has(m.id)) }; A.emit('mind', 'busy');
    try {
      let k = 0, got = 0, lost = 0; const hands = () => Promise.all(Array.from({ length: 3 }, async () => { while (k < l.length && (got || k < 9)) { const m = l[k++]; for (let a = 0; a < 3; a++) try { await read(m.id, m.c === 'crypto'); got++; busy.read.add(m.id); if (busy.first && got % 6 === 0) keepRows(); break; } catch (_) { lost++; if (a < 2 && (got || lost < 6)) await A.wait(1500 * (a + 1)); else if (!got) break; } busy.i++; if (m.id !== 'DXY') busy.name = nameOf(m.id); A.emit('mind', 'busy'); } })); await hands(); for (let x; got && (x = need().filter((m) => !l.some((y) => y.id === m.id))).length;) { l.push(...x); busy.of = l.length; await hands(); } /* also what was ticked in the meantime */
      if (!got) throw new Error('no market answered'); missing = late();
      /* coins trade every day, so their newest candle knows the date. Is it older than the clock of the PC says, the clock is wrong */
      const day = begun1(busy.read); if (day && day < dayOf(F.now())) throw new Error(F.synced ? 'the new day has not begun there' : 'clock'); if (!day && !F.synced && failed < 4 && ![...busy.read].some((id) => rows.get(id)[rows.get(id).length - 1][0] >= dayOf(F.now()))) throw new Error('no sure date'); /* no coin among your markets, so the clock has to be checked first */
      /* a few silent markets are no reason to wait. Are there many, it tries four more times and then works with those that answer */
      if (missing.length > silent(failed)) throw new Error('too many markets did not answer'); busy.learns = true; A.emit('mind', 'busy'); bury(busy.read); await survey();
      const res = learn(); failed = 0; retry = 0; why = ''; save(); keepRows(); look(); busy = null; A.emit('mind', res.length ? 'done' : 'ready', res); demo(); return true;
    } catch (e) { failed++; why = e.message; retry = F.now() + Math.min(30, 3 * 2 ** failed) * MIN; busy = null; console.warn('[pilot]', e.message); A.emit('mind', 'failed'); return false; }
  }
  /* another choice of markets: what it has not read today is read now, the finished days stay as they are. It trades a new market from the next study on, because the first price of today is gone */
  let again = false; A.on('mind', (w) => { if (again && !busy && w !== 'busy' && w !== 'price') { again = false; turn(); } });
  async function turn() {
    if (!S) return; if (!A.lead) return mirror(); if (busy) { again = true; return; } if (S.live.some(idle)) { S.live = S.live.filter((q) => !idle(q)); save(); } if (!W || due()) return minute(); const t = dayOf(F.now()), l = need().filter((m) => !rows.has(m.id) || !(upto.get(m.id) >= t)), old = need().filter((m) => !l.includes(m)); busy = { i: 0, of: l.length, name: '', read: new Set(old.map((m) => m.id)), first: false }; A.emit('mind', 'busy');
    try { let k = 0; await Promise.all(Array.from({ length: 3 }, async () => { while (k < l.length) { const m = l[k++]; for (let a = 0; a < 2; a++) try { await read(m.id, m.c === 'crypto'); busy.read.add(m.id); break; } catch (_) { if (!a) await A.wait(1200); } busy.i++; if (m.id !== 'DXY') busy.name = nameOf(m.id); A.emit('mind', 'busy'); } })); if (await survey()) { missing = late(S.day); S.live.forEach((q) => C.follow(q, W, rateAt)); save(); keepRows(); look(); } } catch (e) { console.warn('[pilot]', e.message); }
    busy = null; A.emit('mind', 'ready'); demo();
  }
  /* what is new inside the day: planned trades get their opening price, a stop may be hit */
  async function pulse() {
    if (busy || !W || !A.lead || !S.live.length) return; const ids = [...new Set(S.live.map((q) => q.id))]; try { await Promise.all(ids.map((id) => read(id, C.of(id).c === 'crypto', 2).catch(() => { /* the next round asks again */ })));
      for (const id of ids) { W.all = W.all.filter((q) => q.id !== id); W.all.push(...C.one(as(C.of(id)), rows.get(id), W.today, rateAt, W.ctx, W.M, upto.get(id), S.runs)); } C.align(W.M, W.today); missing = late(S.day); S.live.forEach((q) => C.follow(q, W, rateAt)); save(); keepRows(); /* the candles and what came out of them belong together */ look(); A.emit('mind', 'ready'); demo(); } catch (e) { console.warn('[pilot]', e.message); }
  }

  /* ============================================================ what the page shows */
  const last = (id) => { const q = F.quotes.get(id), g = seen.get(id), r = rows.get(id); if (q && q.at && q.price) return { price: q.price, at: q.at, live: F.now() - q.at < 60e3 }; if (g) return g; return r ? { price: r[r.length - 1][4], at: 0, live: false } : null; }, seen = new Map();
  function look() {
    const t = S.day, now = W.all.filter((q) => C.isNew(W, q, t)), before = S.live.filter((q) => q.m !== t), list = C.choose(now.map((q) => ({ id: q.id, c: q.c, g: q.g, way: q.way, p: C.brain.think(S.B, q.v), q })), before, S.R);
    const wait = []; for (const m of W.M.values()) { if (m.off || m.upto < W.today || S.live.some((q) => q.id === m.id && q.x == null)) continue; let best = null; for (const way of C.KEYS) { const rec = C.book.see(S.R, `${m.g}|${way}`); if (!C.passed(rec)) continue; const x = C.trigger(m.b, way, m.c, m.last); if (!x) continue; const p = last(m.id), far = x.price && p ? (x.price - p.price) / m.b.atr[m.last] : x.far, z = { id: m.id, g: m.g, side: C.WAYS[way].side, rec, ...x, far, gap: x.price && p ? x.price / p.price - 1 : null, score: rec.m }; if (!best || Math.abs(z.far) < Math.abs(best.far)) best = z; } if (best) wait.push(best); }
    view = { day: t, list, best: list.find((x) => !x.no && !C.WAYS[x.way].long) || null, run: list.find((x) => !x.no && C.WAYS[x.way].long) || null, wait: wait.sort((a, b) => Math.abs(a.far) - Math.abs(b.far)) };
  }
  /* why, and why not: only facts, each with its number */
  function reasons(x, at = 0) {
    const q = x.q || x, m = W && W.M.get(q.id), o = []; if (!m) return o; const i = m.b.t.indexOf(q.d), b = m.b, rec = x.rec, f = (k) => { const j = window.MindDay.NAMES.indexOf(k); return m.X[i * window.MindDay.NAMES.length + j]; }, s = q.side, mk = F.market(q.id); if (i < 0) return o;
    const a200 = b.avg(i, 200), up = b.c[i] > a200, r = Math.round(b.rsi[i]), say = { dip: `Two day RSI at ${r}, below 12`, deep: `Two day RSI at ${r}, below 6`, sweeplow: `Low at ${A.price(b.l[i], mk)}, close back at ${A.price(b.c[i], mk)}`, weakclose: `Closed in the lowest ${pc(Math.max(0.01, b.place[i]))} of its day`, monthturn: 'Money often flows in when a month turns', strong: `Two day RSI at ${r}, closed near the high`, rest: `Touched ${A.price(b.avg(i, 20), mk)}, its 20 day average`, breakout: `Highest of 50 days: ${A.price(b.c[i], mk)}`, longrun: `Above ${A.price(b.avg(i, 50), mk)}, ${A.price(b.avg(i, 100), mk)} and ${A.price(a200, mk)}`, rip: `Two day RSI at ${r}, above 88`, sweephigh: `High at ${A.price(b.h[i], mk)}, close back at ${A.price(b.c[i], mk)}`, breakdown: `Lowest of 50 days: ${A.price(b.c[i], mk)}`, weakrest: `Touched ${A.price(b.avg(i, 20), mk)}, its 20 day average` }[q.way];
    o.push(['on', say]); o.push([rec.m > 0 && x.no !== 'record' ? 'on' : 'no', `${num(rec.n)} trades of this kind: ${pc(rec.won)} won, ${A.rText(rec.m)} each`]); if (q.way !== 'longrun') o.push([(up ? 1 : -1) * s > 0 ? 'on' : 'no', `${A.pct(Math.abs(b.c[i] / a200 - 1), 1).replace(/^[+−-]/, '')} ${up ? 'above' : 'below'} its 200 day average`]);
    if (q.c === 'index') { const v = f('spx200'), w = f('above'); if (q.id !== 'SPY' && v) o.push([v * s > 0 ? 'on' : 'no', `The S&P 500 is ${v > 0 ? 'above' : 'below'} its 200 day average`]); if (Math.abs(w) > 0.2) o.push([w * s > 0 ? 'on' : 'no', `${pc(w + 0.5)} of the share indices are in a long rise`]); }
    const wild = Math.exp(f('speed1y') * 2) ** 0.5; if (wild > 1.25) o.push(['no', `It moves ${wild.toFixed(1)} times as much as usual`]); else if (wild < 0.8) o.push(['on', 'Calmer than usual']);
    const p = x.p || 0; o.push([p > 0.02 ? 'on' : p < -0.02 ? 'no' : '', `The brain expects ${Math.abs(p) <= 0.02 ? 'neither a gain nor a loss' : p > 0 ? 'a gain' : 'a loss'}: ${A.rText(p)}`]);
    const t0 = at || F.now(), ev = N.between(t0, t0 + 2 * DAY, q.id).filter((e) => e.impact === 'HIGH')[0]; if (ev) o.push(['no', ev.allDay ? `${ev.title} ahead: thin trading` : at ? `${ev.title} was ahead, ${A.date(ev.ts)} at ${A.time(ev.ts)}` : `${ev.title} ${N.countdown(ev.ts)}`]); return o;
  }
  /* no trade although an idea was good enough: what held it back */
  const wanted = (l) => { const h = (l || []).filter((x) => /^(busy|class|full)$/.test(x.no)), n = h.length; return !n ? '' : `${n === 1 ? 'One idea was' : `${n} ideas were`} good enough, but ${h.every((x) => x.no === 'busy') ? `it was already in ${n === 1 ? 'a trade on that market' : 'trades on those markets'}` : 'enough trades were open already'}.`; };
  const NOT = { record: (x) => `This kind has no licence: ${A.rText(x.rec.m)} each in ${num(x.rec.n)} trades${x.rec.m >= 0.005 ? ', which can still be luck' : ''}`, busy: () => 'Already in a trade on this market', full: () => 'Enough trades are open', cls: () => 'Three trades in this group are open', class: () => 'Enough trades in this group are open', second: () => 'Another idea was better', watch: () => 'It only watched on that day', other: () => 'It was not chosen on that day' };

  /* ============================================================ the demo account. Half of your risk for each trade, because several can be open at once */
  const riskNow = () => A.account.rules.risk / 2;
  async function priceOf(id) { const q = F.quotes.get(id); if (q && q.price && !q.aid && F.now() - q.at < 15e3) return q; const r = await F.tick(id); return { price: r.price, at: r.time, open: r.open }; }
  /* is the price still where the idea was? */
  const away = (q, p) => (q.en ? (q.side * (p - q.en)) / q.risk : 0);
  async function put(q, hand) {
    const m = F.market(q.id), t = F.now(); if (!m) return { error: 'This market is not in the list' }; if (t >= S.day + DAY) return { error: 'It is still reading the prices of today', wait: true }; if (N.pausedFor(t)) return { error: 'You pressed pause', wait: true, kind: 'pause' }; if (!E.marketOpen(t, m.kind)) return { error: `${m.name} is closed now`, wait: true, kind: 'closed' }; if (!q.t) return { error: 'It waits for the first price of the day', wait: true, kind: 'closed' };
    let p; try { p = await priceOf(q.id); } catch (_) { return { error: 'No live price right now', wait: true }; } if (p.open === false || !(F.now() - p.at < 30e3)) return { error: 'No fresh price right now', wait: true };
    const o = away(q, p.price); if (Math.abs(o) > FAR) return { error: `The price is ${A.rText(o)} away from the plan right now`, wait: true, kind: 'far' }; /* it may come back before the day is over */
    if (m.cur && m.cur !== 'USD') await F.dollars(m); if (A.account.list.some((d) => d.rule && d.rule.way === q.way && A.account.idOf(d) === q.id && (A.account.active(d) || (!hand && d.rule.d === q.d)))) return { error: 'It is on your demo account already', same: true };
    const r = A.account.place({ market: m, tf: '1d', side: dirOf(q.side), type: 'MARKET', entry: p.price, sl: q.side > 0 ? p.price - q.risk : p.price + q.risk, tp: null, plain: true, night: C.night(q.c, q.side, DATA.rate), rule: { way: q.way, d: q.d, t: S.day }, price: p.price, priceAt: Math.min(p.at, F.now()), mode: hand ? 'MANUAL' : 'PILOT', grade: grade(q.score ?? 0), model: `AI: ${WAY[q.way][0]}`, note: WAY[q.way][1], session: 'Day', risk: A.account.rules.risk, scale: 0.5, followed: true, why: window.TradeStory.ruled(q, t) });
    return r;
  }
  /* what kept a trade away from the demo account, the most telling reason of its day. It is told when the day is over */
  const RANK = ['closed', 'price', 'pause', 'far'], LAST = { closed: 'This page was closed when the market opened', price: 'No live price came for it that day', pause: 'You had pressed pause', far: 'The price stayed too far away from the plan that day' };
  let placing = false; const held = new Map(), apart = new Set(), keyOf = (q) => `${q.id}|${q.way}|${q.d}`; /* what a trade is waiting for before it can go on the demo account */
  async function demo() {
    if (placing || !A.lead || !W || !S) return; placing = true; try {
      for (const d of A.account.list.filter((x) => x.rule && C.WAYS[x.rule.way] && A.account.active(x))) {
        const id = A.account.idOf(d), m = W.M.get(id); if (!m || !E.marketOpen(F.now(), F.market(id).kind)) continue; const e = m.b.t.findIndex((t) => t >= dayOf(d.openedAt)); if (e < 0) continue;
        const T = C.run(m.b, { way: d.rule.way, side: d.side === 'BULL' ? 1 : -1, e, t: m.b.t[e], en: d.entry, risk: d.initRisk, sl: d.side === 'BULL' ? -Infinity : Infinity }, m.c, rateAt, m.part); if (T.x == null && !T.leave) continue; const p = await priceOf(id).catch(() => null); if (!p) continue; const was = d.note; d.note = [d.note, 'Its rule said: go out'].filter(Boolean).join(' '); if (A.account.close(d.id, p.price, p.at).error) d.note = was; else A.emit('mind', 'demo');
      }
      if (A.bot.level === 'trade') for (const q of S.live) {
        const begins = q.t || S.day; /* a market that rests has no first price yet: the trade waits for it, over a holiday too */
        if (begins < S.day) { if (q.hold && !q.demo && q.x == null) { q.demo = LAST[q.hold] || LAST.price; delete q.hold; save(); A.emit('mind', 'demo', q); } continue; }
        if (q.demo || q.x != null || F.now() >= S.day + DAY) continue; if (!mine().includes(q.id)) { q.demo = 'You took this market out'; delete q.hold; save(); continue; } if (A.account.list.some((d) => d.rule && d.rule.way === q.way && A.account.idOf(d) === q.id && (A.account.active(d) || d.rule.d === q.d))) { q.demo = 'in'; save(); continue; } /* also when that trade is over already */ const r = await put(q), k = keyOf(q); if (r.wait) { const kind = r.kind || 'price', tell = /far|pause/.test(kind) && !apart.has(k + kind); if (RANK.indexOf(kind) > RANK.indexOf(q.hold)) { q.hold = kind; save(); } if (tell) { apart.add(k + kind); A.emit('mind', 'demo', { id: q.id, demo: `${r.error}. It looks again until the day is over` }); } if (held.get(k) !== r.error) { held.set(k, r.error); A.emit('mind', 'demo'); } continue; } held.delete(k); delete q.hold; q.demo = r.same ? 'in' : r.error || 'in'; save(); A.emit('mind', 'demo', q); }
    } finally { placing = false; }
  }
  async function take(id, way) { const x = view && view.list.find((y) => y.id === id && y.way === way); if (!x) return { error: 'This idea is gone' }; if (A.account.list.some((d) => d.rule && d.rule.way === way && A.account.active(d) && A.account.idOf(d) === id)) return { error: 'It is on your demo account already' }; const r = await put({ ...x.q, rec: x.rec, p: x.p, score: x.score }, true); if (!r.error) { const q = S.live.find((z) => C.sameTrade(z, x.q)); if (q) { q.demo = 'in'; save(); } A.emit('mind', 'demo'); } return r; }

  /* ============================================================ the clock */
  const due = () => S && F.now() >= S.day + DAY + 2.5 * MIN;
  const asks = () => !!document.querySelector('#welcome[open]'); let turns = 0; function minute() { if (!S || busy || (!W && asks())) return; clock(); if ((due() || !W) && F.now() >= retry) study(); else if (W) { demo(); if (++turns % 15 === 0) pulse(); } }
  /* prices of the markets on the page that the live line does not send */
  async function glance() { if (!view) return; const ids = [...new Set([...view.list.slice(0, 12).map((x) => x.id), ...S.live.map((q) => q.id), ...view.wait.slice(0, 10).map((x) => x.id)])].filter((id) => { const q = F.quotes.get(id); return !(q && q.at && F.now() - q.at < 20e3); }); if (!ids.length) return; try { const r = await F.glance(ids); for (const id in r) seen.set(id, { price: r[id].price, at: F.now(), live: r[id].open !== false, rest: r[id].rest || 0 }); A.emit('mind', 'price'); } catch (_) { /* the next round */ } }
  /* every market it needs live: open trades and the ideas of today */
  const ids = () => (S ? [...new Set([...S.live.filter((q) => q.x == null).map((q) => q.id), ...(view && view.best ? [view.best.id] : [])])] : []);
  const told = () => { const s = A.read(KEY, null); return !!s && s.v === 1 && s.from === DATA.last; };
  let mirrors = 0; async function mirror() { if (A.lead || busy) return; const my = ++mirrors; openRows(); load(); if (!have() || !told()) return; if (!(await survey()) || my !== mirrors || A.lead) return; missing = late(S.day); S.live.forEach((q) => C.follow(q, W, rateAt)); look(); A.emit('mind', 'ready'); }
  function start() {
    openRows(); load(); A.emit('mind', 'notes'); const go = async () => { if (!A.lead) return mirror(); if (asks()) return void setTimeout(go, 1500); clock(); if (have() && !due()) { setTimeout(pulse, 20e3); if (!(await survey())) return; missing = late(S.day); S.live.forEach((q) => C.follow(q, W, rateAt)); look(); A.emit('mind', 'ready'); demo(); } else study(); };
    setTimeout(go, 7000); A.on('lead', () => setTimeout(() => { if (!busy) { openRows(); load(); } go(); }, 1500)); /* what the tab before saved last */ A.on('minute', minute); A.on('bot', () => demo()); A.on('bot-markets', turn);
    let soon = 0; addEventListener('storage', (e) => { if ((e.key === KEY || e.key === ROWS) && !A.lead) { clearTimeout(soon); soon = setTimeout(mirror, 900); } }); addEventListener('storage', (e) => { if (e.key === 'ict_v6_bot') setTimeout(() => { turn(); A.emit('bot-look'); }, 500); }); addEventListener('online', () => { if (failed) { retry = 0; setTimeout(minute, 2500); } });
  }

  /* ============================================================ results of the practice, worked out from finished and open trades */
  function score() { const c = S.cut || { n: 0, won: 0, sum: 0, top: 1, fall: 0 }, r = [...S.done, ...S.live.filter((q) => q.x != null)].map((q) => q.r), open = S.live.filter((q) => q.t && q.x == null), last = S.curve.length ? S.curve[S.curve.length - 1][1] : 1, n = c.n + r.length, won = c.won + r.filter((v) => v > 0).length, sum = r.reduce((a, b) => a + b, c.sum); let { top, fall } = c; for (const [, v] of S.curve) { top = Math.max(top, v); fall = Math.max(fall, 1 - v / top); } const eq = S.cash + S.live.reduce((a, q) => a + (q.x != null ? q.usd * q.r : q.t ? q.usd * rNow(q) : 0), 0); return { n, won, sum, avg: n ? sum / n : 0, fall, eq, last, open: open.length, since: DATA.last + DAY }; }
  const rNow = (q) => { if (q.x != null) return q.r; if (!q.en) return 0; const p = last(q.id); return p ? (q.side * (p.price - q.en)) / q.risk - (q.en / q.risk) * (C.trip(q.id, q.c) + Math.max(0, Math.round((dayOf(F.now()) - q.t) / DAY)) * C.night(q.c, q.side, DATA.rate)) : q.r || 0; };
  const records = () => Object.keys(GROUP).flatMap((g) => C.KEYS.map((way) => { const v = C.book.see(S.R, `${g}|${way}`), z = C.book.see(DATA.R, `${g}|${way}`); return { g, way, ...v, pass: C.passed(v), was: z, fresh: v.n - z.n }; })).filter((v) => v.n);
  /* the page on the phone takes over what the helper has from the computer: the practice, the level and the ticked markets */
  function adopt(s, bot) { if (busy) return; try { const Z = JSON.parse(s); if (Z.v !== 1 || Z.from !== DATA.last) return; localStorage.setItem('ict_v6_bot', bot); localStorage.setItem(KEY, s); } catch (_) { return; } load(); W = null; A.emit('bot', A.bot.level); minute(); }
  function reset() { S = first(S && S.runs); save(); view = null; W = null; study(); }

  return { mine, need, start, study, quick, wanted, take, put, left, holds: (q) => held.get(keyOf(q)) || '', look, glance, reasons, score, records, rNow, away, ids, last, reset, adopt, riskNow, grade, nameOf, WAY, GROUP, NOT, FAR, get S() { return S; }, get W() { return W; }, get view() { return view; }, get busy() { return busy; }, get failed() { return failed; }, get missing() { return missing; }, get begun() { return begun; }, get unsaved() { return unsaved; }, get why() { return why; }, get due() { return due(); }, next: () => S.day + DAY + 2.5 * MIN, rows, readOn: (id) => when.get(id) ?? upto.get(id) };
})();
