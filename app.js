/**
 * Institutional Trading Terminal // Main program
 * Opens the rooms, runs the clock and the Market Board, plays the sounds and listens to the keyboard.
 */
(function () {
  'use strict';
  const A = window.App, E = window.ICTEngine, F = window.Feeds, M = window.Markets, N = window.NewsRadar, S = window.SoundFX, P = window.Panels, { $, $$, esc, ico, live } = A;

  /* ============================================================ rooms */
  const NAME = { floor: 'Trading Floor', desk: 'Execution Desk', playbook: 'Daily Playbook', record: 'Track Record', library: 'Research Library', ledger: 'Trade Ledger', lab: 'AI Pilot' }, KEYS = Object.keys(NAME);
  const ROOMS = {
    floor: window.Floor, desk: window.Desk, record: { show() { const h = $('#room-record'); if (!window.TrackRecord.page(h)) window.TrackRecord.redraw(h); } },
    playbook: { show: () => window.Playbook.page($('#room-playbook')) }, library: { show: () => window.Library.page($('#room-library')), open: (a) => window.Library.open(a) }, ledger: { show: () => window.Ledger.page($('#room-ledger')) }, lab: window.PilotPage
  };
  let room = '', next = '', moving = null;
  /* an address is a room, or a room and a book: #library/573 */
  const wanted = () => { const k = location.hash.slice(1).split('/')[0]; return Object.hasOwn(NAME, k) ? k : 'floor'; }, inside = () => location.hash.split('/')[1] || '';
  function go(k = wanted()) {
    if (k === next) { if (ROOMS[k].open) ROOMS[k].open(inside()); return; } next = k; const first = !room;
    const swap = () => {
      const was = room; if (next !== k || was === k) return; /* a faster click has chosen another room */
      if (was) { A.emit('leave', was); $(`#room-${was}`).hidden = true; if (ROOMS[was].hide) ROOMS[was].hide(); } room = k; document.body.dataset.room = k; $(`#room-${k}`).hidden = false; if (k === 'floor') $('#hero').append(board); else if (k === 'desk') $('#deskBoard').append(board); $$('#nav a').forEach((a) => (a.hash === '#' + k ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
      scrollTo({ top: 0, behavior: 'instant' }); document.body.classList.remove('moved'); try { ROOMS[k].show(); if (ROOMS[k].open) ROOMS[k].open(inside()); } catch (e) { console.error(k, e); } title(); A.emit('room', k);
    };
    if (first || !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden || $('#welcome').open) swap(); else { const t = moving = document.startViewTransition(swap), skip = () => { /* a faster click or a resize ended it */ }; t.ready.then(() => A.emit('moving'), skip); t.finished.catch(skip).then(() => { if (moving !== t) return; A.emit('moved'); setTimeout(() => { if (moving === t) moving = null; }, 300); }); t.updateCallbackDone.catch(skip); }
  }
  /* while the page changes the browser gives every click to the page as a whole. It is passed on to what lies there */
  addEventListener('click', (e) => { if (!moving || e.target !== document.documentElement) return; moving.skipTransition(); const x = document.elementFromPoint(e.clientX, e.clientY), el = x && x.closest('a, button, input, select, summary, label'); if (el) el.click(); });
  addEventListener('wheel', (e) => { const t = e.target; if (t.type === 'number' && t === document.activeElement) t.blur(); }, { passive: true }); /* the wheel scrolls, it never changes a number */
  addEventListener('hashchange', () => { if (Object.hasOwn(NAME, location.hash.slice(1).split('/')[0])) go(); }); addEventListener('scroll', () => document.body.classList.toggle('moved', room === 'floor' && scrollY > 24), { passive: true });
  function title() { document.title = live.price ? `${A.price(live.price)} ${live.m.name} | Institutional Trading Terminal` : `${NAME[room] ? `${NAME[room]} | ` : ''}Institutional Trading Terminal`; }

  /* ============================================================ Market Board */
  /* the search first, then only your favourites. A market that is open but no favourite stands in front of them for the time being */
  const board = $('#board'), last = new Map(); board.innerHTML = `<button type="button" class="find" data-find title="Find a market (/)">${ico('search')}<span><b>Search markets</b><small id="findN"></small></span></button><div class="cells" id="cells" role="group" aria-label="Your favourite markets"></div><button type="button" class="tool small next" id="cellsNext" aria-label="More favourites" hidden>${ico('chev')}</button>`;
  const cells = $('#cells', board), on = () => live.id || A.lay.symbol;
  function fill() {
    const l = M.isFav(on()) ? M.favs : [on(), ...M.favs], html = l.map((id) => { const m = F.market(id); return `<button type="button" data-id="${esc(id)}" aria-pressed="${id === live.id}" title="${esc(m.name)}${M.isFav(id) ? '. Drag it to another place' : ''}"><b>${esc(m.name)}</b><span class="p num">–</span><span class="s"></span><span class="c num"></span></button>`; }).join('');
    $('#findN', board).textContent = `${M.count().toLocaleString('en-US')} to choose from`; cells.innerHTML = html; last.clear(); wide.disconnect(); for (const b of cells.children) wide.observe(b); l.forEach((id) => { quote(id); paintSide(id); }); room4(); inView();
  }
  /* is there more to the right? Measured without the arrow, because the arrow itself takes room */
  const room4 = () => { const n = $('#cellsNext', board), over = cells.scrollWidth > cells.clientWidth + (n.hidden ? 0 : n.offsetWidth + 2) + 4; if (n.hidden === over) n.hidden = !over; cells.classList.toggle('cut', over && cells.scrollWidth - cells.clientWidth - cells.scrollLeft > 8); cells.classList.toggle('cutl', over && cells.scrollLeft > 24); };
  const wide = new ResizeObserver(() => { clearTimeout(fits); fits = setTimeout(room4, 60); });
  const inView = () => { const b = cell(live.id); if (b && cells.scrollWidth > cells.clientWidth) { const l = b.offsetLeft - cells.offsetLeft; if (l < cells.scrollLeft || l + b.offsetWidth > cells.scrollLeft + cells.clientWidth - 60) cells.scrollTo({ left: l, behavior: 'smooth' }); } };
  cells.addEventListener('scroll', room4, { passive: true }); addEventListener('resize', room4); $('#cellsNext', board).addEventListener('click', () => { const end = cells.scrollLeft + cells.clientWidth > cells.scrollWidth - 12; cells.scrollTo({ left: end ? 0 : cells.scrollLeft + cells.clientWidth * 0.8, behavior: 'smooth' }); });
  cells.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && b.dataset.id !== live.id) { if (window.Desk.sim.on) window.Desk.endSim(true); A.openMarket(b.dataset.id); } });
  document.addEventListener('click', (e) => { if (e.target.closest('[data-find]')) window.Finder.open(); });
  /* favourites can be dragged into another order: the mouse takes one at once, a finger holds it for a moment first, on the keyboard it is Shift and an arrow */
  let held = null, dropped = false, fits = 0; const mine = () => $$('button', cells).filter((x) => M.isFav(x.dataset.id)), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const lift = () => { const h = held; if (!h) return; h.on = true; h.grid = getComputedStyle(cells).display === 'grid'; h.b.classList.add('drag'); if (h.touch && navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(12); };
  const drop = (keep) => { const h = held; held = null; if (!h) return; clearTimeout(h.timer); if (!h.on) return; h.b.classList.remove('drag'); h.b.style.transform = ''; dropped = true; setTimeout(() => { dropped = false; }, 60); if (keep && h.b.isConnected) M.move(h.b.dataset.id, mine().indexOf(h.b)); else fill(); };
  cells.addEventListener('pointerdown', (e) => { const b = e.target.closest('button'); if (!b || e.button || !M.isFav(b.dataset.id)) return; held = { b, x: e.clientX, y: e.clientY, id: e.pointerId, touch: e.pointerType === 'touch', on: false }; if (held.touch) held.timer = setTimeout(lift, 380); });
  /* where a cell belongs, not where it is while it slides there. Otherwise it is met again on its way and jumps back */
  const seat = (x) => { const r = x.getBoundingClientRect(), t = new DOMMatrixReadOnly(getComputedStyle(x).transform); return { left: r.left - t.m41, right: r.right - t.m41, top: r.top - t.m42, bottom: r.bottom - t.m42, width: r.width }; };
  addEventListener('pointermove', (e) => {
    const h = held; if (!h || e.pointerId !== h.id) return; const far = Math.hypot(e.clientX - h.x, e.clientY - h.y); if (!h.on) { if (h.touch) { if (far > 9) drop(); return; } if (far < 7) return; lift(); }
    const l = mine(), to = l.find((x) => { if (x === h.b) return false; const r = seat(x); return e.clientX > r.left && e.clientX < r.right && e.clientY > r.top - 12 && e.clientY < r.bottom + 12; });
    if (to) { const r = seat(to), after = l.indexOf(to) > l.indexOf(h.b), row = Math.abs(to.offsetTop - h.b.offsetTop) > 4; if (row || (after ? e.clientX > r.left + r.width * 0.4 : e.clientX < r.right - r.width * 0.4)) { const i = l.indexOf(h.b), j = l.indexOf(to), some = after ? l.slice(i + 1, j + 1) : l.slice(j, i).reverse(), was = some.map((m) => [m.offsetLeft, m.offsetTop]), x = h.b.offsetLeft, y = h.b.offsetTop; for (const m of some) h.b[after ? 'before' : 'after'](m); h.x += h.b.offsetLeft - x; h.y += h.b.offsetTop - y; if (!calm.matches) some.forEach((m, n) => m.animate([{ transform: `translate(${was[n][0] - m.offsetLeft}px, ${was[n][1] - m.offsetTop}px)` }, { transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.2,.7,.2,1)' })); } }
    h.b.style.transform = `translate(${e.clientX - h.x}px, ${h.grid ? e.clientY - h.y : 0}px)`; const c = cells.getBoundingClientRect(); if (cells.scrollWidth > c.width + 4) { const push = e.clientX > c.right - 50 ? 9 : e.clientX < c.left + 40 ? -9 : 0, was = cells.scrollLeft; if (push) { cells.scrollLeft += push; h.x -= cells.scrollLeft - was; } }
  });
  addEventListener('pointerup', (e) => { if (held && e.pointerId === held.id) drop(true); }); addEventListener('pointercancel', (e) => { if (held && e.pointerId === held.id) drop(); }); cells.addEventListener('touchmove', (e) => { if (held && held.on && e.cancelable) e.preventDefault(); }, { passive: false });
  cells.addEventListener('click', (e) => { if (dropped) { e.stopImmediatePropagation(); e.preventDefault(); } }, true); cells.addEventListener('contextmenu', (e) => { if (held && held.touch) e.preventDefault(); });
  cells.addEventListener('keydown', (e) => { const b = e.target.closest('button'), step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!b || !step || !e.shiftKey || !M.isFav(b.dataset.id)) return; e.preventDefault(); const id = b.dataset.id; M.move(id, M.favs.indexOf(id) + step); const n = cell(id); if (n) n.focus(); });
  const cell = (id) => $(`button[data-id="${CSS.escape(id || '')}"]`, cells);
  function quote(id) {
    const q = F.quotes.get(id), b = cell(id), m = F.market(id); if (!b || !q || !q.price) return; const p = id === live.id && live.price ? live.price : q.price, was = last.get(id), t = A.price(p, m), el = $('.p', b);
    if (el.textContent !== t) { el.textContent = t; if (was && was !== p) { el.classList.remove('tickup', 'tickdown'); void el.offsetWidth; el.classList.add(p > was ? 'tickup' : 'tickdown'); } last.set(id, p); }
    /* yesterday's close can arrive after the price, so the day change is checked on its own */
    if (q.prev) { const c = p / q.prev - 1, e = $('.c', b), s = A.pct(c); if (e.textContent !== s) { e.textContent = s; e.className = `c num ${A.tone(c)}`; } } paintSide(id);
  }
  /* the small line under each market: how far is it from a setup? */
  function paintSide(id) {
    const b = cell(id), m = F.market(id); if (!b) return; const s = A.scans.get(id); const q = F.quotes.get(id), old = A.trades(id) && performance.now() > 90e3 && (id === live.id ? live.state === 'down' : !!q && F.now() - (q.at || 0) > 90e3); let text = '', hot = false; if (!A.trades(id)) text = 'Closed'; else if (old) text = 'Old price'; else { const v = id === live.id && live.view ? { side: live.view.ev.side, met: A.met(live.view.ev), on: live.view.signal && live.view.signal.side } : s && !s.shut ? s : null; if (v) { hot = !!v.on; text = v.on ? (v.on === 'BULL' ? 'Buy setup' : 'Sell setup') : `${v.side === 'BULL' ? 'Buy' : 'Sell'} ${v.met}/7`; } }
    const e = $('.s', b); if (e.textContent !== text) e.textContent = text; b.classList.toggle('hot', hot); b.classList.toggle('old', old);
  }
  A.on('quote', quote); A.on('scan', paintSide); A.on('minute', () => $$('button', cells).forEach((b) => paintSide(b.dataset.id))); A.on('view', () => paintSide(live.id)); A.on('price', () => { const q = F.quotes.get(live.id); if (q) quote(live.id); title(); });
  A.on('open', () => { if (cell(live.id) && $$('button', cells).length === M.favs.length + (M.isFav(live.id) ? 0 : 1)) { $$('button', cells).forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === live.id)); inView(); } else fill(); title(); });
  A.on('favs', fill); A.on('room', room4);

  /* ============================================================ clock, sound, small top buttons */
  const zone = { 'America/New_York': 'New York', 'Asia/Dhaka': 'Dhaka', 'Europe/London': 'London', UTC: 'UTC', 'America/Chicago': 'Chicago', 'Asia/Dubai': 'Dubai', 'Asia/Tokyo': 'Tokyo', local: 'Local time' };
  A.on('second', (t) => { $('#clock').textContent = A.time(t, A.set.showSeconds); const s = zone[A.set.timezone] || 'New York', c = $('#clockSub'), txt = A.set.timezone === 'America/New_York' ? s : `${s}, NY ${E.ny(t).shortHM}`; if (c.textContent !== txt) c.textContent = txt; });
  function sound() { const m = S.isMuted(), b = $('#soundBtn'); b.innerHTML = ico(m ? 'mute' : 'sound'); b.setAttribute('aria-pressed', !m); b.setAttribute('aria-label', m ? 'Sound is off' : 'Sound is on'); b.title = m ? 'Sound is off' : 'Sound is on'; }
  $('#soundBtn').addEventListener('click', () => { S.toggleMute(); sound(); }); A.on('sound', sound); sound();
  $('#wireBtn').addEventListener('click', () => P.openWire()); $('#controlBtn').addEventListener('click', () => P.openControl()); $('#clockBtn').addEventListener('click', () => P.openControl('clock'));

  /* may the AI Pilot trade the demo account? The switch on the desk */
  const pt = $('#pilotTop'), pilotSync = () => { pt.checked = A.account.rules.autopilot; $('#pilotRow').classList.toggle('on', pt.checked); }; pilotSync(); A.on('pilot-switch', pilotSync); A.on('account', (w) => { if (w !== 'price') pilotSync(); });
  pt.addEventListener('change', () => { A.account.setRules({ autopilot: pt.checked }); pilotSync(); A.emit('bot', A.bot.level); P.answer(pt.checked ? '<b>The AI Pilot trades your demo account.</b> Only its best ideas, with half of your risk each. <a href="#lab">See them</a>' : '<b>The AI Pilot is off your demo account.</b> Open trades keep their stops, and its rule still closes them.'); A.pilot(); });

  /* ============================================================ the notice under the header */
  function notice() {
    const n = $('#notice'), a = A.account, b = a.broken(), paused = N.pausedFor(); let html = '';
    if (live.state === 'down' && document.body.dataset.room === 'desk' && window.ICTEngine.marketOpen(F.now(), live.m.kind)) html = `<span>No live price for ${esc(live.m.name)}. The price feed is not answering. Nothing here is fresh, so do not trade from it.</span>`;
    else if (paused) html = `<span>Orders are paused for ${paused} more minute${paused === 1 ? '' : 's'}.</span><button type="button" class="btn small" data-n="go">Resume</button>`;
    else if (b.length) html = `<span>${b.length} old demo trade${b.length > 1 ? 's were' : ' was'} saved with the price of another market. ${b.length > 1 ? 'They make' : 'It makes'} your results wrong.</span><button type="button" class="btn small" data-n="fix">Take ${b.length > 1 ? 'them' : 'it'} out</button>`;
    else if (!A.canSave) html = '<span>This browser does not let the page save. Demo trades and settings will be gone when you close it.</span>';
    else if (!A.lead && navigator.locks && started && performance.now() > 4000) html = '<span>The terminal is open in another tab. That tab looks after your demo trades.</span>';
    if (n._h !== html) { n._h = html; n.innerHTML = html; n.hidden = !html; }
  }
  $('#notice').addEventListener('click', (e) => { const k = e.target.dataset.n; if (k === 'go') { N.pause(0); A.emit('minute', F.now()); } else if (k === 'fix') { const c = A.account.repair(); P.toast(`<b>${c} wrong trade${c > 1 ? 's' : ''} taken out.</b> The balance is corrected.`, 'up'); } notice(); });
  A.on('minute', notice); A.on('lead', notice); A.on('state', notice); A.on('room', notice); A.on('account', (w) => { if (w !== 'price') notice(); });

  /* ============================================================ what deserves a sound or a message */
  const art = (f) => { try { return window.Alerts.inside() ? f(window.AlertWords) : null; } catch (_) { return null; } }; /* the picture of a card, when you want cards */
  const mName = (t) => (F.market(A.account.idOf(t)) || { name: t.symbol }).name, tagFor = (m) => (/^(XAU|PAXG)/.test(m.code || m.id) ? 'GOLD' : m.group === 'crypto' ? 'CRYPTO' : 'MACRO');
  A.on('signal', (x) => {
    if (x.type !== 'armed') return; const g = x.signal, buy = g.side === 'BULL', text = `${live.m.name} ${live.tf}: study ${buy ? 'buy' : 'sell'} signal at ${A.price(g.entry)}`; if (F.now() - g.time > 3 * live.ms) return;
    if (N.post({ tag: tagFor(live.m), source: 'Terminal', text: `${text}. Stop ${A.price(g.sl)}, target ${A.price(g.tp1)}.`, key: `sig_${live.id}_${g.id}` })) P.badge(); S.play(buy ? 'signalUp' : 'signalDown'); P.toast(`<b>${esc(text)}</b><br>Score ${g.score} of 100. A setup to study, not advice.`, buy ? 'up' : 'down', 9000, art((W) => W.signal(g, live)));
  });
  const SAY = { open: ['opened', ''], filled: ['order filled', ''], tp1: ['first target reached', 'up'], tp2: ['second target reached', 'up'], stop: ['stopped', 'down'], cancel: ['order taken out', ''], close: ['closed', ''], clock: ['closed at its hour', ''], waiting: ['order is waiting', ''] };
  A.on('trade', ({ type, trade: t, late }) => {
    const s = SAY[type]; if (!s || (type === 'open' && t.signalId && window.ICTPlan && window.ICTPlan.telling === t.signalId) || ((type === 'tp1' || type === 'stop') && t.mode === 'ICT' && window.MyPlan.byHand(t.signalId)) || (late && type === 'tp1')) return; /* the step of the plan says it in this second */ const win = (t.pnl || 0) >= 0, done = type === 'stop' || type === 'close' || type === 'tp2' || type === 'clock', kind = done ? (win ? 'up' : 'down') : s[1], buy = t.side === 'BULL';
    if (!late) S.play({ open: 'placed', filled: 'placed', waiting: 'waiting', tp1: 'target', tp2: 'targets', stop: win ? 'closed' : 'stop', close: 'closed', clock: 'closed', cancel: 'cancel' }[type]);
    P.toast(`<b>${esc(mName(t))} demo ${buy ? 'buy' : 'sell'}: ${type === 'stop' && win ? (t.own ? 'half at the target, the rest at the stop' : 'closed at the moved stop') : type === 'tp1' && t.own ? 'half is out at the target' : s[0]}</b>${done ? `<br>${A.usd(t.pnl || 0, true)} (${A.rText(A.account.rOf(t))})${late ? ', while this page was closed' : ''}<br><a href="#ledger" role="button" data-story="demo:${t.id}">See the whole story</a>${window.DemoAccount.mine(t) ? `<br><a href="#ledger" data-journal="${t.id}">Read its journal page</a>` : ''}` : type === 'cancel' && t.note ? `<br>${esc(t.note)}` : type === 'waiting' ? `<br>${buy ? 'Buy' : 'Sell'} at ${A.price(t.entry, F.market(A.account.idOf(t)))}. It waits until ${A.full(t.expires)}.` : type === 'open' || type === 'filled' ? `<br><a href="#ledger" role="button" data-story="demo:${t.id}">Why this trade?</a>` : ''}`, kind, done || type === 'filled' ? 9000 : undefined, ['open', 'filled', 'tp1', 'tp2', 'stop', 'close', 'clock'].includes(type) ? art((W) => W.picture(type, t, window.DemoAccount.mine(t))) : null);
    if (done && N.post({ tag: tagFor(F.market(A.account.idOf(t)) || live.m), source: 'Terminal', text: `${mName(t)} demo ${buy ? 'buy' : 'sell'} finished ${A.rText(A.account.rOf(t))}`, key: `tr_${t.id}` })) P.badge();
  });
  A.on('pilot', (text) => { window.Floor.note('pilot', `<b>AI Pilot</b>: ${esc(text.charAt(0).toLowerCase() + text.slice(1))}`); });
  /* the AI Pilot finished its study of the day, or did something on the demo account */
  A.on('mind', (what, x) => {
    const L = window.Pilot, v = L.view; if (what === 'demo' && x && x.demo && x.demo !== 'in') { window.Floor.note('pilot', `<b>AI Pilot</b>: ${esc(L.nameOf(x.id))} was not placed. ${esc(x.demo)}`); return; } if (what !== 'done' || !v || !x.length) return;
    const l = window.PilotPage.chosen(), one = (b) => `${b.q.side > 0 ? 'Buy' : 'Sell'} ${L.nameOf(b.id)}`, text = `studied ${((n) => `${n} market${n === 1 ? '' : 's'}`)(L.mine().filter((id) => !L.missing.includes(id)).length)}${((n) => (n ? ` and learned from ${n} finished trade${n === 1 ? '' : 's'}` : ''))(x.reduce((a, y) => a + y.ended, 0))}. ${l.length ? `${l.length > 1 ? 'Its picks' : 'Its pick'}: ${l.map(one).join(', ')}` : L.wanted(v.list) ? `No trade today. ${L.wanted(v.list).slice(0, -1)}` : 'Nothing good enough today, so it waits'}`;
    for (const b of l.slice().reverse()) if (N.post({ tag: tagFor(F.market(b.id)), source: 'AI Pilot', text: `${one(b)}, ${L.WAY[b.way][0].toLowerCase()}.${b.q.en ? ` Stop ${A.price(b.q.en - b.q.side * b.q.risk, F.market(b.id))}.` : ''} A practice idea, not advice.`, key: `mind_${v.day}_${b.id}` })) P.badge(); if (!l.length) N.post({ tag: 'MACRO', source: 'AI Pilot', text: `No trade today. ${L.wanted(v.list) || 'Nothing was good enough.'}`, key: `mind_${v.day}` });
    window.Floor.note('pilot', `<b>AI Pilot</b>: ${esc(text)}`); if ($('#welcome').open) return; S.play('mind'); setTimeout(() => { if (room !== 'lab' && ![...document.querySelectorAll('#toasts .nc')].some((e) => /The AI Pilot (enters|buys|sells) /.test(e.textContent))) P.toast(`<b>The AI Pilot ${esc(text)}.</b><br><a href="#lab">See the reasons</a>`, 'up low', 9000); }, 1900);
  });
  /* something rare happened in a market: the senses noticed it */
  A.on('sense', (what, x) => { if (what === 'note') { window.Floor.note('pilot', `<b>AI Pilot</b>: ${esc(x.text)}`); if (x.kind === 'move' && N.post({ tag: tagFor(F.market(x.id)), source: 'AI Pilot', text: x.text, key: `note_${x.t}` })) P.badge(); } else if (what === 'news') { P.badge(); A.emit('wire-news', x); } });
  /* the Night Shift finished its study of the day */
  A.on('night', (what) => { const n = window.NightShift && window.NightShift.nights.slice(-1)[0]; if (what !== 'done' || !n || F.now() - n.t > 6e4) return; const text = `read ${n.k} markets and ${n.n ? `added ${n.n} new setup${n.n === 1 ? '' : 's'}` : 'found no new setup to add'}${n.g[0] ? `. ${n.g[2]} of ${n.g[0]} expected moves held` : ''}`; S.play('night'); P.toast(`<b>The day is studied.</b> The bot ${text}.${room === 'lab' ? '' : ' <a href="#lab/study">Open the Quant Lab</a>'}`, 'up', 9000); window.Floor.note('night', `<b>Quant Lab</b>: ${text}`); });
  A.on('news', (e, left) => { if (window.Alerts.covers(e)) return; S.play('news'); P.toast(`<b>${esc(e.title)} in ${left} minutes</b><br>${A.rules.newsGuard && e.impact === 'HIGH' ? 'The News Shield holds new signals back.' : 'Prices can jump.'}`, '', 12000); }); A.on('wire', (n) => { S.play('headline'); P.toast(`<b>${n} new headline${n > 1 ? 's' : ''}</b> on the Newswire.`); });
  /* the bell of the New York open. Only at the very second, and only in the tab that looks after the trades */
  let rang = 0; A.on('second', (t) => { const p = E.ny(t); if (p.mins !== 570 || rang === p.day) return; rang = p.day; if (t % 6e4 < 3000 && A.lead && E.marketOpen(t, 'stock') && !N.forMarket('QQQ').some((e) => e.allDay && E.ny(e.ts + 432e5).day === p.day)) S.play('bell'); });

  /* ============================================================ the small sounds under your hand: a switch, a star, a tab, a tool */
  document.addEventListener('change', (e) => { const el = e.target; if (el.matches('input[role="switch"]') && el.dataset.sound !== 'on') S.play(el.checked ? 'on' : 'off'); });
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('button, a'); if (!b || b.closest('dialog.bk') || b.dataset.lookPick || b.dataset.dayPick || b.dataset.play || ['soundBtn', 'dayBtn', 'artBtn'].includes(b.id)) return;
    if (b.matches('.star, [data-fav]')) S.play(b.getAttribute('aria-pressed') === 'true' ? 'off' : 'on'); else if (b.matches('.rooms-nav a, [role="tab"], .seg button, .tool, .pick, [data-tf], .cells button')) S.play('tick');
  }, true);

  /* ============================================================ keyboard */
  /* the frame around a button is for people who walk with the keyboard. After a press with a finger or the mouse it stays away, also when a window opens and gives the keys to one of its buttons */
  const by = (v) => { if (document.documentElement.dataset.by !== v) document.documentElement.dataset.by = v; };
  addEventListener('pointerdown', () => by('hand'), true); addEventListener('keydown', (e) => { if (e.key === 'Tab' || (/^(Arrow|Home|End|Page)/.test(e.key) && e.target.id !== 'chart')) by('keys'); }, true);
  addEventListener('keydown', (e) => {
    const t = e.target, typing = /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName) && !['checkbox', 'range', 'button'].includes(t.type), dialog = $('dialog[open]'), k = e.key.toLowerCase(); if ((k === 'k' && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey) || (k === '/' && !typing && !dialog && !e.ctrlKey && !e.metaKey)) { e.preventDefault(); if (!$('#finder').open) window.Finder.open(); return; } if (dialog || typing) return; const D = window.Desk, on = room === 'desk' && D.chart;
    if (!e.ctrlKey && !e.metaKey && !e.altKey) {
      if (/^[1-7]$/.test(k)) { location.hash = KEYS[+k - 1]; return; } if (k === 'n') { P.openWire(); return; } if (k === 't' || k === 'l') { $(k === 't' ? '#dayBtn' : '#artBtn').click(); return; }
      if (on && k === 'f') { $('#fullBtn').click(); e.preventDefault(); return; }
      if (on && k === 'escape') { D.tool('cross'); D.chart.esc(); } else if (on && (k === 'delete' || k === 'backspace')) { D.chart.remove(); e.preventDefault(); } else if (on && D.sim.on && k === 'arrowright' && t.getAttribute('role') !== 'tab' && t.getAttribute('role') !== 'separator') { D.play(false); D.step(); e.preventDefault(); }
      return;
    }
    if (!on) return; if (e.ctrlKey || e.metaKey) { if (k === 'z' && !e.shiftKey) D.chart.undo(); else if (k === 'y' || (k === 'z' && e.shiftKey)) D.chart.redo(); else return; e.preventDefault(); return; }
    const tool = { t: 'trendline', h: 'hline', f: 'fib', z: 'rect', m: 'ruler' }[k]; if (tool) { D.tool(tool); e.preventDefault(); } else if (k === 'r') { D.chart.reset(); e.preventDefault(); }
  });

  /* ============================================================ start */
  let started = false;
  addEventListener('error', (e) => { if (e.filename && /127|localhost|^file|ICT/.test(e.filename)) console.error('page:', e.message); });
  fill(); window.Floor.mount(); window.Desk.mount(); go(); A.start().then(() => { started = true; P.badge(); notice(); setTimeout(notice, 4200); window.Pilot.start(); window.Senses.start(); }); window.SafeCopy.start().then((back) => { if (!back) window.Welcome.first(); });
  /* the page never waits for the letters from Google. They come when they come, then the drawn parts are drawn again */
  const inked = () => { if (window.Desk.chart) window.Desk.chart.draw(); window.Floor.inked(); window.Library.inked(); };
  if (document.fonts) { document.fonts.ready.then(inked); document.fonts.addEventListener('loadingdone', inked); }
})();
