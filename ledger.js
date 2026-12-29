/**
 * Institutional Trading Terminal // Trade Ledger
 * What your own demo trades say: results, the balance, every day as a calendar (day_book.js), the best and worst hours, markets and models, every trade as a list,
 * your written plan (blueprint.js), a journal page for every finished trade that writes itself and can be changed, and five gauges that fill up only when real proof is
 * there. All numbers come from account.js.
 */
window.Ledger = (function () {
  'use strict';
  const A = window.App, C = window.Charts, P = window.Panels, F = window.Feeds, { $, $$, esc } = A, X = () => A.account;
  const put = A.swap, r2 = A.rText, sign = (v) => (v < 0 ? 'down' : v > 0 ? 'up' : ''), many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const AGAIN = (id) => `<b>The terminal writes this page again.</b><br><a href="#ledger" data-jback="${id}">Bring my words back</a>`, FEELS = window.DemoAccount.FEELS, S = { who: 'all', way: 'all', m: 'all', more: 8, cut: 'markets', page: 0, jump: false, draft: {}, base: {}, edit: 0, back: {} }; let host = null; const q = (s) => $(s, host), open = () => host && !host.hidden;
  const name = (t) => { const m = F.market(X().idOf(t)); return m ? m.name : t.symbol || '?'; }, by = (t) => (window.DemoAccount.mine(t) ? 'You' : t.mode === 'ICT' ? 'ICT plan' : 'AI Pilot'), when = (t) => (t ? `${A.date(t)}, ${A.time(t)}` : '');

  function build(h) {
    h.innerHTML = `<header class="page-head"><h1>Trade Ledger</h1><p>Your demo trades, counted honestly: every fee is in, no bad day is left out.</p></header>
      <div class="cards"><section class="card" aria-label="Results"><div class="figs" id="ldFigs"></div><div class="chart gap-chart" id="ldCurve"></div></section>
      <section class="card" aria-labelledby="ld-d" id="ldDays"></section>
      <section class="card" aria-labelledby="ld-b" id="ldPlan"></section>
      <section class="card c7" aria-labelledby="ld-j"><div class="with-btn"><h2 id="ld-j">Journal <small id="ldJn"></small></h2><div class="jr-t" id="ldTurn" role="group" aria-label="Turn the pages"></div></div><div class="gap-chart" id="ldPage"></div></section>
      <section class="card c5" aria-label="What the journal says" id="ldFeel"></section>
      <section class="card" aria-labelledby="ld-p"><h2 id="ld-p">Ready for real money? <small id="ldReady"></small></h2><ol class="proof" id="ldTower"></ol><div class="next-up" id="ldNext"></div></section>
      <section class="card" aria-labelledby="ld-w" id="ldHour"><h2 id="ld-w">By New York hour <small>your own trades</small></h2><div class="chart gap-chart" id="ldHours"></div></section>
      <section class="card" aria-labelledby="ldCutName"><div class="with-btn"><h2 id="ldCutName">By market</h2><div class="seg" id="ldCut" role="group" aria-label="Group by">${[['markets', 'Market'], ['models', 'Model'], ['modes', 'Who'], ['feels', 'Feeling']].map(([k, n]) => `<button type="button" data-cut="${k}" aria-pressed="${k === S.cut}">${n}</button>`).join('')}</div></div><div id="ldGroups"></div></section>
      <section class="card" aria-labelledby="ld-t"><h2 id="ld-t">Every trade <small>click one to see why it was made and how it ended</small></h2><div class="filters" id="ldFilters"></div><div class="scroll" id="ldList"></div><p class="more" id="ldMore" hidden><button type="button" class="btn" data-l="more">Show more trades</button></p><p class="dim" id="ldBot" hidden></p></section>
      <section class="card" aria-labelledby="ld-f"><h2 id="ld-f">Keep it safe</h2><p class="say">Everything lives in this browser only. Save a file now and then, so a cleaned browser cannot delete your history.</p><div class="row act" id="ldTools"></div></section></div>`;
    h.addEventListener('click', async (e) => {
      const b = e.target.closest('button'); if (!b) return; const x = b.dataset;
      if (x.cut) { S.cut = x.cut; $$('#ldCut button', h).forEach((y) => y.setAttribute('aria-pressed', String(y.dataset.cut === S.cut))); groups(); }
      else if (x.l === 'more') { S.more += 20; list(); } else if (x.l === 'csv') { P.download(`demo-trades-${P.stamp()}.csv`, X().csv(forExcel), 'text/csv;charset=utf-8'); P.toast('The list is in your downloads. Excel can open it.'); }
      else if (x.l === 'save') P.saveBackup(); else if (x.l === 'open') P.openControl('data');
      else if (x.l === 'edit') { S.page = leafOf(b); S.edit = S.page; journal(); const a = q('#ldForm textarea'); if (a && matchMedia('(hover: hover)').matches) a.focus({ preventScroll: true }); }
      else if (x.l === 'shut') { const id = leafOf(b); S.page = id; delete S.draft[id]; delete S.base[id]; S.edit = 0; journal(); toEdit(); }
      else if (x.l === 'wipe') { /* what goes into the way back is the newest of your words: what you had typed, or else what was saved */
        const id = leafOf(b), t = X().list.find((y) => y.id === id), typed = S.draft[id] && S.base[id] ? ownOf(S.draft[id], S.base[id]) : null, was = typed && (typed.f || typed.n || typed.l || typed.w) ? typed : t && t.j ? { ...t.j } : null; S.page = id;
        if (X().journal(id, {})) { if (was) S.back[id] = was; delete S.draft[id]; delete S.base[id]; S.edit = 0; P.toast(AGAIN(id), '', 9000); } paint(); toPage(); toEdit(); }
      else if (x.l === 'back') { bringBack(leafOf(b)); toEdit(); }
      else if (x.turn) { const l = pages(), y = l[l.findIndex((z) => z.id === S.page) + +x.turn]; if (y) { S.edit = 0; S.page = y.id; journal(); } }
      else if (x.l === 'reset') { if (await P.resetAccount()) paint(); } else if (x.l === 'undo') { if (await P.bringBack()) paint(); }
      else if (x.close) shut(+x.close); else if (x.page) { S.edit = 0; S.page = +x.page; journal(); toPage(); }
    });
    h.addEventListener('submit', (e) => {
      const f = e.target.closest('#ldForm'); if (!f) return; e.preventDefault(); const id = +f.dataset.id, t = X().list.find((y) => y.id === id); if (!t) return; const d = new FormData(f), j = ownOf({ f: d.get('f'), n: d.get('n'), l: d.get('l'), w: d.get('w') }, S.base[id] || plain(auto(t)));
      const none = !j.f && !j.n && !j.l && !j.w, was = t.j ? { ...t.j } : null, done = () => { S.edit = 0; delete S.draft[id]; delete S.base[id]; }; S.page = id;
      /* what you typed leaves the form only when it is really kept */
      if (none && !was) { done(); P.toast('Nothing was changed. The page stays as the terminal wrote it.'); } else if (X().journal(id, j)) { done(); if (none) S.back[id] = was; else delete S.back[id]; P.toast(none ? AGAIN(id) : '<b>Written down.</b> Your words stay with this trade.', none ? '' : 'up', none ? 9000 : undefined); } else P.toast('<b>Not saved.</b> This trade is no longer in the account.'); paint(); toPage(); toEdit();
    });
    /* the same feeling once more takes it back */
    h.addEventListener('click', (e) => { const r = e.target.closest('#ldForm input[name="f"]'); if (!r) return; const was = r.dataset.on; r.form.querySelectorAll('[data-on]').forEach((x) => delete x.dataset.on); if (was) { r.checked = false; r.dispatchEvent(new Event('input', { bubbles: true })); } else r.dataset.on = 1; });
    /* half-written pages survive a new trade, another page and another room */
    h.addEventListener('input', (e) => { const f = e.target.closest('#ldForm'); if (!f) return; const d = new FormData(f); S.page = +f.dataset.id; S.draft[S.page] = { f: d.get('f') || '', n: d.get('n'), l: d.get('l'), w: d.get('w') }; if (e.target.tagName === 'TEXTAREA') fit(e.target); });
    window.Blueprint.mount(q('#ldPlan')); window.DayBook.mount(q('#ldDays')); if ('IntersectionObserver' in window) new IntersectionObserver((l) => { if (l.some((e) => e.isIntersecting)) seen(); }, { threshold: [0.15, 0.5] }).observe(q('#ldPage'));
    h.addEventListener('change', (e) => { const k = e.target.dataset.f; if (k) { S[k] = e.target.value; S.more = 8; list(); } });
  }
  const toPage = (id = '#ld-j') => { const el = q(id); if (el) scrollTo({ top: el.getBoundingClientRect().top + scrollY - (($('.top') || {}).offsetHeight || 0) - 24, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }); };
  document.addEventListener('click', (e) => { const l = e.target.closest('a[data-journal], a[data-blueprint], a[data-daybook]'); if (!l) return; const id = l.dataset.journal != null ? '#ld-j' : l.dataset.daybook != null ? '#ld-d' : '#ld-b'; if (l.dataset.journal != null) { S.page = +l.dataset.journal || 0; S.edit = 0; } if (open()) { paint(); toPage(id); } else S.jump = id; });
  /* your own words, after the page went back to the terminal by mistake */
  document.addEventListener('click', (e) => { const l = e.target.closest('a[data-jback]'); if (!l) return; e.preventDefault(); if (bringBack(+l.dataset.jback) && !open()) { S.jump = '#ld-j'; location.hash = '#ledger'; } });
  /* the journal page of one trade, from anywhere */
  function write(id) { S.page = id; S.edit = 0; if (open()) { paint(); toPage(); } else { S.jump = '#ld-j'; location.hash = '#ledger'; } }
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

  /* ------------------------------------------------ the journal: every finished trade of yours gets a page, and the page writes itself.
     The terminal's words come from the facts of the trade (trade_story.js). Where you wrote something yourself, your words stand in their place */
  /* a page is new until it stood on the screen or got words of yours. Trades that ended before the journal began to write itself are history, not homework:
     only what ended in the last day before that, or later, waits as new (the moment is kept, so it travels with the backup file) */
  const SINCE = (() => { let v = +A.read('ict_v5_pages', 0); if (!(v > 0)) { v = Date.now() - 864e5; A.write('ict_v5_pages', v); } return v; })();
  const pages = () => X().done().filter((t) => t.v === 5 && window.DemoAccount.mine(t)).sort((a, b) => b.closedAt - a.closedAt), unread = (t) => !t.j && !t.jr && t.closedAt > SINCE;
  const T = () => window.TradeStory, NONE = { why: [], went: '', learn: '', f: '', from: '' }, tidy = (v) => String(v || '').replace(/\s+/g, ' ').trim(), lines = (v) => String(v || '').split(/\r?\n/).map(tidy).filter(Boolean), logic = (a) => a.why.map(([k, v]) => `${k}: ${v}`).join('\n'), HOLD = 2500;
  /* a page that cannot be written (a damaged trade from a foreign file) stays empty and takes nothing else of the Ledger with it */
  const auto = (t) => { try { return (T() && T().page(t)) || NONE; } catch (e) { console.error('[journal page]', e); return NONE; } }, plain = (a) => ({ f: a.f, n: a.went, l: a.learn, w: logic(a) });
  /* the words of a page: yours where you wrote, the terminal's everywhere else. f 'none' means you took the terminal's word for the feeling away (pick is what the form shows as chosen).
     old: a note from before the page wrote itself answered another question, what made you nervous. It keeps that name and stands beside the terminal's facts */
  function words(t, a = auto(t)) { const j = t.j || {}, old = !!t.j && !t.jr && !!j.n; return { a, f: j.f === 'none' ? '' : j.f || a.f, pick: j.f || a.f, n: (old ? '' : j.n) || a.went, l: j.l || a.learn, w: j.w || logic(a), old: old ? j.n : '', own: { f: !!j.f, n: !old && !!j.n, l: !!j.l, w: !!j.w } }; }
  /* the word for how a trade was clicked: yours if you chose one, otherwise read from what you did. A finished trade keeps it.
     "Afraid" is read only from a win that was closed early, so every trade with that reading is a win. In the numbers it would look like the best feeling of all, so there only an "Afraid" of your own counts */
  const FELT = new Map(), felt = (t) => { if (t.j && t.j.f) return t.j.f === 'none' ? '' : t.j.f; const k = `${t.id}|${t.closedAt}`; if (!FELT.has(k) && T()) { let f = ''; try { f = T().felt(t); } catch (_) { /* no word */ } FELT.set(k, f === 'fear' ? '' : f); } return FELT.get(k) || ''; };
  function feels(l = pages()) { const o = {}; for (const t of l) { const k = FEELS[felt(t)]; if (!k) continue; const v = o[k] || (o[k] = { n: 0, r: 0, w: 0 }), r = X().rOf(t); v.n++; v.r += r; if (r > 0.02) v.w++; } return o; }
  /* the Excel file gets the page as it stands, and says which parts are your own words */
  const forExcel = (t) => { if (t.v !== 5 || !window.DemoAccount.mine(t) || !t.closedAt || X().active(t) || t.status === 'CANCELLED') return null; const w = words(t); return { f: FEELS[w.f] || '', n: [w.n, w.old && `Nervous about: ${w.old}`].filter(Boolean).join(' '), l: w.l, w: w.w, own: [w.own.f && w.f && 'feeling', (w.own.n || w.old) && 'how it went', w.own.l && 'learned', w.own.w && 'logic'].filter(Boolean).join(', ') }; };
  /* the way of the price while the trade was open and after it: read from the candles once and kept with the trade. Until enough candles have come afterwards, it is read again now and then */
  const most = (w) => (w[5] >= 1440 ? 16 : 26), settled = (t) => Array.isArray(t.jw) && (t.jw[4] >= most(t.jw) || F.now() - t.closedAt > most(t.jw) * t.jw[5] * 6e4 * 1.6 + 3 * 864e5), tried = new Map();
  /* due: its candles may be asked for now. Not again within ten minutes, and an old trade only once a visit */
  const due = (t) => { if (!T() || settled(t)) return false; const last = tried.get(t.id) || 0; return !(last && (F.now() - t.closedAt > 3 * 864e5 || Date.now() - last < 6e5)); };
  function candles(t, rank = 1) { if (!due(t)) return null; tried.set(t.id, Date.now()); return T().way(t, rank).then((w) => !!w && X().paged(t.id, { way: w }), () => false); }
  /* pages you have not opened yet get their candles ahead, one after another and behind the open chart, so a page is whole when you turn to it */
  let chain = 0;
  function readAhead(l) { const me = ++chain, todo = [...new Set(l)].filter((t) => t && due(t)).slice(0, 6), next = () => { if (me !== chain) return; const t = todo.shift(), job = t && candles(t, 2); if (job) job.then(() => setTimeout(next, 500)); else if (t) next(); }; setTimeout(next, 700); }
  /* a page counts as read when it stood on the screen for a moment */
  let view = { key: '', at: 0, w: null, near: new Map() }, eye = 0;
  function seen() { clearTimeout(eye); eye = setTimeout(() => { const el = q('#ldPage'), t = X().list.find((y) => y.id === S.page); if (!el || !t || !unread(t) || !open() || document.hidden || S.edit) return; const r = el.getBoundingClientRect(), vis = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0); if (vis > Math.min(r.height, innerHeight) * 0.4) X().paged(t.id, { read: true }); }, 1500); }
  const fit = (a) => { a.style.height = 'auto'; a.style.height = `${a.scrollHeight + 2}px`; };
  /* the page a button belongs to is the one it stands on. After a page was drawn again its buttons are new ones, so the keyboard is put back on the first of them.
     And your own words of a page that went back to the terminal are kept for this visit, page by page, until you bring them back or write new ones */
  const leafOf = (b) => { const p = b && b.closest('[data-leaf]'); return (p && +p.dataset.leaf) || S.page; }, toEdit = () => { const b = q('#ldPage [data-l="edit"]'); if (b) b.focus({ preventScroll: true }); };
  /* your part of a filled form: only what differs from the words the terminal had put there. A feeling you clicked away to "None of these" counts only where the terminal had read one */
  function ownOf(d, b) { const same = (x, y) => lines(x).join('\n') === lines(y).join('\n'), j = { f: d.f || '', n: tidy(d.n), l: tidy(d.l), w: lines(d.w).join('\n') }; if (j.f === b.f || (j.f === 'none' && !b.f)) j.f = ''; for (const k of ['n', 'l', 'w']) if (same(j[k], b[k])) j[k] = ''; return j; }
  function bringBack(id) { const j = S.back[id]; delete S.back[id]; if (!j || !X().journal(id, j)) return false; S.page = id; S.edit = 0; P.toast('<b>Your words are back.</b>', 'up'); if (open()) { paint(); toPage(); } return true; }
  /* where it went: the stop, the entry, both targets and the point where the trade ended, in steps of the risk */
  function path(t) {
    const r = X().rOf(t), risk = t.initRisk || Math.abs(t.entry - (t.initSL ?? t.sl)) || 1, s = t.side === 'BULL' ? 1 : -1, out = t.exitPrice ? (s * (t.exitPrice - t.entry)) / risk : r, t1 = t.plain ? 1 : (s * ((t.initTP ?? t.tp) - t.entry)) / risk, t2 = t.plain ? 1 : (s * ((t.tp2 ?? t.tp) - t.entry)) / risk, a = Math.min(-1, out) - 0.35, b = Math.max(t2, t1, out, 1) + 0.35, W = innerWidth < 620 ? 340 : 520, x = (v) => (((v - a) / (b - a)) * W).toFixed(1);
    const near = x(t2) - x(t1) < (+x(t2) > W - 26 ? 92 : 66), mark = (v, name, end) => `<path d="M${x(v)} 30v14"/><text x="${x(v)}" y="60"${end ? ` text-anchor="${end}"` : ''}>${name}</text>`;
    return `<svg class="jr-s" viewBox="0 0 ${W} 66" role="img" aria-label="Stop at −1R, ${t.plain ? 'no target' : `targets at ${t1.toFixed(1)}R and ${t2.toFixed(1)}R`}. The trade ended at ${out.toFixed(2)}R before fees."><path class="b" d="M0 37h${W}"/>${t.partialTaken ? `<path class="w p" d="M${x(0)} 37H${x(t1)}"/>` : ''}<path class="${out < 0 ? 'l' : 'w'}" d="M${x(0)} 37H${x(out)}"/>${mark(-1, 'Stop', 'middle')}${mark(0, 'Entry', 'middle')}${t.plain ? '' : mark(t1, t.own ? 'Half out' : Math.abs(t2 - t1) < 0.02 ? 'Target' : near ? 'Targets' : 'Target 1', 'middle')}${Math.abs(t2 - t1) < 0.02 ? '' : mark(t2, near ? '' : 'Target 2', +x(t2) > W - 26 ? 'end' : 'middle')}<path class="e" d="M${(+x(out) - 6.5).toFixed(1)} 11h13l-6.5 9zM${x(out)} 20v24"/></svg>`;
  }
  const head = (t) => `<div class="jr-h"><h3>${esc(name(t))}, ${t.side === 'BULL' ? 'buy' : 'sell'}</h3><strong class="${t.pnl < 0 ? 'l' : 'w'}">${r2(X().rOf(t))}</strong><span>${when(t.openedAt)} to ${window.ICTEngine.nyDay(t.openedAt) === window.ICTEngine.nyDay(t.closedAt) ? A.time(t.closedAt) : when(t.closedAt)}</span><span>${A.usd(t.pnl || 0, true)}${t.lots ? `, ${t.lots.toFixed(2)} lots` : ''}</span></div>${path(t)}`;
  /* the page as it is read. A line of the logic that begins with a name and a colon gets that name in front */
  const part = (title, mine, body) => `<div class="jr-q"><h4>${title}${mine ? ` <small>${mine}</small>` : ''}</h4>${body}</div>`, row = (x) => { const m = /^([A-Z][A-Za-z ]{1,13}):\s+(.+)$/.exec(x); return `<div>${m ? `<dt>${esc(m[1])}</dt>` : '<dt class="sr">Note</dt>'}<dd>${esc(m ? m[2] : x)}</dd></div>`; }, YOURS = 'your words';
  /* a page with words that were typed and not saved says so, and one that went back to the terminal offers your words again */
  const sheet = (t, w) => `<div class="paper jr-p" data-leaf="${t.id}">${head(t)}<div class="jr-w">${part('Why this trade', w.own.w && YOURS, `<dl class="jr-y">${lines(w.w).map(row).join('')}</dl>`)}${w.n ? part('How it went', w.own.n && YOURS, `<p>${esc(w.n)}</p>`) : ''}${w.old ? part('What made you nervous', YOURS, `<p>${esc(w.old)}</p>`) : ''}${w.l ? part('What to take from it', w.own.l && YOURS, `<p>${esc(w.l)}</p>`) : ''}${w.f ? part('How it felt', w.own.f && 'your word', `<p class="jr-m"><b>${FEELS[w.f]}</b> ${w.own.f || !w.a.from ? '' : `<span>read from what you did: ${esc(w.a.from)}</span>`}</p>`) : ''}</div>
      ${S.draft[t.id] ? '<p class="jr-d">You changed words on this page and did not save them yet.</p>' : ''}<div class="row"><button type="button" class="btn dark" data-l="edit">${S.draft[t.id] ? 'Go on writing' : 'Edit this page'}</button><button type="button" class="btn pale" data-story="demo:${t.id}">See the whole story</button>${t.j ? '<button type="button" class="btn pale" data-l="wipe">Let the terminal write it again</button>' : S.back[t.id] ? '<button type="button" class="btn pale" data-l="back">Bring my words back</button>' : ''}</div></div>`;
  /* the same page, open for your own words. What you leave as it is stays the terminal's */
  const form = (t, d) => `<div class="paper jr-p" data-leaf="${t.id}">${head(t)}<form id="ldForm" data-id="${t.id}"><label class="field"><span>Why this trade: the entry, the stop, the target, and what spoke against it</span><textarea name="w" rows="6" maxlength="9000">${esc(d.w || '')}</textarea></label>
      <label class="field"><span>How it went, and what made you nervous while it was open</span><textarea name="n" rows="3" maxlength="2000">${esc(d.n || '')}</textarea></label><label class="field"><span>What did you learn, and what would you do differently?</span><textarea name="l" rows="3" maxlength="2000">${esc(d.l || '')}</textarea></label>
      <fieldset><legend>How did you feel in this trade?</legend><div class="jr-f">${[...Object.entries(FEELS), ['none', 'None of these']].map(([k, n]) => `<label><input type="radio" name="f" value="${k}"${d.f === k ? ' checked data-on="1"' : ''} /><span>${n}</span></label>`).join('')}</div></fieldset>
      <div class="row"><button type="submit" class="btn dark">Save my words</button><button type="button" class="btn pale" data-l="shut">Leave it as it was</button>${t.j ? '<button type="button" class="btn pale" data-l="wipe">Let the terminal write it again</button>' : ''}</div></form></div>`;
  function journal() {
    const l = pages(), left = l.filter(unread), t = l.find((y) => y.id === S.page) || left[0] || l[0] || null, plan = window.Blueprint.plan(), look = plan && plan.look, we = [0, 6].includes(window.ICTEngine.ny(F.now()).wd), el = q('#ldPage'), i = t ? l.indexOf(t) : -1; if (S.edit && !l.some((y) => y.id === S.edit)) S.edit = 0; const writing = !!t && S.edit === t.id; if (t) S.page = t.id;
    put(q('#ldJn'), !l.length ? '' : !left.length ? 'every page is read' : look === 'week' && !we ? `${many(left.length, 'page')} for the weekend` : look === 'twenty' && left.length < 20 ? `${left.length} of 20 trades until you look back` : many(left.length, 'new page'));
    put(q('#ldTurn'), l.length > 1 ? `<button type="button" class="tool small" data-turn="1" aria-label="The page before"${l[i + 1] ? '' : ' disabled'}>${A.ico('chev')}</button><small role="status">Page ${l.length - i} of ${l.length}</small><button type="button" class="tool small" data-turn="-1" aria-label="The page after"${l[i - 1] ? '' : ' disabled'}>${A.ico('chev')}</button>` : '');
    if (t) {
      /* a page that has been on the screen for more than a moment does not change under your eyes: what the candles say later is kept, and shown at the next look */
      const key = `${t.id}|${t.j ? t.j.at : 0}|${writing ? 1 : 0}`;
      if (view.key !== key) { view = { key, at: Date.now(), w: null, near: new Map() }; if (!writing) { candles(t); readAhead([l[i + 1], l[i - 1], ...l]); } seen(); }
      if (!view.w || Date.now() - view.at < HOLD) { view.w = words(t); view.near = new Map(l.slice(0, 5).map((y) => [y.id, y === t ? view.w : words(y)])); }
    }
    const f = el.querySelector('#ldForm');
    if (!(writing && f && +f.dataset.id === t.id)) { /* while you write, nothing is drawn again */
      let html = '<p class="say">After your first finished demo trade a page writes itself here: why you went in, where the stop and the target stood, how it went and what to take from it. You can change every word.</p>';
      if (writing) { if (!S.draft[t.id]) S.base[t.id] = plain(view.w.a); html = form(t, S.draft[t.id] || { f: view.w.pick, n: [view.w.n, view.w.old].filter(Boolean).join(' '), l: view.w.l, w: view.w.w }); } else if (t) html = sheet(t, view.w);
      if (el._h !== html) { el._h = html; el.innerHTML = html; if (writing) $$('textarea', el).forEach(fit); }
    }
    const g = Object.entries(feels(l)).sort((a, b) => b[1].r / b[1].n - a[1].r / a[1].n), top = Math.max(0.5, ...g.map(([, v]) => Math.abs(v.r / v.n))), n = g.reduce((a, [, v]) => a + v.n, 0);
    put(q('#ldFeel'), (g.length ? `<h2>What a feeling costs</h2><div class="sig-list two-col">${g.map(([k, v]) => `<div class="sig"><span>${esc(k)}</span><div class="mid" aria-hidden="true"><u class="${v.r < 0 ? 'neg' : 'pos'}" style="width:${((Math.abs(v.r / v.n) / top) * 50).toFixed(1)}%"></u></div><b>${r2(v.r / v.n)}</b><small>on average, ${many(v.n, 'trade')}</small></div>`).join('')}</div><p class="dim gap-t">${n < 20 ? 'Under 20 pages this is only a hint.' : 'Trade less when the feeling at the bottom is there.'} The word is read from what you did, until you choose one yourself.</p>` : `<h2>What the pages are for</h2><p class="lead">After a bad week you will want to change everything. The pages tell you if the plan failed or only your patience.</p><blockquote class="bp-said"><p>“it will remind you that temporary losing streaks come and go”</p><cite>${esc(window.Library.title(547))}</cite></blockquote>`)
      + (l.length ? `<h3 class="gap-t">Last pages</h3><ul class="jr-l">${l.slice(0, 5).map((y) => { const w = view.near.get(y.id) || words(y); return `<li><button type="button" data-page="${y.id}"${unread(y) ? ' class="new"' : ''}${y === t ? ' aria-current="true"' : ''}><b>${esc(name(y))}, ${A.date(y.closedAt)}${unread(y) ? '<i class="sr">, not read yet</i>' : ''}</b><strong class="${sign(y.pnl)}">${r2(X().rOf(y))}</strong><span>${esc([FEELS[w.f], w.l || w.n].filter(Boolean).join('. '))}</span></button></li>`; }).join('')}</ul><p class="dim">Every page writes itself from the facts of its trade. Edit one, and your words stand in their place.</p>` : ''));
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
    x.feels = feels(); put(q('#ldCutName'), { markets: 'By market', models: 'By model', modes: 'By who decided', feels: 'By feeling' }[S.cut]); const g = Object.entries(x[S.cut]).sort((a, b) => b[1].r - a[1].r), top = Math.max(1, ...g.map(([, v]) => Math.abs(v.r)));
    put(q('#ldGroups'), g.length ? `<div class="sig-list">${g.map(([k, v]) => `<div class="sig"><span>${esc(S.cut === 'markets' ? full(k) : k)}</span><div class="mid" aria-hidden="true"><u class="${v.r < 0 ? 'neg' : 'pos'}" style="width:${((Math.abs(v.r) / top) * 50).toFixed(1)}%"></u></div><b>${r2(v.r)}</b><small>${many(v.n, 'trade')}, ${Math.round((100 * v.w) / v.n)}% won</small></div>`).join('')}</div>` : `<p class="empty">${S.cut === 'feels' && x.n ? 'No page has a word for the feeling yet.' : 'No finished trades yet.'}</p>`);
  }

  function list() {
    const a = X(), all = a.list, ms = [...new Set(all.map(name))].sort(), opt = (l, v) => l.map(([k, n]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(n)}</option>`).join(''), box = (k, label, l) => `<label class="field"><span>${label}</span><select data-f="${k}">${opt(l, S[k])}</select></label>`;
    put(q('#ldFilters'), box('m', 'Market', [['all', 'All markets'], ...ms.map((m) => [m, m])]) + box('who', 'Who', [['all', 'All'], ['You', 'You'], ['AI Pilot', 'AI Pilot'], ['ICT plan', 'ICT plan']]) + box('way', 'Result', [['all', 'All results'], ['open', 'Open or waiting'], ['won', 'Won'], ['lost', 'Lost']]));
    const l = all.filter((t) => (S.m === 'all' || name(t) === S.m) && (S.who === 'all' || by(t) === S.who) && (S.way === 'all' || (S.way === 'open' ? a.active(t) : !a.active(t) && t.status !== 'CANCELLED' && (S.way === 'won' ? t.pnl > 0 : t.pnl <= 0))));
    const how = (t) => (t.status === 'WAITING' ? 'Waiting' : a.active(t) ? 'Open' : t.status === 'CANCELLED' ? 'Cancelled' : /^CLOCK/.test(t.status) ? 'At its hour' : t.own && /^WIN \(\d+%, stop\)/.test(t.status) ? 'Half at the target, then the stop' : /TP2/.test(t.status) ? 'Second target' : /^WIN/.test(t.status) ? 'First target' : /^FLAT/.test(t.status) ? 'Break even' : /^LOSS/.test(t.status) ? 'Stop' : /Its rule said/.test(t.note || '') ? 'By its rule' : 'Closed by hand');
    put(q('#ldList'), l.length ? `<table class="list t-list"><thead><tr><th>Opened</th><th>Market</th><th>Side</th><th>Model</th><th>Entry</th><th>Exit</th><th>Result</th><th><span class="sr">Actions</span></th></tr></thead><tbody>${l.slice(0, S.more).map((t) => { const m = F.market(a.idOf(t)), r = a.rOf(t), gone = t.status === 'CANCELLED', wait = t.status === 'WAITING'; return `<tr data-id="${t.id}" data-story="demo:${t.id}" tabindex="0"><td>${when(t.openedAt || t.placedAt)}</td><td>${esc(name(t))}<small>${by(t)}</small></td><td class="${t.side === 'BULL' ? 'up' : 'down'}">${t.side === 'BULL' ? 'Buy' : 'Sell'}${t.lots ? `<small>${t.lots.toFixed(2)} lots</small>` : ''}</td><td>${esc(t.model || (t.v === 5 ? '' : t.note) || '')}${t.note && t.v === 5 ? `<small title="${esc(t.note)}">${esc(t.note)}</small>` : ''}</td><td>${m ? A.price(t.entry, m) : t.entry}</td><td>${t.exitPrice ? (m ? A.price(t.exitPrice, m) : t.exitPrice) : ''}</td><td class="${gone || wait ? '' : sign(t.pnl)}">${gone || wait ? `<small>${how(t)}</small>` : `<b>${A.usd(t.pnl || 0, true)}</b><small>${r2(r)}, ${how(t).toLowerCase()}</small>`}</td><td><button type="button" class="btn small line" data-story="demo:${t.id}">Why?</button>${a.active(t) ? `<button type="button" class="btn small" data-close="${t.id}">${wait ? 'Cancel' : 'Close'}</button>` : t.v === 5 && by(t) === 'You' && !gone ? `<button type="button" class="btn small line" data-page="${t.id}">Read</button>` : ''}</td></tr>`; }).join('')}</tbody></table>` : `<p class="empty">${all.length ? 'No trade fits this filter.' : 'Your first demo trade will appear here.'}</p>`); q('#ldMore').hidden = l.length <= S.more;
    const lv = A.bot.level, say = q('#ldBot'); say.hidden = lv === 'trade' || S.who === 'You'; if (!say.hidden) put(say, (S.who === 'ICT plan' ? 'The ICT plan places its trades here only while the AI Pilot may trade your demo account. You can choose that on the ' : lv === 'watch' ? 'The AI Pilot only watches now, so it makes no trades. You can change that on the ' : 'The AI Pilot practises beside your account now, so its trades are not in this list. You can let it trade your demo account on the ') + '<a href="#lab">AI Pilot page</a>.');
  }
  function tools() { const a = X(); put(q('#ldTools'), `<button type="button" class="btn sun" data-l="save">${A.ico('down')}Save a backup file</button><button type="button" class="btn" data-l="open">${A.ico('up')}Open a backup file</button>${a.list.length ? `<button type="button" class="btn" data-l="csv">${A.ico('down')}Trades for Excel</button>` : ''}<button type="button" class="btn line" data-l="reset">Start a fresh account</button>${a.canUndoReset() ? '<button type="button" class="btn line" data-l="undo">Bring the old account back</button>' : ''}`); }
  function paint() { const x = X().stats(); figures(x); curve(x); window.DayBook.paint(); window.Blueprint.paint(); journal(); tower(); hours(x); groups(x); list(); tools(); }
  function page(h) { if (!host) { host = h; build(h); } if (!S.jump && !S.edit) S.page = 0; view.key = ''; paint(); if (S.jump) { const id = S.jump; S.jump = false; setTimeout(() => toPage(id), 60); } }
  A.on('blueprint', () => { FELT.clear(); if (open()) { view.key = ''; journal(); } });
  /* a trade of yours has just ended: its candles are read in the background, so the page is whole when you look */
  A.on('trade', ({ type, trade: t }) => { if (!['stop', 'close', 'tp2', 'clock'].includes(type) || !t || t.v !== 5 || !window.DemoAccount.mine(t)) return; setTimeout(() => { const y = X().list.find((z) => z.id === t.id); if (y && y.closedAt && !X().active(y) && y.status !== 'CANCELLED') candles(y); }, 5000); }); A.on('bot', () => { if (open()) list(); }); A.on('minute', () => { if (open()) tower(); });
  let wait = 0; A.on('account', (why) => { if (!open()) return; if (why === 'price') { if (!wait) wait = setTimeout(() => { wait = 0; if (open()) { figures(X().stats()); window.DayBook.paint(); list(); } }, 1500); } else paint(); });
  /* what the journal keeps with a trade (a page was read, its candles were read) concerns the journal alone */
  A.on('journal', () => { if (open()) journal(); });
  /* soon after the start the newest pages get their candles, so they are whole before the Ledger is opened */
  setTimeout(() => { try { if (!open()) readAhead(pages()); } catch (_) { /* no account yet */ } }, 9000);
  return { page, write };
})();
