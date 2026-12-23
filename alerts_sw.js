/**
 * Institutional Trading Terminal // The background file
 * It wakes up when a message comes, draws its picture and shows it, also when the terminal is closed. A tap opens the right room.
 * It keeps nothing. Only the address of your own helper waits for it in a small box, and the phone page puts it there (phone_link.js).
 */
importScripts('alert_art.js');
const BOX = 'itt-phone', SPOT = 'phone-link', API = 'https://script.google.com/macros/s/', APPLE = /iPhone|iPad|iPod|Macintosh.+Version\/[\d.]+.+Safari/.test(navigator.userAgent);
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

const link = async () => { try { const r = await (await caches.open(BOX)).match(SPOT); return r ? await r.json() : null; } catch (_) { return null; } }, windows = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true });
async function ask(l, o) { const c = new AbortController(), k = setTimeout(() => c.abort(), 25e3); try { const r = await fetch(`${API}${l.id}/exec`, { method: 'POST', body: JSON.stringify({ k: l.word, ...o }), credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', signal: c.signal }); return await r.json(); } catch (_) { return null; } finally { clearTimeout(k); } }
/* the terminal is open and you look at it: then it shows the message itself, as a card */
async function inside(m) {
  const l = (await windows()).filter((c) => c.visibilityState === 'visible' && c.focused); if (!l.length) return false;
  return Promise.race([new Promise((ok) => { for (const c of l) { const w = new MessageChannel(); w.port1.onmessage = (e) => { if (e.data === 'shown') ok(true); }; c.postMessage({ push: m }, [w.port2]); } }), new Promise((ok) => setTimeout(() => ok(false), 700))]);
}
async function seen(n) { try { const c = await caches.open(BOX); if (n) { await c.put('phone-seen', new Response(String(n))); return n; } const r = await c.match('phone-seen'); return r ? +(await r.text()) || 0 : 0; } catch (_) { return 0; } }
async function arrive(e) {
  let m = null; try { m = e.data ? e.data.json() : null; } catch (_) { /* no words in it */ } const read = !!(m && m.t), l = await link(); let list = read ? [m] : []; if (read && m.n) await seen(Math.max(m.n, await seen()));
  if (!read && l) { const r = await ask(l, { do: 'last', id: l.dev || '' }), all = ((r && r.l) || (r && r.m ? [r.m] : [])).filter((x) => x && x.t); if (all.length) { const was = await seen(); list = all.filter((x) => x.n > was); if (!list.length) list = all.slice(-1); await seen(all[all.length - 1].n); } } /* two letters may come at once: then it asks for all that it has not shown yet */
  if (!list.length) list = [{ t: 'Your terminal has news for you.', b: 'Tap to open it.', to: '#floor' }];
  for (const x of list) if (APPLE || !(await inside(x).catch(() => false))) await show(x, l); for (const c of await windows()) c.postMessage({ came: 1, read }); /* the page that connects a phone waits for its first message */
  if (read && l && l.dev && m.a && m.a.k === 'hello') await ask(l, { do: 'bare', id: l.dev, off: 1 }); /* the first letter came with its words, however late: this phone can read them */
}
async function show(m, l) {
  let art = []; try { art = await Promise.all([self.AlertArt.picture(m.a, l && l.look === 'day' ? 'day' : 'dark'), self.AlertArt.face(192), self.AlertArt.face(96, true)]); } catch (_) { /* then without a picture */ }
  const o = { body: m.b || '', tag: m.k || 'terminal', data: { to: m.to || '' }, timestamp: m.at || Date.now(), lang: 'en', silent: !!m.q, actions: [{ action: 'open', title: 'Show me' }, { action: 'set', title: 'Settings' }] }; if (!m.q) o.vibrate = [90, 60, 90]; if (art[0]) o.image = art[0]; if (art[1]) o.icon = art[1]; if (art[2]) o.badge = art[2];
  await self.registration.showNotification(m.t, o);
}
self.addEventListener('push', (e) => e.waitUntil(arrive(e)));

self.addEventListener('notificationclick', (e) => {
  e.notification.close(); const to = e.action === 'set' ? '#notifications' : (e.notification.data && /^#[a-z/]+$/.test(e.notification.data.to || '') && e.notification.data.to) || '';
  e.waitUntil(windows().then(async (l) => { const c = l.find((x) => x.url.startsWith(self.registration.scope)); if (!c) return self.clients.openWindow('./' + to); c.postMessage({ to }); return c.focus(); }));
});

/* Google, Apple or Mozilla gave this phone a new address: the helper must know it */
self.addEventListener('pushsubscriptionchange', (e) => e.waitUntil((async () => {
  const l = await link(); if (!l || !l.pub) return; const s = e.newSubscription || await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: l.pub }), j = s.toJSON(); await ask(l, { do: 'add', still: 1, id: l.dev || '', old: e.oldSubscription ? e.oldSubscription.endpoint : '', dev: { e: j.endpoint, p: j.keys.p256dh, a: j.keys.auth } });
})().catch(() => { /* the terminal does it when it is opened the next time */ })));
