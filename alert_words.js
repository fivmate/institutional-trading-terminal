/**
 * Institutional Trading Terminal // The words of a message
 *
 * What a message says about the news, the plan, the AI Pilot and your orders. The page uses this file, and so does the phone helper in your own Google account:
 * both say the same, in the same words. Every message knows what it is about (`ks`), so the same thing is never told twice, whoever is first.
 * `a` is what the picture of the message shows (alert_art.js draws it).
 */
window.AlertWords = (function () {
  'use strict';
  const A = window.App, F = window.Feeds, N = window.NewsRadar, MIN = 6e4, HOUR = 36e5, DAY = 864e5;
  const names = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`), many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, home = () => ({ ...A.set, timezone: A.set.timezone === 'America/New_York' ? 'local' : A.set.timezone }), parts = (t) => window.Clock.parts(t, home()), time = (t) => window.Clock.time(t, home()), usd = (v) => A.usd(v, true), short = (s, n) => (s.length > n ? `${s.slice(0, n - 1).trim()}…` : s);
  const place = () => (home().timezone === 'local' ? 'your' : A.city() || 'your'), ahead = (m) => (m >= 60 && m % 60 === 0 ? (m === 60 ? '1 hour' : `${m / 60} hours`) : m === 1 ? '1 minute' : `${m} minutes`);

  /* ============================================================ big news. News of the same minute is one message */
  const marks = (p) => String(p.before).split(',').map(Number).filter((x) => x > 0).sort((a, b) => b - a);
  function listen(a, b, p, med = p.med) { const l = p.who === 'all' ? N.between(a, b) : p.who === 'us' ? N.between(a, b, 'XAU/USD') : [...new Set(window.Markets.favs.flatMap((id) => N.between(a, b, id)))]; return l.filter((e) => !e.allDay && (e.impact === 'HIGH' || med)).sort((x, y) => x.ts - y.ts); }
  /* everything about one minute of news. The title is made when it is sent, because it says how much time is left */
  function news(l) {
    const t = l[0].ts, big = l.filter((e) => e.impact === 'HIGH'), after = big.some((e) => e.code === 'FOMC') ? 45 : big.some((e) => /^(NFP|CPI|PPI)$/.test(e.code)) ? 30 : 15, moves = [...new Set(l.map((e) => N.moves(e)))], what = moves.length > 1 && moves[0].includes('dollar') ? moves[0] : names(moves);
    return { ts: t, what: l.map((e) => e.title).join(', '), text: `At ${time(t)}${place() === 'your' ? ' your time' : `, ${place()} time`}. Moves ${what}.${big.length && A.rules.newsGuard ? ` ${big.some((e) => e.code === 'NFP') ? 'The setups of the chart rest all day' : `Stand aside until ${time(t + after * MIN)}`}.` : ''}`, a: { k: 'news', h: time(t), e: l.slice(0, 3).map((e) => short(e.title, 46)), x: what, big: big.length ? 1 : 0 } };
  }
  const newsTitle = (what, left) => `In ${ahead(left)}: ${what}`, newsKey = (ts, m) => `news|${ts}|${m}`;
  /* a whole message, sent `left` minutes before the news. m: the reminder it stands for */
  const newsMail = (g, left, m) => ({ kind: 'news', ks: [newsKey(g.ts, m)], to: '#floor', sound: 'news', until: g.ts, title: newsTitle(g.what, left), text: g.text, a: { ...g.a, m: left } });
  /* which of the wanted reminders is due now? slack: how many minutes a look may come too early */
  function newsDue(ts, k, t, slack = 0.5) { const left = (ts - t) / MIN; return left < 0.5 ? null : k.filter((x) => left <= x + slack).pop() ?? null; }
  /* the news from one moment to another, minute by minute */
  function groups(a, b, p) { const m = new Map(); for (const e of listen(a, b, p)) { if (!m.has(e.ts)) m.set(e.ts, []); m.get(e.ts).push(e); } return [...m.values()].map(news); }

  /* ============================================================ the plan: steps that are due now, all in one message */
  function plan(l, v) {
    const buy = l.some((s) => s.side > 0), night = l.some((s) => s.kind === 'night'), n = v.n, a = { k: 'plan', s: buy ? 1 : -1, w: night ? 'Night plan' : 'Day plan', l: l.slice(0, 3).map((s) => [s.name, (/for (\$[\d,]+)/.exec(s.b) || [])[1] || '', s.side]) }, head = !night ? (l.length > 1 ? `${l.length} steps today.` : `${l[0].b}.`) : `${buy ? 'Buy' : 'Sell'} ${names(l.map((s) => s.name))} now.`; if (night && n) Object.assign(a, { from: time(n.buy), to: time(n.sell) }); else if (l.length === 1) { const p = trace(l[0].key.split('|')[2], {}).l; if (p) a.p = p; }
    return { kind: 'plan', ks: l.map((s) => s.key), to: '#playbook', sound: buy ? 'signalUp' : 'closed', title: l.length === 1 && l[0].kind === 'note' ? head : `Your plan: ${head}`, text: l.length === 1 && head.includes(l[0].b) ? l[0].s : l.map((s) => `${s.b}. ${s.s}`).join('\n'), a };
  }
  /* every step that comes due from one moment to another, with its words. It asks the plan what it will say then: the night is known a whole day ahead. A step that is not certain yet, because a candle is missing, is marked (open): the helper reads the prices again just before its time */
  function steps(from, to) {
    const out = [], seen = new Set(), times = [from], real = F.now, V = window.MyPlan; try {
      for (let i = 0; i < times.length && i < 40; i++) {
        const t = times[i]; F.now = () => t; const v = V.view(t), n = v.n, put = (x) => { if (x > t && x <= to && !times.includes(x)) { let k = i + 1; while (k < times.length && times[k] < x) k++; times.splice(k, 0, x); } };
        const sure = (key) => { const m = /^night\|(\d+)\|(.+)$/.exec(key); if (!m || !n || +m[1] !== n.d) return true; return m[2] === 'sell' ? n.list.every((x) => !x.size || x.sure) : n.list.some((x) => x.id === m[2] && x.sure); };
        /* the night is known a day ahead, the day plan only after the close. So each has its own message, and nothing is said twice */
        for (const kind of ['night', 'day']) { const due = v.steps.filter((s) => (s.kind === kind ? s.due : kind === 'day' && s.kind === 'note' && s.at <= t) && !seen.has(s.key)); if (!due.length) continue; for (const s of due) seen.add(s.key); out.push({ at: t, until: t + (kind === 'night' ? HOUR : 15 * HOUR), m: plan(due, v), ...(due.every((s) => sure(s.key)) ? {} : { open: 1 }) }); }
        for (const s of v.steps) if (!s.done && !s.due && s.kind !== 'look') put(s.at); if (n) { put(n.buy); put(n.sell); put(n.sell + HOUR); }
      }
    } finally { F.now = real; } return out;
  }

  /* ============================================================ the AI Pilot, its practice beside the account. base: the money of the demo account at its start */
  const code = (q) => `${q.id}|${q.way}|${q.d}`, W = () => window.Pilot, way = (q) => (W().WAY[q.way] ? W().WAY[q.way][0] : 'Its rule'), beside = 'Practice beside your account.';
  /* the last closes of a market as a small line, with the prices of the trade on the same scale (0 to 99) */
  function trace(id, o) {
    const q = F.quotes.get(id), d = (q && (q.days || q.view)) || null, r = W() && W().rows ? W().rows.get(id) : null, c = (d && d.length > 20 ? d.map((x) => x.close) : r ? r.map((x) => x[4]) : []).slice(-44); if (c.length < 12) return {};
    const all = [...c, ...Object.values(o).filter((v) => v > 0)], lo = Math.min(...all), hi = Math.max(...all), f = (v) => Math.round(((v - lo) / (hi - lo || 1)) * 99); return { l: c.map(f), ...Object.fromEntries(Object.entries(o).filter(([, v]) => v > 0).map(([k, v]) => [k, f(v)])) };
  }
  const deal = (id, side, en, sl, tp, w, more = {}) => { const m = F.market(id), px = (v) => (v > 0 ? A.price(v, m) : ''); return { k: 'trade', s: side > 0 ? 1 : -1, n: m ? m.name : id, w, et: px(en), st: px(sl), ...(tp ? { pt: px(tp) } : {}), ...trace(id, { e: en, sl, ...(tp ? { tp } : {}) }), ...more }; };
  /* a study signal of the open chart: its last candles, the entry, the stop and the first target */
  function signal(g, l) { const c = l.bars.slice(-44).map((x) => x.close), all = [...c, g.entry, g.sl, g.tp1].filter((v) => v > 0), lo = Math.min(...all), hi = Math.max(...all), f = (v) => Math.round(((v - lo) / (hi - lo || 1)) * 99), px = (v) => A.price(v, l.m); return { k: 'trade', s: g.side === 'BULL' ? 1 : -1, n: l.m.name, w: `Study signal, ${l.tf}`, et: px(g.entry), st: px(g.sl), pt: px(g.tp1), l: c.map(f), e: f(g.entry), sl: f(g.sl), tp: f(g.tp1) }; }
  const pilotIn = (a) => ({ kind: 'bot', ks: a.map((q) => `in|${code(q)}`), to: '#lab', sound: 'placed', a: deal(a[0].id, a[0].side, a[0].en, a[0].sl, 0, way(a[0]), a.length > 1 ? { more: a.length - 1 } : {}), ...(a.length === 1 ? { title: `The AI Pilot ${a[0].side > 0 ? 'buys' : 'sells'} ${W().nameOf(a[0].id)}`, text: `${way(a[0])}, practice beside your account. Entry ${A.price(a[0].en, F.market(a[0].id))}, stop ${A.price(a[0].sl, F.market(a[0].id))}.` } : { title: `The AI Pilot enters ${many(a.length, 'trade')}`, text: `${a.map((q) => `${W().nameOf(q.id)}, ${q.side > 0 ? 'buy' : 'sell'} at ${A.price(q.en, F.market(q.id))}`).join('\n')}\n${beside}` }) });
  const pilotOut = (b, base) => ({ kind: 'bot', ks: b.map((q) => `out|${code(q)}`), to: '#lab', sound: 'closed', a: deal(b[0].id, b[0].side, b[0].en, b[0].sl, 0, way(b[0]), { r: A.rText(b[0].r), g: b[0].r >= 0 ? 1 : -1, ...(b.length > 1 ? { more: b.length - 1 } : {}) }), ...(b.length === 1 ? { title: `The AI Pilot is out of ${W().nameOf(b[0].id)}: ${A.rText(b[0].r)}`, text: `Practice, about ${usd(b[0].r * (b[0].usd || 0.005) * base)}.` } : { title: `The AI Pilot ended ${many(b.length, 'trade')}`, text: `${b.map((q) => `${W().nameOf(q.id)}: ${A.rText(q.r)}`).join('\n')}\n${beside}` }) });

  /* a step of the ICT plan: open it, close half, close the rest */
  function ict(l, maybe = false) { const s = l[0], g = s.g; /* maybe: nobody told the phone helper whether you took the trade */ return { kind: 'plan', ks: [`step|${s.key}`], to: '#floor', sound: s.head ? (s.side > 0 ? 'signalUp' : 'signalDown') : 'target', title: s.head || `${s.b}.`, text: maybe ? `Only if you took this trade. ${s.s}` : s.s, a: deal(g.m, g.s, g.entry, g.stop, g.tp, 'ICT plan', s.head ? {} : { r: A.rText(g.r), g: g.r >= 0 ? 1 : -1 }) }; }

  /* ============================================================ an order on the demo account, yours or one of the AI Pilot. null: nothing to say */
  function picture(type, t, mine) { const id = A.account.idOf(t), m = F.market(id), over = ['stop', 'tp2', 'close', 'clock'].includes(type); return m ? deal(id, t.side === 'BULL' ? 1 : -1, t.entry, t.sl, t.tp, mine ? 'Your order' : `${t.mode === 'ICT' ? 'ICT plan' : 'AI Pilot'}, demo account`, over || type === 'tp1' ? { r: over ? A.rText(A.account.rOf(t)) : usd(t.booked || t.pnl || 0), g: (t.pnl || t.booked || 0) >= 0 ? 1 : -1 } : {}) : null; }
  function trade(type, t, mine, byHand) {
    const id = A.account.idOf(t), m = F.market(id), name = m ? m.name : t.symbol, buy = t.side === 'BULL', px = (v) => A.price(v, m), r = A.rText(A.account.rOf(t)), over = ['stop', 'tp2', 'close', 'clock'].includes(type), who = t.mode === 'ICT' ? 'The ICT plan' : 'The AI Pilot', size = t.lots ? `${t.lots.toFixed(2)} lots` : 'Demo trade', plan1 = `Stop ${px(t.sl)}${t.tp ? `, ${t.own && t.own.share < 1 ? 'half out at' : 'target'} ${px(t.tp)}` : ''}.`;
    const rule = !mine && t.rule && t.rule.way ? `${id}|${t.rule.way}|${t.rule.d}` : '', a = picture(type, t, mine), o = { kind: mine ? 'own' : 'bot', ks: [`trade|${t.id}|${type}`], to: '#ledger', a };
    if (!mine) {
      if (type === 'open' || type === 'filled') return { ...o, ks: rule ? [`in|${rule}`, ...o.ks] : o.ks, title: `${who} ${buy ? 'buys' : 'sells'} ${name}`, text: `Demo account, ${size} at ${px(t.entry)}. ${plan1}` };
      if (type === 'tp1') return { ...o, title: t.own ? `${who} took half of ${name} out` : `${who} reached its first target: ${name}`, text: `${usd(t.booked || t.pnl || 0)} so far on the demo account.` };
      return over ? { ...o, ks: rule ? [`out|${rule}`, ...o.ks] : o.ks, title: `${who} is out of ${name}: ${r}`, text: `${usd(t.pnl || 0)} on the demo account.` } : null;
    }
    const what = `Your ${name} ${buy ? 'buy' : 'sell'}`; if (type === 'filled') return { ...o, title: `${what} is filled`, text: `${size} at ${px(t.entry)}. ${plan1}` }; if (type === 'tp1') return { ...o, title: `${what} reached its first target`, text: `${usd(t.booked || t.pnl || 0)} so far.` };
    return over && !(type === 'close' && byHand) ? { ...o, title: `${what} ${type === 'tp2' ? 'reached its target' : type === 'stop' ? ((t.pnl || 0) >= 0 ? 'ended at the moved stop' : 'was stopped') : 'is closed'}: ${r}`, text: `${usd(t.pnl || 0)} on the demo account.` } : null;
  }

  /* ============================================================ the day in one message. more: a line about yesterday, or about the practice */
  const WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], when = (x, now) => { const d = parts(x), k = d.day - now.day; return `${k <= 0 ? '' : k === 1 ? 'Tomorrow ' : `${WEEK[d.wd]} `}${time(x)}`; }; /* a step of another day says its day */
  function brief(t, p, more = '') {
    const v = window.MyPlan ? window.MyPlan.view(t) : null, now = parts(t), l = listen(t, t + (1440 - now.mins) * MIN, p, false), todo = v && v.steps ? v.steps.filter((s) => !s.done && s.key !== 'look').slice(0, 4) : [], head = v && v.head && v.id !== 'load' ? v.head.replace(/^Look here (?=at |tomorrow |on )/, 'The ICT plan looks ') : 'your terminal is awake.';
    const day = WEEK[now.wd], a = { k: 'day', d: `${day}, ${window.Clock.date(t, home())}`, h: head.charAt(0).toUpperCase() + head.slice(1), now: now.mins, l: [...todo.filter((s) => s.at < t + (1440 - now.mins) * MIN).map((s) => [s.due ? now.mins : parts(s.at).mins, s.side > 0 ? 'buy' : 'sell', short(s.b.replace(/ for \$.*/, ''), 22)]), ...l.slice(0, 4).map((e) => [parts(e.ts).mins, 'news', short(e.title, 26)])].sort((x, y) => x[0] - y[0]).slice(0, 5) };
    return { kind: 'day', ks: [`day|${now.day}`], to: '#floor', sound: 'headline', title: `Today: ${head}`, text: [...todo.map((s) => `${s.due ? 'Now' : when(s.at, now)}: ${s.b}.`), l.length ? `Big news: ${l.map((e) => `${time(e.ts)} ${e.title}`).join(', ')}.` : 'No big news today.', more].filter(Boolean).join('\n'), a };
  }

  return { names, many, short, home, parts, time, place, ahead, marks, listen, news, newsTitle, newsKey, newsMail, newsDue, groups, plan, ict, steps, code, signal, pilotIn, pilotOut, picture, trade, trace, brief, MIN, HOUR, DAY };
})();
