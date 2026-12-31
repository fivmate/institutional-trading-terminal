/* THE WATCH
 * It reads every favourite market on 1m, 5m and 15m with the same rules as the open chart, whichever chart is open, also while the page lies behind other windows.
 * A new study signal goes the same way as one of the open chart: a card with a sound, a message to the computer and the phone, and a demo order when following is switched on.
 * Only finished candles of the first source count here. Only the tab in charge watches, the other ones list what it found.
 * It costs little: after the first reading only the end of a list is asked for, about two small lists a minute for each market.
 */
window.StudyWatch = (function () {
  'use strict';
  const A = window.App, F = window.Feeds, E = window.ICTEngine, M = window.Markets, MIN = 6e4, KEY = 'ict_v8_watch', SIG = 'ict_v10_signals', TFS = ['1m', '5m', '15m'], MOST = 10, AFTER = 2500;
  const load = () => { const p = A.read(KEY, null) || {}, l = TFS.filter((x) => (Array.isArray(p.tfs) ? p.tfs : TFS).includes(x)); return { on: p.on !== false, tfs: l.length ? l : TFS.slice() }; };
  let prefs = load(), busy = false, rule = 1, first = 0, dead = 0; const seats = new Map(), born = Date.now();
  addEventListener('storage', (e) => { if (e.key === KEY) { prefs = load(); A.emit('watch', 'set'); } else if (e.key === SIG && !A.lead) A.emit('watch', 'found'); });

  /* ============================================================ who is watched */
  const ids = () => M.favs.filter((id) => F.market(id)).slice(0, MOST), on = () => prefs.on && A.lead, here = (w) => w.id === A.live.id && w.tf === A.live.tf; /* the open chart reads itself */
  function seat(id, tf) { const k = `${id}|${tf}`; let w = seats.get(k); if (!w) seats.set(k, (w = { id, tf, m: F.market(id), ms: F.TF[tf], eng: null, view: null, bars: [], list: [], saved: null, second: false, aid: false, price: 0, at: 0, state: 'live', ctxAt: 0, done: 0, next: 0, late: 0, fail: 0, rule: 0, pilot: '' })); return w; }
  const mine = (tfs = prefs.tfs) => tfs.flatMap((tf) => ids().map((id) => seat(id, tf)));

  /* ============================================================ one reading */
  async function build(w, p, shut) {
    const e = E.create({ id: w.id, tfMs: w.ms, kind: w.m.kind, cost: w.m.cost, settings: A.rules, feed: p.feed, htf: p.htf, daily: p.daily, corr: p.corr, first: p.first, events: A.events(w.id) });
    for (let i = 0; i < shut.length; i++) { e.push(shut[i]); if (i % 100 === 99 && !document.hidden) await A.wait(0); } /* in pieces, so that the page stays quick */
    w.eng = e; w.rule = rule;
  }
  async function one(w) {
    try {
      if (!w.m.tested && !w.fee) { await Promise.race([F.fee(w.m), A.wait(2500)]); w.fee = true; }
      const p = await F.pack(w.id, w.tf, { rank: 2, age: w.late ? 1000 : 0 }), shut = F.closed(p.bars, w.ms, p.asOf), end = shut.length ? shut[shut.length - 1].time : 0, news = shut.filter((b) => b.time > w.done), again = !w.eng || w.rule !== rule || shut[0].time > w.done || w.eng.bars.length > 1600;
      w.fail = 0; const t = p.asOf, now = Math.floor(t / w.ms) * w.ms; if (p.second || shut.length < 30) { w.next = t + MIN; return; }
      /* the candle that has just ended is not there yet: it is asked for again after a moment. Some minutes have no candle at all, so only a few times */
      if (end < now - w.ms && w.late < 4) { w.late++; w.next = t + 2500 * w.late; } else { w.late = 0; w.next = now + w.ms + AFTER; }
      if (here(w) || (!again && !news.length)) return;
      if (again) await build(w, p, shut); else { w.eng.refresh({ feed: p.feed, htf: p.htf, daily: p.daily, corr: p.corr, first: p.first, events: A.events(w.id) }); for (const b of news) w.eng.push(b); }
      if (here(w)) { w.eng = null; return; } /* it was opened in the meantime */
      w.done = end; w.ctxAt = t; w.bars = p.bars; w.saved = null; const kept = (A.read(SIG, {})[`${w.id}|${w.tf}`] || {}).list || [], had = new Set(kept.map((g) => g.id)); A.history(again, w);
      w.view = w.eng.view(); if (w.view) w.view.signal = w.list.filter((g) => g.st === 'ARMED' || g.st === 'FILLED').pop() || null; board(w);
      for (const g of w.list) if (g.st === 'ARMED' && !had.has(g.id) && F.now() - g.time <= 3 * w.ms) A.emit('signal', { type: 'armed', signal: g, at: w });
    } catch (_) { w.fail++; w.next = F.now() + Math.min(MIN, 5000 * 2 ** Math.min(4, w.fail)); }
  }
  /* the strip of the favourites shows the same: how far the 15 minute chart is from a setup, or a signal on any of the charts */
  const alive = (id) => { const l = TFS.map((tf) => seats.get(`${id}|${tf}`)).filter((w) => w && prefs.tfs.includes(w.tf) && w.view && w.view.signal).map((w) => w.view.signal).sort((a, b) => a.time - b.time); return l.length ? l.pop().side : null; };
  function board(w) {
    if (w.tf === '15m') { const v = w.view; if (v) A.scans.set(w.id, { at: w.ctxAt, side: v.ev.side, met: A.met(v.ev), ready: v.ev.ready, on: alive(w.id), dir: v.bias.dir }); } else { const s = A.scans.get(w.id); if (!s || s.shut) return; s.on = alive(w.id); } A.emit('scan', w.id);
  }

  /* ============================================================ the rounds */
  async function round(l) { busy = true; try { await Promise.all(l.map(one)); } finally { busy = false; } first = first || Date.now(); dead = l.every((w) => w.fail) ? dead + 1 : 0; follow(); A.emit('watch', 'read'); }
  function tick(t) { if (!on() || busy || Date.now() - born < 5000) return; const l = mine().filter((w) => t >= w.next && !here(w) && A.trades(w.id)); if (l.length) round(l); }
  /* demo orders: the bigger chart first, because its stop is wider and the fees eat less of it */
  function follow() { if (on()) for (const w of mine(prefs.tfs.slice().reverse())) { if (here(w) || !w.view || !w.view.signal || w.view.signal.st !== 'ARMED') continue; const q = F.quotes.get(w.id); if (!q || !(q.price > 0)) continue; w.price = q.price; w.at = q.at; w.aid = !!q.aid; try { A.followOf(w); } catch (e) { console.error('[the watch]', w.id, w.tf, e); } } } /* one market that fails must not stop the others */
  A.on('second', tick); A.on('minute', follow); A.on('lead', () => A.emit('watch', 'set')); setTimeout(() => A.emit('watch', 'set'), 4600); /* by then it is known which tab is in charge */ A.on('settings', (k) => { if (k in A.set) return; rule++; for (const w of seats.values()) w.next = 0; }); /* another rule: everything is read again */ A.on('favs', () => A.emit('watch', 'set'));

  /* ============================================================ what was found, on every chart the terminal has read. The newest first. A market that is no favourite is listed while its chart is open */
  let raw = null, all = []; function found(days = 7) {
    let s = ''; try { s = localStorage.getItem(SIG) || ''; } catch (_) { /* storage is blocked */ }
    if (s !== raw) { raw = s; all = []; let o = {}; try { o = JSON.parse(s || '{}'); } catch (_) { /* then nothing */ } for (const k in o) { const i = k.lastIndexOf('|'), id = k.slice(0, i), tf = k.slice(i + 1), m = F.market(id); if (m && F.TF[tf] && Array.isArray(o[k].list)) for (const g of o[k].list) all.push({ id, tf, m, g }); } all.sort((a, b) => b.g.time - a.g.time || F.TF[a.tf] - F.TF[b.tf]); }
    const from = F.now() - days * 864e5; const lv = A.live, l = all.filter((x) => x.g.time > from && (M.isFav(x.id) || x.id === lv.id)); if (!lv.second || !lv.m || !lv.list) return l;
    /* candles of the second source make no history, so their signals are only on the chart itself */
    const had = new Set(l.filter((x) => x.id === lv.id && x.tf === lv.tf).map((x) => x.g.id)); return l.concat(lv.list.filter((g) => g.time > from && !had.has(g.id)).map((g) => ({ id: lv.id, tf: lv.tf, m: lv.m, g }))).sort((a, b) => b.g.time - a.g.time || F.TF[a.tf] - F.TF[b.tf]);
  }

  /* ============================================================ in words */
  const list = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`), charts = () => list(prefs.tfs);
  function words() {
    const n = ids().length, open = ids().filter((id) => A.trades(id)).length; if (!prefs.on) return { s: 'off', t: 'The watch is off' }; if (!n) return { s: 'off', t: 'Mark a market with the star, and it is watched' };
    if (!A.lead) return { s: Date.now() - born > 4000 ? 'other' : 'wait', t: Date.now() - born > 4000 ? 'Another open tab of the terminal is watching' : 'Starting the watch' }; if (!open) return { s: 'rest', t: 'Your markets are closed now' };
    if (dead > 2) return { s: 'down', t: 'The price source does not answer. It tries again' }; if (!first) return { s: 'wait', t: 'Reading your favourites' }; return { s: 'on', t: `Watching ${open} ${open === 1 ? 'market' : 'markets'} on ${charts()}` };
  }
  return {
    found, words, charts, names: () => list(ids().map((id) => F.market(id).name)), ids, seats, TFS, MOST, covers: (id) => on() && prefs.tfs.includes('15m') && ids().includes(id),
    get on() { return prefs.on; }, get tfs() { return prefs.tfs.slice(); },
    set(k, v) { if (k === 'on') prefs.on = !!v; else if (TFS.includes(k)) { const l = TFS.filter((x) => (x === k ? v : prefs.tfs.includes(x))); if (!l.length) return false; prefs.tfs = l; } A.write(KEY, prefs); for (const w of seats.values()) w.next = 0; A.emit('watch', 'set'); return true; }
  };
})();
