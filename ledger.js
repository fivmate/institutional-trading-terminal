/**
 * Institutional Trading Terminal // Trade Ledger
 * What your own demo trades say: results, the balance, every day as a calendar (day_book.js), the best and worst hours, markets and models, every trade as a list,
 * your written plan (blueprint.js), a journal page for every finished trade, and five gauges that fill up only when real proof is
 * there. All numbers come from account.js.
 */
window.Ledger = (function () {
  'use strict';
  const A = window.App, C = window.Charts, P = window.Panels, F = window.Feeds, { $, $$, esc } = A, X = () => A.account;
  const put = A.swap, r2 = A.rText, sign = (v) => (v < 0 ? 'down' : v > 0 ? 'up' : ''), many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const EMPTIED = '<b>The page is empty again.</b> You can write it whenever you like.', FEELS = window.DemoAccount.FEELS, S = { who: 'all', way: 'all', m: 'all', more: 8, cut: 'markets', page: 0, jump: false, draft: {} }; let host = null; const q = (s) => $(s, host), open = () => host && !host.hidden;
  const name = (t) => { const m = F.market(X().idOf(t)); return m ? m.name : t.symbol || '?'; }, by = (t) => (window.DemoAccount.mine(t) ? 'You' : 'AI Pilot'), when = (t) => (t ? `${A.date(t)}, ${A.time(t)}` : '');

  function build(h) {
    h.innerHTML = `<header class="page-head"><h1>Trade Ledger</h1><p>Your demo trades, counted honestly: every fee is in, no bad day is left out.</p></header>
      <div class="cards"><section class="card" aria-label="Results"><div class="figs" id="ldFigs"></div><div class="chart gap-chart" id="ldCurve"></div></section>
      <section class="card" aria-labelledby="ld-d" id="ldDays"></section>
      <section class="card" aria-labelledby="ld-b" id="ldPlan"></section>
      <section class="card c7" aria-labelledby="ld-j"><h2 id="ld-j">Journal <small id="ldJn"></small></h2><div class="gap-chart" id="ldPage"></div></section>
      <section class="card c5" aria-label="What the journal says" id="ldFeel"></section>
      <section class="card" aria-labelledby="ld-p"><h2 id="ld-p">Ready for real money? <small id="ldReady"></small></h2><ol class="proof" id="ldTower"></ol><div class="next-up" id="ldNext"></div></section>
      <section class="card" aria-labelledby="ld-w" id="ldHour"><h2 id="ld-w">By New York hour <small>your own trades</small></h2><div class="chart gap-chart" id="ldHours"></div></section>
      <section class="card" aria-labelledby="ldCutName"><div class="with-btn"><h2 id="ldCutName">By market</h2><div class="seg" id="ldCut" role="group" aria-label="Group by">${[['markets', 'Market'], ['models', 'Model'], ['modes', 'Who'], ['feels', 'Feeling']].map(([k, n]) => `<button type="button" data-cut="${k}" aria-pressed="${k === S.cut}">${n}</button>`).join('')}</div></div><div id="ldGroups"></div></section>
      <section class="card" aria-labelledby="ld-t"><h2 id="ld-t">Every trade <small>click one to see why it was made and how it ended</small></h2><div class="filters" id="ldFilters"></div><div class="scroll" id="ldList"></div><p class="more" id="ldMore" hidden><button type="button" class="btn" data-l="more">Show more trades</button></p><p class="dim" id="ldBot" hidden></p></section>
      <section class="card" aria-labelledby="ld-f"><h2 id="ld-f">Keep it safe</h2><p class="say">Everything lives in this browser only. Save a file now and then, so a cleaned browser cannot delete your history.</p><div class="row act" id="ldTools"></div></section></div>`;
    h.addEventListener('click', async (e) => {
      const b = e.target.closest('button'); if (!b) return; const x = b.dataset;
      if (x.cut) { S.cut = x.cut; $$('#ldCut button', h).forEach((y) => y.setAttribute('aria-pressed', String(y.dataset.cut === S.cut))); groups(); }
      else if (x.l === 'more') { S.more += 20; list(); } else if (x.l === 'csv') { P.download(`demo-trades-${P.stamp()}.csv`, X().csv(), 'text/csv;charset=utf-8'); P.toast('The list is in your downloads. Excel can open it.'); }
      else if (x.l === 'save') P.saveBackup(); else if (x.l === 'open') P.openControl('data');
      else if (x.l === 'wipe') { const id = +$('#ldForm', host).dataset.id; delete S.draft[id]; S.page = id; if (X().journal(id, {})) P.toast(EMPTIED); paint(); toPage(); }
      else if (x.l === 'reset') { if (await P.resetAccount()) paint(); } else if (x.l === 'undo') { if (await P.bringBack()) paint(); }
      else if (x.close) shut(+x.close); else if (x.page) { S.page = +x.page; journal(); toPage(); }
    });
    h.addEventListener('submit', (e) => {
      const f = e.target.closest('#ldForm'); if (!f) return; e.preventDefault(); const id = +f.dataset.id, d = new FormData(f), j = { f: d.get('f'), n: d.get('n'), l: d.get('l') };
      const none = !j.f && !String(j.n).trim() && !String(j.l).trim(); if (none && !(X().list.find((y) => y.id === id) || {}).j) { P.toast('The page is still empty. One feeling or one sentence is enough.'); return; } S.page = 0; delete S.draft[id]; if (X().journal(id, j)) P.toast(none ? EMPTIED : '<b>Written down.</b> It stays with this trade.', none ? '' : 'up'); paint(); toPage();
    });
    /* the same feeling once more takes it back */
    h.addEventListener('click', (e) => { const r = e.target.closest('#ldForm input[name="f"]'); if (!r) return; const was = r.dataset.on; r.form.querySelectorAll('[data-on]').forEach((x) => delete x.dataset.on); if (was) { r.checked = false; r.dispatchEvent(new Event('input', { bubbles: true })); } else r.dataset.on = 1; });
    /* half-written pages survive a new trade, another page and another room */
    h.addEventListener('input', (e) => { const f = e.target.closest('#ldForm'); if (!f) return; const d = new FormData(f); S.page = +f.dataset.id; S.draft[S.page] = { f: d.get('f') || '', n: d.get('n'), l: d.get('l') }; });
    window.Blueprint.mount(q('#ldPlan')); window.DayBook.mount(q('#ldDays'));
    h.addEventListener('change', (e) => { const k = e.target.dataset.f; if (k) { S[k] = e.target.value; S.more = 8; list(); } });
  }
  const toPage = (id = '#ld-j') => { const el = q(id); if (el) scrollTo({ top: el.getBoundingClientRect().top + scrollY - (($('.top') || {}).offsetHeight || 0) - 24, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }); };
  document.addEventListener('click', (e) => { const l = e.target.closest('a[data-journal], a[data-blueprint], a[data-daybook]'); if (!l) return; const id = l.dataset.journal != null ? '#ld-j' : l.dataset.daybook != null ? '#ld-d' : '#ld-b'; S.page = +l.dataset.journal || 0; if (open()) { paint(); toPage(id); } else S.jump = id; });
  /* the journal page of one trade, from anywhere */
  function write(id) { S.page = id; if (open()) { paint(); toPage(); } else { S.jump = '#ld-j'; location.hash = '#ledger'; } }
  /* close or cancel at a fresh price of that market; the message about it comes from app.js, as everywhere */
  async function shut(id) {
    const t = X().list.find((y) => y.id === id); if (!t) return; const k = X().idOf(t); let v = { price: A.live.price, at: A.live.at };
    if (A.live.id !== k) { try { const q = await F.tick(k); v = { price: q.price, at: q.time }; } catch (_) { const q = F.quotes.get(k) || {}; v = { price: q.price || 0, at: q.at || q.time || 0 }; } }
    let r = X().close(id, v.price, v.at); if (r.wait) { await A.sweep(); r = X().close(id, v.price, v.at); } if (r.error) P.toast(esc(r.error), 'down'); paint();
  }

  /* big figures stay short: no cents above a thousand dollars */
  const cash = (v, sg) => { const a = Math.abs(v), s = v < 0 ? '−' : sg ? '+' : ''; return a >= 1e6 ? `${s}$${(a / 1e6).toFixed(2)}M` : a >= 1000 ? `${s}$${Math.round(a).toLocaleString('en-US')}` : A.usd(v, sg); };
  function figures(x) {
    const a = X(), eq = a.equity(), fig = (l, b, s, c = '') => `<div class="fig"><span>${l}</span><b${c ? ` class="${c}"` : ''}>${b}</b><small>${s}</small></div>`, live = a.list.filter(a.active).length;
    put(q('#ldFigs'), fig('Demo account', cash(eq), live ? `${many(live, 'trade')} open or waiting` : `Balance, nothing open`) + fig('Result of all trades', x.n ? cash(x.net, true) : '$0', x.n ? `${many(x.n, 'finished trade')}` : 'No finished trade yet', x.n ? sign(x.net) : '') + fig('Average trade', x.n ? r2(x.avgR) : '–', 'R is the money you risked', x.n ? sign(x.avgR) : '') + fig('Won', x.n ? `${Math.round(x.winRate * 100)}%` : '–', x.n ? (x.pf === Infinity ? 'No loss yet' : `$${x.pf.toFixed(2)} won for each $1 lost`) : 'Fees are always counted') + fig('Worst drop', x.n ? `−${(x.ddPct * 100).toFixed(1)}%` : '0%', x.n ? `${A.usd(x.dd)} from the top` : 'From the highest balance'));
  }
  function curve(x) {
    const el = q('#ldCurve'); if (x.n < 2) { put(el, '<p class="empty">After two finished trades your balance appears here as a line. Place a demo order on the <a href="#desk">Execution Desk</a> to begin.</p>'); return; } el._h = null;
    const c = x.curve, first = c[0].v; C.line(el, { times: c.map((p) => p.t), under: (box, svg, g) => window.Pictures.curve(box, svg, g, c.map((p) => p.v)), height: innerWidth < 700 ? 230 : 320, y: (v) => `$${Math.round(v).toLocaleString('en-US')}`, tipY: (v) => A.usd(v), x: A.full, clock: A.time, label: 'Your demo balance after every finished trade', series: [{ name: 'Your balance', short: 'Balance', values: c.map((p) => p.v), cls: 's1', area: true, from: first }], refs: [{ v: first, name: 'Start' }] });
  }

  /* ------------------------------------------------ the journal: every finished trade of yours gets a page */
  const pages = () => X().done().filter((t) => t.v === 5 && window.DemoAccount.mine(t)).sort((a, b) => b.closedAt - a.closedAt);
  /* where it went: the stop, the entry, both targets and the point where the trade ended, in steps of the risk */
  function path(t) {
    const r = X().rOf(t), risk = t.initRisk || Math.abs(t.entry - (t.initSL ?? t.sl)) || 1, s = t.side === 'BULL' ? 1 : -1, out = t.exitPrice ? (s * (t.exitPrice - t.entry)) / risk : r, t1 = t.plain ? 1 : (s * ((t.initTP ?? t.tp) - t.entry)) / risk, t2 = t.plain ? 1 : (s * ((t.tp2 ?? t.tp) - t.entry)) / risk, a = Math.min(-1, out) - 0.35, b = Math.max(t2, t1, out, 1) + 0.35, W = innerWidth < 620 ? 340 : 520, x = (v) => (((v - a) / (b - a)) * W).toFixed(1);
    const near = x(t2) - x(t1) < (+x(t2) > W - 26 ? 92 : 66), mark = (v, name, end) => `<path d="M${x(v)} 30v14"/><text x="${x(v)}" y="60"${end ? ` text-anchor="${end}"` : ''}>${name}</text>`;
    return `<svg class="jr-s" viewBox="0 0 ${W} 66" role="img" aria-label="Stop at −1R, ${t.plain ? 'no target' : `targets at ${t1.toFixed(1)}R and ${t2.toFixed(1)}R`}. The trade ended at ${out.toFixed(2)}R before fees."><path class="b" d="M0 37h${W}"/>${t.partialTaken ? `<path class="w p" d="M${x(0)} 37H${x(t1)}"/>` : ''}<path class="${out < 0 ? 'l' : 'w'}" d="M${x(0)} 37H${x(out)}"/>${mark(-1, 'Stop', 'middle')}${mark(0, 'Entry', 'middle')}${t.plain ? '' : mark(t1, Math.abs(t2 - t1) < 0.02 ? 'Target' : near ? 'Targets' : 'Target 1', 'middle')}${Math.abs(t2 - t1) < 0.02 ? '' : mark(t2, near ? '' : 'Target 2', +x(t2) > W - 26 ? 'end' : 'middle')}<path class="e" d="M${(+x(out) - 6.5).toFixed(1)} 11h13l-6.5 9zM${x(out)} 20v24"/></svg>`;
  }
  function journal() {
    const l = pages(), left = l.filter((t) => !t.j), t = l.find((y) => y.id === S.page) || left[0] || null, plan = window.Blueprint.plan(), look = plan && plan.look, we = [0, 6].includes(window.ICTEngine.ny(F.now()).wd);
    put(q('#ldJn'), !l.length ? '' : !left.length ? 'every page is written' : look === 'week' && !we ? `${many(left.length, 'page')} for the weekend` : look === 'twenty' && left.length < 20 ? `${left.length} of 20 trades until you look back` : `${many(left.length, 'page')} still empty`);
    const note = t && t.note, ok = t && t.followed !== false, late = t ? window.Blueprint.late(t) : '', el = q('#ldPage');
    const sheet = (j) => (!t ? `<p class="say">${l.length ? 'Every finished trade has its page. Click “Read” in the list below to open one again.' : 'After your first finished demo trade a page opens here. It asks how you felt, what made you nervous and what you learned.'}</p>` : `<div class="paper jr-p"><div class="jr-h"><h3>${esc(name(t))}, ${t.side === 'BULL' ? 'buy' : 'sell'}</h3><strong class="${t.pnl < 0 ? 'l' : 'w'}">${r2(X().rOf(t))}</strong><span>${when(t.openedAt)} to ${window.ICTEngine.nyDay(t.openedAt) === window.ICTEngine.nyDay(t.closedAt) ? A.time(t.closedAt) : when(t.closedAt)}</span><span>${A.usd(t.pnl || 0, true)}${t.lots ? `, ${t.lots.toFixed(2)} lots` : ''}</span></div>
      ${path(t)}<ul class="jr-k"><li class="${note ? '' : 'no'}">${A.ico(note ? 'check' : 'minus')}<span>${note ? `You wrote: ${esc(note)}` : 'You wrote no reason before this trade.'}</span></li><li class="${ok ? '' : 'no'}">${A.ico(ok ? 'check' : 'close')}<span>${ok ? 'Every check at the Order Desk was fine.' : 'You placed it against a check of the Order Desk.'}</span></li>${late ? `<li class="no">${A.ico('close')}<span>${esc(late)}</span></li>` : ''}</ul>
      <form id="ldForm" data-id="${t.id}"><fieldset><legend>How did you feel when you clicked?</legend><div class="jr-f">${Object.entries(FEELS).map(([k, n]) => `<label><input type="radio" name="f" value="${k}"${j.f === k ? ' checked data-on="1"' : ''} /><span>${n}</span></label>`).join('')}</div></fieldset>
      <label class="field"><span>What made you nervous while it was open?</span><textarea name="n" rows="2" maxlength="400">${esc(j.n || '')}</textarea></label><label class="field"><span>What did you learn, and what would you do differently?</span><textarea name="l" rows="2" maxlength="400">${esc(j.l || '')}</textarea></label>
      <div class="row"><button type="submit" class="btn dark">${t.j ? 'Save the change' : 'Write it down'}</button><button type="button" class="btn pale" data-story="demo:${t.id}">See the whole story</button>${t.j ? '<button type="button" class="btn pale" data-l="wipe">Empty the page</button>' : ''}</div></form></div>`), was = sheet((t && t.j) || {});
    if (el._h !== was) { el._h = was; el.innerHTML = t && S.draft[t.id] ? sheet(S.draft[t.id]) : was; }
    const w = l.filter((y) => y.j), g = Object.entries(X().stats(w).feels).sort((a, b) => b[1].r / b[1].n - a[1].r / a[1].n), top = Math.max(0.5, ...g.map(([, v]) => Math.abs(v.r / v.n)));
    put(q('#ldFeel'), (g.length ? `<h2>What a feeling costs</h2><div class="sig-list two-col">${g.map(([k, v]) => `<div class="sig"><span>${esc(k)}</span><div class="mid" aria-hidden="true"><u class="${v.r < 0 ? 'neg' : 'pos'}" style="width:${((Math.abs(v.r / v.n) / top) * 50).toFixed(1)}%"></u></div><b>${r2(v.r / v.n)}</b><small>on average, ${many(v.n, 'trade')}</small></div>`).join('')}</div><p class="dim gap-t">${w.length < 20 ? 'Under 20 pages this is only a hint.' : 'Trade less when the feeling at the bottom is there.'}</p>` : `<h2>What the pages are for</h2><p class="lead">After a bad week you will want to change everything. The pages tell you if the plan failed or only your patience.</p><blockquote class="bp-said"><p>“it will remind you that temporary losing streaks come and go”</p><cite>${esc(window.Library.title(547))}</cite></blockquote>`)
      + (w.length ? `<h3 class="gap-t">Last pages</h3><ul class="jr-l">${w.slice(0, 5).map((y) => `<li><button type="button" data-page="${y.id}"><b>${esc(name(y))}, ${A.date(y.closedAt)}</b><strong class="${sign(y.pnl)}">${r2(X().rOf(y))}</strong><span>${esc([FEELS[y.j.f], y.j.l || y.j.n].filter(Boolean).join('. '))}</span></button></li>`).join('')}</ul>` : ''));
  }

  /* five proofs, one gauge each: it fills up with the share that is done, and a check stands in it when the proof is there */
  function tower() {
    const l = X().readiness(), ok = l.filter((r) => r.ok).length; put(q('#ldReady'), ok === 5 ? 'all five proofs are there' : `${ok} of 5 proofs are there`);
    put(q('#ldTower'), l.map((r) => { const share = r.ok ? 1 : A.clamp(r.need ? r.have / r.need : 0, 0, 0.97); return `<li class="dial${r.ok ? ' ok' : ''}" style="--v:${share.toFixed(3)}"><span class="dial-f"><i></i><strong>${r.ok ? A.ico('check') : `${Math.round(share * 100)}%`}</strong></span><b>${esc(r.name)}</b><small>${esc(r.text)}${r.ok ? ', done' : ''}</small></li>`; }).join(''));
    const n = l.find((r) => !r.ok), TIP = { days: 'Time is part of the proof. A good week can be luck, three months are harder to fake.', trades: 'Under 40 trades a result says almost nothing.', edge: 'The average trade must earn at least a tenth of its risk after fees. If it does not, more money only loses faster.', drop: 'A drop under 10% on demo is a sign that the size is small enough to stay calm.', rules: 'A trade counts as “rules kept” when all checks in the Order Desk were fine.' };
    put(q('#ldNext'), n ? `<p><b>Next proof: ${esc(n.name)}.</b> ${TIP[n.id]}</p><p class="dim">Most people who day trade lose money. These gauges are here so that you find out with demo money which group you are in. Only trades made in this version count.</p>` : '<p><b>All five proofs are there.</b> It is still no promise, even 40 good trades can be luck.</p><p class="dim">Most people who day trade lose money, so if you go on, start with the smallest size your broker allows.</p>');
  }

  function hours(x) {
    const el = q('#ldHours'), own = x.hours.some((h) => h.n); q('#ldHour').hidden = !own; if (!own) return; const v = x.hours.map((h) => (h.n ? h.r / h.n : 0));
    C.bars(el, { cats: v.map((_, i) => i), catName: (i) => `${String(i).padStart(2, '0')}:00, ${many(x.hours[i].n, 'trade')}`, height: 220, every: innerWidth > 900 ? 1 : 3, catWidth: 26, y: (n) => (Math.abs(n) < 1e-6 ? '0' : r2(n)), label: 'Average result by the New York hour a trade was opened', series: [{ name: 'Average result', values: v, cls: 's1' }], tones: (n) => (n < 0 ? 'neg' : 'pos') });
  }
  const full = (k) => (F.market(k) || F.MARKETS.find((m) => m.short === k) || { name: k }).name;
  function groups(x = X().stats()) {
    put(q('#ldCutName'), { markets: 'By market', models: 'By model', modes: 'By who decided', feels: 'By feeling' }[S.cut]); const g = Object.entries(x[S.cut]).sort((a, b) => b[1].r - a[1].r), top = Math.max(1, ...g.map(([, v]) => Math.abs(v.r)));
    put(q('#ldGroups'), g.length ? `<div class="sig-list">${g.map(([k, v]) => `<div class="sig"><span>${esc(S.cut === 'markets' ? full(k) : k)}</span><div class="mid" aria-hidden="true"><u class="${v.r < 0 ? 'neg' : 'pos'}" style="width:${((Math.abs(v.r) / top) * 50).toFixed(1)}%"></u></div><b>${r2(v.r)}</b><small>${many(v.n, 'trade')}, ${Math.round((100 * v.w) / v.n)}% won</small></div>`).join('')}</div>` : `<p class="empty">${S.cut === 'feels' && x.n ? 'Write a page in the journal first.' : 'No finished trades yet.'}</p>`);
  }

  function list() {
    const a = X(), all = a.list, ms = [...new Set(all.map(name))].sort(), opt = (l, v) => l.map(([k, n]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(n)}</option>`).join(''), box = (k, label, l) => `<label class="field"><span>${label}</span><select data-f="${k}">${opt(l, S[k])}</select></label>`;
    put(q('#ldFilters'), box('m', 'Market', [['all', 'All markets'], ...ms.map((m) => [m, m])]) + box('who', 'Who', [['all', 'Both'], ['You', 'You'], ['AI Pilot', 'AI Pilot']]) + box('way', 'Result', [['all', 'All results'], ['open', 'Open or waiting'], ['won', 'Won'], ['lost', 'Lost']]));
    const l = all.filter((t) => (S.m === 'all' || name(t) === S.m) && (S.who === 'all' || by(t) === S.who) && (S.way === 'all' || (S.way === 'open' ? a.active(t) : !a.active(t) && t.status !== 'CANCELLED' && (S.way === 'won' ? t.pnl > 0 : t.pnl <= 0))));
    const how = (t) => (t.status === 'WAITING' ? 'Waiting' : a.active(t) ? 'Open' : t.status === 'CANCELLED' ? 'Cancelled' : /TP2/.test(t.status) ? 'Second target' : /^WIN/.test(t.status) ? 'First target' : /^FLAT/.test(t.status) ? 'Break even' : /^LOSS/.test(t.status) ? 'Stop' : /Its rule said/.test(t.note || '') ? 'By its rule' : 'Closed by hand');
    put(q('#ldList'), l.length ? `<table class="list t-list"><thead><tr><th>Opened</th><th>Market</th><th>Side</th><th>Model</th><th>Entry</th><th>Exit</th><th>Result</th><th><span class="sr">Actions</span></th></tr></thead><tbody>${l.slice(0, S.more).map((t) => { const m = F.market(a.idOf(t)), r = a.rOf(t), gone = t.status === 'CANCELLED', wait = t.status === 'WAITING'; return `<tr data-id="${t.id}" data-story="demo:${t.id}" tabindex="0"><td>${when(t.openedAt || t.placedAt)}</td><td>${esc(name(t))}<small>${by(t)}</small></td><td class="${t.side === 'BULL' ? 'up' : 'down'}">${t.side === 'BULL' ? 'Buy' : 'Sell'}${t.lots ? `<small>${t.lots.toFixed(2)} lots</small>` : ''}</td><td>${esc(t.model || (t.v === 5 ? '' : t.note) || '')}${t.note && t.v === 5 ? `<small title="${esc(t.note)}">${esc(t.note)}</small>` : ''}</td><td>${m ? A.price(t.entry, m) : t.entry}</td><td>${t.exitPrice ? (m ? A.price(t.exitPrice, m) : t.exitPrice) : ''}</td><td class="${gone || wait ? '' : sign(t.pnl)}">${gone || wait ? `<small>${how(t)}</small>` : `<b>${A.usd(t.pnl || 0, true)}</b><small>${r2(r)}, ${how(t).toLowerCase()}</small>`}</td><td><button type="button" class="btn small line" data-story="demo:${t.id}">Why?</button>${a.active(t) ? `<button type="button" class="btn small" data-close="${t.id}">${wait ? 'Cancel' : 'Close'}</button>` : t.v === 5 && by(t) === 'You' && !gone ? `<button type="button" class="btn small line" data-page="${t.id}">${t.j ? 'Read' : 'Write'}</button>` : ''}</td></tr>`; }).join('')}</tbody></table>` : `<p class="empty">${all.length ? 'No trade fits this filter.' : 'Your first demo trade will appear here.'}</p>`); q('#ldMore').hidden = l.length <= S.more;
    const lv = A.bot.level, say = q('#ldBot'); say.hidden = lv === 'trade' || S.who === 'You'; if (!say.hidden) put(say, (lv === 'watch' ? 'The AI Pilot only watches now, so it makes no trades. You can change that on the ' : 'The AI Pilot practises beside your account now, so its trades are not in this list. You can let it trade your demo account on the ') + '<a href="#lab">AI Pilot page</a>.');
  }
  function tools() { const a = X(); put(q('#ldTools'), `<button type="button" class="btn sun" data-l="save">${A.ico('down')}Save a backup file</button><button type="button" class="btn" data-l="open">${A.ico('up')}Open a backup file</button>${a.list.length ? `<button type="button" class="btn" data-l="csv">${A.ico('down')}Trades for Excel</button>` : ''}<button type="button" class="btn line" data-l="reset">Start a fresh account</button>${a.canUndoReset() ? '<button type="button" class="btn line" data-l="undo">Bring the old account back</button>' : ''}`); }
  function paint() { const x = X().stats(); figures(x); curve(x); window.DayBook.paint(); window.Blueprint.paint(); journal(); tower(); hours(x); groups(x); list(); tools(); }
  function page(h) { if (!host) { host = h; build(h); } paint(); if (S.jump) { const id = S.jump; S.jump = false; setTimeout(() => toPage(id), 60); } }
  A.on('blueprint', () => { if (open()) journal(); }); A.on('bot', () => { if (open()) list(); }); A.on('minute', () => { if (open()) tower(); });
  let wait = 0; A.on('account', (why) => { if (!open()) return; if (why === 'price') { if (!wait) wait = setTimeout(() => { wait = 0; if (open()) { figures(X().stats()); window.DayBook.paint(); list(); } }, 1500); } else paint(); });
  return { page, write };
})();
