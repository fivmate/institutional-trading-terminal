/**
 * Institutional Trading Terminal // Trading Floor
 * The first page: the hour in New York, the open market and what to do right now, then the plan, the setup check, the week, the clock and
 * what really happened today. The big picture behind it is made by scene.js.
 */
window.Floor = (function () {
  'use strict';
  const A = window.App, E = window.ICTEngine, F = window.Feeds, N = window.NewsRadar, C = window.Charts, { $, $$, esc, live } = A, MIN = 6e4, DAY = 864e5;
  const put = A.swap, say = (el, t) => { if (el && el.textContent !== t) el.textContent = t; };

  /* the rules are checked when a candle closes. Was there a pause at that moment, and is it over now? */
  const over = (v, t = F.now()) => !!(v.tc && v.tc.block && v.ev.why === v.tc.block.text && !A.context(t).block), AGAIN = 'The pause is over. The rules are checked again when this candle closes.';
  /* a reason of the clock belongs to the last closed candle. When the clock says something else by now, that stands there */
  const byNow = (v, text, t) => { const was = v.tc && v.tc.block && v.tc.block.text, b = was && text === was ? A.context(t).block : null; return b ? b.text : text; };
  /* the row about the time. On the 1h and 4h charts the last close can be hours ago, so it says what was then and what is now */
  const timeRow = (v, text, t) => { const was = v.tc && v.tc.block, b = A.context(t).block, at = `Last candle closed ${t - v.closed > 72e6 ? `on ${A.full(v.closed)}` : `at ${A.time(v.closed)}`}`, long = t - v.closed > 12e5 ? `${at}. ` : ''; if (live.state === 'still') return came(t) || at; if (was) return b ? long + A.inNY(b.text) : `${at}, inside a pause that is over now`; return b ? `${at}. ${text} at that time. Now: ${A.inNY(b.text.replace(': ', ', '))}` : long + A.inNY(text); };

  /* the clock says open and no price comes. Why, and since when */
  const early = (tc) => !!(tc.news && tc.news.id === 'early');
  const came = (t) => { const z = live.bars[live.bars.length - 1], at = live.at > 1 ? live.at : z ? F.endOf(z.time, live.ms) : 0; return at ? `The last price came ${A.date(at) === A.date(t) ? `at ${A.time(at)}` : `on ${A.full(at)}`}` : ''; };
  function halted(t, tc) { const p = came(t); return `${tc.news && tc.news.id === 'holiday' ? `${tc.news.event.title}. ` : early(tc) ? 'US markets closed early today. ' : ''}${p ? `${p}. ` : ''}Good time to study.`; }

  /* ============================================================ what to do now, in two or three words */
  function verdict(t = F.now()) {
    const v = live.view, m = live.m; if (live.state === 'down') return { word: 'No live price.', why: 'The price feed is not answering. Nothing here is fresh, so do not trade from it.', tone: 'off' };
    if (!v) return { word: 'One moment.', why: `Loading ${m.name} candles.`, tone: 'off' };
    const tc = A.context(t), g = v.signal; if (!tc.open) return { word: 'Closed.', why: `${tc.block ? A.inNY(tc.block.text) : 'Market closed'}. Good time to study.`, tone: 'off', tc };
    if (live.state === 'still') return { word: 'No trading now.', why: halted(t, tc), tone: 'off', tc };
    if (g) { const buy = g.side === 'BULL', p = A.price(g.entry); return { word: g.st === 'FILLED' ? (buy ? 'Buy is running.' : 'Sell is running.') : buy ? 'Buy setup.' : 'Sell setup.', why: g.st === 'FILLED' ? `Study signal, filled at ${p}. Stop ${A.price((g.trade && g.trade.sl) || g.sl)}, target ${A.price(g.tp1)}.` : `Study signal, ${g.score} of 100. It waits for ${p}.`, tone: buy ? 'up' : 'down', tc, g }; }
    if (tc.block) { const I = window.ICTPlan, own = I && I.on && I.ready && m.id === I.ID && I.state(t).list.some((x) => x.st !== 'DONE'); return { word: 'Stand aside.', why: `${A.inNY(tc.block.text)}.${own ? ' Only the ICT plan does not wait for it.' : ''}`, tone: 'off', tc }; }
    return { word: 'Wait.', why: over(v) ? AGAIN : `${A.inNY(v.ev.why || 'Conditions are building')}.`, tone: 'mid', tc };
  }

  /* the hour in New York as a headline */
  const HEAD = { overnight: 'The night is quiet.', london: 'London is open.', ldnlunch: 'London lunch.', nyam: 'New York morning.', lunch: 'New York lunch.', nypm: 'New York afternoon.', after: 'The day is done.', asia: 'Asia sets the range.' };
  const nyDate = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'long', day: 'numeric', month: 'long' }), nyTime = (t) => window.Clock.time(t, { ...A.set, timezone: 'America/New_York' });
  const dated = (t) => { const p = {}; for (const x of nyDate.formatToParts(t)) p[x.type] = x.value; return `${p.weekday}, ${p.day} ${p.month}, ${nyTime(t)} in New York`; };
  const tie = (s) => s.replace(/\d+ (?:h|min)\b(?: \d+ min\b)?/g, (x) => x.replace(/ /g, '\u00a0'));
  function hour(t = F.now()) {
    const tc = A.context(t), next = soonest(E.SESSIONS.filter((x) => x.kind === 'prime'), t), wait = next ? `${next.q.id === 'london' ? 'The London killzone' : next.q.name} starts in ${A.span(next.at - t)}.` : '';
    if (tc.weekend) return { head: live.m.kind === 'crypto' ? 'It is the weekend.' : 'The markets are closed.', left: live.m.kind === 'crypto' ? 'Crypto trades on, the lessons rest. Good time to study.' : 'Good time to study. They open on Sunday evening, New York time.', tc };
    if (tc.news && tc.news.id === 'holiday') return { head: 'A market holiday.', left: `${tc.news.event.title}. ${live.m.kind === 'crypto' ? 'Crypto trades on, the lessons rest.' : 'Good time to study.'}`, tc };
    if (early(tc)) return { head: 'An early close.', left: `US markets closed early today. ${live.m.kind === 'crypto' ? 'Crypto trades on, the lessons rest.' : 'Good time to study.'}`, tc };
    if (live.state === 'still' && live.m.kind !== 'crypto') return { head: 'The market rests.', left: 'No new prices at this hour. Good time to study.', tc };
    if (tc.prime) return { head: HEAD[tc.session.id], left: `${A.span((endOf(tc) - tc.ny.mins) * MIN)} left in this killzone.`, tc }; return { head: HEAD[tc.session.id], left: wait, tc };
  }

  /* ============================================================ the setup check: seven rules, a thin ring for each. A small check closes it when the rule is met */
  const WORDS = { bias: ['Agrees', 'Against', 'Unclear'], raid: ['Swept', 'Not yet', 'Not yet'], shift: ['Shifted', 'Not yet', 'Not yet'], zone: ['Open', 'Not yet', 'Not yet'], price: ['Good', 'Wrong side', 'Unknown'], time: ['Yes', 'No', 'Quiet'], path: ['Clear', 'None', 'Not yet'], extra: ['Bonus', '–', 'None'] };
  const SOFT = new Set(['raid', 'shift', 'zone']);
  /* a signal needs six rules. The seventh, a cheap or expensive price, only gives points, so say it when it was missing */
  const rulesOf = (g, at) => (!g.miss ? 'All needed rules met.' : !g.miss.length ? `All seven rules met${at}.` : `${7 - g.miss.length} of 7 rules met${at}${g.miss.includes('price') ? `: the price was in the ${g.side === 'BULL' ? 'expensive' : 'cheap'} half of the move` : ''}.`);
  /* the points a rule brought. Signals from before this was built have none */
  const points = (x) => (x.pts ? `${x.pts > 0 ? '+' : '−'}${Math.abs(x.pts)}` : '');
  /* the model has a name once the sweep and the entry gap are there. The plain one also needs its shift */
  const modelOf = (g, ev) => (g ? g.model : ev.zone && (ev.model !== 'Sweep + shift' || ev.parts.some((x) => x.id === 'shift' && x.ok)) ? ev.model : '') || '';
  /* the score on its wire. It is lit up to the score, every rule that fits is one piece of it, and a notch stands where a signal begins. What a rule against it took away stays dark behind the end */
  const HELD = { bias: 'held at 55 while the bigger picture is unclear', against: 'held at 55 against the bigger picture', time: 'held at 60 at this time of day', top: '98 is the most a setup can get' }; let pinned = false;
  const scoreLine = (n, need, held, set, model) => {
    if (n == null) return ''; const all = set.some((x) => x.pts) ? set.map((x, i) => (x.pts > 0 ? `<s class="k${i}" style="width:${x.pts}%"></s>` : '')).join('') : `<s style="width:${n}%"></s>`, say = [model && `<b>${esc(model)}</b> model`, held && HELD[held === 'bias' && set.some((x) => x.id === 'bias' && x.ok === false) ? 'against' : held]].filter(Boolean).join(', ');
    return `<button type="button" class="fit${n >= need ? ' ok' : ''}" aria-pressed="${pinned}" aria-label="Score ${n} of 100. A signal needs ${need}. Show the points of every rule" style="--v:${n / 100};--m:${need / 100}"><span>Score</span><b class="num">${n}</b>${Math.abs(n - need) > 10 && need < 96 ? `<small class="num">${need}</small>` : ''}<i class="meter"><span class="gone">${all}</span><span class="lit">${all}</span><u></u></i></button>${say ? `<p class="fit-say">${say[0].toUpperCase() + say.slice(1)}</p>` : ''}`;
  };
  document.addEventListener('click', (e) => { if (!e.target.closest || !e.target.closest('.fit')) return; pinned = !pinned; $$('.chk').forEach((c) => { c.classList.toggle('pts', pinned); const f = $('.fit', c); if (f) f.setAttribute('aria-pressed', pinned); }); });
  function check(v, { plan = true, record = true, now = F.now(), act = '' } = {}) {
    const g = v.signal, own = g && g.rules, ev = v.ev, set = own ? own.parts : record && live.state === 'still' ? ev.parts.map((x) => (x.id === 'time' ? { ...x, ok: false } : x)) : ev.parts, /* without new prices it is never the right time */ buy = g ? g.side === 'BULL' : ev.s > 0, done = A.met({ parts: set }), next = own ? null : set.find((x) => x.id !== 'extra' && x.ok !== true);
    /* while a signal lives the list shows its own rules, as they stood when it came. Without a date in the Simulator: the day is a secret there */
    const came = !own ? '' : !record || A.date(g.time) === A.date(now) ? ` at ${A.time(g.time)}` : ` on ${A.full(g.time)}`;
    /* the rules are checked when a candle closes. On the 1h and 4h charts that can be hours ago, so the row about the time says so */
    const old = !own && now - v.closed > 12e5 ? `Last candle closed at ${A.time(v.closed)}. ` : '';
    const rows = set.filter((x) => x.id !== 'extra').map((x, i) => {
      const cls = x.ok === true ? 'on' : x.ok === false && !SOFT.has(x.id) ? 'no' : '', w = WORDS[x.id][x.ok === true ? 0 : x.ok === false ? 1 : 2];
      const say = x === next && cls !== 'no' ? 'Next' : '', pt = points(x), d = x.detail === '–' || !x.detail ? '' : x.id === 'time' ? (record && !own ? timeRow(v, x.detail, now) : old + A.inNY(x.detail)) : x.detail;
      return `<li class="${cls}${x === next ? ' next' : ''}" style="--i:${i}">${A.ring(cls)}<b>${esc(x.name)}</b>${cls === 'no' ? '' : `<em${say ? '' : ' class="sr"'}>${esc(say || w)}${say && pt ? `<i class="pt num">, ${pt}</i>` : ''}</em>`}${pt && !say ? `<em class="pt num${x.pts < 0 ? ' less' : ''}">${pt}</em>` : ''}${d || cls === 'no' ? `<span>${cls === 'no' ? `<i>${esc(w)}${d ? '.' : ''}</i> ` : ''}${esc(d && d[0].toUpperCase() + d.slice(1))}</span>` : ''}</li>`;
    }).join('');
    const extra = set.find((x) => x.id === 'extra' && x.ok === true), more = (extra ? `<li class="plus">${A.ring('plus')}<b>${esc(extra.name)}</b><em${points(extra) ? ' class="pt num"' : ''}>${points(extra) || 'Bonus'}</em><span>${esc(extra.detail[0].toUpperCase() + extra.detail.slice(1))}</span></li>` : '') + (!own && (ev.chop || ev.both) ? `<li class="no">${A.ring('no')}<b>${ev.chop ? 'Both sides are raided' : 'Both sides can be argued'}</b><em class="pt num less">−36</em></li>` : '');
    const p = (q) => A.price(ev.s * q), cell = (name, val, cls = '') => `<div class="${cls}"><span>${name}</span><b>${val}</b></div>`, n = g && g.miss ? 7 - g.miss.length : g ? 7 : done;
    const show = g ? [g.entry, g.sl, g.tp1, g.tp2].map((q) => A.price(q)) : ev.entry != null ? [p(ev.entry), p(ev.stop), p(ev.tp1), p(ev.tp2)] : null;
    return `<div class="chk${ev.ready || g ? ' ready' : ''}${pinned ? ' pts' : ''}"><div class="chk-top"><div><b>${g ? (g.st === 'FILLED' ? `${buy ? 'Buy' : 'Sell'} signal is running` : `${buy ? 'Buy' : 'Sell'} signal`) : v.bias && !v.bias.dir && v.bias.htf.ready && v.bias.daily.ready ? 'No clear side' : `Watching the ${buy ? 'buy' : 'sell'} side`}</b><span>${g ? `${rulesOf(g, came)}` : record && live.state === 'still' ? 'No new prices right now. The rules go on with the next candle.' : record && live.second ? 'The main price source is slow. Wait for its candles.' : record && over(v, now) ? AGAIN : ev.why ? `${esc(A.inNY(record ? byNow(v, ev.why, now) : ev.why))}.` : 'The rules are checked at every closed candle.'}</span></div><b class="chk-n num">${n}<small> of 7</small></b></div>${scoreLine(g ? g.score : ev.score, g ? (own && own.need) || A.rules.minScore : ev.need, g ? own && own.held : ev.held, set, modelOf(g, ev))}
      <ol class="rings seven${done === 7 ? ' all' : ''}">${rows}${more}</ol>
      ${plan && show ? `<div class="chk-plan num">${cell(g ? 'Entry' : 'Entry if it completes', show[0])}${cell('Stop', show[1], 's')}${cell('Target 1', show[2], 't')}${cell('Target 2', show[3], 't')}</div>` : ''}
      ${act}${record ? `<p class="honest">${past()}</p>` : ''}</div>`;
  }
  /* puts a new list in place. The ring of a rule that has just become true closes and gets its check, a new list is drawn from top to bottom */
  function swap(el, html) {
    const was = [...el.querySelectorAll('.rings > li')].map((x) => x.classList.contains('on')), a = document.activeElement, key = a && a !== el && el.contains(a) ? (a.matches('.fit') ? '.fit' : a.matches('[data-plan]') ? '[data-plan]' : a.matches('[data-tf]') ? `[data-tf="${a.dataset.tf}"]` : a.matches('a') ? 'a' : '') : ''; el.innerHTML = html; if (key) { const b = el.querySelector(key); if (b) b.focus({ preventScroll: true }); } const now = el.querySelectorAll('.rings > li'); if (!now.length) return;
    if (!was.length) el.querySelector('.rings').classList.add('draw'); else now.forEach((x, i) => { if (x.classList.contains('on') && was[i] === false) x.classList.add('new'); });
  }
  /* ICT leaves crypto out of the lessons, so every place that shows these rules on a crypto market says it */
  const heed = (m, tf) => {
    const own = m.id === 'XAU/USD' ? ['Gold is mostly left alone in the lessons.', 'News drives it, and no complete ICT trade on gold passed our test with 17 years of prices.'] : m.id === 'PAXGUSDT' ? ['This is a gold token.', 'It follows gold, but it trades day and night on a crypto exchange. ICT’s hours were made for futures.'] : m.kind === 'crypto' && m.group === 'share' ? ['This is a token, not the share.', 'It trades day and night on a crypto exchange and can drift away from the real price.'] : m.kind === 'crypto' ? ['Crypto is outside the lessons.', 'ICT does not trade it. A try on paper in 2020 went badly.'] : m.kind === 'stock' ? ['A single share is outside the lessons.', 'ICT made these ideas for index futures and currencies.'] : null;
    const did = ((window.PROOF_DATA && window.PROOF_DATA.signals) || []).filter((x) => x.id === m.id).map((x) => x.tf), ours = !did.length ? 'We did not test the setups on this market either.' : tf && !did.includes(tf) ? `We did not test the ${A.tfName(tf)} chart.` : ''; return own ? [own[0], `${own[1]}${ours ? ` ${ours}` : ''}`] : ours ? ['Practice only.', !did.length ? 'The rules are the same, but we never tested them on this market.' : ours] : null;
  };

  /* the weeks the lessons stay away from. How much less a day moved in Christmas week, middle value of the days since that year */
  const QUIET = { QQQ: [28, 2000], SPY: [33, 2000], 'XAU/USD': [14, 2000], PAXGUSDT: [14, 2000], 'EUR/USD': [20, 2004], 'GBP/USD': [11, 2004], BTCUSDT: [15, 2014], ETHUSDT: [22, 2018] };
  function season(t, m) {
    const x = E.season(t); if (!x) return null; const q = QUIET[m.id], until = A.date(E.nyAt(x.until, 720));
    return x.id === 'xmas' ? { ...x, brief: 'Christmas week: the lessons do not trade now', text: `until ${until}. The lessons do not trade now${q ? `, and since ${q[1]} a day of this week moved ${q[0]}% less than normal` : ''}${window.ICTPlan && window.ICTPlan.on ? '. The ICT plan rests as well' : ''}`, end: until }
      : x.id === 'january' ? { ...x, brief: 'January: the lessons take no real trade', text: `until ${until}. The lessons take no real trade now. In our test setups lost twice as much in January as in the other months${window.ICTPlan && window.ICTPlan.on ? `. The ICT plan goes on, its ${window.ICTPlan.EXAM.january.n} trades in this month were no worse` : ''}`, end: until }
      : { ...x, brief: 'The lessons start small, until the middle of February', text: `until ${until}. The lessons start small now, but in our numbers prices moved as always`, end: until };
  }

  /* ============================================================ the week: a pane for every day from its low to its high, inside it where price was in every two hours */
  const WD = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const WEEK = {
    tueLow: ['Tuesday low of the week', 'On Tuesday price ran under the low of Monday and came back.'], tueHigh: ['Tuesday high of the week', 'On Tuesday price ran over the high of Monday and came back.'],
    wedLow: ['Wednesday low of the week', 'On Wednesday price ran under the low of the week and came back.'], wedHigh: ['Wednesday high of the week', 'On Wednesday price ran over the high of the week and came back.'],
    wedUp: ['Wednesday reversal, up', 'Monday and Tuesday were quiet. Wednesday took the stops below them and turned.'], wedDown: ['Wednesday reversal, down', 'Monday and Tuesday were quiet. Wednesday took the stops above them and turned.'],
    thuLow: ['Thursday reversal, up', 'After three quiet days Thursday took the stops below them and turned.'], thuHigh: ['Thursday reversal, down', 'After three quiet days Thursday took the stops above them and turned.'],
    rally: ['Midweek rally', 'After three quiet days price left them upward.'], decline: ['Midweek decline', 'After three quiet days price left them downward.'],
    seek: ['Seek and destroy', 'Both sides of the week were raided before Friday. ICT calls such a week low probability and stays away.']
  };
  function weekWords(w) {
    const [name, what] = w.id !== 'none' ? WEEK[w.id] : !w.today && !w.over ? ['Monday sets the range', 'One day has no shape yet. ICT waits for Tuesday or Wednesday to make the high or the low.'] : [w.over ? 'A week without a name' : 'No shape yet', `${w.over ? 'No' : 'So far no'} side of the week was raided and given back.`];
    return [name, `${what}${w.over ? ` The week ended ${w.px >= w.open ? 'higher' : 'lower'} than it opened.` : w.side ? ` ICT then looks for ${w.side > 0 ? 'higher' : 'lower'} prices until Thursday, and for a small way back after that.` : ''}`];
  }
  /* how often a high or low made on this day was still there when the week ended. [weeks, percent, percent with the same days in a random order] */
  function weekOdds(w, id, side) {
    const T = ((window.PROOF_DATA && window.PROOF_DATA.weeks) || {})[id]; if (!T || w.over) return null; let k = -1; w.days.forEach((d, i) => { if (d && d.done) k = i; });
    const at = side === 'hi' ? w.hiDay : w.loDay, today = at > k, x = T[side][`${today ? w.today : k}${at}`]; return x ? { today, p: x[1], luck: x[2] } : null;
  }
  function weekDraw(w, W, big, p) {
    const n = w.len, gap = big ? Math.round(W * 0.03) : 8, tw = (W - gap * (n - 1)) / n, top = 30, base = big ? 430 : 190, cw = C.px((tw - Math.min(10, tw * 0.1) * 2) / 12), bit = Math.max(C.hair(), C.px(cw * 0.66)), pad = (tw - cw * 11 - bit) / 2, span = w.hi - w.lo || 1, F1 = (v) => v.toFixed(1), y = (q) => base - 26 - ((q - w.lo) / span) * (base - 26 - top); let g = '', words = '', hits = '', tags = '';
    for (let i = 0; i < n; i++) {
      const d = w.days[i], x = i * (tw + gap), mid = x + tw / 2, now = i === w.today && !w.over; words += `<text x="${F1(mid)}" y="${base + 18}" text-anchor="middle"${now ? ' class="now"' : ''}>${WD[i].slice(0, tw > 84 ? 9 : 3)}</text>`; if (!d) { g += `<rect class="pane none" x="${C.px(x)}" y="${C.px(y(w.open) - 1)}" width="${C.px(tw)}" height="${C.px(2)}"/>`; continue; }
      const cls = d.c >= d.o ? 'up' : 'down', a = y(d.h), b = y(d.l), left = C.px(x + pad); g += `<g class="wday ${cls}${now ? ' now' : ''}"><rect class="pane" x="${C.mid(x)}" y="${C.mid(a - 5)}" width="${C.px(tw)}" height="${C.px(b - a + 10)}" rx="${big ? 12 : 7}"/>`;
      for (let c = 0; c < 12; c++) { const q = d.q[c]; if (!q) continue; const u = C.px(y(q.h)), v = C.px(y(q.l)); g += `<rect class="bit" x="${+(left + c * cw).toFixed(3)}" y="${u}" width="${bit}" height="${+Math.max(C.px(2), v - u).toFixed(3)}"/>`; } g += '</g>';
      const tag = (t, yy) => { const wide = t.length * 7.4; tags += `<text class="tag" x="${F1(Math.max(wide / 2, Math.min(W - wide / 2, mid)))}" y="${F1(yy)}" text-anchor="middle">${t}</text>`; }; if (i === w.hiDay) tag(tw > 74 ? `High ${p(w.hi)}` : 'High', a - 12); if (i === w.loDay) tag(tw > 74 ? `Low ${p(w.lo)}` : 'Low', b + 20);
      hits += `<rect class="hit" data-i="${i}" x="${F1(x - gap / 2)}" y="0" width="${F1(tw + gap)}" height="${base}"/>`;
    }
    const o = y(w.open); return `<svg class="wkpic" width="${W}" height="${base + 26}" viewBox="0 0 ${W} ${base + 26}" role="img" aria-label="This week, day by day. High ${esc(p(w.hi))} on ${WD[w.hiDay]}, low ${esc(p(w.lo))} on ${WD[w.loDay]}, week open ${esc(p(w.open))}."><path class="open" d="M0 ${C.mid(o)}h${W}"/>${g}${tags}${words}${hits}</svg>`;
  }
  function week(v, m, W, big, brief) {
    const w = v && v.week; if (!w) return ''; const p = (q) => A.price(q, m), [name, text] = weekWords(w), T = ((window.PROOF_DATA && window.PROOF_DATA.weeks) || {})[m.id], end = WD[w.len - 1];
    const line = (side, word) => { const o = weekOdds(w, m.id, side); return `<div class="wk-l"><p><b>${word} on ${WD[side === 'hi' ? w.hiDay : w.loDay]}</b><strong class="num">${p(w[side])}</strong></p>${o ? `<i class="meter" aria-hidden="true"><i style="width:${o.p}%"></i><u style="left:${o.luck}%"></u></i><small>${o.today ? 'Made today. If it stands tonight, it' : 'It'} stays until ${end} in ${o.p} of 100 weeks. With the days shuffled: ${o.luck}.</small>` : ''}</div>`; };
    if (brief) return `<div class="wk">${weekDraw(w, W, false, p)}</div><p class="dim gap-t"><b>${name}.</b> ${text}</p>`;
    return `<div class="wk${big ? ' big' : ''}">${weekDraw(w, W, big, p)}<div class="wk-odds">${line('hi', 'High')}${line('lo', 'Low')}</div>${T ? `<p class="honest">Counted on ${T.n.toLocaleString('en-US')} weeks since ${T.from}. Weeks with a name went on in that direction 47 times in 100, a coin does 50. So this is a map, not a signal.</p>` : ''}</div>`;
  }
  /* the four prices of a day under the pointer */
  function weekTips(host, get) {
    const on = (e) => { const h = e.target.closest('.wk .hit'); if (!h) return C.hideTip(); const c = get(), w = c.view && c.view.week, i = +h.dataset.i, d = w && w.days[i]; if (!d) return C.hideTip(); const x = (k, q) => `<div><span>${k}</span><strong>${A.price(q, c.m)}</strong></div>`; C.showTip(`<b>${WD[i]}${d.done ? '' : ', so far'}</b>${x('Open', d.o)}${x('High', d.h)}${x('Low', d.l)}${x(d.done ? 'Close' : 'Now', d.c)}`, e.clientX, e.clientY - 60); };
    host.addEventListener('pointermove', on); host.addEventListener('pointerdown', on); host.addEventListener('pointerleave', () => C.hideTip());
  }

  /* the honest record of these signals, for this market when there is enough of it */
  const tested = () => { const S = (window.PROOF_DATA && window.PROOF_DATA.signals) || [], n = S.reduce((a, x) => a + x.n, 0); return { S, n, avg: S.reduce((a, x) => a + x.n * x.avg, 0) / (n || 1) }; };
  function past() {
    const { S, n, avg } = tested(), here = S.filter((x) => x.id === live.id && x.tf === live.tf && x.n >= 30)[0], r = (x) => `${x < 0 ? 'lost' : 'made'} ${Math.abs(x).toFixed(2)}R a trade`;
    return `<b>Study signal.</b> The score shows how well the rules fit, not the chance to win: in 2,924 past setups, high scores won no more often than low ones. After fees our ${n.toLocaleString('en-US')} test signals ${r(avg)}${here ? `; ${esc(here.name)} ${here.tf} ${r(here.avg)} over ${here.n} trades` : ''}. The <a href="#playbook">Daily Playbook</a> is the main guide.`;
  }

  /* ============================================================ on the clock */
  const ends = (l) => new Map(l.filter((e) => e.code === 'EARLY').map((e) => { const p = E.ny(e.ts); return [p.day, p.mins]; })); /* day: minute of its early close */
  const onDay = (d, f) => N.forMarket(live.id).some((e) => E.ny(e.ts).day === d && f(e)), fxHours = () => live.m.kind === 'fx' && A.rules.killzoneOnly; /* currencies: the morning ends at 10:00 without a big 10:00 number, the afternoon only counts on a Fed day */
  const endOf = (tc) => (fxHours() && tc.session.id === 'nyam' && tc.ny.mins < 600 && !onDay(tc.ny.day, (e) => e.impact === 'HIGH' && E.ny(e.ts).mins === 600) ? 600 : tc.session.to);
  function ahead(mins, t) { const p = E.ny(t), l = N.forMarket(live.id), off = new Set(l.filter((e) => e.allDay).map((e) => E.ny(e.ts + DAY / 2).day)), end = ends(l); for (let d = p.day; d < p.day + 7; d++) { const wd = (((d + 4) % 7) + 7) % 7; if (wd < 1 || wd > 5 || off.has(d) || mins >= (end.get(d) ?? 1e4) || (fxHours() && ((mins >= 600 && mins < 690 && !onDay(d, (e) => e.impact === 'HIGH' && E.ny(e.ts).mins === 600)) || (mins >= 810 && mins < 960 && !onDay(d, (e) => e.code === 'FOMC'))))) continue; /* no killzone on a market holiday, or after an early close */ const x = E.nyAt(d, mins); if (x > t) return x; } return null; }
  const soonest = (list, t) => list.map((q) => ({ q, at: ahead(q.from, t) })).filter((x) => x.at).sort((a, b) => a.at - b.at)[0];
  function clock(t = F.now()) {
    const tc = A.context(t), out = [], near = (list) => soonest(list, t);
    const when = (x) => (x - t < 12 * 36e5 ? A.time(x) : x - t < 6 * DAY ? A.full(x).slice(0, 3) : A.date(x)), inT = (x) => `in ${A.span(x - t)}`;
    const stop = N.forMarket(live.id).find((e) => e.code === 'EARLY' && e.ts > t && e.ts - t < DAY); if (stop) out.push({ at: stop.ts, t: when(stop.ts), b: 'US markets close early', s: inT(stop.ts), news: true });
    if (tc.open && !tc.weekend && !(tc.news && /^(holiday|early)$/.test(tc.news.id)) && A.trades(live.id)) { const left = Math.min(endOf(tc) - tc.ny.mins, stop ? Math.ceil((stop.ts - t) / MIN) : 1e9), cut = tc.minsLeft - left; out.push({ at: 0, t: A.span(left * MIN).replace(' min', 'm').replace(' h', 'h'), b: tc.session.name, s: `now, until ${A.time(E.nyAt(tc.ny.day, tc.session.to) - cut * MIN)}${tc.macro ? '. Macro is on' : ''}`, big: true, part: 1 - left / (tc.session.to - tc.session.from - cut) }); }
    const sn = season(t, live.m); if (sn) out.push({ at: 0.5, t: sn.end, b: sn.name, s: sn.text });
    const kz = near(E.SESSIONS.filter((x) => x.kind === 'prime')); if (kz) out.push({ at: kz.at, t: when(kz.at), b: kz.q.name, s: `opens ${inT(kz.at)}` });
    const sb = near(E.SILVER); if (sb) out.push({ at: sb.at, t: when(sb.at), b: 'Silver Bullet hour', s: inT(sb.at) }); const mc = near(E.MACROS); if (mc && mc.at - t < 12 * 36e5) out.push({ at: mc.at, t: when(mc.at), b: 'Macro', s: `${inT(mc.at)}, ${mc.q.to - mc.q.from} minutes` });
    for (const e of N.upcoming({ med: false, marketId: live.id, count: 2 })) out.push({ at: e.allDay ? Math.max(1, e.ts) : e.ts, t: e.allDay ? new Date(e.ts + DAY / 2).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'America/New_York' }) : when(e.ts), b: e.title, s: e.allDay ? 'market holiday' : `big news, ${e.ts - t < DAY / 2 ? N.countdown(e.ts, t) : A.full(e.ts)}`, news: true });
    return out.sort((a, b) => a.at - b.at).slice(0, 6);
  }

  /* ============================================================ what really happened today */
  const log = []; /* things only the program knows, like "a signal was skipped" */
  function note(kind, html, t = F.now()) { log.unshift({ t, kind, html, id: live.id }); log.length = Math.min(log.length, 40); paintTape(); }
  function tapeRows() {
    const t = F.now(), v = live.view, from = Math.max(E.nyAt(E.ny(t).day, 0), t - 20 * 36e5), rows = log.filter((x) => x.t >= from && (!x.id || x.id === live.id)).map((x) => ({ ...x }));
    if (v) {
      for (const r of v.raids) if (r.t + live.ms >= from && r.w >= 2) rows.push({ t: r.t + live.ms, html: `<b>${esc(r.name)}</b> swept at ${A.price(r.level ?? r.p)}` });
      for (const q of v.shifts) if (q.t + live.ms >= from && q.type === 'MSS') rows.push({ t: q.t + live.ms, html: `<b>Structure shift ${q.s > 0 ? 'up' : 'down'}</b> through ${A.price(q.p)}` });
      for (const g of live.list) { if (g.time >= from) rows.push({ t: g.time, html: `<b>Study ${g.side === 'BULL' ? 'buy' : 'sell'} signal</b>, ${g.score} of 100, entry ${A.price(g.entry)}` }); if (g.endedAt >= from && g.st !== 'ARMED') rows.push({ t: g.endedAt, html: g.st === 'DONE' ? `<b>Signal finished ${A.rText(g.r)}</b>` : `Signal ${g.st === 'MISSED' ? 'missed: target came first' : 'expired'}` }); }
    }
    for (const e of N.between(from, t, live.id)) if (!e.allDay && e.impact === 'HIGH') { const R = window.Aftermath, f = R && R.figures(e), off = R && R.lost(e), d = R ? R.brief(e.ts, live.id) : null; rows.push({ t: e.ts, key: `${e.ts}${e.code}`, news: d != null, html: `<b>${esc(e.title)}</b>${f ? ` ${f[0][1]}${f[0][2] ? `, ${f[0][2]} before` : ''}` : off ? ' did not come out at its hour' : ' released'}${d && !off ? `. ${d}` : ''}` }); }
    for (const x of A.account.list.slice(0, 60)) { if (A.account.idOf(x) !== live.id) continue; if (x.openedAt >= from && x.status !== 'WAITING' && x.status !== 'CANCELLED') rows.push({ t: x.openedAt, html: `<b>Demo ${x.side === 'BULL' ? 'buy' : 'sell'}</b> filled at ${A.price(x.entry)}` }); if (x.closedAt >= from && x.status !== 'CANCELLED') rows.push({ t: x.closedAt, html: `<b>Demo trade closed ${A.usd(x.pnl || 0, true)}</b>` }); }
    return rows.sort((a, b) => b.t - a.t).slice(0, 40);
  }
  let seen = null, every = false, newest = 0; const FEW = 8; /* only what happens now lights up. Older rows that come with another market or price source stay quiet */
  function paintTape() {
    const el = $('#tape'), all = live.view ? tapeRows() : [], rows = every ? all : all.slice(0, FEW), first = !seen, now = new Set(all.map((r) => r.key || r.html)), more = $('#tapeAll'); more.parentNode.hidden = all.length <= FEW; say(more, every ? 'Show fewer' : `Show all ${all.length}`); more.setAttribute('aria-expanded', String(every)); if (!live.view) { delete el.dataset.h; el.innerHTML = '<li class="empty">The list starts when the candles are here.</li>'; return; }
    const html = rows.length ? rows.map((r) => `<li${!first && r.t > Math.max(newest - 5 * 6e4, F.now() - 6 * 6e4) && !seen.has(r.key || r.html) ? ' class="new"' : ''}><time>${A.time(r.t)}</time>${r.news ? `<button type="button" data-news="${r.t}" title="What it did">${r.html}${A.ico('chev')}</button>` : `<span>${r.html}</span>`}</li>`).join('') : '<li class="empty">Quiet so far. Sweeps, shifts, signals and news are written here as they happen.</li>';
    if (el.dataset.h !== html.replace(/ class="new"/g, '')) { el.dataset.h = html.replace(/ class="new"/g, ''); el.innerHTML = html; } seen = now; if (all.length) newest = all[0].t;
  }

  /* ============================================================ the big price: every digit rolls */
  function roll(el, text) {
    const shape = text.replace(/\d/g, '0'); if (el.dataset.shape !== shape) { el.dataset.shape = shape; el.innerHTML = `<span class="sr"></span>${[...text].map((c) => (/\d/.test(c) ? `<span class="d" aria-hidden="true"><span style="--n:${c}">${'0123456789'.split('').map((n) => `<i>${n}</i>`).join('')}</span></span>` : `<span class="p" aria-hidden="true">${esc(c)}</span>`)).join('')}`; }
    const d = $$('.d > span', el); [...text.replace(/\D/g, '')].forEach((c, i) => d[i] && d[i].style.setProperty('--n', c)); el.firstChild.textContent = text;
  }

  /* ============================================================ the picture (scene.js) */
  let scene = null, back = null, open = false, cone = null;
  function mount() {
    scene = window.Scene.mount({ hero: $('#hero'), label: $('#day'), top: () => $('.top').offsetHeight, onTurn(p) { back = p; paintHero(); hint(); } });
    $('#tower').addEventListener('click', (e) => { if (e.target.closest('[data-tf15]')) A.openMarket(live.id, '15m'); }); weekTips($('#weekBox'), () => live); let raf = 0; addEventListener('resize', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if (open) { paintWeek(); } }); }); $('#tapeAll').addEventListener('click', () => { every = !every; paintTape(); if (!every) $('.f-tape').scrollIntoView({ block: 'nearest' }); });
    /* the first page is short: what to do, the bot, the plan and the clock. One button brings the rest, and it is remembered */
    const more = $('#moreBtn'), grid = $('.floor-grid'), all = (on) => { grid.classList.toggle('all', on); more.textContent = on ? 'Show less' : 'Show everything'; more.setAttribute('aria-expanded', String(on)); }; all(!!A.read('ict_v8_all', 0)); more.addEventListener('click', () => { const on = !grid.classList.contains('all'); all(on); A.write('ict_v8_all', on ? 1 : 0); shown = drawn = ''; paint(); if (!on) more.scrollIntoView({ block: 'center' }); });
  }
  /* one line under the picture: how to use it, and after the first time what the next hours may bring */
  const hint = () => { const p = cone && cone.pts[15], halo = window.Look.art === 'halo'; say($('#heroHint'), halo && !scene.used ? `One turn is one day. Take the ${window.Look.light() ? 'point' : 'light'} and turn it back` : p && live.view ? `${halo ? 'Next' : 'Dotted: the next'} 4 ${live.m.kind === 'crypto' ? '' : 'trading '}hours, 8 times in 10 between ${A.price(p.lo)} and ${A.price(p.hi)}` : ''); };

  /* the learned range: where price should stay in the next four trading hours. The picture draws it */
  function paintRange() { cone = live.id && window.NightShift ? window.NightShift.cone(live.id, 44) : null; scene.cone(cone); hint(); }

  /* ============================================================ painting */
  function dayMove() { const q = F.quotes.get(live.id); return q && q.prev && live.price ? { abs: live.price - q.prev, pct: live.price / q.prev - 1, prev: q.prev } : null; }
  function paintPrice() {
    const p = back ? back.p : live.price, big = $('#hPrice'); big.classList.toggle('unlit', !p); roll(big, p ? A.price(p) : '–'); const m = dayMove(), el = $('#hChange');
    if (back) { const d = live.price / back.p - 1; return put(el, `<span class="${A.tone(d)}">${A.pct(d)} since then</span>`); }
    const way = m && A.tone(m.pct), gap = m && A.price(Math.abs(m.abs)); put(el, m ? `<span class="${way}">${way ? '<i class="arrow"></i>' : ''}${A.pct(m.pct)}</span> <span class="dim">${/[1-9]/.test(gap) ? (m.abs > 0 ? '+' : '−') : ''}${gap} today</span>` : '<span>&nbsp;</span>');
  }
  function paintHero() {
    const h = hour(), v = verdict(); say($('#hDate'), dated(back ? back.t : F.now())); say($('#hHead'), back ? `Back at ${nyTime(back.t)}.` : h.head); say($('#hLeft'), back ? 'Let go to return to now.' : tie(h.left));
    say($('#hName'), live.m.name); const s = $('#hFeed'), shut = live.view && !E.marketOpen(F.now(), live.m.kind), k = shut ? 'shut' : live.state; s.className = `feed ${k}`; say(s, shut ? 'Closed' : { load: 'Connecting', live: F.broker.on && live.m.src !== 'binance' ? 'Live, your broker' : 'Live', slow: 'Slow', down: 'Offline', still: 'Not traded now' }[k]);
    paintPrice(); const w = $('#hWord'); say(w, back ? 'What happened next' : v.word); w.dataset.tone = back ? 'mid' : v.tone; say($('#hWhy'), back ? 'is on the chart. Nobody knew it at that hour.' : tie(v.why)); hint();
  }
  let shown = '';
  function paintCheck() { const el = $('#tower'), v = live.view, html = live.quiet || (live.thin && !v) ? `<p class="empty">${live.quiet ? 'Day, week and month charts show zones and levels. The seven rules need a chart from 1m to 12h.' : 'This chart has too few candles for the seven rules.'}</p><button type="button" class="btn" data-tf15>Check the 15m chart</button>` : v ? check(v) : `<p class="empty">${live.state === 'down' ? 'No candles from the price feed right now.' : 'Reading the candles.'}</p>`; if (html === shown) return; shown = html; swap(el, html); const h = heed(live.m, live.tf); say($('#towerSub'), v ? `${live.m.name}, ${A.tfName(live.tf)} chart. ${h ? h.join(' ') : 'Seven rules from the lessons, checked at every closed candle.'}` : 'Seven rules from the lessons, checked at every closed candle.'); }
  let drawn = ''; function paintWeek() { const el = $('#weekBox'), W = Math.floor(el.clientWidth); if (!W) return; const v = live.view, html = v ? week(v, live.m, W, W > 520) || '<p class="empty">The week starts when its first candles are here.</p>' : `<p class="empty">${live.state === 'down' ? 'No candles from the price feed right now.' : 'Reading the candles.'}</p>`; if (html !== drawn) { drawn = html; el.innerHTML = html; const w = v && v.week && weekWords(v.week); say($('#weekSub'), w ? `${w[0]}. ${w[1]}` : 'Every day from its low to its high.'); } }
  function paintClock() { const c = A.city(); say($('#clockWord'), c ? `Every rule runs on New York time. The hours below are ${c === 'this device' ? 'the time of this device' : c === 'UTC' ? 'UTC' : `${c} time`}.` : 'Every rule runs on New York time.'); put($('#clockList'), clock().map((x) => `<li${x.big ? ' class="big"' : ''}><span class="t">${esc(x.t)}</span><div><b>${esc(x.b)}</b><span>${esc(x.s)}</span></div>${x.big ? `<i class="run" style="--p:${x.part.toFixed(3)}"></i>` : ''}</li>`).join('')); }
  /* the lesson that fits this hour, as a small book */
  function paintHour() {
    const B = window.BOOKS, el = $('#hourBook'); if (!B) { el.hidden = true; return; } const tc = E.timeContext(F.now(), { kind: 'index', settings: A.rules }), i = B.hour[tc.weekend ? 'weekend' : tc.session.id], b = B.lessons[i], tone = window.Shelf ? window.Shelf.colour(i) : 'var(--sun)'; el.href = `#library/${i}`;
    put(el, `<span class="vol" style="--c:${tone}" aria-hidden="true"><i>${esc(b[2])}</i></span><span class="hour-t"><b>${esc(b[2])}</b><span>${b[3] ? `${b[3]} min of video, in short points` : 'The lesson in short points'}</span><span><u>Open the book</u></span></span>`);
  }
  function paintPilot() { const x = window.PilotPage && window.PilotPage.brief(); if (!x) return; A.swap($('#pilotSay'), x.say); A.swap($('#pilotAcc'), x.line); A.swap($('#pilotBox'), x.box); $('.f-pilot').classList.toggle('one', !x.box); window.PilotPage.wallOf($('#pilotWall'), false); }
  let pilotAt = 0; const soonPilot = () => { const t = performance.now(); if (!open || t - pilotAt < 1000) return; pilotAt = t; paintPilot(); };
  A.on('mind', (what) => { if (open) (what === 'price' ? soonPilot : paintPilot)(); }); A.on('quote', (id) => { if (open && window.Pilot && window.Pilot.ids().includes(id)) soonPilot(); }); A.on('bot', () => open && paintPilot());
  const ask = () => { if (open && window.Pilot && !document.hidden) window.Pilot.glance(); };
  function paint() { if (!open) return; paintPilot(); paintHero(); paintRange(); paintCheck(); paintWeek(); paintHour(); paintClock(); paintTape(); }


  /* ============================================================ what the floor listens to */
  A.on('open', () => { shown = drawn = ''; seen = null; cone = null; paint(); }); A.on('state', () => { if (!open) return; paintHero(); paintCheck(); paintClock(); if (!live.view) paintWeek(); });
  A.on('price', () => { if (open && !back) paintPrice(); });
  A.on('week', () => { if (open) paintWeek(); });
  A.on('view', (was) => { if (open && was && live.view) { const old = new Set(was.raids.map((r) => r.t + r.name)); if (live.view.raids.some((r) => r.w >= 2 && !old.has(r.t + r.name))) scene.flash(); } paint(); });
  A.on('minute', () => { ask(); if (open) { paintHero(); paintCheck(); paintRange(); paintClock(); paintTape(); paintHour(); } }); A.on('account', (w) => { if (open && w !== 'price') paintTape(); }); A.on('settings', () => { shown = drawn = ''; paint(); });
  A.on('quote', (id) => { if (open && id === live.id && !back) paintPrice(); }); A.on('look', () => { if (!open) return; back = null; paintHero(); paintHour(); }); A.on('night', () => { if (open) { paintRange(); } }); A.on('after', () => { if (open) paintTape(); });
  A.on('trade', (e) => { if (!open) return; if (e.type === 'tp1' || e.type === 'tp2') scene.flash(); });

  return { mount, verdict, check, model: modelOf, swap, week, weekTips, heed, season, clock, roll, note, paint, dayMove, hour, show() { open = true; paint(); ask(); }, hide() { open = false; back = null; C.hideTip(); }, inked() { scene.redraw(); }, get scene() { return scene; } };
})();
