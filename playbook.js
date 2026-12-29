/**
 * Institutional Trading Terminal // Daily Playbook
 * The page with the whole plan. my_plan.js writes the parts that belong to both plans: what to do today, the demo account, the night plan and what a month can bring.
 * This file is the day plan: one decision a day for the Nasdaq, the S&P 500 and gold, one gauge for every market, one ring for every average price is above.
 * The rule lives in trend_engine.js, its 25 year test in proof.js, the learned size in night_shift.js.
 */
window.Playbook = (function () {
  'use strict';
  const A = window.App, C = window.Charts, F = window.Feeds, T = window.TrendEngine, R = window.TrackRecord, { $, $$, esc } = A, DAY = 864e5, MP = () => window.MyPlan;
  const PLAN = [['XAU/USD', 'Gold', false], ['QQQ', 'Nasdaq 100', true], ['SPY', 'S&P 500', true]], KEY = 'ict_v5_plan', AVG = [['s50', 50], ['s100', 100], ['s200', 200]];
  const my = { start: 0, money: 0, view: 'year', fee: 0.03, ...A.read(KEY, {}) }, keep = () => A.write(KEY, my), NS = () => window.NightShift;
  const p0 = (v) => `${Math.round(v * 100)}%`, put = (el, html) => { if (el && el._h !== html) { el._h = html; el.innerHTML = html; } }, cash = (v) => `$${Math.round(v).toLocaleString('en-US')}`, day = (t) => new Date(t).toLocaleDateString('en-US', { day: 'numeric', month: 'long', timeZone: 'UTC' });

  /* ============================================================ what the plan says for one market */
  const memo = new WeakMap();
  function sizes(id, days) { const k = NS() && NS().usual[id]; if (!k) return null; if (memo.has(days)) return memo.get(days); const v = window.NightCore.mood(days, k, 252).size; memo.set(days, v); return v; }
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
  const word = (v) => (v < 0.005 ? 'All cash today.' : v < 0.25 ? 'Mostly cash today.' : v < 0.4 ? 'About one third in.' : v < 0.6 ? 'About half in, half out.' : v < 0.9 ? 'Mostly in.' : 'Fully in.');

  /* ============================================================ the page */
  let host = null; const q = (s) => $(s, host), open = () => host && !host.hidden, money = () => (my.money >= 10 ? my.money : Math.max(10, Math.round(A.account.balance)));
  function build(h) {
    const seg = (id, list, cur) => `<div class="seg" id="${id}" role="group">${list.map(([v, n]) => `<button type="button" data-v="${v}" aria-pressed="${String(v) === String(cur)}">${n}</button>`).join('')}</div>`, pick = (name, s) => `<fieldset class="pick"><legend>${name}</legend>${s}</fieldset>`, M = MP().parts;
    h.innerHTML = `<header class="page-head"><h1>Daily Playbook</h1><p>Read the big line and do only that. Three plans stand behind it: one for the day, one for the night, and the one setup of the lessons that held in our tests. They are no advice for your money.</p></header>
      <div class="cards">${M.today}${M.demo(pick('Show', seg('pbView', [['year', 'As if followed so far'], ['demo', 'Since I started']], my.view)))}
      <section class="card" aria-labelledby="pb-d"><div class="today"><div><h2 id="pb-d">Day plan</h2><p class="lead"><b id="pbWord">One moment.</b> <span id="pbNow">Loading daily candles.</span></p></div><div class="setrow">${pick('Broker holding fee', seg('pbFee', [[0, '0%'], [0.03, '3% a year'], [0.06, '6% a year']], my.fee))}<label class="switch-row"><span>Learned size</span><input type="checkbox" role="switch" id="pbSize"${NS() && NS().useSize ? ' checked' : ''}${NS() ? '' : ' disabled'} /><i class="switch" aria-hidden="true"></i></label><p class="dim" id="pbSizeSay"></p></div></div>
        <div class="plan3" id="pbPlan"></div></section>
      ${M.night}${window.ICTCard.CARD}${M.expect}
      <section class="card" aria-labelledby="pb-r"><h2 id="pb-r">The rules of the day plan</h2><ul class="rules"><li><b>Trend</b><p>One third of a market’s share for every average price closes above: 50, 100 and 200 days.</p></li><li><b>Dip</b><p>Nasdaq and S&amp;P only. After a sharp two-day fall in a long up-trend, hold the full share until price closes above its 5 day average. The worst dip in the test lost 10.1%, and tight stops made it worse.</p></li><li><b>Size</b><p>Three equal shares, nothing borrowed. On a day with a change, set all three back to their part. The learned size makes a share smaller in wild weeks and never bigger.</p></li><li><b>Time</b><p>Decide when the day has closed, trade at the next open. In between there is nothing to do.</p></li></ul><h2 class="h2-next">The rules of the night plan</h2>${M.rules}<h2 class="h2-next">The rules of the ICT plan</h2>${window.ICTCard.RULES}</section>
      <section class="card c7" aria-labelledby="pb-log"><h2 id="pb-log">The last steps</h2><h3 class="h3-log">Day plan</h3><div id="pbLog"><p class="empty">Waits for the daily candles.</p></div><h3 class="h3-log">Night plan</h3><div id="pbNights"><p class="empty">Waits for the daily candles.</p></div></section>
      <section class="card c5" aria-labelledby="pb-t"><h2 id="pb-t">The day plan in the test</h2><p class="lead" id="pbTestFee"></p><div class="figs gap-chart" id="pbTest"></div><p class="say" id="pbTestSay"></p><p class="act"><a class="btn" href="#record">Open the Track Record</a></p></section></div>`;
    h.addEventListener('click', (e) => {
      const b = e.target.closest('button'), g = b && b.closest('.seg'); if (!g) return; if (g.id === 'pbView') my.view = b.dataset.v; else if (g.id === 'pbFee') my.fee = +b.dataset.v; else return; keep(); marks(); paint();
    });
    h.addEventListener('change', (e) => { if (e.target.id === 'pbMoney') { const v = +e.target.value; my.money = v >= 10 ? Math.min(1e8, v) : 0; keep(); e.target.value = MP().money(); paint(); } else if (e.target.id === 'pbSize') NS().useSize = e.target.checked; });
    MP().mount(h); window.ICTCard.mount(h);
  }
  const marks = () => $$('.seg', host).forEach((s) => $$('button', s).forEach((x) => x.setAttribute('aria-pressed', x.dataset.v === String(s.id === 'pbView' ? my.view : my.fee))));

  function today() {
    const l = all(), have = l.filter(Boolean); if (!have.length) { if (late()) { put(q('#pbWord'), 'No prices right now.'); put(q('#pbNow'), 'The price source does not answer. It tries again by itself, and then the plan stands here.'); } return; } const v = l.reduce((a, x) => a + (x ? x.eff : 0), 0) / 3, act = have.filter((x) => x.shut && moved(x)), due = have.filter((x) => !x.shut).map((x) => x.due).sort()[0], M = MP().money();
    put(q('#pbWord'), word(v)); put(q('#pbNow'), `${v ? `${p0(v)} in the market, ${p0(1 - v)} in cash.` : 'The rule holds nothing right now. That is a position too.'} ${act.length ? `To do at the next open: ${act.map((x) => esc(x.name)).join(' and ')}.` : due ? (due > F.now() ? `Next decision ${MP().at(due, F.now())}.` : 'The day has just closed. Its last price is on the way.') : 'The plan for the next open is ready, nothing to change.'}`);
    put(q('#pbPlan'), PLAN.map(([id, name], i) => {
      const x = l[i], m = F.market(id), dial = (v) => `<div class="dial" style="--v:${v == null ? 0 : v.toFixed(3)}"><span class="dial-f"><i></i><strong>${v == null ? '–' : p0(v)}</strong></span></div>`; if (!x) return `<div class="pb"><div class="pb-h">${dial()}<div><h3>${esc(name)}</h3><p class="at">Loading daily candles.</p></div></div></div>`; const r = x.t.row, dip = r.dip && x.useDip, share = M / 3, ch = x.prev ? x.price / x.prev - 1 : null;
      return `<div class="pb${x.eff ? ' some' : ''}"><div class="pb-h">${dial(x.eff)}<div><h3>${esc(name)}</h3><p class="at"><b>${A.price(x.price, m)}</b>${ch != null ? ` <i class="${A.tone(ch)}">${A.pct(ch)}</i>` : ''}</p><p class="call">${esc(call(x))}</p></div></div><ul class="rings avgs">${AVG.map(([k, n], f) => { const on = r.above[f]; return `<li class="${on ? 'on' : dip ? 'dip' : 'off'}">${A.ring(on ? 'on' : '')}<span>${on ? 'Above' : 'Below'} the ${n} day average</span><em>${A.pct(r.close / r[k] - 1, 1)}</em></li>`; }).join('')}</ul><div class="pb-w"><p>${esc(why(x))}</p><p class="cash">${x.eff ? `${cash(share * x.eff)} of its ${cash(share)} share` : `Its ${cash(share)} share waits in cash`}</p></div></div>`;
    }).join(''));
    const s = NS(); if (s) { const c = q('#pbSize'); c.checked = s.useSize; const a = test(1, my.fee), b = test('learn', my.fee); put(q('#pbSizeSay'), `In the 25 year test, ${feeText()}, it cut the worst drop from ${(a.worst * 100).toFixed(1)}% to ${(b.worst * 100).toFixed(1)}%. Growth went from ${(a.growth * 100).toFixed(1)}% to ${(b.growth * 100).toFixed(1)}% a year.`); }
  }
  const feeText = () => (my.fee ? `with a ${p0(my.fee)} yearly holding fee` : 'without a holding fee');
  const tests = {}; const test = (size, fee, rule = 'PLAY') => tests[size + '|' + fee + rule] || (tests[size + '|' + fee + rule] = R.run(window.PROOF_DATA, { size, fee, rule }));

  /* ============================================================ the day candles of a long demo
     The source sends 500 of them and not one more, and the averages need the first 200. So after ten months a demo would lose its first days, one every day, and its result would change by itself.
     While a demo runs, its finished days stay in this browser, and a backup takes them along: [day, open, high, low, close] */
  const PAST = 'ict_v9_days', joined = new Map(); let past = null;
  function whole(id, d) {
    if (!my.start || !d || d.length < 2) return d; const c = joined.get(id); if (c && c.d === d && c.start === my.start) return c.l;
    if (!past) { const o = A.read(PAST, {}) || {}; past = {}; for (const [k] of PLAN) past[k] = (Array.isArray(o[k]) ? o[k] : []).filter((x) => Array.isArray(x) && x.length === 5 && x.every((v) => Number.isFinite(v) && v > 0)).filter((x, i, l) => !i || x[0] > l[i - 1][0]); }
    const p = past[id] || [], at = new Map(p.map((x) => [x[0], x[4]])), first = d[0].time / DAY, same = d.slice(0, 40).filter((b) => at.has(b.time / DAY));
    /* only if both tell the same prices. The first day of the list can lack its Sunday evening, so the kept one is taken for it */
    const fits = same.length > 19 && same.every((b) => Math.abs(at.get(b.time / DAY) / b.close - 1) < 0.01), l = fits ? p.filter((x) => x[0] <= first).map(([k, open, high, low, close]) => ({ time: k * DAY, open, high, low, close })).concat(at.has(first) ? d.slice(1) : d) : d;
    if (!fits || p[p.length - 1][0] < d[d.length - 2].time / DAY) { past[id] = l.slice(0, -1).filter((b) => b.time > my.start - 620 * DAY).map((b) => [b.time / DAY, b.open, b.high, b.low, b.close]); A.write(PAST, past); }
    joined.set(id, { d, l, start: my.start }); return l;
  }

  /* ============================================================ what the demo account needs: the three markets with their candles and sizes, and what just holding them would have made */
  function markets() { const M = PLAN.map(([id, name, useDip]) => { const x = F.quotes.get(id), d = x && x.days; if (!d || d.length < 206) return null; const l = whole(id, d); return { id, name, days: l, useDip, cost: F.market(id).cost, sizes: NS() && NS().useSize ? sizes(id, l) : null }; }); return M.every(Boolean) ? M : null; }
  function holding(M, start, base, times) { const S = M.map((m) => ({ d: m.days, i: m.days.findIndex((x) => x.time >= start), k: 0 })); S.forEach((s) => { s.k = s.i; s.open = s.d[s.i] ? s.d[s.i].open : 0; }); return times.map((t) => S.reduce((a, s) => { while (s.k + 1 < s.d.length && s.d[s.k + 1].time <= t) s.k++; return a + (s.open ? (base / 3) * (s.d[s.k].close / s.open) : base / 3); }, 0) * (1 - my.fee * ((t - times[0]) / (365 * DAY)))); }
  function log() {
    const live = my.view === 'demo'; if (live && !my.start) return put(q('#pbLog'), '<p class="empty">No changes yet.</p>'); const r = MP().run(live); if (!r) return; const l = r.log;
    put(q('#pbLog'), l.length ? C.table(['Date', 'Market', 'Share', 'Price', 'Why'], l.slice(-10).reverse().map((x) => [window.Clock.date(x.time, { ...A.set, timezone: 'UTC' }), esc((PLAN.find((p) => p[0] === x.id) || [])[1]), `${p0(x.from)} to ${p0(x.to)}`, A.price(x.price, F.market(x.id)), esc(x.why)]), 'log trio stack') : '<p class="empty">No changes yet.</p>');
  }

  function proof() {
    const a = test(NS() && NS().useSize ? 'learn' : 1, my.fee), h = test(1, my.fee, 'HOLD'), pc = (v) => `${(v * 100).toFixed(1)}%`, fig = (x, y, z) => `<div class="fig"><span>${x}</span><b>${y}</b><small>${z}</small></div>`;
    put(q('#pbTest'), fig('Growth a year', pc(a.growth), `Just holding ${pc(h.growth)}`) + fig('Worst drop', `−${p0(a.worst)}`, `Just holding −${p0(h.worst)}`) + fig('$5,000 became', cash(a.end), `Just holding ${cash(h.end)}`) + fig('Longest wait', `${Math.round(a.under)} mo`, `For a new high. Just holding ${Math.round(h.under)} mo`));
    put(q('#pbTestFee'), `2001 to 2026, ${feeText()}.`); put(q('#pbTestSay'), 'It made less than just holding, with drops about a third as deep. That is the trade: calmer, not richer. Past results are not a promise.');
  }
  function paint() { today(); log(); proof(); MP().paint(); window.ICTCard.paint(); }
  function page(h) { if (!host) { host = h; build(h); } marks(); paint(); }

  setTimeout(() => { if (all().some(Boolean)) return; if (open()) today(); }, 9200);
  let wait = 0, seen = ''; const stamp = () => PLAN.map(([id]) => { const x = F.quotes.get(id), l = x && x.days; return l && l.length ? `${l.length}|${l[l.length - 1].time}|${x.read || 0}` : ''; }).join(); const soon = () => { if (wait) return; wait = setTimeout(() => { wait = 0; if (open()) { today(); const s = stamp(); if (s !== seen) { seen = s; log(); } } }, 400); };
  A.on('quote', (id) => { if (PLAN.some((p) => p[0] === id)) soon(); }); A.on('night', () => { if (open()) paint(); }); A.on('settings', soon); A.on('plan', () => { if (open()) { marks(); log(); } });
  A.on('account', (w) => { if (open() && w !== 'price' && !my.money && !my.start) paint(); });
  return { page, all, call, PLAN, my, keep, money, markets, holding, whole, stamp };
})();
