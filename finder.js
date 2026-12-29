/**
 * Institutional Trading Terminal // Market search
 * One search box for every market. Type a name, a code or a nickname and press Enter: its chart opens.
 * The star puts a market on the board, so only your favourites stand there.
 */
window.Finder = (function () {
  'use strict';
  const A = window.App, F = window.Feeds, M = window.Markets, E = window.ICTEngine, C = window.Charts, P = window.Panels, { $, $$, esc, ico } = A;
  const PAGE = 60, OLD = 4000, dlg = $('#finder'), S = { text: '', group: '', list: [], n: PAGE, at: 0 }, seen = new Map();
  let built = false, shown = '', late = 0, asked = 0, timer = 0, chart = 0;
  const num = (n) => n.toLocaleString('en-US'), rows = () => $$('#fiList .fi-row'), m0 = () => S.list[S.at];

  /* ============================================================ the list */
  const line = (m, i) => { const on = M.isFav(m.id), long = `${m.sub === m.name ? '' : `<i>${esc(m.sub)}</i>`}${esc(m.about)}`; return `<li class="fi-row${on ? ' fav' : ''}" role="presentation" data-id="${esc(m.id)}"><button type="button" class="star" tabindex="-1" data-star aria-pressed="${on}" aria-label="${on ? 'Take' : 'Add'} ${esc(m.name)} ${on ? 'out of' : 'to'} your favourites">${ico('star')}</button><button type="button" class="fi-go" role="option" id="fi${i}" tabindex="-1" aria-selected="${i === S.at}"><span class="n"><b>${esc(m.name)}</b><small>${long}</small></span><span class="p num"></span><span class="c num"></span></button></li>`; };
  function search(keep) {
    const q = S.text.trim(), was = keep && m0() && m0().id;
    if (S.group === 'fav') S.list = q ? M.find(q).filter((m) => M.isFav(m.id)) : M.favs.map(F.market);
    else if (q || S.group) S.list = M.find(q, S.group || undefined); else { const f = M.favs.map(F.market); S.list = [...f, ...M.find('').filter((m) => !M.isFav(m.id))]; }
    S.at = Math.max(0, was ? S.list.findIndex((m) => m.id === was) : 0); S.n = Math.max(PAGE, S.at + 20); draw(); if (!keep) $('#fiList').scrollTop = 0; mark();
  }
  function draw() {
    const el = $('#fiList'), q = S.text.trim(), cut = !q && !S.group ? M.favs.length : 0;
    el.innerHTML = S.list.length ? S.list.slice(0, S.n).map((m, i) => `${cut && i === 0 ? '<li class="fi-cap" role="presentation">Your favourites</li>' : ''}${cut && i === cut ? '<li class="fi-cap" role="presentation">Every other market</li>' : ''}${line(m, i)}`).join('') : `<li class="fi-none" role="presentation"><b>${S.group === 'fav' && !q ? 'No favourites yet.' : 'Nothing found.'}</b><span>${S.group === 'fav' && !q ? 'Search a market and click its star.' : S.group && M.find(q).length ? `Not in this group. <button type="button" class="btn small" data-g="">Search all groups</button>` : 'Try a code like US30, a name like Tesla or a nickname like cable.'}</span></li>`;
    const favs = M.favs.length; $$('#fiGroups button').forEach((b) => { b.setAttribute('aria-pressed', b.dataset.g === S.group); if (b.dataset.g === 'fav') $('em', b).textContent = favs; });
    $('#fiSay').textContent = q ? `${num(S.list.length)} market${S.list.length === 1 ? '' : 's'} found` : ''; paint(); soon();
  }
  function more() { const el = $('#fiList'); if (S.n >= S.list.length || el.scrollTop + el.clientHeight < el.scrollHeight - 500) return; const from = S.n; S.n += PAGE; el.insertAdjacentHTML('beforeend', S.list.slice(from, S.n).map((m, i) => line(m, from + i)).join('')); paint(); }
  /* the marked row is the one Enter opens */
  function mark(i = S.at, scroll) {
    const old = $('#fiList [aria-selected="true"]'); if (old) old.setAttribute('aria-selected', false); S.at = A.clamp(i, 0, Math.max(0, S.list.length - 1)); if (S.at >= S.n) { S.n = S.at + PAGE; draw(); }
    const b = $(`#fi${S.at}`), t = $('#fiText'); if (!b) { t.removeAttribute('aria-activedescendant'); return view(null); } b.setAttribute('aria-selected', true); t.setAttribute('aria-activedescendant', b.id);
    if (scroll) { const el = $('#fiList'), r = b.parentElement, top = r.offsetTop, h = r.offsetHeight; if (top < el.scrollTop + 40) el.scrollTop = top - 40; else if (top + h > el.scrollTop + el.clientHeight - 8) el.scrollTop = top + h - el.clientHeight + 8; } view(m0());
  }

  /* ============================================================ live prices, only for the rows you can see */
  const quote = (id) => { const q = F.quotes.get(id), s = seen.get(id), p = q && q.price && F.now() - q.at < 2e4 ? q.price : s ? s.price : q && q.at ? q.price : 0, was = (q && q.prev) || (eve.get(id) || {}).v; return p ? { price: p, change: was ? p / was - 1 : s ? s.change : null } : null; };
  /* yesterday's close, for the rows you can see and three at a time: with it "today" means the same here and on the board */
  const eve = new Map(), lacks = (id) => { const m = F.market(id), q = F.quotes.get(id); return !!m && m.src !== 'binance' && !(q && q.prev) && !(Date.now() < (eve.get(id) || {}).till); }; let reading = false;
  async function eves() {
    if (reading) return; reading = true;
    try { while (dlg.open && !document.hidden) { const l = [...new Set([m0() ? m0().id : '', ...look()])].filter((id) => id && lacks(id)).slice(0, 3); if (!l.length) break; await Promise.all(l.map(async (id) => { const old = (eve.get(id) || {}).v || null, keep = (v, s) => eve.set(id, { v, till: Date.now() + s * 1e3 }); keep(old, 60); try { keep(await F.yesterday(id), 60); } catch (_) { keep(old, 20); /* asked again soon */ } })); paint(); price(); } } finally { reading = false; }
  }
  function paint() { for (const r of rows()) { const q = quote(r.dataset.id), m = F.market(r.dataset.id), p = $('.p', r), c = $('.c', r), a = q && q.price ? A.price(q.price, m) : '', b = q && q.change != null ? A.pct(q.change) : ''; if (p.textContent !== a) p.textContent = a; if (c.textContent !== b) { c.textContent = b; c.className = `c num ${b ? A.tone(q.change) : ''}`; } } }
  function look() { const el = $('#fiList'), a = el.scrollTop - 200, z = el.scrollTop + el.clientHeight + 300; return rows().filter((r) => r.offsetTop > a && r.offsetTop < z).map((r) => r.dataset.id); }
  async function ask() {
    if (!dlg.open || document.hidden) return; eves(); const t = Date.now(), ids = look().filter((id) => !(seen.get(id) && t - seen.get(id).t < OLD)); if (m0() && !ids.includes(m0().id)) ids.push(m0().id); if (!ids.length) return; const mine = ++asked;
    const r = await F.glance(ids).catch(() => ({})); for (const id in r) if (r[id].price > 0) seen.set(id, { price: r[id].price, change: r[id].change, t: Date.now(), rest: r[id].rest || 0 }); if (mine === asked || Object.keys(r).length) { paint(); price(); }
  }
  const soon = () => { clearTimeout(late); late = setTimeout(ask, 140); };

  /* ============================================================ the card on the right */
  const BREAK = 'Sunday 18:00 to Friday 17:00, every day a rest from 17:00 to 18:00', HOURS = { crypto: 'Day and night, every day', stock: 'Monday to Friday, 09:30 to 16:00', fx: 'Sunday 17:00 to Friday 17:00', index: BREAK, metal: BREAK }, LME = 'Sunday 20:00 to Friday 14:00, every day a rest from 14:00 to 20:00', OWN = { XCUUSD: LME, XALUSD: LME, UKOIL: 'Sunday 18:00 to Friday 17:00, every day a rest from 17:00 to 20:00', HK50: 'Sunday 18:00 to Friday 17:00, with rests at 03:30, 17:00, 19:45 and 23:30', AUS200: 'Sunday 18:00 to Friday 17:00, with rests at 00:30 and 17:00' };
  const cost = (m) => { const v = m.cost * 100; return `${v >= 0.1 ? v.toFixed(2) : v >= 0.01 ? v.toFixed(3) : v.toFixed(4)}%`; };
  const back = (m) => ({ binance: 'To its first day, on every timeframe', deriv: 'Small charts one year, day charts 500 days' })[F.reach(m)] || 'Short: 5 hours on 1m, 7 days on 1h, 500 days on day charts';
  const openNow = (m) => (A.trades(m.id, (seen.get(m.id) || {}).rest) ? 'Open now' : E.marketOpen(F.now(), m.kind) ? 'No prices at the moment' : 'Closed now');
  function price() { const m = m0(), el = $('#fiPrice'); if (!m || !el) return; const o = $('#fiOpen'); if (o && o.textContent !== openNow(m)) o.textContent = openNow(m); const q = quote(m.id); el.innerHTML = q && q.price ? `<b>${A.price(q.price, m)}</b>${q.change != null ? `<span class="${A.tone(q.change)}">${A.pct(q.change)} today</span>` : ''}` : '<b class="dim">–</b>'; }
  function view(m) {
    const el = $('#fiView'); if (!m) { chart++; shown = ''; el.innerHTML = ''; return; } const fav = M.isFav(m.id), key = `${m.id}|${fav}`; if (shown === key) return; const same = shown.startsWith(m.id + '|'); shown = key;
    if (same) { const b = $('[data-fav]', el); b.setAttribute('aria-pressed', fav); $('span', b).textContent = fav ? 'Favourite' : 'Add it'; return; }
    el.innerHTML = `<h3>${esc(m.name)}</h3><p class="dim">${m.sub === m.name ? '' : `${esc(m.sub)}. `}${esc(m.about)}</p><p class="fi-price num" id="fiPrice"></p><div class="fi-line chart" id="fiLine"></div>
      <dl><div><dt>${m.kind === 'crypto' ? 'Trading hours' : 'Hours in New York'}</dt><dd>${m.kind === 'crypto' ? HOURS.crypto : `<span id="fiOpen">${openNow(m)}</span>. ${OWN[m.id] || HOURS[m.kind]}`}</dd></div><div><dt>Spread and fees</dt><dd>${cost(m)} of the price</dd></div><div><dt>Old candles</dt><dd>${back(m)}</dd></div><div><dt>Our tests</dt><dd>${((window.PROOF_DATA && window.PROOF_DATA.signals) || []).some((x) => x.id === m.id) ? 'One of the three markets of our setup test' : window.PilotCore && window.PilotCore.of(m.id) ? 'Only the daily ideas of the AI Pilot were tested here' : 'Not tested by us, so only for practice'}</dd></div></dl>
      <div class="fi-do"><button type="button" class="btn sun" data-open>Open the chart</button><button type="button" class="btn" data-fav aria-pressed="${fav}">${ico('star')}<span>${fav ? 'Favourite' : 'Add it'}</span></button></div>`; price();
    const mine = ++chart; setTimeout(async () => {
      if (mine !== chart || !dlg.open || !$('#fiLine').offsetParent) return; let l; try { l = F.workdays(m, '1d', await F.candles(m.id, '1d', { rank: 2 })).slice(-90); } catch (_) { l = []; } const box = $('#fiLine'); if (mine !== chart || !box) return; if (l.length < 2) { box.innerHTML = '<p class="empty">No daily candles right now.</p>'; return; }
      C.line(box, { times: l.map((b) => b.time), series: [{ name: 'Close', values: l.map((b) => b.close), cls: 's1' }], glow: true, height: 150, left: 70, ends: false, y: (v) => A.price(v, m).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, ''), tipY: (v) => A.price(v, m), label: `${m.name}, the last ${l.length} days` });
    }, 150);
  }

  /* ============================================================ what the buttons do */
  function star(id) {
    if (!M.fav(id)) return P.toast(`Your list is full. ${M.MOST} favourites fit, take one out first.`); const on = M.isFav(id);
    for (const r of rows()) if (r.dataset.id === id) { const b = $('.star', r), n = F.market(id).name; r.classList.toggle('fav', on); b.setAttribute('aria-pressed', on); b.ariaLabel = `${on ? 'Take' : 'Add'} ${n} ${on ? 'out of' : 'to'} your favourites`; }
    const e = $('#fiGroups [data-g="fav"] em'); if (e) e.textContent = M.favs.length; if (m0() && m0().id === id) view(m0());
  }
  function choose(id) { if (!id) return; dlg.close(); if (window.Desk.sim.on) window.Desk.endSim(true); if (location.hash.split('/')[0] !== '#desk') location.hash = 'desk'; if (id !== A.live.id) A.openMarket(id); }

  function build() {
    built = true; dlg.innerHTML = `<div class="fi-top"><label class="fi-in">${ico('search')}<input type="search" id="fiText" role="combobox" aria-expanded="true" aria-controls="fiList" aria-autocomplete="list" aria-label="Search a market" placeholder="Gold, US30, Tesla, euro" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="40" enterkeyhint="go" /></label><button type="button" class="tool" data-close aria-label="Close the search">${ico('close')}</button></div>
      <div class="fi-groups" id="fiGroups" role="group" aria-label="Kind of market">${[['', 'All', M.count()], ['fav', 'Favourites', M.favs.length], ...M.GROUPS.map(([k, n]) => [k, n, M.find('', k).length])].map(([k, n, c]) => `<button type="button" data-g="${k}" aria-pressed="false">${n}<em>${num(c)}</em></button>`).join('')}</div>
      <ul class="fi-list" id="fiList" role="listbox" aria-label="Markets" tabindex="-1"></ul><aside class="fi-view" id="fiView" aria-live="off"></aside><p class="sr" id="fiSay" role="status"></p>`;
    const t = $('#fiText'), el = $('#fiList');
    t.addEventListener('input', () => { S.text = t.value; if (S.group === 'fav' && t.value.trim() && !M.find(t.value).some((m) => M.isFav(m.id))) S.group = ''; search(); });
    t.addEventListener('keydown', (e) => { const step = { ArrowDown: 1, ArrowUp: -1, PageDown: 8, PageUp: -8 }[e.key]; if (step) { mark(S.at + step, true); e.preventDefault(); } else if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); if (m0()) choose(m0().id); } });
    dlg.addEventListener('click', (e) => { if (e.target === dlg) { const r = dlg.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close(); return; } const b = e.target.closest('button'); if (!b) return; const r = b.closest('.fi-row'), d = b.dataset;
      if ('close' in d) dlg.close(); else if ('g' in d) { S.group = d.g; search(); if (matchMedia('(hover: hover)').matches) t.focus(); } else if ('star' in d) star(r.dataset.id); else if (r) choose(r.dataset.id); else if ('open' in d) choose(m0() && m0().id); else if ('fav' in d && m0()) star(m0().id); });
    /* the pointer marks a row when it really moves, not when the list moves under it */
    let px = 0, py = 0; el.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch' || (e.clientX === px && e.clientY === py)) return; px = e.clientX; py = e.clientY; const r = e.target.closest('.fi-row'); if (r) { const i = +$('.fi-go', r).id.slice(2); if (i !== S.at) mark(i); } });
    el.addEventListener('scroll', () => { more(); soon(); }, { passive: true }); dlg.addEventListener('close', () => { if (dlg.open) return; clearInterval(timer); clearTimeout(late); C.hideTip(); });
  }
  function open(group = '') { if (dlg.open) return; const other = $('dialog[open]'); if (other) other.close(); if (!built) build(); S.text = $('#fiText').value = ''; S.group = group; shown = ''; eve.clear(); dlg.showModal(); search(); $('#fiText').focus(); clearInterval(timer); timer = setInterval(ask, 5000); }

  return { open, choose };
})();
