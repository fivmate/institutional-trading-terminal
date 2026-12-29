/**
 * Institutional Trading Terminal // The markets of the AI Pilot
 * You tick what it may read, study and trade. Beside it stands how the same choice did in a long test: every choice of the nine markets with long prices was worked out before (pilot_choice.js).
 * The choice is saved with the level of the bot (core.js), pilot.js works with it, and so does the helper of your phone.
 */
window.PilotPick = (function () {
  'use strict';
  const A = window.App, L = window.Pilot, K = window.PilotCore, F = window.Feeds, M = window.Markets, C = window.Charts, P = window.Panels, DATA = window.PILOT_DATA, T = window.PILOT_CHOICE, { $, $$, esc } = A;
  const ALL = K.MARKETS.map((m) => m.id), GROUPS = Object.keys(K.GROUPS), of = (g) => K.GROUPS[g].split(' '), num = (v) => Math.round(v).toLocaleString('en-US'), p1 = (v) => `${v < 0 ? '−' : ''}${(Math.abs(v) * 100).toFixed(1)}%`, dlg = () => $('#pilotMarkets'), START = 5000;
  /* your favourites, as far as the bot knows them */
  const code = (id) => (F.market(id) || { id }).id, same = () => new Map(ALL.map((id) => [code(id), id])), favs = () => { const s = same(); return [...new Set(M.favs.map((id) => s.get(code(id))).filter(Boolean))]; }, is = (l, s) => l.length === s.size && l.every((id) => s.has(id));
  /* your favourites first, in your order */
  const inOrder = (l) => { const f = favs(); return [...f.filter((id) => l.includes(id)), ...l.filter((id) => !f.includes(id))]; };
  const list = (l, most = 99) => { l = inOrder(l); const n = l.slice(0, most).map((id) => L.nameOf(id)), more = l.length - n.length; return more ? `${n.join(', ')} and ${more} more` : n.length > 1 ? `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}` : n[0] || ''; };
  const words = () => { const l = L.mine(); return l.length === ALL.length ? `all ${ALL.length}` : l.length < 6 ? list(l) : `${l.length} of ${ALL.length}`; };

  /* ============================================================ the test. A choice is a number, one bit for every tested market */
  const row = (l) => { const k = T.ids.reduce((a, id, i) => a | (l.includes(id) ? 1 << i : 0), 0); return k ? T.rows[k - 1] : null; }, span = (T.to - T.from) / (365.25 * 864e5);
  const curve = (s) => { let v = 1; return [1, ...[...s].map((c) => (v *= 1 + (T.abc.indexOf(c) - T.zero) * T.step))]; }, times = () => { const o = [T.from]; for (let i = 0; i < T.rows[0][5].length; i++) o.push(Math.min(T.to, Date.UTC(2011, 6 + 3 * i, 1))); return o; };
  /* trades a year with the markets that are ticked: from its exam with all, otherwise from the test of the choice */
  const rate = (l = L.mine()) => { if (l.length === ALL.length) return DATA.exam.bot.year; const r = row(l); return r ? r[0] / span : null; };
  const often = (l) => { const r = rate(l); return r == null ? '' : r >= 70 ? `about ${Math.round(r / 52)} trades a week` : r >= 18 ? `about ${Math.round(r / 12)} trades a month` : `about ${Math.max(1, Math.round(r))} trade${Math.round(r) > 1 ? 's' : ''} a year`; };
  const exam = Object.fromEntries(GROUPS.map((g) => { let n = 0, s = 0; for (const [k, v] of Object.entries(DATA.picks)) if (k.startsWith(`${g}|`)) { n += v[0]; s += v[1]; } return [g, { n, avg: n ? s / n : 0 }]; }));
  const licence = (g) => K.KEYS.filter((way) => K.passed(K.book.see((L.S || DATA).R, `${g}|${way}`))).length;

  /* ============================================================ the sheet */
  let pick = new Set(), from = null;
  const running = () => (L.S ? L.S.live.filter((q) => q.t && q.x == null && !pick.has(q.id)).length : 0);
  const groupSay = (g) => { const x = exam[g], n = licence(g); return `${x.n < 50 ? `Only ${x.n} trades in its exam.` : `${num(x.n)} trades in its exam, ${A.rText(x.avg)} each.`}${n ? '' : ' None of its ways has a licence here now, so it would only watch.'}`; };
  const box = (g) => { const l = of(g), n = l.filter((id) => pick.has(id)).length; return `<section class="pm-g"><header><button type="button" data-g="${g}" aria-pressed="${n === l.length ? 'true' : n ? 'mixed' : 'false'}">${A.ring(n === l.length ? 'on' : n ? 'no' : '')}<b>${esc(L.GROUP[g])}</b></button><p>${groupSay(g)}</p></header><div>${l.map((id) => `<button type="button" class="pm-m${pick.has(id) ? ' on' : ''}" data-m="${esc(id)}" aria-pressed="${pick.has(id)}">${A.ring(pick.has(id) ? 'on' : '')}<span>${esc(L.nameOf(id))}</span></button>`).join('')}</div></section>`; };
  const fig = (a, c, d) => `<div class="fig"><span>${a}</span><b>${c}</b><small>${d}</small></div>`;
  function side() {
    const l = ALL.filter((id) => pick.has(id)), all = l.length === ALL.length, r = all ? null : row(l), b = DATA.exam.bot, el = $('#pmTest'), nine = T.rows[T.rows.length - 1], without = l.filter((id) => !T.ids.includes(id)), tested = l.filter((id) => T.ids.includes(id)); let head, figs = '', say, draw = null;
    if (!l.length) { head = 'Nothing is ticked'; say = 'Tick at least one market. If it should not trade at all, choose “Watch” on its page.'; }
    else if (all) {
      const lost = Object.values(b.years).filter((v) => v < 0).length; head = 'All 35 in its exam, 2003 to 2026'; figs = fig('Growth a year', p1(b.grows), 'risking 0.5%') + fig('Trades', num(b.year), 'a year') + fig('Won', `${Math.round(b.won * 100)}%`, `of ${num(b.n)}`) + fig('Deepest fall', `−${p1(b.fall)}`, `${lost} lost years`);
      say = `Most of this profit came from coins. Without them it grew ${p1(DATA.exam.noCoins.grows)} a year.`; const cur = DATA.curve.bot, y0 = new Date(DATA.from).getUTCFullYear(); draw = { times: cur.map((_, i) => Date.UTC(y0, i + 1, 0)), series: [{ name: 'All 35 markets', short: 'All 35', values: cur.map((v) => v * START), cls: 's1' }] };
    } else if (!r) { head = 'No long test for this choice'; say = `There are no long prices of ${list(l, 3)} here. The lines beside the groups say how such markets did in its exam.`; }
    else {
      const [n, won, grows, fall, lost, c] = r; head = `${list(tested, 3)}, 2011 to 2026`; figs = fig('Growth a year', p1(grows / 1e4), 'risking 0.5%') + fig('Trades', num(n / span), 'a year') + fig('Won', n ? `${Math.round((100 * won) / n)}%` : '–', `of ${num(n)}`) + fig('Deepest fall', fall ? `−${(fall / 10).toFixed(1)}%` : '0%', `${lost} lost year${lost === 1 ? '' : 's'}`);
      say = `${without.length ? `Not in this number, because there are no long prices here: ${list(without, 3)}. ` : ''}${r === nine ? 'These are all nine markets with long prices here.' : `All nine markets with long prices together: ${p1(nine[2] / 1e4)} a year with ${num(nine[0] / span)} trades. Fewer markets mean fewer trades.`}${n / span < 12 ? ' So few trades say little.' : ''}`;
      const mine = curve(c).map((v) => v * START); draw = { times: times(), series: [{ name: 'Your choice', short: 'Yours', values: mine, cls: 's1' }, ...(r === nine ? [] : [{ name: 'All nine', short: 'All nine', values: curve(nine[5]).map((v) => v * START), cls: 's0', dash: true }])] };
    }
    A.swap(el, `<h3>${esc(head)}</h3>${figs ? `<div class="pm-n">${figs}</div>` : ''}<div class="chart" id="pmCurve"${draw ? '' : ' hidden'}></div><p class="dim">${esc(say)}</p>`);
    if (draw) C.line($('#pmCurve'), { ...draw, height: innerWidth < 901 ? 190 : A.clamp(innerHeight - 640, 170, 270), left: 62, right: 74, ends: false, y: (v) => `$${num(v)}`, label: `What 5,000 dollars became: ${head}` });
    const n = l.length, s = $('#pmSave'); s.disabled = !n; s.textContent = !n ? 'Tick at least one market' : n === 1 ? `Use only ${L.nameOf(l[0])}` : all ? 'Use all 35 markets' : `Use these ${n} markets`; const o = running(); A.swap($('#pmShort'), n ? `${often(l) ? `${often(l).replace(/^a/, 'A')} in the test<span class="pm-sm">, ${all ? p1(b.grows) : p1(r[2] / 1e4)} a year, deepest fall −${all ? p1(b.fall) : `${(r[3] / 10).toFixed(1)}%`}</span>. ` : ''}${o ? `${o === 1 ? 'One open trade in another market runs to its end.' : `${o} open trades in other markets run to their end.`}` : ''}` : '');
    const f = favs(); $$('[data-set]', dlg()).forEach((x) => x.setAttribute('aria-pressed', x.dataset.set === 'all' ? all : is(f, pick)));
  }
  function groups() { const el = $('#pmGroups'), a = document.activeElement, key = a && el.contains(a) ? (a.dataset.m ? `[data-m="${CSS.escape(a.dataset.m)}"]` : `[data-g="${a.dataset.g}"]`) : ''; el.innerHTML = GROUPS.map(box).join(''); if (key) $(key, el).focus({ preventScroll: true }); }
  const paint = () => { groups(); side(); };
  function build(d) {
    d.innerHTML = `<div class="mr-in"><header class="mr-h"><div><h2 id="pmTitle" tabindex="-1">Which markets may it trade?</h2><p>The AI Pilot reads, studies and trades only what you tick.</p></div><div class="mr-n"><button type="button" class="tool" data-pm="shut" aria-label="Close">${A.ico('close')}</button></div></header>
      <div class="pm-b"><div><div class="seg wide pm-s" role="group" aria-label="Quick choice"><button type="button" data-set="favs">My favourites</button><button type="button" data-set="all">All 35</button></div><div id="pmGroups"></div></div><section id="pmTest" aria-live="polite" aria-label="How this choice did in the test"></section></div>
      <footer class="mr-f pm-f"><button type="button" class="btn sun" id="pmSave" data-pm="save"></button><p id="pmShort"></p></footer></div>`;
    d.addEventListener('click', (e) => {
      if (e.target === d) return d.close(); const b = e.target.closest('button'); if (!b) return; const x = b.dataset;
      if (x.m) { if (pick.has(x.m)) pick.delete(x.m); else pick.add(x.m); paint(); } else if (x.g) { const l = of(x.g), on = l.every((id) => pick.has(id)); for (const id of l) if (on) pick.delete(id); else pick.add(id); paint(); }
      else if (x.set) { const f = favs(); if (x.set === 'favs' && !f.length) return P.toast('None of your favourites is a market of the AI Pilot.'); pick = new Set(x.set === 'all' ? ALL : f); paint(); } else if (x.pm === 'shut') d.close(); else if (x.pm === 'save') save();
    });
    d.addEventListener('close', () => { C.hideTip(); if (from && from.isConnected) from.focus({ preventScroll: true }); from = null; });
    if (window.ResizeObserver) { let w = 0; new ResizeObserver(() => { const n = d.clientWidth; if (d.open && n && n !== w) { if (w) requestAnimationFrame(side); w = n; } }).observe(d); }
  }
  function save() {
    const l = ALL.filter((id) => pick.has(id)), was = L.mine(); if (!l.length) return; dlg().close(); if (is(was, pick)) return; A.bot.trades(l.length === ALL.length ? null : l);
    const open = running(); P.toast(`<b>The AI Pilot works with ${l.length === ALL.length ? 'all 35 markets' : l.length < 6 ? list(l).split(', ').map(esc).join(', ') : `${l.length} markets`} now.</b> ${!L.S || !L.W || L.due ? 'It reads them now.' : `It starts with them at its next study, ${A.full(L.next())}.`}${open ? ` ${open === 1 ? 'One open trade' : `${open} open trades`} in other markets ${open === 1 ? 'runs to its' : 'run to their'} end.` : ''}`, 'up low', 8000);
  }
  function open() { const d = dlg(); if (d.open) return; const a = document.activeElement; for (const x of $$('dialog[open]')) x.close(); from = a; if (!d.firstChild) build(d); pick = new Set(L.mine()); d.showModal(); paint(); $('.mr-in', d).scrollTop = 0; $('#pmTitle').focus({ preventScroll: true }); }
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-pilot-markets]'); if (b) { e.preventDefault(); open(); } });
  A.on('look', () => { if (dlg().open) paint(); });
  return { open, words, list, favs, often, rate, row, ALL };
})();
