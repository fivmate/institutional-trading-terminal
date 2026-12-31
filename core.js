/**
 * Institutional Trading Terminal // Core
 *
 * Settings, the demo accounts, the live market loop and the watch over open demo trades.
 * The rooms never fetch prices themselves, they listen:
 *   App.on('open' | 'bars' | 'past' | 'price' | 'view' | 'signal' | 'state' | 'account' | 'quote' | 'favs' | 'scan' | 'second' | 'minute' | 'look' | 'settings' | 'room')
 *
 * Safety rules that live here:
 *   - switching market or timeframe clears everything old at once, so a price can never land on the wrong market
 *   - the engine only sees finished candles, and finished signals are never rewritten
 *   - no order without a live price of the last 30 seconds
 *   - trades from a closed page are checked candle by candle first, and only then with live prices
 */
window.App = (function () {
  'use strict';
  const E = window.ICTEngine, F = window.Feeds, M = window.Markets, N = window.NewsRadar, MIN = 6e4, DAY = 864e5;
  const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (_) { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (_) { return false; } };
  const canSave = write('ict_v5_try', 1); if (canSave) localStorage.removeItem('ict_v5_try');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), naps = new Set(), wait = (ms) => new Promise((r) => { const n = { at: Date.now() + ms, go() { if (naps.delete(n)) r(); } }; naps.add(n); setTimeout(n.go, ms); }), copy = (o) => JSON.parse(JSON.stringify(o));
  const esc = window.Charts.esc, ico = (n) => `<svg class="ico" aria-hidden="true"><use href="#i-${n}" /></svg>`;
  /* the mark of every checklist: a thin ring that a small check closes. A dash says no, a plus is a bonus, an empty ring is still open */
  const MARK = { on: 'M5.9 10.3l2.8 2.8 5.4-6.2', no: 'M6.5 10h7', plus: 'M10 6.5v7M6.5 10h7' }, ring = (k) => `<svg class="ring" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9.5" pathLength="1"/>${MARK[k] ? `<path d="${MARK[k]}" pathLength="1"/>` : ''}</svg>`;

  /* new text for a part of the page. Only what changed is touched: while prices run a button stays the same button, so no click gets lost, the keyboard stays where it is and nothing flickers.
     Two elements are the same one when their name, id and data values agree. A row of another trade is therefore never taken for this one */
  const mark = (n) => { if (n.nodeType !== 1) return `${n.nodeType}`; let k = `${n.nodeName}#${n.id}`; for (const a of n.attributes) if (a.name.startsWith('data-')) k += ` ${a.name}=${a.value}`; return k; };
  function alike(x, y) {
    if (x.nodeType !== 1) { if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue; return; } if (x.nodeName === 'CANVAS') return;
    for (const a of [...x.attributes]) if (!y.hasAttribute(a.name) && !(a.name === 'open' && x.nodeName === 'DETAILS')) x.removeAttribute(a.name);
    for (const a of y.attributes) if (x.getAttribute(a.name) !== a.value) x.setAttribute(a.name, a.value);
    if (x._h != null) x._h = null; melt(x, y); if (/^(INPUT|SELECT|TEXTAREA)$/.test(x.nodeName) && x !== document.activeElement) { if (x.value !== y.value) x.value = y.value; if (x.checked !== y.checked) x.checked = y.checked; }
  }
  function melt(a, b) {
    let x = a.firstChild; for (let y = b.firstChild, next; y; y = next) {
      next = y.nextSibling; const k = mark(y); let z = x; while (z && mark(z) !== k) z = z.nextSibling; if (!z) { a.insertBefore(y, x); continue; }
      while (x !== z) { const n = x.nextSibling; x.remove(); x = n; } x = z.nextSibling; alike(z, y);
    } while (x) { const n = x.nextSibling; x.remove(); x = n; }
  }
  function swap(el, html) { if (!el || el._h === html) return false; el._h = html; if (!el.firstChild) { el.innerHTML = html; return true; } const t = document.createElement('template'); t.innerHTML = html; melt(el, t.content); return true; }

  const bus = {}, on = (k, f) => { (bus[k] = bus[k] || []).push(f); };
  const emit = (k, ...a) => { for (const f of bus[k] || []) { try { f(...a); } catch (e) { console.error(`[${k}]`, e); } } };

  /* ============================================================ settings (old saved choices are kept) */
  const SET0 = { timezone: 'America/New_York', timeFormat: '24h', dateFormat: 'MMM DD', showSeconds: false, showGrid: true, showName: false, showCrosshair: true, showPriceLine: true, showClosedTrades: true, showTradePnl: true, allZones: false };
  const set = { ...SET0, ...read('ict_v47_settings', {}) }, rules = (() => { const r = { ...E.DEFAULTS, ...read('ict_v5_engine', {}) }; if (r.v8) { r.stopSteps = true; delete r.v8; } return r; })() /* version 6 had switched the closer stop off by itself */, look = { theme: '', candles: 'theme', shape: 'full', custom: null, ...read('ict_v5_look', {}) };
  if (N.prefs().shieldEnabled === false) rules.newsGuard = false;
  /* TFS: the five the Autopilot may follow. ALL: every timeframe there is. lay.tfs: the ones you keep in the bar */
  const ALL = Object.keys(F.TF), TFS = ['1m', '5m', '15m', '1h', '4h'], BAR = ['1m', '3m', '5m', '15m', '30m', '1h', '4h', '1d'], WORD = { '1d': 'Day', '1w': 'Week', '1M': 'Month' }, tfName = (tf) => WORD[tf] || tf, lay = { symbol: null, tf: '5m', rightWidth: 312, rightCollapsed: false, bottomHeight: 210, bottomCollapsed: false, rightTab: 'setup', bottomTab: 'signals', ...read('ict_v3_layout', {}) };
  if (!F.market(lay.symbol) || M.fresh) lay.symbol = E.marketOpen(Date.now(), 'metal') ? 'XAU/USD' : 'BTCUSDT';
  if (!ALL.includes(lay.tf)) lay.tf = '5m'; lay.tfs = ALL.filter((x) => (Array.isArray(lay.tfs) && lay.tfs.length ? lay.tfs : BAR).includes(x)); if (!lay.tfs.length) lay.tfs = BAR;
  if (lay.lowSet == null) lay.lowSet = ![180, 210].includes(+lay.bottomHeight || 210); lay.rightWidth = [0, 356].includes(+lay.rightWidth || 0) ? 312 : clamp(+lay.rightWidth, 296, 560); lay.bottomHeight = clamp(+lay.bottomHeight || 210, 120, 460);
  if (!['setup', 'order', 'levels', 'matrix'].includes(lay.rightTab)) lay.rightTab = 'setup'; if (!['signals', 'trades'].includes(lay.bottomTab)) lay.bottomTab = 'signals';
  const saveLayout = () => write('ict_v3_layout', lay);
  /* a damaged time zone would stop every clock of the page */
  if (set.timezone !== 'local') try { new Intl.DateTimeFormat('en-US', { timeZone: set.timezone }); } catch (_) { set.timezone = SET0.timezone; }
  function setOption(k, v) { set[k] = v; write('ict_v47_settings', set); emit('settings', k); }
  function setRule(k, v) { rules[k] = v; write('ict_v5_engine', rules); if (k === 'newsGuard') N.setPrefs({ shieldEnabled: v }); emit('settings', k); openMarket(); }

  /* ============================================================ writing numbers and times */
  const fmts = new Map(), nf = (d) => fmts.get(d) || (fmts.set(d, new Intl.NumberFormat('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })), fmts.get(d));
  const price = (v, m) => (Number.isFinite(v) ? nf((m || live.m).digits).format(v) : '–');
  const none = (v, d) => Math.abs(v) < 0.5 / 10 ** d, tone = (v, d = 2) => (none(v * 100, d) ? '' : v < 0 ? 'down' : 'up'); /* zero has no sign and no colour */
  const pct = (v, d = 2) => (Number.isFinite(v) ? `${none(v * 100, d) ? '' : v < 0 ? '−' : '+'}${Math.abs(v * 100).toFixed(d)}%` : '–');
  const usd = (v, sign) => (Math.abs(v) < 0.005 ? '$0.00' : `${v < 0 ? '−' : sign ? '+' : ''}$${nf(2).format(Math.abs(v))}`);
  const rText = (v) => `${none(v, 2) ? '' : v < 0 ? '−' : '+'}${Math.abs(v).toFixed(2)}R`;
  const CITY = { 'Asia/Dhaka': 'Dhaka', 'Europe/London': 'London', UTC: 'UTC', 'America/Chicago': 'Chicago', 'Asia/Dubai': 'Dubai', 'Asia/Tokyo': 'Tokyo', local: 'this device' };
  const city = () => CITY[set.timezone] || ''; /* empty: the page itself shows New York time */
  const inNY = (s) => (city() && /\b\d{1,2}:\d\d\b/.test(s) && !/New York time/.test(s) ? `${s} New York time` : s), nyName = (s) => (city() ? `NY ${s.charAt(0).toLowerCase()}${s.slice(1)}` : s);
  const time = (t, sec) => window.Clock.time(t, set, sec), date = (t) => window.Clock.date(t, set), full = (t) => window.Clock.full(t, set);
  const span = (ms) => { const m = Math.max(0, Math.round(ms / MIN)); return m < 60 ? `${m} min` : m < 1440 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${Math.round(m / 1440)} days`; };

  /* ============================================================ demo accounts */
  /* the smallest step a broker sells, 0.01 lots, counted in what the account counts in: dollars for one whole step of the price */
  const lotOf = (m) => (m && m.code ? F.lotOf(m, +account.rules.lotPoint || 1) : null), lotStep = (m) => { const l = lotOf(m), v = l && F.worthOf(m); return !l ? 0 : v ? l.n * 0.01 * v : null; }; /* null: there are lots, but the exchange rate is not here yet */
  const account = window.DemoAccount.create({ now: F.now, memory: window.AdaptiveMemory, tabs: true, step: lotStep, behind: (id) => { if (!lead || !held(id)) return false; sweep(); return true; } });
  /* the size of an order in words: [lots, what that is in ounces, euros or dollars for one point]. null while the exchange rate is on its way */
  const many = (q) => (q >= 1e4 ? nf(0).format(Math.round(q)) : q >= 100 ? nf(1).format(q) : q >= 1 ? nf(3).format(q) : q.toFixed(5)).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
  function sizeText(qty, m, lots) {
    if (!m || !m.code) return [many(qty), '']; /* a market this version does not know */ const v = F.worthOf(m), l = lotOf(m); if (!v) return lots != null ? [`${nf(2).format(lots)} lots`, ''] : null; const u = qty / v; if (!l) return [`${many(u)} ${m.group === 'share' ? 'shares' : m.short}`, ''];
    return [`${nf(2).format(lots ?? u / l.n)} lots`, l.unit === 'point' ? `${usd(qty)} a point` : `${many(u)} ${many(u) === '1' ? l.unit.replace(/s$/, '') : l.unit}`];
  }
  account.on('change', (why) => emit('account', why)); account.on('event', (e) => emit('trade', e)); account.on('full', () => emit('full')); account.on('page', () => emit('journal')); account.on('fresh', () => { if (lead) { soil(); sweep(); } });

  /* only one open tab may act on the trades; the others follow along */
  let lead = false;
  function elect() {
    if (!navigator.locks) { lead = true; return; }
    navigator.locks.request('itt-lead', () => { lead = true; account.load(); soil(); sweep(); emit('lead'); return new Promise(() => { /* held until the tab closes */ }); }).catch(() => { lead = true; });
  }
  addEventListener('storage', (e) => { if (/^ict_(apex_trades|apex_balance|v5_rules|v5_day)$/.test(e.key || '')) { account.load(); if (lead) { soil(); sweep(); } emit('account'); } if (/^ict_v45_|^ict_v47_(breaking|panic)/.test(e.key || '')) emit('minute', F.now()); });

  /* ---- after a pause the missed candles come first, live prices second */
  /* dirty: markets whose missed candles are not read yet, and how often they did not come (n). heard: the last price of a market. line: the last price of a whole source */
  const dirty = new Map(), heard = new Map(), line = new Map(), from = (id) => (F.market(id) || {}).src; let beat = Date.now(), sweeping = null;
  const soil = (one) => { for (const id of one ? [one] : account.watch().keys()) dirty.set(id, { n: 0, at: 0 }); };
  /* candles that do not come at all must not hold a trade for ever: after five tries in about five minutes the live prices count again, and it can be closed by hand */
  const held = (id) => dirty.has(id) && dirty.get(id).n < 5;
  function sweep() {
    if (!lead) return Promise.resolve(); return sweeping || (sweeping = (async () => {
      await null; let more = false;
      try {
        for (const [id, t0] of account.watch()) try { const rows = await F.since(id, t0); if (account.bars(id, rows, rules, t0)) dirty.delete(id); else soil(id); } catch (_) { /* the next round tries again */ const d = dirty.get(id) || { n: 0, at: 0 }, t = Date.now(); if (t - d.at > 45e3) { d.n++; d.at = t; } dirty.set(id, d); }
        /* what came in meanwhile, for example an account that was brought back, gets its own round */
        const w = account.watch(); for (const [id, d] of dirty) if (!w.has(id)) dirty.delete(id); else if (!d.n) more = true;
      } finally { sweeping = null; } if (more) return sweep();
    })());
  }
  function feedTrades(id, p, aid) {
    const t = Date.now(), src = aid ? 'aid' : from(id), cut = t - (line.get(src) || 0) > 3 * MIN; line.set(src, t); if (t - beat > 90e3) { beat = t; soil(); sweep(); }
    /* a whole source was silent: what its markets have missed is looked up first, however often that went wrong before */
    else if (cut) { for (const k of account.watch().keys()) if (aid ? t - (heard.get(k) || 0) > 45e3 : from(k) === src) soil(k); sweep(); }
    if (aid) return account.peek(id, p); /* a price of the second source is only for looking. The minute round fetches the real candles for the trades */
    /* one market had no price for a while, because it slept: the same */
    const quiet = t - (heard.get(id) || 0); heard.set(id, t); if (quiet > 45e3 && account.watch().has(id)) { if (!dirty.has(id)) soil(id); sweep(); }
    if (lead && !held(id)) account.tick(id, p, rules, F.now()); else account.peek(id, p);
  }

  /* ============================================================ the open market */
  /* thin: too few finished candles for the engine, so only the chart is shown. quiet: day, week and month charts have zones and levels but no signals */
  const live = { key: 0, id: '', tf: '', m: F.market(lay.symbol), ms: 3e5, bars: [], m15: [], eng: null, view: null, list: [], saved: null, price: 0, at: 0, fast: 0, open: true, state: 'load', ctxAt: 0, done: 0, busy: false, again: false, stream: null, pilot: '', thin: false, quiet: false, past: [], seam: 0, end: '', digging: null, failed: 0 };
  const events = (id = live.id) => N.forMarket(id);
  const context = (t = F.now(), m = live.m) => E.timeContext(t, { kind: m.kind, settings: rules, events: N.forMarket(m.id) });
  /* is it really traded now? The clock says when it should be, the source says whether prices come. rest: what the source said about a market that is not on the board */
  const trades = (id, rest = 0) => { const m = F.market(id), t = F.now(); if (!m || !E.marketOpen(t, m.kind)) return false; if (m.kind === 'crypto' || !E.marketOpen(t - 10 * MIN, m.kind)) return true; const q = F.quotes.get(id); return !(rest || (q && q.rest) || (id === live.id && live.state === 'still')); };
  const state = (s) => { if (live.state !== s) { live.state = s; emit('state', s); } };
  const fresh = (l) => { const x = l.slice(); if (x.length) x[x.length - 1] = { ...x[x.length - 1] }; return x; };

  /* the engine reads a whole set of lists from the beginning */
  function raise(p) {
    const shut = F.closed(p.bars, live.ms, p.asOf); if (!p.bars.length || (live.m.tested && live.ms < DAY && shut.length < 25)) throw new Error('too few candles');
    live.eng = E.create({ id: live.id, tfMs: live.ms, kind: live.m.kind, cost: live.m.cost, settings: rules, feed: p.feed, htf: p.htf, daily: p.daily, corr: p.corr, first: p.first, events: events(), quiet: live.quiet });
    for (const b of shut) live.eng.push(b); live.thin = shut.length < 30; live.second = !!p.second; live.done = shut.length ? shut[shut.length - 1].time : 0; live.m15 = fresh(p.m15); live.ctxAt = p.asOf; if (p.asOf - live.at < 30e3 && live.price) grow(live.m15, 9e5, live.price, p.asOf); return shut;
  }
  /* the second source only helps out: when the first one has answered, its candles take their place again */
  async function home(key) {
    if (live.homing === key) return; live.homing = key;
    try {
      let p = null; for (let i = 0; !p; i++) try { p = await F.pack(live.id, live.tf, { sure: true }); if (key !== live.key) return; if (live.busy) { p = null; await wait(1500); } } catch (e) { if (i > 4) throw e; await wait(4000); if (key !== live.key) return; } const was = live.view, all = strip(), had = live.saved && new Set(live.saved.list.map((g) => g.id)); raise(p); const first = p.bars[0].time;
      live.past = all.filter((b) => b.time < first); live.seam = live.past.length ? first : 0; live.bars = join(p.bars, live.bars); history(!had); live.view = look3(); emit('bars'); emit('view', was); if (had) for (const g of live.list) if (g.st === 'ARMED' && !had.has(g.id)) emit('signal', { type: 'armed', signal: g }); pilot();
    } catch (_) { /* the next candle asks again */ } finally { if (live.homing === key) live.homing = 0; }
  }
  async function openMarket(id = lay.symbol, tf = lay.tf) {
    const m = F.market(id), key = ++live.key, q = F.quotes.get(id), known = q && q.at && F.now() - q.at < 20e3; if (live.stream) live.stream.stop();
    Object.assign(live, { m15: id === live.id ? live.m15 : [], id, tf, m, ms: F.TF[tf], bars: [], eng: null, view: null, list: [], saved: null, price: known ? q.price : 0, at: known ? q.at : 0, fast: 0, open: true, state: 'load', ctxAt: 0, done: 0, busy: false, again: false, stream: null, pilot: '', thin: false, quiet: F.TF[tf] >= DAY, past: [], seam: 0, end: '', digging: null, failed: 0 });
    live.early = false; live.late = 0; lay.symbol = id; lay.tf = tf; saveLayout(); emit('open'); emit('state', 'load');
    for (;;) try {
      /* the candles are drawn and live as soon as they are here. What the rules say about them follows when the bigger timeframes are read too */
      if (!live.early) F.soon(id, tf).then((b) => {
        if (key !== live.key || live.early || live.eng || !b.length) return; live.bars = fresh(b); live.early = true; if (!live.price) live.price = b[b.length - 1].close; emit('early'); emit('price', live.price); live.stream = F.stream(id, tf, { onBars, onTick, onState: state });
      }, () => { /* the part below says it */ });
      const [p] = await Promise.all([F.pack(id, tf), m.tested ? null : Promise.race([F.fee(m), wait(2500)])]); if (key !== live.key) return; const shut = raise(p); live.bars = live.early ? join(p.bars, live.bars) : fresh(p.bars); if (!live.price) live.price = live.bars[live.bars.length - 1].close;
      if (shut.length) history(true); live.view = look3(); emit('bars'); emit('view'); emit('price', live.price);
      if (!live.stream) live.stream = F.stream(id, tf, { onBars, onTick, onState: state }); if (live.state === 'load' || !live.early) state('live'); live.late = 0; pilot(); if (p.second) home(key); return;
    } catch (e) { /* a list did not come: only the missing ones are asked again, the chart stays */
      if (key !== live.key) return; console.warn('candles:', e.message); live.late++; if (live.early) emit('state', live.state); else state('down'); await wait(live.early ? 1500 : 4000); if (key !== live.key) return;
    }
  }
  /* the list from the source, with the newest candles as they grew here in the meantime */
  function join(a, b) { const z = a[a.length - 1].time, tail = b.filter((x) => x.time >= z); return tail.length ? a.slice(0, -1).concat(tail) : fresh(a); }
  /* the engine view, with the signal that was really shown */
  const week = (v) => {
    const f = live.eng.config.feed; if (!f) return; const at = Math.max(v.closed, live.ctxAt), w = (v.week = E.weekShape(f, at)); if (!w || w.over) return;
    const z = f.bars.length ? f.bars[f.bars.length - 1].e : 0, l = live.m15.filter((b) => b.time + 9e5 > z); if (l.some((b) => b.high > w.hi || b.low < w.lo)) v.week = E.weekShape(f, Math.max(at, F.now()), l); /* a new high or low of the week counts at once */
  };
  let weekSoon = 0; const weekLive = (p) => { const w = live.view && live.view.week, key = live.key; if (!w || w.over || weekSoon || (p <= w.hi && p >= w.lo)) return; weekSoon = setTimeout(() => { weekSoon = 0; if (key === live.key && live.eng && live.view) { week(live.view); emit('week'); } }, 2500); };
  function look3() { const v = live.eng.view(); if (v) week(v); if (v) v.signal = live.list.filter((g) => g.st === 'ARMED' || g.st === 'FILLED').pop() || null; return v; }

  /* a new candle begins only while the market is open: the last price of a day can arrive a moment late. A month begins with the Sunday evening before its first Monday */
  const grow = (l, ms, p, t) => { const z = l[l.length - 1], s = F.slotOf(t, ms, live.m.kind === 'crypto'); if (!z) return; if (t < F.endOf(z.time, ms) && !(ms > 8 * DAY && s > z.time)) { z.close = p; if (p > z.high) z.high = p; if (p < z.low) z.low = p; } else if (E.marketOpen(t, live.m.kind)) l.push({ time: Math.max(F.endOf(z.time, ms), s), open: p, high: p, low: p, close: p }); };
  function setPrice(p, at, open = true, aid = false) {
    const was = live.price, t = F.now(); live.price = p; live.aid = aid; live.at = at; live.open = open; if (open && t - at < 30e3) { grow(live.m15, 9e5, p, t); weekLive(p); feedTrades(live.id, p, aid); } emit('price', p, was);
  }
  function onTick(q) { const t = F.now(); if (q.open && t - q.time < 30e3) { live.fast = t; for (const p of q.first ? [q.first, q.hi, q.lo, q.price] : [q.price]) grow(live.bars, live.ms, p, t); } setPrice(q.price, q.time, q.open, q.aid); emit('bars'); }
  function onBars(rows) {
    const L = live.bars, t = F.now(), bin = live.m.src === 'binance', quick = bin ? t - live.fast < 3e3 : t - live.at < 15e3; let shut = false; /* quick: the last single price is newer than this candle */
    for (const { done, ...c } of rows) {
      let i = L.length - 1; while (i >= 0 && L[i].time > c.time) i--;
      if (i >= 0 && L[i].time === c.time) { if (!done && i === L.length - 1 && quick) { c.close = live.price; c.high = Math.max(c.high, c.close); c.low = Math.min(c.low, c.close); } L[i] = c; } else L.splice(i + 1, 0, c);
      if (done && c.time > live.done) shut = true;
    }
    const z = L[L.length - 1]; if (bin && !quick && live.state !== 'still' && t < F.endOf(z.time, live.ms)) setPrice(z.close, t); emit('bars'); if (shut) settle(); /* a coin that is not traded any more has only old candles, and their close is no price of this moment */
  }

  /* ---- older candles, only for the left side of the chart. The engine, the signals and every result never see them.
     end: why there is nothing older. first = the first candle this market ever had, year = the second source keeps one year, kept = our free source keeps no more, most = enough is loaded */
  function dig() {
    if (live.digging) return live.digging; const first = live.past[0] || live.bars[0], key = live.key; if (!first || live.end || Date.now() < live.failed) return Promise.resolve();
    live.digging = (async () => {
      try {
        const r = await F.older(live.id, live.tf, first.time); if (key !== live.key) return;
        const from = (live.past[0] || live.bars[0]).time, l = r.bars.filter((b) => b.time < from); /* the list can have grown in the meantime */
        if (l.length) { if (r.src === 'deriv' && !live.seam) live.seam = from; live.past = l.concat(live.past); }
        live.failed = 0; live.end = live.past.length >= 30000 ? 'most' : !r.end ? '' : r.src === 'binance' ? 'first' : r.src ? 'year' : 'kept';
      } catch (_) { if (key === live.key) live.failed = Date.now() + 8000; } finally { if (key === live.key) { live.digging = null; emit('past'); } }
    })(); emit('past'); return live.digging;
  }
  /* what the chart shows. A new list every time: the chart sees by the old one how far it must follow */
  const strip = () => fresh(live.past.length ? live.past.concat(live.bars) : live.bars);

  /* when the candle after the last finished one ends. Between Friday and Monday there is no day candle */
  const dueAt = () => { let s = F.endOf(live.done, live.ms); if (live.ms === DAY && live.m.kind !== 'crypto') while (new Date(s).getUTCDay() % 6 === 0) s += DAY; return F.endOf(s, live.ms); };
  /* a candle finished: fresh calm feeds, then the engine moves one candle forward */
  async function settle() {
    if (!live.eng) return; if (live.busy) { live.again = true; return; } live.busy = true; const key = live.key; let tries = 0;
    try {
      for (;;) {
        live.again = false; const p = await F.pack(live.id, live.tf, { head: 9000, age: tries ? 1000 : 0 }); if (key !== live.key) return;
        const shut = F.closed(p.bars, live.ms, p.asOf), news = shut.filter((b) => b.time > live.done);
        if (news.length && shut[0].time > live.done) { live.busy = false; openMarket(); return; } /* away for too long: start again */
        live.eng.refresh({ feed: p.feed, htf: p.htf, daily: p.daily, corr: p.corr, first: p.first, events: events() }); live.ctxAt = p.asOf; live.m15 = fresh(p.m15); if (p.asOf - live.at < 30e3) grow(live.m15, 9e5, live.price, p.asOf);
        if (p.second) live.second = true; if (!news.length && live.view) { week(live.view); emit('week'); } const out = []; for (const b of news) { const x = live.eng.push(b); live.done = b.time; if (x) out.push(x); const L = live.bars; let i = L.length - 1; while (i >= 0 && L[i].time > b.time) i--; if (i >= 0 && L[i].time === b.time) L[i] = { ...b }; else L.splice(i + 1, 0, { ...b }); /* missed while the PC slept or the network was gone */ }
        if (news.length) { const was = live.view; history(false); live.view = look3(); emit('bars'); emit('view', was); if (!live.second) for (const x of out) emit('signal', x); pilot(); }
        else if (p.asOf >= dueAt() && live.open && tries++ < 5) { await wait(1500); if (key !== live.key) return; continue; }
        if (!live.again) break;
      }
    } catch (_) { /* the minute timer tries again */ } finally { if (key === live.key) { live.busy = false; if (live.second) home(key); } }
  }

  /* ---- signal history: what was shown stays as it was. After a reload the page knows fewer candles before a signal, so it can come out a little different: then the shown one is followed on, not the new one.
     Signals that were only worked out later may be worked out again, but only with at least as many candles before them (back) */
  const SIG = 'ict_v10_signals';
  function history(loading, o = live) {
    const k = `${o.id}|${o.tf}`, G = o.eng.signals, bars = o.eng.bars, by = new Map(G.map((g) => [g.id, g])), kept = o.saved || read(SIG, {})[k], old = kept && Array.isArray(kept.list) ? kept : null;
    /* the second source only helps to look. Its candles make no history, and a signal that is still open, or that would need candles it does not have (the index nights), is left out */
    if (o.second) {
      const cuts = bars.filter((b, i) => i && b.time - bars[i - 1].time > 100 * MIN + o.ms).map((b) => b.time), G2 = G.filter((g) => g.st !== 'ARMED' && g.st !== 'FILLED' && !cuts.some((t) => t > g.time && t <= (g.endedAt || F.now())));
      const shown = old ? old.list : [], had = new Set(shown.map((g) => g.id)); o.list = shown.concat(G2.filter((g) => !had.has(g.id)).map((g) => ({ ...copy(g), seen: 'replay' }))).sort((a, b) => a.time - b.time).slice(-60); return;
    }
    const s = old || { v: 3, since: F.now(), until: 0, list: [] }, was = s.v || 1, mend = was < 3; if (mend) { s.v = 3; s.list = s.list.filter((g) => g.seen === 'live' || by.has(g.id)); } /* once: lists from before this rule are worked out again */
    const back = (g) => { const i = bars.findIndex((b) => b.time >= g.time); return i < 0 ? bars.length : i; }, near = (a, b) => Math.abs(a.entry - b.entry) + Math.abs(a.sl - b.sl) + Math.abs(a.tp1 - b.tp1) <= Math.abs(b.entry - b.sl) * 0.002;
    s.list.forEach((g, i) => {
      const same = by.get(g.id); if (same && (was < 2 || (g.seen === 'replay' && back(same) >= (g.back || 0)))) { s.list[i] = { ...copy(same), seen: g.seen, back: back(same) }; return; } if (g.st !== 'ARMED' && g.st !== 'FILLED') return; if (same && near(same, g)) { s.list[i] = { ...copy(same), seen: g.seen, back: g.back }; return; }
      for (const b of bars) { const end = b.time + o.ms; if (end <= s.until) continue; E.track(g, b, end, rules, o.m.cost); if (g.st !== 'ARMED' && g.st !== 'FILLED') break; }
    });
    for (const g of G) if ((mend || g.time > s.until) && !s.list.some((x) => x.id === g.id)) s.list.push({ ...copy(g), seen: loading || g.time <= s.until ? 'replay' : 'live', back: back(g) });
    if (mend) s.list.sort((a, b) => a.time - b.time); s.until = bars[bars.length - 1].time + o.ms; s.list = s.list.slice(-60); o.saved = s; o.list = s.list;
    const all = read(SIG, {}); all[k] = { ...s, list: s.list.map((g) => { const { trade, rules, ...rest } = g; return g.st === 'FILLED' ? g : g.st === 'ARMED' ? { ...rest, rules } : rest; }) };
    write(SIG, Object.fromEntries(Object.entries(all).sort((a, b) => b[1].until - a[1].until).slice(0, 60).map(([key, x], _, l) => [key, { ...x, list: x.list.slice(-Math.min(60, Math.floor(1500 / l.length))) }])));
  }

  /* ============================================================ may an order go out right now? */
  function guard(o = live) {
    const t = F.now(), p = N.pausedFor(t); if (!o.eng) return 'Candles are still loading'; if (!E.marketOpen(t, o.m.kind)) return `${o.m.name} is closed now`;
    if (o.state === 'down') return 'The price feed is down. No orders without a live price.'; if (o.state === 'still') return 'This market is not traded at the moment. Its last candle is old.'; if (!o.price || t - o.at > 30e3) return 'The live price is older than 30 seconds. Wait a moment.';
    if (t - o.ctxAt > 30 * MIN) return 'The higher timeframe data is old. Wait for the feed.'; if (p) return `You pressed pause. ${p} min left.`; return null;
  }
  /* demo orders from the study signals, of the open chart and of every chart the watch reads (study_watch.js), only when that switch is on. What the Night Shift learned may hold one back, never make one bigger. */
  const strange = (o = live) => (!o.m.tested ? `Only follows signals on its eight standard markets, and ${o.m.name} is not one of them` : !TFS.includes(o.tf) ? 'Only follows the 1m, 5m, 15m, 1h and 4h charts' : null);
  /* how much the bot may do. watch: only ideas. practice: also practice trades beside the account. trade: also demo orders. What it trades is decided in pilot.js */
  const BOT = 'ict_v6_bot', bot = { get level() { return account.rules.autopilot ? 'trade' : read(BOT, {}).level === 'watch' ? 'watch' : 'practice'; }, choose(k) { write(BOT, { ...read(BOT, {}), level: k === 'watch' ? 'watch' : 'practice' }); account.setRules({ autopilot: k === 'trade' }); emit('pilot-switch'); emit('bot', k); pilot(); },
    /* the markets it may study and trade: null means all of them. since: when that was changed */
    get markets() { const l = read(BOT, {}).markets; return Array.isArray(l) && l.length ? l : null; }, get since() { return read(BOT, {}).since || 0; }, trades(l) { write(BOT, { ...read(BOT, {}), markets: l && l.length ? l : undefined, since: Date.now() }); emit('bot', bot.level); emit('bot-markets'); } };
  const resting = () => { const s = account.rules.xmasRest && E.season(F.now()); return s && s.id === 'xmas' ? 'It rests in Christmas week, like the lessons' : null; };
  const alone = new Set(); /* signals that were left alone are named once, also after another timeframe was open */
  const pilot = () => followOf(live);
  function followOf(o) {
    const g = o.view && o.view.signal; if (!lead || !g || g.st !== 'ARMED' || !account.rules.autopilot) return; if (!account.rules.signals) { const k = `${o.id}|${o.tf}|${g.id}`; if (!alone.has(k)) { alone.add(k); emit('pilot', `Left the ${o.m.name} ${o.tf} study signal alone, because following them is switched off`, g); } return; } const stop = strange(o) || guard(o) || resting() || (o.second || o.aid ? 'The main price source is slow. It waits for its candles' : null) || (window.Blueprint ? window.Blueprint.veto(o.m, F.now()) : null) || (window.NightShift ? window.NightShift.veto(g, o.m, o.tf) : null) || (o !== live && bot.markets && !bot.markets.includes(o.id) ? `${o.m.name} is not one of its markets` : null), r = stop ? { skip: stop } : account.autopilot(g, { market: o.m, tf: o.tf, price: o.price, priceAt: o.at, pausedMins: N.pausedFor(), story: () => window.TradeStory.snap({ m: o.m, tf: o.tf, view: o.view, bars: o.bars, side: g.side, entry: g.entry, sl: g.sl, tp: g.tp1, tp2: g.tp2, plan: true, signal: g }) });
    const text = r.skip || 'Demo order placed'; if (text !== o.pilot && r.skip !== 'Already placed') { o.pilot = text; emit('pilot', o === live ? text : `${o.m.name} ${o.tf}: ${text.charAt(0).toLowerCase()}${text.slice(1)}`, g); }
  }
  /* big news ahead: waiting Autopilot orders are taken out */
  function clearForNews() { if (!lead) return; for (const t of account.list) if (t.status === 'WAITING' && t.mode === 'AUTO') { const n = E.newsGuard(F.now(), N.forMarket(account.idOf(t)), rules); if (n) { const was = t.note; t.note = [t.note, n.text].filter(Boolean).join('. '); if (account.close(t.id).error) t.note = was; } } }

  /* ============================================================ Market Board scan: how far is each favourite from a setup? (15 minute chart, display only) */
  const scans = new Map(), met = (ev) => ev.parts.filter((x) => x.id !== 'extra' && x.ok === true).length; let scanning = false;
  async function scan() { if (scanning) return; scanning = true; try { await round(); } finally { scanning = false; } }
  async function round() {
    for (const id of M.favs.slice()) {
      const m = F.market(id), old = scans.get(m.id); if ((old && F.now() - old.at < 14 * MIN) || (window.StudyWatch && window.StudyWatch.covers(id))) continue; if (!E.marketOpen(F.now(), m.kind)) { scans.set(m.id, { at: F.now(), shut: true }); emit('scan', m.id); continue; } if (document.hidden) return;
      try {
        const p = await F.pack(m.id, '15m', { rank: 2 }), shut = F.closed(p.bars, 9e5, p.asOf), e = E.create({ id: m.id, tfMs: 9e5, kind: m.kind, cost: m.cost, settings: rules, feed: p.feed, htf: p.htf, daily: p.daily, corr: p.corr, first: p.first, events: events(m.id) });
        for (let i = 0; i < shut.length; i++) { e.push(shut[i]); if (i % 120 === 119) await wait(0); }
        const v = e.view(); if (v) { scans.set(m.id, { at: p.asOf, side: v.ev.side, met: met(v.ev), ready: v.ev.ready, on: v.signal ? v.signal.side : null, dir: v.bias.dir }); emit('scan', m.id); }
      } catch (_) { /* next round */ }
      await wait(1800);
    }
  }

  /* ============================================================ timers */
  let lastMin = -1; const warned = new Set();
  function second() {
    const t = F.now(), away = Date.now() - beat > 90e3; beat = Date.now(); if (away) { soil(); sweep(); settle(); }
    emit('second', t); const m = Math.floor(t / MIN); if (m === lastMin) return; lastMin = m; if (lead) account.today(); /* so the day begins with the worth at midnight */ emit('minute', t);
    if (m % 1 === 0) setTimeout(sweep, 4000); if (live.eng && (t - live.ctxAt > 4 * MIN || t > dueAt() + 0.4 * live.ms)) settle(); clearForNews(); pilot(); if (m % 5 === 0) scan(); if (m % 60 === 0 || !F.synced) F.syncClock();
    for (const e of N.upcoming({ med: N.prefs().includeMed, marketId: live.id, count: 4 })) { if (e.allDay) continue; const left = Math.round((e.ts - t) / MIN); for (const at of [15, 5]) if (left <= at && left > at - 4 && !warned.has(e.id + at)) { warned.add(e.id + at); emit('news', e, left); break; } }
  }
  addEventListener('online', () => { soil(); settle(); sweep(); }); document.addEventListener('visibilitychange', () => { if (!document.hidden) { lastMin = -1; second(); } });

  async function start() {
    const clock = F.syncClock(); await F.checkBroker(); soil(); elect();
    /* the board follows the tested eight, your favourites, the open market and every market with an open trade */
    const follow = () => F.follow([...M.favs, lay.symbol, ...account.watch().keys(), ...(window.Pilot ? window.Pilot.ids() : [])]); follow(); on('open', follow); on('account', (w) => { if (w !== 'price') follow(); }); on('mind', (w) => { if (w === 'done' || w === 'ready') follow(); }); M.onFavs(() => { follow(); emit('favs'); setTimeout(scan, 1500); }); { let n = 0; const all = () => { const p = E.ny(F.now()), open = p.wd >= 1 && p.wd <= 5 && p.mins >= 480 && p.mins < 630; if ((open || F.pace > 2500) && n++ < 15) return setTimeout(all, 60e3); M.refresh().then((ok) => ok && emit('favs')); }; setTimeout(all, 12e3); }
    F.board((id, q, isLive) => { if (isLive && id !== live.id) feedTrades(id, q.price, q.aid); emit('quote', id, q, isLive); });
    /* is the clock of the PC ahead, the running candle looks finished. So the chart is opened once more with the right time */
    if (!F.synced) clock.then((d) => { if (d < -5000) openMarket(); }); openMarket(); setInterval(second, 1000); second(); /* behind other windows a page gets its own timers only once a minute, so a small helper thread keeps the second there */ try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 1000)']))); w.onmessage = () => { if (!document.hidden) return; second(); const t = Date.now(); for (const n of [...naps]) if (t >= n.at) n.go(); }; } catch (_) { /* then once a minute */ } setTimeout(scan, 9000);
    const wire = async () => { if (N.wireUrl()) { const r = await N.pollWire(); if (r.added) emit('wire', r.added); } }; wire(); setInterval(wire, 45e3);
  }

  return {
    $, $$, read, write, clamp, wait, copy, esc, ico, ring, swap, on, emit, set, SET0, rules, look, lay, saveLayout, setOption, setRule, TFS, ALL, BAR, tfName, price, pct, tone, usd, rText, time, date, full, city, inNY, nyName, span, account, live, events, context, trades, openMarket, dig, strip, strange, settle, guard, pilot, followOf, history, bot, sweep, lotOf, lotStep, sizeText, scans, scan, met, start,
    get lead() { return lead; }, get canSave() { return canSave; }, trust(id) { dirty.delete(id); }
  };
})();
