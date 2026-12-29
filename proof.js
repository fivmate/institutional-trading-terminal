/**
 * Institutional Trading Terminal // Track Record
 * Lab     : replays the day plan of the Daily Playbook over 25 years of real daily prices (proof_data.js), fees included.
 * page()  : builds the Track Record page.
 */
(function (root) {
  'use strict';
  const DAY = 864e5, START = 5000;
  let D = null;

  function bytes(b64) { const s = atob(b64), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }
  function open(raw) {
    if (D) return D;
    const gaps = bytes(raw.gaps), t = new Float64Array(raw.n + 1); t[0] = raw.first * DAY;
    for (let i = 0; i < raw.n; i++) t[i + 1] = t[i] + gaps[i] * DAY;
    const m = {};
    for (const [k, v] of Object.entries(raw.m)) { m[k] = { ...v, r: new Int16Array(bytes(v.r).buffer), w: bytes(v.w) }; m[k].z = learned(m[k], raw.unit); }
    return (D = { n: raw.n, unit: raw.unit, t, m });
  }

  /* the learned size (night_shift.js, mood): smaller in 25% steps when a market swings much more than usual, never above 100%.
     It only knows returns that were finished before the decision. */
  function learned(m, unit) {
    const n = m.r.length, out = new Float64Array(n).fill(1), sorted = []; let v = 0, c = 0, cur = 1;
    for (let i = 2; i < n; i++) {
      const x = m.r[i - 2] * unit; v = c < 60 ? v + (x * x - v) / (c + 1) : 0.94 * v + 0.06 * x * x; c++; if (c > 20) { let a = 0, b = sorted.length; while (a < b) { const q = (a + b) >> 1; if (sorted[q] < v) a = q + 1; else b = q; } sorted.splice(a, 0, v); }
      if (c > 60) { const s = Math.min(1, 1.2 * Math.sqrt(sorted[sorted.length >> 1] / v)); if (Math.abs(s - cur) > 0.18) cur = Math.max(0.25, Math.min(1, Math.round(s * 4) / 4)); } out[i] = cur;
    }
    return out;
  }

  const GROUP = { ALL: ['NQ', 'ES', 'GC'], NQ: ['NQ'], ES: ['ES'], GC: ['GC'], BTC: ['BTC'] };
  /* share of the money the rule holds in one market on one day */
  function held(m, code, rule, alone) {
    const trend = (code & 3) / 3, dip = m.dip && code & 4 ? 1 : 0;
    return rule === 'HOLD' ? 1 : rule === 'TREND' ? trend : rule === 'DIP' ? (code & 4 && (m.dip || alone) ? 1 : 0) : Math.max(trend, dip);
  }

  /**
   * market: ALL NQ ES GC BTC   rule: PLAY TREND DIP HOLD   size: 1 = no borrowing, 'learn' = the learned size   fee: yearly holding fee as a fraction
   * Returns the account day by day, with yearly results and the usual measures.
   */
  function run(raw, { market = 'ALL', rule = 'PLAY', size = 1, fee = 0, year = 0 } = {}) {
    const d = open(raw), ms = GROUP[market].map((k) => d.m[k]), learn = size === 'learn'; if (learn) size = 1;
    let i0 = Math.max(...ms.map((m) => m.skip));
    if (year) while (i0 < d.n - 60 && new Date(d.t[i0]).getUTCFullYear() < year) i0++;
    const n = d.n - i0, eq = new Float64Array(n + 1), drop = new Float64Array(n + 1), prev = ms.map(() => 0);
    let e = 1, top = 1, dd = 0, s = 0, q = 0, inn = 0, topAt = d.t[i0], under = 0, moves = 0; eq[0] = START;
    const years = new Map();
    for (let i = i0; i < d.n; i++) {
      let r = 0, w = 0;
      ms.forEach((m, k) => {
        const h = held(m, m.w[i - m.skip], rule, ms.length === 1) * (learn ? m.z[i - m.skip] : 1), mv = Math.abs(h - prev[k]);
        r += (h * m.r[i - m.skip] * d.unit - (mv * m.cost) / 2) / ms.length; w += h / ms.length; prev[k] = h; if (mv > 1e-9) moves++;
      });
      const days = (d.t[i + 1] - d.t[i]) / DAY; r = r * size - (fee * size * w * days) / 365;
      e *= 1 + r; if (e <= 0) e = 1e-9; s += r; q += r * r; inn += w;
      if (e >= top) { top = e; topAt = d.t[i + 1]; } else under = Math.max(under, d.t[i + 1] - topAt);
      const now = 1 - e / top; if (now > dd) dd = now;
      eq[i - i0 + 1] = START * e; drop[i - i0 + 1] = -100 * now;
      const y = new Date(d.t[i]).getUTCFullYear(); years.set(y, (years.get(y) || 1) * (1 + r));
    }
    const per = 252 * (n / ((d.t[d.n] - d.t[i0]) / DAY / 365.25) / 252), mean = s / n, sd = Math.sqrt(Math.max(0, q / n - mean * mean)), span = (d.t[d.n] - d.t[i0]) / (365.25 * DAY);
    return {
      times: Array.from(d.t.subarray(i0)), equity: Array.from(eq), drop: Array.from(drop), end: START * e, growth: e ** (1 / span) - 1, worst: dd, sharpe: sd ? (mean / sd) * Math.sqrt(per) : 0,
      inMarket: inn / n, under: under / (30.44 * DAY), years: [...years].map(([y, v]) => [y, v - 1]), moves, from: d.t[i0], to: d.t[d.n], span
    };
  }

  /* what the lessons claim against what the prices did */
  const CLAIMS = [
    ['The first gap after the New York open, with the side of the day chart', 'Take it', '+0.10R a trade after fees, 4 of 10 won. In 2023 to 2025 +0.09R, in 2026 so far −0.12R', 'It helped, not in 2026', '1,534 trades on the Nasdaq, 2011 to 2025. It is the ICT plan'],
    ['A day that runs far gives little back', '90% of such days', '+0.27R a trade with a close stop over all years, but −0.10R in 2023 to 2025', 'It did not last', '417 trades on the Nasdaq, 2011 to 2025'],
    ['Gold is mostly left alone', 'Yes', 'No complete ICT trade passed our test on gold. The two best earned a little over all years, but only in two of the last four', 'True', '17 years of one minute prices'],
    ['The opening gap is half filled by 10:00 New York time', '70% of days', '69% of days with a gap of 0.20 to 0.35%, 51% up to 0.56%, 37% up to 1%', 'True for small gaps', '2,033 days of the Nasdaq, 2010 to 2025. As a trade with a stop it did not pay'],
    ['A rising week makes its low by Wednesday, a falling week its high', '76% of weeks', '88%, and 87% with the days in a random order', 'No edge', '1,542 weeks of Nasdaq and S&P since 2009'],
    ['A week with a name goes on in that direction', 'Yes', '47% of the weeks that had a name by Tuesday evening', 'No edge', '2,105 of 5,410 weeks in eight markets'],
    ['After yesterday’s high or low is swept, price turns', 'Often', '49% of 5,405 times: a coin flip', 'No edge', 'Gold since 2010, Nasdaq since 2011, Bitcoin since 2023'],
    ['Macros (ten minutes around the hour) move more', 'Yes', '3 to 8% more on five markets, 3% less on Bitcoin and Ether', 'Very little', '293 to 8,759 windows a market'],
    ['Price reaches yesterday’s high or low', 'Most days', 'Nasdaq 88%, S&P 87%, gold 84% of days', 'True', '5,623 to 6,630 days. A target, not an entry'],
    ['A swept 10-day low in an up-trend bounces', 'Yes', 'Nasdaq +0.53% a trade, S&P +0.33%. Falls that stayed below the low gained just as much', 'It is the dip, not the sweep', '202 and 189 trades since 2000, after fees. The Daily Playbook already buys such dips']
  ];
  const SOURCES = [
    ['97% of people who day traded for more than 300 days lost money (Brazil, stock index futures)', 'Chague, De-Losso and Giovannetti', 'https://ideas.repec.org/p/fgv/eesptd/525.html'],
    ['Fewer than 1 in 100 day traders keep beating the market after fees (Taiwan, 1992 to 2006)', 'Barber, Lee, Liu and Odean', 'https://faculty.haas.berkeley.edu/odean/papers/day%20traders/Day%20Trading%20Skill%20110523.pdf']
  ];

  const state = { market: 'ALL', rule: 'PLAY', size: 1, fee: 0.03, year: 0, table: false };
  const hand = new Set(); function follow(host) { const N = root.NightShift, P = root.Playbook && root.Playbook.my; if (!hand.has('size')) state.size = N && N.useSize ? 'learn' : 1; if (!hand.has('fee') && P) state.fee = P.fee; for (const [id, v] of [['pSize', state.size], ['pFee', state.fee]]) host.querySelectorAll(`#${id} button`).forEach((x) => x.setAttribute('aria-pressed', x.dataset.v === String(v))); }
  const RULES = { PLAY: 'Day plan', TREND: 'Trend only', DIP: 'Dips only' };
  const pct = (v, d = 1) => `${v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(d)}%`, rr = (v) => `${Math.abs(v) < 0.005 ? '' : v < 0 ? '−' : '+'}${Math.abs(v).toFixed(2)}R`;
  const usd = (v) => `$${v >= 1e6 ? (v / 1e6).toFixed(2) + 'm' : v >= 1e4 ? Math.round(v).toLocaleString('en-US') : Math.round(v).toLocaleString('en-US')}`;

  /* the picture under the lines. The big numbers stand in the empty corner over the curve, and above the picture when a curve runs through it */
  function long(host, el, svg, g, a, h, wide) {
    root.Pictures.curve(el, svg, g, a.equity, 60); const n = g.xs.length, box = host.querySelector('.years'), edge = Math.min(690, g.W * 0.56); let free = wide; if (wide) for (let i = 0; i < n && g.xs[i] < edge; i += 3) if (Math.min(g.Y(a.equity[i]), g.Y(h.equity[i])) < 250) { free = false; break; } box.classList.toggle('over', free); if (free) { const f = box.querySelector('.figs'), low = 262, from = Math.round(f.lastElementChild.getBoundingClientRect().left - el.getBoundingClientRect().left + 210); for (const l of svg.querySelectorAll('.grid')) if (+l.getAttribute('y1') < low) l.setAttribute('x1', from); }
  }

  function draw(host) {
    const C = root.Charts, raw = root.PROOF_DATA, a = run(raw, state), h = run(raw, { ...state, rule: 'HOLD', size: state.size === 'learn' ? 1 : state.size }), $ = (s) => host.querySelector(s);
    const name = RULES[state.rule];
    const tile = (label, v, other, note) => `<div class="fig"><span>${label}</span><b>${v}</b><small>${other}</small>${note ? `<em>${note}</em>` : ''}</div>`;
    $('#labFigs').innerHTML = tile('$5,000 became', usd(a.end), `Just holding ${usd(h.end)}`) + tile('Growth a year', pct(a.growth), `Just holding ${pct(h.growth)}`) + tile('Worst drop', pct(-a.worst, 0), `Just holding ${pct(-h.worst, 0)}`) + tile('Longest wait', `${Math.round(a.under)} mo`, `For a new high. Just holding ${Math.round(h.under)} mo`);
    const wide = host.clientWidth > 1000, gut = Math.round($('.lab-pick').getBoundingClientRect().left - $('#labEq').getBoundingClientRect().left); C.line($('#labEq'), { scale: 'right', right: gut + 98, slim: gut + 60, times: a.times, log: true, height: innerWidth < 700 ? 300 : wide ? 600 : 460, y: usd, under: (el, svg, g) => long(host, el, svg, g, a, h, wide), label: `Account value of the ${name} and of just holding, from ${C.dateText(a.from)}`, series: [{ name, short: name, values: a.equity, cls: 's1' }, { name: 'Just holding', values: h.equity, cls: 's2' }] });
    C.line($('#labDd'), { times: a.times, zero: true, ends: false, height: 260, y: (v) => `${Math.round(v)}%`.replace('-', '−'), tipY: (v) => `${v.toFixed(1)}%`.replace('-', '−'), label: 'Drop from the last high', series: [{ name, values: a.drop, cls: 's1', area: true }, { name: 'Just holding', values: h.drop, cls: 's2' }] });
    const yrs = a.years.map((y) => y[0]);
    if (state.table) $('#labYears').innerHTML = C.table(['Year', name, 'Just holding'], yrs.map((y, i) => [y, pct(a.years[i][1]), pct(h.years[i][1])]).reverse());
    else C.bars($('#labYears'), { cats: yrs.map(String), height: 260, y: (v) => `${Math.round(v * 100)}%`.replace('-', '−'), tipY: (v) => pct(v), label: 'Result of each year', series: [{ name, values: a.years.map((y) => y[1]), cls: 's1' }, { name: 'Just holding', values: h.years.map((y) => y[1]), cls: 's2' }] });
    const worse = a.growth < h.growth, calmer = a.worst < h.worst * 0.8;
    $('#labSay').textContent = `${name}, ${GROUP[state.market].length > 1 ? 'Gold, Nasdaq and S&P 500 in equal parts' : raw.m[state.market].name}, ${Math.round(a.span)} years: ${worse ? 'less total profit than just holding' : 'more total profit than just holding'}${calmer ? ', with much smaller drops' : ', with no real protection in the drops'}. ${state.size === 'learn' ? `The learned size held it back in wild weeks: ${Math.round(a.inMarket * 100)}% of the money was in the market on average.` : `On average ${Math.round(a.inMarket * state.size * 100)}% of the money was in the market${state.size > 1 ? ', so a part of it was borrowed' : ''}.`}${state.rule !== 'DIP' ? '' : GROUP[state.market].length > 1 ? ' Gold waits in cash here, because the Playbook buys dips only in the two indices.' : raw.m[state.market].dip ? '' : ' This is only a test: the Playbook does not buy dips in this market.'}`;
  }

  function page(host) {
    const raw = root.PROOF_DATA, C = root.Charts; if (!raw || host.dataset.ready) return false; host.dataset.ready = '1'; follow(host);
    const y0 = new Date(raw.first * DAY).getUTCFullYear(), S = raw.signals, N = S.reduce((a, x) => a + x.n, 0), place = (x) => { const i = root.Markets ? root.Markets.FIRST.indexOf(x.id) : -1; return i < 0 ? 9 : i; }, avg = S.reduce((a, x) => a + x.n * x.avg, 0) / N, win = S.reduce((a, x) => a + x.n * x.win, 0) / N, gross = S.reduce((a, x) => a + x.n * x.gross, 0) / N;
    const seg = (id, label, opts, cur) => `<fieldset class="pick"><legend>${label}</legend><div class="seg" id="${id}">${opts.map(([v, t]) => `<button type="button" data-v="${v}" aria-pressed="${String(v) === String(cur)}">${t}</button>`).join('')}</div></fieldset>`;
    host.innerHTML = `
      <header class="page-head"><h1>Track Record</h1><p>What real prices say, after fees. Past results are not a promise.</p></header>
      <div class="cards"><section class="card years" aria-label="Playbook lab">
        <div class="figs" id="labFigs"></div>
        <div class="chart" id="labEq"></div>
        <div class="y-say"><p class="say" id="labSay"></p><p class="dim">The line is strongest where the account stands at a new high, and it fades in every fall. Each step up on the scale is the same percent gain.</p></div>
        <div class="lab-pick">
          ${seg('pMarket', 'Market', [['ALL', 'All three'], ['GC', 'Gold'], ['NQ', 'Nasdaq'], ['ES', 'S&amp;P 500'], ['BTC', 'Bitcoin']], state.market)}
          ${seg('pRule', 'Rule', [['PLAY', 'Day plan'], ['TREND', 'Trend only'], ['DIP', 'Dips only']], state.rule)}
          ${seg('pSize', 'Size', [[0.5, 'Half'], [1, 'Normal'], ['learn', 'Learned'], [2, 'Double']], state.size)}
          ${seg('pFee', 'Broker holding fee', [[0, '0%'], [0.03, '3% a year'], [0.06, '6% a year']], state.fee)}
          <label class="pick year"><span>Start in <output id="pYearOut">${y0}</output></span><input id="pYear" aria-label="Start in" type="range" min="${y0}" max="2024" value="${y0}" /></label>
        </div>
      </section>
      <section class="card c6" aria-labelledby="r-dd"><div class="with-btn"><h2 id="r-dd">Drop from the last high</h2></div><div class="chart gap-chart" id="labDd"></div></section>
      <section class="card c6" aria-labelledby="r-yr"><div class="with-btn"><h2 id="r-yr">Every year</h2><button type="button" class="btn small" id="labTable" aria-pressed="false">Show as table</button></div><div class="chart gap-chart" id="labYears"></div></section>
      <section class="card" aria-labelledby="r-how"><h2 id="r-how">How honest is this?</h2>
        <div class="notes"><p><b>How to read this.</b> The rule decides after a day closes and trades at the next open. Trading fees are included. CFD brokers also charge a fee every night you hold; the switch shows what that does, so check your broker’s swap table.</p>
        <p><b>What it does not show.</b> The dip rule is a well-known one, so old years are not a blind test. Prices are futures joined month to month. Bitcoin was picked knowing it went up, so treat that line with care. The Daily Playbook page reads the prices of a broker instead. On the last 211 days both gave the same trend answer on 93 of 100 days and the same dip answer on 92 of 100, so your own result will not be exactly this one.</p></div>
      </section>
      <section class="card" aria-labelledby="r-sig">
        <h2 id="r-sig">ICT signals on this terminal <small>${N.toLocaleString('en-US')} trades, fees included</small></h2>
        <div class="figs gap-chart"><div class="fig"><span>Average trade</span><b>${rr(avg)}</b><small>${rr(gross)} before fees</small></div><div class="fig"><span>Winning trades</span><b>${Math.round(win * 100)}%</b><small>Winners are bigger than losers</small></div></div>
        <p class="say">The setups are about break-even before fees and a small loss after them. That is why they are marked “study signal” and the Daily Playbook is the main guide. R is the money you risk on one trade. The test took every setup, also around big news. The chart waits there, so it gives fewer signals. The one setup that did hold is the ICT plan of the Daily Playbook.</p>
        <div class="sig-list" id="rSig">${S.slice().sort((a, b) => place(a) - place(b) || b.n - a.n).map((x) => { const w = Math.min(50, Math.abs(x.avg) * 60); return `<div class="sig${place(x) > 8 ? ' rest' : ''}"><span>${C.esc(x.name)} <i>${x.tf}</i></span><div class="mid" aria-hidden="true"><u class="${x.avg < 0 ? 'neg' : 'pos'}" style="width:${w.toFixed(1)}%"></u></div><b>${rr(x.avg)}</b><small>${x.n.toLocaleString('en-US')} trades, ${Math.round(x.win * 100)}% won, ${x.days > 400 ? `${Math.round(x.days / 365.25)} years` : x.days + ' days'}${x.n < 30 ? ', too few to judge' : ''}</small></div>`; }).join('')}</div><p class="more"><button type="button" class="btn small" id="rAll" aria-expanded="false" aria-controls="rSig">Show the other markets</button></p>
      </section>
      <section class="card" aria-label="Claims checked"><h2>Lesson claims, measured</h2>${C.table(['Claim', 'Lessons say', 'We measured', 'Result', 'Data'], CLAIMS.map((r) => [C.esc(r[0]), C.esc(r[1]), C.esc(r[2]), `<b>${C.esc(r[3])}</b>`, C.esc(r[4])]), 'stack')}</section>
      <section class="card" aria-label="Research"><h2>What studies found</h2><ul class="sources">${SOURCES.map((s) => `<li>${C.esc(s[0])}. <a href="${s[2]}" target="_blank" rel="noopener">${C.esc(s[1])}</a></li>`).join('')}</ul></section></div>`;
    const pick = (id, key, num) => host.querySelector('#' + id).addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; hand.add(key); state[key] = num && b.dataset.v !== 'learn' ? +b.dataset.v : b.dataset.v; host.querySelectorAll(`#${id} button`).forEach((x) => x.setAttribute('aria-pressed', x === b)); draw(host); });
    pick('pMarket', 'market'); pick('pRule', 'rule'); pick('pSize', 'size', 1); pick('pFee', 'fee', 1);
    host.querySelector('#pYear').addEventListener('input', (e) => { state.year = +e.target.value; host.querySelector('#pYearOut').textContent = e.target.value; draw(host); });
    host.querySelector('#labTable').addEventListener('click', (e) => { state.table = !state.table; e.target.setAttribute('aria-pressed', state.table); e.target.textContent = state.table ? 'Show as chart' : 'Show as table'; draw(host); });
    host.querySelector('#rAll').closest('.more').hidden = !host.querySelector('#rSig .rest'); host.querySelector('#rAll').addEventListener('click', (e) => { const on = host.querySelector('#rSig').classList.toggle('all'); e.target.setAttribute('aria-expanded', on); e.target.textContent = on ? 'Only the first five' : 'Show the other markets'; });
    draw(host); return true;
  }

  root.TrackRecord = { run, page, redraw: (host) => host.dataset.ready && (follow(host), draw(host)) };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.TrackRecord;
})(typeof window !== 'undefined' ? window : globalThis);
