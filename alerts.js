/**
 * Institutional Trading Terminal // Messages
 * Tells you what happens while you look at something else. Three ways lead to you:
 *   the terminal   a card with a picture, while you look at it
 *   the computer   a message of the browser, also when the terminal is behind other windows
 *   the phone      a push message of this website. A small helper in your own Google account sends it, also when the computer is off (phone_link.js, helper_core.js)
 *
 * The words are in alert_words.js, the pictures in alert_art.js. Only the tab in charge sends, and what went out once does not go out again:
 * every message carries keys, and the helper knows the same keys.
 */
window.Alerts = (function () {
  'use strict';
  const A = window.App, P = window.Panels, F = window.Feeds, N = window.NewsRadar, D = window.DemoAccount, S = window.SoundFX, W = window.AlertWords, L = window.PhoneLink, { $, esc, ico } = A, MIN = 6e4, HOUR = 36e5, DAY = 864e5;
  const KEY = 'ict_v6_alerts', MEMO = 'itt_alerts', WEB = L.WEB, born = Date.now(), { names, many, parts, time } = W, usd = (v) => A.usd(v, true);

  /* ============================================================ what you can hear about: name, small print, on the computer, on the phone, needs the open terminal */
  const KINDS = [
    ['news', 'Big news', 'The jobs report, inflation, the Fed and the rest of the news list.', 1, 1],
    ['bot', 'The AI Pilot enters or leaves a trade', 'In its practice, and on the demo account while the terminal is open.', 1, 1],
    ['plan', 'A step of your daily plan', 'Buy or sell now, for the day plan, the night plan and the ICT plan.', 1, 1],
    ['day', 'The day in one message', 'What the plan says, and the big news of the day.', 0, 1],
    ['own', 'Your own demo orders', 'An order is filled, a target or a stop is reached.', 1, 1, 1],
    ['signal', 'Study signals of the open chart', 'They lost a little in our tests, so this is off at first.', 0, 0, 1],
    ['wild', 'Sudden moves and urgent headlines', 'What the AI Pilot notices in your favourite markets.', 0, 0, 1]
  ];
  const START = { on: Object.fromEntries(KINDS.map(([k, , , a, b]) => [k, [a, b]])), pc: false, inside: 'card', pcWhen: 'away', phoneWhen: 'always', before: '15', med: false, who: 'fav', at: '08:00', quiet: false, from: '23:00', to: '07:00', awake: false, stamp: 0 };
  /* these belong to the messages on the phone, so the helper and the phone know them too. The newest choice counts, wherever it was made */
  const SHARED = ['phoneWhen', 'before', 'med', 'who', 'at', 'quiet', 'from', 'to'];
  let prefs = null, memo = null; const put = (to, from) => { for (const [k] of KINDS) if (from && Array.isArray(from[k])) to[k] = [from[k][0] ? 1 : 0, from[k][1] ? 1 : 0]; return to; };
  function load() { const p = A.read(KEY, {}) || {}; prefs = { ...START, ...p, on: put({ ...START.on }, p.on) }; }
  function recall() { const m = A.read(MEMO, null) || {}; memo = { sent: {}, log: [], in: null, out: null, day: 0, wire: 0, ...m }; }
  load(); recall(); const save = () => A.write(KEY, prefs), keep = () => A.write(MEMO, memo);
  addEventListener('storage', (e) => { if (e.key === KEY) { load(); paint(); } else if (e.key === MEMO && !A.lead) { recall(); paint(); } });
  const shared = () => ({ on: Object.fromEntries(KINDS.map(([k]) => [k, [0, prefs.on[k][1]]])), ...Object.fromEntries(SHARED.map((k) => [k, prefs[k]])) });
  function adopt(p, stamp) { if (!(stamp > (prefs.stamp || 0))) return false; for (const [k] of KINDS) if (p.on && Array.isArray(p.on[k])) prefs.on[k] = [prefs.on[k][0], p.on[k][1] ? 1 : 0]; for (const k of SHARED) if (p[k] !== undefined) prefs[k] = p[k]; prefs.stamp = stamp; save(); return true; }

  /* ============================================================ are you here? */
  let hand = Date.now(); for (const e of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart']) addEventListener(e, () => { hand = Date.now(); }, { passive: true, capture: true });
  const looking = () => !document.hidden && document.hasFocus(), gone = () => !looking() || Date.now() - hand > 3 * MIN, theme = () => window.Look.id;
  const mins = (s) => { const [h, m] = String(s).split(':').map(Number); return (h || 0) * 60 + (m || 0); };
  function hush(t = F.now()) { if (!prefs.quiet) return false; const m = parts(t).mins, a = mins(prefs.from), b = mins(prefs.to); return a === b ? false : a < b ? m >= a && m < b : m >= a || m < b; }

  /* ============================================================ 1. inside the terminal: a card with a picture */
  function card(m, quiet) { if ($('#joinPhone[open]')) return false; if (!quiet && m.sound) S.play(m.sound); const pic = prefs.inside === 'card' && m.a, to = /^#[a-z/]+$/.test(m.to || '') && m.to !== location.hash ? `<br><a href="${esc(m.to)}">Show me</a>` : '', only = pic && { news: [(/Stand aside until [^.]+\./.exec(m.text) || ['Prices can jump.'])[0], (/This is only a test\./.exec(m.text) || [''])[0]], day: [(/(?:Yesterday|Friday): .+/.exec(m.text) || ['Your day in one look'])[0], ''], hello: ['Your phone is connected.', ''] }[m.a.k], [head, more] = only || [m.title, m.text];
    P.toast(`${only ? `<span class="sr">${esc(`${m.title}. ${m.text}`)}</span>` : ''}<b${only ? ' aria-hidden="true"' : ''}>${esc(head)}</b>${more ? `<br><span class="nc-t"${only ? ' aria-hidden="true"' : ''}>${esc(more)}</span>` : ''}${to}`, m.a && m.a.g < 0 ? 'down' : '', 14000, prefs.inside === 'card' ? m.a : null); return true; }

  /* ============================================================ 2. the computer */
  const has = () => 'Notification' in window, right = () => (has() ? Notification.permission : 'none'), pcOn = () => prefs.pc && right() === 'granted';
  let face = ''; function icon() { if (face) return face; try { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 192; x.scale(6, 6); x.fillStyle = '#0f1115'; x.beginPath(); x.roundRect(0, 0, 32, 32, 7.5); x.fill(); x.fillStyle = '#f5f1eb'; x.fill(new Path2D('M4 20h6v8H4zM12 6h6v20h-6zM20 4h6v8h-6z')); x.fillStyle = '#3c5cff'; x.fill(new Path2D('M12 12h6v8h-6z')); face = c.toDataURL('image/png'); } catch (_) { /* then without a picture */ } return face; }
  const drawn = (a) => (a && window.AlertArt ? Promise.race([window.AlertArt.picture(a, theme()), A.wait(700).then(() => null)]).catch(() => null) : Promise.resolve(null));
  /* phones allow messages only through the background file. It exists on the web page, a file on your own computer does not need it */
  async function helper() { if (!WEB || !('serviceWorker' in navigator)) return null; try { const r = await navigator.serviceWorker.register('alerts_sw.js', { updateViaCache: 'none' }); await Promise.race([navigator.serviceWorker.ready, A.wait(5000)]); return r; } catch (_) { return null; } }
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => {
    const d = e.data || {}; if (d.push && e.ports[0]) { /* a push message came while you look at the terminal */ const m = d.push; if (!looking()) return; if (m.k && memo.sent[m.k]) { e.ports[0].postMessage('shown'); return; } if (!card({ title: m.t, text: m.b, to: m.to, a: m.a, ks: m.k ? [m.k] : [], sound: 'headline' }, m.q)) return; if (m.k) { memo.sent[m.k] = F.now(); keep(); } e.ports[0].postMessage('shown'); return; }
    if (d.to === '#notifications') P.openControl('alerts'); else if (/^#[a-z/]*$/.test(d.to || '')) location.hash = d.to;
  });
  /* the terminal has its own sounds. When they can play, the browser stays silent, so that nothing rings twice */
  function show(m, quiet) {
    if (right() !== 'granted') return false; const own = !S.isMuted() && S.ready; if (own && !quiet && m.sound) S.play(m.sound); const o = { body: m.text, tag: (m.ks && m.ks[0]) || 'terminal', icon: icon(), silent: !!(quiet || S.isMuted() || (own && m.sound)), lang: 'en', data: { to: m.to || '' } };
    drawn(m.a).then((image) => { if (image) o.image = image; try { const n = new Notification(m.title, o); n.onclick = () => { try { window.focus(); } catch (_) { /* stays where it is */ } if (m.to) location.hash = m.to; n.close(); }; } catch (_) { helper().then((r) => { if (r) r.showNotification(m.title, o).catch(() => { /* not allowed any more */ }); }); } }); return true;
  }

  /* ============================================================ one message on its way: { kind, ks: keys, title, text, to, sound, until, a: picture, seen: the page shows it already } */
  const missed = []; /* the practice and the sudden moves are said once. Could nothing be shown, because the page was in the background, they wait here until you are back */
  function tell(m) {
    const ks = m.ks || [], t = F.now(); if (!A.lead || (ks.length && ks.every((k) => memo.sent[k]))) return false; const [a, b] = prefs.on[m.kind] || [0, 0], quiet = hush(t), here = looking(), x = { t, kind: m.kind, title: m.title, text: m.text, pc: 0, ph: 0 };
    if (a && !m.seen && (here || (!document.hidden && !pcOn()))) x.pc = card(m, quiet) ? 1 : 0; if (a && pcOn() && (prefs.pcWhen === 'always' || !here)) x.pc = show(m, quiet) ? 1 : x.pc;
    if (b && L.main && (prefs.phoneWhen === 'always' || gone())) { x.ph = 2; for (const q of m.each || [m]) L.send(q, (why) => { x.ph = why ? 3 : 1; x.why = why; keep(); paint(); }); }
    if (!(x.pc || x.ph || m.seen)) { if (a && (m.kind === 'bot' || m.kind === 'wild')) missed.push({ m, end: t + (m.kind === 'bot' ? DAY : HOUR / 2) }); return false; } /* nobody has seen it: the news and the day come again in the next minute, with the right words */
    for (const k of ks) memo.sent[k] = t; const l = Object.entries(memo.sent); if (l.length > 260) memo.sent = Object.fromEntries(l.sort((p, q) => q[1] - p[1]).slice(0, 170)); if (!x.ph && (x.pc || (m.seen && here)) && b && prefs.phoneWhen === 'away') L.shown(ks); /* never both in one moment: Google takes them in any order */
    if (x.pc || x.ph) { memo.log.unshift(x); memo.log.length = Math.min(memo.log.length, 40); } keep(); paint(); return !!(x.pc || x.ph);
  }

  /* ============================================================ big news: once, or twice, before it comes */
  function news(t) { const k = W.marks(prefs); if (!k.length) return; for (const g of W.groups(t + 3e4, t + k[0] * MIN + 3e4, prefs)) { const m = W.newsDue(g.ts, k, t); if (m != null) tell(W.newsMail(g, Math.max(1, Math.round((g.ts - t) / MIN)), m)); } }

  /* does this tab tell this news itself, at the times you chose? Then the page does not say it a second time */
  const covers = (e) => !prefs.on.news[0] || W.listen(e.ts, e.ts + 1, prefs).some((x) => x.id === e.id);

  /* ============================================================ the AI Pilot and your own orders on the demo account */
  A.on('trade', ({ type, trade: t, late }) => { if (late && Date.now() - born < 2 * MIN) return; /* the page was closed when it happened, and now you look at it */ const on = prefs.on; if (t.mode === 'ICT' && type === 'open' && [0, 1].every((i) => on.plan[i] || !on.bot[i])) return; const m = W.trade(type, t, D.mine(t), Date.now() - hand < 4000); if (m) tell({ ...m, seen: true }); });
  /* its practice lives on day candles: what is new since the last look? A trade that it also placed on the demo account was told above */
  function pilot() {
    const Q = window.Pilot, Z = Q && Q.S; if (!A.lead || !Z || Q.busy || !Q.view) return; const done = Z.done.slice(-60), ins = [...Z.live, ...done].filter((q) => q.t && q.en), outs = [...Z.live, ...done].filter((q) => q.x != null);
    if (!Array.isArray(memo.in) || !Array.isArray(memo.out)) { memo.in = ins.map(W.code); memo.out = outs.map(W.code); keep(); return; }
    const t = F.now(), trades = A.bot.level === 'trade', a = [], b = []; for (const q of ins) { const k = W.code(q); if (memo.in.includes(k) || (trades && !q.demo && q.x == null && !/far|pause/.test(q.hold || ''))) continue; memo.in.push(k); if (q.demo !== 'in' && t - q.t < 36 * HOUR) a.push(q); }
    for (const q of outs) { const k = W.code(q); if (memo.out.includes(k)) continue; memo.out.push(k); if (q.demo !== 'in' && t - (q.end || 0) < 48 * HOUR) b.push(q); } if (memo.in.length > 260) memo.in = memo.in.slice(-160); if (memo.out.length > 260) memo.out = memo.out.slice(-160); keep();
    /* one card here, but a letter for every trade: the helper drops only those that it has told itself */ const each = (f, l) => ({ ...f(l), each: l.map((q) => f([q])) }); if (a.length) tell(each(W.pilotIn, a)); if (b.length) { const x = A.account.stats(), base = x.curve.length ? x.curve[0].v : A.account.balance; tell(each((l) => W.pilotOut(l, base), b)); }
  }
  A.on('mind', (what) => { if (what !== 'busy' && what !== 'price' && what !== 'failed') setTimeout(() => { pilot(); L.practice(); }, 1500); });

  /* ============================================================ the plan, the signals, the sudden moves */
  A.on('plan-due', (l, v) => { for (const k of ['night', 'day']) { const x = l.filter((s) => (s.kind === 'note' ? 'day' : s.kind) === k); if (x.length) tell({ ...W.plan(x, v), seen: true }); } const i = l.filter((s) => s.kind === 'ict'); if (i.length) tell({ ...W.ict(i), until: i[0].g ? (i[0].head ? i[0].g.t + window.ICTPlan.LATE : i[0].g.out + 36e5) : undefined, seen: true }); });
  A.on('signal', (x) => { if (x.type !== 'armed') return; const g = x.signal, l = A.live; if (F.now() - g.time > 3 * l.ms) return; tell({ kind: 'signal', seen: true, ks: [`sig|${l.id}|${g.id}`], to: '#desk', a: W.signal(g, l), title: `${l.m.name} ${l.tf}: study ${g.side === 'BULL' ? 'buy' : 'sell'} signal`, text: `At ${A.price(g.entry)}, stop ${A.price(g.sl)}, target ${A.price(g.tp1)}. A setup to study, not advice.` }); });
  function urgent() { const l = N.wire().filter((x) => x.urgent && x.source !== 'You'), top = l.length ? l[0].ts : 1; if (!memo.wire) { memo.wire = top; keep(); return; } const fresh = l.filter((x) => x.ts > memo.wire && F.now() - x.ts < 30 * MIN).slice(0, 2); if (top > memo.wire) { memo.wire = top; keep(); } for (const x of fresh) tell({ kind: 'wild', ks: [`wire|${x.id}`], to: '#floor', sound: 'headline', title: 'Urgent headline', text: `${x.text} (${x.source})` }); }
  A.on('sense', (what, x) => { if (what === 'note' && x && x.kind === 'move' && window.Markets.isFav(x.id)) tell({ kind: 'wild', ks: [`move|${x.t}|${x.id}`], to: '#lab', sound: 'headline', title: 'Sudden move', text: x.text }); else if (what === 'news') urgent(); }); A.on('wire', urgent);

  /* the day in one message, Monday to Friday, at the time you chose. Was the page closed then, it still comes in the next two hours */
  function yesterday(p) { const B = window.DayBook; if (!B) return ''; try { B.collect(); const y = B.sum(p.wd === 1 ? p.day - 3 : p.day - 1, 'all'), word = p.wd === 1 ? 'Friday' : 'Yesterday'; return y.n || Math.abs(y.v) >= 0.005 ? `${word}: ${usd(y.v)}${y.n ? `, ${many(y.n, 'trade')} ended` : ''}.` : `${word}: no trade.`; } catch (_) { return ''; } }
  function morning(t) { const p = parts(t), m = mins(prefs.at); if (p.wd === 0 || p.wd === 6 || memo.day === p.day || p.mins < m || p.mins >= m + 120) return; if (!(prefs.on.day[0] || prefs.on.day[1]) || (window.MyPlan && window.MyPlan.view(t).id === 'load')) return; if (tell(W.brief(t, prefs, yesterday(parts(t))))) { memo.day = p.day; keep(); } }
  let ready = false; const round = (t) => { L.here(!gone() && prefs.phoneWhen === 'away'); if (!A.lead || !ready) return; news(t); morning(t); pilot(); }; A.on('minute', round); A.on('news-list', () => round(F.now())); A.on('lead', () => { recall(); setTimeout(() => round(F.now()), 3000); }); setTimeout(() => { ready = true; round(F.now()); }, 6000);
  /* you are back: what waited is shown now, not at the next full minute */
  function back() { if (document.hidden || !ready || !A.lead) return; const t = F.now(); for (const x of missed.splice(0).filter((x) => x.end > t).slice(-2)) tell(x.m); round(t); } document.addEventListener('visibilitychange', back); addEventListener('focus', back);

  /* ============================================================ the computer stays awake while the terminal is in front */
  let lock = null; async function awake() { if (!prefs.awake || !navigator.wakeLock || document.hidden || lock) return; try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); if (!prefs.awake) lock.release(); } catch (_) { /* the battery is low, or it is not allowed */ } }
  document.addEventListener('visibilitychange', awake); awake();

  /* ============================================================ the news list for your own calendar */
  function calendar() { const t = F.now(), l = [...W.listen(t, t + 800 * DAY, prefs), ...N.between(t, t + 800 * DAY).filter((e) => e.allDay)].sort((a, b) => a.ts - b.ts); P.download('big-news.ics', N.ics(l, { before: W.marks(prefs) }), 'text/calendar'); P.toast(`<b>Saved: ${l.length} dates until the end of ${new Date(l[l.length - 1].ts).getUTCFullYear()}.</b><br>The file is in your downloads.`, 'up', 9000); return l.length; }

  /* ============================================================ trying it out: the next big news of your list, as it will come */
  function sample() { const t = F.now(), g = W.groups(t, t + 60 * DAY, { ...prefs, med: false })[0], m = W.marks(prefs)[0] || 15; return g ? { ...W.newsMail(g, m, m), at: g.ts - m * MIN } : { title: 'Your plan: Wait. Buy nothing.', text: 'Look here again after the daily close.', at: t, a: { k: 'day', d: 'Today', h: 'Wait. Buy nothing.', l: [] } }; }
  async function test(where, id) {
    const m = { ...sample(), ks: [`test|${Date.now()}`], sound: 'news', until: 0 }, x = { t: F.now(), kind: 'test', title: m.title, text: m.text, pc: 0, ph: 0 }; m.text += ' This is only a test.'; if (where === 'in') { card(m, false); return; }
    if (where === 'pc') x.pc = show(m, false) ? 1 : 0; else { trying = id; paint(); const r = await L.test(m, id); trying = ''; const good = r.ok && r.sent && r.sent.ok > 0; x.ph = good ? 1 : 3; x.why = good ? '' : r.sent && r.sent.why === 'gone' ? 'The phone does not take messages any more. Open the link on it again.' : r.ok ? 'No phone took it.' : L.wrong(r); P.toast(good ? '<b>Sent.</b> Look at your phone.' : esc(x.why), good ? 'up' : 'down', 7000); } if (where === 'pc') { memo.log.unshift(x); memo.log.length = Math.min(memo.log.length, 40); keep(); } paint();
  }
  const U = { note: '' }; let want = false, trying = '';
  async function allow() { if (!has()) return; U.note = ''; want = true; if (right() === 'default') { U.note = 'ask'; paint(); try { await Notification.requestPermission(); } catch (_) { /* answered below */ } } settle(true); }
  function settle(asked) { const r = right(); if (r === 'granted') { U.note = ''; if (want) { want = false; prefs.pc = true; save(); test('pc'); P.toast('<b>Messages are on.</b> The first one shows how they look.', 'up'); } } else if (want && asked) U.note = r === 'denied' ? 'blocked' : 'hidden'; paint(); }
  try { navigator.permissions.query({ name: 'notifications' }).then((p) => { p.onchange = () => settle(right() === 'denied'); }).catch(() => { /* older browser */ }); } catch (_) { /* older browser */ }

  /* ============================================================ the page in the Control Room */
  const edge = /Edg\//.test(navigator.userAgent), touch = L.touch, apple = L.apple, joined = () => !!(L.on && L.link.dev), here = touch ? 'This phone' : 'This computer';
  const pick = (k, list) => `<select data-al="set" data-k="${k}">${list.map(([v, n]) => `<option value="${esc(v)}"${String(prefs[k]) === v ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>`, flip = (k) => `<input type="checkbox" role="switch" data-al="set" data-k="${k}"${prefs[k] ? ' checked' : ''} /><i class="switch" aria-hidden="true"></i>`, when = (k, label) => `<input type="time" data-al="set" data-k="${k}" value="${esc(prefs[k])}" aria-label="${label}" />`;
  const opt = (name, note, ctl, keepIt = false) => `<label class="opt${keepIt ? ' keep' : ''}"><span><b>${name}</b>${note ? `<small>${note}</small>` : ''}</span>${ctl}</label>`;
  function device(kind) {
    const pc = kind === 'pc', on = pc ? pcOn() : L.on, s = sample(), r = right(), n = L.now, l = n ? n.devs.filter((d) => !d.gone) : [], msg = `<div class="al-msg"><svg class="al-logo" aria-hidden="true"><use href="#logo" /></svg><b>${esc(s.title)}</b><canvas width="512" height="256"></canvas></div>`;
    const say = pc ? (!has() ? 'This browser cannot show messages. Open the terminal in Edge or Chrome.' : on ? 'Messages are on. They come also when the terminal is behind other windows.' : U.note === 'ask' ? 'Your browser asks now. Press Allow.' : U.note === 'hidden' ? 'No answer came. Look for a small bell or a lock in the address line, choose Allow, and it goes on by itself.' : U.note === 'blocked' || (r === 'denied' && !prefs.pc) ? 'Your browser blocks messages of this page. Click the sign at the left end of the address line, set notifications to Allow, then press the button again.' : r === 'denied' ? 'Your browser blocks the messages now. Set notifications to Allow at the left end of the address line.' : 'A message on the screen, also when the terminal is behind other windows.')
      : joined() && touch ? 'This phone is connected. News, your plan and the AI Pilot reach it also when the computer is off.' : L.on ? (l.length ? `${names(l.map((d) => d.n))} ${l.length > 1 ? 'are' : 'is'} connected. News, your plan and the AI Pilot reach you also when this computer is off.` : n ? 'Your helper is ready. Now open the code on your phone.' : L.trouble ? 'Your helper does not answer this page right now. It works in your Google account, so its messages may still come.' : 'Asks your helper…') : touch ? 'The setup is done once, on your computer: open the same place there and press “Set it up”. Then point this phone at the code.' : 'A push message with our logo and a picture, wherever you are, also when this computer is off. A small helper in your own free Google account sends it. You set it up once.';
    const act = pc ? (!has() ? '' : on ? '<button type="button" class="btn" data-al="test" data-k="pc">Send a test</button><button type="button" class="btn line" data-al="off">Switch off</button>' : '<button type="button" class="btn sun" data-al="allow">Switch on</button>') : L.on ? `<button type="button" class="btn${l.length ? '' : ' line'}" data-al="test" data-k=""${trying === '' && l.length ? '' : ' disabled'}>Send a test</button>` : touch ? '' : `<button type="button" class="btn ${L.U.open ? 'line' : 'sun'}" data-al="guide" aria-expanded="${L.U.open}">${L.U.open ? 'Close the steps' : 'Set it up'}</button>`;
    return `<section class="al-dev ${kind}${on ? ' on' : ''}" aria-label="${pc ? here : 'Your phone'}"><div class="al-pic" aria-hidden="true"><div class="al-body"><div class="al-scr">${pc ? '<span class="al-win"></span>' : `<em>${time(s.at)}</em>`}${msg}</div></div></div><h4>${pc ? here : touch && joined() ? 'This phone' : 'Your phone'}${on && (pc || l.length || !n) ? `<i>${ico('check')}On</i>` : ''}</h4><p>${esc(say)}</p><div class="row">${act}</div>${!pc && !L.on && touch ? `<form class="al-key" data-al="code"><input type="text" id="alCode" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Paste the code" aria-label="The code from your computer" /><button type="submit" class="btn">Go on</button></form>` : ''}</section>`;
  }
  /* what this page sent, and what the helper sent while it was closed */
  function past() {
    const own = memo.log.slice(0, 30), far = L.now && L.now.log ? L.now.log.filter((x) => !own.some((y) => y.ph && y.title === x.title && Math.abs(y.t - x.t) < 5 * MIN)).map((x) => ({ t: x.t, kind: x.k, title: x.title, text: x.text, pc: 0, ph: x.ok ? 1 : 3, why: x.ok ? '' : x.why === 'gone' || x.why === 'no phone' ? 'No phone was connected.' : `The phone did not take it (${x.why}).` })) : [];
    const l = [...own, ...far].sort((a, b) => b.t - a.t).slice(0, 12), day = parts(F.now()).day, mark = (v, i, n, why) => (v ? `<span class="al-m s${v}" title="${esc(`${n}: ${v === 1 ? 'sent' : v === 2 ? 'on its way' : why || 'not sent'}`)}">${ico(i)}<u>${n}: ${v === 1 ? 'sent' : v === 2 ? 'on its way' : 'not sent'}</u></span>` : '');
    return l.length ? `<ul class="al-log">${l.map((x) => `<li><time>${parts(x.t).day === day ? time(x.t) : window.Clock.date(x.t, W.home())}</time><div><b>${esc(x.title)}</b><small>${esc(x.kind === 'test' && !/test|connected/i.test(`${x.title}${x.text}`) ? `A test. ${x.text}` : x.text)}</small>${x.ph === 3 && x.why ? `<small class="bad">${esc(x.why)}</small>` : ''}</div><span>${mark(x.pc, 'screen', here)}${mark(x.ph, 'phone', 'Phone')}</span></li>`).join('')}</ul>` : '<p class="dim">Nothing was sent yet. Messages that go out are listed here.</p>';
  }
  function page() {
    const site = `${L.SITE}big_news.ics`, ph = L.on, app = touch /* a phone puts a page in the background to sleep, so there only the push message counts */, pcWord = app ? 'In the app' : 'Computer', close = Math.floor(F.now() / DAY) * DAY; L.look();
    return `<h3>Where</h3><div class="al-two${app ? ' one' : ''}">${app ? '' : device('pc')}${device('phone')}</div>${L.steps()}${L.devices()}
      <div class="al-t"><div class="al-r al-h"><h3>What</h3><span class="on">${ico('screen')}<u>${pcWord}</u></span><span${ph ? ' class="on"' : ''}>${ico('phone')}<u>${app ? 'Push' : 'Phone'}</u>${ph ? '' : '<small>Off</small>'}</span></div>${KINDS.map(([k, n, d, , , open]) => `<div class="al-r"><span><b>${n}</b><small>${d}${open ? ' Only while the terminal is open.' : ''}</small></span>${[0, 1].map((i) => `<label${i && !ph ? ' class="off"' : ''}><input type="checkbox" role="switch" data-al="on" data-k="${k}" data-i="${i}" aria-label="${esc(n)}, ${i ? (app ? 'push' : 'phone') : app ? 'in the app' : 'computer'}"${prefs.on[k][i] ? ' checked' : ''} /><i class="switch" aria-hidden="true"></i></label>`).join('')}</div>`).join('')}</div>
      <h3>When</h3>${opt('Before big news', 'News of the same minute comes as one message.', pick('before', [['5', '5 minutes before'], ['15', '15 minutes before'], ['30', '30 minutes before'], ['60', '1 hour before'], ['60,15', '1 hour and 15 minutes before'], ['30,5', '30 and 5 minutes before']]))}${opt('Which news', '', pick('who', [['fav', 'For my favourite markets'], ['us', 'Only US news, for gold and Nasdaq'], ['all', 'All of it, Europe too']]))}${opt('Medium news too', '', flip('med'), true)}${opt('The day in one message, at', `${W.place() === 'your' ? 'Your' : W.place()} time, Monday to Friday. The plan of the day is fresh a few minutes after ${time(close)}.`, when('at', 'Time of the daily message'))}
      ${opt('Quiet hours', 'Messages still come, but without a sound.', flip('quiet'), true)}${prefs.quiet ? `<div class="opt keep al-q"><span><b>From and to</b></span><span class="row">${when('from', 'Quiet from')}${when('to', 'Quiet until')}</span></div>` : ''}${opt('Messages on the phone', '', pick('phoneWhen', [['always', 'Always'], ['away', 'Only when I am not at the computer']]))}${app ? '' : opt('Messages of the browser', '', pick('pcWhen', [['away', 'Only when I look elsewhere'], ['always', 'Always']]))}
      <h3>How they look here</h3>${opt('Inside the terminal', 'While you look at it, a message is a card with a picture.', pick('inside', [['card', 'Cards with a picture'], ['line', 'Short lines']]))}<div class="row act"><button type="button" class="btn line" data-al="test" data-k="in">Show me one</button></div>${'wakeLock' in navigator && !touch ? opt('Keep the computer awake', 'While the terminal is in front, the screen stays on, so nothing is missed.', flip('awake'), true) : ''}
      ${touch ? '' : `<details class="al-d"><summary>So that ${edge ? 'Edge' : 'Chrome'} does not put this page to sleep</summary><p>${edge ? 'In Edge open Settings, then <b>System and performance</b>, then <b>Performance</b>. Under “Always keep these sites active” press <b>Add site</b> and choose this page.' : 'In Chrome open Settings, then <b>Performance</b>. Under “Always keep these sites active” press <b>Add</b> and choose this page.'}</p></details>`}
      <details class="al-d"><summary>Another way: big news in the calendar of your phone</summary><p>Without any helper. The phone then rings before every date of the news list.</p><div class="row act">${apple && WEB ? `<a class="btn sun" href="${esc(site.replace(/^https?:/, 'webcal:'))}">Add it to this ${/iPad/.test(navigator.userAgent) ? 'iPad' : 'iPhone'}</a>` : ''}<button type="button" class="btn line" data-al="ics">${ico('calendar')}Save the news calendar</button><button type="button" class="btn line" data-al="copy">Copy its web address</button></div><p><b>Google Calendar:</b> on the computer open <a href="https://calendar.google.com/calendar/r/settings/export" target="_blank" rel="noopener noreferrer">calendar.google.com</a>, then Settings, then <b>Import &amp; export</b>, and choose the saved file. Then open the settings of that calendar and set <b>Event notifications</b> to ${W.marks(prefs)[0] || 15} minutes. Google may leave out the reminders that are inside the file.</p><p><b>iPhone:</b> ${WEB ? 'open this page on the iPhone and press the button here. Or in the Calendar app' : 'in the Calendar app choose'} <b>Calendars</b>, <b>Add Calendar</b>, <b>Add Subscription Calendar</b>, and put in the web address.</p></details>
      <h3>Last messages</h3>${past()}`;
  }
  function say() { const on = [pcOn() && here.toLowerCase(), L.on && !(touch && joined()) && 'your phone', touch && joined() && 'this phone'].filter(Boolean), s = on.length ? `Messages go to ${names([...new Set(on)])}` : 'Get every step as a message'; for (const e of document.querySelectorAll('[data-al-say]')) if (e.textContent !== s) e.textContent = s; }
  A.on('room', say); setTimeout(say, 400);
  function paint() {
    say(); const b = $('#alBox'); if (!b) return; A.swap(b, page()); for (const e of b.querySelectorAll('input[type="checkbox"]')) e.checked = e.hasAttribute('checked'); for (const e of b.querySelectorAll('select')) { const o = e.querySelector('option[selected]'); if (o && document.activeElement !== e) e.value = o.value; }
    const s = sample(), k = JSON.stringify([s.a, theme()]); for (const c of b.querySelectorAll('.al-msg canvas')) if (c._k !== k && window.AlertArt) { c._k = k; window.AlertArt.draw(c.getContext('2d'), c.width, c.height, s.a, c.closest('.phone') && !touch ? `${window.Look.art}-dark` : theme()); }
  }
  A.on('news-list', paint); A.on('look', () => paint());
  if (location.hash === '#notifications') { history.replaceState(null, '', location.pathname + location.search); setTimeout(() => { if (!$('dialog[open]')) P.openControl('alerts'); }, 900); }

  document.addEventListener('click', (e) => {
    const go = e.target.closest && e.target.closest('[data-alerts]'); if (go) { const w = $('#wire'); if (w && w.open) w.close(); P.openControl('alerts'); return; } const s = e.target.closest && e.target.closest('[data-al-go]'); if (s) { L.U.step = Math.max(L.U.step, 3); setTimeout(paint, 300); return; } const b = e.target.closest && e.target.closest('button[data-al]'); if (!b) return; const k = b.dataset.al;
    if (k === 'allow') allow(); else if (k === 'off') { prefs.pc = false; save(); paint(); } else if (k === 'test') test(b.dataset.k === 'pc' || b.dataset.k === 'in' ? b.dataset.k : 'phone', b.dataset.k || undefined); else if (k === 'guide') L.guide(!L.U.open); else if (k === 'text') L.copyText(); else if (k === 'linkcopy') L.copy(L.address(), '<b>Copied.</b> Open it on your phone, and show it to nobody.'); else if (k === 'leave') L.leave(); else if (k === 'drop') L.drop(b.dataset.k); else if (k === 'repair') { b.disabled = true; b.textContent = 'One moment…'; L.repair().then((r) => { P.toast(r.ok ? '<b>Your helper is awake.</b>' : esc(L.wrong(r)), r.ok ? 'up' : 'down', 8000); }); } else if (k === 'ics') calendar(); else if (k === 'copy') L.copy(`${L.SITE}big_news.ics`, `<b>Copied.</b><br>${esc(`${L.SITE}big_news.ics`)}`);
  });
  document.addEventListener('submit', (e) => { const k = e.target.dataset && e.target.dataset.al; if (k === 'addr') { e.preventDefault(); L.connect($('#alAddr').value); } else if (k === 'code') { e.preventDefault(); const c = L.code($('#alCode').value); if (c) { $('#control').close(); L.open(c); } else P.toast('This is not the code. Copy it once more on the page that the camera opened.', 'down', 8000); } });
  document.addEventListener('change', (e) => {
    const x = e.target.dataset || {}; if (x.al !== 'on' && x.al !== 'set') return; let far = false; if (x.al === 'on') { prefs.on[x.k][+x.i] = e.target.checked ? 1 : 0; far = x.i === '1'; } else { const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value; if (e.target.type === 'time' && !/^\d\d:\d\d$/.test(v)) { e.target.value = prefs[x.k]; return; } prefs[x.k] = v; far = SHARED.includes(x.k); if (x.k === 'awake') { if (v) awake(); else if (lock) lock.release(); } if (x.k === 'at') { memo.day = 0; keep(); } }
    if (far) prefs.stamp = Math.max(Date.now(), (prefs.stamp || 0) + 1); save(); paint(); if (far) L.changed();
  });

  return { page, paint, tell, test, card, sample, calendar, hush, news, morning, pilot, urgent, shared, adopt, looking, theme, covers, kinds: KINDS, inside: () => prefs.inside === 'card', get prefs() { return prefs; }, get memo() { return memo; }, U };
})();
