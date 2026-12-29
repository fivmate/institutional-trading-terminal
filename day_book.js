/**
 * Institutional Trading Terminal // Day by day
 * A month as a calendar: every day with its result and its trades. Three hands write into it:
 *   you    your own trades on the demo account
 *   bot    the AI Pilot: its trades on the demo account, and its practice beside it (counted with the money your account began with)
 *   plan   the demo account of the daily plan (my_plan.js), with the day plan and the night plan
 *
 * A result belongs to the day on which the trade ended, on the clock of the page. The practice and the daily plan live on day candles, so they carry the date of their candle.
 * Nothing is stored here. Every number comes from the trades themselves, so the calendar cannot remember a better past.
 */
window.DayBook = (function () {
  'use strict';
  const A = window.App, C = window.Charts, F = window.Feeds, N = window.NewsRadar, E = window.ICTEngine, D = window.DemoAccount, { $, $$, esc } = A, put = A.swap, DAY = 864e5;
  const HANDS = [['you', 'You'], ['bot', 'AI Pilot'], ['ict', 'ICT plan'], ['plan', 'Daily plan']], WHO = [['all', 'All together'], ...HANDS], NAME = Object.fromEntries(HANDS);
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], WD = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, tone = (v) => (Math.abs(v) < 0.005 ? '' : v < 0 ? 'down' : 'up'), names = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`);

  /* ============================================================ days as numbers. Monday is 0 */
  const dayNo = (t) => window.Clock.parts(t, A.set).day, wd = (d) => (((d + 3) % 7) + 7) % 7, at = (d) => new Date(d * DAY), ym = (d) => at(d).getUTCFullYear() * 12 + at(d).getUTCMonth(), first = (k) => Math.round(Date.UTC(Math.floor(k / 12), k % 12, 1) / DAY), monthName = (k) => `${MON[k % 12]} ${Math.floor(k / 12)}`, short = (d) => `${MON[at(d).getUTCMonth()].slice(0, 3)} ${at(d).getUTCDate()}`, long = (d) => `${WD[wd(d)]}, ${MON[at(d).getUTCMonth()]} ${at(d).getUTCDate()}`;
  /* money that fits into a small square */
  const tight = (v) => { const a = Math.abs(v), s = v < 0 ? '−' : '+'; return a < 0.005 ? '$0' : a >= 1e6 ? `${s}$${(a / 1e6).toFixed(1)}M` : a >= 9999.5 ? `${s}$${(a / 1e3).toFixed(1)}k` : a >= 9.995 ? `${s}$${Math.round(a).toLocaleString('en-US')}` : `${s}$${a.toFixed(2)}`; };

  /* on a phone the cents of a small sum are left out */
  const both = (v) => { const a = tight(v), b = Math.abs(v) >= 1 && Math.abs(v) < 9.995 ? `${v < 0 ? '−' : '+'}$${Math.round(Math.abs(v))}` : a; return a === b ? a : `<s>${a}</s><em>${b}</em>`; }, glue = (s) => `<span class="db-glue">${s}</span>`;

  const S = { k: null, d: null, who: 'all', map: new Map(), today: 0, from: 0, own: 0, base: 5000, as: null, chose: false }; let host = null; const q = (s) => $(s, host);

  /* ============================================================ everything that happened, sorted into days */
  function collect() {
    const map = new Map(), today = dayNo(F.now()), day = (d) => { let o = map.get(d); if (!o) map.set(d, (o = { v: { you: 0, bot: 0, ict: 0, plan: 0 }, n: { you: 0, bot: 0, ict: 0, plan: 0 }, rows: [], saw: null })); return o; };
    const add = (d, who, row) => { const o = day(d); o.rows.push({ who, ...row }); if (row.v != null && !row.open) o.v[who] += row.v; if (row.end) o.n[who]++; }, candle = (t) => Math.min(today, Math.floor(t / DAY));
    /* the demo account */
    const list = A.account.list, x = A.account.stats(), base = x.curve.length ? x.curve[0].v : A.account.balance, placed = new Set();
    for (const t of list) {
      if (t.status === 'WAITING' || t.status === 'CANCELLED') continue; if (t.rule && !D.mine(t)) placed.add(`${A.account.idOf(t)}|${t.rule.way}|${t.rule.d}`); const on = A.account.active(t), end = on ? null : t.closedAt || t.openedAt, go = t.openedAt || end; if (!go) continue;
      const m = F.market(A.account.idOf(t)), who = D.mine(t) ? 'you' : t.mode === 'ICT' ? 'ict' : 'bot', row = { name: m ? m.name : t.symbol || 'Unknown', side: t.side === 'BULL' ? 1 : -1, ref: `demo:${t.id}`, t0: go, t1: end, lots: t.lots, r: A.account.rOf(t) };
      if (on) add(dayNo(go), who, { ...row, v: t.pnl || 0, open: true }); else { add(dayNo(end), who, { ...row, v: t.pnl || 0, end: true }); if (dayNo(go) !== dayNo(end)) add(dayNo(go), who, { ...row, went: dayNo(end) }); }
    }
    /* the practice of the AI Pilot. What it also placed on the demo account is counted there and not a second time */
    const L = window.Pilot, P = L && L.S; if (P) {
      for (const z of [...P.live, ...P.done]) {
        if (!z.t || !z.en || placed.has(`${z.id}|${z.way}|${z.d}`)) continue; const on = z.x == null, r = on ? L.rNow(z) : z.r || 0, row = { name: L.nameOf(z.id), side: z.side, ref: `prac:${z.id}|${z.way}|${z.d}`, way: L.WAY[z.way] ? L.WAY[z.way][0] : '', prac: true, r, v: r * (z.usd || 0.005) * base }, a = candle(z.t), b = on ? null : candle(z.end);
        if (on) add(a, 'bot', { ...row, open: true }); else { add(b, 'bot', { ...row, end: true, from: a }); if (a !== b) add(a, 'bot', { ...row, went: b, v: null }); }
      }
      for (const s of P.log || []) day(candle(s.t)).saw = s;
    }
    /* the demo account of the daily plan: its worth from day to day, the nights and the changes */
    const M = window.MyPlan, B = window.Playbook, begun = !!(B && B.my.start), r = M && B ? M.run(begun) : null; S.own = Math.min(today, ...map.keys()); S.as = r && !begun ? { base: r.base, from: Math.floor(r.start / DAY) } : null; if (r) {
      const sort = (l, f) => { const o = new Map(); for (const y of l) { const k = f(y); if (!o.has(k)) o.set(k, []); o.get(k).push(y); } return o; }, nights = sort(r.nights, (y) => y.d + 1), log = sort(r.log, (y) => Math.floor(y.time / DAY)); let was = r.base;
      for (const p of r.days) {
        const k = Math.floor(p.time / DAY), d = Math.min(today, k), open = k > today /* its day candle has begun before midnight here: shown today, counted tomorrow */, l = nights.get(k) || [], rest = p.e - was - l.reduce((a, y) => a + was * y.r, 0);
        for (const y of l) add(d, 'plan', { name: y.name, side: 1, night: true, part: y.size, hit: y.hit, v: was * y.r, open, end: !y.open && !open, runs: y.open }); for (const y of log.get(k) || []) { const m = F.market(y.id); add(d, 'plan', { name: m ? m.name : y.id, side: y.to > y.from ? 1 : -1, step: true, part: Math.abs(y.to - y.from) / 3, why: y.why, open, end: y.to < y.from && !open }); }
        if (Math.abs(rest) >= 0.005) add(d, 'plan', { hold: true, v: rest, open }); was = p.e;
      }
    }
    S.ict = [...map.values()].some((o) => o.rows.some((y) => y.who === 'ict')); if (S.who === 'ict' && !S.ict) S.who = 'all'; S.map = map; S.today = today; S.base = base; S.from = Math.min(today, ...map.keys()); return map;
  }
  /* one day through the eyes of the chosen hand: result, finished trades, trades that only began, and if something was held */
  function sum(d, who = S.who) {
    const o = S.map.get(d), l = o ? o.rows.filter((x) => (who === 'all' ? !S.as || x.who !== 'plan' : x.who === who)) : [], hands = who === 'all' ? (S.as ? ['you', 'bot', 'ict'] : ['you', 'bot', 'ict', 'plan']) : [who]; return { v: o ? hands.reduce((a, k) => a + o.v[k], 0) : 0, n: o ? hands.reduce((a, k) => a + o.n[k], 0) : 0, open: l.filter((x) => (x.open && !x.hold && !x.step) || x.runs || x.went != null || (x.step && x.side > 0)).length, held: l.some((x) => x.hold), rows: l };
  }
  const known = () => [...((window.Aftermath && window.Aftermath.PAST) || []), ...N.events()], news = (d) => known().filter((e) => e.impact === 'HIGH' && (e.allDay ? E.ny(e.ts).day : dayNo(e.ts)) === d);
  let days = null, stamp = ''; function big() { const s = `${A.set.timezone}|${N.events().length}`; if (days && s === stamp) return days; stamp = s; days = new Set(known().filter((e) => e.impact === 'HIGH' && !e.allDay).map((e) => dayNo(e.ts))); return days; }
  const closed = (d) => { const e = N.events().find((x) => x.allDay && E.ny(x.ts).day === d); return e ? e.title : ''; };

  /* a day to come says which news it brings, in one word */
  const TAG = { NFP: 'Jobs', CPI: 'CPI', PPI: 'PPI', FOMC: 'Fed', PCE: 'PCE', RETAIL: 'Retail', ECB: 'ECB', BOE: 'BoE', UKCPI: 'UK CPI', UKJOBS: 'UK jobs', EUCPI: 'EU CPI', CONF: 'Mood', DGO: 'Orders', OWN: 'Yours' }, tagOf = (d) => { if (closed(d)) return 'Closed'; const l = [...new Set(news(d).map((e) => TAG[e.code] || 'News'))]; return l.length ? `${l[0]}${l.length > 1 ? ` +${l.length - 1}` : ''}` : ''; };

  /* ============================================================ the picture */
  const word = (x) => (x.n ? many(x.n, 'trade') : x.open ? `${x.open} opened` : x.held ? 'held' : '');
  function cellOf(d, top, low = '') {
    const x = sum(d), out = ym(d) !== S.k, has = x.n > 0 || Math.abs(x.v) >= 0.005, off = wd(d) > 4 || closed(d), a = has && Math.abs(x.v) >= 0.005 ? Math.min(1, Math.abs(x.v) / top) : 0, w = word(x), cls = ['db-d', has && a ? (x.v < 0 ? 'lost' : 'won') : '', out ? 'out' : '', off && !has && !x.open ? 'off' : '', d === S.today ? 'now' : '', d > S.today ? 'next' : ''].filter(Boolean).join(' '), ev = big().has(d) && !out, tag = !w && !has && !out && d >= S.today && (ev || closed(d)) ? tagOf(d) : '';
    return `<button type="button" class="${cls}${low}" data-day="${d}" style="--a:${Math.round(18 + a * 82)}%;--q:${a.toFixed(2)}" tabindex="${d === S.d ? 0 : -1}" aria-pressed="${d === S.d}" aria-label="${long(d)}${d === S.today ? ', today' : ''}: ${has ? `${x.v < 0 ? 'lost' : 'won'} ${A.usd(Math.abs(x.v))}, ` : ''}${w || (off ? 'markets closed' : d > S.today ? 'still to come' : 'no trade')}${ev ? ', big news' : ''}"><span class="db-n">${at(d).getUTCDate()}${ev ? '<i></i>' : ''}</span><span class="db-o" aria-hidden="true"></span>${has ? `<b>${both(x.v)}</b>` : ''}${w ? `<small${has ? '' : ' class="low"'}>${x.n ? `<u>${x.n}</u><s> trade${x.n === 1 ? '' : 's'}</s>` : x.open ? `<u>${x.open}</u><s> opened</s><em> new</em>` : w}</small>` : tag ? `<small><s>${esc(tag)}</s></small>` : ''}</button>`;
  }
  function full(a) { for (let d = a; d < a + 7; d++) { const x = sum(d); if (d === S.today || x.n || x.open || x.held || Math.abs(x.v) >= 0.005) return true; } return false; }
  function weeks() { const a = first(S.k) - wd(first(S.k)), e = first(S.k + 1) - 1, o = []; for (let d = a; d <= e; d += 7) o.push(d); return o; }
  function month(who = S.who, k = S.k) { const o = { v: 0, n: 0, won: 0, lost: 0, best: null, worst: null, seen: 0 }; for (let d = first(k); d < first(k + 1); d++) { const x = sum(d, who); o.n += x.n; o.v += x.v; if (x.n || x.open || x.held) o.seen++; if (Math.abs(x.v) < 0.005) continue; if (x.v > 0) o.won++; else o.lost++; if (x.v > 0 && (!o.best || x.v > o.best.v)) o.best = { d, v: x.v }; if (x.v < 0 && (!o.worst || x.v < o.worst.v)) o.worst = { d, v: x.v }; } return o; }
  /* the last month of the news list, or this month */
  const last = () => { const l = N.events(), e = l.length ? l[l.length - 1].ts : 0; return Math.max(ym(S.today), e ? ym(dayNo(e)) : 0); };

  const since = () => Math.min(ym(S.as && S.who !== 'plan' ? S.own : S.from), ym(S.today));
  function head() {
    const lo = since(); put(q('.db-nav'), `<button type="button" class="tool" data-db="-1" aria-label="Month before"${S.k <= lo ? ' disabled' : ''}>${A.ico('chev')}</button><h3 aria-live="polite">${monthName(S.k)}</h3><button type="button" class="tool" data-db="1" aria-label="Next month"${S.k >= last() ? ' disabled' : ''}>${A.ico('chev')}</button>${S.k !== ym(S.today) || S.d !== S.today ? '<button type="button" class="btn small line" data-db="0">Today</button>' : ''}`);
    const B = window.Playbook; q('.db-who').classList.toggle('five', S.ict); put(q('.db-who'), WHO.filter(([k]) => k !== 'ict' || S.ict).map(([k, n]) => { const m = month(k), as = k === 'plan' && S.as, off = k === 'plan' && B && !B.my.start && !as; return `<button type="button" data-who="${k}" aria-pressed="${k === S.who}"><span>${n}</span><b>${off ? '<em>Not started</em>' : m.seen || Math.abs(m.v) >= 0.005 ? tight(m.v) : '–'}${as ? '<i>as if followed</i>' : m.n && !off ? `<i>${many(m.n, 'trade')}</i>` : ''}</b></button>`; }).join(''));
  }
  function grid() {
    const w = weeks(); let top = S.base * 0.004; for (const a of w) for (let d = a; d < a + 7; d++) top = Math.max(top, Math.abs(sum(d).v));
    put(q('.db-g'), `${WD.map((x) => `<span class="db-h"><b>${x.slice(0, 1)}</b><i>${x.slice(1, 3)}</i></span>`).join('')}<span class="db-h db-w">Week</span>${w.map((a) => { let v = 0, n = 0, any = false; const low = full(a) ? '' : ' low', cells = Array.from({ length: 7 }, (_, i) => { const x = sum(a + i); v += x.v; n += x.n; any = any || x.n || x.held; return cellOf(a + i, top, low); }).join(''); return `${cells}<div class="db-w${any ? '' : ' none'}${low}"><span>Week</span><b class="${tone(v)}">${any ? tight(v) : '–'}</b><small>${n ? many(n, 'trade') : ''}</small></div>`; }).join('')}`);
    window.Pictures.month(q('.db-m'), w.map((a) => Array.from({ length: 7 }, (_, i) => { const x = sum(a + i); return { v: x.v, has: x.n > 0 || Math.abs(x.v) >= 0.005, past: a + i <= S.today, now: a + i === S.today }; })));
    const m = month(); put(q('.db-foot'), `<p class="db-key"><span><i class="key box won3"></i>Won</span><span><i class="key box lost3"></i>Lost</span><span><i class="db-dot"></i>Big news</span></p><p>${m.won || m.lost ? `<b>${m.won} of ${many(m.won + m.lost, 'day')} won.</b>${m.best ? ` Best ${glue(tight(m.best.v))} on ${glue(short(m.best.d))}.` : ''}${m.worst ? ` Worst ${glue(tight(m.worst.v))} on ${glue(short(m.worst.d))}.` : ''}` : S.k > ym(S.today) ? 'This month is still to come. The dots show its big news.' : 'No result in this month yet. A trade is counted on the day it ends.'}</p>${S.as && S.who === 'plan' ? `<p class="db-as">This is what the daily plan would have done with ${A.usd(S.as.base).replace(/\.00$/, '')} since ${short(S.as.from)}. Your own demo starts in the <a href="#playbook">Daily Playbook</a>.</p>` : ''}${window.MonthReview ? window.MonthReview.button(S.k) : ''}`);
  }

  /* the page of the chosen day: what ended, what runs, what the AI Pilot looked at, and which news came */
  const time = (t, d) => (dayNo(t) === d ? A.time(t) : `${short(dayNo(t))}, ${A.time(t)}`);
  function rowOf(x, d) {
    const who = S.who === 'all' ? `${NAME[x.who]}. ` : '', res = (v, run) => (v == null ? '' : `<strong class="${tone(v)}">${A.usd(v, true)}${run ? '<i>open</i>' : ''}</strong>`), line = (b, s, r, ref) => (ref ? `<li><button type="button" data-story="${esc(ref)}" title="Why this trade?"><b>${b}</b>${r}<small>${s}</small>${A.ico('chev')}</button></li>` : `<li><div><b>${b}</b>${r}<small>${s}</small></div></li>`);
    if (x.hold) return line('Day plan, what it holds', `${who}Its value moved with the prices of the day${x.open ? ' that has just begun' : ''}.`, res(x.v, x.open)); if (x.night) return line(`${esc(x.name)}, night trade`, `${who}${Math.round(x.part * 100)}% of the account${x.hit ? ', ended by the emergency stop' : ''}.`, res(x.v, x.runs || x.open)); if (x.step) return line(`${x.side > 0 ? 'Bought' : 'Sold'} ${esc(x.name)}`, `${who}Day plan, ${Math.round(x.part * 100)}% of the account. ${esc(x.why || '')}`, '');
    const b = `${esc(x.name)}, ${x.side > 0 ? 'buy' : 'sell'}`, rr = `${A.rText(x.r)}`;
    if (x.prac) return line(b, `${who}${esc(x.way)}, practice. ${x.open ? `Runs since ${short(d)}, ${rr} now.` : x.went != null ? `Opened, ended on ${short(x.went)}.` : `${x.from === d ? 'In and out on this day' : `Opened on ${short(x.from)}`}, ${rr}.`}`, x.went != null ? '' : res(x.v, x.open), x.ref);
    return line(b, `${who}${x.open ? `Opened at ${A.time(x.t0)}, ${rr} now.` : x.went != null ? `Opened at ${A.time(x.t0)}, ended on ${short(x.went)}.` : `${time(x.t0, d)} to ${A.time(x.t1)}, ${rr}.`}${x.lots ? ` ${x.lots.toFixed(2)} lots.` : ''}`, x.went != null ? '' : res(x.v, x.open), x.ref);
  }
  function said(d) {
    const o = S.map.get(d), s = o && o.saw, L = window.Pilot, out = []; if (['you', 'plan', 'ict'].includes(S.who)) return out;
    if (s) { const t = (s.took || []).map(([id]) => L.nameOf(id)); out.push(['pilot', `The AI Pilot read ${many(s.k, 'market')} and found ${s.i ? many(s.i, 'idea') : 'no idea'}. ${t.length ? `It took ${esc(names([...new Set(t)]))}.` : !s.i ? 'So it waited.' : !s.no ? 'It took none.' : L.wanted(s.no.map((x) => ({ no: x[2] }))) || (s.no.some((x) => x[2] === 'watch') ? 'It only watched, so it took none.' : 'None was good enough, so it waited.')}`]); }
    else if (d === S.today && L && !L.busy && P5(d)) out.push(['pilot', 'The AI Pilot has not studied this day yet. It reads the markets once a day, after the daily close.']); return out;
  }
  const P5 = (d) => wd(d) < 5 && !closed(d);
  /* east of New York the week ends on Saturday morning */
  const late = (d) => { const t0 = d * DAY - window.Clock.offset(d * DAY, A.set.timezone); let t = t0; while (t < t0 + DAY && E.marketOpen(t, 'fx')) t += 15 * 6e4; return t > t0 ? `Saturday. The markets close at ${A.time(t)}, after that only the coins trade.` : 'Saturday. Only the coins trade.'; };
  function side() {
    const d = S.d, x = sum(d), rank = (y) => (y.end && !y.step ? 0 : y.open || y.runs ? 1 : y.step ? 2 : y.hold ? 3 : 4), rows = x.rows.slice().sort((a, b) => rank(a) - rank(b) || (b.t1 || b.t0 || 0) - (a.t1 || a.t0 || 0)), has = x.n > 0 || Math.abs(x.v) >= 0.005, live = x.rows.filter((y) => (y.open && !y.hold && !y.step) || y.runs).length, shut = closed(d), ev = news(d).filter((e) => !e.allDay), notes = said(d);
    if (shut) notes.unshift(['calendar', `${esc(shut)}. The US markets are closed.`]); else if (wd(d) > 4) notes.unshift(['calendar', wd(d) === 5 ? late(d) : 'Sunday. The markets open again in the evening, New York time.']);
    const B = window.Playbook, r0 = B && B.my.start ? dayNo(B.my.start) : Infinity; if ((S.who === 'plan' || S.who === 'all') && d <= S.today && P5(d) && !x.rows.some((y) => y.who === 'plan')) { if (d >= r0) { if (d < S.today) notes.push(['playbook', 'The daily plan waited in cash.']); } else if (S.who === 'plan' && !S.as) notes.push(['playbook', r0 === Infinity ? 'The demo of the daily plan has not started. You start it in the <a href="#playbook">Daily Playbook</a>.' : 'The demo of the daily plan began later.']); }
    put(q('.db-day'), `<p class="db-date">${long(d)}${d === S.today ? '<i>Today</i>' : ''}</p><p class="db-sum ${has ? tone(x.v) : 'none'}">${has ? A.usd(x.v, true) : d > S.today ? 'To come' : live ? 'Open' : 'No trade'}</p><p class="dim">${d > S.today ? (ev.length ? 'Know the big news before it comes.' : shut || wd(d) > 4 ? 'A day of rest.' : 'No big news on this day.') : [x.n ? `${many(x.n, 'trade')} ended` : '', live ? `${live} still open` : '', x.rows.filter((y) => y.went != null).length ? `${x.rows.filter((y) => y.went != null).length} opened for later` : ''].filter(Boolean).join(', ') || (d === S.today ? 'Nothing has ended yet.' : 'Nothing ended on this day.')}</p>${rows.length ? `<ul class="db-list num">${rows.slice(0, 40).map((y) => rowOf(y, d)).join('')}</ul>${rows.length > 40 ? `<p class="dim">And ${rows.length - 40} more. The Trade Ledger lists every trade.</p>` : ''}` : ''}${notes.length || ev.length ? `<ul class="db-note">${notes.map(([i, s]) => `<li>${A.ico(i)}<span>${s}</span></li>`).join('')}${ev.map((e) => { const s = `<b>${A.time(e.ts)}</b> ${esc(e.title)}`, did = window.Aftermath && window.Aftermath.has(e.ts); return `<li class="ev">${A.ico('wire')}${did ? `<button type="button" data-news="${e.ts}" title="What it did">${s}</button>` : `<span>${s}</span>`}</li>`; }).join('')}</ul>` : ''}`);
  }
  function paint() { if (!host) return; const was = S.today; collect(); if (!S.chose) S.who = S.as && ![...S.map.values()].some((o) => o.n.you || o.n.bot || o.n.ict) ? 'plan' : 'all'; if (S.k == null || (S.d === was && S.today !== was)) { S.d = S.today; S.k = ym(S.today); } head(); grid(); side(); put(q('#ldDn'), `days in ${{ 'America/New_York': 'New York', 'Asia/Dhaka': 'Dhaka', 'Europe/London': 'London', 'America/Chicago': 'Chicago', 'Asia/Dubai': 'Dubai', 'Asia/Tokyo': 'Tokyo', UTC: 'UTC', local: 'your own' }[A.set.timezone] || 'New York'} time`); }
  /* go to a day, and to its month when it lies in another one. Only days inside the calendar */
  function go(d, focus) { const lo = first(since()), hi = first(last() + 1) - 1; S.d = A.clamp(d, lo, hi); S.k = ym(S.d); head(); grid(); side(); if (focus) { const b = q(`[data-day="${S.d}"]:not(.out)`); if (b) b.focus({ preventScroll: false }); } }
  /* another month opens on its last day with a trade, this month on today */
  function turn(k) { const lo = since(); k = A.clamp(k, lo, last()); if (k === ym(S.today)) return go(S.today); let d = first(k); if (k < ym(S.today)) for (let e = first(k + 1) - 1; e >= first(k); e--) { const x = sum(e); if (x.n || x.held || x.open) { d = e; break; } } go(d); }

  function tip(b, e) {
    const d = +b.dataset.day, l = HANDS.filter(([k]) => k !== 'plan' || !S.as || S.who === 'plan').map(([k, n]) => [n, sum(d, k)]).filter(([, x]) => x.n || x.held || x.open || Math.abs(x.v) >= 0.005), ev = news(d).filter((y) => !y.allDay); if (!l.length && !ev.length) return C.hideTip();
    C.showTip(`<b>${long(d)}</b>${l.map(([n, x]) => `<div><i class="key box ${x.v < -0.005 ? 'lost3' : x.v > 0.005 ? 'won3' : 'even3'}"></i><span>${n}${word(x) ? `, ${word(x)}` : ''}</span><strong>${Math.abs(x.v) < 0.005 && !x.n ? '' : A.usd(x.v, true)}</strong></div>`).join('')}${ev.slice(0, 3).map((y) => `<div><span>${A.time(y.ts)} ${esc(y.title)}</span></div>`).join('')}`, e.clientX, e.clientY);
  }
  function mount(h) {
    host = h; h.innerHTML = `<div class="with-btn"><h2 id="ld-d">Day by day <small id="ldDn"></small></h2><div class="db-nav"></div></div><div class="db-who" role="group" aria-label="Whose trades"></div><div class="db"><div class="db-m"><div class="db-g" role="group" aria-label="Days of the month. Use the arrow keys to walk through them"></div><div class="db-foot"></div></div><div class="db-day paper" aria-live="polite"></div></div>`;
    h.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const x = b.dataset; if (x.day) go(+x.day, true); else if (x.who) { S.who = x.who; S.chose = true; go(S.d); } else if (x.db) { if (x.db === '0') go(S.today); else turn(S.k + +x.db); } });
    const g = q('.db-g'); g.addEventListener('keydown', (e) => { const b = e.target.closest('[data-day]'); if (!b) return; const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 7, ArrowUp: -7 }[e.key]; if (d) go(+b.dataset.day + d, true); else if (e.key === 'PageDown' || e.key === 'PageUp') { turn(S.k + (e.key === 'PageDown' ? 1 : -1)); const n = q(`[data-day="${S.d}"]:not(.out)`); if (n) n.focus(); } else if (e.key === 'Home') go(S.today, true); else return; C.hideTip(); e.preventDefault(); });
    if (matchMedia('(hover: hover)').matches) { g.addEventListener('pointermove', (e) => { const b = e.target.closest('[data-day]'); if (b && e.pointerType === 'mouse') tip(b, e); else C.hideTip(); }); g.addEventListener('pointerleave', () => C.hideTip()); }
    paint();
  }
  for (const ev of ['mind', 'plan', 'nights', 'settings', 'news-list', 'minute']) A.on(ev, (w) => { if (host && host.isConnected && host.offsetParent && w !== 'busy' && w !== 'price') { days = null; paint(); } });
  /* the day candles of the daily plan arrive a little later than the page */
  let plan = '', soon = 0; A.on('quote', (id) => { const B = window.Playbook; if (soon || !host || !host.offsetParent || !B || !B.PLAN.some((p) => p[0] === id) || B.stamp() === plan) return; soon = setTimeout(() => { soon = 0; plan = B.stamp(); if (host.offsetParent) paint(); }, 300); });
  return { mount, paint, go, turn, sum, month, collect, get S() { return S; } };
})();
