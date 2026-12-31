/**
 * Institutional Trading Terminal // The way to your phone
 *
 * A push message of this website reaches your phone, also when the computer is off. A web page cannot send one by itself, so a small helper does it (helper_core.js).
 * It runs in your own free Google account. This file writes the few lines that you paste there, talks to the helper, shows the code for the camera,
 * and it is the page that opens on the phone. The address of the helper and its secret word stay in this browser and on your phone, they are not part of a backup file.
 */
window.PhoneLink = (function () {
  'use strict';
  const A = window.App, P = window.Panels, F = window.Feeds, S = window.SoundFX, W = window.AlertWords, { $, esc, ico } = A, MIN = 6e4, HOUR = 36e5, DAY = 864e5;
  const LINK = 'phone_link', BOX = 'itt-phone', SPOT = 'phone-link', API = 'https://script.google.com/macros/s/', WEB = /^https?:$/.test(location.protocol), SITE = WEB && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname) /* neither Google nor your phone can open an address inside this computer */ ? `${location.origin}${location.pathname.replace(/[^/]*$/, '')}` : 'https://fivmate.github.io/institutional-trading-terminal/';
  const ua = navigator.userAgent, apple = /iPhone|iPad|iPod/.test(ua) || (/Mac/.test(navigator.platform || '') && navigator.maxTouchPoints > 1), mac = !apple && /Mac/.test(navigator.platform || ''), touch = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches, alone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const b64 = (a) => btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), some = (n) => b64(crypto.getRandomValues(new Uint8Array(n))), tail = (s) => String(s || '').slice(-24);

  /* ============================================================ what this browser knows: { word, id: the address of the helper, main: this terminal did the setup, dev, end } */
  let link = null, now = null, seen = 0, asking = null, trouble = '';
  function load() { const l = A.read(LINK, null); link = l && typeof l.word === 'string' && l.word.length > 15 ? l : null; }
  const keep = () => { if (link) A.write(LINK, link); else try { localStorage.removeItem(LINK); } catch (_) { /* nothing was saved */ } }, on = () => !!(link && link.id), main = () => on() && !!link.main; load();
  const paint = () => { if (window.Alerts) window.Alerts.paint(); };
  addEventListener('storage', (e) => { if (e.key === LINK) { load(); paint(); } });

  /* ============================================================ the text for Google. It stays the same for ever: the real work is in two files of this website, and the helper reads them there */
  const loader = (word, site = SITE) => `/* Institutional Trading Terminal: the phone helper.
   This text belongs into your own Google account. It sends the messages of your terminal to your phone, also when your computer is off.
   It can do two things: ask web addresses, and wake itself up every five minutes. It cannot see your mail, your files or your calendar.
   Show it to nobody: WORD is the key between your terminal, this helper and your phone. */
var SITE = '${site}';
var WORD = '${word}';

function doPost(e) {
  var text = e && e.postData ? e.postData.contents : '';
  if (text.indexOf(WORD) > 0 && text.indexOf('"fresh":1') > 0) CacheService.getScriptCache().remove('code');
  return ContentService.createTextOutput(JSON.stringify(work_(function (h) { return h.post(text); }))).setMimeType(ContentService.MimeType.JSON);
}
function doGet() { return ContentService.createTextOutput('The phone helper of your trading terminal is running. You can close this page.'); }

function tick() {
  var next = Number(PropertiesService.getScriptProperties().getProperty('next') || 0);
  if (Date.now() > next - 330000) work_(function (h) { return h.tick(); });
}
function work_(ask) {
  try { return ask(eval(code_() + '\\n;TerminalHelper').start(SITE, WORD, clock_)); } catch (e) { return { ok: false, no: 'code', say: String((e && e.message) || e) }; }
}
function code_() {
  var cache = CacheService.getScriptCache(), box = PropertiesService.getScriptProperties(), text = cache.get('code'), i;
  if (text) return text;
  try {
    text = UrlFetchApp.fetchAll([SITE + 'helper_push.js', SITE + 'helper_core.js']).map(function (r) { return r.getContentText('UTF-8'); }).join('\\n');
    if (text.indexOf('TerminalHelper') < 0) throw new Error('This is not the helper.');
    cache.put('code', text, 3600);
    for (i = 0; i * 8000 < text.length; i++) box.setProperty('code' + i, text.substr(i * 8000, 8000));
    box.setProperty('codes', String(i));
  } catch (e) {
    text = '';
    for (i = 0; i < Number(box.getProperty('codes') || 0); i++) text += box.getProperty('code' + i) || '';
    if (!text) throw new Error('Your website did not answer: ' + SITE);
  }
  return text;
}
function clock_(off) {
  var l = ScriptApp.getProjectTriggers();
  if (off) l.forEach(function (x) { ScriptApp.deleteTrigger(x); });
  else if (!l.length) ScriptApp.newTrigger('tick').timeBased().everyMinutes(5).create();
}
`;

  /* ============================================================ one question to the helper. Plain text, so that every browser may ask from every page */
  async function ask(o, ms = 40e3, to = link) {
    if (!to || !to.id) return { ok: false, no: 'link', say: 'The phone is not connected.' }; const c = new AbortController(), k = setTimeout(() => c.abort(), ms), url = `${API}${to.id}/exec`;
    try { const r = await fetch(url, { method: 'POST', body: JSON.stringify({ k: to.word, ...o }), cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: c.signal }), t = await r.text(); try { const j = JSON.parse(t); if (j.ok) trouble = ''; else if (j.no && !(j.no === 'do' && o.do === 'watch')) trouble = wrong(j); return j; } catch (_) { return fail({ ok: false, no: 'page' }); } }
    catch (_) { if (c.signal.aborted) return fail({ ok: false, no: 'slow' }); try { await fetch(url, { mode: 'no-cors', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' }); return fail({ ok: false, no: 'closed' }); } catch (_) { return fail({ ok: false, no: 'net' }); } } finally { clearTimeout(k); }
  }
  const fail = (r) => { r.say = trouble = wrong(r); return r; };
  function wrong(r) {
    return { net: 'Google could not be reached. Is the internet there?', slow: 'Your helper took too long to answer. Try it again in a minute.', closed: 'Google did not let the terminal in. Is the address complete, and did you choose “Anyone” under “Who has access”?', page: 'Google answered with a page and not with the helper. Is it the address of the web app, and did you choose “Anyone” under “Who has access”?', word: 'This helper has another secret word. Copy the text once more, paste it in Google, save it, and deploy it again.', busy: 'Your helper is busy. Try it again in a moment.', link: 'The phone is not connected.' }[r.no]
      || (r.no === 'code' ? (/did not answer/.test(r.say) ? 'Your website on the web does not have the new files yet. Upload them first, then try it again.' : `Your helper stopped: ${String(r.say || '').slice(0, 140)}`) : r.say || 'The helper did not answer.');
  }
  /* what is the state of the helper? Asked again after half a minute at the earliest */
  function look(fresh = false) { if (!on() || asking || (!fresh && Date.now() - seen < 3e4)) return asking; asking = ask({ do: 'state' }).then((r) => { seen = Date.now(); asking = null; if (r.ok) { take(r); if (!main() && r.prefs && window.Alerts && (window.Alerts.prefs.stamp || 0) > (r.stamp || 0)) changed(); /* a switch pressed here that did not arrive */ } paint(); return r; }); return asking; }
  function take(r) { now = r; seen = Date.now(); trouble = ''; if (r.pub && link && link.pub !== r.pub) { link.pub = r.pub; keep(); } if (r.prefs && window.Alerts) window.Alerts.adopt(r.prefs, r.stamp || 0); if (main() && r.main && link.me && r.main !== link.me) { link.main = false; keep(); } if (link && link.dev && r.devs && !r.devs.some((d) => d.id === link.dev)) forget(); }
  /* this device was removed on the computer: it does not come back by itself */
  function forget() { if (link.main) { delete link.dev; delete link.end; } else link = null; keep(); quit(); try { caches.delete(BOX); } catch (_) { /* not there */ } }

  /* ============================================================ what the helper needs to know: your settings, your plan, the clock on your wall. No price, no trade, no name */
  const KEYS = ['ict_v47_settings', 'ict_v5_engine', 'ict_v5_rules', 'ict_v5_plan', 'ict_v7_ticks', 'ict_v7_night_set', 'ict_v45_custom_news', 'ict_v45_news_prefs', 'ict_v5_pairs', 'ict_v5_favs', 'ict_v6_bot', 'ict_v8_watch'], tables = new Map();
  /* when does the clock of a place jump? [from when, how far from UTC] for last year, this year and the next one */
  function table(tz) {
    const y = new Date(F.now()).getUTCFullYear(), k = `${tz}|${y}`; if (tables.has(k)) return tables.get(k); const at = (t) => window.Clock.offset(t, tz), o = []; let a = Date.UTC(y - 1, 0, 1), was = at(a); const end = Date.UTC(y + 2, 0, 1); o.push([a, was]);
    for (let t = a + 7 * DAY; t < end; a = t, t += 7 * DAY) { const v = at(t); if (v === was) continue; let lo = a, hi = t; while (hi - lo > 15 * MIN) { const m = lo + Math.floor((hi - lo) / 2 / (15 * MIN)) * 15 * MIN; if (m <= lo) break; if (at(m) === was) lo = m; else hi = m; } o.push([hi, v]); was = v; } tables.set(k, o); return o;
  }
  let cash = 0; function pack() {
    const store = {}; for (const k of KEYS) { try { const v = localStorage.getItem(k); if (v != null && v.length < 3e4) store[k] = v; } catch (_) { /* nothing is saved here */ } } store.ict_v8_plan_set = '{"on":false}'; const own = W.home().timezone, set = A.set.timezone, zones = { local: table('local') }; for (const z of [own, set]) if (z !== 'local') zones[z] = table(z);
    const m = window.MyPlan ? Math.round(window.MyPlan.money()) : 0, NS = window.NightShift, x = A.account.stats(); if (!cash || Math.abs(m - cash) > cash * 0.01) cash = m; return { store, zones, tz: own, usual: NS && NS.usual ? Object.fromEntries(['QQQ', 'SPY', 'XAU/USD'].filter((id) => NS.usual[id]).map((id) => [id, NS.usual[id]])) : {}, useSize: !!(NS && NS.useSize), money: cash, base: Math.round(x.curve.length ? x.curve[0].v : A.account.balance) };
  }
  let sent = '', wait = 0, busy = false, again = 0, day = 0;
  const choice = () => window.Alerts.shared(), body = () => JSON.stringify([pack(), choice()]);
  /* sends what has changed. force: also when nothing did */
  async function sync(force = false) {
    if (!main() || !A.lead || busy || !A.canSave) return null; const s = body(), t = F.now(), fresh = Math.floor((t - 6 * MIN) / DAY); if (!force && s === sent && fresh === day) return null; if (!force && Date.now() < again) return null; busy = true;
    try { let steps = null; try { if (window.MyPlan && !['load', 'none'].includes(window.MyPlan.view(t).id)) steps = W.steps(t, t + 27 * HOUR); } catch (_) { /* the helper works them out itself */ } const p = window.Alerts.prefs, r = await ask({ do: 'set', me: link.me, take: force ? 1 : 0, ...pack(), prefs: choice(), stamp: p.stamp || 0, ...(steps ? { plan: steps, planAt: t } : {}) }); if (r.ok) { sent = s; if (steps) day = fresh; take(r); paint(); } else again = Date.now() + 5 * MIN; return r; } finally { busy = false; }
  }
  /* the options were changed, here or on the phone */
  function changed() { clearTimeout(wait); wait = setTimeout(async () => { if (!on()) return; if (main()) { await sync(); return; } const r = await ask({ do: 'set', prefs: choice(), stamp: window.Alerts.prefs.stamp || 0 }); if (r.ok) take(r); paint(); }, 1200); }
  /* the practice of the AI Pilot goes along, so that both know the same trades */
  let told = ''; async function practice() { const Z = window.Pilot && window.Pilot.S; if (!main() || !A.lead || !Z || !Z.day || window.Pilot.busy) return; const k = `${Z.day}|${Z.live.map((q) => `${W.code(q)}${q.t ? 1 : 0}${q.x != null ? 1 : 0}`).join()}`; if (k === told) return; let s = null; try { s = localStorage.getItem('ict_v6_pilot'); } catch (_) { /* nothing is saved here */ } if (!s) return; told = k; const r = await ask({ do: 'pilot', s }); if (!r.ok) told = ''; }
  /* while this page watches your favourites, the helper does not read them too. It gets the first gaps of the week along, so that it counts the same points later */
  let eyesAt = 0, gapsOf = ''; async function eyes() {
    const W1 = window.StudyWatch; if (!main() || !A.lead || !W1 || Date.now() < eyesAt || W1.words().s !== 'on') return; eyesAt = Date.now() + 4.5 * MIN; let g = ''; try { g = localStorage.getItem('ict_v10_first_gaps') || ''; } catch (_) { /* nothing is saved here */ }
    const r = await ask({ do: 'watch', ...(g && g !== gapsOf && g.length < 60000 ? { g } : {}) }); if (r.ok) gapsOf = g; else if (r.no === 'do') eyesAt = Date.now() + 20 * MIN;
  }
  let pinged = 0; function here(active) { if (!main() || !A.lead || !active || Date.now() - pinged < 1.9 * MIN) return; pinged = Date.now(); ask({ do: 'here' }); }
  /* you have read it on the computer, so the phone does not say it a second time */
  function shown(ks) { if (!main() || !A.lead || !ks.length) return; pinged = Date.now(); ask({ do: 'here', ks }); }
  /* the other way round: the page on the phone takes over the practice and the markets that the helper has from your computer */
  async function share() { if (!on() || main()) return; const r = await ask({ do: 'practice' }); for (let i = 0; i < 40 && window.Pilot.busy; i++) await A.wait(3000); if (r.ok && r.s) window.Pilot.adopt(r.s, r.bot); }
  A.on('minute', () => { sync(); practice(); eyes(); if (on() && $('#alBox')) look(); }); A.on('bot', changed); /* another level or other markets: the helper hears it at once, not at the next full minute */

  /* ============================================================ messages that this page sends. One after the other, and again when the internet was away */
  const queue = [], PAUSE = [4, 10, 25, 60, 90, 120, 180, 300]; let running = false;
  async function pump() { if (running) return; running = true; try { while (queue.length) { const j = queue[0], end = (say) => { queue.shift(); j.done(say); }; if (!main()) { end('The phone is not connected any more.'); continue; } if (j.m.until && F.now() > j.m.until) { end('It came too late, so it was left out.'); continue; } const r = await ask({ do: 'tell', m: j.m }); if (r.ok) { end(r.off ? 'You switched this kind off on the phone.' : ''); if (r.off) look(true); } else if (['net', 'slow', 'busy'].includes(r.no) && j.n < PAUSE.length) await A.wait(PAUSE[j.n++] * 1000); else end(r.say === 'gone' ? 'The phone does not take messages any more. Connect it again.' : r.say || wrong(r)); } } finally { running = false; } }
  const send = (m, done) => { queue.push({ m: { kind: m.kind, ks: m.ks, title: m.title, text: m.text, to: m.to, until: m.until, a: m.a }, done, n: 0 }); pump(); }; addEventListener('online', () => { if (queue.length) pump(); });

  /* ============================================================ the setup on the computer, in four steps */
  const U = { open: false, step: 1, err: '', busy: false, copied: false, more: false, had: 0 };
  function guide(open) { Object.assign(U, { open, err: '', busy: false, step: on() ? 4 : link ? Math.max(2, U.step) : 1, copied: false, had: now ? now.devs.length : 0, since: now ? now.now : 0 }); paint(); if (open) { const e = $('#alGuide'); if (e) e.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); if (U.step === 4) watch(); } }
  /* on the page that connects a phone only its own messages show, at the top */
  const kind = (k) => ($('#joinPhone[open]') ? `${k} pj-t` : k);
  async function copy(text, say) { try { await navigator.clipboard.writeText(text); } catch (_) { const t = document.createElement('textarea'); t.value = text; t.className = 'sr'; ($('dialog[open]') || document.body).append(t); t.select(); let good = false; try { good = document.execCommand('copy'); } catch (__) { /* told below */ } t.remove(); if (!good) { P.toast('This browser does not let the page copy. Mark the text yourself and copy it.', kind('down'), 9000); return false; } } if (say) P.toast(say, kind('up')); return true; }
  async function copyText() { if (!link) { link = { word: some(18), main: true, me: some(6), id: '' }; keep(); if (!A.read(LINK, null)) P.toast('This browser does not let the page save, so the phone must be connected again next time.', 'down', 9000); } if (await copy(loader(link.word))) { U.copied = true; if (U.step < 2) U.step = 2; paint(); } }
  /* the address that Google shows at the end. Also the bare id is good */
  function read(raw) {
    const s = String(raw || '').trim(), m = /script\.google\.com\/(?:a\/macros\/[^/\s]+|a\/[^/\s]+\/macros|macros)\/s\/([\w-]{20,})\/(exec|dev)/.exec(s); if (m && m[2] === 'exec') return { id: m[1] }; if (/^AKfyc[\w-]{20,}$/.test(s)) return { id: s };
    return { err: m ? 'This is only the test address, it ends with /dev. Press Deploy, then New deployment, and copy the address that ends with /exec.' : /script\.google\.com/.test(s) ? 'This is the address of the editor. Press Deploy, then New deployment. The right address begins with https://script.google.com/macros/s/ and ends with /exec.' : 'This is not the address yet. It begins with https://script.google.com/macros/s/ and ends with /exec.' };
  }
  async function connect(raw) {
    const x = read(raw); U.err = x.err || ''; if (!x.id || !link) { paint(); return false; } U.busy = true; paint(); const to = { ...link, id: x.id }, r = await ask({ do: 'hello', fresh: 1 }, 90e3, to); U.busy = false; if (!r.ok) { U.err = wrong(r); paint(); return false; }
    link = { ...to, main: true, me: link.me || some(6), at: Date.now() }; keep(); take({ ...r, main: '' }); /* whoever does the setup is the main terminal from now on */ sent = gapsOf = ''; eyesAt = 0; U.had = r.devs.length; U.since = r.now; U.step = 4; const f = $('#alAddr'); if (f) f.value = ''; S.play('placed'); paint(); await sync(true); practice(); watch(); return true;
  }
  /* waits until the phone has said yes */
  let turn = 0; async function watch() { const my = ++turn, end = Date.now() + 20 * MIN; while (my === turn && U.open && U.step === 4 && on() && Date.now() < end) { await A.wait(4000); if (my !== turn || !U.open || document.hidden) continue; const r = await ask({ do: 'state' }); if (my !== turn || !r.ok) { paint(); continue; } const was = U.had; take(r); if (!U.since) U.since = r.now; const d = r.devs.filter((x) => !x.gone), fresh = d.filter((x) => x.at > U.since).pop(); if (fresh || d.length > was) { U.open = false; U.had = d.length; S.play('target'); P.toast(`<b>${esc((fresh || d[d.length - 1]).n)} is connected.</b><br>The first message is on its way.`, 'up', 9000, window.Alerts.inside() ? { k: 'hello', n: (fresh || d[d.length - 1]).n } : null); } paint(); } }
  const address = () => (on() ? `${SITE}#phone/${link.id}.${link.word}` : '');
  async function leave() { if (!(await P.ask({ title: 'Disconnect your phone?', text: 'The helper in your Google account forgets everything and stops. You can connect it again at any time.', yes: 'Disconnect', no: 'Keep it' }))) return; const l = link; link = null; now = null; sent = told = gapsOf = ''; eyesAt = 0; keep(); Object.assign(U, { open: false, step: 1, copied: false }); try { await caches.delete(BOX); } catch (_) { /* not there */ } paint(); if (l && l.main) ask({ do: 'bye' }, 30e3, l); else if (l && l.dev) { ask({ do: 'drop', id: l.dev }, 30e3, l); quit(); } }
  async function quit() { try { const g = await navigator.serviceWorker.getRegistration(), s = g && g.pushManager && await g.pushManager.getSubscription(); if (s) await s.unsubscribe(); } catch (_) { /* nothing to end */ } }
  async function drop(id) { const d = now && now.devs.find((x) => x.id === id); if (!d || !(await P.ask({ title: `Remove ${d.n}?`, text: 'It gets no messages any more. The other devices stay.', yes: 'Remove', no: 'Keep it' }))) return; const r = await ask({ do: 'drop', id }); if (r.ok) take(r); if (link && link.dev === id) { link = null; keep(); quit(); } paint(); }
  async function test(m, id) { const r = await ask({ do: 'test', m, id }); if (r.devs) take(r); return r; }
  async function repair() { const r = await ask({ do: 'hello', fresh: 1, again: 1 }, 90e3); if (r.ok) { take(r); await sync(true); const w = await ask({ do: 'work' }, 280e3); if (w.ok) take(w); } paint(); return r; }

  function steps() {
    if (!U.open) return ''; const ctrl = mac ? 'Cmd' : 'Ctrl', li = (n, title, html) => `<li class="${U.step === n ? 'now' : U.step > n ? 'done' : ''}"><span class="al-n">${U.step > n ? ico('check') : n}</span><div><b>${title}</b>${U.step >= n || n === 1 ? html : ''}</div></li>`, url = address();
    if (on()) return `<div class="al-steps al-last" id="alGuide"><div class="al-qr">${url ? window.QrCode.svg(url) : ''}</div><div><h4>Now your phone</h4><p>Point the camera of your phone at this code and open the page. Press <b>Allow messages</b> there.</p><p>On an iPhone the page shows one step more: the terminal must be on the Home Screen (iOS 16.4 or newer).</p><div class="row"><button type="button" class="btn" data-al="linkcopy">Copy the link</button><span class="al-wait" role="status"><i></i>Waits for your phone</span></div>${trouble ? `<p class="bad" role="alert">${esc(trouble)}</p>` : ''}<p class="al-fine">Show this code to nobody. Whoever has it can send messages to your phone and read your plan.</p></div></div>`;
    return `<ol class="al-steps" id="alGuide">${li(1, 'Copy the helper', `<p>A short text, written for you. It holds a secret word, so show it to nobody.</p><div class="row"><button type="button" class="btn ${U.step === 1 ? 'sun' : 'line'}" data-al="text">${U.copied ? `${ico('check')}Copied` : U.step > 1 ? 'Copy it again' : 'Copy the text'}</button></div>`)}${li(2, 'Put it into your Google account', `<ol class="al-sub"><li>Open Google. A new, empty project appears.<div class="row"><a class="btn sun" href="https://script.new/" target="_blank" rel="noopener noreferrer" data-al-go="2">Open Google</a></div></li><li>Click into the white field with the few lines. Press <kbd>${ctrl}</kbd> <kbd>A</kbd>, then <kbd>${ctrl}</kbd> <kbd>V</kbd>. Save it with <kbd>${ctrl}</kbd> <kbd>S</kbd>.</li><li>At the top right press <b>Deploy</b>, then <b>New deployment</b>. Press the gear and choose <b>Web app</b>.</li><li>Under “Who has access” choose <b>Anyone</b>. Then press <b>Deploy</b>.</li><li>Press <b>Authorize access</b> and choose your account. Google warns about every program it has not checked. This one is your own text: press <b>Advanced</b>, then the line that begins with <b>Go to</b>, and allow it.</li></ol><p class="al-fine">“Anyone” means: whoever knows the secret address and the secret word. Only your terminal and your phone know them. The helper can ask web addresses and wake itself up. It cannot see your mail, your files or your calendar.</p>`)}${li(3, 'Bring the address here', `<p>Google now shows the address of your web app. Copy it into this field.</p><form class="al-key" data-al="addr"><input type="text" id="alAddr" name="a" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://script.google.com/macros/s/…/exec" aria-label="The address of your web app"${U.busy ? ' disabled' : ''} /><button type="submit" class="btn sun"${U.busy ? ' disabled' : ''}>${U.busy ? 'Asks your helper…' : 'Check it'}</button></form>${U.err ? `<p class="bad" role="alert">${esc(U.err)}</p>` : ''}`).replace(/<\/b><\/div><\/li>$/, '</b><p class="dim">When Google shows you an address.</p></div></li>')}${li(4, 'Open it on your phone', '').replace(/<\/b><\/div><\/li>$/, '</b><p class="dim">With the camera of your phone, and one press on Allow.</p></div></li>')}</ol>`;
  }

  /* ============================================================ the phones that are connected, and what comes next */
  const stamp = (t) => { const a = W.parts(t).day - W.parts(F.now()).day; return `${a === 0 ? '' : a === -1 ? 'yesterday ' : a === 1 ? 'tomorrow ' : `${window.Clock.date(t, W.home())}, `}${W.time(t)}`; };
  function devices() {
    if (!on()) return ''; if (!now) return trouble ? `<section class="al-phones" aria-label="Your phones"><p class="bad" role="alert">${esc(trouble)}</p><div class="row"><button type="button" class="btn" data-al="repair">Try it again</button><button type="button" class="btn line" data-al="leave">Disconnect</button></div></section>` : '<p class="al-ask" role="status"><i class="al-dot"></i>Asks your helper…</p>'; const w = now.work || {}, asleep = now.beat && Date.now() - now.beat > 45 * MIN && now.next < Date.now() - 45 * MIN;
    const l = now.devs.map((d) => `<li${d.gone ? ' class="gone"' : ''}>${ico('phone')}<div><b>${esc(d.n)}${link.dev === d.id ? ' <i>this one</i>' : ''}</b><small>${d.gone ? 'It takes no messages any more. Open the link on it again.' : d.bad ? `The last message did not get through (${esc(d.bad)}).` : d.ok ? `Last message ${esc(stamp(d.ok))}` : 'Connected'}</small></div>${d.gone || now.devs.length < 2 ? '' : `<button type="button" class="btn line s" data-al="test" data-k="${esc(d.id)}">Test</button>`}<button type="button" class="btn line s" data-al="drop" data-k="${esc(d.id)}" aria-label="Remove ${esc(d.n)}">${ico('bin')}</button></li>`).join('');
    const p = window.Alerts.prefs, k = W.marks(p), next = [...(p.on.plan[1] ? now.plan.map(([t, s]) => [t, s, 'playbook']) : []), ...(p.on.news[1] ? now.news.flatMap(([ts, s]) => k.map((m) => [ts - m * MIN, W.newsTitle(s, m), 'bell'])) : [])].filter((x) => x[0] > F.now()).sort((a, b) => a[0] - b[0]).slice(0, 4);
    const bad = trouble || (asleep ? `Your helper has not woken up since ${stamp(now.beat)}.` : w.plan && w.plan.err ? 'Your helper cannot read prices right now. It uses the steps that this computer worked out.' : w.pilot && w.pilot.err ? `Your helper could not follow the practice of the AI Pilot: ${w.pilot.err}` : '');
    return `<section class="al-phones" aria-label="Your phones"><ul>${l || '<li class="none"><div><b>No phone yet</b><small>The helper is ready. Open the code on your phone.</small></div></li>'}</ul>${bad ? `<p class="bad" role="alert">${esc(bad)} <button type="button" class="al-in" data-al="repair">Wake it up</button></p>` : ''}${next.length && l ? `<h4>Comes next</h4><ol class="al-next">${next.map(([t, s, i]) => `<li><time>${esc(stamp(t))}</time><span>${ico(i)}${esc(s)}</span></li>`).join('')}</ol>` : ''}<div class="row">${main() || !touch ? `<button type="button" class="btn line s" data-al="guide" aria-expanded="${U.open}">${U.open ? 'Close the code' : 'Add a phone'}</button>` : ''}<button type="button" class="btn line s" data-al="leave">Disconnect</button></div></section>`;
  }

  /* ============================================================ on the phone: the page behind the code */
  let J = null, install = null; const dlg = () => $('#joinPhone'); addEventListener('beforeinstallprompt', (e) => { install = e; if (J || (link && link.dev)) { e.preventDefault(); joinPaint(); } });
  const code = (s) => { const m = /(?:#phone\/)?([\w-]{20,})\.([\w-]{16,})\s*$/.exec(String(s || '').trim()); return m ? { id: m[1], word: m[2] } : null; }, can = () => WEB && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  async function model() { try { const h = await navigator.userAgentData.getHighEntropyValues(['model']); if (h.model) return h.model; } catch (_) { /* older browser */ } return /iPad/.test(ua) || (apple && !/iPhone/.test(ua)) ? 'iPad' : apple ? 'iPhone' : /Android/.test(ua) ? 'Android phone' : /Windows/.test(ua) ? 'Windows computer' : mac ? 'Mac' : 'Computer'; }
  /* the background file has no memory of its own, so the address waits for it in a small box */
  const save = async (l) => { try { const c = await caches.open(BOX); await c.put(SPOT, new Response(JSON.stringify({ id: l.id, word: l.word, pub: l.pub || '', dev: l.dev || '', look: window.Look.id }))); } catch (_) { /* then without */ } }, saved = async () => { try { const r = await (await caches.open(BOX)).match(SPOT); return r ? await r.json() : null; } catch (_) { return null; } };
  function open(l) {
    J = { id: l.id, word: l.word, pub: '', step: !l.id ? 'code' : apple && !alone() ? 'iphone' : can() ? 'ask' : 'other', busy: false, err: '' }; if (l.id) save(J); let d = dlg(); if (!d) { d = document.createElement('dialog'); d.id = 'joinPhone'; d.className = 'pj'; d.setAttribute('aria-labelledby', 'pjT'); d.innerHTML = `<div class="pj-in"><p class="pj-brand"><svg aria-hidden="true"><use href="#logo" /></svg><span>Institutional Trading Terminal</span></p><div class="pj-fan" aria-hidden="true"><canvas width="720" height="360"></canvas><canvas width="720" height="360"></canvas><canvas width="720" height="360"></canvas></div><div class="pj-body"></div></div>`; document.body.append(d); d.addEventListener('click', joinClick); d.addEventListener('cancel', (e) => { if (J && J.busy) e.preventDefault(); }); d.addEventListener('close', () => { if (J && J.step === 'code') A.write('itt_phone_asked', 1); J = null; }); d.addEventListener('submit', (e) => { e.preventDefault(); const c = code($('#pjCode').value); if (c) open(c); else if (J) { J.err = 'This is not the code. Go back to Safari, press “Copy the code” there, and paste it here.'; joinPaint(); } }); }
    if (!d.open) d.showModal(); const L = window.Look.id, show = [{ k: 'plan', s: 1, w: 'Night plan', l: [['Nasdaq 100', '$1,250']], from: '06:00', to: '20:00' }, { k: 'trade', s: 1, n: 'Gold', w: 'AI Pilot', et: '3,612.4', st: '3,548.0', l: [20, 24, 22, 29, 31, 27, 35, 38, 34, 41, 46, 43, 40, 47, 53, 50, 56, 61, 58, 55, 62, 68, 66, 73, 77, 74, 81, 86], e: 68, sl: 30 }, { k: 'news', m: 15, h: '19:30', e: ['US jobs report'], x: 'gold and the Nasdaq', big: 1 }]; $$c(d).forEach((c, i) => window.AlertArt.draw(c.getContext('2d'), 720, 360, show[i], L)); joinPaint(); if (!l.id) return;
    ask({ do: 'state' }, 60e3, J).then((r) => { if (!J || J.id !== l.id) return; if (r.ok) { J.pub = r.pub; J.err = ''; } else J.err = wrong(r); joinPaint(); });
  }
  const $$c = (d) => [...d.querySelectorAll('canvas')];
  function joinPaint() {
    const d = dlg(), b = d && d.querySelector('.pj-body'); if (!b || !J) return; d.dataset.step = J.step; const h = (t) => `<h2 id="pjT">${t}</h2>`, err = J.err ? `<p class="bad" role="alert">${esc(J.err)}</p>` : '', skip = '<button type="button" class="pj-skip" data-j="shut">Not now, open the terminal</button>';
    A.swap(b, J.step === 'done' ? `<span class="pj-ok">${ico('check')}</span>${h(J.first === 'late' ? 'Connected, but still quiet.' : 'This phone is connected.')}<p>${J.first === 'late' ? 'No message has come yet. Look in the settings of your phone: notifications must be allowed for this browser, and no battery saver may stop it.' : `${J.first === 'here' ? 'Your first message is here.' : 'The first message is on its way.'} You choose what comes, and when, in the Control Room under Notifications.`}</p><div class="pj-row">${J.first === 'late' ? '<button type="button" class="btn" data-j="again">Send it again</button>' : ''}${install ? '<button type="button" class="btn sun" data-j="home">Put it on the Home Screen</button>' : ''}<button type="button" class="btn ${install ? 'line' : 'sun'}" data-j="shut">Open the terminal</button></div>`
      : J.step === 'code' ? `${h('Messages on this iPhone')}<p>Did you copy a code in Safari? Paste it here. Without a code, just open the terminal.</p>${err}<form class="pj-row"><input type="text" id="pjCode" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Paste the code" aria-label="The code" /><button type="submit" class="btn sun">Go on</button></form>${skip}`
      : J.step === 'iphone' ? `${h('First, put it on your Home Screen')}<p>An iPhone allows messages only to apps on the Home Screen. It needs iOS 16.4 or newer.</p><ol class="pj-list"><li>In Safari press the Share button, the square with the arrow.</li><li>Choose <b>Add to Home Screen</b>, then <b>Add</b>.</li><li>Open the terminal from the Home Screen. It goes on by itself, or it asks for a code.</li></ol><div class="pj-row"><button type="button" class="btn sun" data-j="code">Copy the code</button></div>${skip}`
      : J.step === 'other' ? `${h('This browser takes no messages')}<p>Open the same link in Chrome, Edge, Firefox or Samsung Internet. Inside another app, look for “Open in browser”.</p><div class="pj-row"><button type="button" class="btn sun" data-j="url">Copy the link</button></div>${skip}`
      : `${h(touch ? 'Your terminal, on your phone' : 'Messages on this device')}<p>Big news, the steps of your plan and the trades of the AI Pilot. They reach you also when the computer is off.</p>${J.step === 'denied' ? `<p class="bad" role="alert">${apple ? 'Messages are blocked. Open Settings, then Notifications, then the terminal, and allow them.' : 'Your browser blocks messages of this page. Touch the sign at the left of the address line, then Permissions, then Notifications, and allow them.'}</p>` : ''}${err}<div class="pj-row"><button type="button" class="btn sun" data-j="allow"${J.busy || (!J.pub && !J.err) ? ' disabled' : ''}>${J.busy ? 'Connects…' : !J.pub && !J.err ? 'Asks your helper…' : J.err ? 'Try it again' : 'Allow messages'}</button></div>${skip}`);
  }
  /* has the first message really come? The background file says so. If it has not, something on the way may have changed the letter, so the helper then sends letters without words, and the phone asks it for them */
  let came = 0, words = 0; const full = (me) => { if (!me || !me.bare || me.asks || words < me.t0) return; me.bare = false; ask({ do: 'bare', id: me.dev, off: 1 }, 60e3, me); }; /* a letter with words has come after all. It was only slow, so this phone gets whole letters again */
  if (WEB && 'serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => { if (e.data && e.data.came) { came = Date.now(); if (e.data.read) { words = came; full(J); } if (J && J.first === 'late') { J.first = 'here'; joinPaint(); } } });
  async function arrived(t, ms) { const end = Date.now() + ms; while (came < t && Date.now() < end) await A.wait(250); return came >= t; }
  async function first(me, t, r) {
    let good = !!(r && r.sent && r.sent.ok) && await arrived(t, 30e3); if (!good) { const t2 = Date.now(); Object.assign(me, { t0: t, asks: true }); const b = await ask({ do: 'bare', id: me.dev }, 60e3, me); me.asks = false; me.bare = !!b.ok; full(me); good = await arrived(b.ok && b.sent && b.sent.ok ? t2 : t, b.ok ? 30e3 : 0); }
    me.first = good ? 'here' : 'late'; if (J === me) joinPaint();
  }
  async function joinClick(e) {
    const b = e.target.closest('[data-j]'); if (!b || !J) return; const k = b.dataset.j; if (k === 'shut') { dlg().close(); return; } if (k === 'again') { const me = J; me.first = ''; joinPaint(); first(me, Date.now(), null); return; } if (k === 'code') { if (await copy(`${J.id}.${J.word}`)) P.toast('<b>Copied.</b> Paste it in the terminal on the Home Screen, under Control Room, Notifications.', kind('up'), 9000); return; } if (k === 'url') { copy(`${SITE}#phone/${J.id}.${J.word}`, 'Copied.'); return; }
    if (k === 'home' && install) { const x = install; install = null; try { x.prompt(); await x.userChoice; } catch (_) { /* they said no */ } joinPaint(); return; } if (k !== 'allow' || J.busy) return;
    if (!J.pub) { J.err = ''; joinPaint(); const r = await ask({ do: 'state' }, 60e3, J); if (!J) return; if (r.ok) J.pub = r.pub; else J.err = wrong(r); joinPaint(); return; }
    J.busy = true; J.err = ''; J.step = 'ask'; joinPaint(); const me = J; let p = 'default'; try { p = await Notification.requestPermission(); } catch (_) { p = Notification.permission; } if (p !== 'granted') { me.busy = false; me.step = p === 'denied' ? 'denied' : 'ask'; if (p !== 'denied') me.err = 'No answer came. Press the button again, then Allow.'; joinPaint(); return; }
    try { const s = await subscribe(me.pub), t0 = Date.now(), r = await ask({ do: 'add', dev: { n: await model(), ...s } }, 60e3, me); if (!r.ok) throw new Error(wrong(r)); link = { id: me.id, word: me.word, pub: me.pub, dev: r.id, end: tail(s.e), at: Date.now(), ...(main() && link.id === me.id ? { main: true, me: link.me } : {}) }; keep(); await save(link); take(r); me.dev = r.id; me.step = 'done'; S.play('target'); first(me, t0, r); } catch (x) { me.err = /did not|has another|could not|took too/i.test(x.message) ? x.message : `Your phone did not take the messages: ${x.message}`; } me.busy = false; joinPaint(); paint();
  }
  /* the address under which Google, Apple or Mozilla reach this phone. Only the helper knows the key that belongs to it */
  async function subscribe(pub) {
    const g = await navigator.serviceWorker.register('alerts_sw.js', { updateViaCache: 'none' }); await Promise.race([navigator.serviceWorker.ready, A.wait(9000)]); let s = await g.pushManager.getSubscription(); if (s && s.options && s.options.applicationServerKey && b64(new Uint8Array(s.options.applicationServerKey)) !== pub) { await s.unsubscribe(); s = null; }
    if (!s) s = await Promise.race([g.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: pub }), A.wait(45e3).then(() => { throw new Error('the message service of the browser did not answer. Try it again.'); })]); const j = s.toJSON(); return { e: j.endpoint, p: j.keys.p256dh, a: j.keys.auth };
  }
  /* the address can change. So the phone shows it to the helper again now and then, when the terminal is opened on it */
  async function renew() { if (!link || !link.dev || !link.pub || !can() || Notification.permission !== 'granted') return; try { const s = await subscribe(link.pub); save(link); if (tail(s.e) === link.end && Date.now() - (link.at || 0) < 4 * DAY) return; const r = await ask({ do: 'add', dev: { n: await model(), ...s }, still: 1, id: link.dev }); if (r.no === 'removed') { forget(); paint(); return; } if (r.ok) { link.end = tail(s.e); link.dev = r.id; link.at = Date.now(); keep(); take(r); } } catch (_) { /* the next time */ } }
  function boot() { const l = /^#phone\//.test(location.hash) ? code(location.hash) : null; if (/^#phone\//.test(location.hash)) history.replaceState(null, '', location.pathname + location.search); if (l) open(l); else if (WEB && alone() && !on()) saved().then((x) => { if (on()) return; if (x && x.id) open(x); else if (apple && !A.read('itt_phone_asked', 0)) open({}); }); }
  boot(); addEventListener('hashchange', () => { if (/^#phone\//.test(location.hash)) boot(); }); setTimeout(() => { renew(); if (main()) { sync(); practice(); } else share(); }, 14e3);

  return { ask, look, sync, changed, practice, here, shown, renew, send, queue, steps, devices, guide, copyText, connect, read, leave, drop, test, repair, open, code, copy, loader, pack, table, address, wrong, SITE, WEB, apple, touch, alone, get on() { return on(); }, get main() { return main(); }, get now() { return now; }, get link() { return link ? { ...link, word: '' } : null; }, get trouble() { return trouble; }, get J() { return J; }, U, get busy() { return busy || running; } };
})();
