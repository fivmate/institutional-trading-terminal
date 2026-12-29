/**
 * Institutional Trading Terminal // A look back at the month
 * One window for the month that the calendar shows:
 *   1. What each hand made, and where that lies among all months of the tests. Every pale dot is one tested month.
 *   2. The mistakes: your own trades that broke a rule, how many and what they cost. Each line walks through the stories of exactly these trades.
 *   3. One thing for the next month, and whether last month's thing was kept.
 *   4. The whole month as one file, for the person or the AI that goes through it with you. No key and no address is in it.
 * Only the last month you looked at is remembered. Every number comes from the trades themselves.
 */
window.MonthReview = (function () {
  'use strict';
  const A = window.App, C = window.Charts, F = window.Feeds, B = window.DayBook, D = window.DemoAccount, P = window.Panels, { $, esc } = A, DAY = 864e5, HOUR = 36e5, KEY = 'ict_v8_month', RISK = 0.005 /* what the AI Pilot risked on one trade in its exam. Its practice still does */;
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], mon = (k) => MON[((k % 12) + 12) % 12], title = (k) => `${mon(k)} ${Math.floor(k / 12)}`, many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, times = (n) => (n === 0 ? 'never' : n === 1 ? 'once' : `${n} times`);
  const dayNo = (t) => window.Clock.parts(t, A.set).day, ym = (d) => { const x = new Date(d * DAY); return x.getUTCFullYear() * 12 + x.getUTCMonth(); }, first = (k) => Math.round(Date.UTC(Math.floor(k / 12), k % 12, 1) / DAY), today = () => dayNo(F.now()), now = () => ym(today());
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), tone = (v) => (Math.abs(v) < 0.005 ? '' : v < 0 ? 'down' : 'up'), cash = (v) => { const a = Math.abs(v); return a < 0.005 ? '$0' : `${v < 0 ? '−' : '+'}$${a >= 9.995 ? Math.round(a).toLocaleString('en-US') : a.toFixed(2)}`; }, plus = (l, f) => l.reduce((a, x) => a + (f(x) || 0), 0);
  const acc = () => A.account, placed = (t) => t.placedAt || t.openedAt || t.closedAt, all = () => acc().done().filter((t) => D.mine(t)).sort((a, b) => placed(a) - placed(b)), monthOf = (t) => ym(dayNo(t.closedAt));

  /* ============================================================ the mistakes. [its name, the one thing for the next month] */
  const KIND = {
    plan: ['Outside your written plan', 'Trade only what your plan allows.'], bias: ['Against the bigger picture', 'Trade only with the bigger picture.'], time: ['At the wrong hour', 'Trade only in the good hours.'], pays: ['Target too close', 'Take only trades that can pay twice the risk.'],
    room: ['Stop too close', 'Give the stop more room, and trade smaller.'], size: ['Too much at risk', 'Risk one percent or less, every time.'], rule: ['Against a rule', 'Keep every rule of the order.'], after: ['Within an hour after a loss', 'After a loss, stop for the day.'], many: ['More than three in one day', 'Three trades a day are enough.'],
    rush: ['In a hurry', 'No trade in a hurry.'], back: ['To win the money back', 'Never trade to win money back.'], sure: ['Too sure', 'Keep the size when you feel sure.']
  }, SAME = { luck: 'room', fees: 'room', risk: 'size', least: 'size', there: 'rule' };
  /* what the check of the order said. New trades carry its marks, older ones only its sentences */
  const SAID = [['plan', /^Not in your plan/], ['bias', /^Against the bigger picture/], ['pays', /less than 2 times/], ['luck', /^Stop inside normal/], ['fees', /^Fees take/], ['risk', /^More than 1%/], ['least', /^Too small for a broker/], ['', /^(Bought|Sold) in|^It is closer|^Another old|^An opposite gap/]];
  function marks(t) {
    const w = t.why; if (w && Array.isArray(w.no)) return w.no; if (t.followed !== false) return []; const o = new Set();
    for (const x of (w && Array.isArray(w.f) ? w.f : [])) if (x[0] === -1) { const h = SAID.find(([, r]) => r.test(String(x[2]))); if (!h) o.add('time'); else if (h[0]) o.add(h[0]); } return o.size ? [...o] : ['rule'];
  }
  /* was a plan signed when this trade was placed? New trades say it themselves, older ones by their date */
  const planned = (t) => { const x = t.why && Array.isArray(t.why.f) ? t.why.f.find((y) => /^(Fits your plan|Not in your plan|No signed plan)/.test(String(y[2]))) : null, B0 = window.Blueprint, at = B0 && B0.at ? B0.at() : 0; return x ? !/^No /.test(x[2]) : at > 0 && placed(t) >= at; };
  /* own trades that ended in this month. Waiting after a loss and the number of trades a day are only looked at without a signed plan. With one, the plan itself decides about them. A day is a day of the calendar beside this window */
  function mistakes(k) {
    const every = all(), l = every.filter((t) => monthOf(t) === k), o = new Map(), bad = new Set(), add = (id, t) => { if (!o.has(id)) o.set(id, new Set()); o.get(id).add(t); bad.add(t); };
    for (const t of l) { for (const m of marks(t)) add(KIND[SAME[m] || m] ? SAME[m] || m : 'rule', t); const b = t.why && t.why.b; if (b > 0 && t.initRiskUsd / b > 0.0105) add('size', t); if (t.j && t.j.f && KIND[t.j.f]) add(t.j.f, t); if (!planned(t) && every.some((p) => p !== t && p.closedAt <= placed(t) && placed(t) - p.closedAt < HOUR && acc().rOf(p) < -0.2)) add('after', t); }
    const n = new Map(); for (const t of every) { const d = dayNo(placed(t)); n.set(d, (n.get(d) || 0) + 1); if (n.get(d) > 3 && monthOf(t) === k && !planned(t)) add('many', t); }
    return { all: l.length, kept: l.filter((t) => !bad.has(t)).length, usd: plus(l, (t) => t.pnl), list: [...o].map(([id, s]) => { const t = [...s]; return { id, t, n: t.length, usd: plus(t, (x) => x.pnl), r: plus(t, (x) => acc().rOf(x)) }; }).sort((a, b) => a.usd - b.usd || b.n - a.n) };
  }
  /* the plan has many lines. Which one was broken most often? */
  function mostly(l) { const n = new Map(); for (const t of l) for (const x of (t.why && t.why.f) || []) if (/^Not in your plan: /.test(x[2])) for (const s of String(x[2]).slice(18).split(', ')) n.set(s, (n.get(s) || 0) + 1); const b = [...n].sort((x, y) => y[1] - x[1])[0]; return b ? b[0] : ''; }

  /* ============================================================ the results, and the months of the tests */
  function pilot() { const X = window.PILOT_DATA, c = X && X.curve && X.curve.bot; if (!c) return []; const y = new Date(X.from), k = y.getUTCFullYear() * 12 + y.getUTCMonth(); return c.map((v, i) => [k + i, v / (i ? c[i - 1] : 1) - 1]); }
  function daily() { const M = window.MyPlan; return M && M.test ? M.test().months.map((m) => [m.k, m.r]) : []; }
  function look(k) {
    B.collect(); const S = B.S, lo = first(k), hi = first(k + 1), ends = [], curve = acc().stats().curve.map((p) => [dayNo(p.t), p.v]), worth = (m) => { const d = first(m); let v = curve.length ? curve[0][1] : acc().balance; for (const p of curve) { if (p[0] >= d) break; v = p[1]; } return Math.max(1, v); };
    for (let d = lo; d < hi; d++) { const o = S.map.get(d); if (o) for (const x of o.rows) if (x.end) ends.push(x); }
    /* every result against the money that was there right before it. So a balance typed in later, or another hand in the same account, changes nothing about it */
    const byId = new Map(acc().list.map((t) => [`demo:${t.id}`, t])), had = new Map(acc().stats().curve.filter((p) => p.id != null).map((p) => [`demo:${p.id}`, p.v - p.p])), gain = (ref, x) => (x && x.prac ? x.r * RISK : had.get(ref) > 0 ? ((byId.get(ref) || {}).pnl || 0) / had.get(ref) : 0), grow = (l) => l.reduce((a, x) => a * Math.max(0, 1 + gain(x.ref, x)), 1) - 1;
    const auto = (x) => (byId.get(x.ref) || {}).mode === 'AUTO', you = ends.filter((x) => x.who === 'you'), bot = ends.filter((x) => x.who === 'bot' && !auto(x)), sig = ends.filter((x) => x.who === 'bot' && auto(x)), ict = ends.filter((x) => x.who === 'ict'), won = (l) => l.filter((x) => x.r > 0.02).length, other = new Map(), rows = [];
    for (const t of all()) { const m = monthOf(t); if (m !== k) other.set(m, (other.get(m) ?? 1) * Math.max(0, 1 + gain(`demo:${t.id}`))); }
    /* its exam risked half a percent on every trade. With another risk the tested months grow or shrink with it, or the comparison would lie */
    const part = (x) => { const t = byId.get(x.ref), b = had.get(x.ref); return x.prac ? RISK : t && b > 0 ? t.initRiskUsd / b : 0; }, parts = bot.map(part).filter((v) => v > 0), times = parts.length ? parts.reduce((a, v) => a + v, 0) / parts.length / RISK : 1, size = Math.abs(times - 1) < 0.06 ? 1 : +times.toFixed(2);
    rows.push({ id: 'you', name: 'You', usd: plus(you, (x) => x.v), pct: you.length ? grow(you) : null, n: you.length, won: won(you), own: true, test: [...other].map(([m, v]) => [m, v - 1]) });
    rows.push({ id: 'bot', name: 'AI Pilot', usd: plus(bot, (x) => x.v), pct: bot.length ? grow(bot) : null, n: bot.length, won: won(bot), size, test: size === 1 ? pilot() : pilot().map(([m, v]) => [m, v * size]) });
    if (ict.length) rows.push({ id: 'ict', name: 'ICT plan', usd: plus(ict, (x) => x.v), pct: grow(ict), n: ict.length, won: won(ict), test: [] });
    if (sig.length) rows.push({ id: 'sig', name: 'Chart signals', usd: plus(sig, (x) => x.v), pct: grow(sig), n: sig.length, won: won(sig), test: [] });
    const M = window.MyPlan, PB = window.Playbook, begun = !!(PB && PB.my.start), r = M && PB ? M.run(begun) : null, m = B.month('plan', k);
    if (r && (m.seen || Math.abs(m.v) >= 0.005)) { let was = r.base; for (const p of r.days) { if (Math.floor(p.time / DAY) >= lo) break; was = p.e; } rows.push({ id: 'plan', name: 'Daily plan', usd: m.v, pct: m.v / was, n: m.n, won: null, as: !begun, was, test: daily() }); }
    return { k, run: k === now(), rows, miss: mistakes(k), worth: worth(k) };
  }
  const place = (r) => { if (r.own || r.pct == null || r.test.length < 24) return ''; const n = r.test.filter((x) => x[1] < r.pct).length, p = Math.min(99, Math.max(1, Math.round((100 * n) / r.test.length))); return n === 0 ? 'Weaker than every tested month.' : n === r.test.length ? 'Better than every tested month.' : `Better than ${p} of 100 tested months.`; };
  const has = (k) => B.month('all', k).n > 0 || !!(window.Playbook && window.Playbook.my.start && B.month('plan', k).seen);

  /* ============================================================ the window */
  const U = { k: 0, R: null, dots: {}, from: null }, dlg = () => $('#month');
  function told(r) {
    if (r.own && !r.n) return 'No trade of yours ended in this month.'; if (!r.n && r.pct == null) return 'No trade ended in this month.';
    return [r.as ? 'As if followed.' : '', r.won != null && r.n ? `${r.won} of ${r.n} won.` : '', r.own ? (r.test.length ? '' : 'Every month of yours adds a dot here.') : place(r)].filter(Boolean).join(' ');
  }
  function next(R) {
    const m = R.miss, top = m.list[0], last = mistakes(R.k - 1), b = last.list[0], again = b ? (m.list.find((x) => x.id === b.id) || { n: 0 }).n : 0; let big, why;
    if (!m.all) { big = 'Trade the demo with your own hand.'; why = 'Twenty trades of your own say more than two. The desk keeps the reason of every single one.'; }
    else if (top) { big = KIND[top.id][1]; why = `${top.usd > 0.005 ? 'It went well this time, but a month only tests rules that were kept. ' : ''}Change one thing at a time. Only then the next month can show whether it helped.`; }
    else if (m.all < 20) { big = 'Change nothing yet.'; why = `${many(m.all, 'trade')} ${m.all === 1 ? 'is' : 'are'} too few to judge the rules. Keep them, and collect more.`; }
    else if (m.usd < 0) { big = 'The rules were kept. Now test the rules.'; why = 'No rule was broken, so the loss belongs to the rules and not to you. Any new rule must first prove itself on the old years.'; }
    else { big = 'Go on exactly like this.'; why = 'The rules were kept and the month was won. The hard part is to do the same again.'; }
    return `<h3>${R.run ? 'From now on' : `For ${mon(R.k + 1)}`}</h3><p class="mr-one">${big}</p><p class="dim">${why}</p>${b && m.all ? `<p class="dim mr-was">In ${mon(R.k - 1)} it was “${KIND[b.id][1].slice(0, -1)}”. Broken ${times(b.n)} then, ${times(again)} now.</p>` : ''}`;
  }
  function wrong(R) {
    const m = R.miss, l = m.list.slice(0, 3), more = m.list.length - l.length; if (!m.all) return '<h3>Mistakes</h3><p class="dim">Nothing to correct yet. Your own trades of the month are checked here one by one.</p>';
    return `<h3>Mistakes <small>${m.kept} of ${many(m.all, 'trade')} without one</small></h3>${l.length ? `<ul class="mr-list num">${l.map((x) => { const s = x.id === 'plan' ? mostly(x.t) : ''; return `<li><button type="button" data-mr="${x.id}" title="Look at ${x.n === 1 ? 'this trade' : 'these trades'}"><b>${KIND[x.id][0]}</b><strong class="${tone(x.usd)}">${cash(x.usd)}</strong><small>${x.n} of ${many(m.all, 'trade')}${s ? `, mostly: ${esc(s)}` : ''}${x.usd > 0.005 ? ', won this time' : ''}</small>${A.ico('chev')}</button></li>`; }).join('')}</ul>${more ? `<p class="dim">And ${more} smaller ${more === 1 ? 'one' : 'ones'}. The file has them all.</p>` : ''}` : '<p class="dim">None found. Every trade kept its rules.</p>'}`;
  }
  function note(R) {
    const l = R.rows.filter((r) => !r.own && r.test.length); if (!l.length) return ''; const n = l.flatMap((r) => r.test), lost = n.filter((x) => x[1] < 0).length / n.length;
    return `Every pale dot is one tested month: ${l.map((r) => `${r.test.length} of the ${r.name === 'AI Pilot' ? `AI Pilot${window.Pilot.mine().length < 35 ? ' with all 35 markets' : ''}` : 'daily plan'}`).join(', ')}. About ${Math.round(lost * 10)} in 10 of them lost money. So one bad month is normal, and one good month is no proof.${l.some((r) => r.size && r.size !== 1) ? ' The months of the AI Pilot are shown with the risk you chose.' : ''}`;
  }
  /* what scrolls lies inside the window, so the bar at its side ends at the round corners */
  const box = () => { const d = dlg(); if (!$('.mr-in', d)) d.innerHTML = '<div class="mr-in"></div>'; return $('.mr-in', d); };
  function paint(fresh = true) {
    const d = box(), R = U.R, k = R.k, lo = Math.min(B.S.today ? ym(B.S.from) : k, k), far = (s) => { for (let x = k + s; x >= lo && x <= now(); x += s) if (has(x)) return x; return null; }, arrow = (s, name) => { const x = far(s); return `<button type="button" class="tool ${name}" data-turn="${x == null ? s : x - k}"${x == null ? ' hidden' : ` aria-label="${title(x)}" title="${title(x)}"`}>${A.ico('chev')}</button>`; };
    d.innerHTML = `<header class="mr-h"><div><h2 id="monthTitle" tabindex="-1">${title(k)}</h2><p>${R.run ? 'A look back, so far' : 'A look back'}</p></div><div class="mr-n">${arrow(-1, 'prev')}${arrow(1, 'next')}<button type="button" class="tool" data-shut aria-label="Close">${A.ico('close')}</button></div></header>
      <section class="mr-pic">${R.rows.map((r) => `<div class="mr-r" data-row="${r.id}"><div class="mr-t"><span>${r.name}</span><b class="num">${r.n || r.pct != null ? cash(r.usd) : '–'}${r.pct == null ? '' : `<i>${A.pct(r.pct, 1)}</i>`}</b><small>${told(r)}</small></div><div class="mr-c"></div></div>`).join('')}<div class="mr-r mr-x"><div></div><div class="mr-c"></div></div><p class="dim">${note(R)}</p></section>
      <section class="mr-two"><div>${wrong(R)}</div><div>${next(R)}</div></section>
      <footer class="mr-f"><button type="button" class="btn sun" data-mr="save">${A.ico('down')}Save ${mon(k)} as one file</button><p>Every trade with its reasons and your notes, every day, the big news and your own dates, the rules and the settings. Give it to whoever goes through the month with you. Keys and addresses are not in it.</p></footer>`;
    draw(fresh);
  }

  /* ============================================================ the picture. All rows share one scale, so a dot further right is a better month in every row */
  function draw(fresh) {
    const d = dlg(), R = U.R; if (!d.open || !R) return; const v = R.rows.flatMap((r) => [...r.test.map((x) => x[1]), r.pct ?? 0]), lo = Math.min(-0.05, ...v), hi = Math.max(0.05, ...v), M = 13, S = (W) => (x) => M + ((x - lo) / (hi - lo)) * (W - 2 * M), f = (x) => +x.toFixed(1); d.classList.toggle('still', !fresh || calm.matches); U.dots = {};
    for (const r of R.rows) {
      const el = $(`[data-row="${r.id}"] .mr-c`, d), W = el.clientWidth, X = S(W), s = W > 440 ? 4.8 : 3.7, bins = new Map(); let far = 0;
      const l = r.test.map(([k, x]) => { if (r.own) return [X(x), 0, k, x]; const b = Math.round(X(x) / s), n = bins.get(b) || 0; bins.set(b, n + 1); const y = (b % 2 ? (n % 2 ? 1 : -1) * (Math.floor(n / 2) + 0.5) : (n % 2 ? 1 : -1) * Math.ceil(n / 2)) * s; far = Math.max(far, Math.abs(y)); return [b * s, y, k, x]; });
      const H = Math.round(Math.max(r.own ? 58 : 66, 2 * far + 26)), y = H / 2, x0 = X(0), p = r.pct == null ? null : X(r.pct); U.dots[r.id] = { l: l.map(([a, c, k, x]) => [a, c + y, k, x]), p: p == null ? null : [p, y, r.k, r.pct] };
      const say = `${r.name}: ${r.pct == null ? 'no result in this month' : `${A.pct(r.pct, 1)} in ${title(R.k)}`}.${r.test.length > 1 ? ` The ${r.own ? 'other' : 'tested'} months lie between ${A.pct(Math.min(...r.test.map((q) => q[1])), 1)} and ${A.pct(Math.max(...r.test.map((q) => q[1])), 1)}.` : ''}`;
      el.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(say)}"><line class="mr-z" x1="${C.mid(x0)}" x2="${C.mid(x0)}" y1="0" y2="${H}"/><line class="mr-w" x1="0" x2="${W}" y1="${C.mid(y)}" y2="${C.mid(y)}"/><g class="mr-d${r.own ? ' own' : ''}">${l.map(([a, c]) => `<circle cx="${f(a)}" cy="${f(c + y)}" r="${r.own ? 4.2 : f(s * 0.36)}"/>`).join('')}</g>${p == null ? '' : `<g class="mr-m ${r.pct < 0 ? 'lost' : 'won'}" style="--from:${f(x0 - p)}px"><circle class="g" cx="${f(p)}" cy="${y}" r="22"/><circle class="k" cx="${f(p)}" cy="${y}" r="11.5"/><circle class="p" cx="${f(p)}" cy="${y}" r="7"/></g>`}</svg>`;
    }
    const ax = $('.mr-x .mr-c', d), W = ax.clientWidth, X = S(W), step = hi - lo > 0.7 ? 0.2 : 0.1, t = []; for (let a = Math.ceil(lo / step) * step; a <= hi + 1e-9; a += step) t.push(Math.abs(a) < 1e-9 ? 0 : a);
    ax.innerHTML = `<svg width="${W}" height="22" viewBox="0 0 ${W} 22" aria-hidden="true">${t.map((a) => `<text x="${f(X(a))}" y="15" text-anchor="${X(a) < 26 ? 'start' : X(a) > W - 26 ? 'end' : 'middle'}">${a === 0 ? '0%' : A.pct(a, 0)}</text>`).join('')}</svg>`;
  }
  function tip(e) {
    const el = e.target.closest('.mr-c'), row = el && el.closest('[data-row]'), D0 = row && U.dots[row.dataset.row]; if (!D0) return C.hideTip(); const b = el.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, r = U.R.rows.find((q) => q.id === row.dataset.row); let best = null, far = 13;
    for (const q of D0.l) { const g = Math.hypot(q[0] - x, q[1] - y); if (g < far) { far = g; best = q; } } if (D0.p && Math.hypot(D0.p[0] - x, D0.p[1] - y) < 14) best = [...D0.p.slice(0, 2), U.R.k, D0.p[3], true]; if (!best) return C.hideTip();
    C.showTip(`<b>${title(best[2])}</b><div><span>${r.name}${best[4] || r.own ? '' : ', test'}</span><strong>${A.pct(best[3], 1)}</strong></div>`, e.clientX, e.clientY);
  }

  /* ============================================================ the month as one file. Every field is taken by its name: what is not on these lists never gets in */
  const pick = (o, names) => { const r = {}; if (o && typeof o === 'object') for (const n of names) if (o[n] !== undefined) r[n] = o[n]; return r; }, flat = (o, names) => { const r = {}; for (const n of names) if (o && ['number', 'boolean', 'string'].includes(typeof o[n])) r[n] = o[n]; return r; }, W = (s) => s.split(' ');
  const TRADE = W('id mode symbol tf session grade model note signalId side entry sl tp tp2 initSL initTP initRisk initRiskUsd plain night nights qty lots cost placedAt openedAt closedAt exitPrice booked expires own status pnl realizedPnl followed'), WHY = W('v k f ev z a w i no b'), PRACT = W('id c way side d t en sl risk atr x end px stop r open leave usd score m'), LOG = W('t k e i took won lost'), SIGN = W('id time side entry sl tp1 tp2 model grade session score st r openedAt closedAt filledAt endedAt exit reason'), MONEY = W('risk maxRisk dayLoss losses openRisk cooldown dayTrades autopilot xmasRest lotPoint signals');
  const leaf = (t) => { const j = t.j || {}, old = !!t.j && !t.jr && !!j.n; let a = null; try { a = t.v === 5 && D.mine(t) && window.TradeStory ? window.TradeStory.page(t) : null; } catch (_) { /* a page that cannot be written leaves the file whole */ } if (!a && !t.j) return {}; return { journal: { feeling: j.f === 'none' ? '' : j.f || (a ? a.f : ''), howItWent: (old ? '' : j.n) || (a ? a.went : ''), ...(old ? { nervous: j.n } : {}), learned: j.l || (a ? a.learn : ''), logic: j.w || (a ? a.why.map(([k, v]) => `${k}: ${v}`).join('\n') : ''), yours: [['f', 'feeling'], ['n', old ? 'nervous' : 'howItWent'], ['l', 'learned'], ['w', 'logic']].filter(([k]) => j[k] && j[k] !== 'none').map(([, n]) => n) } }; };
  const trade = (t) => ({ ...pick(t, TRADE), ...(t.rule ? { rule: pick(t.rule, W('way d t')) } : {}), ...(t.why ? { why: pick(t.why, WHY) } : {}), ...leaf(t) });
  function pack(k) {
    const lo = first(k), hi = first(k + 1), inside = (t) => { if (!(t > 0)) return false; const d = dayNo(t); return d >= lo && d < hi; }, onDay = (t) => Math.floor(t / DAY) >= lo && Math.floor(t / DAY) < hi, safe = (f) => { try { const v = f(); return v === undefined ? null : v; } catch (_) { return null; } }, utc = (t) => (t > 0 ? new Date(t).toISOString() : null);
    const R = look(k), S = B.S, L = window.Pilot, M = window.MyPlan, PB = window.Playbook, BP = window.Blueprint, Z = window.Aftermath, a = acc(), run = safe(() => M.run(!!PB.my.start));
    const days = []; for (let d = lo; d < hi && d <= S.today; d++) { const o = S.map.get(d); if (o) days.push({ day: new Date(d * DAY).toISOString().slice(0, 10), you: o.v.you, aiPilot: o.v.bot, ictPlan: o.v.ict, dailyPlan: o.v.plan, ended: o.n }); }
    return {
      what: 'One month of the Institutional Trading Terminal, saved for a review. All money is demo money. R is the result divided by the risk of the trade.', month: `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, '0')}`, complete: !R.run, saved: utc(Date.now()), daysAreIn: A.set.timezone, accountAtStart: R.worth, accountNow: a.balance,
      results: R.rows.map((r) => ({ who: r.name, dollars: r.usd, share: r.pct, trades: r.n, won: r.won, asIfFollowed: r.as || undefined, tested: r.own || !r.test.length ? undefined : { months: r.test.length, lost: r.test.filter((x) => x[1] < 0).length, betterThan: r.pct == null ? null : r.test.filter((x) => x[1] < r.pct).length }, otherMonths: r.own ? r.test.map(([m, v]) => [title(m), v]) : undefined })),
      mistakes: { trades: R.miss.all, keptEveryRule: R.miss.kept, list: R.miss.list.map((x) => ({ id: x.id, name: KIND[x.id][0], trades: x.n, dollars: x.usd, r: x.r, tradeIds: x.t.map((t) => t.id) })) },
      days, trades: a.list.filter((t) => inside(t.closedAt) || inside(t.openedAt) || inside(t.placedAt)).map((t) => ({ by: D.mine(t) ? 'You' : D.whoOf(t), placedUtc: utc(t.placedAt), openedUtc: utc(t.openedAt), closedUtc: utc(t.closedAt), resultInR: a.active(t) ? null : a.rOf(t), ...trade(t) })),
      aiPilot: safe(() => ({ level: A.bot.level, learnedFrom: L.S.B.n, practice: [...L.S.done.filter((q) => onDay(q.end) || onDay(q.t)), ...L.S.live.filter((q) => q.t && Math.floor(q.t / DAY) < hi)].map((q) => pick(q, PRACT)), days: L.S.log.filter((x) => onDay(x.t)).map((x) => pick(x, LOG)) })),
      dailyPlan: run ? { started: utc(PB.my.start), asIfFollowed: !PB.my.start, startMoney: run.base, days: run.days.filter((p) => onDay(p.time)).map((p) => [new Date(p.time).toISOString().slice(0, 10), p.e]), changes: run.log.filter((x) => onDay(x.time)), nights: run.nights.filter((x) => x.d + 1 >= lo && x.d + 1 < hi) } : null,
      signals: safe(() => Object.entries(A.read('ict_v5_signals', {})).flatMap(([on, s]) => (s.list || []).filter((g) => inside(g.time)).map((g) => ({ chart: on, timeUtc: utc(g.time), ...pick(g, SIGN) })))),
      /* what the terminal has found out so far. Nobody is asked for it now. A move is only there when so much time had passed */
      news: safe(() => Z.list(F.now(), true, F.now() - (lo - 1) * DAY).filter((g) => inside(g.ts)).map((g) => { const h = Z.headline(g.ts); return { timeUtc: utc(g.ts), what: g.all.map((e) => e.title), numbers: g.all.map((e) => Z.figures(e)), headline: h ? { text: h[0], from: h[1], link: h[2] } : null, moves: Object.fromEntries(g.ids.map((id) => [id, Z.kept(g.ts, id)]).filter((x) => Array.isArray(x[1])).map(([id, x]) => [id, Object.fromEntries([15, 60, 240].map((m) => [`${m}min`, x[1] >= m ? Z.read(x, m).v : null]))])) }; })),
      settings: { favourites: safe(() => [...window.Markets.favs]), account: flat(a.rules, MONEY), signals: safe(() => flat(A.rules, Object.keys(window.ICTEngine.DEFAULTS))), news: safe(() => flat(window.NewsRadar.prefs(), W('includeMed shieldEnabled'))), writtenPlan: safe(() => (BP.plan() ? { ...pick(BP.plan(), BP.Q.map((q) => q.id)), signed: utc(BP.at()) } : null)), clock: A.set.timezone }
    };
  }
  /* long numbers are cut after ten digits, nobody needs more */
  const text = (k) => JSON.stringify(pack(k), (_, v) => (typeof v === 'number' && !Number.isInteger(v) ? +v.toPrecision(10) : v), 1), file = (k) => `month-${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, '0')}.json`;
  function save(k) { P.download(file(k), text(k), 'application/json'); P.toast(`<b>${title(k)} is saved.</b> The file ${file(k)} is in your downloads.`); }

  /* ============================================================ open, close, turn */
  function open(k = now()) {
    const d = dlg(); C.hideTip(); if (!d._on) { d._on = true; wire(d); } if (!d.open) { U.from = document.activeElement; d.showModal(); } U.k = k; U.R = look(k); had = window.Playbook ? window.Playbook.stamp() : ''; paint(); box().scrollTop = 0; $('#monthTitle').focus({ preventScroll: true }); if (k < now()) A.write(KEY, { ...A.read(KEY, {}), seen: Math.max(k, A.read(KEY, {}).seen || 0) });
  }
  function wire(d) {
    d.addEventListener('close', () => { if (d.open) return; C.hideTip(); d.innerHTML = ''; U.R = null; const f = U.from && !U.from.isConnected && U.from.dataset.month ? $('.mr-go') : U.from; U.from = null; if (f && f.isConnected && f.focus && (!document.activeElement || document.activeElement === document.body)) f.focus({ preventScroll: true }); });
    d.addEventListener('click', (e) => {
      if (e.target === d || e.target.closest('[data-shut]')) return d.close(); const t = e.target.closest('[data-turn]'), m = e.target.closest('[data-mr]'); if (t) return open(U.k + +t.dataset.turn); if (!m) return; if (m.dataset.mr === 'save') return save(U.k);
      const x = U.R.miss.list.find((q) => q.id === m.dataset.mr); if (x) { const l = x.t.slice().sort((a, b) => b.closedAt - a.closedAt).map((q) => `demo:${q.id}`); window.TradeStory.open(l[0], { list: l }); }
    });
    d.addEventListener('pointermove', tip); d.addEventListener('pointerdown', tip); d.addEventListener('pointerleave', () => C.hideTip()); d.addEventListener('scroll', () => C.hideTip(), { passive: true, capture: true });
    let w = 0; new ResizeObserver(() => { if (d.open && U.R && Math.abs(d.clientWidth - w) > 1) { if (w) draw(false); w = d.clientWidth; } }).observe(d);
  }

  /* the button under the calendar. In the first week of a new month it offers the month that has just ended */
  function button(k) { const day = new Date(B.S.today * DAY).getUTCDate(), n = ym(B.S.today), x = k === n && day <= 7 && has(k - 1) && (A.read(KEY, {}).seen || 0) < k - 1 ? k - 1 : has(k) ? k : null; return x == null ? '' : `<button type="button" class="btn line small mr-go" data-month="${x}">Look back at ${mon(x)}</button>`; }
  /* the day candles of the daily plan can arrive after the window has opened: then it is drawn once more, without any movement */
  let had = '', soon = 0; A.on('quote', (id) => {
    const d = $('#month'), P2 = window.Playbook; if (soon || !d || !d.open || !P2 || !P2.PLAN.some((p) => p[0] === id) || P2.stamp() === had) return;
    soon = setTimeout(() => {
      soon = 0; if (!d.open) return; had = P2.stamp(); const y = box().scrollTop, at = document.activeElement, key = at && d.contains(at) ? ['data-turn', 'data-mr', 'data-shut', 'id'].filter((n) => at.hasAttribute(n)).map((n) => `[${n}="${CSS.escape(at.getAttribute(n))}"]`)[0] : '';
      U.R = look(U.k); paint(false); box().scrollTop = y; const b = key && $(key, d); if (b) b.focus({ preventScroll: true });
    }, 300);
  });
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-month]'); if (b) { e.preventDefault(); open(+b.dataset.month); } });
  /* one short message on the first days of a new month */
  function remind() { const s = A.read(KEY, {}), k = now() - 1, day = new Date(today() * DAY).getUTCDate(); if (day > 7 || Math.max(s.seen || 0, s.told || 0) >= k || $('dialog[open]')) return; B.collect(); if (!(B.month('you', k).n || B.month('bot', k).n || B.month('ict', k).n)) return; A.write(KEY, { ...s, told: k }); P.toast(`<b>${mon(k)} is complete.</b> <a href="#ledger" data-month="${k}">Look back at it</a>`, '', 14000); }
  setTimeout(remind, 25e3);
  return { open, look, mistakes, pack, text, file, save, button, has, remind, KIND, U };
})();
