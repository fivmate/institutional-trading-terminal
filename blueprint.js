/**
 * Institutional Trading Terminal // Your plan
 * The written plan the lessons ask for before the first trade. One question at a time, and every answer fills one line of the plate.
 * Once signed, every demo order is compared with it: an order outside the plan is marked in the ledger, and chart signals outside the plan are not followed.
 * Some answers are settings of the terminal too (risk, profit taking, how strict a setup must be). An answer here sets them there.
 */
window.Blueprint = (function () {
  'use strict';
  const A = window.App, F = window.Feeds, E = window.ICTEngine, P = window.Panels, { $, esc, ico } = A, KEY = 'ict_v5_blueprint', DAY = 864e5;
  const my = { a: {}, seal: null, at: 0, was: {}, ...A.read(KEY, {}) }, old = [my.a, my.seal].forEach((a) => { if (a && a.setup === 'target') { a.setup = 'six'; if (a === my.a) delete my.was.setup; } }) /* the six rules have their target now */, keep = () => A.write(KEY, my), copy = (o) => JSON.parse(JSON.stringify(o));
  const put = (el, html) => { if (el._h !== html) { el._h = html; el.innerHTML = html; } };
  const list = (l, w = 'and') => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} ${w} ${l[l.length - 1]}`), day = (t) => A.date(t), rule = (k, v) => { if (A.rules[k] !== v) A.setRule(k, v); };

  /* the hours in New York time, and on the clock you chose if that is another one */
  const hours = (id) => { const x = E.SESSIONS.find((q) => q.id === id), d = E.ny(F.now()).day, two = (a, b) => `${String(Math.floor(a / 60) % 24).padStart(2, '0')}:${String(a % 60).padStart(2, '0')} to ${String(Math.floor(b / 60) % 24).padStart(2, '0')}:${String(b % 60).padStart(2, '0')}`; return `${two(x.from, x.to)} in New York${A.set.timezone === 'America/New_York' ? '' : `, ${A.time(E.nyAt(d, x.from))} to ${A.time(E.nyAt(d, x.to))} on your clock`}`; };
  const KIND = { index: 'Stock index, the home of the newer lessons', metal: 'Driven by news, the lessons mostly leave it alone', fx: 'The pairs of the older lessons', crypto: 'Outside the lessons, trades day and night' };
  const won = () => { const S = (window.PROOF_DATA && window.PROOF_DATA.signals) || [], n = S.reduce((a, x) => a + x.n, 0); return n ? Math.round((100 * S.reduce((a, x) => a + x.n * x.win, 0)) / n) : 43; };
  const ten = (v) => (100 * (1 - (1 - v / 100) ** 10)).toFixed(1);

  /* id, name of the line, question, plain help, most answers, answers [value, words, note, short words], what an answer sets, lesson [index in the Library, its words] */
  const Q = [
    { id: 'markets', name: 'Markets', ask: 'Which markets are yours?', most: 2, help: 'Take one or two and learn how they move. You can still look at the others, but you do not trade them.', opts: () => [...new Set([...F.MARKETS.map((m) => m.id), ...window.Markets.favs, ...(my.a.markets || []), ...((my.seal && my.seal.markets) || [])])].map((id) => F.market(id)).filter(Boolean).map((m) => [m.id, m.name, m.id === 'PAXGUSDT' ? 'Gold as a token, trades day and night' : m.tested ? KIND[m.kind] : 'One of your favourites, not in our tests', m.name]), lesson: [549, 'be a specialist you know pick one or two'] },
    { id: 'style', name: 'A trade lives', ask: 'How long does a trade live?', help: 'Decide it before you enter. A day trade that loses must never turn into a long one.', opts: () => [['day', 'Some hours', 'Opened and closed on the same day. The Execution Desk is made for it.', 'Some hours'], ['short', 'One to five days', 'Fewer trades and wider stops.', 'One to five days'], ['swing', 'A week or longer', 'You look once or twice a day.', 'A week or longer'], ['trend', 'Months, with the trend', 'The way of the Daily Playbook, the calmest one in our tests.', 'Months, with the trend']], lesson: [547, "if your analysis suggests it's a position trade trade it like that"] },
    { id: 'hours', name: 'At the desk', ask: 'When do you sit at the desk?', most: 3, help: 'Choose hours you can really keep. Outside of them the desk is closed for you.', opts: () => [['london', 'London killzone', hours('london'), 'London'], ['nyam', 'New York morning', hours('nyam'), 'New York morning'], ['nypm', 'New York afternoon', hours('nypm'), 'New York afternoon'], ['after', 'Once a day, after the close', `${hours('after')}. Enough for the Daily Playbook.`, 'After the close']], lesson: [551, 'London and New York opens are good'] },
    { id: 'setup', name: 'I enter only with', ask: 'What must be there before you enter?', help: 'Without it there is no trade, however good the chart looks.', opts: () => [['six', 'The six rules of the setup check', 'Direction, sweep, shift, fresh gap, right hour and a clear target.', 'All six rules'], ['seven', 'All seven rules', 'Also buy only in the cheap half and sell only in the expensive half.', 'All seven rules'], ['own', 'My own reading of the chart', 'Then every order needs one written sentence: why this trade?', 'My reason in one sentence']], now: () => [!!A.rules.priceHalf, !!A.rules.needTarget], back: ([a, b]) => { rule('priceHalf', a); rule('needTarget', b); }, set: (v) => { if (v !== 'own') { rule('priceHalf', v === 'seven'); rule('needTarget', true); } }, lesson: [551, "without these levels okay we're not gonna be taking a trade"] },
    { id: 'risk', name: 'One loss costs', ask: 'How much may one loss cost you?', help: () => `In our long test ${won()} of 100 trades with these setups won. So ten losses in a row will come one day. Choose what you can live with.`, opts: () => [0.25, 0.5, 1].map((v) => [v, `${v}% of the account`, `${A.usd((A.account.balance * v) / 100)} today. Ten losses in a row take ${ten(v)}%.${v === 0.5 ? ' The lessons say it to beginners.' : v === 1 ? ' More than this the Order Desk never calls fine.' : ''}`, `${v}% of the account`]), now: () => A.account.rules.risk, back: (v) => A.account.setRules({ risk: v }), set: (v) => A.account.setRules({ risk: v }), lesson: [552, 'absolutely brand new risk 1/2 of 1%'] },
    { id: 'trades', name: 'Orders a day', ask: 'How many trades a day?', help: 'Your own orders, not those of the AI Pilot. Every trade pays the broker first.', opts: () => [[1, 'One', 'The rule for students in the lessons.', 'One'], [2, 'Two', '', 'Two at most'], [3, 'Three', 'More trades, more fees.', 'Three at most']], lesson: [506, "don't take more than one trade a day"] },
    { id: 'profit', name: 'At the first target', ask: 'What do you do at the first target?', help: 'In a signal it is the first old price on the way, at least as far away as the stop. Without one, and in your own order, it starts at two times the risk. Once it is reached, the stop sits at your entry, so the rest can hardly lose any more.', opts: () => [['model12', 'Take 80%, let 20% run', 'From Model 12. Most of the win is safe at once.', '80% off, 20% runs'], ['2016', 'Take 25%, let 75% run', 'From the 2016 lessons. Many trades end with a small win, some grow bigger.', '25% off, 75% runs']], now: () => A.rules.partial, back: (v) => rule('partial', v), set: (v) => rule('partial', v), lesson: [547, "it's crucial for you to know at what level you will take first profit"] },
    { id: 'out', name: 'I leave early when', ask: 'When do you leave before the stop?', most: 3, alone: 'never', help: 'Choose your reasons now, while you are calm. Later every other reason is only fear.', opts: () => [['news', 'Big news is minutes away', '', 'big news is near'], ['turn', 'The bigger picture turns against me', '', 'the bigger picture turns'], ['still', 'Price does not move for an hour', '', 'price stands still'], ['end', 'My hours are over', 'In our test this changed almost nothing.', 'my hours are over'], ['never', 'Never. Only the stop and the targets decide', 'This is how all our tests ran.', 'Never, stop or target decide']], lesson: [547, 'there must be clear parameters in your trading plan that will invoke an immediate trade termination'] },
    { id: 'loss', name: 'After a loss', ask: 'What happens after a loss?', help: () => `The lessons stop after one loss. ${A.account.rules.losses ? 'With any other answer the desk closes after the second one.' : 'In the Control Room you chose never. An answer here changes that: one loss, or two with the other answers.'}`, opts: () => [['half', 'The next trade risks half', 'From the 2016 lessons.', 'Half the risk'], ['stop', 'I stop until tomorrow', 'The newer lessons. No trade out of anger.', 'Done until tomorrow'], ['same', 'I trade on with the same risk', 'Only if a loss really leaves you calm.', 'Same risk again']], now: () => A.account.rules.losses, back: (v) => A.account.setRules({ losses: v }), set: (v) => A.account.setRules({ losses: v === 'stop' ? 1 : 2 }), lesson: [551, 'if we take a loss we reduce the risk'] },
    { id: 'look', name: 'I look back', ask: 'When do you look back?', help: 'Every finished trade gets its journal page by itself. This line says when you sit down and read them.', opts: () => [['each', 'After every trade', 'While you still know how it felt.', 'After every trade'], ['week', 'Every weekend', 'All trades of the week in one go.', 'Every weekend'], ['twenty', 'After every 20 trades', 'Fewer trades say almost nothing about your results.', 'After every 20 trades']], lesson: [547, 'record in your journal what your trade idea was based on'] }
  ];
  const has = (q, a = my.a) => (q.most ? Array.isArray(a[q.id]) && a[q.id].length > 0 : a[q.id] !== undefined), pick = (q, v) => q.opts().find((o) => o[0] === v) || [v, String(v), '', String(v)];
  const said = (q, a = my.a) => (!has(q, a) ? '' : q.most ? list(a[q.id].map((v) => pick(q, v)[3]), q.alone ? 'or' : 'and') : pick(q, a[q.id])[3]);
  const drawn = () => Q.filter((q) => has(q)).length, signed = () => !!(my.at && my.seal), same = () => signed() && JSON.stringify(my.seal) === JSON.stringify(my.a);

  /* how many days a trade normally needs until stop or target is hit, and what fits which answer. The Order Desk works the days out */
  const LIFE = { day: [0, 1.5, 1], short: [0.35, 9, 5], swing: [3, 400, 0], trend: [8, 4000, 0] }, span = (d) => (d < 0.9 ? `about ${Math.max(1, Math.round(d * 24))} hour${Math.round(d * 24) > 1 ? 's' : ''}` : d < 1.5 ? 'about a day' : `about ${Math.round(d)} days`);

  /* ============================================================ what of an order is outside the signed plan. null: nothing is signed yet
     o = { risk, trades: the account's list, six: is the setup complete?, why: the written sentence, days: how long such a trade normally lives, practice: true in the Simulator, which always runs on Bitcoin or gold } */
  function misses(m, t, o = {}) {
    if (!signed()) return null; const p = my.seal, out = [], s = A.context(t, m).session, k = E.ny(t).day, mine = (o.trades || []).filter((x) => window.DemoAccount.mine(x) && x.status !== 'CANCELLED' && x.v === 5);
    if (p.markets && !p.markets.includes(m.id) && !o.practice) out.push(`${m.name} is not your market`); if (p.hours && !p.hours.includes(s.id)) out.push(`${s.name} is not your time`);
    if (p.setup === 'own' ? !o.why : !o.six) out.push(p.setup === 'own' ? 'the reason is not written' : 'the setup is not complete');
    const L = LIFE[p.style]; if (L && o.days > 0 && (o.days < L[0] || o.days > L[1])) out.push(`with this stop and target a trade lives ${span(o.days)} on average`);
    const last = mine.filter((x) => x.closedAt).sort((a, b) => b.closedAt - a.closedAt)[0], lost = last && A.account.rOf(last) < -0.2, half = p.loss === 'half' && lost, most = half ? Math.max(0.25, p.risk / 2) : p.risk;
    if (o.risk > most + 1e-6) out.push(half ? `after a loss ${most}% is the most` : `${o.risk}% risk is too much`);
    const n = mine.filter((x) => E.ny(x.placedAt || x.openedAt || 0).day === k).length; if (p.trades && n >= p.trades) out.push(`${p.trades === 1 ? 'one trade' : `${p.trades} trades`} a day ${p.trades === 1 ? 'is' : 'are'} enough`);
    if (p.loss === 'stop' && mine.some((x) => x.closedAt && E.ny(x.closedAt).day === k && A.account.rOf(x) < -0.2)) out.push('you stop after a loss');
    return out;
  }
  /* signal orders only follow the markets and the hours of the plan. It has its own limits for the rest */
  function veto(m, t) { if (!signed()) return null; const p = my.seal, s = A.context(t, m).session; return Array.isArray(p.markets) && !p.markets.includes(m.id) ? `${m.name} is not in your plan` : p.hours && !p.hours.includes(s.id) ? `${s.name} is not in your plan` : null; }
  /* after the trade: did it live as long as planned? */
  function late(t) { const p = signed() && my.seal, most = p && LIFE[p.style] && LIFE[p.style][2], d = ((t.closedAt || 0) - (t.openedAt || 0)) / DAY; return most && t.openedAt >= my.at && d > most * 1.02 ? `It lived ${d < 2 ? `${Math.round(d * 24)} hours` : `${Math.round(d)} days`}. Your plan says ${most === 1 ? 'some hours' : 'five days at most'}.` : ''; }

  /* ============================================================ the plate */
  let host = null, cur = -1, fresh = -1; const N = Q.length;
  function sheet(a = my.a, plain) {
    const n = Q.filter((q) => has(q, a)).length, ok = same() || plain, lines = Q.map((q, i) => { const on = has(q, a), tag = plain ? 'div' : 'button'; return `<li class="${on ? 'on' : i === cur ? 'next' : ''}${i === fresh ? ' new' : ''}"><${tag}${plain ? '' : ` type="button" data-floor="${i}"${i === cur ? ' aria-current="step"' : ''}`} class="bp-f${on ? ' on' : ''}${i === fresh ? ' new' : ''}">${A.ring(on ? 'on' : '')}<span><small>${esc(q.name)}</small>${on ? `<b>${esc(said(q, a))}</b>` : '<span class="sr">Not decided yet</span>'}</span></${tag}></li>`; }).join('');
    return `<ol class="rings${n === N ? ' all' : ''}">${lines}</ol>${ok ? `<p class="bp-stamp${fresh === -2 ? ' new' : ''}">Signed<small>${day(my.at)}</small></p>` : ''}<div class="bp-cells"><span><small>Made for</small>Demo money</span><span><small>Lines</small>${n} of ${N}</span><span><small>State</small>${ok ? 'Signed' : signed() ? 'Changed' : 'Not signed'}</span></div>`;
  }
  const quote = (l) => (l ? `<blockquote class="bp-said"><p>“${esc(l[1])}”</p><cite>${esc(window.Library.title(l[0]))}</cite></blockquote>` : '');

  /* ============================================================ the question next to it */
  const EMPTY = '<button type="button" class="btn line" data-b="empty">Empty the plan</button>';
  function ask() {
    if (cur >= 0) {
      const q = Q[cur], v = my.a[q.id], on = (x) => (q.most ? (v || []).includes(x) : v === x), home = `${has(q) ? '<button type="button" class="btn line" data-b="clear">Clear this answer</button>' : ''}<button type="button" class="btn line" data-b="home">Back to the plan</button>`;
      return `<p class="dim">Question ${cur + 1} of ${N}</p><h3 tabindex="-1">${esc(q.ask)}</h3><p class="say">${typeof q.help === 'function' ? q.help() : q.help}</p><div class="bp-opts" role="group" aria-label="${esc(q.ask)}">${q.opts().map(([x, w, note]) => `<button type="button" data-v="${esc(String(x))}" aria-pressed="${on(x)}"><span>${esc(w)}</span>${note ? `<small>${esc(note)}</small>` : ''}${ico('check')}</button>`).join('')}</div>${q.most ? `<div class="row"><button type="button" class="btn sun" data-b="next"${has(q) ? '' : ' disabled'}>Write it down</button>${home}<span class="dim">Up to ${q.most === 2 ? 'two' : 'three'}</span></div>` : `<div class="row">${home}</div>`}${quote(q.lesson)}`;
    }
    const n = N - drawn();
    if (n) return `<h3 tabindex="-1">${n === N ? 'No plan, no trade.' : `${n} question${n === 1 ? '' : 's'} to go.`}</h3><p class="say">${n === N ? 'Ten short questions, one click each. Every answer lights one line of your plan. Once you sign it, the Order Desk compares every demo order with your plan and tells you when one is outside of it.' : 'Your answers are saved. Go on when you are ready, or click a line to change it.'}</p><div class="row"><button type="button" class="btn sun" data-b="start">${n === N ? 'Answer the first question' : 'Go on'}</button>${signed() ? '<button type="button" class="btn line" data-b="back">Go back to the signed one</button>' : ''}${n === N ? '' : EMPTY}</div>${n === N ? quote([547, 'having no plan equals emotional driven results']) : ''}`;
    if (signed() && !same()) return `<h3 tabindex="-1">You changed the plan.</h3><p class="say">The version you signed on ${day(my.at)} still counts at the Order Desk until you sign again. Never change it because of one bad day.</p><div class="row"><button type="button" class="btn sun" data-b="sign">Sign the new plan</button><button type="button" class="btn line" data-b="back">Go back to the signed one</button></div>`;
    if (!signed()) return '<h3 tabindex="-1">Your plan is complete.</h3><p class="say">Read it once from the first line to the last. If you can live with every line on a bad day, sign it. Click a line to change it.</p><div class="row"><button type="button" class="btn sun" data-b="sign">Sign the plan</button>' + EMPTY + '</div>';
    const l = A.account.done().filter((t) => t.v === 5 && window.DemoAccount.mine(t) && (t.placedAt || t.openedAt) >= my.at), k = l.filter((t) => t.followed !== false).length;
    return `<h3 tabindex="-1">Signed. Now keep it.</h3><p class="say">The Order Desk compares every demo order with this plan. ${l.length ? `${k} of your ${l.length} finished trade${l.length === 1 ? '' : 's'} since then passed every check.` : 'You have no finished trade since then.'} Click a line to change an answer.</p><div class="row"><a class="btn sun" href="#desk">Go to the Execution Desk</a><button type="button" class="btn line" data-b="print">Print it</button><button type="button" class="btn line" data-b="unsign">Take the signature back</button></div>${quote([547, 'having a trading plan is at the top of your list as far as being a consistently profitable trader'])}`;
  }

  function paint(focus) {
    if (!host) return; $('#bpState', host).textContent = same() ? `signed on ${day(my.at)}` : signed() ? 'changed, not signed again' : drawn() ? `${drawn()} of ${N} lines are written` : 'not written yet'; $('.bp', host).classList.toggle('blank', !drawn() && cur < 0 && !signed()); put($('.bp-sheet', host), sheet()); put($('.bp-ask', host), ask()); fresh = -1; if (!focus) return;
    /* the next question can be shorter than the last one: bring its first line back into the picture */
    const h = $('.bp-ask h3', host), y = h.getBoundingClientRect(), head = (($('.top') || {}).offsetHeight || 0) + 64; h.focus({ preventScroll: true }); if (y.top < head - 40 || y.bottom > innerHeight - 90) scrollTo({ top: y.top + scrollY - head, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }
  const next = () => { cur = Q.findIndex((q) => !has(q)); };
  /* an answer can change a setting. The one from before is kept, and it comes back when the answer is taken back, unless you changed it yourself since then */
  function settle(q, v) { if (!q.set) return; const from = my.was[q.id] ? my.was[q.id].from : q.now(); q.set(v); my.was[q.id] = { from, to: q.now() }; }
  function undo(q) { const w = q.set && my.was[q.id]; delete my.a[q.id]; delete my.was[q.id]; if (w && JSON.stringify(q.now()) === JSON.stringify(w.to)) q.back(w.from); }
  function clear(q, v) { undo(q); keep(); paint(); const b = $(v === undefined ? '.bp-opts button' : `.bp-opts [data-v="${CSS.escape(String(v))}"]`, host); if (b) b.focus({ preventScroll: true }); A.emit('blueprint'); }
  function answer(q, v) {
    if (q.most) {
      const l = my.a[q.id] || [], o = q.opts().map((x) => x[0]); let to = l.includes(v) ? l.filter((x) => x !== v) : v === q.alone ? [v] : [...l.filter((x) => x !== q.alone), v].slice(-q.most);
      to = to.sort((a, b) => o.indexOf(a) - o.indexOf(b)); if (to.length) my.a[q.id] = to; else delete my.a[q.id]; keep(); const at = document.activeElement && document.activeElement.dataset.v; paint(); const b = at !== undefined && $(`.bp-opts [data-v="${CSS.escape(at)}"]`, host); if (b) b.focus({ preventScroll: true }); return;
    }
    if (my.a[q.id] === v) return clear(q, v); /* the same answer once more takes it back */
    my.a[q.id] = v; settle(q, v); keep(); fresh = Q.indexOf(q); next(); paint(true); A.emit('blueprint');
  }
  /* only the plan goes on paper: a copy of it on a white page */
  function print() {
    const el = document.createElement('div'); el.className = 'bp-print'; el.innerHTML = `<p class="bp-brand"><svg class="logo" aria-hidden="true"><use href="#logo"/></svg>Institutional Trading Terminal</p><h1>My trading plan</h1><div class="bp-sheet">${sheet(my.seal, true)}</div><p>Demo money only. If an order is not in this plan, I do not place it.</p>`; document.body.append(el); document.body.classList.add('print-plan');
    const off = () => { document.body.classList.remove('print-plan'); el.remove(); }; addEventListener('afterprint', off, { once: true }); window.print(); setTimeout(() => el.isConnected && !matchMedia('print').matches && off(), 60e3);
  }
  function mount(el) {
    if (host !== el) {
      host = el; el.innerHTML = '<h2 id="ld-b">Your plan <small id="bpState"></small></h2><div class="bp"><div class="bp-sheet"></div><div class="bp-ask" aria-live="polite"></div></div>';
      el.addEventListener('click', async (e) => {
        const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
        if (d.floor) { cur = +d.floor; paint(true); }
        else if (d.v !== undefined) { const q = Q[cur], o = q.opts().find((x) => String(x[0]) === d.v); if (o) answer(q, o[0]); }
        else if (d.b === 'clear') clear(Q[cur]);
        else if (d.b === 'empty') { if (!(await P.ask({ title: 'Empty the whole plan?', text: `Every line goes back to “Not decided yet”.${signed() ? ' The signature goes too, so the Order Desk stops comparing your orders with a plan.' : ''}`, yes: 'Empty it', no: 'Keep it' }))) return; Q.forEach((q) => has(q) && undo(q)); my.seal = null; my.at = 0; cur = -1; keep(); paint(true); A.emit('blueprint'); P.toast('The plan is empty again.'); }
        else if (d.b === 'unsign') { if (!(await P.ask({ title: 'Take the signature back?', text: 'The Order Desk stops comparing your orders with this plan. Your ten answers stay.', yes: 'Take it back', no: 'Keep it signed' }))) return; my.seal = null; my.at = 0; keep(); paint(true); A.emit('blueprint'); P.toast('<b>The signature is gone.</b> Your answers are still here.'); }
        else if (d.b === 'next') { fresh = cur; next(); paint(true); A.emit('blueprint'); } else if (d.b === 'start') { next(); paint(true); } else if (d.b === 'home') { cur = -1; paint(true); }
        else if (d.b === 'sign') { my.seal = copy(my.a); my.at = F.now(); keep(); fresh = -2; paint(true); A.emit('blueprint'); P.toast('<b>The plan is signed.</b> From now on the Order Desk compares every demo order with it.', 'up'); }
        else if (d.b === 'back') { const was = my.a; my.a = copy(my.seal); Q.forEach((q) => has(q) && JSON.stringify(was[q.id]) !== JSON.stringify(my.a[q.id]) && settle(q, my.a[q.id])); keep(); paint(true); A.emit('blueprint'); } else if (d.b === 'print') print();
      });
    }
    paint();
  }
  /* a backup or another tab can bring a different plan */
  addEventListener('storage', (e) => { if (e.key === KEY) { const x = A.read(KEY, {}); Object.assign(my, { a: x.a || {}, seal: x.seal || null, at: x.at || 0, was: x.was || {} }); paint(); A.emit('blueprint'); } });
  return { mount, paint: () => paint(), misses, veto, late, signed, same, said, Q, plan: () => (signed() ? my.seal : null), at: () => (signed() ? my.at : 0) };
})();
