/**
 * Institutional Trading Terminal // Look
 * Two themes for the whole terminal, changed at any time without a reload: Chronograph (slate, steel, salmon) and Daylight Glass
 * (a white room with coloured glass). Colours live in styles.css, this file remembers the choice and tells every room about it.
 */
window.Look = (function () {
  'use strict';
  const A = window.App, page = document.documentElement, KEY = 'ict_v5_look', { $$ } = A;
  const THEMES = {
    chronograph: { name: 'Chronograph', note: 'Dark. A salmon watch on slate, polished steel, blue hands.', ground: '#121316', candles: { bg: '#17181c', bullBody: '#e6dfd2', bearBody: '#b86a48', bullWick: '#e6dfd2', bearWick: '#d98f6b', bullBorder: '#fffdf8', bearBorder: '#eda883' } },
    daylight: { name: 'Daylight Glass', note: 'Bright. Coloured glass in a white room, sun from the side.', ground: '#eef0f0', candles: { bg: '#ffffff', bullBody: '#2fc6bf', bearBody: '#ee5595', bullWick: '#00706d', bearWick: '#a80f4c', bullBorder: '#00706d', bearBorder: '#a80f4c' } }
  };
  const CANDLES = {
    theme: { name: 'Theme candles' }, shine: { name: 'Theme, polished' },
    tv: { name: 'Classic teal', bg: '#0f1420', bullBody: '#089981', bearBody: '#f23645', bullWick: '#089981', bearWick: '#f23645' }, ictbw: { name: 'Newsprint', bg: '#050608', bullBody: '#f8fafc', bearBody: '#475569', bullWick: '#e2e8f0', bearWick: '#64748b' },
    ictlight: { name: 'Green and black', bg: '#ffffff', bullBody: '#4caf50', bearBody: '#000000', bullWick: '#4caf50', bearWick: '#000000', bullBorder: '#000000', bearBorder: '#000000' }, obsidian: { name: 'Green and red', bg: '#04060b', bullBody: '#00e699', bearBody: '#ff3358', bullWick: '#00f5a0', bearWick: '#ff5c7c' }, cyber: { name: 'Cyan and rose', bg: '#040610', bullBody: '#22d3ee', bearBody: '#f43f5e', bullWick: '#67e8f9', bearWick: '#fb7185' }
  };
  const L = A.look;
  /* a look that was saved before the two themes: only the bright one of the old six was bright */
  if (!THEMES[L.theme]) { L.theme = L.skin === 'ivory-light' ? 'daylight' : 'chronograph'; L.candles = 'theme'; } delete L.skin; if (!CANDLES[L.candles] && L.candles !== 'custom') L.candles = 'theme';

  const now = () => THEMES[L.theme], light = () => L.theme === 'daylight', own = () => ({ ...now().candles });
  /* kind: metal and glass are the candles of the themes, flat is everything with its own colours */
  function theme() { const k = L.candles; if (k === 'custom' && L.custom) return { t: { ...own(), ...L.custom, bullBorder: '', bearBorder: '' }, kind: 'flat' }; return k !== 'theme' && k !== 'shine' && CANDLES[k] ? { t: CANDLES[k], kind: 'flat' } : { t: { ...own(), shine: k === 'shine' }, kind: light() ? 'glass' : 'metal' }; }
  function paint() {
    page.dataset.theme = L.theme; document.querySelector('meta[name="theme-color"]').content = now().ground;
    for (const b of $$('[data-theme-pick]')) b.setAttribute('aria-pressed', String(b.dataset.themePick === L.theme)); A.emit('look');
  }
  const choose = (o) => { Object.assign(L, o); A.write(KEY, L); paint(); };
  /* the new theme opens like light from the button that was pressed */
  let busy = false, next = null; const hear = () => window.SoundFX && window.SoundFX.play('theme'); /* already the sound of the new theme */
  function turn(k = light() ? 'chronograph' : 'daylight', from = null) {
    if (!THEMES[k]) return; if (busy) { next = k; return; } if (k === L.theme) return; if (!document.startViewTransition || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) { choose({ theme: k }); return hear(); }
    const r = from && from.getBoundingClientRect(), x = r && r.width ? r.left + r.width / 2 : innerWidth - 90, y = r && r.width ? r.top + r.height / 2 : 38, far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)); busy = true; page.classList.add('theming');
    const t = document.startViewTransition(() => { choose({ theme: k }); hear(); }), end = () => { busy = false; page.classList.remove('theming'); const n = next; next = null; if (n && n !== L.theme) turn(n, document.querySelector(`[data-theme-pick="${n}"]`)); };
    t.ready.then(() => page.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 850, easing: 'cubic-bezier(.35,.05,.2,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => { /* a faster click ended it */ }); t.updateCallbackDone.catch(() => { /* same */ }); t.finished.then(end, end);
  }
  /* while the light opens, the browser shows a picture of the page and a click lands on nothing. So look which button lies under it */
  const under = (e) => (busy ? $$('[data-theme-pick]').find((b) => { const r = b.getBoundingClientRect(); return r.width && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; }) : null);
  document.addEventListener('click', (e) => { const b = (e.target.closest && e.target.closest('[data-theme-pick]')) || under(e); if (b) turn(b.dataset.themePick, b); });
  addEventListener('storage', (e) => { if (e.key === KEY) { const n = A.read(KEY, null); if (n && THEMES[n.theme]) { Object.assign(L, n); paint(); } } }); /* the same choice in a second tab */
  /* the logo for everything that is painted: three candles, the gap in the middle is lit */
  function logo(p, x, y, h, ink, lit = '#3c5cff') { const k = h / 27; p.fillStyle = ink; for (const [a, b, c] of [[0, 17, 10], [9, 3, 21], [18, 0, 10]]) { p.beginPath(); p.roundRect(x + a * k, y + b * k, 7 * k, c * k, 1.5 * k); p.fill(); } p.fillStyle = lit; p.fillRect(x + 9 * k, y + 10 * k, 7 * k, 7 * k); }
  /* a colour of the theme for everything that is drawn */
  const css = (name) => getComputedStyle(page).getPropertyValue(name).trim();

  paint(); return { THEMES, CANDLES, theme, choose, turn, paint, light, css, logo, get id() { return L.theme; }, get font() { return light() ? 'Geist, "Helvetica Neue", "Segoe UI", sans-serif' : 'Jost, "Century Gothic", "Segoe UI", sans-serif'; } };
})();
