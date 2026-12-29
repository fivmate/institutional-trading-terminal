/**
 * Institutional Trading Terminal // Quant Lab
 * The room where you can watch the bot learn. night_shift.js does the learning, this file only shows it:
 * every month it learned from, six exams, the expected move, the sizes, the lessons, the sweeps and the memory of your own trades.
 */
window.QuantLab = (function () {
  'use strict';
  const A = window.App, C = window.Charts, F = window.Feeds, E = window.ICTEngine, M = window.AdaptiveMemory, P = window.Panels, { $, $$, esc, live } = A, MIN = 6e4, DAY = 864e5, Q = 9e5;
  const S = { host: null, sel: null, id: '', way: 'proven', more: false, got: null, ask: 0 }, NS = () => window.NightShift;
  const put = (el, html) => { if (el && el._h !== html) { el._h = html; el.innerHTML = html; } }, q = (s) => $(s, S.host);
  const p0 = (v) => `${Math.round(v * 100)}%`, num = (v) => Math.round(v).toLocaleString('en-US'), many = (n, one, more) => `${num(n)} ${n === 1 ? one : more || one + 's'}`, r2 = A.rText;
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const dayName = (cut) => new Date(E.ny(cut).day * DAY).toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

  /* ============================================================ what it learned from: one column a month, finished setups that won and lost, your own days on top */
  let months = [], at = -1;
  const monthName = (k) => `${MON[+k.slice(5) - 1]} ${k.slice(0, 4)}`;
  function city() {
    const el = q('#lcity'); if (!el || !el.clientWidth) return; const W = Math.max(280, Math.round(el.clientWidth)), big = W > 640, H = big ? 400 : 290, L = 40, top = 30, base = H - 28, rows = NS().rows(), own = NS().exam().own, N = rows.length, map = new Map(), F1 = (v) => +v.toFixed(3);
    const month = (k) => { let m = map.get(k); if (!m) map.set(k, (m = { k, n: 0, s: 0, won: 0, own: 0, ownWon: 0 })); return m; };
    rows.forEach((r, i) => { const m = month(new Date(r.end).toISOString().slice(0, 7)), mine = i >= N - own, w = r.r > 0; m.n++; m.s += r.r; if (w) m.won++; if (mine) { m.own++; if (w) m.ownWon++; } });
    const now = new Date(F.now()).toISOString().slice(0, 7); month(now); const all = [...map.values()].sort((x, y) => (x.k < y.k ? -1 : 1)); months = all.slice(-Math.max(8, Math.floor((W - L) / 14)));
    const slot = (W - L) / months.length, bw = Math.max(C.hair(), C.px(Math.min(24, slot * 0.74))), hi = Math.max(10, ...months.map((m) => m.n)) * 1.04, Y = (v) => base - ((base - top) * v) / hi; let g = '';
    for (const v of C.niceTicks(0, hi, big ? 4 : 3)) g += `<path class="g" d="M${L} ${C.mid(Y(v))}H${W}"/><text x="${L - 9}" y="${F1(Y(v) + 4.5)}" text-anchor="end">${v}</text>`;
    /* from the ground up: won, lost, and your own days; every part has a small gap to the next one, only the top is round */
    const part = (cls, x, a, b, last) => { const y = C.px(Y(b)), h = C.px(Y(a)) - y - (last ? 0 : C.px(1.6)), r = last ? Math.min(4, bw / 2, h) : 0; return h < 0.6 ? '' : `<path class="${cls}" d="M${F1(x)} ${F1(y + h)}V${F1(y + r)}q0 -${F1(r)} ${F1(r)} -${F1(r)}h${F1(bw - 2 * r)}q${F1(r)} 0 ${F1(r)} ${F1(r)}V${F1(y + h)}z"/>`; };
    months.forEach((m, j) => {
      const x = C.px(L + j * slot + (slot - bw) / 2), won = m.won - m.ownWon, old = m.n - m.own; g += part('won', x, 0, won, won === m.n) + part('lost', x, won, old, old === m.n) + part('own', x, old, m.n, true);
      if (m.k === now) { const cx = x + bw / 2, near = Math.ceil(46 / slot), y = Y(Math.max(...months.slice(Math.max(0, j - near * 2)).map((z) => z.n))) - 12; g += `${NS().busy ? `<circle class="pulse" cx="${F1(cx)}" cy="${F1(y - 20)}" r="4"/>` : ''}<text class="nowt" x="${F1(Math.min(cx, W - 34))}" y="${F1(y)}" text-anchor="middle">This month</text>`; }
      if (m.k.endsWith('-01') || (!j && months.slice(1, 5).every((z) => !z.k.endsWith('-01')))) g += `<text x="${F1(x)}" y="${H - 7}">${m.k.slice(0, 4)}</text>`;
    });
    put(q('#lcsum'), `${num(N)} finished setups in ${all.length} months${months.length < all.length ? `, the newest ${months.length} are drawn` : ''}`);
    const hits = months.map((m, j) => `<rect class="hit" data-i="${j}" x="${F1(L + j * slot)}" y="${top - 8}" width="${F1(slot)}" height="${base - top + 8}"/>`).join('');
    put(el, `<svg class="lc" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" tabindex="0" aria-label="What it learned from: ${num(N)} finished setups in ${all.length} months. Arrow keys read a month.">${g}${hits}</svg>`);
  }
  function tipOf(i, x, y) {
    const m = months[i]; if (!m) return C.hideTip(); at = i; $$('.lc .hit.on', S.host).forEach((h) => h.classList.remove('on')); const h = $(`.lc .hit[data-i="${i}"]`, S.host); if (h) h.classList.add('on'); const b = h && h.getBoundingClientRect(), n = m.n;
    C.showTip(`<b>${monthName(m.k)}</b><div><span>Finished setups</span><strong>${n}</strong></div>${n ? `<div><i class="key box won"></i><span>Won</span><strong>${m.won}, ${p0(m.won / n)}</strong></div><div><i class="key box lost"></i><span>Lost</span><strong>${n - m.won}</strong></div><div><span>Average result</span><strong>${r2(m.s / n)}</strong></div>` : ''}${m.own ? `<div><i class="key box own"></i><span>From your own days</span><strong>${m.own}</strong></div>` : ''}`, x ?? b.right, y ?? b.top + b.height * 0.5);
  }
  const tipOff = () => { C.hideTip(); $$('.lc .hit.on', S.host).forEach((h) => h.classList.remove('on')); };
  const pick = () => { const n = NS().nights.length; return S.sel == null || S.sel >= n ? n - 1 : S.sel; };

  /* ============================================================ the report of one night, printed on paper */
  function slip() {
    const el = q('#lslip'); if (!el) return; const L = NS().nights, i = pick(), n = L[i], b = NS().busy, t = F.now(), cut = NS().lastClose(t), row = (k, v) => `<li><span>${k}</span><b>${v}</b></li>`; let body = '';
    if (n) {
      const was = L[i - 1], sizes = was ? F.MARKETS.filter((m) => n.sz[m.id] && was.sz[m.id] && n.sz[m.id] !== was.sz[m.id]).map((m) => row(`${esc(m.name)} size`, `${p0(was.sz[m.id])} to ${p0(n.sz[m.id])}`)) : [], small = F.MARKETS.filter((m) => n.sz[m.id] < 1);
      const step = (d, name) => `<button type="button" class="tool small" data-l="${d < 0 ? 'back' : 'fwd'}" aria-label="${name}"${L[i + d] ? '' : ' disabled'}>${A.ico('chev')}</button>`;
      body = `<div class="ph"><h3>${esc(dayName(n.cut))}</h3>${L.length > 1 ? step(-1, 'The day before') + step(1, 'The day after') : ''}</div><ul>${row('New setups studied', n.n || (n.cut <= window.NightShift.seeds.upto ? 'day already known' : 0))}${n.g[0] ? row('Expected moves checked', n.g[0]) + row('Inside the 80% range', `${n.g[2]}, ${p0(n.g[2] / n.g[0])}`) : row('Expected moves checked', 'from tomorrow')}${n.sw ? row('Swept levels', n.sw) + row('Turned around', n.sw < 20 ? `${n.st} of ${n.sw}` : p0(n.st / n.sw)) : ''}${sizes.join('')}${(n.ch || []).map((c) => row(c[0] === 'proven' ? (c[2] === undefined ? 'Proven' : c[2] ? 'Proven worse' : 'Proven better') : c[0] === 'open' ? 'No longer proven' : 'Dropped', esc(c[1]))).join('')}</ul><p>${(n.ch || []).length ? '' : 'No lesson was newly proven or dropped. '}${small.length ? `Wilder than usual: ${small.map((m) => esc(m.name)).join(', ')}.` : 'All markets move as usual.'}</p>`;
    } else body = '<h3>No day studied yet</h3><p>The first study starts by itself about 20 seconds after the page opens. It usually takes less than a minute, and you can keep working.</p>';
    const due = NS().at < cut, tell = b ? `<p class="busy"><b>Studying ${esc(b.name || 'the markets')}</b>, ${b.i} of ${b.of}</p><span class="meter"><i style="width:${Math.round((100 * Math.max(0, b.i - 0.5)) / Math.max(1, b.of))}%"></i></span>` : `<p>${!A.lead ? 'Another open tab is doing the studies.' : due ? 'The next study starts in a moment.' : `Next study: ${A.full(E.nyAt(E.ny(cut).day + 1, 1021))}, after the New York close.`}</p>`;
    put(el, `<div class="paper">${body}</div><div class="night-ctl">${tell}<div class="row"><button type="button" class="btn sun" data-l="study"${b || !A.lead ? ' disabled' : ''}>${b ? 'Studying' : 'Study now'}</button><label class="switch-row"><span>Let lessons act</span><input type="checkbox" role="switch" data-l="act"${NS().act ? ' checked' : ''} /><i class="switch" aria-hidden="true"></i></label></div></div>`);
  }

  /* ============================================================ six exams */
  let sizeTest = null;
  function exams() {
    const x = NS().exam(), r = NS().rangeScore(), act = NS().act, rx = NS().reactions(), n = rx.reduce((a, z) => a + z.n, 0), turned = rx.reduce((a, z) => a + z.n * z.turned, 0) / (n || 1), T = window.TrackRecord; if (!sizeTest) sizeTest = [T.run(window.PROOF_DATA, { size: 1 }), T.run(window.PROOF_DATA, { size: 'learn' })]; const [a, b] = sizeTest, dp = (v) => `${(v * 100).toFixed(1)}%`;
    const card = (name, ok, on, big, line, use) => `<li class="ex${ok ? ' ok on' : ''}"><div class="ex-h">${A.ring(ok ? 'on' : '')}<h3>${name}</h3><em>${ok ? (on ? 'Passed, in use' : 'Passed, switched off') : 'Not passed, not used'}</em></div><strong>${big}</strong><p>${line}</p><small>${use}</small></li>`;
    put(q('#lexams'), card('Expected move', r.pass, true, dp(r.in80), `of ${num(r.n)} old forecasts ended inside the 80% range${r.own[0] ? `, ${num(r.own[0])} of them from your days` : ''}.`, 'Draws the likely high and low and the size of the next candles on the chart, and checks your stop in the Order Desk.')
      + card('Mood', b.worst < a.worst, NS().useSize, dp(b.worst), `worst drop of the Daily Playbook with the learned size, ${dp(a.worst)} without. Growth was a little lower too: ${dp(b.growth)} against ${dp(a.growth)} a year, before any holding fee.`, 'Makes the Daily Playbook smaller in wild weeks. Never bigger.')
      + card('Fees', x.fees.pass, act, r2(x.fees.lo.avg), `a setup when fees took under 10% of the risk, ${r2(x.fees.hi.avg)} when they took more.`, x.fees.pass ? 'Plain arithmetic: the same setups, but more of the win goes to the broker. The AI Pilot skips chart signals that pay more than 10%. In the newest cases alone the difference was small.' : 'The AI Pilot does not use this rule at the moment, because the difference is not clear enough.')
      + card('Setups', x.setups.pass, act, r2(x.setups.yes.avg), `for setups its lessons would take, ${r2(x.setups.no.avg)} for the ones they would skip.${x.setups.pass ? '' : ' That can still be luck.'}`, x.setups.pass ? 'The AI Pilot skips the setups that did worse.' : 'The AI Pilot waits until the difference is too big to be luck.')
      + card('Direction', false, false, '50.9%', 'of 290,404 answers were right when the 30 most similar moments of the past pointed the way, on 1 minute to 12 hour charts. A coin flip gives 50%.', 'Not used for any trade. The layer Direction draws it on the chart if you switch it on. Counted on 2026-12-23 with gold, Nasdaq, S&amp;P 500, euro and Bitcoin.')
      + card('Reactions', false, false, dp(turned), `of ${num(n)} swept levels turned around. A coin flip gives 50%.`, 'Shown as a warning: a sweep alone is not a reason to trade.'));
  }

  /* ============================================================ where price should stay */
  async function range(id = S.id || live.id || A.lay.symbol) {
    if (!(F.market(id) || {}).tested) id = F.MARKETS[0].id; /* another market is open: the forecasts here belong to the tested eight */
    S.id = id; $$('#lpick button', S.host).forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === id)); const mine = ++S.ask;
    if (id === live.id && live.m15.length) S.got = { id, bars: live.m15, cone: NS().cone(id) }; else if (!live.id || (id === live.id && live.state === 'load')) return; /* the live market is on its way */
    if (!S.got || S.got.id !== id || !S.got.cone) { put(q('#lhz'), '<p class="dim">Loading candles.</p>'); try { const g = await NS().look(id); if (mine !== S.ask) return; S.got = { id, at: F.now(), ...g }; } catch (_) { if (mine === S.ask) put(q('#lhz'), '<p class="bad">No candles for this market right now. Try again in a minute.</p>'); return; } }
    drawRange(); if (id !== live.id && !(F.now() - S.got.at < 9e5)) renew(id);
  }
  /* the forecast of a market that is not on the chart gets new candles every quarter of an hour */
  let asking = false; async function renew(id) { if (asking) return; asking = true; try { const g = await NS().look(id); if (S.id === id) { S.got = { id, at: F.now(), ...g }; drawRange(); } } catch (_) { /* the next minute asks again */ } finally { asking = false; } }
  function drawRange() {
    const g = S.got, m = F.market(S.id); if (!g || !g.cone || !S.host.offsetParent) return; const c = g.cone, shut = F.closed(g.bars, Q).slice(-44), at = (n) => c.pts[Math.min(n, c.pts.length) - 1], pr = (v) => A.price(v, m);
    C.fan(q('#lfan'), { past: shut.map((b) => ({ t: b.time + Q, v: b.close })), pts: c.pts, height: innerWidth < 700 ? 300 : 420, y: pr, x: (t) => A.full(t), tick: (t) => A.time(t), label: `${m.name}: the last hours and where price will probably be in the next eight${m.kind === 'crypto' ? '' : ' of trading'}` });
    put(q('#lhz'), `${[[4, 1], [16, 4], [32, 8]].map(([n, k]) => { const p = at(n), t = `${k} ${m.kind === 'crypto' ? '' : 'trading '}hour${k > 1 ? 's' : ''}`; return `<div class="hz"><span>In ${t}</span><b>${pr(p.lo)}<i>to</i>${pr(p.hi)}</b><small>${(p.w[1] * 100).toFixed(2)}% each way, 8 times in 10</small></div>`; }).join('')}<p class="dim">${esc(m.name)} moves ${c.mood > 1.12 ? `${c.mood.toFixed(1)} times as much as in the last weeks.` : c.mood < 0.88 ? 'less than in the last weeks.' : 'about as much as in the last weeks.'}</p>`);
    const s = NS().rangeScore(S.id); put(q('#lscore'), s.n ? `Checked on ${num(s.n)} old forecasts of ${esc(m.name)}: ${p0(s.half)} ended inside the 50% range, ${p0(s.in80)} inside the 80% range and ${p0(s.in95)} inside the 95% range.` : '');
    const h = NS().rhythm(S.id), now = E.ny(F.now()).hour; if (h) C.bars(q('#lrhythm'), { cats: h.map((_, i) => String(i).padStart(2, '0')), catName: (i) => `${String(i).padStart(2, '0')}:00 to ${String((i + 1) % 24).padStart(2, '0')}:00 New York`, height: 330, left: 58, y: (v) => `${(v * 100).toFixed(2)}%`, tipY: (v) => (v ? `${(v * 100).toFixed(2)}%` : 'Closed'), series: [{ name: 'Usual move in this hour', values: h, cls: 's2' }], tones: (v, i) => (i === now ? 's1' : 's2'), label: `Usual move of ${m.name} in every hour of the New York day` });
  }

  /* ============================================================ how big: today's mood of every market */
  function moods() {
    put(q('#lmood'), F.MARKETS.map((m) => { const x = NS().mood(m.id); return `<li class="dial" style="--v:${x ? x.last.toFixed(3) : 0}"><span class="dial-f"><i></i><strong>${x ? p0(x.last) : '–'}</strong></span><b>${esc(m.name)}</b><small>${x ? `Swings ${p0(x.now)} a year, ${p0(x.usual)} is usual` : 'Waiting for daily candles'}</small></li>`; }).join(''));
  }

  /* ============================================================ the lessons */
  const WAY = [['proven', 'Proven'], ['idea', 'Ideas'], ['dropped', 'Dropped'], ['same', 'No difference'], ['few', 'Too few cases']];
  const SAY = { proven: (l) => (l.worse ? 'Proven: worse than the rest' : 'Proven: better than the rest'), idea: () => 'Idea: needs more new cases', dropped: () => 'Dropped: it turned around', same: () => 'No clear difference', few: () => 'Too few cases' };
  function lessons() {
    const x = NS().exam(), all = x.review.lessons, list = all.filter((l) => l.state === S.way), X = (v) => 50 + 50 * Math.max(-1, Math.min(1, v / 0.4)), dot = (v, c) => `<i class="${c}" style="left:${X(v).toFixed(1)}%"></i>`;
    put(q('#lways'), WAY.map(([k, n]) => `<button type="button" data-way="${k}" aria-pressed="${k === S.way}">${n} ${all.filter((l) => l.state === k).length}</button>`).join(''));
    put(q('#llist'), list.length ? list.map((l) => `<li class="ls"><div><b>${esc(l.name)}</b><span>${esc(l.kind)}, ${many(l.n, 'setup')}</span></div><div class="ls-p" aria-hidden="true"><u style="left:${Math.min(X(l.old.avg), X(l.fresh.avg)).toFixed(1)}%;width:${Math.abs(X(l.old.avg) - X(l.fresh.avg)).toFixed(1)}%"></u>${dot(l.old.avg, 'o')}${l.fresh.n ? dot(l.fresh.avg, 'n') : ''}</div><div class="ls-n"><span>Older ${r2(l.old.avg)}</span><span>Newest ${l.fresh.n ? r2(l.fresh.avg) : '–'}</span></div><div class="ls-s">${SAY[l.state](l)}</div></li>`).join('') : '<li class="empty">None right now.</li>');
    const use = NS().rules(); put(q('#luse'), use.length ? `In use when the AI Pilot follows chart signals: ${use.map((u) => esc(u.text.charAt(0).toLowerCase() + u.text.slice(1))).join('; ')}.` : 'The AI Pilot uses no lesson right now.');
    const e = x.setups, c = e.curve; if (c.length > 3) C.line(q('#lcurve'), { times: c.map((p) => p.t), zero: true, height: q('#lcurve').clientWidth > 620 ? 370 : 260, right: 118, y: (v) => (Math.abs(v) < 1e-6 ? '0' : r2(v)), label: 'Average result of the setups the lessons would take and skip', series: [{ name: 'Setups it would take', short: 'Would take', values: c.map((p) => p.yes), cls: 's1' }, { name: 'Setups it would skip', short: 'Would skip', values: c.map((p) => p.no), cls: 's2' }] });
    put(q('#lcsay'), `Every month it read only what came before, then sorted the new month with those lessons. It would take ${many(e.yes.n, 'setup')} at ${r2(e.yes.avg)} and skip ${num(e.no.n)} at ${r2(e.no.avg)}. ${e.pass ? 'That is more than luck, so the AI Pilot uses them.' : 'That gap can still be luck, so the AI Pilot does not use them yet.'}`);
  }

  /* ============================================================ what price did after a sweep */
  function sweeps() {
    const l = NS().reactions(), show = S.more ? l : l.slice(0, 8);
    put(q('#lsweeps'), `<div class="sig-list">${show.map((x) => { const d = x.turned - 0.5; return `<div class="sig"><span>${esc(x.name)}</span><div class="mid" aria-hidden="true"><u class="${d < 0 ? 'neg' : 'pos'}" style="width:${Math.min(50, Math.abs(d) * 500).toFixed(1)}%"></u></div><b>${(x.turned * 100).toFixed(1)}%</b><small>${many(x.n, 'sweep')}${x.own ? `, ${num(x.own)} from your days` : ''}${x.n < 200 ? ', too few to judge' : ''}</small></div>`; }).join('')}</div>${l.length > 8 ? `<p class="more"><button type="button" class="btn" data-l="more">${S.more ? 'Show fewer' : 'Show all levels'}</button></p>` : ''}`);
  }

  /* ============================================================ the memory of your own demo trades */
  function memory() {
    const x = M.getSummary(), names = M.words, st = (r) => (r.status === 'LEARNING' ? `Learning, ${r.trades} of ${x.minSamples}` : r.status === 'WEAK_EDGE' ? '<b class="down">Half size</b>' : r.status === 'PROVEN_EDGE' ? '<b class="up">Normal size, doing well</b>' : 'Normal size');
    put(q('#lmem'), x.rows.length ? C.table(['Market', 'Hour', 'Setup', 'Side', 'Trades', 'Won', 'Average', 'What the AI Pilot does'], x.rows.map((r) => { const [a, b, c, d] = r.key.split('|'); return [esc((F.market(a) || { name: a }).name), names(b), names(c), d === 'BULL' ? 'Buy' : d === 'BEAR' ? 'Sell' : 'Both', r.trades, `${Math.round(r.winRate)}%`, r2(r.avgR), st(r)]; }), 'stack trio') : '<p class="empty">Empty for now. The first demo trade you finish yourself opens the list.</p>');
  }

  /* ============================================================ the page */
  const TRIED = [['A model that retrains itself every month', '6.9 to 8.9% a year, but with drops of 35 to 38%. Simple rules did as well with a third of the drop.'], ['Following the rule that won lately', '5.5 to 6.6% a year and deeper drops than staying with one rule.'], ['Half size while losing', 'No better. The next trade does not know about the last one. The lessons ask for it, so your signed plan offers it.'], ['“Sell setups are worse”', 'Looked proven for a year: −0.21R over 1,002 cases. The next 694 made +0.08R. This is why every lesson must pass on new days.']];
  function build(host) {
    host.innerHTML = `<div class="ap-sub"><h2>Quant Lab</h2><p>Here the bot studies the ICT setups of the chart after every trading day. A lesson about setups only counts when it also holds on days it had not seen. The fee rule is plain arithmetic. No lesson can raise your risk.</p></div>
      <div class="cards"><section class="card c8" aria-labelledby="l-in"><h2 id="l-in">What it learned from <small id="lcsum"></small></h2><div class="legend gap-chart"><span><i class="key box won"></i>Setups that won</span><span><i class="key box lost"></i>Setups that lost</span><span><i class="key box own"></i>From your own days</span></div><div class="chart" id="lcity"></div><p class="dim lc-say">One column for every month. Gold and the Nasdaq start in 2019, Bitcoin in 2023, all with the corrected rules. The 5 minute prices of this test end in December 2025, so the columns after that are lower. Every day it studies on your computer adds to them.</p></section>
      <section class="card c4" aria-label="The last study" id="lslip"></section>
      <section class="card" aria-labelledby="l-ex"><h2 id="l-ex">Six exams <small>only a passed exam may change something</small></h2><ol class="rings exams" id="lexams"></ol></section>
      <section class="card" aria-labelledby="l-rg"><h2 id="l-rg">Expected move <small>where price will probably be, 8 times in 10</small></h2><div class="seg wrap" id="lpick" role="group" aria-label="Market">${F.MARKETS.map((m) => `<button type="button" data-v="${esc(m.id)}" aria-pressed="false">${esc(m.name)}</button>`).join('')}</div><div class="rangeduo"><div class="chart" id="lfan"></div><div id="lhz"></div></div><p class="dim" id="lscore"></p></section>
      <section class="card c6" aria-labelledby="l-rh"><h2 id="l-rh">The rhythm it learned</h2><p class="lead">The usual move in every New York hour of the market you chose above. The hour we are in stands out.</p><div class="chart gap-chart" id="lrhythm"><p class="empty">Waits for the first candles.</p></div></section>
      <section class="card c6" aria-labelledby="l-md"><h2 id="l-md">How big today</h2><p class="lead">The learned size for the Daily Playbook: smaller in wild weeks, never bigger.</p><ol class="mood8" id="lmood"></ol></section>
      <section class="card" aria-labelledby="l-ls"><h2 id="l-ls">Lessons about setups</h2><p class="say" id="luse"></p><div class="seg wrap" id="lways" role="group" aria-label="Kind of lesson"></div><div class="ls-head" aria-hidden="true"><span></span><span class="ls-ax"><i>−0.4R</i><i>0</i><i>+0.4R</i></span><span class="ls-key"><i class="o"></i>older cases<i class="n"></i>newest cases</span></div><ul class="ls-list" id="llist"></ul></section>
      <section class="card c6" aria-labelledby="l-hp"><h2 id="l-hp">Would the lessons have helped?</h2><div class="chart gap-chart" id="lcurve"></div><p class="say" id="lcsay"></p></section>
      <section class="card c6 two-col" aria-labelledby="l-sw"><h2 id="l-sw">After a sweep</h2><p class="lead">How often price turned around. The line in the middle is 50%.</p><div id="lsweeps"></div></section>
      <section class="card" aria-labelledby="l-mm"><h2 id="l-mm">Edge Memory <small>your own demo trades</small></h2><p class="say">Your own trades and the chart signals, by market, hour, setup and side. After 20 of one kind it knows enough: if that kind keeps losing, the AI Pilot follows its signals only at half size. The daily trades of the AI Pilot have their own record under Results.</p><div id="lmem"></div><div class="row act"><button type="button" class="btn" data-l="save">Save as a file</button><button type="button" class="btn" data-l="load">Open a file</button><button type="button" class="btn line" data-l="forget">Forget these trades</button><input type="file" id="lfile" accept=".json,application/json" hidden /></div></section>
      <section class="card" aria-labelledby="l-tr"><h2 id="l-tr">Tried and dropped</h2><ul class="rules">${TRIED.map(([a, b]) => `<li><b>${a}</b><p>${b}</p></li>`).join('')}</ul>
        <div class="notes"><p><b>It learns while the page is open.</b> A website cannot work while it is closed. It catches up the next time you open it. The price lists of gold, the Nasdaq and currencies only reach back about one day for 5 and 15 minute setups and three days for 1 hour ones, so after a longer break the older ones are missed. Nothing is ever counted twice.</p><p><b>Start again.</b> This forgets your own studied days and keeps the tested setups it came with.<br /><button type="button" class="btn small line" data-l="reset">Forget my own days</button></p></div></section></div>`;
    host.addEventListener('click', onClick); host.addEventListener('change', onChange);
    const c = $('#lcity', host), hit = (e) => { const h = e.target.closest('.hit'); if (h) tipOf(+h.dataset.i, e.clientX, e.clientY); else tipOff(); };
    c.addEventListener('pointermove', hit); c.addEventListener('pointerdown', hit); c.addEventListener('pointerleave', tipOff); c.addEventListener('focusout', tipOff);
    c.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); tipOf(at < 0 ? months.length - 1 : A.clamp(at + d, 0, months.length - 1)); });
    if (window.ResizeObserver) new ResizeObserver(() => { const w = c.clientWidth; if (w && Math.abs(w - (S.w || 0)) > 1) { S.w = w; requestAnimationFrame(city); } }).observe(c);
  }
  async function onClick(e) {
    const b = e.target.closest('button'); if (!b) return; const x = b.dataset;
    if (x.way) { S.way = x.way; lessons(); } else if (b.parentNode.id === 'lpick') { S.got = null; range(x.v); } else if (x.l === 'study') { S.sel = null; NS().study(); } else if (x.l === 'more') { S.more = !S.more; sweeps(); } else if (x.l === 'back' || x.l === 'fwd') { S.sel = A.clamp(pick() + (x.l === 'back' ? -1 : 1), 0, NS().nights.length - 1); slip(); }
    else if (x.l === 'save') P.download(`edge-memory-${P.stamp()}.json`, M.exportJSON(), 'application/json'); else if (x.l === 'load') q('#lfile').click();
    else if (x.l === 'forget') { if (await P.ask({ title: 'Forget these trades?', text: 'The Edge Memory is emptied. Your trades in the Trade Ledger stay.', yes: 'Forget them', no: 'Keep them' })) { M.reset(); memory(); } }
    else if (x.l === 'reset') { if (await P.ask({ title: 'Forget your own days?', text: `${many(NS().nights.length, 'studied day')} and ${many(NS().exam().own, 'setup')} are deleted. The tested setups it came with stay. This cannot be undone.`, yes: 'Forget them', no: 'Keep them' })) { NS().reset(); S.sel = null; paint(); P.toast('Your own days are deleted. It starts again from the tested setups it came with.'); } }
  }
  async function onChange(e) {
    if (e.target.dataset.l === 'act') { NS().act = e.target.checked; P.toast(e.target.checked ? 'Passed lessons may hold the AI Pilot back again.' : 'The bot keeps learning, but its lessons change nothing.'); }
    else if (e.target.id === 'lfile' && e.target.files[0]) { try { M.importJSON(await e.target.files[0].text()); memory(); P.toast('Edge Memory opened.', 'up'); } catch (_) { P.toast('This file is not an Edge Memory file.', 'down'); } e.target.value = ''; }
  }
  const open = () => !!S.host && S.host.offsetParent !== null;
  function paint() { city(); slip(); exams(); moods(); lessons(); sweeps(); memory(); range(); }
  function page(host) { if (!NS()) { host.innerHTML = '<p class="empty">The learning files are missing.</p>'; return; } if (!S.host) { S.host = host; build(host); } paint(); }

  A.on('night', (what) => { if (!open()) return; if (what === 'done') paint(); else { city(); slip(); if (what === 'switch') { exams(); lessons(); moods(); } } });
  A.on('lead', () => { if (open()) slip(); });
  A.on('state', (s) => { if (s === 'down' && open() && !(S.got && S.got.cone)) range(); });
  A.on('view', () => { if (open() && (!S.got || !S.got.cone) && (!S.id || S.id === live.id)) range(); });
  A.on('minute', () => { if (!open()) return; slip(); range(); }); A.on('quote', (id, z, fast) => { if (open() && !fast) moods(); }); A.on('account', (w) => { if (open() && w !== 'price') memory(); });
  return { page };
})();
