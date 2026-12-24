/**
 * Institutional Trading Terminal // The picture of a message
 *
 * Every message brings its own small picture: a ring that shows how long until the news, the price line of a trade with its entry and its stop, the way from buy to sell, the hours of a day.
 * It is drawn on the spot, in the look you use: with a thin wire (Filament) or a disc in front of a light (Halo), by day or at night.
 * The page draws it, and the background file of the phone (alerts_sw.js) too. It is always twice as wide as high.
 */
(function (root) {
  'use strict';
  const W = 1024, H = 512, TAU = Math.PI * 2, FACE = '"Segoe UI Variable Display","Segoe UI",Roboto,"SF Pro Display",system-ui,sans-serif';
  /* shade: the shadow a wire throws by day. glow: its light at night. lamp: the light behind the disc */
  const LOOK = {
    'wire-light': { wall: '#f6f7f7', wash: '255,255,255,1', ink: '#0e1114', dim: '#5c6268', thin: 'rgba(14,18,22,.15)', mid: 'rgba(14,18,22,.36)', down: '#d23c0a', shade: 'rgba(18,24,32,.36)' },
    'wire-dark': { night: 1, wall: '#0c0d0e', wash: '255,226,196,.05', ink: '#f7f4f0', dim: '#a6a5a3', thin: 'rgba(255,248,240,.15)', mid: 'rgba(255,248,240,.36)', down: '#ff7e57', glow: 'rgba(255,206,156,.95)' },
    'halo-light': { halo: 1, wall: '#e1e4e7', wash: '255,255,255,.4', ink: '#15191d', dim: '#50575e', thin: 'rgba(20,26,32,.16)', mid: 'rgba(20,26,32,.36)', down: '#a32e19', shade: 'rgba(20,26,32,.24)', face: '#f3f5f6', lamp: '255,255,255' },
    'halo-dark': { halo: 1, night: 1, wall: '#0d0e10', wash: '255,211,163,.05', ink: '#f6f2ec', dim: '#a8a49e', thin: 'rgba(255,240,222,.15)', mid: 'rgba(255,240,222,.36)', down: '#f39a82', glow: 'rgba(255,200,140,.7)', face: '#111215', lamp: '255,206,150' }
  };
  /* on the page the picture has the letters of the page. In the background, where a phone message is made, no letters can be loaded, so there it takes those of the system */
  let own = ''; const font = (w, z) => `${w} ${z}px ${own}${FACE}`;
  function words(x, s, px, py, w, z, c, align = 'left', max = 0) { x.font = font(w, z); x.fillStyle = c; x.textAlign = align; x.textBaseline = 'alphabetic'; if (max) { let k = z; while (k > z * 0.6 && x.measureText(s).width > max) x.font = font(w, (k -= 1)); if (x.measureText(s).width > max) { while (s.length > 3 && x.measureText(`${s}…`).width > max) s = s.slice(0, -1); s = `${s.trim()}…`; } } x.fillText(s, px, py); return x.measureText(s).width; }
  /* a long text in some lines. Gives the height it took */
  function lines(x, s, px, py, w, z, c, max, most = 2, lead = 1.16) { x.font = font(w, z); const l = []; let r = ''; for (const k of String(s).split(' ')) { if (r && x.measureText(`${r} ${k}`).width > max) { l.push(r); r = k; } else r = r ? `${r} ${k}` : k; } if (r) l.push(r); const cut = l.slice(0, most); if (l.length > most) { let e = cut[most - 1]; while (e.length > 3 && x.measureText(`${e}…`).width > max) e = e.slice(0, -1); cut[most - 1] = `${e.trim()}…`; } cut.forEach((q, i) => words(x, q, px, py + i * z * lead, w, z, c, 'left')); return cut.length * z * lead; }
  const box = (x, a, b, w, h, r) => { x.beginPath(); if (x.roundRect) x.roundRect(a, b, w, h, r); else x.rect(a, b, w, h); };
  /* a shadow or a light does not grow with the picture by itself, so its size is set here */
  const soft = (x, C, c, blur, dx = 0, dy = 0) => { x.shadowColor = c; x.shadowBlur = blur * C.k; x.shadowOffsetX = dx * C.k; x.shadowOffsetY = dy * C.k; };
  function ground(x, C, gx, gy) { x.fillStyle = C.wall; x.fillRect(0, 0, W, H); const [r, g, b, a] = C.wash.split(','), q = x.createRadialGradient(gx, gy, 0, gx, gy, 620); q.addColorStop(0, `rgba(${r},${g},${b},${a})`); q.addColorStop(1, `rgba(${r},${g},${b},0)`); x.fillStyle = q; x.fillRect(0, 0, W, H); }
  function logo(x, px, py, z, C) { x.save(); x.translate(px, py); x.scale(z / 32, z / 32); x.fillStyle = C.ink; for (const [a, b, w, h] of [[4, 20, 6, 8], [12, 6, 6, 20], [20, 4, 6, 8]]) x.fillRect(a, b, w, h); x.fillStyle = C.night ? '#5f7bff' : '#3c5cff'; x.fillRect(12, 12, 6, 8); x.restore(); }
  /* the wire: by day it throws a shadow on the wall, at night it glows */
  function wire(x, C, way, w = 4.5, col = C.ink) { x.save(); x.lineJoin = x.lineCap = 'round'; x.lineWidth = w; x.strokeStyle = col; if (C.night) { soft(x, C, C.glow, C.halo ? 30 : 54); way(); x.stroke(); soft(x, C, C.glow, 16); } else soft(x, C, C.shade, 18, 9, 24); way(); x.stroke(); x.restore(); }
  /* the point at its end */
  function pin(x, C, px, py, r = 12, col = C.ink, open = false) { x.save(); if (C.night) soft(x, C, C.glow, 34); else soft(x, C, C.shade, 12, 6, 14); x.beginPath(); x.arc(px, py, r, 0, TAU); x.fillStyle = open ? C.wall : col; x.fill(); x.restore(); if (open) { x.beginPath(); x.arc(px, py, r, 0, TAU); x.lineWidth = 4; x.strokeStyle = col; x.stroke(); } }
  const run = (x, pts) => () => { x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); };
  /* the part that is left: a wire bent to a ring, or the light behind a disc */
  function dial(x, C, cx, cy, r, part, col = C.ink) {
    const a0 = -Math.PI / 2, a1 = a0 + Math.min(0.9999, Math.max(0, part)) * TAU, arc = (q) => () => { x.beginPath(); x.arc(cx, cy, q, a0, a1); };
    if (!C.halo) { x.beginPath(); x.arc(cx, cy, r + 14, 0, TAU); x.lineWidth = 2; x.strokeStyle = C.thin; x.stroke(); if (part <= 0) return; wire(x, C, arc(r + 14), 5, col); if (part < 1) pin(x, C, cx + Math.cos(a1) * (r + 14), cy + Math.sin(a1) * (r + 14), 12, col); return; }
    x.save(); x.lineCap = 'butt'; for (const [blur, a, all] of C.night ? [[60, 0.35, 1], [90, 1, 0], [46, 1, 0], [18, 1, 0]] : [[60, 0.75, 1], [70, 1, 0], [40, 1, 0], [22, 1, 0]]) { soft(x, C, `rgba(${C.lamp},${a})`, blur); x.lineWidth = 16; x.strokeStyle = `rgba(${C.lamp},${all ? a * 0.4 : 1})`; if (all) { x.beginPath(); x.arc(cx, cy, r - 8, 0, TAU); } else arc(r - 6)(); if (all || part > 0) x.stroke(); }
    x.restore(); x.save(); if (!C.night) soft(x, C, 'rgba(20,26,32,.2)', 30, 6, 20); x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fillStyle = C.face; x.fill(); x.restore();
    /* by day, light on a light wall says too little: a fine line of ink inside the disc says it too */
    if (C.night || r < 60 || part <= 0 || part >= 1) return; x.save(); x.lineCap = 'round'; x.lineWidth = 3; x.strokeStyle = C.ink; arc(r - 18)(); x.stroke(); x.beginPath(); x.arc(cx + Math.cos(a1) * (r - 18), cy + Math.sin(a1) * (r - 18), 7, 0, TAU); x.fillStyle = C.ink; x.fill(); x.restore();
  }
  /* what to do: buying is a full plate, selling is an open one */
  function plate(x, C, say, right, top, z, full, col = C.ink) { x.font = font(600, z); const w = x.measureText(say).width + z * 1.5, h = z * 1.72; box(x, right - w, top, w, h, C.halo ? h / 2 : 6); if (full) { x.fillStyle = col; x.fill(); } else { x.lineWidth = 3; x.strokeStyle = col; x.stroke(); } words(x, say, right - w / 2, top + h * 0.5 + z * 0.35, 600, z, full ? C.wall : col, 'center'); return w; }

  const DRAW = {
    /* the minutes until big news */
    news(x, a, C) {
      const m = Math.max(1, +a.m || 15), hour = m >= 60; ground(x, C, 250, 120); dial(x, C, 250, 256, 172, hour ? 1 : m / 60, m <= 6 && !C.halo ? C.down : C.ink); words(x, hour ? String(Math.round(m / 6) / 10) : String(m), 250, 302, 300, 146, C.ink, 'center'); words(x, hour ? (m === 60 ? 'hour' : 'hours') : m === 1 ? 'minute' : 'minutes', 250, 350, 400, 32, C.dim, 'center');
      const l = a.e || [], up = l.length > 2 ? 26 : 0; words(x, a.big ? 'Big news at' : 'News at', 500, 112 - up, 400, 36, C.dim); words(x, a.h || '', 500, 196 - up, 300, 88, C.ink); let y = 268 - up; if (l.length < 2) y += lines(x, l[0] || '', 500, y, 600, 46, C.ink, 470, 2); else for (const e of l.slice(0, 2)) { words(x, e, 500, y, 600, 40, C.ink, 'left', 480); y += 56; } if (l.length > 2) { words(x, `and ${l.length - 2} more`, 500, y - 6, 400, 33, C.dim); y += 42; } y = Math.min(y, 398); x.fillStyle = C.thin; x.fillRect(500, y - 14, 470, 2); lines(x, `Moves ${a.x || ''}`, 500, y + 32, 400, 33, C.dim, 480, 2);
    },
    /* a trade: the price of the last weeks, where it went in, and where it is wrong */
    trade(x, a, C) {
      ground(x, C, 640, 60); const top = 172, low = 456, l = a.l || [], x1 = 690, py = (v) => low - 18 - (v / 99) * (low - top - 36), px = (i) => (i / Math.max(1, l.length - 1)) * x1;
      words(x, a.n || '', 56, 92, 600, 58, C.ink, 'left', 520); words(x, `${a.w || ''}${a.more ? `, and ${a.more} more` : ''}`, 56, 138, 400, 34, C.dim, 'left', 560); plate(x, C, a.r || (a.s > 0 ? 'Buy' : 'Sell'), W - 56, 44, 44, a.r ? a.g > 0 : a.s > 0, a.r && !(a.g > 0) ? C.down : C.ink);
      const near = [['Entry', a.et, a.e, C.ink], ['Stop', a.st, a.sl, C.down], ['Target', a.pt, a.tp, C.ink]].filter((r) => r[1] && r[2] != null).map((r) => ({ n: r[0], s: r[1], y: py(r[2]), c: r[3] })).sort((p, q) => p.y - q.y || (a.s > 0 ? 1 : -1) * ({ Target: 0, Entry: 1, Stop: 2 }[p.n] - { Target: 0, Entry: 1, Stop: 2 }[q.n]));
      for (const r of near) { x.save(); x.beginPath(); x.setLineDash([2, 12]); x.lineCap = 'round'; x.moveTo(0, r.y); x.lineTo(W, r.y); x.lineWidth = 3; x.strokeStyle = r.c; x.globalAlpha = r.n === 'Entry' ? 0.9 : 0.75; x.stroke(); x.restore(); }
      if (l.length > 5) { const pts = l.map((v, i) => [px(i), py(v)]); wire(x, C, run(x, pts), 5); const e = pts[pts.length - 1]; pin(x, C, e[0], e[1], 12); }
      const at = []; let last = -99, end = H - 40; for (const r of near) at.push((last = Math.max(r.y, last + 60))); for (let i = at.length - 1; i >= 0; i--) { at[i] = Math.min(at[i], end); end = at[i] - 60; } for (const [i, r] of near.entries()) { const y = at[i]; x.font = font(500, 34); const s = `${r.n} ${r.s}`, tw = x.measureText(s).width + 36; box(x, W - 40 - tw, y - 27, tw, 54, C.halo ? 27 : 5); x.fillStyle = C.wall; x.fill(); x.lineWidth = 2; x.strokeStyle = r.c; x.stroke(); words(x, s, W - 40 - tw / 2, y + 12, 500, 34, r.c, 'center'); }
      if (!l.length && !near.length) { words(x, `${a.et ? `Entry ${a.et}` : ''}`, 56, 270, 300, 62, C.ink); words(x, `${a.st ? `Stop ${a.st}` : ''}`, 56, 350, 300, 62, C.dim); }
    },
    /* a step of the plan: what, how much, and from when to when */
    plan(x, a, C) {
      const l = a.l || [], mix = l.some((y) => y[2] > 0) && l.some((y) => y[2] < 0); /* one step buys, another one sells */ ground(x, C, 300, 60); words(x, a.w || 'Your plan', 56, 86, 400, 36, C.dim); plate(x, C, mix ? `${l.length} steps` : a.s > 0 ? 'Buy now' : 'Sell now', W - 56, 40, 40, mix || a.s > 0);
      const z = l.length > 1 ? 58 : 76; l.slice(0, a.from ? 2 : 3).forEach(([n, c, s], i) => { const y = l.length > 1 ? 176 + i * 78 : 208; words(x, mix ? `${s > 0 ? 'Buy' : 'Sell'} ${n}` : n, 56, y, 600, z, C.ink, 'left', 600); if (c) words(x, c, W - 56, y, 300, z, C.ink, 'right'); });
      if (!a.from) { const p = a.p || []; if (p.length < 6) return void words(x, 'Buy or sell by hand, then tick the step.', 56, 420, 400, 36, C.dim); const pts = p.map((v, i) => [(i / (p.length - 1)) * (W - 90), 462 - (v / 99) * 150]); wire(x, C, run(x, pts), 5); const e = pts[pts.length - 1]; pin(x, C, e[0], e[1], 13); return; }
      const y = 368, x0 = 82, x1 = W - 82; if (a.s < 0) wire(x, C, run(x, [[x0, y], [x1, y]]), 5); else { x.save(); x.beginPath(); x.moveTo(x0, y); x.lineTo(x1, y); x.lineCap = 'round'; x.lineWidth = 4; x.setLineDash([1, 15]); x.strokeStyle = C.mid; x.stroke(); x.restore(); }
      for (const [px, name, t, align, me] of [[x0, 'Buy', a.from, 'left', a.s > 0], [x1, 'Sell', a.to, 'right', a.s < 0]]) { if (me && C.halo) dial(x, C, px, y, 24, 1); pin(x, C, px, y, me ? 17 : 12, C.ink, !me); words(x, `${name} ${t}`, align === 'left' ? 56 : W - 56, y + 82, me ? 600 : 400, 40, me ? C.ink : C.dim, align); }
    },
    /* the hours of a day, and what comes */
    day(x, a, C) {
      ground(x, C, 300, 60); words(x, a.d || 'Today', 56, 82, 400, 34, C.dim); lines(x, a.h || '', 56, 152, 600, 56, C.ink, W - 112, 1); const x0 = 56, x1 = W - 56, y = 226, px = (m) => x0 + (m / 1440) * (x1 - x0); for (let h = 0; h <= 24; h++) { const big = h % 6 === 0; x.fillStyle = big ? C.mid : C.thin; x.fillRect(px(h * 60) - 1, y + 20, 2, big ? 22 : 11); }
      x.fillStyle = C.thin; x.fillRect(x0, y - 1, x1 - x0, 2); if (a.now != null) { wire(x, C, run(x, [[x0, y], [px(a.now), y]]), 4.5); } const kind = { buy: [C.ink, false], sell: [C.ink, true], news: [C.halo && C.night ? '#ffd3a3' : C.down, false] }, mark = (k, qx, qy, r) => { const [c, open] = kind[k] || kind.buy; pin(x, C, qx, qy, r, c, open); }, two = (n) => String(n).padStart(2, '0'); for (const [m, k] of a.l || []) mark(k, px(m), y, 12);
      const l = (a.l || []).slice(0, 3); if (!l.length) return void words(x, 'Nothing to do and no big news.', 56, 372, 400, 40, C.dim); l.forEach(([m, k, s], i) => { const q = 334 + i * 58; mark(k, 70, q - 13, 9.5); words(x, `${two(Math.floor(m / 60))}:${two(m % 60)}`, 104, q, 300, 40, C.ink); words(x, s, 238, q, 500, 40, C.ink, 'left', W - 238 - 56); }); if ((a.l || []).length > 3) words(x, `and ${a.l.length - 3} more`, W - 56, 82, 400, 32, C.dim, 'right');
    },
    hello(x, a, C) { ground(x, C, 250, 120); dial(x, C, 250, 256, 172, 1); logo(x, 176, 178, 156, C); words(x, 'Connected', 500, 226, 300, 82, C.ink); lines(x, a.n || 'Your phone', 500, 288, 400, 40, C.dim, 470, 1); lines(x, 'News, your plan, the AI Pilot', 500, 372, 400, 36, C.dim, 480, 2); }
  };
  /* draws it over the whole canvas. look: one of the four. A phone that was connected earlier may still say dark or day */
  function draw(x, w, h, a, look = '', letters = '') { const C = { ...(LOOK[look] || LOOK[look === 'day' ? 'wire-light' : 'wire-dark']), k: w / W }, f = DRAW[a && a.k]; if (!f) return false; own = letters ? `${letters},` : ''; x.save(); x.setTransform(w / W, 0, 0, h / H, 0, 0); try { f(x, a, C); if (a.k === 'news') logo(x, W - 92, 40, 44, C); } finally { x.restore(); own = ''; } return true; }
  /* for the message of a phone: a picture as text. null when this browser cannot draw in the background */
  async function picture(a, look) { if (typeof OffscreenCanvas === 'undefined' || !DRAW[a && a.k]) return null; const c = new OffscreenCanvas(W, H), x = c.getContext('2d'); if (!x || !draw(x, W, H, a, look)) return null; const u = new Uint8Array(await (await c.convertToBlob({ type: 'image/jpeg', quality: 0.92 })).arrayBuffer()); return text(u, 'image/jpeg'); }
  const text = (u, type) => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return `data:${type};base64,${btoa(s)}`; };
  /* our logo as an icon. mono: only its shape, for the small sign in the top line of an Android phone */
  async function face(z = 192, mono = false) { if (typeof OffscreenCanvas === 'undefined') return undefined; const c = new OffscreenCanvas(z, z), x = c.getContext('2d'), k = z / 32; x.scale(k, k); if (!mono) { x.fillStyle = '#0f1115'; x.fillRect(0, 0, 32, 32); } x.fillStyle = mono ? '#fff' : '#f5f1eb'; for (const [a, b, w, h] of [[4, 20, 6, 8], [12, 6, 6, mono ? 20 : 6], [12, 20, 6, 6], [20, 4, 6, 8]]) x.fillRect(a, b, w, h); if (!mono) { x.fillStyle = '#3c5cff'; x.fillRect(12, 12, 6, 8); } return text(new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()), 'image/png'); }
  root.AlertArt = { draw, picture, face, dial: (x, look, cx, cy, r, part, k = 1) => dial(x, { ...LOOK[look], k }, cx, cy, r, part), kinds: Object.keys(DRAW), looks: Object.keys(LOOK), W, H };
})(typeof self !== 'undefined' ? self : globalThis);
