/**
 * Institutional Trading Terminal // Execution Desk
 * The chart with its layers and tools, the setup check, the demo order form, price levels, the timeframe matrix,
 * the two lists under the chart, and the Simulator (a secret past day, one candle at a time).
 */
window.Desk = (function () {
  'use strict';
  const A = window.App, E = window.ICTEngine, F = window.Feeds, M = window.Markets, N = window.NewsRadar, { $, $$, esc, ico, lay } = A, MIN = 6e4;
  let chart = null, open = false, practice = null, tab = lay.rightTab, low = lay.bottomTab;
  const sim = { on: false, busy: false, id: '', tf: '', m: null, ms: 0, bars: [], all: [], i: 0, eng: null, view: null, list: [], price: 0, at: 0, now: 0, timer: 0, pace: 1, from: 0, bal: 0 };
  const cur = () => (sim.on ? sim : A.live), acct = () => (sim.on ? practice : A.account), clockNow = () => (sim.on ? sim.now : F.now());
  const setHTML = A.swap, strip = () => (sim.on ? sim.bars : A.strip()), HOUR = 36e5, DAY = 864e5;

  const LAYERS = [
    ['range', 'Expected move', 'Likely high and low, and the size of the next candles'], ['way', 'Direction', 'What price did after 30 similar moments. Right 51 of 100 times'],
    ['sessions', 'Sessions and macros', 'The ribbon under the chart'], ['news', 'News', 'Small diamonds at release times'], ['liq', 'Liquidity', 'Old highs and lows, <span class="nw">sweeps <svg class="sw" viewBox="0 0 20 12" aria-hidden="true"><path d="M1.500 2h5l3.500 8 3.500-8h5" /></svg></span>'], ['mss', 'Structure shifts', 'MSS, CISD and SMT'], ['fvg', 'Fair value gaps', 'Gaps, inversions, balanced ranges'],
    ['ob', 'Order blocks', 'Order, breaker and rejection blocks'], ['first', 'First presented gap', 'After 07:00, 09:30, 13:30 New York time'], ['levels', 'Yesterday, last week, last month', 'Their highs and lows'], ['ipda', '20, 40 and 60 days', 'Highs and lows of the last months'], ['figures', 'Round prices', '.00, .20, .50 and .80'], ['po3', 'Opening prices', 'New York midnight, 08:30, 09:30, 13:30, week, month'], ['ranges', 'Session ranges', 'Asia, London, CBDR, 5-day range'],
    ['gaps', 'Opening gaps', 'New day, new week, opening range'], ['ote', 'OTE', '62% to 79% of the last move'], ['sd', 'Range targets', 'Standard deviation steps'], ['signals', 'Study signals', 'Arrows with their result'], ['blueprint', 'Demo trades', 'Entry, stop and target']
  ];

  /* ============================================================ the chart */
  function veil(text, busy) { const v = $('#veil'); if (text == null) return v.classList.add('off'); v.classList.remove('off'); v.classList.toggle('busy', !!busy); $('#veilText').textContent = text; }
  const light = (hex) => { const n = parseInt(hex.slice(1, 7), 16); return 0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255) > 115; };
  function theme() { if (!chart) return; const L = window.Look, { t, kind } = L.theme(), el = $('#stage'); chart.setTheme(t, kind, L.font, L.art === 'wire' ? 13 : 14); el.className = `stage ${light(t.bg) ? 'pale' : 'dark'}`; el.style.setProperty('--cbg', t.bg); }
  /* the market and its live price above the chart */
  function head() {
    const c = cur(); if (!c.m) return; const q = sim.on ? null : F.quotes.get(c.id), px = c.price || (q && q.price) || 0, ch = q && q.prev && px ? px / q.prev - 1 : null, n = $('#dName'), fav = M.isFav(c.id), star = $('#favBtn'); if (n.textContent !== c.m.name) { n.textContent = c.m.name; n.closest('button').title = `${c.m.name}, ${c.m.about || c.m.sub}. Click to find another market`; }
    if (star.getAttribute('aria-pressed') !== String(fav)) { star.setAttribute('aria-pressed', fav); star.title = star.ariaLabel = fav ? 'Take it out of your favourites' : 'Add it to your favourites'; }
    setHTML($('#dPrice'), px ? `${A.price(px, c.m)}${ch != null ? `<span class="${A.tone(ch)}">${A.pct(ch)}</span>` : sim.on ? '<span class="dim">secret day</span>' : ''}` : '');
  }
  const onChart = () => { const c = cur(), a = c.bars.length ? c.bars[0].time : 0, b = clockNow(); return acct().list.filter((t) => A.account.idOf(t) === c.id && ((t.openedAt || 0) >= a || acct().active(t)) && (t.openedAt || 0) <= b + MIN); }; /* what waits or runs is always on the chart, also when it is older than the first candle */
  function bind() {
    const c = cur(); chart.open({ id: c.id, name: c.m.name, tf: c.tf, tfMs: c.ms, digits: c.m.digits, kind: c.m.kind, blind: sim.on, now: sim.on ? null : F.now });
    if (c.bars.length && (c.view || c.thin || (!sim.on && A.live.early))) feed(); else veil(A.live.state === 'down' ? 'No candles from the price feed. Trying again.' : 'Loading candles', A.live.state !== 'down');
    frames(); $('#hud').innerHTML = ''; side = 0; past(); head();
  }
  /* the timeframes you keep in the bar, and the open one when it is not among them */
  function frames() { const c = cur(), l = A.ALL.filter((t) => lay.tfs.includes(t) || t === c.tf); setHTML($('#tfList'), l.map((t) => `<button type="button" data-tf="${t}">${A.tfName(t)}</button>`).join('')); let at = null; const box = $('#tfList'); $$('button', box).forEach((b) => { const on = b.dataset.tf === c.tf; b.setAttribute('aria-pressed', on); if (on) at = b; });
    /* on a phone the bar can be longer than the screen: the open one is always in sight */
    if (at && box.scrollWidth > box.clientWidth + 2) { const l = at.offsetLeft - box.offsetLeft; if (l < box.scrollLeft || l + at.offsetWidth > box.scrollLeft + box.clientWidth - 24) box.scrollLeft = l - box.clientWidth / 2 + at.offsetWidth / 2; } }
  const SPAN = { m: 'minute', h: 'hour', d: 'day', w: 'week', M: 'month' }, long = (t) => { const n = parseInt(t, 10); return `${n} ${SPAN[t.replace(/\d+/, '')]}${n > 1 ? 's' : ''}`; }, PICKS = [['Minutes', /m$/], ['Hours', /h$/], ['Longer', /[dwM]$/]];
  function pickFrames() {
    const c = cur(); setHTML($('#tfPop'), PICKS.map(([name, re]) => `<h3>${name}</h3><div class="tfs">${A.ALL.filter((t) => re.test(t)).map((t) => `<div${t === c.tf ? ' class="on"' : ''}><button type="button" data-tf="${t}" aria-label="${long(t)} chart">${A.tfName(t)}</button><button type="button" class="star" data-pin="${t}" aria-pressed="${lay.tfs.includes(t)}" aria-label="Keep ${long(t)} in the bar" title="${lay.tfs.includes(t) ? 'Take it out of the bar' : 'Keep it in the bar'}">${ico('star')}</button></div>`).join('')}</div>`).join('') + '<p>The star keeps a timeframe in the bar.</p>');
  }
  function pin(t) {
    const on = lay.tfs.includes(t); if (!on && lay.tfs.length >= 10) return window.Panels.toast('Ten timeframes fit in the bar. Take one out first.'); if (on && lay.tfs.length === 1) return;
    lay.tfs = A.ALL.filter((x) => (x === t ? !on : lay.tfs.includes(x))); A.saveLayout(); frames(); pickFrames(); const b = $(`#tfPop [data-pin="${t}"]`); if (b) b.focus();
  }

  /* ---- the empty side left of the first candle says why it is empty */
  let side = 0, NEXT = ['5m', '15m', '1h', '4h', '1d'];
  const near = (ms) => (ms < 36 * HOUR ? `${Math.max(1, Math.round(ms / HOUR))} hours` : ms < 60 * DAY ? `${Math.round(ms / DAY)} days` : ms < 730 * DAY ? `${Math.round(ms / (30.4 * DAY))} months` : `${Math.floor(ms / (365 * DAY))} years`);
  function past() {
    const el = $('#past'), L = A.live, x = side; if (sim.on || !L.bars.length || x < 150) { el.hidden = true; return; } const tf = A.tfName(L.tf), what = /^\d/.test(tf) ? tf : tf.toLowerCase(), up = L.ms < DAY && NEXT.find((t) => F.TF[t] > L.ms), more = up ? `<button type="button" class="btn small" data-tf="${up}">Open the ${A.tfName(up).replace('Day', 'day')} chart</button>` : '';
    const html = L.digging ? '<b class="busy">Loading older candles</b>' : L.failed > Date.now() || (L.failed && !L.end) ? '<b>The older candles did not come.</b><button type="button" class="btn small" data-past>Try again</button>'
      : L.end === 'kept' ? `<b>Older candles end here.</b><span>Our free source keeps only the last ${near(F.now() - L.bars[0].time)} of ${what} candles for this market.</span>${more}` : L.end === 'year' ? `<b>Older candles end here.</b><span>The free sources keep one year of ${what} candles.</span>${more}`
      : L.end === 'first' ? `<b>This is the first candle.</b><span>${esc(L.m.name)} began to trade here in ${window.Clock.stamp((L.past[0] || L.bars[0]).time, A.set, 28 * DAY)}.</span>` : L.end === 'most' ? `<b>That is far enough.</b><span>30,000 candles are open. A bigger timeframe goes further back.</span>${more}` : '';
    el.hidden = !html; setHTML(el, html); el.style.transform = `translate(${Math.round(x - 6)}px, -50%) translateX(-100%)`; el.style.maxWidth = `${Math.min(330, x - 14)}px`;
  }
  /* what may come. How far: made from quarter hours, and from day candles for the charts of days, weeks and months. Which way: only while that layer is on */
  const QUARTERS = { '2h': 96, '3h': 144, '4h': 192, '6h': 288, '8h': 384, '12h': 480 }, DAYS = { '1d': [1, 1, 10], '1w': [5, 7, 8], '1M': [21, 30, 6] }; let wide = { key: '', q: null };
  function expected(c) {
    if (sim.on || !window.NightShift) return null; const p = DAYS[c.tf]; if (!p) return window.NightShift.cone(c.id, QUARTERS[c.tf] || 72);
    const key = `${c.id}|${c.tf}|${Math.floor(F.now() / HOUR)}`; if (wide.key !== key) { const old = wide; wide = { key, q: old.key.startsWith(`${c.id}|${c.tf}|`) ? old.q : null }; F.soon(c.id, '1d').then((l) => { if (wide.key !== key) return; const d = F.closed(l, DAY), q = window.RangeEngine.far(d, p[c.m.kind === 'crypto' ? 1 : 0], p[2]); wide.q = q && { ...q, far: true, at: d[d.length - 1].time + DAY, price: d[d.length - 1].close }; if (cur().id === c.id && cur().tf === c.tf && open) feed(); }).catch(() => { if (wide.key === key) wide.key = ''; }); }
    return wide.q;
  }
  const direction = (c) => (sim.on || !window.Moments || !chart.state.layers.way ? null : window.Moments.read(c, () => { if (open && cur().id === c.id && cur().tf === c.tf) feed(); }));
  const SOON = { '1m': '15 minutes', '2m': '30 minutes', '3m': '45 minutes', '5m': 'hour', '10m': '2 hours', '15m': '4 hours', '30m': '8 hours', '45m': '8 hours', '1h': '16 hours', '2h': '24 hours', '3h': '36 hours', '4h': '2 days', '6h': '3 days', '8h': '4 days', '12h': '5 days', '1d': '10 days' };
  function wayWords() {
    const w = chart.state.way; if (!w || !chart.state.layers.way) return ''; if (w.state !== 'ok') return `<span class="w">${{ busy: 'Direction: reading the past candles', late: '<span>Direction: the past candles did not come.</span> <span>It tries again in a minute.</span>', few: '<span>Direction: too few past candles</span> <span>on this chart</span>', big: '<span>Direction works on charts</span> <span>from 1 minute to 1 day</span>' }[w.state]}</span>`;
    const say = w.up === w.down ? `<b>${w.up} up and ${w.down} down</b> after similar moments.` : `<b>${w.up > w.down ? 'up' : 'down'} after ${Math.max(w.up, w.down)} of ${w.n}</b> similar moments.`; return `<span class="w"><span><i>Direction, next ${SOON[cur().tf]}: </i>${say}</span> <span>${w.right}</span></span>`;
  }
  function feed() {
    const c = cur(), v = c.view && (sim.on ? { ...c.view, first: (c.view.first || []).filter((g) => g.t + 3 * MIN <= sim.now), signal: c.list.filter((g) => g.st === 'ARMED' || g.st === 'FILLED').pop() || null } : c.view);
    chart.size(); chart.set({ bars: strip(), seam: sim.on ? 0 : c.seam, view: v, cone: expected(c), way: direction(c), signals: c.list, trades: onChart(), events: sim.on ? [] : A.events(), live: !sim.on, draft: draft() }); veil(null); land();
  }
  /* a click on a trade shows its market at the moment it was made. An old trade needs bigger candles to be in reach. */
  let aim = null;
  function goto(t) {
    const id = A.account.idOf(t), m = F.market(id), at = t.openedAt || t.placedAt || 0; if (!m) return window.Panels.toast('This market is no longer in the terminal.', 'down');
    const l = ['1m', '5m', '15m', '1h', '4h', '1d'], from = Math.max(0, l.findIndex((x) => F.TF[x] >= (F.TF[t.tf] || 3e5))), n = F.reach(m) ? 3600 : 180; if (sim.on) endSim(true);
    aim = { id, at }; A.openMarket(id, F.TF[t.tf] && F.now() - at < n * F.TF[t.tf] ? t.tf : l.slice(from).find((x) => F.now() - at < n * F.TF[x]) || '1d');
  }
  /* a signal of any chart: the chart it stands on opens at its candle */
  function show2(id, tf, at) {
    const c = cur(); if (!F.market(id) || !F.TF[tf]) return; if (sim.on && c.id === id && c.tf === tf) return chart.goto(at); if (sim.on) endSim(true); aim = { id, at }; if (location.hash.slice(1).split('/')[0] !== 'desk') location.hash = 'desk'; if (A.live.id !== id || A.live.tf !== tf) A.openMarket(id, tf); else if (open && chart) land();
  }
  /* older candles are loaded until the trade is in the picture */
  async function land() {
    const a = aim, c = cur(), L = A.live, key = L.key, first = () => (L.past[0] || L.bars[0]).time; if (!a || !open || !c.bars.length) return; aim = null; if (a.id !== c.id) return;
    for (let i = 0; i < 8 && a.at < first() && !L.end && !L.failed; i++) { await A.dig(); if (L.key !== key || sim.on || !open) return; }
    if (a.at >= first()) chart.goto(a.at); else window.Panels.toast('That is older than the candles this chart can load.');
  }
  let hov = null, hovRaf = 0;
  function hud() {
    hovRaf = 0; const c = cur(), x = hov, b = x && x.bar; if (!b) return; const ch = x.prev ? b.close / x.prev.close - 1 : 0, k = A.tone(ch), p = (q) => A.price(q, c.m), bias = c.view && c.view.bias, held = x.x >= 0 && chart.state.w < 750; /* a finger or the mouse on a narrow chart: the second line shows the four prices of that candle */
    setHTML($('#hud'), `<div class="o"><span>Open <b>${p(b.open)}</b></span><span>High <b>${p(b.high)}</b></span><span>Low <b>${p(b.low)}</b></span><span>Close <b>${p(b.close)}</b></span><span class="${k}">${A.pct(ch)}</span></div><div class="zf"><span class="z${x.hit ? ' hit' : ''}">${x.hit ? `<b>${esc(x.hit.title)}</b> ${esc(x.hit.text)}` : held ? `O ${p(b.open)} &nbsp;H ${p(b.high)} &nbsp;L ${p(b.low)} &nbsp;C ${p(b.close)}` : bias ? `<em>Bigger picture: </em>${esc(bias.text)}` : ''}</span>${document.documentElement.hasAttribute('data-full') && c.view && !c.quiet ? `<span class="f">${fitWords(c.view)}</span>` : ''}</div>${wayWords()}`);
  }
  function fitWords(v) { const g = v.signal, e = v.ev, buy = g ? g.side === 'BULL' : e.s > 0, m = window.Floor.model(g, e).replace('First presented gap', 'First gap'); /* the name it has on the chart */ return `${buy ? 'Buy' : 'Sell'} ${g ? 'signal' : 'side'}: ${m ? `${esc(m)}, ` : ''}${g ? 7 - (g.miss || []).length : A.met(e)} of 7, score <b>${g ? g.score : e.score}</b>`; }

  /* ============================================================ order form */
  const form = { side: 'BULL', type: 'MARKET', entry: 0, sl: 0, tp: 0, tp2: 0, risk: 1, hand: false, model: '', signalId: null, expires: null };
  /* right after an order the chart shows only that order, until the form is touched again */
  const stays = (t) => { const d = Math.round((t.expires - t.placedAt) / DAY); return d > 0 ? `${d} day${d > 1 ? 's' : ''}` : `until ${window.Clock.time(t.expires, A.set)}`; }; /* a practice day does not tell its date */
  const lots = (t) => (t.lots ? `, ${t.lots.toFixed(2)} lots` : '');
  const far = () => form.tp2 || form.tp; /* an empty second target: everything goes out at the first */
  const held = () => acct().list.some((t) => acct().active(t) && A.account.idOf(t) === cur().id);
  const draft = () => (tab === 'order' && open && !(form.quiet ?? held()) && form.entry && form.sl ? { side: form.side, entry: form.entry, sl: form.sl, tp: form.tp, tp2: form.tp2 || null, fee: form.entry * cur().m.cost } : null);
  const trim = (v) => +(+v).toFixed(cur().m.digits);
  /* a first idea: stop 1.5 times the normal candle range away, wide enough that fees stay small */
  const usual = (l) => l.slice(-20).reduce((a, b) => a + b.high - b.low, 0) / Math.max(1, Math.min(20, l.length));
  function seed(side = form.side) {
    const c = cur(); if (!(c.view || c.thin || (!sim.on && A.live.early)) || !c.price) return; const s = side === 'BULL' ? 1 : -1, d = Math.max((c.view ? c.view.atr : usual(c.bars)) * 1.5, c.price * c.m.cost * 5); Object.assign(form, { side, type: 'MARKET', entry: trim(c.price), sl: trim(c.price - s * d), tp: trim(c.price + 2 * s * d), tp2: trim(c.price + 3 * s * d), hand: false, model: '', signalId: null, expires: null }); paintForm(true); return true;
  }
  function fromPlan() {
    const c = cur(), v = c.view; if (!v) return; const g = c.list.filter((x) => x.st === 'ARMED').pop(), ev = v.ev, s = ev.s; if (g) Object.assign(form, { side: g.side, entry: trim(g.entry), sl: trim(g.sl), tp: trim(g.tp1), tp2: trim(g.tp2), model: g.model, signalId: g.id, expires: g.expires }); else if (ev.entry != null) Object.assign(form, { side: ev.side, entry: trim(s * ev.entry), sl: trim(s * ev.stop), tp: trim(s * ev.tp1), tp2: trim(s * ev.tp2), model: ev.model, signalId: null, expires: null }); else return;
    form.type = 'LIMIT'; form.hand = true; side2('order'); paintForm(true);
  }
  /* a waiting order needs a price that is not there yet: lower for a buy, higher for a sell */
  const there = (price) => (form.type === 'LIMIT' && form.entry && price && (form.side === 'BULL' ? price <= form.entry : price >= form.entry) ? `Price is already there. Choose “Now”, or wait for a ${form.side === 'BULL' ? 'lower' : 'higher'} price` : '');
  /* the checks before a click: a "no" can be overruled, but it is written into the ledger as a broken rule */
  function checks() {
    const c = cur(), v = c.view, s = form.side === 'BULL' ? 1 : -1, tc = A.context(clockNow(), c.m), d = Math.abs(form.entry - form.sl), z = acct().size({ entry: form.entry, sl: form.sl, cost: c.m.cost, risk: form.risk, market: c.m }), fee = form.entry * c.m.cost, r2 = d ? (s * (far() - form.entry) - fee) / (d + fee) : 0, aim = form.tp2 && form.tp2 !== form.tp ? 'Target 2' : 'The target', out = [], say = (id, ok, text, draw) => out.push({ id, ok, text, draw });
    const w = there(c.price); if (w) say('there', false, w); const rests = !sim.on && !tc.block && !A.trades(c.m.id); say('time', !tc.block && !rests, tc.block ? A.inNY(tc.block.text) : rests ? 'No new prices right now' : `Good time: ${tc.label}`); if (v) say('bias', v.bias.dir === s ? true : v.bias.dir === 0 ? null : false, v.bias.dir === s ? 'With the bigger picture' : v.bias.dir === 0 ? 'The bigger picture is unclear' : 'Against the bigger picture');
    if (d && z.least > z.want) say('least', false, `Too small for a broker: with this stop even 0.01 lots risk ${A.usd(z.least)}, and you allow ${A.usd(z.want)}`);
    if (d) { say('pays', r2 >= 2, r2 >= 2 ? `${aim} pays ${(Math.floor(r2 * 10) / 10).toFixed(1)} times the risk, after fees` : `${aim} pays less than 2 times the risk, after fees`); say('fees', z.feeShare <= 0.25, z.feeShare <= 0.25 ? `Fees take ${Math.max(1, Math.round(z.feeShare * 100))}% of the risk` : `Fees take ${Math.round(z.feeShare * 100)}% of the risk: stop too close`); }
    /* the learned range knows how often normal movement alone touches this stop within an hour */
    const luck = d && !sim.on && window.NightShift ? window.NightShift.chance(form.entry, form.sl, 4) : null; if (luck != null) say('luck', luck >= 0.5 ? false : luck >= 0.3 ? null : true, luck >= 0.5 ? `Stop inside normal movement: touched within an hour about ${Math.round(luck * 10)} times in 10` : `Normal movement touches this stop within an hour about ${Math.max(1, Math.round(luck * 100))}% of the time`);
    say('risk', form.risk <= 1, form.risk <= 1 ? `Risk ${form.risk}% or less` : 'More than 1% on one trade'); const h = window.Floor.heed(c.m, c.tf); if (h) say('heed', null, h.join(' ')); const y = sim.on ? null : window.Floor.season(clockNow(), c.m); if (y) say('season', null, y.brief);
    /* your own written plan has the last word */
    const B = window.Blueprint, g = c.list.filter((x) => x.st === 'ARMED' || x.st === 'FILLED').pop(), e = v && (v.ev.side === form.side ? v.ev : v.other), adr = v && v.levels && v.levels.adr && v.levels.adr.v;
    /* a price that only wanders needs stop × target ÷ (daily step)² days to hit one of them, and its daily range is about 1.6 daily steps.
       Measured on six markets, 14,000 made-up entries: 0.12, 0.45, 1.5, 5.5 and 11.4 days for stops of 0.1, 0.25, 0.5, 1 and 1.5 daily ranges. This line gives 0.12, 0.4, 1.4, 5.4 and 12.1 */
    const days = d && adr ? (d * Math.max(0, s * (form.tp - form.entry)) * 2.68) / (adr * adr) + 0.07 : 0, miss = B && B.misses(c.m, clockNow(), { risk: form.risk, days, practice: sim.on, trades: sim.on ? acct().list.filter((x) => (x.openedAt || x.placedAt) >= sim.from) : acct().list, six: !!((g && g.side === form.side) || (e && e.ready)), why: $('#ofNote') ? $('#ofNote').value.trim() : '' });
    if (B) say('plan', miss ? !miss.length : null, !miss ? 'No signed plan yet. The lessons ask for a written plan first.' : miss.length ? `Not in your plan: ${miss.join(', ')}` : 'Fits your plan', !miss); return out;
  }
  function paintForm(fill) {
    if (tab !== 'order' || !$('#ofGo')) return; money2(); const c = cur(), m = c.m, p = $('#pane-order'), buy = form.side === 'BULL', act = document.activeElement;
    for (const [k, id] of [['entry', 'ofEntry'], ['sl', 'ofSl'], ['tp', 'ofTp'], ['tp2', 'ofTp2']]) { const el = $('#' + id); if (fill || el !== act) el.value = form[k] ? form[k].toFixed(m.digits) : ''; }
    $('#ofEntry').disabled = form.type === 'MARKET'; $$('.sides button', p).forEach((b) => b.setAttribute('aria-pressed', b.dataset.side === form.side)); $$('#ofType button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === form.type)); $('#ofRisk').value = form.risk; $('#ofRiskOut').textContent = `${form.risk}%`;
    const z = acct().size({ entry: form.entry, sl: form.sl, cost: m.cost, risk: form.risk, market: m }), s = buy ? 1 : -1, share = A.rules.partial === '2016' ? 0.25 : 0.8, fee = form.entry * m.cost * z.qty, win = s * (share * (form.tp - form.entry) + (1 - share) * (far() - form.entry)) * z.qty - fee, big = A.sizeText(z.qty, m, z.lots);
    setHTML($('#ofSum'), form.entry && form.sl ? `${big ? `<div class="lots"><span>Size</span><b>${esc(big[0])}${big[1] ? `<small>${esc(big[1])}</small>` : ''}</b></div>` : ''}<div><span>If the stop is hit</span><b class="down">${A.usd(-z.cash)}</b></div><div><span>If both targets are hit</span><b class="up">${A.usd(win, true)}</b></div><div><span>Spread and fees</span><b>${A.usd(fee)}</b></div><div><span>Target 1 before the stop, by luck alone</span><b>${Math.round((100 * Math.abs(form.entry - form.sl)) / (Math.abs(form.entry - form.sl) + Math.abs(form.tp - form.entry) || 1))}%</b></div>` : '');
    const k = checks(), no = k.filter((x) => x.ok === false).length; setHTML($('#ofWarns'), k.map((x) => `<li class="${x.ok === false ? 'no' : 'yes'}">${ico(x.ok === false ? 'close' : x.ok ? 'check' : 'minus')}<span>${esc(x.text)}${x.draw ? ' <a href="#ledger" class="lk" data-blueprint>Write it now</a>' : ''}</span></li>`).join(''));
    const go = $('#ofGo'); go.className = `btn full ${buy ? 'buy' : 'sell'}`; setHTML(go, `${form.type === 'LIMIT' ? 'Leave' : 'Place'} demo ${buy ? 'buy' : 'sell'}${form.type === 'LIMIT' ? ' order' : ''} <small>${no ? `${no} check${no > 1 ? 's say' : ' says'} no` : 'No check speaks against it'}</small>`); if (chart) chart.set({ draft: draft() });
  }
  /* the account counts in dollars. A market priced in yen or euro needs its exchange rate to say how big the order is */
  const unit = { id: '', v: 1 };
  function money2() { const m = cur().m; if (unit.id === m.id && unit.v) return; Object.assign(unit, { id: m.id, v: !m.cur || m.cur === 'USD' ? 1 : null }); if (!unit.v) F.dollars(m).then((v) => { if (v && unit.id === m.id) { unit.v = v; paintForm(); } }); }
  const fail = (t) => { const e = $('#ofErr'); e.hidden = !t; e.textContent = t || ''; if (t) { window.SoundFX.play('no'); e.scrollIntoView({ block: 'nearest' }); } };
  function submit() {
    const c = cur(), stop = sim.on ? null : A.guard(); if (stop) return fail(stop); const w = there(c.price); if (w) return fail(`${w}.`); if (form.type === 'MARKET') form.entry = c.price; const k = checks(), why = window.TradeStory.snap({ m: c.m, tf: c.tf, view: c.view, bars: c.bars, side: form.side, entry: form.entry, sl: form.sl, tp: form.tp, tp2: far(), checks: k, plan: !!form.model, blind: sim.on, signal: form.signalId ? c.list.find((x) => x.id === form.signalId) : null });
    const r = acct().place({ market: c.m, tf: c.tf, side: form.side, type: form.type, entry: form.entry, sl: form.sl, tp: form.tp, tp2: far(), price: c.price, priceAt: c.at, mode: 'MANUAL', model: form.model || 'My own idea', note: $('#ofNote').value.trim(), session: A.context(clockNow(), c.m).label, risk: form.risk, signalId: form.signalId, stay: !form.model && !form.signalId, expires: form.expires || clockNow() + DAY * (F.TF[c.tf] >= DAY ? 20 : F.TF[c.tf] >= 144e5 ? 5 : 1), followed: k.every((x) => x.ok !== false), why });
    if (r.error) return fail(r.error); fail(''); $('#ofNote').value = ''; form.hand = false; form.signalId = null; form.quiet = true; if (!chart.state.layers.blueprint) chart.setLayer('blueprint', true); /* who places an order wants to see it */ if (!sim.on) A.sweep(); seed(form.side); refresh();
  }
  const ORDER = `<form class="form" id="orderForm" novalidate>
      <div class="sides"><button type="button" class="b" data-side="BULL">Buy</button><button type="button" class="s" data-side="BEAR">Sell</button></div>
      <div class="seg wide" id="ofType"><button type="button" data-v="MARKET">Now</button><button type="button" data-v="LIMIT">Wait for a price</button></div>
      <div class="two"><label class="field"><span>Entry</span><input type="number" step="any" id="ofEntry" /></label><label class="field"><span>Stop</span><input type="number" step="any" id="ofSl" /></label><label class="field"><span>Target 1</span><input type="number" step="any" id="ofTp" /></label><label class="field"><span>Target 2</span><input type="number" step="any" id="ofTp2" placeholder="Same as target 1" /></label></div>
      <label class="field"><span>Risk <output id="ofRiskOut">1%</output> of the demo account</span><input type="range" id="ofRisk" min="0.25" max="2" step="0.25" /></label>
      <div class="sum" id="ofSum"></div><ul class="warns" id="ofWarns"></ul>
      <label class="field"><span>Why this trade?</span><input type="text" id="ofNote" maxlength="120" placeholder="One sentence for your ledger" /></label>
      <p class="bad" role="alert" id="ofErr" hidden></p><div class="go"><button type="submit" class="btn full buy" id="ofGo">Place demo buy</button></div></form>
    <h3>Open now</h3><div id="ofOpen"></div><h3>Demo account</h3><div class="sum" id="ofAcct"></div>`;

  const whose = (t) => (window.DemoAccount.mine(t) ? 'You' : t.mode === 'ICT' ? 'ICT plan' : 'AI Pilot'), ends = (t) => (t.own && t.own.out ? A.time(t.own.out) : '');
  const storyOf = (t) => `${sim.on ? 'sim' : 'demo'}:${t.id}`;
  function paintOpen() {
    const el = $('#ofOpen'); if (!el || tab !== 'order') return; const a = acct(), l = a.list.filter(a.active);
    setHTML(el, l.length ? l.map((t) => { const m = F.market(a.idOf(t)) || cur().m, w = t.status === 'WAITING', free = !w && (t.side === 'BULL' ? t.sl < t.entry : t.sl > t.entry); return `<div class="pos${w ? ' w' : ''}"><div class="h"><b>${w ? 'Waiting to ' : ''}${w ? (t.side === 'BULL' ? 'buy' : 'sell') : t.side === 'BULL' ? 'Buy' : 'Sell'} ${esc(m.name)}${window.DemoAccount.mine(t) ? '' : `, ${whose(t)}`}</b><strong data-pnl="${t.id}"></strong></div><p>${w ? 'At' : 'From'} ${A.price(t.entry, m)}, stop ${A.price(t.sl, m)}, ${t.plain ? 'out when its rule says so' : t.own ? `${t.partialTaken ? 'half is out' : `half out at ${A.price(t.tp, m)}`}, the rest at ${ends(t)}` : `target ${A.price(t.partialTaken ? t.tp2 : t.tp, m)}`}${lots(t)}${w && t.expires ? `. Waits ${sim.on ? stays(t) : `until ${A.full(t.expires)}`}` : ''}</p><div class="row"><button type="button" class="btn small" data-close="${t.id}">${w ? 'Cancel' : 'Close now'}</button><button type="button" class="btn small line" data-story="${storyOf(t)}">Why?</button>${free ? `<button type="button" class="btn small line" data-be="${t.id}">Stop to entry</button>` : ''}</div></div>`; }).join('') : '<p class="dim">No open demo trades.</p>'); money();
  }
  function money() {
    const a = acct(); for (const el of $$('[data-pnl]')) { const t = a.list.find((x) => x.id === +el.dataset.pnl); if (!t) continue; const w = /^(WAITING|CANCELLED)/.test(t.status), v = t.pnl || 0; el.textContent = w ? '' : A.usd(v, true); el.className = w ? 'dim' : v >= 0 ? 'up' : 'down'; }
    const el = $('#ofAcct'); if (!el || tab !== 'order') return; const q = a.limits(); setHTML(el, `<div><span>Balance</span><b>${A.usd(a.balance)}</b></div><div><span>With open trades</span><b>${A.usd(a.equity())}</b></div><div><span>Today</span><b class="${q.pnl >= 0.005 ? 'up' : q.pnl <= -0.005 ? 'down' : ''}">${A.usd(q.pnl, true)}</b></div><div><span>Day stops at</span><b>${A.usd(q.floor)}</b></div>${q.stop ? `<p class="bad">${esc(q.stop)}</p>` : ''}`);
  }
  async function priceOf(t) { const id = acct().idOf(t); if (sim.on || id === A.live.id) return [cur().price, cur().at]; try { const q = await F.tick(id); return [q.price, q.time]; } catch (_) { return [0, 0]; } }
  async function change(id, stop) {
    const a = acct(), t = a.list.find((x) => x.id === id); if (!t) return; const s = t.side === 'BULL' ? 1 : -1, go = async () => { const [p, at] = await priceOf(t); return stop ? a.protect(id, t.entry * (1 + s * (t.cost || 0)), p, at) : a.close(id, p, at); }; let r = await go(); if (r.wait) { await A.sweep(); r = await go(); } if (r.error) window.Panels.toast(esc(r.error), 'down'); refresh();
  }
  /* after an order the open list, the table and the chart all show it at once, in the Simulator too */
  function refresh() { paintOpen(); lists(); if (chart) chart.set({ trades: onChart() }); }
  const closeTrade = (id) => change(id, false);

  /* ============================================================ side panels */
  function paintSetup() {
    const c = cur(), v = c.view, el = $('#pane-setup'), name = (t) => (/^\d/.test(A.tfName(t)) ? t : A.tfName(t).toLowerCase()), go = '<p class="act row"><button type="button" class="btn" data-tf="15m">Open the 15m chart</button><button type="button" class="btn line" data-tf="1h">Open 1h</button></p>'; if (tab !== 'setup') return;
    if (c.thin && !v) return setHTML(el, `<h3>Too few candles</h3><p class="dim">The ${name(c.tf)} chart of ${esc(c.m.name)} has only ${c.bars.length} candle${c.bars.length === 1 ? '' : 's'}. The setup check needs 30 finished ones, so here you see the plain chart.</p>${go}`);
    if (v && c.quiet) return setHTML(el, `<h3>The bigger picture</h3><p class="big-say ${v.bias.dir > 0 ? 'up' : v.bias.dir < 0 ? 'down' : ''}">${v.bias.dir ? `<i class="arrow"></i>` : ''}${v.bias.dir > 0 ? 'Up' : v.bias.dir < 0 ? 'Down' : 'Unclear'}</p><p class="dim">${esc(v.bias.text)}</p><p class="gap-t">The ${name(c.tf)} chart shows zones and old highs and lows. The seven rules look for an entry inside the day, so they need a smaller chart.</p>${go}`);
    if (!v) return setHTML(el, `<p class="empty">${A.live.state === 'down' ? 'The price feed is not answering.' : A.live.late ? 'The chart is live. The bigger timeframes come slowly right now, and the seven rules need them. It keeps asking.' : 'Reading the candles.'}</p>`); const g = c.list.filter((x) => x.st === 'ARMED' || x.st === 'FILLED').pop() || null, next = v.ev.parts.find((x) => x.id !== 'extra' && x.ok !== true), quote = window.Library && window.Library.forRule(next ? next.id : 'path', c.id + c.tf);
    const h = window.Floor.heed(c.m, c.tf); const act = (sim.on || !A.live.second) && (g ? g.st === 'ARMED' : v.ev.entry != null) ? '<p class="act"><button type="button" class="btn sun full" data-plan>Put this plan in the Order Desk</button></p>' : '';
    const html = `${window.Floor.check({ ...v, signal: g }, { record: !sim.on, now: clockNow(), act })}${h ? `<p class="heed"><b>${h[0]}</b> ${h[1]}</p>` : ''}${quote ? `<div class="lesson"><blockquote>${esc(quote.text)}</blockquote><cite>${/^ICT/.test(quote.title) ? '' : 'ICT, '}${esc(quote.title)}</cite><a href="#library/${quote.i}">Open this lesson</a></div>` : ''}`;
    if (el._h !== html) { el._h = html; window.Floor.swap(el, html); }
  }
  function levelRows() {
    const c = cur(), v = c.view, L = v && v.levels, out = [], add = (name, p) => { if (Number.isFinite(p)) out.push({ name, p }); }; if (!L) return out; const O = L.opens, two = (r, n) => { if (r) { add(`${n} high`, r.hi); add(`${n} low`, r.lo); } };
    two(L.pd, 'Yesterday’s'); two(L.pw, 'Last week’s'); two(L.pm, 'Last month’s'); for (const [k, n] of [['midnight', A.nyName('Midnight open')], ['o830', A.nyName('08:30 open')], ['o930', A.nyName('09:30 open')], ['o1330', A.nyName('13:30 open')], ['day', 'Day open'], ['week', 'Week open'], ['month', 'Month open']]) if (O[k]) add(n, O[k].p);
    for (const [k, n] of [['asia', 'Asia'], ['london', 'London'], ['or30', 'Opening range'], ['nyam', 'Morning'], ['lunch', 'Lunch'], ['nypm', 'Afternoon']]) two(L.sess[k], n); for (const n of [20, 40, 60]) if (L.ipda[n]) two(L.ipda[n], `${n}-day`);
    if (L.org) add('Opening range gap', L.org.ce); if (L.ndogs[0]) add('New day gap', L.ndogs[0].ce); if (L.nwogs.length) add('New week gap', L.nwogs[L.nwogs.length - 1].ce); if (L.dealing) add('Middle of the range', L.dealing.eq ?? (L.dealing.hi + L.dealing.lo) / 2); if (v.ote) add('OTE 0.705', v.ote.mid); return out;
  }
  function paintLevels() {
    if (tab !== 'levels') return; const c = cur(), px = c.price, rows = levelRows(); if (!rows.length) return setHTML($('#pane-levels'), '<p class="empty">Levels appear when the candles are here.</p>');
    /* the same price can have two names: write them on one line */
    rows.sort((a, b) => b.p - a.p); const one = []; for (const r of rows) { const l = one[one.length - 1]; if (l && Math.abs(l.p - r.p) < px * 1e-6) l.name += `, ${r.name}`; else one.push({ ...r }); } const k = one.findIndex((r) => r.p < px); one.splice(k < 0 ? one.length : k, 0, { name: 'Price now', p: px, here: true }); const used = c.view.levels.adr, el = $('#pane-levels'), street = window.Floor.week(c.view, c.m, Math.max(240, el.clientWidth - 2 * parseFloat(getComputedStyle(el).paddingLeft)), false, true);
    if (!el._tips) { el._tips = true; window.Floor.weekTips(el, cur); }
    setHTML(el, `${used ? `<h3>Today’s range</h3><p class="dim">Price has moved ${Math.round(used.used * 100)}% of its 5-day average range.</p><div class="meter"><i style="width:${Math.min(100, used.used * 100).toFixed(0)}%"></i></div>` : ''}${street ? `<h3>This week</h3>${street}` : ''}<h3>Price levels</h3><table class="lv"><tbody>${one.map((r) => `<tr${r.here ? ' class="here"' : ''}><td>${esc(r.name)}</td><td>${A.price(r.p, c.m)}</td><td>${r.here ? '' : A.pct(r.p / px - 1)}</td></tr>`).join('')}</tbody></table>`);
  }
  let mxAt = 0, mxFor = '', mxGot = null; const MX = [...A.TFS, '1d'];
  async function paintMatrix(force) {
    if (tab !== 'matrix') return; const el = $('#pane-matrix'); if (sim.on) return setHTML(el, '<p class="empty">The matrix looks at the live market, so it is off in the Simulator.</p>'); const id = A.live.id, t = F.now(), again = mxFor === id; if (!force && again && t - mxAt < 55e3) return; mxAt = t; mxFor = id;
    /* every line stands there at once and fills when its candles are here. undefined = on its way, null = it did not come */
    const got = again && mxGot ? mxGot : (mxGot = MX.map((tf) => ({ tf }))); matrix(el, got); await Promise.all(MX.map(async (tf, i) => { got[i] = await (async () => { for (let k = 0; k < 2; k++) try { const ms = F.TF[tf], b = F.closed(F.workdays(F.market(id), tf, await F.candles(id, tf)), ms, t), x = E.biasTrack(b, ms, tf).at(t), l = b.slice(-20), hi = Math.max(...l.map((q) => q.high)), lo = Math.min(...l.map((q) => q.low)); return { tf, dir: x.ready ? x.dir : null, at: (b[b.length - 1].close - lo) / (hi - lo || 1) }; } catch (_) { if (!k) await A.wait(2500); } return { tf, dir: null }; })(); if (A.live.id === id && tab === 'matrix' && !sim.on) matrix(el, got); }));
  }
  function matrix(el, got) {
    const word = (d) => (d === undefined ? ['Reading', 'dim'] : d == null ? ['–', ''] : d > 0 ? ['Up', 'up'] : d < 0 ? ['Down', 'down'] : ['Sideways', '']), sum = got.reduce((a, x) => a + (x.dir || 0), 0);
    setHTML(el, `<h3>${got.some((x) => x.dir === undefined) ? 'Reading the timeframes' : Math.abs(sum) >= 5 ? (sum > 0 ? 'Almost all up' : 'Almost all down') : Math.abs(sum) >= 3 ? (sum > 0 ? 'Mostly up' : 'Mostly down') : 'Timeframes disagree'}</h3><p class="dim">Direction from swings and gaps. Click a line to open that chart.</p><table class="mx"><thead><tr><th>Chart</th><th>Direction</th><th>20-candle range</th></tr></thead><tbody>${got.map((x) => { const [w, k] = word(x.dir); return `<tr${x.tf === lay.tf ? ' class="cur"' : ''}><td><button type="button" data-tf="${x.tf}">${A.tfName(x.tf)}</button></td><td><b class="${k}">${k === 'up' || k === 'down' ? '<i class="arrow"></i>' : ''}${w}</b></td><td>${x.at == null ? '–' : `<span class="meter mid" title="${Math.round(x.at * 100)}%"><i style="left:${A.clamp(x.at * 100, 0, 100).toFixed(0)}%"></i></span>`}</td></tr>`; }).join('')}</tbody></table>`);
  }
  function side2(t) { tab = t; lay.rightTab = t; A.saveLayout(); $$('#sideTabs button').forEach((b) => { const on = b.dataset.tab === t; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; $(`#pane-${b.dataset.tab}`).hidden = !on; }); if (t === 'order' && !form.entry) seed(cur().view && cur().view.focus === 'BEAR' ? 'BEAR' : 'BULL'); panels(); if (chart) chart.set({ draft: draft() }); }
  function panels() { if (!open) return; paintSetup(); paintForm(); paintOpen(); paintLevels(); paintMatrix(); }

  /* ============================================================ lists under the chart */
  const ST = { ARMED: 'Waiting for the entry', FILLED: 'Running', MISSED: 'Missed, target came first', EXPIRED: 'Expired' };
  /* Study signals: those of all your favourites and of the open chart (study_watch.js). The simulator knows only its own chart */
  function watchBar(many) {
    const w = window.StudyWatch.words(), r = A.account.rules, d = $('#tab-signals .wd'); d.className = `wd ${sim.on ? 'off' : w.s}`; $('#tab-signals').title = sim.on ? '' : w.t; $('#wlBox').hidden = sim.on || low === 'trades'; $('#wlOn').checked = !!(r.autopilot && r.signals); $('#wlBox').title = `Every new study signal becomes a demo order with your risk of ${+r.risk}%. ${window.NightShift && window.NightShift.rules().some((x) => x.id === 'fee') ? ' Signals that pay more than 10% of it in fees are left out.' : ''}`;
    return many && !/^(on|rest)$/.test(w.s) ? esc(w.t) : '';
  }
  /* beside the tabs: the longest words that fit there */
  let noted = ''; const note = (...l) => { const n = $('#drawerNote'), k = `${l[0]}|${low}|${sim.on}|${n.parentElement.clientWidth}`; if (k === noted) return; noted = k; for (const h of [...l, '']) { setHTML(n, h); if (n.scrollWidth <= n.clientWidth + 1) break; } };
  /* the phone helper reads 5m and 15m by itself while this page is closed */
  const away = () => { const l = ['5m', '15m'].filter((x) => window.StudyWatch.tfs.includes(x)); return l.length && window.PhoneLink && window.PhoneLink.on && window.Alerts && window.Alerts.prefs.on.signal[1] ? ` With the computer off, your phone still gets those of ${l.join(' and ')}${window.StudyWatch.ids().length > 6 ? ', for the first six' : ''}.` : ''; };
  const watched = () => `<p class="wl-end">${window.StudyWatch.on ? `Watched: ${esc(window.StudyWatch.names())} on ${window.StudyWatch.charts()}. Keep one tab of the terminal open for it.${away()}` : 'The watch is off, so only the open chart is read.'} <button type="button" class="linkish" data-control="rules">Change</button></p>`;
  function lists() {
    if (!open) return; const c = cur(), a = acct(), when = (t) => (sim.on || A.date(t) === A.date(clockNow()) ? A.time(t) : A.full(t)), many = low === 'signals' && !sim.on, W = window.StudyWatch, rows = low === 'trades' ? [] : many ? W.found() : c.list.slice().reverse().map((g) => ({ id: c.id, tf: c.tf, m: c.m, g })), rec = E.record(rows.map((x) => x.g)), p = (v) => A.price(v, c.m), state = watchBar(many);
    if (low === 'trades') note(`<b>${A.usd(a.balance)}</b> ${sim.on ? 'practice' : 'demo'} balance`); else if (state || !rec.n) note(state || (many ? esc(W.words().t) : 'No finished signals here yet')); else { const b = `<b>${rec.n} finished`, r = `</b>, ${A.rText(rec.avg)} each`; note(`${b} ${many ? 'in 7 days' : 'here'}${r} after fees`, `${b}${r} after fees`, `${b}${r}`); }
    if (low !== 'trades') setHTML($(`#pane-${low}`), rows.length ? `<table class="list s-list"><thead><tr><th>Time</th><th>Market</th><th>Side</th><th>Model</th><th title="How well the seven rules fit, 0 to 100. Not the chance to win.">Score</th><th title="What spread and fees take of the risk. Setups under 10% did best in the long test.">Fees</th><th>Entry</th><th>Stop</th><th>Target 1</th><th>Result</th><th title="Live: found the moment the candle closed. Later: worked out afterwards from the same candles.">Seen</th></tr></thead><tbody>${rows.slice(0, 80).map(({ id, tf, m, g }) => { const q = (v) => A.price(v, m); return `<tr data-t="${g.barTime}" data-id="${esc(id)}" data-on="${tf}" tabindex="0"><td>${when(g.time)}</td><td>${esc(m.name)} <em>${A.tfName(tf)}</em></td><td class="${g.side === 'BULL' ? 'up' : 'down'}">${g.side === 'BULL' ? 'Buy' : 'Sell'}</td><td>${esc(g.model)}</td><td>${g.score}</td><td${g.costR > 0.1 ? ' class="much"' : ''}>${g.costR > 0 ? `${Math.max(1, Math.round(g.costR * 100))}%` : '–'}</td><td>${q(g.entry)}</td><td>${q(g.sl)}</td><td>${q(g.tp1)}</td><td class="${g.st === 'DONE' ? A.tone(g.r / 100) : 'dim'}">${g.st === 'DONE' ? A.rText(g.r) : g.st === 'MISSED' ? '<span title="The target came before the entry">Missed</span>' : ST[g.st]}</td><td class="dim">${sim.on ? 'Practice' : g.seen === 'live' ? 'Live' : 'Later'}</td></tr>`; }).join('')}</tbody></table>${many ? watched() : ''}` : many ? `<p class="empty">No study signals in the last 7 days. Six rules must agree at the same time, so quiet hours are normal.</p>${watched()}` : `<p class="empty">${c.quiet || c.thin ? 'There are no signals on this chart. They come on charts from 1m to 12h.' : 'No study signals on this chart yet. Six rules must agree at the same time, so quiet days are normal.'}</p>`);
    else { const l = a.list.slice(0, 80); setHTML($('#pane-trades'), l.length ? `<table class="list t-list"><thead><tr><th>Opened</th><th>Market</th><th>Side</th><th>Entry</th><th>Stop</th><th>Target</th><th>Result</th><th><span class="sr">Actions</span></th></tr></thead><tbody>${l.map((t) => { const m = F.market(a.idOf(t)) || c.m, act = a.active(t), done = t.closedAt && t.status !== 'CANCELLED', r = a.rOf(t), at = t.openedAt || t.placedAt; return `<tr data-story="${storyOf(t)}" tabindex="0"><td>${when(at)}</td><td>${esc(m.name)}<small>${whose(t)}</small></td><td class="${t.side === 'BULL' ? 'up' : 'down'}">${t.side === 'BULL' ? 'Buy' : 'Sell'}${t.lots ? `<small>${t.lots.toFixed(2)} lots</small>` : ''}</td><td>${A.price(t.entry, m)}</td><td>${A.price(t.sl, m)}</td><td>${t.plain ? 'By rule' : t.own ? `${A.price(t.tp, m)}<small>half, rest at ${ends(t)}</small>` : A.price(t.partialTaken ? t.tp2 : t.tp, m)}</td><td><b data-pnl="${t.id}"></b><small>${done ? `${A.rText(r)}, ${esc(status(t).replace(/^./, (x) => x.toLowerCase()))}` : esc(status(t))}</small></td><td><button type="button" class="btn small line" data-story="${storyOf(t)}">Why?</button>${act ? `<button type="button" class="btn small" data-close="${t.id}">${t.status === 'WAITING' ? 'Cancel' : 'Close'}</button>` : ''}</td></tr>`; }).join('')}</tbody></table>` : '<p class="empty">No demo trades yet. Open the Order Desk to place the first one.</p>'); money(); }
  }
  /* plain words for the stored states, old ones too */
  function status(t) { const s = String(t.status || ''); if (s === 'WAITING') return 'Waiting'; if (s === 'CANCELLED') return /Target came first/.test(t.note) ? 'Missed' : 'Cancelled'; if (/^CLOCK/.test(s)) return 'Closed at its hour'; if (t.own && /^RUN/.test(s)) return 'Half is out'; if (t.own && /^WIN/.test(s)) return 'Half at the target, then the stop'; if (/^RUN/.test(s)) return 'First target paid'; if (/^OPEN/.test(s)) return 'Open'; if (/TP2/.test(s)) return 'Both targets'; if (/WIN/.test(s)) return 'Target, then entry'; if (/FLAT/.test(s)) return 'Out at entry'; if (/½/.test(s)) return 'Half a loss'; if (/¾/.test(s)) return 'Three quarters of a loss'; if (/LOSS/.test(s)) return 'Stop'; return /CLOSED/.test(s) ? (/Its rule said/.test(t.note || '') ? 'By its rule' : 'Closed by hand') : s; }
  function low2(t) { low = t; lay.bottomTab = t; A.saveLayout(); $$('#drawerTabs button[role="tab"]').forEach((b) => { const on = b.dataset.tab === t; b.setAttribute('aria-selected', on); $(`#pane-${b.dataset.tab}`).hidden = !on; }); if (folded()) fold('bottom', false); lists(); }
  /* in a low window the lists start folded, so that the chart keeps its height, until somebody opens or folds them by hand */
  const folded = () => (lay.lowKnown ? lay.bottomCollapsed : lay.bottomCollapsed || (innerWidth > 1060 && innerHeight < 780));
  function fold(which, v) { if (which === 'bottom') { lay.bottomCollapsed = v; lay.lowKnown = true; } else lay.rightCollapsed = v; A.saveLayout(); frame(); }
  function frame() { const g = $('#deskGrid'); document.documentElement.style.setProperty('--side', lay.rightWidth + 'px'); if (lay.lowSet) g.style.setProperty('--low', lay.bottomHeight + 'px'); else g.style.removeProperty('--low'); g.classList.toggle('noside', lay.rightCollapsed); g.classList.toggle('nolow', folded()); $('#sideBtn').setAttribute('aria-pressed', !lay.rightCollapsed); $('#drawerBtn').setAttribute('aria-expanded', !folded()); }

  /* ============================================================ Simulator: a secret day, no look at the future */
  async function startSim() {
    if (sim.busy) return; if (sim.on) return endSim(); sim.busy = true; const was = A.live.key, here = A.live.m.src === 'binance', m = here ? A.live.m : F.market('BTCUSDT'), tf = ['1m', '5m', '15m'].includes(lay.tf) ? lay.tf : '5m'; veil('Picking a secret day', true);
    A.live.digging = null; practice = practice || window.DemoAccount.create({ trades: 'ict_v5_practice_trades', balance: 'ict_v5_practice_balance', rules: 'ict_v5_practice_rules', day: 'ict_v5_practice_day', now: () => sim.now || F.now(), step: A.lotStep, cap: 400 });
    try {
      const today = E.ny(F.now()).day; let day, wd; do { day = today - 20 - Math.floor(Math.random() * 700); wd = (((day + 4) % 7) + 7) % 7; } while (wd < 1 || wd > 5);
      const from = E.nyAt(day, 480), to = E.nyAt(day, 960), p = await F.pack(m.id, tf, { to }), all = F.closed(p.bars, F.TF[tf], to), i = all.findIndex((b) => b.time >= from); if (A.live.key !== was) return; /* somebody chose another chart meanwhile */ if (i < 100) throw new Error('not enough candles');
      Object.assign(sim, { on: true, id: m.id, tf, m, ms: F.TF[tf], all, i, bars: all.slice(0, i), from, now: from, view: null, list: [], day, eng: E.create({ id: m.id, tfMs: F.TF[tf], kind: m.kind, cost: m.cost, settings: A.rules, feed: p.feed, htf: p.htf, daily: p.daily, corr: p.corr, first: p.first }) });
      for (const b of sim.bars) sim.eng.push(b); sim.view = sim.eng.view(); sim.list = sim.eng.signals; sim.price = all[i - 1].close; sim.at = sim.now; for (const t of practice.list.filter(practice.active)) practice.close(t.id, t.entry, sim.now); sim.bal = practice.balance; form.entry = 0; bind(); bar(); panels(); lists(); if (tab === 'order') seed();
      $('#simBtn').setAttribute('aria-pressed', true); if (!here) window.Panels.toast('<b>Bitcoin is used here.</b> Only the 24/7 markets have enough old candles for the Simulator.');
    } catch (_) { sim.on = false; bind(); window.Panels.toast('The old candles did not load. Please try again.', 'down'); } finally { sim.busy = false; }
  }
  function tickSim() {
    if (sim.i >= sim.all.length) { endSim(); return null; } const b = sim.all[sim.i++], n = sim.list.length; sim.now = b.time + sim.ms; sim.price = b.close; sim.at = sim.now; let hit = false; const was = practice.list.filter(practice.active).map((t) => t.status).join(); practice.bars(sim.id, [{ ...b, end: sim.now }], A.rules); hit = was !== practice.list.filter(practice.active).map((t) => t.status).join();
    const ev = sim.eng.push(b); sim.bars = [...sim.bars, b]; /* a new list every time: the chart sees by the old one how far it must follow */ sim.view = sim.eng.view(); return { signal: sim.list.length > n || (ev && ev.type === 'armed'), hit };
  }
  function show1() { feed(); bar(); head(); if (!form.hand && form.type === 'MARKET') seed(); panels(); lists(); if (hov) hud(); }
  function step() { const r = tickSim(); if (r) show1(); return r; }
  function play(v) { clearInterval(sim.timer); sim.timer = 0; if (v) sim.timer = setInterval(() => { const r = step(); if (!r || r.signal || r.hit) play(false); }, [1100, 420, 130][sim.pace]); bar(); }
  function jump() { play(false); let r = null, n = 0; while (sim.on && n++ < 400) { r = tickSim(); if (!r || r.signal || r.hit) break; } if (sim.on && r) show1(); }
  function bar() {
    const el = $('#simbar'); el.hidden = !sim.on; if (!sim.on) return; const pl = practice.equity() - sim.bal;
    setHTML(el, `<span>${A.time(sim.now)}, ${sim.all.length - sim.i} candles left</span><span class="num">${A.usd(pl, true)}</span><button type="button" class="tool" data-sim="step" aria-label="Next candle" title="Next candle (right arrow)">${ico('step')}</button><button type="button" class="tool" data-sim="play" aria-label="${sim.timer ? 'Pause' : 'Play'}" title="${sim.timer ? 'Pause' : 'Play'}">${ico(sim.timer ? 'pause' : 'play')}</button><button type="button" class="tool" data-sim="pace" title="Speed" aria-label="Speed"><b>${['1x', '3x', '9x'][sim.pace]}</b></button><button type="button" class="btn small" data-sim="jump">Next signal</button><button type="button" class="btn small" data-sim="end">Finish</button>`);
  }
  function endSim(quiet) {
    if (!sim.on) return; play(false); for (const t of practice.list.filter(practice.active)) practice.close(t.id, sim.price, sim.now); const mine = practice.list.filter((t) => t.openedAt >= sim.from && t.openedAt <= sim.now && t.status !== 'CANCELLED' && t.v === 5 && t.closedAt), r = mine.reduce((a, t) => a + practice.rOf(t), 0), bot = E.record(sim.list.filter((g) => g.time >= sim.from)), name = sim.m.name, day = sim.from;
    sim.on = false; $('#simBtn').setAttribute('aria-pressed', false); $('#simbar').hidden = true; Object.assign(form, { entry: 0, sl: 0, tp: 0, tp2: 0, hand: false, quiet: null }); bind(); panels(); lists(); if (tab === 'order') seed(); if (quiet) return;
    window.Panels.ask({ title: `It was ${window.Clock.date(day, { ...A.set, dateFormat: 'MMM DD' })}, ${new Date(day).getUTCFullYear()}`, text: `${name}. You: ${mine.length ? `${A.rText(r)} in ${mine.length} trade${mine.length > 1 ? 's' : ''}` : 'no trades'}. The study signals that day: ${bot.n ? `${A.rText(bot.sum)} in ${bot.n} trade${bot.n > 1 ? 's' : ''}` : 'none finished'}. One day proves nothing, a hundred days start to.`, yes: 'Another day', no: 'Back to live' }).then((v) => v && startSim());
  }

  /* ============================================================ hands */
  const pick = (t) => { if (sim.on) endSim(true); A.openMarket(lay.symbol, t); };
  function tool(t) { chart.setTool(t); $$('#rail [data-tool]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tool === t)); }
  function shot() { const c = cur(), o = chart.picture(`${c.m.name} ${A.tfName(c.tf)}${sim.on ? ', Simulator' : `, ${A.full(F.now())} ${window.Clock.tag(A.set)}`}`); o.toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `${c.m.sub.replace(/[^\p{L}\p{N}]+/gu, '')}-${A.tfName(c.tf)}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }); }
  function drag(el, axis) {
    /* pulled far down the lists fold away, pulled up they open again */
    const go = (d, h0 = $('.drawer').offsetHeight) => { if (axis === 'x') lay.rightWidth = A.clamp(lay.rightWidth - d, 296, 560); else { const h = h0 - d; lay.lowKnown = true; lay.bottomCollapsed = h < 86; if (h >= 86) { lay.bottomHeight = A.clamp(h, 120, 460); lay.lowSet = true; } } frame(); };
    el.addEventListener('dblclick', () => { if (axis === 'x') lay.rightWidth = 312; else lay.lowSet = false; frame(); A.saveLayout(); });
    el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); el.classList.add('on'); let at = axis === 'x' ? e.clientX : e.clientY; const h0 = $('.drawer').offsetHeight, y0 = at, mv = (q) => { if (axis === 'y') return go(q.clientY - y0, h0); go(q.clientX - at); at = q.clientX; }, up = () => { el.classList.remove('on'); el.removeEventListener('pointermove', mv); A.saveLayout(); }; el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up, { once: true }); el.addEventListener('pointercancel', up, { once: true }); });
    el.addEventListener('keydown', (e) => { const d = { ArrowLeft: -16, ArrowRight: 16, ArrowUp: -16, ArrowDown: 16 }[e.key]; if (d) { e.preventDefault(); go(axis === 'y' && folded() && d < 0 ? -80 : axis === 'y' && d > 0 && $('.drawer').offsetHeight <= 121 ? 60 : d); A.saveLayout(); } });
  }

  /* ============================================================ full screen: the chart, the market, the timeframes and the layers, nothing else.
     Where the browser allows it, its own bars go away too. An iPhone does not allow that: there the chart fills the page. */
  const page = document.documentElement, big = { on: false, real: false, out: false, t: -9e9, y: 0 }, real = () => document.fullscreenElement || document.webkitFullscreenElement || null, seen = (e) => !!e && e !== document.body && e.getClientRects().length > 0;
  function full(v = !big.on) {
    if (v === big.on || (v && (!open || !chart))) return; const b = $('#fullBtn'), say = v ? 'Leave full screen' : 'Full screen', held = document.activeElement, was = seen(held); big.on = v; big.t = performance.now(); if (v) big.y = scrollY;
    page.toggleAttribute('data-full', v); b.setAttribute('aria-pressed', v); b.setAttribute('aria-label', say); b.title = `${say} (${v ? 'Esc' : 'F'})`; $('use', b).setAttribute('href', v ? '#i-small' : '#i-full'); scrollTo({ top: v ? 0 : big.y, left: 0, behavior: 'instant' });
    chart.size(); chart.fit(); if (was && !seen(held)) (seen(b) ? b : $('#miniFull')).focus({ preventScroll: true, focusVisible: false });
    if (v) call(page, 'requestFullscreen', 'webkitRequestFullscreen'); else if (real()) leave();
  }
  const call = (o, ...names) => { const k = names.find((x) => o[x]), no = () => { if (o === document) big.out = false; /* an entry that is refused: then the chart fills the page */ }; if (k) try { const p = o[k]({ navigationUI: 'hide' }); if (p && p.catch) p.catch(no); } catch (_) { no(); } }, leave = () => { big.out = true; call(document, 'exitFullscreen', 'webkitExitFullscreen'); };
  function fullWatch() {
    $('#fullBtn').addEventListener('click', () => full()); $('#miniFull').addEventListener('click', () => full());
    for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, () => { if (real()) { big.real = true; if (!big.on) leave(); /* pressed twice quickly: the page had left before the browser was in */ return; } const own = big.out; big.out = false; if (!big.real) return; big.real = false; if (!own) full(false); /* Esc or the browser’s own key */ });
    addEventListener('resize', () => { if (open && (big.on || performance.now() - big.t < 2000)) { chart.size(); chart.fit(); } });
    /* Esc closes what is open first: a list, a tool, a chosen drawing. Then it leaves */
    addEventListener('keydown', (e) => { if (e.key !== 'Escape' || !big.on || $('dialog[open]') || !$('#layersPop').hidden || !$('#tfPop').hidden || chart.tool !== 'cross' || chart.state.pend || chart.state.sel != null) return; e.preventDefault(); e.stopPropagation(); full(false); }, true);
  }

  function mount() {
    form.risk = Math.min(2, A.account.rules.risk); frames(); $('#pane-order').innerHTML = ORDER;
    chart = window.DeskChart.mount($('#chart'), {
      more: () => { if (!sim.on && open) A.dig(); }, first: (x) => { const y = x >= 150 ? x : 0; if (Math.abs(y - side) >= 1) { side = y; past(); } },
      hover: (x) => { hov = x; if (!hovRaf) hovRaf = requestAnimationFrame(hud); }, tool: (t) => tool(t), trade: (id) => window.TradeStory.open(`${sim.on ? 'sim' : 'demo'}:${id}`), did: (ts) => { const W = window.Aftermath; if (sim.on || !W) return null; const own = W.brief(ts, A.live.id); return !own ? W.brief(ts) : own.replace(/^(\w+), (.+) after (.+)$/, (_, w, v, m) => `After ${m}: ${w.toLowerCase()}, ${v}.`); }, told: (ts) => !sim.on && !!window.Aftermath && window.Aftermath.has(ts), news: (ts) => window.Aftermath.show(ts), auto: (v) => $('#autoBtn').setAttribute('aria-pressed', v), drawings: (x) => { $('#undoBtn').disabled = !x.undo; $('#redoBtn').disabled = !x.redo; $('#binBtn').disabled = !x.count; $('#binBtn').dataset.one = x.sel ? 1 : ''; },
      draft(k, p) { if (k == null) { paintForm(true); return; } form[k] = p; form.hand = true; if (k === 'entry') form.type = 'LIMIT'; paintForm(true); }
    });
    chart.setOpts(A.set); theme(); frame(); drag($('#splitV'), 'x'); drag($('#splitH'), 'y'); fullWatch();
    /* the list of all timeframes */
    const tp = $('#tfPop'), tb = $('#tfMore'), tshut = () => { tp.hidden = true; tb.setAttribute('aria-expanded', false); };
    tb.addEventListener('click', () => { if (!tp.hidden) return tshut(); pickFrames(); tp.hidden = false; tb.setAttribute('aria-expanded', true); });
    tp.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.pin) pin(b.dataset.pin); else { tshut(); pick(b.dataset.tf); tb.focus(); } });
    document.addEventListener('pointerdown', (e) => { if (!tp.hidden && !e.target.closest('#tfPop, #tfMore')) tshut(); }); document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !tp.hidden) { tshut(); tb.focus(); } });
    $('#past').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.tf) pick(b.dataset.tf); else { A.live.failed = 0; A.dig(); } });
    $('#favBtn').addEventListener('click', () => { const id = cur().id; if (!M.fav(id)) window.Panels.toast(`Your list is full. ${M.MOST} favourites fit, take one out first.`); });
    const pop = $('#layersPop'), lb = $('#layersBtn'), shut = () => { pop.hidden = true; lb.setAttribute('aria-expanded', false); };
    /* ---- the Layers menu. Every layer has a dot in its colour. A click on the dot opens the colours of that layer: the colour window of the browser, and the way back.
       At the top stands the choice for all of them: the colours of the lessons, or plain, which is the ink of the look as it was before */
    let dotOpen = '';
    const cone = (l) => (l.length < 2 ? l[0] : `conic-gradient(from 180deg, ${l.map((c, i) => `${c} ${Math.round((i / l.length) * 1000) / 10}% ${Math.round(((i + 1) / l.length) * 1000) / 10}%`).join(', ')})`), backWord = () => (chart.paint.mode === 'plain' ? 'Back to the ink of the look' : 'Back to the colours of the lessons'), laySay = () => `${chart.paint.mode === 'plain' ? 'Only the ink of the look, as it was before.' : 'Blue for the buy side and red for the sell side, as on the charts of the lessons.'} Click a dot to choose your own colour.`;
    const layRow = (k, n, d, P) => { const p = P[k]; return `<div class="lay-row"><button type="button" class="lay-dot" data-dot="${k}" aria-expanded="${dotOpen === k}" aria-controls="layEdit-${k}" aria-label="Colours of ${esc(n)}" title="Its colours"><i style="background:${cone(p.map((x) => x.colour))}"></i></button><label class="switch-row"><span>${n}<small>${d}</small></span><input type="checkbox" role="switch" data-layer="${k}"${chart.state.layers[k] ? ' checked' : ''} /><i class="switch" aria-hidden="true"></i></label><div class="lay-edit" id="layEdit-${k}" data-edit="${k}" role="group" aria-label="Colours of ${esc(n)}"${dotOpen === k ? '' : ' hidden'}>${p.map((x) => `<label><input type="color" data-paint="${k}.${x.part}" value="${x.value}" /><span>${x.name}</span></label>`).join('')}<button type="button" class="linkish" data-paint-back="${k}"${p.some((x) => x.own) ? '' : ' hidden'}>${backWord()}</button></div></div>`; };
    const layTop = () => { const p = chart.paint; return `<div class="lay-top"><div class="lay-mode"><b id="layModeT">Colours</b><div class="seg" role="group" aria-labelledby="layModeT">${[['lessons', 'Lessons'], ['plain', 'Plain']].map(([k, n]) => `<button type="button" data-paint-mode="${k}" aria-pressed="${p.mode === k}">${n}</button>`).join('')}</div></div><p data-lay-say>${laySay()}</p><button type="button" class="linkish" data-paint-back="all"${Object.keys(p.own).length ? '' : ' hidden'}>Put all of my colours back</button></div>`; };
    function fillLayers() { const P = chart.palette(), y = pop.scrollTop; pop.innerHTML = layTop() + LAYERS.map(([k, n, d]) => layRow(k, n, d, P)).join('') + `<label class="switch-row lay-all"><span>Show every zone<small>Not only the nearest ones</small></span><input type="checkbox" role="switch" data-layer="allZones"${A.set.allZones ? ' checked' : ''} /><i class="switch" aria-hidden="true"></i></label>`; pop.scrollTop = y; }
    /* a colour has changed: the dots follow, and with them the other colour buttons, the choice at the top and the words. The menu is not written again, so the colour window stays open: only the button it belongs to is left alone */
    function dots() { const P = chart.palette(), a = document.activeElement; for (const b of pop.querySelectorAll('[data-dot]')) { const k = b.dataset.dot, p = P[k]; b.firstElementChild.style.background = cone(p.map((x) => x.colour)); for (const x of p) { const i = pop.querySelector(`[data-paint="${k}.${x.part}"]`); if (i && i !== a && i.value !== x.value) i.value = x.value; } const back = pop.querySelector(`[data-paint-back="${k}"]`); if (back) { back.hidden = !p.some((x) => x.own); back.textContent = backWord(); } } for (const m of pop.querySelectorAll('[data-paint-mode]')) m.setAttribute('aria-pressed', m.dataset.paintMode === chart.paint.mode); const say = pop.querySelector('[data-lay-say]'); if (say) say.textContent = laySay(); const all = pop.querySelector('[data-paint-back="all"]'); if (all) all.hidden = !Object.keys(chart.paint.own).length; }
    pop.addEventListener('click', (e) => {
      const d = e.target.closest('[data-dot]'), m = e.target.closest('[data-paint-mode]'), b = e.target.closest('[data-paint-back]');
      if (d) { dotOpen = dotOpen === d.dataset.dot ? '' : d.dataset.dot; for (const x of pop.querySelectorAll('[data-edit]')) x.hidden = x.dataset.edit !== dotOpen; for (const x of pop.querySelectorAll('[data-dot]')) x.setAttribute('aria-expanded', x.dataset.dot === dotOpen); if (dotOpen) pop.querySelector(`[data-edit="${dotOpen}"]`).scrollIntoView({ block: 'nearest' }); }
      else if (m) { const p = chart.paint; if (p.mode !== m.dataset.paintMode) { p.mode = m.dataset.paintMode; chart.setPaint(p); fillLayers(); pop.querySelector(`[data-paint-mode="${p.mode}"]`).focus(); } }
      else if (b) { const p = chart.paint, k = b.dataset.paintBack; for (const id of Object.keys(p.own)) if (k === 'all' || id.startsWith(`${k}.`)) delete p.own[id]; chart.setPaint(p); fillLayers(); const f = pop.querySelector(k === 'all' ? '[data-paint-mode][aria-pressed="true"]' : `[data-dot="${k}"]`); if (f) f.focus(); }
    });
    pop.addEventListener('input', (e) => { const id = e.target.dataset.paint; if (!id) return; const p = chart.paint; p.own[id] = e.target.value; chart.setPaint(p); dots(); });
    /* the colours changed from outside: the look was switched with the menu open (the shades of the other wall), or a second tab chose colours. The open menu follows, and the keyboard stays on the same control.
       While the colour window of the browser is open only the dots follow, so that it is not closed under your hand */
    const LAY_KEYS = [['dot', 'data-dot'], ['paintMode', 'data-paint-mode'], ['paintBack', 'data-paint-back'], ['layer', 'data-layer']];
    function layAgain() { if (pop.hidden) return; const a = document.activeElement, mine = !!a && pop.contains(a); if (mine && a.dataset.paint) return dots(); const hit = mine && LAY_KEYS.find(([k]) => a.dataset[k] !== undefined), at = hit ? `[${hit[1]}="${a.dataset[hit[0]]}"]` : ''; fillLayers(); const f = at && pop.querySelector(at); if (f) f.focus({ preventScroll: true }); }
    A.on('look', layAgain); addEventListener('storage', (e) => { if (e.key === 'ict_v5_paint') { chart.syncPaint(); layAgain(); } });
    lb.addEventListener('click', () => { if (!pop.hidden) return shut(); dotOpen = ''; fillLayers(); pop.hidden = false; lb.setAttribute('aria-expanded', true); });
    pop.addEventListener('change', (e) => { const k = e.target.dataset.layer; if (k === 'allZones') { A.setOption(k, e.target.checked); chart.setOpts(A.set); } else if (k) { chart.setLayer(k, e.target.checked); if (k === 'way' && cur().bars.length) feed(); } }); document.addEventListener('pointerdown', (e) => { if (!pop.hidden && !e.target.closest('.pop-wrap')) shut(); }); document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !pop.hidden) { shut(); lb.focus(); } });
    $('#tfList').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) pick(b.dataset.tf); }); $('#simBtn').addEventListener('click', startSim); $('#sideBtn').addEventListener('click', () => fold('side', !lay.rightCollapsed)); $('#drawerBtn').addEventListener('click', () => fold('bottom', !folded())); addEventListener('resize', () => { if (open && !lay.lowKnown) frame(); });
    $('#rail').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.tool) tool(b.dataset.tool); else if (b.id === 'undoBtn') chart.undo(); else if (b.id === 'redoBtn') chart.redo(); else if (b.dataset.one) chart.remove(); else window.Panels.ask({ title: 'Delete all drawings?', text: `Every drawing on ${cur().m.name} goes away. You can bring them back with undo.`, yes: 'Delete all', no: 'Keep them' }).then((v) => v && chart.clear()); });
    $('#zoomIn').onclick = () => chart.zoom(1.25); $('#zoomOut').onclick = () => chart.zoom(0.8); $('#autoBtn').onclick = () => chart.auto(); $('#nowBtn').onclick = () => chart.reset(); $('#shotBtn').onclick = shot;
    $('#sideTabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) side2(b.dataset.tab); }); $('#sideTabs').addEventListener('keydown', (e) => { const l = ['setup', 'order', 'levels', 'matrix'], i = l.indexOf(tab) + (e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0), t = l[(i + 4) % 4]; if (t !== tab) { side2(t); $(`#tab-${t}`).focus(); } });
    $('#drawerTabs').addEventListener('click', (e) => { const b = e.target.closest('button[role="tab"]'); if (b) low2(b.dataset.tab); });
    const wake = () => { if (form.quiet !== false) { form.quiet = false; paintForm(); } }; $('#orderForm').addEventListener('pointerdown', (e) => { if (e.target.closest('.sides, #ofType, .two, input[type=range]')) wake(); }); $('#orderForm').addEventListener('focusin', (e) => { if (e.target.closest('.two, input[type=range]')) wake(); });
    $('#side').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return; if (b.closest('.sides, #ofType') || b.dataset.plan != null) form.quiet = false; if (b.dataset.plan != null) fromPlan(); else if (b.dataset.tf) pick(b.dataset.tf); else if (b.dataset.side) seed(b.dataset.side); else if (b.dataset.close) closeTrade(+b.dataset.close); else if (b.dataset.be) change(+b.dataset.be, true);
      else if (b.closest('#ofType')) { form.type = b.dataset.v; if (form.type === 'MARKET') { if (!form.hand && seed(form.side)) return; form.entry = trim(cur().price); form.signalId = null; } paintForm(true); }
    });
    $('#orderForm').addEventListener('submit', (e) => { e.preventDefault(); submit(); });
    $('#orderForm').addEventListener('input', (e) => { const k = { ofEntry: 'entry', ofSl: 'sl', ofTp: 'tp', ofTp2: 'tp2' }[e.target.id]; if (k) { const v = parseFloat(e.target.value); form[k] = Number.isFinite(v) && v > 0 ? v : 0; form.hand = true; } else if (e.target.id === 'ofRisk') form.risk = +e.target.value; else if (e.target.id !== 'ofNote') return; fail(''); paintForm(); });
    const see = (r) => r && show2(r.dataset.id, r.dataset.on, +r.dataset.t);
    $('#drawer').addEventListener('change', (e) => { if (e.target.id !== 'wlOn') return; const on = e.target.checked, was = A.account.rules.autopilot; if (on && !was) A.bot.choose('trade'); A.account.setRules({ signals: on }); A.emit('pilot-switch'); const s = A.account.rules.xmasRest && E.season(F.now()), P = window.Panels; P.toast(on ? `<b>Study signals now become demo orders.</b> All your favourites on ${esc(window.StudyWatch.charts())}, and the open chart, each with ${+A.account.rules.risk}% risk.${was ? '' : ' The AI Pilot trades the demo account too.'}${s && s.id === 'xmas' ? ' They rest until January 1, like the lessons.' : ''}` : 'Study signals are only shown now. The demo leaves them alone.'); A.pilot(); lists(); });
    $('#drawer').addEventListener('click', (e) => { const b = e.target.closest('[data-close]'); if (b) closeTrade(+b.dataset.close); else if (e.target.closest('[data-control]')) window.Panels.openControl('rules'); else see(e.target.closest('tr[data-t]')); }); $('#drawer').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('tr')) see(e.target.closest('tr[data-t]')); });
    $('#simbar').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.sim; if (k === 'step') { play(false); step(); } else if (k === 'play') play(!sim.timer); else if (k === 'pace') { sim.pace = (sim.pace + 1) % 3; if (sim.timer) play(true); else bar(); } else if (k === 'jump') jump(); else endSim(); });
    side2(tab); $$('#drawerTabs button[role="tab"]').forEach((b) => { const on = b.dataset.tab === low; b.setAttribute('aria-selected', on); $(`#pane-${b.dataset.tab}`).hidden = !on; }); bind();
  }

  /* ============================================================ what the desk listens to */
  A.on('open', () => { if (sim.on) return; form.entry = 0; form.hand = false; form.quiet = null; if (chart) bind(); panels(); lists(); });
  const fresh = () => !form.hand && (form.type === 'MARKET' || !form.entry); /* nobody has touched the form yet */
  const here = () => A.live.view || A.live.thin || A.live.early; A.on('early', () => { if (chart && !sim.on && open) { feed(); head(); if (tab === 'order' && fresh()) seed(); } });
  A.on('bars', () => { if (chart && !sim.on && open && here()) chart.set({ bars: strip() }); }); A.on('past', () => { if (!chart || sim.on || !open || !here()) return; if (!A.live.digging) chart.set({ bars: strip(), seam: A.live.seam }); past(); }); A.on('favs', head);
  A.on('view', () => { if (!chart || sim.on || !open) return; feed(); if (tab === 'order' && fresh()) seed(form.entry || !A.live.view ? form.side : A.live.view.focus); panels(); lists(); });
  A.on('state', (s) => { if (chart && !sim.on && s === 'down' && !A.live.view && !A.live.early) veil('No candles from the price feed. Trying again.'); if (open) paintSetup(); });
  A.on('quote', (id) => { if (open && id === cur().id) head(); });
  let slow = 0; A.on('price', (p) => { if (!open || sim.on || !form) return; head(); if (tab === 'order' && form.type === 'MARKET' && form.entry && !form.hand) { const d = trim(p) - form.entry; if (d) { form.entry = trim(p); form.sl = trim(form.sl + d); form.tp = trim(form.tp + d); form.tp2 = trim(form.tp2 + d); paintForm(); } } else if (tab === 'order' && form.type === 'MARKET' && form.entry) { form.entry = trim(p); paintForm(); } const t = performance.now(); if (t - slow > 700) { slow = t; paintLevels(); money(); } });
  let riskWas = A.account.rules.risk; A.on('account', (why) => { const v = A.account.rules.risk; if (v !== riskWas) { riskWas = v; form.risk = Math.min(2, v); if (open) paintForm(); } if (!open) return; if (why === 'price') { const t = performance.now(); if (t - slow > 500) { slow = t; money(); } return; } if (!sim.on) refresh(); });
  A.on('see', show2); document.addEventListener('click', (e) => { const l = e.target.closest && e.target.closest('[data-see]'); if (!l) return; e.preventDefault(); const [id, tf, at] = l.dataset.see.split('|'); show2(id, tf, +at); });
  for (const k of ['watch', 'signal']) A.on(k, () => { if (open && !sim.on && low !== 'trades') lists(); });
  A.on('news-list', () => { if (chart && open && !sim.on) chart.set({ events: A.events() }); }); A.on('blueprint', () => { form.risk = Math.min(2, A.account.rules.risk); if (open) paintForm(); }); A.on('second', () => { if (open && chart && !sim.on && here()) chart.draw(); }); A.on('minute', () => { if (open) { paintSetup(); paintForm(); paintMatrix(); money(); } }); A.on('look', theme); A.on('settings', () => { if (chart) { chart.setOpts(A.set); hud(); } lists(); });

  return {
    mount, tool, seed, fromPlan, startSim, endSim, step, play, status, goto, get sim() { return sim; }, get chart() { return chart; }, get practice() { return practice; }, side: side2,
    show() { open = true; frame(); head(); chart.size(); chart.state.snap = true; const v = cur().view; if (v || cur().thin) { if (tab === 'order' && !form.hand && form.type === 'MARKET') seed(form.entry || !v ? form.side : v.focus); feed(); } panels(); lists(); }, hide() { full(false); open = false; play(false); }
  };
})();
