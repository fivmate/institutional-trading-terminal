/**
 * Institutional Trading Terminal // Quick setup
 * Six short questions at the first launch. The sheet covers only the left side: the real terminal stays in view and changes with every tap.
 * Nothing here is a setting of its own, every answer goes to the place where it can be changed later in the Control Room.
 */
window.Welcome = (function () {
  'use strict';
  const A = window.App, M = window.Markets, F = window.Feeds, S = window.SoundFX, P = window.Panels, { $, $$, esc, ico } = A, KEY = 'ict_v6_setup', acct = () => A.account, MORE = ['US30', 'XAG/USD', 'USD/JPY', 'SOLUSDT'];
  const HOME = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', city = (z) => (z === 'local' ? HOME : z).split('/').pop().replace(/_/g, ' '), NY = 'America/New_York';
  const timeIn = (z) => new Intl.DateTimeFormat('en-US', { timeZone: z === 'local' ? HOME : z, hour: 'numeric', minute: '2-digit', hour12: A.set.timeFormat === '12h', ...(A.set.timeFormat === '12h' ? {} : { hour: '2-digit', hourCycle: 'h23' }) }).format(F.now());
  const row = (attr, on, name, text) => `<button type="button" class="wl-row${on ? ' on' : ''}" ${attr} aria-pressed="${on}">${A.ring(on ? 'on' : '')}<b>${name}</b><span>${text}</span></button>`;
  const seg = (attr, list, cur, label) => `<div class="seg wide" role="group" aria-label="${label}">${list.map(([v, n]) => `<button type="button" ${attr}="${v}" aria-pressed="${String(v) === String(cur)}">${n}</button>`).join('')}</div>`;
  const loud = () => (S.isMuted() ? 'none' : S.prefs.small ? 'all' : 'few');

  /* ten losses in a row, from zero up, so the picture does not make them look worse or better than they are */
  function fall(bal, risk) {
    const l = [bal]; for (let i = 0; i < 10; i++) l.push(l[i] * (1 - risk / 100));
    return `<div class="wl-fall" role="img" aria-label="The balance after each of ten losses in a row, from ${A.usd(bal)} down to ${A.usd(l[10])}">${l.map((v, i) => `<i style="height:${((v / bal) * 100).toFixed(2)}%"${i ? '' : ' class="full"'}></i>`).join('')}</div><p class="wl-say">One loss costs <b class="num">${A.usd(bal * risk / 100)}</b>. Ten losses in a row leave <b class="num">${A.usd(l[10])}</b>. That happens to good traders too.</p>`;
  }
  const STEPS = [
    { id: 'look', name: 'Look', room: 'floor', ask: 'Which look is yours?', help: 'The whole terminal changes while you choose.', html: () => P.looks().replace(/pc(?=[WH][LD])/g, 'pcw') /* the Control Room can hold the same pictures: every name only once */ },
    { id: 'markets', name: 'Markets', room: 'desk', ask: 'What do you trade?', help: 'Tap your main market and it opens. The star keeps a market in the strip at the top.', html: () => { const l = [...new Set([...M.favs.slice(0, 12), ...F.MARKETS.map((m) => m.id), ...MORE])].map((id) => F.market(id)).filter(Boolean).slice(0, 14).sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)); return `<div class="wl-mk">${l.map((m) => { const q = F.quotes.get(m.id), on = A.live.id === m.id; return `<div class="${on ? 'on' : ''}"><button type="button" data-main="${esc(m.id)}" aria-pressed="${on}">${A.ring(on ? 'on' : '')}<b>${esc(m.name)}</b><span class="num" data-q="${esc(m.id)}">${q && q.price ? A.price(q.price, m) : ''}</span></button><button type="button" class="star" data-star="${esc(m.id)}" aria-pressed="${M.isFav(m.id)}" aria-label="Keep ${esc(m.name)} in the strip">${ico('star')}</button></div>`; }).join('')}</div><p class="wl-note">${M.count().toLocaleString('en-US')} markets are one search away. Press / at any time.</p>`; } },
    { id: 'clock', name: 'Clock', room: 'floor', ask: 'Which clock do you want to read?', help: 'The rules always run on New York time. Only what you see changes.', html: () => { const z = A.set.timezone, l = [NY, ...(HOME === NY ? [] : ['local']), ...([NY, 'local', HOME].includes(z) ? [] : [z])]; return `<div class="wl-two">${l.map((k) => { const on = z === k || (k === 'local' && z === HOME); return `<button type="button" class="wl-clock${on ? ' on' : ''}" data-zone="${esc(k)}" aria-pressed="${on}">${A.ring(on ? 'on' : '')}<b>${esc(city(k))}</b><strong class="num" data-t="${esc(k)}">${timeIn(k)}</strong><span>${k === NY ? 'The time of the lessons' : k === 'local' ? 'The time of this device' : 'Your choice so far'}</span></button>`; }).join('')}</div>${seg('data-hours', [['24h', '24 hours'], ['12h', '12 hours']], A.set.timeFormat, 'Hours')}`; } },
    { id: 'money', name: 'Money', room: 'desk', tab: 'order', ask: 'How big is your demo account?', help: 'Take what you would really start with. Then the numbers mean something.', html: () => { const a = acct(), b = a.balance, l = [1000, 5000, 10000, 50000, 100000], own = !l.some((v) => Math.abs(v - b) < 0.005), mine = own && (!a.list.length || typed === b); return `<div class="wl-cash" role="group" aria-label="Demo account">${own && !mine ? `<button type="button" data-cash="${b}" aria-pressed="true">Keep ${A.usd(b)}</button>` : ''}${l.map((v) => `<button type="button" data-cash="${v}" aria-pressed="${Math.abs(v - b) < 0.005}">$${v.toLocaleString('en-US')}</button>`).join('')}<label${mine ? ' class="on"' : ''}><span class="sr">Another amount in dollars</span><input type="number" id="wlCash" min="10" max="10000000" step="any" placeholder="Other"${mine ? ` value="${b}"` : ''} /></label></div><h3>How much of it may one trade lose?</h3>${seg('data-risk', [[0.25, '0.25%'], [0.5, '0.5%'], [1, '1%'], [2, '2%']], a.rules.risk, 'Risk on one trade')}<div id="wlFall">${fall(b, a.rules.risk)}</div>`; } },
    { id: 'bot', name: 'Bot', room: 'lab', ask: 'What may the bot do?', help: 'It never touches real money. You can change this at any time.', html: () => { const k = A.bot.level; return `<div class="wl-rows">${row('data-bot="watch"', k === 'watch', 'Only watch', 'It shows its ideas with the reasons. It places nothing.')}${row('data-bot="practice"', k === 'practice', 'Practise', 'It also makes practice trades beside your account, so you can see how good it really is.')}${row('data-bot="trade"', k === 'trade', 'Trade the demo account', `It places its ideas as demo orders, with ${+(acct().rules.risk / 2).toFixed(2)}% risk each. Your daily loss limit holds for it too.`)}</div><h3>Which markets may it trade?</h3>${seg('data-kinds', [['favs', 'My favourites'], ['all', 'All 35']], !A.bot.markets ? 'all' : [...window.PilotPick.favs()].sort().join() === [...A.bot.markets].sort().join() ? 'favs' : '', 'Its markets')}<p class="wl-note">${A.bot.markets ? `It studies and trades only ${esc(window.PilotPick.list(window.Pilot.mine(), 5))}.` : 'More markets give it more trades.'} You can tick single ones on its page.</p>`; } },
    { id: 'sound', name: 'Sound', room: 'floor', ask: 'How should it sound?', help: 'Tap to hear it. Each look has its own sounds.', html: () => { const k = loud(); return `<div class="wl-rows">${row('data-loud="all"', k === 'all', 'Everything', 'Signals, orders, news and the small sounds under your hand.')}${row('data-loud="few"', k === 'few', 'Only what matters', 'Signals, orders and news.')}${row('data-loud="none"', k === 'none', 'Quiet', 'No sound at all.')}</div><label class="wl-vol"><span>How loud</span><input type="range" id="wlVol" min="10" max="100" step="5" value="${S.prefs.vol}" /></label>`; } }
  ];
  let typed = null, at = 0, far = 0, order = [], was = '', side = '', clock = 0; const dlg = () => $('#welcome'), calm = matchMedia('(prefers-reduced-motion: reduce)');

  const head = () => STEPS.map((s, i) => { const done = i < far || (i === far && i < at), now = i === at; return `<li class="${now ? 'next' : done ? 'on' : ''}"><button type="button" data-go="${i}"${now ? ' aria-current="step"' : ''}${i > far ? ' disabled' : ''} aria-label="${s.name}${done && !now ? ', done' : ''}">${A.ring(done && !now ? 'on' : '')}<span>${s.name}</span></button></li>`; }).join('');
  /* only the answers: a tap changes them without moving anything else */
  function answers() { const b = $('#wlIn'); if (!b) return; const f = document.activeElement, key = f && b.contains(f) ? [...f.attributes].find((x) => /^data-/.test(x.name)) : null; b.innerHTML = STEPS[at].html(); if (key) { const e = [...b.querySelectorAll(`[${key.name}]`)].find((x) => x.getAttribute(key.name) === key.value); if (e) e.focus({ preventScroll: true }); } }
  /* the money question shows the Order Desk, afterwards the panel stands as it was */
  function panel(t) { if (t) { if (!side) side = A.lay.rightTab || 'setup'; setTimeout(() => { if (STEPS[at].tab === t && dlg().open) window.Desk.side(t); }, 80); } else if (side) { window.Desk.side(side); side = ''; } }
  function show(i, move = 1) {
    const d = dlg(), s = STEPS[i], back = i < at; at = i; far = Math.max(far, i); if (s.id === 'markets' && !order.length) order = [...M.favs, ...F.MARKETS.map((m) => m.id), ...MORE];
    const list = $('.wl-steps', d), old = $$('li', list).map((x) => x.className); list.innerHTML = head(); $$('li', list).forEach((x, n) => { if (x.className === 'on' && old[n] === 'next') x.classList.add('new'); });
    const body = $('.wl-body', d); body.innerHTML = `<h2 id="wlQ" tabindex="-1">${s.ask}</h2><p class="wl-help">${s.help}</p><div id="wlIn">${s.html()}</div>`; body.scrollTop = 0;
    if (move && !calm.matches) body.animate([{ opacity: 0, transform: `translateX(${back ? -22 : 22}px)` }, { opacity: 1, transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.2,.8,.2,1)' });
    $('[data-wl="back"]', d).hidden = !i; $('#wlNext').textContent = i === STEPS.length - 1 ? 'Open my terminal' : 'Next'; $('#wlQ').focus({ preventScroll: true });
    if (document.body.dataset.room !== s.room) location.hash = '#' + s.room; panel(s.tab);
  }
  function build(d) {
    d.innerHTML = `<header><ol class="rings wl-steps" aria-label="Six questions"></ol><button type="button" class="wl-skip" data-wl="skip">Skip</button></header><div class="wl-body"></div><footer><button type="button" class="btn line" data-wl="back" hidden>Back</button><button type="button" class="btn sun" id="wlNext" data-wl="next">Next</button></footer>`;
    d.addEventListener('cancel', (e) => { e.preventDefault(); shut(false); });
    d.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return; const x = b.dataset, a = acct();
      if (x.wl === 'skip') shut(false); else if (x.wl === 'back') show(at - 1); else if (x.wl === 'next') { if (at < STEPS.length - 1) show(at + 1); else shut(true); } else if (x.go) { if (+x.go !== at) show(+x.go); }
      else if (x.main) { M.fav(x.main, true); M.move(x.main, 0); if (A.live.id !== x.main) A.openMarket(x.main); answers(); } else if (x.star) { const on = !M.isFav(x.star); if (!on && M.favs.length < 2) return P.toast('One market has to stay.'); if (!M.fav(x.star, on)) return P.toast(`The strip holds ${M.MOST} markets.`); answers(); }
      else if (x.zone) { A.setOption('timezone', x.zone); answers(); } else if (x.hours) { A.setOption('timeFormat', x.hours); answers(); }
      else if (x.cash) { if (Math.abs(+x.cash - a.balance) > 0.004) a.setBalance(+x.cash); answers(); size(); } else if (x.risk) { a.setRules({ risk: +x.risk }); answers(); size(); }
      else if (x.bot) { A.bot.choose(x.bot); answers(); } else if (x.kinds) { const l = window.PilotPick.favs(); if (x.kinds === 'favs' && !l.length) return P.toast('None of your favourites is a market of the AI Pilot.'); A.bot.trades(x.kinds === 'all' ? null : l); answers(); } else if (x.loud) { if ((x.loud === 'none') !== S.isMuted()) { S.toggleMute(); A.emit('sound'); } if (x.loud !== 'none') { S.set({ small: x.loud === 'all' }); if (x.loud === 'all') S.play('on', true); setTimeout(() => S.play('signalUp', true), x.loud === 'all' ? 180 : 0); } answers(); }
    });
    d.addEventListener('change', (e) => { if (e.target.id === 'wlCash') { const v = +e.target.value; if (acct().setBalance(v)) { typed = acct().balance; answers(); size(); } else { P.toast('Please choose between $10 and $10,000,000.', 'down'); e.target.value = ''; } } else if (e.target.id === 'wlVol') { S.set({ vol: +e.target.value }); S.play('placed', true); } });
    d.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'wlQ') { e.preventDefault(); $('#wlNext').click(); } });
  }
  /* the Order Desk behind the sheet shows the new size at once */
  const size = () => { if (document.body.dataset.room === 'desk' && window.Desk.side) window.Desk.side('order'); };
  function tick() { for (const e of $$('#wlIn [data-t]')) { const t = timeIn(e.dataset.t); if (e.textContent !== t) e.textContent = t; } }
  A.on('quote', (id) => { const e = at === 1 && dlg().open && $(`#wlIn [data-q="${CSS.escape(id)}"]`), q = F.quotes.get(id); if (e && q && q.price) e.textContent = A.price(q.price, F.market(id)); });
  A.on('look', () => { if (dlg().open && STEPS[at].id === 'look') answers(); });

  function open() { const d = dlg(); if (d.open) return; if (!d.firstChild) build(d); was = location.hash; at = far = 0; order = []; d.classList.remove('off'); d.showModal(); show(0, 0); clearInterval(clock); clock = setInterval(tick, 1000); }
  function shut(done) {
    const d = dlg(); A.write(KEY, { at: F.now(), done }); clearInterval(clock); panel(); const end = () => { d.classList.remove('off'); d.close(); location.hash = done ? '#floor' : was || '#floor'; P.toast(done ? '<b>Your terminal is ready.</b> Everything can be changed later in the Control Room.' : 'You find the quick setup again in the Control Room.', done ? 'up' : ''); if (done) S.play('theme'); };
    if (calm.matches) return end(); d.classList.add('off'); setTimeout(end, 260);
  }
  /* once, when the terminal stands. Never when this browser cannot remember that it was answered */
  function first() { if (A.canSave && !A.read(KEY, null)) setTimeout(() => { if (!document.querySelector('dialog[open]') && !A.read(KEY, null)) open(); }, 1100); }
  return { open, first, STEPS };
})();
