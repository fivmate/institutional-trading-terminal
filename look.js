/**
 * Institutional Trading Terminal // Look
 * Two looks for the whole terminal, each with a day and a night, changed at any time without a reload:
 *   Filament  the market as one thin wire in front of a wall. By day it throws a shadow, at night it glows
 *   Halo      a disc in front of a light. One turn is one day, the light shows the hours
 * Colours live in looks.css, this file remembers the choice and tells every room about it.
 */
window.Look = (function () {
  'use strict';
  const A = window.App, page = document.documentElement, KEY = 'ict_v5_look', { $, $$ } = A, MAN = 'Manrope, "Segoe UI", sans-serif', RED = '"Red Hat Text", "Segoe UI", sans-serif', night = matchMedia('(prefers-color-scheme: dark)');
  /* candles of one ink: the rising one is full, the falling one has the second colour of the look */
  const two = (up, down, bg) => ({ bg, bullBody: up, bearBody: down, bullWick: up, bearWick: down, bullBorder: up, bearBorder: down });
  /* what the chart writes with. chip: behind small words, tag: the live price, hold: the crosshair */
  const inks = (o) => ({ halo: o.halo, chip: o.chip, soft: o.soft, ink: o.ink, buy: o.text, sell: o.mid, win: o.text, loss: o.down, day: o.text, open: o.lit, mid: o.soft, cone: o.mid, news: o.lit, own: o.lit, pick: o.lit, tag: o.tag || o.text, tagInk: o.tagInk || o.bg, hold: o.text, holdInk: o.bg });
  /* wall, face and lit are the colours of the picture: the wall, the disc, and the light or the pin */
  const THEMES = {
    'wire-light': { name: 'Filament day', note: 'One thin wire in front of a white wall.', ground: '#f6f7f7', art: 'wire', bright: true, font: MAN, wall: '#f6f7f7', pin: ['#8a9096', '#22262a', '#07090b'], candles: two('#0e1114', '#e2400e', '#f6f7f7'), inks: inks({ bg: '#f6f7f7', text: '#0e1114', ink: '14,17,20', soft: '#5f656b', mid: '#8e959b', down: '#c63808', lit: '#0e1114', halo: 'rgba(246,247,247,.88)', chip: 'rgba(255,255,255,.96)' }) },
    'wire-dark': { name: 'Filament night', note: 'The same wire at night. Now it glows.', ground: '#0c0d0e', art: 'wire', font: MAN, wall: '#0c0d0e', candles: two('#f5f3f0', '#ff7146', '#0c0d0e'), inks: inks({ bg: '#0c0d0e', text: '#f5f3f0', ink: '245,243,240', soft: '#98989a', mid: '#77787a', down: '#ff855f', lit: '#f5f3f0', halo: 'rgba(12,13,14,.86)', chip: 'rgba(7,8,8,.94)' }) },
    'halo-light': { name: 'Halo day', note: 'A white disc on a wall, daylight behind it.', ground: '#e3e6e8', art: 'halo', bright: true, font: RED, wall: '#e3e6e8', face: '#f3f5f6', lit: '#ffffff', candles: two('#15191d', '#7a838c', '#e3e6e8'), inks: inks({ bg: '#e3e6e8', text: '#15191d', ink: '21,25,29', soft: '#555c63', mid: '#7f878d', down: '#a32e19', lit: '#15191d', halo: 'rgba(227,230,232,.88)', chip: 'rgba(244,246,247,.96)' }) },
    'halo-dark': { name: 'Halo night', note: 'The same disc, a warm lamp behind it.', ground: '#0d0e10', art: 'halo', font: RED, wall: '#0d0e10', face: '#101114', lit: '#ffdcb6', candles: two('#f4f0ea', '#686a70', '#0d0e10'), inks: inks({ bg: '#0d0e10', text: '#f4f0ea', ink: '244,240,234', soft: '#9f9b96', mid: '#7d7a77', down: '#f39a82', lit: '#ffd9b0', tag: '#ffd3a3', tagInk: '#22140a', halo: 'rgba(13,14,16,.86)', chip: 'rgba(8,9,10,.94)' }) }
  };
  const LOOKS = { wire: { name: 'Filament', note: 'The last hours as one thin wire. By day it throws a shadow, at night it glows.' }, halo: { name: 'Halo', note: 'A disc in front of a light. One turn is one day, and the light shows the hours.' } };
  /* The candles, rising and falling. The first set belongs to the look and carries its name. All others stand on the same wall, with one pair for the day and one for the night: one colour and graphite, or two colours.
     Measured: every colour stands out from its wall at least 3 to 1, and rising and falling can be told apart by colour blind eyes too */
  const CANDLES = {
    theme: { name: '' }, gold: { name: 'Gold', day: ['#a9780f', '#1a1f24'], night: ['#ecc272', '#646a72'] }, jade: { name: 'Jade', day: ['#12916a', '#1a1f24'], night: ['#78ddb6', '#646a72'] }, cobalt: { name: 'Cobalt', day: ['#2746e8', '#7a838c'], night: ['#849cff', '#646a72'] },
    violet: { name: 'Violet', day: ['#6238d8', '#7a838c'], night: ['#b9a3ff', '#646a72'] }, amber: { name: 'Blue and amber', day: ['#2746e8', '#b86a00'], night: ['#849cff', '#ffb14a'] }, classic: { name: 'Green and red', day: ['#088c79', '#cc2a26'], night: ['#34c9ad', '#ec4450'] }
  };
  /* hollow: rising candles are only an edge. Outline: all are */
  const SHAPES = { full: 'Full', hollow: 'Hollow', wire: 'Outline' };
  /* the sets from before, and what comes closest to them now */
  const WAS = { hollow: 'theme', ictbw: 'theme', tv: 'classic', obsidian: 'classic', ictlight: 'jade', cyber: 'cobalt' };
  const L = A.look, now = () => THEMES[L.theme], light = () => !!now().bright;
  /* the other time of day, and the other look at the same time of day */
  const other = (k = L.theme) => k.replace(/-(light|dark)$/, (m) => (m === '-light' ? '-dark' : '-light')), today = (k = L.theme) => k.replace(/(light|dark)$/, night.matches ? 'dark' : 'light');
  /* a look that was saved before these four: the watch was dark, the glass room was bright. Nothing saved: day and night follow this device */
  function settle(o) { if (!THEMES[o.theme]) { const was = o.theme || o.skin; o.auto = !was; o.theme = was && !/^(daylight|ivory-light)$/.test(was) ? 'wire-dark' : was ? 'wire-light' : today('wire-light'); } else if (o.auto) o.theme = today(o.theme); delete o.skin;
    if (o.candles === 'hollow') o.shape = 'hollow'; if (!SHAPES[o.shape]) o.shape = 'full'; o.candles = WAS[o.candles] || o.candles; if (!CANDLES[o.candles] && !(o.candles === 'custom' && o.custom)) o.candles = 'theme';
    if (o.custom && !o.own) { const c = o.custom; if (/^#(17181c|ffffff|f6f7f7|0c0d0e|e3e6e8|0d0e10)$/.test(c.bg)) delete c.bg; if (c.bullWick === c.bullBody) delete c.bullWick; if (c.bearWick === c.bearBody) delete c.bearWick; } o.own = 1; /* your own colours were saved together with the wall they stood on. Now the wall follows the look, until you choose one */
  }
  settle(L);

  const bright = (hex) => { const n = parseInt(hex.slice(1, 7), 16); return 0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255) > 115; };
  /* your own colours: what you did not choose follows the look, and a wick follows its candle */
  const own = () => { const c = L.custom || {}, q = { ...now().candles, ...c }; return { ...q, bullWick: c.bullWick || q.bullBody, bearWick: c.bearWick || q.bearBody }; };
  const pair = (k) => { const c = CANDLES[k]; return k === 'custom' ? own() : c && c.day ? two(...c[light() ? 'day' : 'night'], now().ground) : now().candles; };
  const cut = (c, bg) => ({ ...c, bg, bullBorder: c.bullBody, bearBorder: c.bearBody, bullBody: L.shape === 'full' ? c.bullBody : bg, bearBody: L.shape === 'wire' ? bg : c.bearBody });
  /* the colours of one set in the shape that was chosen */
  const set = (k = L.candles) => { const c = pair(k); return cut(c, c.bg); };
  /* the same candles on another ground, for the pictures of the trades. Candles that were made for a dark wall of your own would not be seen on a bright page, there the look helps out */
  const on = (bg) => { const c = pair(L.candles); return cut(bright(c.bg) === light() ? c : now().candles, bg); };
  /* on a wall of your own the chart writes with the inks of the day or of the night, whichever can be read there */
  function inksOn(bg) { if (bg === now().ground) return now().inks; const n = parseInt(bg.slice(1, 7), 16), c = `${n >> 16},${(n >> 8) & 255},${n & 255}`; return { ...THEMES[`${now().art}-${bright(bg) ? 'light' : 'dark'}`].inks, halo: `rgba(${c},.88)`, chip: `rgba(${c},.95)` }; }
  const theme = () => { const t = set(); return { t: { ...t, inks: inksOn(t.bg) }, kind: 'mono' }; };
  /* the two buttons at the top always show what they bring */
  function dress() {
    const day = $('#dayBtn'), art = $('#artBtn'), put = (b, icon, key, say) => { if (!b) return; $('use', b).setAttribute('href', icon); b.title = `${say} (${key})`; b.setAttribute('aria-label', `Change to ${say}`); };
    put(day, light() ? '#i-moon' : '#i-sun', 'T', light() ? 'Night' : 'Day'); put(art, now().art === 'wire' ? '#i-halo' : '#i-filament', 'L', now().art === 'wire' ? 'Halo' : 'Filament');
  }
  const memo = new Map();
  function paint() {
    page.dataset.theme = L.theme; memo.clear(); $('meta[name="theme-color"]').content = now().ground; dress();
    const [art, day] = L.theme.split('-'); for (const b of $$('[data-look-pick]')) b.setAttribute('aria-pressed', String(b.dataset.lookPick === art)); for (const b of $$('[data-day-pick]')) b.setAttribute('aria-pressed', String(b.dataset.dayPick === (L.auto ? 'auto' : day))); A.emit('look');
  }
  const choose = (o) => { Object.assign(L, o); A.write(KEY, L); paint(); };
  /* the new look opens like light from the button that was pressed */
  let busy = false, next = null; const hear = (was) => window.SoundFX && window.SoundFX.play(was !== now().art ? 'theme' : light() ? 'on' : 'off'); /* the other look has its own sound already, day and night sound like a light switch */
  function turn(k = other(), from = null, o = { auto: false }) {
    if (!THEMES[k]) return; if (busy) { next = [k, o, from]; return; } if (k === L.theme) { if (!!L.auto !== o.auto) choose(o); return; } const set = { theme: k, ...o }, was = now().art; if (!document.startViewTransition || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) { choose(set); return hear(was); }
    const r = from && from.getBoundingClientRect(), x = r && r.width ? r.left + r.width / 2 : innerWidth - 90, y = r && r.width ? r.top + r.height / 2 : 38, far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)); busy = true; page.classList.add('theming');
    const t = document.startViewTransition(() => { choose(set); hear(was); }), end = () => { busy = false; page.classList.remove('theming'); const n = next; next = null; if (n) turn(n[0], n[2], n[1]); };
    t.ready.then(() => page.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 850, easing: 'cubic-bezier(.35,.05,.2,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => { /* a faster click ended it */ }); t.updateCallbackDone.catch(() => { /* same */ }); t.finished.then(end, end);
  }
  night.addEventListener('change', () => { if (L.auto) turn(today(), null, { auto: true }); });
  /* while the light opens, the browser shows a picture of the page and a click lands on nothing. So look which button lies under it */
  const BUTTONS = '[data-look-pick], [data-day-pick], #dayBtn, #artBtn', under = (e) => (busy ? $$(BUTTONS).find((b) => { const r = b.getBoundingClientRect(); return r.width && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; }) : null);
  const ends = () => (next ? next[0] : L.theme); /* where it will be when the running change is over */
  /* the look and the time of day are two choices: a new look keeps the time of day, and a time picked by hand ends the automatic one */
  function press(b) { const [art, day] = ends().split('-'), a = b.dataset.lookPick || (b.id === 'artBtn' ? (art === 'wire' ? 'halo' : 'wire') : art), d = b.dataset.dayPick || (b.id === 'dayBtn' ? (day === 'light' ? 'dark' : 'light') : ''); if (d === 'auto') turn(today(`${a}-${day}`), b, { auto: true }); else turn(`${a}-${d || day}`, b, { auto: d ? false : !!L.auto }); }
  document.addEventListener('click', (e) => { const b = (e.target.closest && e.target.closest(BUTTONS)) || under(e); if (b) press(b); });
  addEventListener('storage', (e) => { if (e.key !== KEY) return; const n = A.read(KEY, null); if (n && THEMES[n.theme]) { Object.assign(L, n); paint(); } }); /* the same choice in a second tab */
  /* the logo for everything that is painted: three candles, the gap in the middle is lit */
  function logo(p, x, y, h, ink, lit = '#3c5cff') { const k = h / 27; p.fillStyle = ink; for (const [a, b, c] of [[0, 17, 10], [9, 3, 21], [18, 0, 10]]) { p.beginPath(); p.roundRect(x + a * k, y + b * k, 7 * k, c * k, 1.5 * k); p.fill(); } p.fillStyle = lit; p.fillRect(x + 9 * k, y + 10 * k, 7 * k, 7 * k); }
  /* a colour of the look for everything that is drawn */
  const css = (name) => { if (!memo.has(name)) memo.set(name, getComputedStyle(page).getPropertyValue(name).trim()); return memo.get(name); };

  paint(); return { THEMES, LOOKS, CANDLES, SHAPES, set, on, own, theme, choose, turn, other, paint, light, now, css, logo, get id() { return L.theme; }, get art() { return now().art; }, get auto() { return !!L.auto; }, get font() { return now().font; } };
})();
