/**
 * Institutional Trading Terminal // Phone helper, part 2: what it does
 *
 * Runs in your own Google account (Google Apps Script), wakes up every five minutes and sends what is due as a push message to your phone. It works while your computer is off.
 * The few lines that you pasted there load this file from your website, so after an update there is nothing to paste again.
 *
 * It can do two things: ask web addresses, and wake itself up. It cannot see your mail, your files or your calendar.
 * What it keeps, inside the script itself: the address of your phone, your choice of messages, the settings your plan needs, and the practice of the AI Pilot. No password and no key of a broker.
 *
 * While your computer is off, it reads the 5 and 15 minute candles of your favourites and tells you their study signals, when you want them on your phone.
 * Once a day, after the daily close (00:00 UTC), it reads the day candles and works out what comes: the steps of your plan, the trades of the AI Pilot, the news of the next days.
 * It runs the same files as the website for that, in a page that nobody sees. So it comes to the same results and says them in the same words.
 */
var TerminalHelper = (function () {
  'use strict';
  const MIN = 6e4, HOUR = 36e5, DAY = 864e5, VERSION = 1, STALE = 48 * HOUR, box = PropertiesService.getScriptProperties();
  const FILES = ['ict_engine', 'trend_engine', 'feeds', 'markets_data', 'markets', 'news_radar', 'adaptive_memory', 'account', 'chart_renderer', 'overnight', 'core', 'night_plan', 'night_shift', 'playbook', 'my_plan', 'mind_day', 'pilot_core', 'pilot_data', 'pilot', 'alert_words'];
  let SITE = '', WORD = '', clock = null, all = {};

  /* ============================================================ the notes. One note may be 9 KB long, so a longer one is cut into pieces */
  const PIECE = 8000, plain = (s) => s.replace(/[\u0080-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`), open = () => { all = box.getProperties() || {}; };
  function put(name, v) { const s = plain(JSON.stringify(v)), n = Math.ceil(s.length / PIECE), o = {}; for (let i = 0; i < n; i++) o[`${name}.${i}`] = s.slice(i * PIECE, (i + 1) * PIECE); o[name] = String(n); if (Object.keys(o).every((k) => all[k] === o[k])) return; box.setProperties(o, false); Object.assign(all, o); for (let i = n; all[`${name}.${i}`] != null; i++) { box.deleteProperty(`${name}.${i}`); delete all[`${name}.${i}`]; } }
  function get(name, d) { const n = +all[name] || 0; if (!n) return d; let s = ''; for (let i = 0; i < n; i++) s += all[`${name}.${i}`] || ''; try { return JSON.parse(s); } catch (_) { return d; } }
  const line = (k, v) => { v = String(v); if (all[k] !== v) { box.setProperty(k, v); all[k] = v; } };

  /* ============================================================ keys. Google has no random bytes, so they are mixed from its random names */
  let turn = 0; const random = (n) => { let o = []; while (o.length < n) o = o.concat(PushLetter.sha(PushLetter.text(`${Utilities.getUuid()}${Utilities.getUuid()}${Date.now()}|${turn++}`))); return o.slice(0, n); };
  function mine() { if (!all.key) line('key', PushLetter.to64(PushLetter.from64(PushLetter.to64(random(32))))); return all.key; }
  function pub() { const d = mine(); if (!all.pub || all.pubOf !== d) { line('pub', PushLetter.to64(PushLetter.pub(PushLetter.hex(PushLetter.from64(d))))); line('pubOf', d); } return all.pub; }

  /* ============================================================ the wall clock of the person, from a table that the page sent: [from when, how far from UTC] */
  const shift = (table, t) => { const l = table || []; let v = l.length ? l[0][1] : 0; for (const [from, off] of l) if (t >= from) v = off; return v; };
  function parts(S, t) { const l = t + shift(S.zones && S.zones[S.tz], t); return { day: Math.floor(l / DAY), wd: (((Math.floor(l / DAY) + 4) % 7) + 7) % 7, mins: Math.floor((l - Math.floor(l / DAY) * DAY) / MIN) }; }
  const mins = (s) => { const [h, m] = String(s).split(':').map(Number); return (h || 0) * 60 + (m || 0); };
  function hush(S, t) { const p = S.prefs; if (!p.quiet) return false; const m = parts(S, t).mins, a = mins(p.from), b = mins(p.to); return a === b ? false : a < b ? m >= a && m < b : m >= a || m < b; }
  /* the next moment at which the wall clock shows this time, Monday to Friday */
  function nextAt(S, t, at, week = true) { const m = mins(at); for (let d = 0; d < 9; d++) { const p = parts(S, t + d * DAY), x = t + d * DAY + (m - p.mins) * MIN, y = Math.floor(x / MIN) * MIN; if (y > t && !(week && (parts(S, y).wd === 0 || parts(S, y).wd === 6))) return y; } return t + DAY; }

  /* ============================================================ a page that nobody sees: the files of the website, a memory with your settings, and nothing to draw on */
  const load = (files) => UrlFetchApp.fetchAll(files.map((f) => ({ url: `${SITE}${f}.js`, muteHttpExceptions: true }))).map((r, i) => { if (r.getResponseCode() !== 200) throw new Error(`the website did not answer (${files[i]}.js)`); return r.getContentText('UTF-8'); });
  /* the same files for an hour, so that the website is not asked every five minutes. One piece of this memory holds 100 KB */
  function loadKept(files) {
    const c = CacheService.getScriptCache(), h = c.getAll(files.flatMap((f) => [`f|${f}|0`, `f|${f}|1`])), miss = files.filter((f) => !h[`f|${f}|0`]), o = {}; files.forEach((f) => { if (h[`f|${f}|0`]) o[f] = h[`f|${f}|0`].slice(1) + (h[`f|${f}|0`][0] === '2' ? h[`f|${f}|1`] || '' : ''); if (h[`f|${f}|0`] && h[`f|${f}|0`][0] === '2' && !h[`f|${f}|1`]) miss.push(f); });
    if (miss.length) load(miss).forEach((s, i) => { const f = miss[i], two = s.length > 90000; o[f] = s; try { c.put(`f|${f}|0`, `${two ? 2 : 1}${s.slice(0, 90000)}`, 3600); if (two) c.put(`f|${f}|1`, s.slice(90000), 3600); } catch (_) { /* then it is asked again */ } }); return files.map((f) => o[f]);
  }
  function terminal(S, few) {
    const files = few || FILES, texts = few ? loadKept(files) : load(files);
    const none = () => undefined, nil = new Proxy(function () { /* nothing */ }, { get: (_, k) => (k === Symbol.toPrimitive ? () => '' : k === Symbol.iterator ? function* () { /* empty */ } : k === 'then' ? undefined : k === 'length' ? 0 : k === 'toString' ? () => '' : nil), set: () => true, has: () => true, apply: () => nil, construct: () => nil, deleteProperty: () => true });
    const store = { ...(S.store || {}), ...(all.days ? { ict_v8_days: JSON.stringify(get('days', {})) } : {}) }, memory = { getItem: (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; }, key: none, length: 0 };
    /* the clock of your computer: the time zone of Google's computer says nothing about you */
    const zones = S.zones || {}, here = (t) => shift(zones.local, t); class Day extends Date { getTimezoneOffset() { return -here(this.getTime()) / MIN; } }
    const FMT = Intl.DateTimeFormat, Zone = function (lang, o = {}) { const z = o.timeZone; if (!z || z === 'UTC' || !zones[z]) return new FMT(lang, o); return { format: (t) => new FMT(lang, { ...o, timeZone: 'UTC' }).format(+t + shift(zones[z], +t)), formatToParts(t) { const d = new Date(+t + shift(zones[z], +t)); return [['year', d.getUTCFullYear()], ['month', d.getUTCMonth() + 1], ['day', d.getUTCDate()], ['hour', d.getUTCHours()], ['minute', d.getUTCMinutes()], ['second', d.getUTCSeconds()]].map(([type, v]) => ({ type, value: String(v) })); }, resolvedOptions: () => ({ timeZone: z }) }; };
    const words = Object.create(Intl); Object.defineProperty(words, 'DateTimeFormat', { value: Zone }); Object.defineProperty(words, 'NumberFormat', { value: Intl.NumberFormat });
    const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', atob = (s) => { let o = '', n = 0, k = 0; for (const c of String(s).replace(/[=\s]/g, '')) { n = ((n << 6) | ABC.indexOf(c)) & 0xffffff; k += 6; if (k >= 8) { k -= 8; o += String.fromCharCode((n >> k) & 255); } } return o; };
    const btoa = (s) => { let o = ''; for (let i = 0; i < s.length; i += 3) { const n = (s.charCodeAt(i) << 16) | ((s.charCodeAt(i + 1) || 0) << 8) | (s.charCodeAt(i + 2) || 0); o += ABC[n >> 18] + ABC[(n >> 12) & 63] + (i + 1 < s.length ? ABC[(n >> 6) & 63] : '=') + (i + 2 < s.length ? ABC[n & 63] : '='); } return o; };
    const T = { Charts: { esc: (s) => String(s) }, TrackRecord: {}, SoundFX: { isMuted: () => true }, Panels: { toast: none }, addEventListener: none, removeEventListener: none, matchMedia: () => ({ matches: false, addEventListener: none }), localStorage: memory, document: nil, performance: { now: () => 1e9 } }; T.window = T;
    const give = { window: T, self: T, document: nil, localStorage: memory, sessionStorage: memory, navigator: { userAgent: '', language: 'en' }, location: { protocol: 'https:', hash: '', href: SITE, hostname: '', port: '', origin: '', pathname: '/' }, history: nil, addEventListener: none, removeEventListener: none, dispatchEvent: none, setTimeout: () => 0, clearTimeout: none, setInterval: () => 0, clearInterval: none, requestAnimationFrame: () => 0, cancelAnimationFrame: none, matchMedia: T.matchMedia, getComputedStyle: () => nil, performance: T.performance, fetch: () => Promise.reject(new Error('no page')), WebSocket: nil, BroadcastChannel: nil, AbortController: nil, Path2D: nil, ResizeObserver: nil, MutationObserver: nil, IntersectionObserver: nil, Image: nil, Audio: nil, Date: Day, Intl: words, atob, btoa, console: { log: none, warn: none, error: none, info: none }, devicePixelRatio: 1, innerWidth: 1200, innerHeight: 800 };
    const keys = Object.keys(give), values = keys.map((k) => give[k]);
    texts.forEach((code, i) => { try { (0, eval)(`(function (${keys.join(', ')}) {${code}\n})`)(...values); } catch (e) { throw new Error(`${files[i]}.js: ${e.message}`); } });
    T.memory = store; if (few) return T; T.NightShift = { usual: S.usual || {}, useSize: !!S.useSize }; if (S.money >= 10) T.Playbook.my.money = S.money; return T;
  }
  /* the day candles of some markets. One that does not answer is left out */
  function candles(T, ids) {
    const o = [], have = new Set(), t0 = Date.now(); /* like the page: whoever does not answer is asked three times, but never for longer than 40 seconds */ for (let turn = 0; turn < 3 && have.size < ids.length && Date.now() - t0 < 4e4; turn++) { if (turn) Utilities.sleep(3000 * turn); const l = ids.filter((id) => !have.has(id)).map((id) => ({ id, url: T.Feeds.dayLink(id), muteHttpExceptions: true })); for (let i = 0; i < l.length; i += 12) { const part = l.slice(i, i + 12); let r; try { r = UrlFetchApp.fetchAll(part.map(({ url, muteHttpExceptions }) => ({ url, muteHttpExceptions }))); } catch (_) { r = part.map((x) => { try { return UrlFetchApp.fetch(x.url, { muteHttpExceptions: true }); } catch (e) { return null; } }); }
      part.forEach((x, k) => { try { if (r[k].getResponseCode() !== 200) return; const d = T.Feeds.dayBars(x.id, JSON.parse(r[k].getContentText())); if (d.length) { o.push([x.id, d]); have.add(x.id); } } catch (_) { /* no list */ } }); } }
    /* a weekday is missing in the day list, although the list goes on after it: it is made again of the four hour candles, like on the page, and kept */
    const gaps = o.filter(([id, d]) => T.Feeds.holes(id, d).length); for (let i = 0; i < gaps.length; i += 12) { const part = gaps.slice(i, i + 12); let r = []; try { r = UrlFetchApp.fetchAll(part.map(([id]) => ({ url: T.Feeds.dayLink(id, 200, '4h'), muteHttpExceptions: true }))); } catch (_) { /* the next time */ } part.forEach((x, k) => { try { if (r[k] && r[k].getResponseCode() === 200) T.Feeds.remake(x[0], x[1], T.Feeds.dayBars(x[0], JSON.parse(r[k].getContentText()))); } catch (_) { /* the next time */ } }); }
    for (const x of o) x[1] = T.Feeds.mend(x[0], x[1]); if (T.memory.ict_v8_days) put('days', JSON.parse(T.memory.ict_v8_days)); return o;
  }

  /* ============================================================ the work of the day, in three parts. If one of them fails, the others still count, and it is tried again */
  const dayNo = (t) => Math.floor((t - 2.5 * MIN) / DAY), PLAN = ['QQQ', 'SPY', 'XAU/USD'];
  function seat(T, bars, t) { let n = 0; for (const [id, d] of bars) if (PLAN.includes(id)) { const l = T.TrendEngine.mergeSundays(d); T.Feeds.quotes.set(id, { days: l, view: l, read: t, price: l[l.length - 1].close, at: t }); n++; } return n; }
  const known = (B, l) => { const now = new Set(B); return l.filter((k) => !now.has(k)); };
  const WORK = {
    news(T, S, t) { put('news', T.AlertWords.groups(t, t + 9 * DAY, S.prefs).slice(0, 90)); },
    plan(T, S, t, bars) { if (seat(T, bars, t) < 3) throw new Error('the price list did not answer'); put('plan', T.AlertWords.steps(t, t + 27 * HOUR)); line('planAt', t); },
    pilot(T, S, t, bars, inside) {
      const saved = get('pilot', null); if (saved) T.localStorage.setItem('ict_v6_pilot', saved.s); T.Pilot.quick(bars, inside, (get('work', {}).pilot || {}).n || 0); const s = T.memory.ict_v6_pilot, Z = T.Pilot.S, W = T.AlertWords, l = [...Z.live, ...Z.done.slice(-60)], ins = l.filter((q) => q.t && q.en), outs = l.filter((q) => q.x != null), m = get('told', null);
      put('pilot', { s, at: t, day: Z.day, open: Z.live.filter((q) => q.x == null).length, wait: Z.live.filter((q) => !q.en).length }); if (!m) { put('told', { in: ins.map(W.code), out: outs.map(W.code) }); return; }
      const a = ins.filter((q) => !m.in.includes(W.code(q)) && t - q.t < 36 * HOUR), b = outs.filter((q) => !m.out.includes(W.code(q)) && t - (q.end || 0) < 48 * HOUR), mail = get('mail', []); if (a.length) mail.push({ at: t, until: t + 12 * HOUR, m: W.pilotIn(a) }); if (b.length) mail.push({ at: t, until: t + 24 * HOUR, m: W.pilotOut(b, S.base || 5000) });
      if (a.length || b.length) put('mail', mail.slice(-12)); put('told', { in: [...known(ins.map(W.code), m.in), ...ins.map(W.code)].slice(-200), out: [...known(outs.map(W.code), m.out), ...outs.map(W.code)].slice(-200) });
    }
  };
  const wants = (S, k) => { const o = S.prefs.on; return k === 'news' ? o.news[1] || o.day[1] : k === 'plan' ? o.plan[1] || o.day[1] : o.bot[1]; };
  /* a step that was not certain when the day was read: the prices are read once more, just before its time */
  const unsure = (t) => get('plan', []).some((x) => x.open && t > x.at - 9 * MIN && t < x.until && (+all.planAt || 0) < x.at - 9 * MIN);
  function due(S, k, t) { const w = get('work', {})[k] || {}; return !!wants(S, k) && !!(S.store || k === 'news') && t >= (w.again || 0) && (!(w.day >= dayNo(t)) || (k !== 'pilot' && (w.of || 0) < (S.changed || 0)) || (k === 'plan' && unsure(t))); }
  /* the running practice trades are looked at every hour, those that wait for the first price of their market every twenty minutes */
  function pulse(S, t) { const p = get('pilot', null); return !!(p && S.prefs.on.bot[1] && p.open && p.day / DAY === dayNo(t) && t - p.at >= (p.wait ? 20 : 60) * MIN && t >= (get('work', {}).pulse || 0)); }
  function study(S, t) {
    const todo = ['news', 'plan', 'pilot'].filter((k) => due(S, k, t)), look = !todo.includes('pilot') && pulse(S, t); if (!todo.length && !look) return; const work = get('work', {}); let T = null, bars = null, stop = '';
    try { T = terminal(S); const ids = new Set(todo.includes('plan') ? PLAN : []); if (todo.includes('pilot')) { const p = get('pilot', null); if (p) T.localStorage.setItem('ict_v6_pilot', p.s); T.Pilot.need().forEach((m) => ids.add(m.id)); /* only the markets you chose, and what still runs */ } else if (look) { const p = JSON.parse(get('pilot', { s: '{"live":[]}' }).s); p.live.filter((q) => q.x == null).forEach((q) => ids.add(q.id)); } bars = ids.size ? candles(T, [...ids]) : []; } catch (e) { stop = e.message; }
    for (const k of look ? [...todo, 'look'] : todo) { const w = work[k] || {}; try { if (stop) throw new Error(stop); if (k === 'look') { work.pulse = t + 15 * MIN; WORK.pilot(T, S, t, bars, true); } else { WORK[k](T, S, t, bars); work[k] = { day: dayNo(t), of: S.changed || 0, at: t }; } } catch (e) { if (k === 'look') { work.pulse = t + 30 * MIN; continue; } const n = (w.n || 0) + 1; work[k] = { ...w, n, again: t + Math.min(180, 4 * 2 ** n) * MIN, err: String((e && e.message) || e).slice(0, 160), bad: t }; } }
    put('work', work); return T;
  }

  /* ============================================================ the study signals, while your computer is off
     The same rules as the watch of the page (study_watch.js), for your favourites on 5m and 15m. The page says every few minutes that it watches itself, then nothing is read here.
     The lists stay in Google's quick memory and only their ends are asked for. Google gives 90 minutes a day for everything. The readings may take 28 of them and stop at 72 in all: your plan and the AI Pilot come first */
  const Q15 = 15 * MIN, read = (s) => { try { return JSON.parse(s || '{}') || {}; } catch (_) { return {}; } };
  /* several questions at once. When one address cannot be reached at all, Google gives up on all of them, so then they are asked one by one */
  function ask(l) { const say = (r) => (r.getResponseCode() === 200 ? r.getContentText('UTF-8') : ''), q = l.map((url) => ({ url, muteHttpExceptions: true })); try { return UrlFetchApp.fetchAll(q).map(say); } catch (_) { return q.map(({ url, ...o }) => { try { return say(UrlFetchApp.fetch(url, o)); } catch (e) { return ''; } }); } }
  let started = 0; const EYES = ['ict_engine', 'trend_engine', 'feeds', 'markets_data', 'markets', 'news_radar', 'adaptive_memory', 'account', 'chart_renderer', 'overnight', 'core', 'alert_words'], WATCHED = 6, STUDY = 28 * MIN, BOOK = { '5m': 620, '15m': 420, '1h': 520, '1d': 520 }, most = (x) => (x.m.src === 'binance' ? 1000 : BOOK[x.tf]); /* as many as the page gets */
  const spent = (name, t) => { const [d, ms] = String(all[name] || '').split('|').map(Number); return d === Math.floor(t / DAY) ? ms || 0 : 0; }, spend = (name, t, ms) => line(name, `${Math.floor(t / DAY)}|${spent(name, t) + Math.round(ms)}`);
  const listed = (m, s) => { const j = JSON.parse(s), l = Array.isArray(j) ? j.map((k) => [+k[0], +k[1], +k[2], +k[3], +k[4]]) : (j.bars || []).map((b) => [Date.parse(b.openTime), +b.open, +b.high, +b.low, +b.close]); return l.filter((c) => c.every((v) => Number.isFinite(v) && v > 0)).sort((a, b) => a[0] - b[0]); };
  function lists(T, want, t, stop, wait1) {
    const F = T.Feeds, cache = CacheService.getScriptCache(), had = cache.getAll([...want.keys()].map((k) => `l|${k}`)), small = new Map(), save = {}; let whole = 0;
    const put1 = (k, x) => { x.at = t; save[`l|${k}`] = JSON.stringify({ at: t, f: x.f, l: x.l.map((c) => [c[0] / MIN, c[1], c[2], c[3], c[4]]) }); };
    for (const [k, x] of want) { let o = null; try { o = JSON.parse(had[`l|${k}`] || 'null'); } catch (_) { /* then the whole list again */ } x.l = o && t - o.f < 26 * HOUR ? o.l.map((c) => [c[0] * MIN, c[1], c[2], c[3], c[4]]) : []; x.at = x.l.length ? o.at : 0; x.f = x.l.length ? o.f : 0; const s = small.get(x.id); if (!s || x.ms < s.ms) small.set(x.id, x); }
    const fetch1 = (todo) => { const q = todo.map(([k, x]) => { const last = x.l.length ? x.l[x.l.length - 1][0] : 0, gone = last ? Math.ceil((t - last) / x.ms) + 4 : 1e4, full = gone > 90; return { k, x, full, url: F.dayLink(x.id, full ? (x.m.src === 'binance' ? 1000 : 500) : gone, x.tf) }; });
      for (let i = 0; i < q.length; i += 10) { if (Date.now() > stop) return; /* the rest comes with the next reading */ const part = q.slice(i, i + 10), r = ask(part.map((y) => y.url)); part.forEach((y, n) => { let l = []; try { l = listed(y.x.m, r[n]); } catch (_) { /* no list */ } const x = y.x; if (!l.length) return; const end = x.l.length > 1 ? x.l[x.l.length - 2] : null, same = end && l.find((c) => c[0] === end[0]); if (!y.full && (!end || !same || same[4] !== end[4])) { cache.remove(`l|${y.k}`); x.l = []; x.at = 0; return; } /* its end does not fit: the next reading asks for the whole list */
        if (y.full) { whole++; x.l = []; x.f = t; } const by = new Map(x.l.map((c) => [c[0], c])); for (const c of l) by.set(c[0], c); x.l = [...by.values()].sort((g, h) => g[0] - h[0]).slice(-most(x)); put1(y.k, x); }); } };
    /* the smallest candles are asked for, the bigger ones go on with them: the source builds them the same way (compared on nine markets) */
    fetch1([...want].filter(([k, x]) => !(wait1.includes(k) && !x.l.length) && (!x.l.length || (x === small.get(x.id) && Math.floor(t / x.ms) !== Math.floor(x.at / x.ms))))); const rest = [];
    for (const [k, x] of want) { const s = small.get(x.id); if (x === s || !x.l.length || x.at === t) continue; const from = x.l[x.l.length - 1][0]; if (!s.l.length) continue; if (s.l[0][0] > from) { rest.push([k, x]); continue; }
      const by = new Map(); for (const c of s.l) { if (c[0] < from) continue; const at = Math.floor(c[0] / x.ms) * x.ms, z = by.get(at); if (z) { z[2] = Math.max(z[2], c[2]); z[3] = Math.min(z[3], c[3]); z[4] = c[4]; } else by.set(at, [at, c[1], c[2], c[3], c[4]]); } if (by.size) x.l = [...(by.has(from) ? x.l.slice(0, -1) : x.l), ...by.values()].slice(-most(x)); if (t - x.at > 3 * HOUR) put1(k, x); }
    if (rest.length) fetch1(rest); if (Object.keys(save).length) try { cache.putAll(save, 21600); } catch (_) { /* then they are asked for again */ }
    for (const x of want.values()) x.b = x.l.map((c) => ({ time: c[0], open: c[1], high: c[2], low: c[3], close: c[4] })); return whole;
  }
  /* the first gaps of the day need the 1 minute chart, three times a day (see firstGaps in feeds.js) */
  function firsts(T, ids, t, stop) {
    const E = T.ICTEngine, F = T.Feeds, p = E.ny(t), save = get('gaps', {}), todo = []; if (p.wd >= 1 && p.wd <= 5) for (const id of ids) { const mine = save[id] || (save[id] = {}); if (t - (mine.no || 0) < 14 * MIN) continue; const due = [420, 570, 810].filter((w) => p.mins >= w + 4 && !(mine[p.day] || {})[w]); if (due.length) todo.push({ id, due, mine, url: F.dayLink(id, Math.min(500, Math.ceil((t - E.nyAt(p.day, due[0] - 35)) / MIN) + 2), '1m') }); }
    if (todo.length && Date.now() < stop) { const r = ask(todo.map((x) => x.url)); todo.forEach((x, i) => { let m1 = []; try { m1 = listed(F.market(x.id), r[i]).map((c) => ({ time: c[0], open: c[1], high: c[2], low: c[3], close: c[4] })); } catch (_) { /* no list */ } if (!m1.length) { x.mine.no = t; return; } delete x.mine.no; const got = E.firstPresented(F.closed(m1, MIN, t), p.day), day = x.mine[p.day] || (x.mine[p.day] = {}); for (const w of x.due) { const covered = m1[0].time <= E.nyAt(p.day, w + 1), list = got.filter((g) => g.win === E.hm(w)); if (covered && (p.mins >= w + 31 || list.some((g) => g.disp))) day[w] = list; else if (p.mins >= w + 31) day[w] = day[`live${w}`] || []; else day[`live${w}`] = list; } }); }
    for (const [k, x] of Object.entries(save)) { for (const d of Object.keys(x)) if (+d < p.day - 6) delete x[d]; if (!Object.keys(x).length) delete save[k]; } put('gaps', save); return (id) => Object.values(save[id] || {}).flatMap((d) => Object.entries(d).filter(([k]) => !/^(live)?90$/.test(k) /* another version's */ && !(k.startsWith('live') && d[k.slice(4)])).flatMap(([, l]) => l));
  }
  function signals(S, t, go, late, free) {
    const now0 = Date.now();
    const o = S.prefs.on.signal, w = read((S.store || {}).ict_v8_watch), tfs = ['5m', '15m'].filter((x) => !Array.isArray(w.tfs) || w.tfs.includes(x)); if (!o || !o[1] || !S.store || w.on === false || !tfs.length) return; if (t - (+all.watch || 0) < 8 * MIN) return late((+all.watch || 0) + 8 * MIN); /* the page watches */
    const n = get('eyes', {}), used = spent('study', t), quarter = Math.floor(t / Q15), turn1 = quarter !== n.q; late(t + 3.5 * MIN); if (t - (n.at || 0) < 3.5 * MIN || spent('ran', t) > 72 * MIN || free < (n.long === false ? 75e3 : 135e3) || Date.now() - started > 150e3 || (n.bad && t - n.at < Math.min(60, 5 * 2 ** n.bad) * MIN - 90e3)) return;
    /* how many readings the rest of the day can pay for. First every quarter of an hour, then every five minutes from 2:00 to 5:00 and 7:30 to 11:30 New York, then until 16:00, then all day */
    const cost = Math.max(1000, n.cost || 6000), can = (STUDY - used) / cost, left = (DAY - (t % DAY)) / Q15, h = ((t % DAY) + shift(S.zones && S.zones['America/New_York'], t)) / HOUR, until = (a, b) => Math.max(0, b - Math.max(a, h)), prime = (h >= 2 && h < 5) || (h >= 7.5 && h < 11.5), keep = prime ? 1 : (until(2, 5) + until(7.5, 11.5)) * 8; if (can < 1 || (turn1 ? can < left && t - (n.at || 0) < (left / can) * Q15 - 2 * MIN : can < left * 3 && !(h >= 2 && h < 16 && can >= left + keep))) return;
    if (t % (5 * MIN) < 9e3) Utilities.sleep(9e3 - (t % (5 * MIN))); /* the candle that has just ended needs a moment to arrive */ t = Date.now(); const before1 = t; let err = '', long = false, gone = [], bad = 0;
    try {
      const T = terminal({ ...S, store: { ...S.store, ...(S.store.ict_v5_favs ? { ict_v8_first: '1' } : {}) } }, EYES), F = T.Feeds, E = T.ICTEngine, A = T.App, favs = T.Markets.favs.filter((id) => F.market(id) && A.trades(id)).slice(0, WATCHED), want = new Map(), need = (id, tf) => { const m = id && F.market(id); if (m && F.native(m, tf)) want.set(`${id}|${tf}`, { id, tf, m, ms: F.TF[tf] }); };
      for (const id of favs) { const m = F.market(id); for (const tf of [...tfs, '15m', '1h', '1d']) need(id, tf); for (const tf of tfs) { need(m.pair, tf); need(m.also, tf); } }
      if (favs.length) {
        /* one question may hang for a minute, so the last one starts well before the next exact message, and a run ends after six minutes */ const stop = Math.min(started + 200e3, now0 + free - 70e3); long = lists(T, want, t, stop, turn1 ? [] : n.gone || []) > 6; gone = [...want].filter(([, x]) => !x.b.length).map(([k]) => k); bad = favs.every((id) => gone.includes(`${id}|${tfs[0]}`)) ? (n.bad || 0) + 1 : 0; /* no price at all: the next try comes later each time */ const first = firsts(T, favs, t, stop), miss = (id, tf) => gone.includes(`${id}|${tf}`), of = (id, tf) => (want.get(`${id}|${tf}`) || { b: [] }).b, shut = (id, tf) => F.closed(of(id, tf), F.TF[tf], t);
        for (const tf of tfs) { if (tf === '15m' && !turn1) continue; const ms = F.TF[tf]; for (const id of favs) { const m = F.market(id), bars = shut(id, tf), end = bars.length ? bars[bars.length - 1].time : 0; if (bars.length < 30 || end < Math.floor(t / ms) * ms - 3 * ms || ['15m', '1h', '1d'].some((x) => miss(id, x)) || [m.pair, m.also].some((p) => p && miss(p, tf) && !(n.gone || []).includes(`${p}|${tf}`))) continue; /* a partner that did not answer: this chart waits for the next reading, then it goes on without */ const d1 = of(id, '1d');
          const e = E.create({ id, tfMs: ms, kind: m.kind, cost: m.cost, settings: A.rules, feed: E.makeFeed({ m15: shut(id, '15m'), h1: shut(id, '1h'), d1, kind: m.kind }), htf: { bars: shut(id, '1h'), ms: HOUR, label: '1H' }, daily: { bars: F.closed(F.workdays(m, '1d', d1), DAY, t) }, corr: { bars: shut(m.pair, tf), sign: m.flip ? -1 : 1, name: m.pair ? F.market(m.pair).say || F.market(m.pair).name : '', also: m.also ? { bars: shut(m.also, tf), sign: 1, name: F.market(m.also).name.toLowerCase() } : null }, first: first(id), events: A.events(id) });
          for (const b of bars) e.push(b); for (const g of e.signals) if ((g.st === 'ARMED' || g.st === 'FILLED') && t - g.time <= 3 * ms) go({ ...T.AlertWords.study(g, { id, tf, m, ms, bars: of(id, tf) }), until: g.time + 3 * ms }); } }
      }
    } catch (e) { err = String((e && e.message) || e).slice(0, 160); }
    const took = Date.now() - before1; spend('study', t, took); put('eyes', { at: t, q: quarter, long, took, cost: long ? n.cost || 0 : Math.round(((n.cost || took) * 3 + took) / 4), n: (n.n || 0) + 1, gone, bad, err });
  }

  /* ============================================================ sending */
  const signed = (a) => a.map((v) => (v > 127 ? v - 256 : v)), size = (s) => unescape(encodeURIComponent(s)).length;
  /* one letter may hold about 3,900 letters of text. The picture goes first, then the end of the text */
  function pack(o) { let s = JSON.stringify(o); if (size(s) <= 3800) return s; if (o.a && (o.a.k === 'trade' || o.a.p)) { o = { ...o, a: { ...o.a, p: undefined, ...(o.a.k === 'trade' ? { l: undefined } : {}) } }; s = JSON.stringify(o); } while (size(s) > 3800 && o.b.length > 60) { o = { ...o, b: `${o.b.slice(0, Math.floor(o.b.length * 0.8))}\u2026` }; s = JSON.stringify(o); } return s; }
  function post1(d, o, ttl) {
    const L = PushLetter.letter({ endpoint: d.e, p256dh: d.p, auth: d.a }, pack(o), { priv: mine(), site: SITE, now: Date.now(), random, ttl, urgent: true });
    const ask = (headers, payload) => { try { const r = UrlFetchApp.fetch(L.url, { method: 'post', headers, contentType: 'application/octet-stream', payload, muteHttpExceptions: true }); return [r.getResponseCode(), r.getContentText().slice(0, 120)]; } catch (e) { return [0, String((e && e.message) || e).slice(0, 120)]; } };
    const bare = () => { const { TTL, Urgency, Authorization } = L.headers; return ask({ TTL, Urgency, Authorization }, ''); }; if (d.bare) return bare(); /* this phone could not read the words of a letter */
    let r = ask(L.headers, signed(L.body)); if ((r[0] === 0 && /header|invalid|attribute/i.test(r[1])) || r[0] === 400 || r[0] === 415) { /* an empty letter still wakes the phone, and then it asks here for the words */ const b = bare(); if (b[0] >= 200 && b[0] < 300) return [b[0], 'empty']; r = [r[0], `${r[1]} / ${b[0]} ${b[1]}`]; } return r;
  }
  /* to every phone. Gives how many took it, and why not */
  function send(m, t, quiet, only) {
    const last = get('lasts', []).filter((x) => t - x.at < 6 * HOUR), l = get('devs', []), o = { n: Math.max(t, (last.length ? last[last.length - 1].n : 0) + 1) /* every message has its number, so a phone knows which ones it has shown */, t: m.title, b: m.text || '', to: m.to || '', k: (m.ks && m.ks[0]) || `m|${t}`, a: m.a || undefined, q: quiet ? 1 : undefined, at: t }; let ok = 0, why = ''; const miss = [], to = only ? [].concat(only) : null; put('lasts', [...last, { ...o, b: o.b.slice(0, 900), a: o.a ? { ...o.a, ...(o.a.k === 'trade' ? { l: undefined } : {}), p: undefined } : undefined, ...(to ? { d: to } : {}) }].slice(-5));
    for (const d of l) { if (d.gone || (to && !to.includes(d.id))) continue; const r = post1(d, o, m.until ? Math.max(60, (m.until - t) / 1000) : 6 * 3600); if (r[0] >= 200 && r[0] < 300) { ok++; d.ok = t; delete d.bad; } else { why = r[0] === 404 || r[0] === 410 ? 'gone' : r[0] ? `${r[0]} ${r[1]}` : r[1] || 'no answer'; if (why === 'gone') d.gone = t; else { d.bad = why.slice(0, 120); miss.push(d.id); } } } put('devs', l); return { ok, why, miss };
  }
  const told = (ks) => { const s = get('sent', {}); return ks && ks.length ? ks.every((k) => s[k]) : false; };
  function mark(ks, t) { if (!ks || !ks.length) return; const s = get('sent', {}); for (const k of ks) s[k] = t; const l = Object.entries(s); put('sent', l.length > 170 ? Object.fromEntries(l.sort((a, b) => b[1] - a[1]).slice(0, 120)) : s); }
  function note(m, t, r) { const l = get('log', []); l.unshift({ t, k: m.kind, title: m.title, text: String(m.text || '').slice(0, 260), ok: r.ok, ...(r.ok ? {} : { why: r.why || 'no phone' }) }); put('log', l.slice(0, 14)); }
  /* the phones that did not take a message for a moment: only they get it again */
  const missing = (ks) => { const x = ks && ks.length ? get('left', {})[ks[0]] : null; return x ? x.ids : null; }, leave = (ks, ids, t) => { if (!ks || !ks.length) return; const l = Object.fromEntries(Object.entries(get('left', {})).filter(([k, x]) => k !== ks[0] && t - x.at < DAY)); if (ids && ids.length) l[ks[0]] = { at: t, ids }; put('left', l); };
  /* done: now or before. again: a phone was not reached, so once more in a few minutes. wait: you are at the computer and want it only when you are away. The terminal says what it has shown there, and what nobody saw comes to the phone as soon as you have left */
  const AWAY = 3.5 * MIN; function tell(S, m, t, late) {
    const only = missing(m.ks), was = told(m.ks); if (was && !only) return 'done'; if (m.until && t > m.until) { leave(m.ks, null, t); mark(m.ks, t); return 'done'; } if (!was && S.prefs.phoneWhen === 'away' && t - (+all.here || 0) < AWAY) return 'wait';
    const r = send(m, t, hush(S, t), only), again = r.miss.length > 0 && !late; if (r.ok || !again) { if (!was) note(m, t, r); mark(m.ks, t); } if (again || only) leave(m.ks, again ? r.miss : null, t); return again ? 'again' : 'done';
  }

  /* ============================================================ one round: what is due goes out, and then it says when something comes next */
  const phones = () => get('devs', []).filter((d) => !d.gone), before = (p) => String(p.before).split(',').map(Number).filter((x) => x > 0).sort((a, b) => b - a);
  function round(t) {
    const S = get('set', null); if (!S || !phones().length) return [t + DAY, Infinity]; let T = study(S, t); const on = S.prefs.on, next = [], work1 = [], soon = (x) => { if (x > t) next.push(x); }, late = (x) => work1.push(Math.max(x, t + MIN) + 330e3), tries = get('tries', {});
    const go = (m) => { const k = (m.ks && m.ks[0]) || m.title, n = (tries[k] || 0) + 1, r = tell(S, m, t, n > 5); if (r === 'wait') soon((+all.here || 0) + AWAY + 1000); else if (r === 'done') delete tries[k]; else { tries[k] = n; soon(t + 3 * MIN * n); } };
    if (on.news[1]) for (const g of get('news', [])) { if (g.ts < t + MIN / 2) continue; const k = before(S.prefs), left = (g.ts - t) / MIN, m = k.filter((x) => left <= x + 0.3).pop(); if (m != null) { const n = Math.max(1, Math.round(left)); go({ kind: 'news', ks: [`news|${g.ts}|${m}`], to: '#floor', until: g.ts, title: `In ${n === 1 ? '1 minute' : n % 60 === 0 ? (n === 60 ? '1 hour' : `${n / 60} hours`) : `${n} minutes`}: ${g.what}`, text: g.text, a: { ...g.a, m: n } }); } for (const x of k) soon(g.ts - x * MIN); }
    if (on.plan[1]) for (const x of get('plan', [])) { if (x.at > t) { soon(x.at); if (x.open) soon(x.at - 8 * MIN); } else if (t <= x.until) go({ ...x.m, until: x.until }); }
    const mail = get('mail', []), rest = []; for (const x of mail) { if (t > x.until) continue; const o = on[x.m.kind]; if (!o || o[1]) go({ ...x.m, until: x.until }); if (!told(x.m.ks) || missing(x.m.ks)) rest.push(x); } if (mail.length !== rest.length) put('mail', rest);
    if (on.day[1] && S.store) { const p = parts(S, t), m = mins(S.prefs.at), k = `day|${p.day}`; if (p.wd > 0 && p.wd < 6 && p.mins > m && p.mins < m + 120 && (!told([k]) || missing([k]))) { try { if (!T) T = terminal(S); const q = T.Feeds.quotes.get('QQQ'); if (!q || !q.days) seat(T, candles(T, PLAN), t); const b = get('pilot', null), n = b && b.day / DAY === dayNo(t) ? b.open - (b.wait || 0) : 0; go({ ...T.AlertWords.brief(t, S.prefs, n ? `The AI Pilot has ${n} practice trade${n === 1 ? '' : 's'} open.` : ''), until: t + 3 * HOUR }); } catch (e) { soon(t + 10 * MIN); } } /* one minute after the page, which also knows what you earned yesterday */ soon(nextAt(S, t - MIN, S.prefs.at) + MIN); }
    signals(S, Date.now(), go, late, Math.min(...next, Infinity) - Date.now());
    put('tries', tries); const w = get('work', {}), b = get('pilot', null); for (const k of ['news', 'plan', 'pilot']) if (wants(S, k) && (S.store || k === 'news')) late(Math.max((w[k] && w[k].again) || 0, w[k] && w[k].day >= dayNo(t) ? (dayNo(t) + 1) * DAY + 2.5 * MIN : 0)); if (b && b.open && on.bot[1]) late(Math.max(b.at + (b.wait ? 20 : 60) * MIN, w.pulse || 0));
    return [next.length ? Math.min(...next) : t + 6 * HOUR, work1.length ? Math.min(...work1) : Infinity];
  }
  /* Google wakes it up every five minutes, but not to the second. Is something due before the next time, it waits for the right moment. It may work 90 minutes a day, so the waiting has a limit */
  function tick() {
    const end = Date.now() + 5 * MIN; for (let i = 0; i < 6; i++) { const began = Date.now(); if (!i) started = began;
      const lock = LockService.getScriptLock(); if (!lock.tryLock(8000)) return { ok: true }; let next = 0; try { open(); const r = round(Date.now()); next = r[0]; line('next', Math.min(...r)); line('beat', Date.now()); spend('ran', began, Date.now() - began + (i ? 0 : 1500)); /* Google counts the start too */ } finally { lock.releaseLock(); }
      const t = Date.now(), rest = next - t, day = Math.floor(t / DAY), slept = all.slept && all.slept.split('|')[0] === String(day) ? +all.slept.split('|')[1] : 0; if (rest > 285e3 || t + rest + 25e3 > end || slept > 45 * MIN || spent('ran', t) + Math.max(0, rest) > 84 * MIN) break; if (rest > 0) { line('slept', `${day}|${slept + rest}`); spend('ran', t, rest); Utilities.sleep(rest + 200); }
    } return { ok: true };
  }

  /* ============================================================ what the terminal and the phone may ask. Every question carries the secret word */
  function state() { const S = get('set', null), w = get('work', {}), t = Date.now(), p = get('pilot', null); return { ok: true, v: VERSION, now: t, pub: pub(), devs: get('devs', []).map(({ id, n, at, ok, gone, bad, bare }) => ({ id, n, at, ok, gone, bad, bare })), prefs: S ? S.prefs : null, stamp: S ? S.stamp : 0, main: S ? S.main || '' : '', work: Object.fromEntries(['news', 'plan', 'pilot'].filter((k) => w[k]).map((k) => [k, { at: w[k].at || 0, err: w[k].err && (w[k].bad || 0) > (w[k].at || 0) ? w[k].err : '' }])), eyes: all.eyes ? get('eyes', {}) : null, ran: spent('ran', t), beat: +all.beat || 0, next: +all.next || 0, plan: get('plan', []).filter((x) => x.at > t - HOUR).map((x) => [x.at, x.m.title]), news: get('news', []).filter((x) => x.ts > t).slice(0, 4).map((x) => [x.ts, x.what]), practice: p ? { at: p.at, day: p.day, open: p.open } : null, log: get('log', []) }; }
  const wake = () => line('next', 0), okPrefs = (p) => p && p.on && ['news', 'bot', 'plan', 'day'].every((k) => Array.isArray(p.on[k]));
  const first = (d, note1) => { const m = { kind: 'test', title: 'Your phone is connected.', text: 'The terminal writes to you here from now on. Tap to open it.', to: '#floor', a: { k: 'hello', n: d.n } }, r = send(m, Date.now(), false, d.id); if (note1) note(m, Date.now(), r); return r; };
  const DO = {
    hello(j) { pub(); if (clock) { if (j.again) clock(true); clock(); } return state(); },
    state,
    /* everything the page knows: your choice of messages, and the settings of the plan. From a phone only the choice comes */
    set(j) {
      const old = get('set', null), S = { ...(old || {}) }, main = !!j.store && (!S.main || S.main === j.me || !!j.take); if (okPrefs(j.prefs) && !(old && old.stamp > j.stamp)) Object.assign(S, { prefs: j.prefs, stamp: j.stamp || Date.now() }); if (!S.prefs) return { ok: false, say: 'The settings did not arrive.' };
      if (main) Object.assign(S, { main: j.me || '', store: j.store, zones: j.zones, tz: j.tz, usual: j.usual, useSize: j.useSize, money: j.money, bal: j.bal, base: j.base }); const needs = (o) => JSON.stringify([o.store, o.zones, o.tz, o.usual, o.useSize, o.money, o.prefs.who, o.prefs.med, wants(o, 'news'), wants(o, 'plan'), wants(o, 'bot')]); if (!old || JSON.stringify(old) !== JSON.stringify(S)) { if (!old || needs(old) !== needs(S)) S.changed = Date.now(); put('set', S); const w = get('work', {}); for (const k of ['news', 'plan', 'pilot']) if (w[k]) { delete w[k].again; w[k].n = 0; } put('work', w); wake(); }
      /* the steps the page has worked out itself. They help when Google's computers get no prices */
      if (main && Array.isArray(j.plan) && j.planAt > (+all.planAt || 0)) { put('plan', j.plan.slice(0, 8)); line('planAt', j.planAt); wake(); } return state();
    },
    add(j) {
      const d = j.dev; if (!d || !/^https:\/\//.test(d.e || '') || !d.p || !d.a) return { ok: false, say: 'The address of the phone is missing.' }; const devs = get('devs', []), was = devs.find((x) => x.e === d.e || (j.old && x.e === j.old) || (j.still && j.id && x.id === j.id)); if (j.still && !was) return { ok: false, no: 'removed', say: 'This phone was removed. Open the link on it again.' }; /* only a person connects a phone, it does not come back by itself */
      const l = devs.filter((x) => x !== was && x.e !== d.e && !(x.gone && Date.now() - x.gone > 30 * DAY)), n = { id: was ? was.id : PushLetter.to64(random(6)), n: String(d.n || (was && was.n) || 'Phone').slice(0, 40), e: d.e, p: d.p, a: d.a, at: was && j.still ? was.at : Date.now(), ...(was && j.still && was.bare ? { bare: 1 } : {}) }; /* when it was connected, by hand */
      put('devs', [...l, n].slice(-6)); if (clock) clock(); wake(); const r = j.still ? null : first(n, true); return { ...state(), id: n.id, sent: r };
    },
    /* the first letter did not reach the phone in a form that it can read. From now on its letters have no words, and it asks here for them */
    bare(j) { const l = get('devs', []), d = l.find((x) => x.id === j.id); if (!d) return { ok: false, say: 'This phone is not connected.' }; if (j.off) { if (d.bare) { delete d.bare; put('devs', l); } return { ok: true }; } d.bare = 1; delete d.gone; put('devs', l); const r = first(d, false); return { ...state(), sent: r }; },
    drop(j) { put('devs', get('devs', []).filter((d) => d.id !== j.id)); return state(); },
    tell(j) { const S = get('set', null), m = j.m; if (!S || !m || !m.title) return { ok: false, say: 'Nothing to send.' }; if (told(m.ks)) return { ok: true, twice: true }; const o = S.prefs.on[m.kind]; if (o && !o[1]) return { ok: true, off: true }; /* it was switched off on the phone, and the terminal does not know it yet */
      const t = Date.now(), r = send(m, t, hush(S, t)), again = r.miss.length > 0 && !!(m.ks && m.ks.length); if (again) { leave(m.ks, r.miss, t); put('mail', [...get('mail', []), { at: t, until: Math.min(m.until || Infinity, t + HOUR), m }].slice(-12)); wake(); } if (r.ok || again) mark(m.ks, t); note(m, t, r); return { ok: r.ok > 0 || again, sent: r, say: r.ok || again ? '' : r.why };
    },
    test(j) { const t = Date.now(), r = send(j.m, t, false, j.id); note({ ...j.m, kind: 'test' }, t, r); return { ...state(), sent: r }; },
    here(j) { line('here', Date.now()); if (Array.isArray(j.ks)) mark(j.ks.slice(0, 20).map(String), Date.now()); return { ok: true }; },
    /* the page watches your favourites itself. g: the first gaps of the week, when they changed */
    watch(j) { line('watch', j.off ? 0 : Date.now()); if (j.g) { const g = read(j.g); if (g && typeof g === 'object') put('gaps', g); } return { ok: true }; },
    /* the practice of the AI Pilot as the page knows it. The newer one counts, and what happened before is not told */
    /* the page on your phone shows the same practice as your computer */
    practice() { const p = get('pilot', null), S = get('set', null); return { ok: true, s: p ? p.s : '', bot: (S && S.store && S.store.ict_v6_bot) || '{}' }; },
    pilot(j) { const p = get('pilot', null), Z = j.s && JSON.parse(j.s); if (!Z || (p && p.day > Z.day)) return { ok: true, kept: true }; put('pilot', { s: j.s, at: Date.now(), day: Z.day, open: Z.live.filter((q) => q.x == null).length, wait: Z.live.filter((q) => !q.en).length }); const code = (q) => `${q.id}|${q.way}|${q.d}`, l = [...Z.live, ...Z.done.slice(-60)], m = get('told', { in: [], out: [] }), more = (a, b) => [...known(a, b), ...a].slice(-200); put('told', { in: more(m.in, l.filter((q) => q.t && q.en).map(code)), out: more(m.out, l.filter((q) => q.x != null).map(code)) }); wake(); return { ok: true }; },
    last(j) { const d = get('devs', []).find((x) => x.id === j.id), mine = get('lasts', []).filter((x) => !d || ((!x.d || x.d.includes(d.id)) && x.at >= d.at)) /* nothing from before it was connected */, hi = (x) => x.a && x.a.k === 'hello', l = mine.filter((x, i) => !(hi(x) && mine.slice(i + 1).some(hi))); /* the greeting once */ return { ok: true, m: l[l.length - 1] || null, l }; },
    /* everything at once, so that you see whether it works from Google's computers */
    work() { line('next', Math.min(...round(Date.now()))); return state(); },
    bye() { for (const k of Object.keys(all)) if (!/^code/.test(k)) box.deleteProperty(k); if (clock) clock(true); return { ok: true }; }
  };
  function post(text) {
    let j = null; try { j = JSON.parse(text); } catch (_) { return { ok: false, say: 'This question was not readable.' }; } if (!j || j.k !== WORD) return { ok: false, no: 'word', say: 'The secret word is wrong.' }; if (!Object.prototype.hasOwnProperty.call(DO, j.do)) return { ok: false, no: 'do', say: 'The helper does not know this.' };
    const lock = LockService.getScriptLock(); if (!lock.tryLock(25000)) return { ok: false, no: 'busy', say: 'The helper is busy. Try it again in a moment.' }; try { open(); return DO[j.do](j); } finally { lock.releaseLock(); }
  }
  return { start(site, word, c) { SITE = site; WORD = word; clock = c; return this; }, tick, post, VERSION, STALE, terminal, candles, inside: { round, state, get, put, open, parts, nextAt, shift, signals } };
})();
