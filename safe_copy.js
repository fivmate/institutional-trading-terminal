'use strict';
/* =====================================================================
 * A second copy of everything the terminal saves
 * A browser keeps the save of a page in one small store. If the drive runs
 * full, the browser can throw that store away, and with it every trade and
 * every setting. So the terminal puts a copy into the other store of the
 * same browser, on another place of the drive. Nothing leaves this device.
 *
 *   now     the newest copy, some seconds after a trade, else every three minutes
 *   before  what was here before a backup file was opened or a new start was chosen
 *
 * Every save carries a name of its own (BORN). Is the name gone, the save is
 * gone, and the page asks if it shall bring the copy back.
 * ===================================================================== */
window.SafeCopy = (() => {
  const A = window.App, B = window.DemoAccount.Backup, P = window.Panels, BORN = 'ict_v8_born', DB = 'itt_safe', BOX = 'copies', WAIT = 2500, EVERY = 3 * 60000;
  /* lists that the page can fetch or work out again */
  const AGAIN = /^ict_(v5_moves|v9_days|v47_breaking_wire|v8_after|v5_try|v8_days|v5_first_gaps)$/;
  const get = (k) => { try { return localStorage.getItem(k); } catch (_) { return null; } }, set = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (_) { return false; } };
  let db = null, last = '', soon = 0, before = null;

  const late = (ok) => setTimeout(() => ok(null), WAIT);
  const open = () => db || (db = new Promise((ok) => {
    let I = null; try { I = window.indexedDB; } catch (_) { /* not allowed here */ } if (!I) return ok(null); const w = late(ok), say = (v) => { clearTimeout(w); ok(v); };
    try { const r = I.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(BOX); r.onerror = () => say(null); r.onsuccess = () => { const d = r.result; d.onversionchange = () => { d.close(); db = null; }; d.onclose = () => { db = null; }; say(d); }; } catch (_) { say(null); }
  }));
  /* one step in the second store. work(store, give): give(x) is the answer. Whatever goes wrong there never stops the page */
  const step = (mode, work) => open().then((d) => new Promise((ok) => {
    if (!d) { db = null; return ok(null); } const w = late(ok); let out = null; const end = (v) => { clearTimeout(w); ok(v); };
    try { const t = d.transaction(BOX, mode); t.oncomplete = () => end(out); t.onerror = t.onabort = () => end(null); work(t.objectStore(BOX), (v) => { out = v; }); } catch (_) { db = null; end(null); }
  }));
  const read = (k) => step('readonly', (s, give) => { const r = s.get(k); r.onsuccess = () => give(r.result || null); });

  /* the save as it is at this moment */
  function made() { try { const x = JSON.parse(B.make()); for (const k of Object.keys(x.data)) if (AGAIN.test(k)) delete x.data[k]; return x; } catch (_) { return null; } }
  const pack = (x) => ({ born: x.data[BORN] || '', at: Date.now(), text: JSON.stringify(x) });
  /* what is in a copy, for the question and for the Control Room. Null: nothing worth bringing back */
  function facts(o) {
    try {
      const d = JSON.parse(o.text).data, l = JSON.parse(d.ict_apex_trades || '[]'), n = Array.isArray(l) ? l.length : 0, set0 = JSON.parse(d.ict_v6_setup || 'null'); if (!n && !(set0 && set0.done)) return null;
      const cash = parseFloat(d.ict_apex_balance); return { at: o.at, n, cash: Number.isFinite(cash) ? cash : window.DemoAccount.START };
    } catch (_) { return null; }
  }
  const words = (f) => `${f.n === 1 ? 'one trade' : f.n ? `${f.n} trades` : 'no trades yet'}, a balance of ${A.usd(f.cash)} and your settings`;

  async function keep() {
    clearTimeout(soon); soon = 0; const b = get(BORN); if (!b) return false; /* the save is gone while the page is open: the good copy stays as it is */
    const x = made(); if (!x) return false; const same = JSON.stringify(x.data); if (same === last) return true;
    const ok = await step('readwrite', (s, give) => { const g = s.get('now'); g.onsuccess = () => { const o = g.result; if (o && o.born !== b && facts(o)) s.put(o, 'before'); s.put(pack(x), 'now'); give(true); }; });
    if (ok) last = same; return !!ok;
  }
  /* before everything here is replaced: what is here now goes aside, so there is a way back */
  async function hold(next) {
    try { if (!Object.keys(JSON.parse(next).data).some((k) => /^ict_/.test(k))) return false; } catch (_) { return false; } /* no backup file: nothing will be replaced */
    const x = made(); if (!x || !facts({ text: JSON.stringify(x), at: 0 })) return false; last = '';
    return !!(await step('readwrite', (s, give) => { s.put(pack(x), 'before'); s.delete('now'); give(true); }));
  }
  /* a save without a name gets one */
  const mark = () => get(BORN) || set(BORN, Date.now().toString(36) + Math.random().toString(36).slice(2, 8));

  /* in the Control Room, page Saved data */
  const row = () => `<h3>Second copy</h3><p class="dim">The terminal also keeps a copy by itself, in another place of this browser. If the save gets lost, for example on a full drive, it asks at the next start and brings everything back.${before ? ` What was here before is kept too: ${A.esc(words(before))}.` : ''}</p>${before ? `<div class="row act"><button type="button" class="btn" data-safe="1">Go back to ${A.esc(A.full(before.at))}</button></div>` : ''}`;
  async function back() {
    const o = await read('before'), f = o && facts(o); if (!f) { P.toast('This copy could not be read.', 'down'); return; }
    if (!(await P.ask({ title: 'Go back?', text: `You get ${words(f)}, as it was on ${A.full(f.at)}. What is here now is kept, so you can come back the same way.`, yes: 'Go back', no: 'Stay here' }))) return;
    try { await hold(o.text); B.restore(o.text); mark(); location.reload(); } catch (e) { P.toast(A.esc(e.message || 'This copy could not be read.'), 'down'); }
  }

  /* at the start of the page. True: the copy comes back and the page loads again */
  async function start() {
    if (!A.canSave) return false; const here = get(BORN);
    if (!here) {
      const o = await read('now'), f = o && facts(o);
      if (f && await P.ask({ title: 'Your data is still here', text: `This browser has lost what the terminal had saved. That can happen when a drive runs full. A second copy from ${A.full(f.at)} is safe: ${words(f)}.`, yes: 'Bring it back', no: 'Start new' })) {
        try { B.restore(o.text); mark(); location.reload(); return true; } catch (e) { P.toast(A.esc(e.message || 'This copy could not be read.'), 'down'); }
      }
      mark();
    }
    const quick = () => { if (!soon) soon = setTimeout(keep, 2000); }; A.on('trade', quick); A.on('journal', quick); document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); }); setTimeout(keep, 15000); setInterval(keep, EVERY);
    read('before').then((o) => { before = o && facts(o); }); return false;
  }
  return { start, keep, hold, mark, back, row };
})();
