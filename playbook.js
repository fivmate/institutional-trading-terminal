/**
 * Institutional Trading Terminal // Daily Playbook
 * One decision a day for the Nasdaq, the S&P 500 and gold: one gauge for every market, one lamp for every average price is above.
 * The rule lives in trend_engine.js, its 25 year test in proof.js, the learned size in night_shift.js. This file shows them and follows the plan with demo money.
 */
window.Playbook = (function () {
  'use strict';
  const A = window.App, C = window.Charts, F = window.Feeds, T = window.TrendEngine, R = window.TrackRecord, P = window.Panels, { $, $$, esc } = A, DAY = 864e5;
  const PLAN = [['QQQ', 'Nasdaq 100', true], ['SPY', 'S&P 500', true], ['XAU/USD', 'Gold', false]], KEY = 'ict_v5_plan', AVG = [['s50', 50], ['s100', 100], ['s200', 200]];
  const my = { start: 0, money: 0, view: 'year', fee: 0.03, ...A.read(KEY, {}) }, keep = () => A.write(KEY, my), NS = () => window.NightShift;
  const p0 = (v) => `${Math.round(v * 100)}%`, put = (el, html) => { if (el && el._h !== html) { el._h = html; el.innerHTML = html; } }, cash = (v) => `$${Math.round(v).toLocaleString('en-US')}`, day = (t) => new Date(t).toLocaleDateString('en-US', { day: 'numeric', month: 'long', timeZone: 'UTC' });

  /* ============================================================ what the plan says for one market */
  const memo = new Map();
  function sizes(id, days) { const k = NS() && NS().usual[id]; if (!k) return null; const c = memo.get(id); if (c && c.days === days) return c.v; const v = window.NightCore.mood(days, k, 252).size; memo.set(id, { days, v }); return v; }
  function one([id, name, useDip]) {
    const q = F.quotes.get(id), days = q && q.days; if (!days || days.length < 205) return null; const last = days[days.length - 1], shut = F.now() >= last.time + DAY && F.whole(last, q.read || 0, F.market(id).kind), t = T.today(days, { useDip, lastIsClosed: shut }); if (!t) return null;
    const z = NS() && NS().useSize ? sizes(id, days) : null, size = z ? z[t.index] : 1, before = z ? z[t.index - 1] : 1; return { id, name, useDip, t, shut, size, eff: t.hold * size, was: t.was * before, live: t.liveHold * size, price: q.price || t.price, prev: q.prev, due: last.time + DAY };
  }
  const late = () => performance.now() > 9000; /* so long without daily candles means: the source is silent */
  const all = () => PLAN.map(one), moved = (x) => Math.abs(x.eff - x.was) > 1e-6;
  function call(x) {
    const a = p0(x.eff); if (!moved(x)) return x.eff ? `Hold ${a}` : 'Stay out'; if (x.shut) return x.eff > x.was ? `Next open: buy up to ${a}` : x.eff ? `Next open: sell down to ${a}` : 'Next open: sell all'; return x.eff ? `${a} since today’s open` : 'Out since today’s open';
  }
  function why(x) {
    const n = x.t.row.trend, s = x.t.row.dip && x.useDip ? 'Dip buy: a sharp two-day fall inside a long up-trend.' : n === 3 ? 'Above all three averages.' : n ? `Above ${n === 2 ? 'two' : 'one'} of three averages.` : 'Below all three averages.'; const o = [s];
    if (x.size < 1 && x.t.hold > 0) o.push(`Wild market, so the learned size is ${p0(x.size)}.`); if (!moved(x) && x.t.since) o.push(`In this step since the close of ${day(x.t.since)}.`);
    if (!x.shut && Math.abs(x.live - x.eff) > 1e-6) o.push(`If today closed here, the next step would be ${p0(x.live)}.`); if (x.useDip && x.t.row.sweepOn) o.push('Study only: the ten-day low was swept and price closed back above it.'); return o.join(' ');
  }
  const word = (v) => (v < 0.005 ? 'All cash today.' : v < 0.25 ? 'Mostly cash today.' : v < 0.45 ? 'One third in.' : v < 0.6 ? 'Half in, half out.' : v < 0.9 ? 'Mostly in.' : 'Fully in.');

  /* ============================================================ small version on the Trading Floor */
  function mini(el = $('#planMini')) {
    const l = all(); if (!el) return; if (!el.firstChild) el.innerHTML = PLAN.map(([, name]) => `<a class="dial" href="#playbook" style="--v:0"><span class="dial-f"><i></i><strong>–</strong></span><b>${esc(name)}</b><small>Loading</small></a>`).join('');
    l.forEach((x, i) => { if (!x) { if (late() && $('strong', el.children[i]).textContent === '–') $('small', el.children[i]).textContent = 'No prices yet'; return; } const d = el.children[i], v = p0(x.eff), c = call(x); if ($('strong', d).textContent !== v) $('strong', d).textContent = v; if ($('small', d).textContent !== c) $('small', d).textContent = c; d.style.setProperty('--v', x.eff.toFixed(3)); });
    const s = $('#planSub'); if (s && l.every(Boolean)) { const v = l.reduce((a, x) => a + x.eff, 0) / 3, t = `${word(v)} ${v ? `${p0(v)} of the money in the market, by the daily rule that tested best.` : 'The daily rule that tested best stays out of all three.'}`; if (s.textContent !== t) s.textContent = t; }
  }

  /* ============================================================ the page */
  let host = null; const q = (s) => $(s, host), open = () => host && !host.hidden, money = () => (my.money >= 10 ? my.money : Math.max(10, Math.round(A.account.balance)));
  function build(h) {
    const seg = (id, list, cur) => `<div class="seg" id="${id}" role="group">${list.map(([v, n]) => `<button type="button" data-v="${v}" aria-pressed="${String(v) === String(cur)}">${n}</button>`).join('')}</div>`;
    h.innerHTML = `<header class="page-head"><h1>Daily Playbook</h1><p>One decision a day, after the day has closed. The simplest rule that held up best in 25 years of tests. It is not an ICT rule and not advice for your money.</p></header>
      <div class="cards"><section class="card" aria-label="Today"><div class="today"><div><h2 id="pbWord">One moment.</h2><p class="lead" id="pbNow">Loading daily candles.</p></div><div class="setrow"><label class="field"><span>Account size in dollars</span><input type="number" id="pbMoney" min="10" step="any" value="${money()}" /></label><label class="switch-row"><span>Learned size</span><input type="checkbox" role="switch" id="pbSize"${NS() && NS().useSize ? ' checked' : ''}${NS() ? '' : ' disabled'} /><i class="switch" aria-hidden="true"></i></label><p class="dim" id="pbSizeSay"></p></div></div>
        <div class="plan3" id="pbPlan"></div></section>
      <section class="card" aria-labelledby="pb-f"><h2 id="pb-f">Follow it with demo money</h2><div class="lab-pick">${`<fieldset class="pick"><legend>Show</legend>${seg('pbView', [['year', 'As if followed so far'], ['demo', 'Since I started']], my.view)}</fieldset><fieldset class="pick"><legend>Broker holding fee</legend>${seg('pbFee', [[0, '0%'], [0.03, '3% a year'], [0.06, '6% a year']], my.fee)}</fieldset>`}<div class="row" id="pbStart"></div></div><div class="figs" id="pbFigs"></div><div class="chart gap-chart" id="pbCurve"><p class="empty">Waits for the daily candles.</p></div></section>
      <section class="card" aria-labelledby="pb-r"><h2 id="pb-r">The whole rule</h2><ul class="rules"><li><b>Trend</b><p>One third of a market’s share for every average price closes above: 50, 100 and 200 days.</p></li><li><b>Dip</b><p>Nasdaq and S&amp;P only. After a sharp two-day fall in a long up-trend, hold the full share until price closes above its 5 day average. The worst dip in the test lost 10.1%, and tight stops made it worse.</p></li><li><b>Size</b><p>Three equal shares, nothing borrowed. On a day with a change, set all three back to their part. The learned size makes a share smaller in wild weeks and never bigger.</p></li><li><b>Time</b><p>Decide when the day has closed, trade at the next open. In between there is nothing to do.</p></li></ul></section>
      <section class="card c7" aria-labelledby="pb-log"><h2 id="pb-log">Changes of the plan</h2><div id="pbLog"><p class="empty">Waits for the daily candles.</p></div></section>
      <section class="card c5" aria-labelledby="pb-t"><h2 id="pb-t">What the test says</h2><p class="lead" id="pbTestFee"></p><div class="figs gap-chart" id="pbTest"></div><p class="say" id="pbTestSay"></p><p class="act"><a class="btn" href="#record">Open the Track Record</a></p></section></div>`;
    h.addEventListener('click', async (e) => {
      const b = e.target.closest('button'); if (!b) return; const g = b.closest('.seg'); if (g && g.id === 'pbView') my.view = b.dataset.v; else if (g && g.id === 'pbFee') my.fee = +b.dataset.v;
      else if (b.dataset.p === 'start') { if (my.start && !(await P.ask({ title: 'Start again from today?', text: 'The demo of the plan begins again at the next open. The old start date is forgotten.', yes: 'Start again', no: 'Keep it' }))) return; my.start = (Math.floor(F.now() / DAY) + 1) * DAY; my.at = money(); my.view = 'demo'; P.toast(`<b>The plan demo has started</b> with ${cash(my.at)}. The first step is at the next open.`, 'up'); } else return;
      keep(); $$('.seg', h).forEach((s) => $$('button', s).forEach((x) => x.setAttribute('aria-pressed', x.dataset.v === String(s.id === 'pbView' ? my.view : my.fee)))); paint();
    });
    h.addEventListener('change', (e) => { if (e.target.id === 'pbMoney') { const v = +e.target.value; my.money = v >= 10 ? Math.min(1e8, v) : 0; keep(); e.target.value = money(); today(); follow(); } else if (e.target.id === 'pbSize') NS().useSize = e.target.checked; });
  }

  function today() {
    const l = all(), have = l.filter(Boolean); if (!have.length) { if (late()) { put(q('#pbWord'), 'No prices right now.'); put(q('#pbNow'), 'The price source does not answer. It tries again by itself, and then the plan stands here.'); } return; } const v = l.reduce((a, x) => a + (x ? x.eff : 0), 0) / 3, act = have.filter((x) => x.shut && moved(x)), due = have.filter((x) => !x.shut).map((x) => x.due).sort()[0];
    put(q('#pbWord'), word(v)); put(q('#pbNow'), `${v ? `${p0(v)} in the market, ${p0(1 - v)} in cash.` : 'The rule holds nothing right now. That is a position too.'} ${act.length ? `To do at the next open: ${act.map((x) => esc(x.name)).join(' and ')}.` : due ? (due > F.now() ? `Next decision ${A.full(due)}.` : 'The day has just closed. Its last price is on the way.') : 'The plan for the next open is ready, nothing to change.'}`);
    put(q('#pbPlan'), PLAN.map(([id, name], i) => {
      const x = l[i], m = F.market(id), dial = (v) => `<div class="dial" style="--v:${v == null ? 0 : v.toFixed(3)}"><span class="dial-f"><i></i><strong>${v == null ? '–' : p0(v)}</strong></span></div>`; if (!x) return `<div class="pb"><div class="pb-h">${dial()}<div><h3>${esc(name)}</h3><p class="at">Loading daily candles.</p></div></div></div>`; const r = x.t.row, dip = r.dip && x.useDip, share = money() / 3, ch = x.prev ? x.price / x.prev - 1 : null;
      return `<div class="pb${x.eff ? ' some' : ''}"><div class="pb-h">${dial(x.eff)}<div><h3>${esc(name)}</h3><p class="at"><b>${A.price(x.price, m)}</b>${ch != null ? ` <i class="${A.tone(ch)}">${A.pct(ch)}</i>` : ''}</p><p class="call">${esc(call(x))}</p></div></div><ul class="rings avgs">${AVG.map(([k, n], f) => { const on = r.above[f]; return `<li class="${on ? 'on' : dip ? 'dip' : 'off'}">${A.ring(on ? 'on' : '')}<span>${on ? 'Above' : 'Below'} the ${n} day average</span><em>${A.pct(r.close / r[k] - 1, 1)}</em></li>`; }).join('')}</ul><div class="pb-w"><p>${esc(why(x))}</p><p class="cash">${x.eff ? `${cash(share * x.eff)} of its ${cash(share)} share` : `Its ${cash(share)} share waits in cash`}</p></div></div>`;
    }).join(''));
    const s = NS(); if (s) { const c = q('#pbSize'); c.checked = s.useSize; const a = test(1, my.fee), b = test('learn', my.fee); put(q('#pbSizeSay'), `In the 25 year test, ${feeText()}, it cut the worst drop from ${(a.worst * 100).toFixed(1)}% to ${(b.worst * 100).toFixed(1)}%. Growth went from ${(a.growth * 100).toFixed(1)}% to ${(b.growth * 100).toFixed(1)}% a year.`); }
  }
  const feeText = () => (my.fee ? `with a ${p0(my.fee)} yearly holding fee` : 'without a holding fee');
  const tests = {}; const test = (size, fee, rule = 'PLAY') => tests[size + '|' + fee + rule] || (tests[size + '|' + fee + rule] = R.run(window.PROOF_DATA, { size, fee, rule }));

  /* ============================================================ the demo that follows the plan, worked out from real candles every time */
  function follow() {
    const M = PLAN.map(([id, name, useDip]) => { const x = F.quotes.get(id), d = x && x.days; return d && d.length > 205 ? { id, name, days: d, useDip, cost: F.market(id).cost, sizes: NS() && NS().useSize ? sizes(id, d) : null } : null; }); if (M.some((x) => !x)) return;
    const demo = my.view === 'demo', first = Math.max(...M.map((m) => m.days[200].time)), start = demo ? my.start : first, base = demo ? my.at || money() : money();
    put(q('#pbStart'), my.start ? `<span class="dim">${my.start > F.now() ? 'Starts' : 'Started'} ${A.full(my.start)}</span><button type="button" class="btn line" data-p="start">Start again</button>` : '<button type="button" class="btn sun" data-p="start">Start following today</button>');
    if (demo && !my.start) { put(q('#pbFigs'), ''); q('#pbCurve')._h = null; q('#pbCurve').innerHTML = '<p class="empty">Press “Start following today”. From the next open the page works out every day from real candles, also the days when it was closed.</p>'; put(q('#pbLog'), '<p class="empty">No changes yet.</p>'); return; }
    const r = T.paper(M, start, base, { feeYear: my.fee }), n = r.curve.length; if (n < 2) { put(q('#pbFigs'), ''); q('#pbCurve').innerHTML = '<p class="empty">The first days are still being written. Come back after the next two closes.</p>'; put(q('#pbLog'), log(r.log)); return; }
    const times = r.curve.map((p) => p.time), eq = r.curve.map((p) => p.equity), hold = holding(M, start, base, times), drop = (a) => { let t = base, d = 0; for (const v of a) { t = Math.max(t, v); d = Math.max(d, 1 - v / t); } return d; }, e = eq[n - 1], h = hold[n - 1];
    const fig = (a, b, c) => `<div class="fig"><span>${a}</span><b>${b}</b><small>${c}</small></div>`; put(q('#pbFigs'), fig('Demo account', cash(e), `Started with ${cash(base)}`) + fig('Result', A.pct(e / base - 1, 1), `Just holding ${A.pct(h / base - 1, 1)}`) + fig('Worst drop', `−${(drop(eq) * 100).toFixed(1)}%`, `Just holding −${(drop(hold) * 100).toFixed(1)}%`) + fig('Changes', r.log.length, `in ${n} trading days`));
    C.line(q('#pbCurve'), { times, glow: true, height: innerWidth < 700 ? 250 : 340, y: cash, label: 'The plan with demo money against just holding', series: [{ name: 'Daily Playbook', short: 'Playbook', values: eq, cls: 's1' }, { name: 'Just holding', values: hold, cls: 's2' }] }); put(q('#pbLog'), log(r.log));
  }
  function holding(M, start, base, times) { const S = M.map((m) => ({ d: m.days, i: m.days.findIndex((x) => x.time >= start), k: 0 })); S.forEach((s) => { s.k = s.i; s.open = s.d[s.i] ? s.d[s.i].open : 0; }); return times.map((t) => S.reduce((a, s) => { while (s.k + 1 < s.d.length && s.d[s.k + 1].time <= t) s.k++; return a + (s.open ? (base / 3) * (s.d[s.k].close / s.open) : base / 3); }, 0) * (1 - my.fee * ((t - times[0]) / (365 * DAY)))); }
  function log(l) { return l.length ? C.table(['Date', 'Market', 'Share', 'Price', 'Why'], l.slice(-10).reverse().map((x) => [window.Clock.date(x.time, { ...A.set, timezone: 'UTC' }), esc((PLAN.find((p) => p[0] === x.id) || [])[1]), `${p0(x.from)} to ${p0(x.to)}`, A.price(x.price, F.market(x.id)), esc(x.why)]), 'log') : '<p class="empty">No changes yet.</p>'; }

  function proof() {
    const a = test(NS() && NS().useSize ? 'learn' : 1, my.fee), h = test(1, my.fee, 'HOLD'), pc = (v) => `${(v * 100).toFixed(1)}%`, fig = (x, y, z) => `<div class="fig"><span>${x}</span><b>${y}</b><small>${z}</small></div>`;
    put(q('#pbTest'), fig('Growth a year', pc(a.growth), `Just holding ${pc(h.growth)}`) + fig('Worst drop', `−${p0(a.worst)}`, `Just holding −${p0(h.worst)}`) + fig('$5,000 became', cash(a.end), `Just holding ${cash(h.end)}`) + fig('Longest wait for a new high', `${Math.round(a.under)} mo`, `Just holding ${Math.round(h.under)} mo`));
    put(q('#pbTestFee'), `2001 to 2026, ${feeText()}.`); put(q('#pbTestSay'), 'It made less than just holding, with drops about a third as deep. That is the trade: calmer, not richer. Past results are not a promise.');
  }
  function paint() { today(); follow(); proof(); }
  function page(h) { if (!host) { host = h; build(h); } paint(); }

  setTimeout(() => { if (all().some(Boolean)) return; if (document.body.dataset.room === 'floor') mini(); if (open()) today(); }, 9200);
  let wait = 0, seen = ''; const state = () => PLAN.map(([id]) => { const x = F.quotes.get(id), l = x && x.days; return l && l.length ? `${l[l.length - 1].time}|${x.read || 0}` : ''; }).join(); const soon = () => { if (wait) return; wait = setTimeout(() => { wait = 0; if (document.body.dataset.room === 'floor') mini(); if (open()) { today(); const s = state(); if (s !== seen || !q('#pbFigs')._h) { seen = s; follow(); } } }, 400); };
  A.on('quote', (id) => { if (PLAN.some((p) => p[0] === id)) soon(); }); A.on('room', (r) => { if (r === 'floor') mini(); }); A.on('night', () => { mini(); if (open()) paint(); }); A.on('settings', soon);
  A.on('account', (w) => { if (open() && w !== 'price' && !my.money) { q('#pbMoney').value = money(); today(); } });
  return { mini, page, all, call };
})();
