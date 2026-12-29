/**
 * Institutional Trading Terminal // Pictures
 * One strong picture on every page, made of the two materials of the first page:
 *   wire   thin wires in front of a wall. By day they throw a shadow, at night they glow
 *   halo   discs and a horizon with a light behind them
 * Everything in them is a real number, and the same number stands beside it as text. A picture opens once, when it comes into view, and then it stands still.
 */
window.Pictures = (function () {
  'use strict';
  const A = window.App, { clamp } = A, TAU = Math.PI * 2, FAR = 5000, hosts = new Set(), rgb = (s) => (/^#[0-9a-f]{6}$/i.test(s) ? [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)).join() : '128,128,128');
  function tone(h) { const L = window.Look, n = L.now(), go = n.art === 'wire' && !!(h && h.closest('.dt[data-tone="go"]')) /* the card of a step turns day into night */, css = go ? (k) => getComputedStyle(h).getPropertyValue(k).trim() : L.css; return { wire: n.art === 'wire', night: !n.bright !== go, ink: css('--text'), soft: css('--muted'), dim: css('--soft'), line: css('--line'), off: css('--off'), down: css('--down'), wall: n.ground, face: n.face || n.ground, pin: n.pin || ['#8a9096', '#22262a', '#07090b'], font: L.font }; }

  /* ============================================================ the sheet: a canvas under the words of its host, on whole pixels of the screen. bleed: how far light and shadow may reach over the edge */
  const size = new ResizeObserver((l) => { for (const { target: h } of l) if (h._pic && (h._pic.w !== h.clientWidth || h._pic.h !== h.clientHeight)) draw(h); });
  const view = new IntersectionObserver((l) => { for (const e of l) if (e.isIntersecting) { e.target.classList.add('seen'); view.unobserve(e.target); } }, { threshold: 0.12 });
  function draw(host) {
    const p = host._pic, w = host.clientWidth, h = host.clientHeight; if (!p) return; p.w = w; p.h = h; if (!w || !h) return;
    const B = p.bleed, d = Math.min(3, window.devicePixelRatio || 1), r = host.getBoundingClientRect(), W = Math.round((w + 2 * B) * d), H = Math.round((h + 2 * B) * d), cv = p.cv, on = (v) => Math.round(v * d) / d - v;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } Object.assign(cv.style, { left: `${(on(r.left - B) - B).toFixed(3)}px`, top: `${(on(r.top + scrollY - B) - B).toFixed(3)}px`, width: `${W / d}px`, height: `${H / d}px` });
    const c = cv.getContext('2d'); if (!c) return; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); c.setTransform(d, 0, 0, d, B * d, B * d); p.paint(c, w, h, tone(host), d, B);
  }
  function sheet(host, paint, bleed = 0, stamp = null) {
    let p = host._pic; if (p && stamp != null && p.stamp === stamp && p.cv.parentNode === host && p.w === host.clientWidth && p.h === host.clientHeight) return; if (!p) { p = host._pic = { cv: document.createElement('canvas'), w: 0, h: 0 }; p.cv.className = 'pic'; p.cv.setAttribute('aria-hidden', 'true'); hosts.add(host); size.observe(host); view.observe(host); }
    if (p.cv.parentNode !== host) host.prepend(p.cv); p.stamp = stamp; p.paint = paint; p.bleed = bleed; draw(host);
  }
  /* a host that has left the page is forgotten */
  A.on('look', () => { for (const h of [...hosts]) { if (h.isConnected) draw(h); else { hosts.delete(h); size.unobserve(h); view.unobserve(h); } } });

  /* very fine grain, so that a soft light has no steps on the screen */
  let tile = null; function dust(c, x, y, w, h) { if (!tile) { const q = document.createElement('canvas'), n = (q.width = q.height = 160), z = q.getContext('2d'), m = z.createImageData(n, n); let s = 11; for (let i = 0; i < m.data.length; i += 4) { s = (s * 16807) % 2147483647; m.data[i] = m.data[i + 1] = m.data[i + 2] = s & 1 ? 255 : 0; m.data[i + 3] = (s >> 8) % 5; } z.putImageData(m, 0, 0); tile = q; } c.save(); c.globalCompositeOperation = 'source-atop'; c.fillStyle = c.createPattern(tile, 'repeat'); c.fillRect(x, y, w, h); c.restore(); }

  /* ============================================================ the two materials */
  const trace = (c, l, dx = 0) => { c.beginPath(); for (let i = 0; i < l.length; i++) c[i ? 'lineTo' : 'moveTo'](l[i][0] + dx, l[i][1]); };
  /* only the light or the shadow of something: the thing itself stands far outside of the picture */
  function cast(c, d, col, blur, dx, dy, shape) { c.save(); c.shadowColor = col; c.shadowBlur = blur * d; c.shadowOffsetX = (FAR + dx) * d; c.shadowOffsetY = dy * d; shape(c, -FAR); c.restore(); }
  /* a pin at the end of a wire: dark metal by day, a small hot light at night */
  function pin(c, x, y, r, T, a = 1) {
    c.save(); c.globalAlpha = a; if (T.night) { const R = r * 6.5, g = c.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, 'rgba(255,240,222,.62)'); g.addColorStop(0.13, 'rgba(255,222,186,.25)'); g.addColorStop(0.45, 'rgba(255,206,160,.07)'); g.addColorStop(1, 'rgba(255,200,150,0)'); c.fillStyle = g; c.fillRect(x - R, y - R, R * 2, R * 2); c.fillStyle = '#fffaf3'; c.beginPath(); c.arc(x, y, r * 0.6, 0, TAU); c.fill(); }
    else { const g = c.createRadialGradient(x - r * 0.37, y - r * 0.43, 0.3, x, y, r * 1.15); g.addColorStop(0, T.pin[0]); g.addColorStop(0.42, T.pin[1]); g.addColorStop(1, T.pin[2]); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } c.restore();
  }
  /* s: size of its shadow or light, w: thickness, a: strength, fade: the part in which it comes softly out of the wall, end: the pin, ramp: another strength for every place, glow: the same for its light */
  function wire(c, l, T, d, { s = 1, w = 1.8, a = 1, fade = 0.3, end = 5, ramp, glow } = {}) {
    if (l.length < 2) return; const x0 = l[0][0], [x1, y1] = l[l.length - 1]; const g = ramp || ((f, dx) => { const q = c.createLinearGradient(x0 + dx, 0, x1 + dx, 0); q.addColorStop(0, f(fade ? 0 : a)); if (fade) q.addColorStop(fade, f(a)); q.addColorStop(1, f(a)); return q; });
    const thrown = (col, blur, dx, dy, lw, r) => cast(c, d, col, blur * s, dx * s, dy * s, (k, off) => { k.lineJoin = k.lineCap = 'round'; k.lineWidth = lw; k.strokeStyle = (glow || g)((v) => `rgba(0,0,0,${v})`, off); trace(k, l, off); k.stroke(); if (end) { k.globalAlpha = a; k.fillStyle = '#000'; k.beginPath(); k.arc(x1 + off, y1, r, 0, TAU); k.fill(); } });
    if (T.night) { thrown('rgba(255,206,156,.36)', 74, 0, 0, 11 * s, end); thrown('rgba(255,210,164,.46)', 27, 0, 0, 5 * s, end * 0.7); thrown('rgba(255,222,188,.72)', 9, 0, 0, 1.7, end * 0.4); } else { thrown('rgba(18,24,32,.32)', 17, 5, 21, 3.3, end); thrown('rgba(18,24,32,.12)', 7, 2, 9, 2.3, end * 0.9); }
    c.save(); c.lineJoin = c.lineCap = 'round'; c.lineWidth = T.night ? w * 0.84 : w; const col = T.night ? '255,246,236' : rgb(T.ink); c.strokeStyle = g((v) => `rgba(${col},${v})`, 0); trace(c, l); c.stroke(); c.restore(); if (end) pin(c, x1, y1, end, T, a);
  }
  /* v: strength of the light behind the disc, from: where it stands (0 behind it, -1 above, 1 below) */
  const LAMP = (T) => (T.night ? '255,214,170' : '255,255,255'), ring = (c, x, y, r, a0 = 0, a1 = TAU) => { c.beginPath(); c.arc(x, y, r, a0, a1); };
  function disc(c, x, y, r, T, d, { v = 0, from = 0, a = 1, rim = 1, reach = 1 } = {}) {
    c.save(); c.globalAlpha = a; const off = from * r * 0.3, full = (k, dx) => { k.fillStyle = '#000'; ring(k, x + dx, y + off, r * (from ? 0.93 : 1.01)); k.fill(); };
    if (!T.night) cast(c, d, `rgba(20,26,32,${0.2 * a})`, r * 0.6, r * 0.1, r * 0.3, (k, dx) => { k.fillStyle = '#000'; ring(k, x + dx, y, r * 0.98); k.fill(); });
    if (v > 0) for (const [blur, al] of T.night ? [[2.6, 0.42], [1.05, 0.62], [0.32, 0.95]] : [[1.9, 0.95], [0.8, 1], [0.3, 1]]) cast(c, d, `rgba(${LAMP(T)},${clamp(al * v * a, 0, 1)})`, r * blur * (blur > 1 ? reach : 1), 0, 0, full);
    const g = c.createLinearGradient(x, y - r, x, y + r); if (T.night) { g.addColorStop(0, '#17181b'); g.addColorStop(1, '#0f1012'); } else { g.addColorStop(0, '#fafbfb'); g.addColorStop(1, '#eef1f2'); } c.fillStyle = g; ring(c, x, y, r); c.fill();
    if (rim) { c.lineWidth = 1; if (T.night) { const q = c.createLinearGradient(x, y - r, x, y + r), k = 0.07 + 0.5 * v, top = from <= 0 ? k : 0.07, low = from >= 0 ? k : 0.05; q.addColorStop(0, `rgba(255,232,206,${top})`); q.addColorStop(0.5, `rgba(255,232,206,${Math.min(top, low, 0.09)})`); q.addColorStop(1, `rgba(255,232,206,${low * 0.9})`); c.strokeStyle = q; } else c.strokeStyle = 'rgba(20,26,32,.07)'; ring(c, x, y, r - 0.5); c.stroke(); } c.restore();
  }

  /* a moon: a dark disc slides away from a lit one. The fuller it is, the nearer the price stands to its highest of the last days (k from 0 to 1). v: the light around it when there is an idea */
  function moon(c, x, y, r, T, d, { k = 0, v = 0 } = {}) {
    const sx = 0.48, sy = -0.88, go = 2 * r * clamp(k, 0.045, 0.96), lit = v > 0; disc(c, x, y, r, T, d, { v, rim: 0, reach: 0.62 }); c.save(); ring(c, x, y, r); c.clip();
    const g = c.createLinearGradient(x + sx * r, y + sy * r, x - sx * r, y - sy * r); if (T.night) { g.addColorStop(0, lit ? '#fff8ee' : 'rgba(255,236,214,.34)'); g.addColorStop(1, lit ? '#e9c79c' : 'rgba(255,236,214,.09)'); } else { g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#f3f5f6'); } c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
    const n = c.createLinearGradient(x, y - r, x, y + r), deep = T.night ? ['#17181b', '#0e0f11'] : lit ? ['#2a3036', T.ink] : ['#d9dddf', '#cdd3d6']; n.addColorStop(0, deep[0]); n.addColorStop(1, deep[1]); c.shadowColor = T.night ? '#101113' : deep[0]; c.shadowBlur = r * 0.13 * d; c.fillStyle = n; ring(c, x - sx * go, y - sy * go, r); c.fill(); c.restore();
    c.save(); c.lineWidth = 1; c.strokeStyle = T.night ? `rgba(255,232,206,${0.1 + 0.4 * v})` : `rgba(20,26,32,${lit ? 0.5 : 0.09})`; ring(c, x, y, r - 0.5); c.stroke(); c.restore();
  }

  /* ============================================================ the climb: what has to happen before the plan buys. list: [{ need, price, gap, line: the last closes }] */
  const share = (v) => `${(Math.abs(v) * 100).toFixed(v && Math.abs(v) < 0.001 ? 2 : 1)}%`;
  function climbWire(c, W, H, T, d, l) {
    /* one straight wire is the price that has to be beaten. All markets hang on the same scale, in percent, so the distances can be compared */
    const n = l.length, col = W / n, rel = l.map((m) => m.line.map((v) => v / m.need - 1)), all = rel.flat(), hi = Math.max(0.008, ...all), lo = Math.min(-0.012, ...all), top = 12, foot = T.night ? 16 : 34, Y = (v) => top + ((hi - v) / (hi - lo)) * (H - top - foot), y0 = Math.round(Y(0) * d) / d + 0.5 / d;
    const taut = [[4, y0], [W - 4, y0]]; wire(c, taut, T, d, { s: 0.42, w: 1.1, a: T.night ? 0.5 : 0.85, fade: 0, end: 0 }); for (const [x] of taut) { c.fillStyle = T.night ? '#d9d4cc' : T.ink; ring(c, x, y0, 2.6); c.fill(); }
    l.forEach((m, i) => { const x0 = i * col + (i ? Math.min(26, col * 0.08) : 0), x1 = (i + 1) * col - Math.min(70, col * 0.2), v = rel[i], p = v.map((q, k) => [x0 + ((x1 - x0) * k) / (v.length - 1), Y(q)]), y1 = p[p.length - 1][1]; if (Math.abs(y1 - y0) > 13) { c.save(); c.strokeStyle = T.soft; c.lineWidth = 1; c.setLineDash([1, 5]); c.lineCap = 'round'; c.beginPath(); c.moveTo(x1, y0 + Math.sign(y1 - y0) * 5); c.lineTo(x1, y1 - Math.sign(y1 - y0) * 9); c.stroke(); c.restore(); } wire(c, p, T, d, { s: 0.72, w: 1.8, end: 5 }); });
  }
  function climbHalo(c, W, H, T, d, l, B) {
    /* a dawn: the edge of the world is the price that has to be beaten. The closer a market comes, the more light stands above it, and when it closes higher its disc has risen */
    const n = l.length, col = W / n, R = clamp(Math.min(col * 0.27, H * 0.2), 24, 60), y0 = Math.round(H * 0.4 * d) / d, at = l.map((m, i) => ({ m, x: (i + 0.5) * col, v: m.gap <= 0 ? 1 : Math.max(0.05, Math.exp(-m.gap / 0.022)), y: m.gap <= 0 ? y0 + R - Math.min(1, -m.gap / 0.02 + 0.35) * R * 2.05 : y0 + R + R * 0.95 * (1 - Math.exp(-m.gap / 0.03)) + 2 })), lamp = LAMP(T);
    c.save(); c.beginPath(); c.rect(-B, -B, W + 2 * B, y0 + B); c.clip();
    for (const { x, v } of at) for (const [rx, ry, a] of T.night ? [[5.2, 2.3, 0.2], [2.7, 1.25, 0.34], [1.35, 0.5, 0.6], [0.95, 0.12, 0.9]] : [[4.6, 2, 0.75], [2.4, 1.15, 0.9], [1.3, 0.45, 1]]) { const w = rx * R, h = ry * R * (0.5 + 0.5 * v); c.save(); c.translate(x, y0); c.scale(1, h / w); const g = c.createRadialGradient(0, 0, 0, 0, 0, w); for (const [t, k] of [[0, 1], [0.2, 0.74], [0.42, 0.38], [0.68, 0.12], [1, 0]]) g.addColorStop(t, `rgba(${lamp},${(a * v * k).toFixed(4)})`); c.fillStyle = g; c.fillRect(-w, -w, w * 2, w); c.restore(); }
    c.restore(); if (T.night) dust(c, -B, -B, W + 2 * B, y0 + B);
    /* the edge itself, behind the discs that have risen, so it never runs through a number */
    { const g = c.createLinearGradient(0, 0, W, 0), base = T.night ? 0.1 : 0.16, ink = T.night ? '255,236,214' : rgb(T.ink); g.addColorStop(0, `rgba(${ink},0)`); at.forEach(({ x, v }) => { const e = (R * 1.5) / W, t = x / W; g.addColorStop(clamp(t - e, 0.001, 0.999), `rgba(${ink},${base})`); g.addColorStop(t, `rgba(${ink},${base + (T.night ? 0.9 : 0.8) * v})`); g.addColorStop(clamp(t + e, 0.001, 0.999), `rgba(${ink},${base})`); }); g.addColorStop(1, `rgba(${ink},0)`); c.fillStyle = g; c.fillRect(0, y0, W, Math.max(1, Math.round(1.3 * d)) / d); }
    for (const { m, x, y, v } of at) { if (m.gap > 0) disc(c, x, y, R, T, d, { v: T.night ? 0 : 0.3 }); else disc(c, x, y, R, T, d, { v: 1 }); if (m.gap > 0 && T.night) { c.save(); ring(c, x, y, R); c.clip(); const g = c.createRadialGradient(x, y - R * 1.02, 0, x, y - R * 1.02, R * 1.5); g.addColorStop(0, `rgba(${lamp},${0.3 * v})`); g.addColorStop(1, `rgba(${lamp},0)`); c.fillStyle = g; c.fillRect(x - R, y - R, R * 2, R * 2); c.restore(); const q = c.createLinearGradient(x, y - R, x, y + R * 0.2); q.addColorStop(0, `rgba(255,236,214,${0.16 + 0.8 * v})`); q.addColorStop(1, 'rgba(255,236,214,0)'); c.strokeStyle = q; c.lineWidth = 1.3; ring(c, x, y, R - 0.6); c.stroke(); } }
    c.textAlign = 'center'; c.textBaseline = 'middle'; for (const { m, x, y } of at) { c.fillStyle = T.ink; c.font = `400 ${Math.round(clamp(R * 0.44, 13, 24))}px ${T.font}`; c.fillText(share(m.gap), x, y + (m.gap > 0 && y - R < y0 ? R * 0.1 : 0) + 1); }
  }
  function climb(host, l) { sheet(host, (c, W, H, T, d, B) => (T.wire ? climbWire : climbHalo)(c, W, H, T, d, l, B), 60, l.map((m) => `${m.id}${m.need}|${m.gap.toFixed(4)}|${m.line.length}`).join() + (host.closest('.dt[data-tone="go"]') ? ' go' : '')); }

  /* ============================================================ the years: a long curve as one wire, or as a horizon with the light behind it.
     The light is full at a new high and fades in every fall. v: the values, lead: how far it comes from outside of the picture */
  function curve(el, svg, g, v, lead = 16) {
    /* one place on the screen shows the lowest and the highest value there, and how deep they stood under the last high */
    const pts = [], down = [], n = g.xs.length, deep = []; let top = 0; for (const x of v) { top = Math.max(top, x); deep.push(1 - x / top); }
    for (let i = 0; i < n;) { const p = Math.floor(g.xs[i] * 1.5); let lo = i, hi = i, j = i; for (; j < n && Math.floor(g.xs[j] * 1.5) === p; j++) { if (v[j] < v[lo]) lo = j; if (v[j] > v[hi]) hi = j; } for (const k of lo === hi ? [lo] : [Math.min(lo, hi), Math.max(lo, hi)]) { pts.push([g.xs[k], g.Y(v[k])]); down.push(deep[k]); } i = j; }
    if (pts.length > 1) years(el, svg, { pts, down, H: g.H, lead });
  }
  function years(el, svg, g) {
    const host = document.createElement('div'); host.className = 'under'; const tall = svg.getBoundingClientRect().height || g.H; Object.assign(host.style, { height: `${tall}px`, marginBottom: `${-tall}px` }); svg.before(host); /* it stands in the text flow right before the lines, so whatever grows above moves both */ const gap = svg.getBoundingClientRect().top - host.getBoundingClientRect().top; if (Math.abs(gap) > 0.3) host.style.top = `${gap}px`; el.classList.add('painted'); if (el.dataset.seen) host.classList.add('seen', 'still'); el.dataset.seen = 1;
    sheet(host, (c, W, H, T, d, B) => {
      const { pts, lead: L } = g, x0 = pts[0][0], x1 = pts[pts.length - 1][0], yE = pts[pts.length - 1][1], stops = []; const few = Math.min(170, Math.floor((x1 - x0) / 5)); let k = 0; for (let i = 0; i <= few; i++) { const t = i / few, x = x0 + (x1 - x0) * t; let best = 1; for (; k < pts.length && pts[k][0] <= x; k++) best = Math.min(best, g.down[k]); stops.push([t, Math.exp(-best / 0.045)]); } for (let i = 1; i < stops.length; i++) stops[i][1] = Math.max(stops[i][1], stops[i - 1][1] * 0.82); for (let i = stops.length - 2; i >= 0; i--) stops[i][1] = Math.max(stops[i][1], stops[i + 1][1] * 0.82);
      const near = Math.max(1, Math.round(34 / ((x1 - x0) / few))), calm = stops.map(([t], i) => { let a = 0, n = 0; for (let j = Math.max(0, i - near); j <= Math.min(stops.length - 1, i + near); j++) { const w = near + 1 - Math.abs(j - i); a += w * stops[j][1]; n += w; } return [t, a / n]; }), ramp = (low, high = 1, l = stops) => (f, dx) => { const q = c.createLinearGradient(x0 + dx, 0, x1 + dx, 0); for (const [t, b] of l) q.addColorStop(t, f((low + (high - low) * b).toFixed(3))); return q; };
      if (T.wire) { wire(c, pts, T, d, { s: 1, w: 2, end: 6, ramp: ramp(T.night ? 0.16 : 0.34), glow: ramp(T.night ? 0.1 : 0.34, 1, calm) }); if (T.night) dust(c, -B, -B, W + 2 * B, H + 2 * B); return; }
      /* the light stands behind the edge, the ground in front of it is dark (by day it is white paper) */
      const lamp = LAMP(T), light = ramp(T.night ? 0.05 : 0.25, 1, calm), long = [[x0 - L, pts[0][1]], ...pts, [x1 + 60, yE]]; for (const [lw, blur, a] of T.night ? [[34, 170, 0.36], [16, 74, 0.42], [7, 28, 0.6], [2.5, 9, 0.95]] : [[30, 130, 0.9], [14, 52, 1], [6, 18, 1]]) cast(c, d, `rgba(${lamp},${a})`, blur, 0, 0, (q, dx) => { q.lineJoin = q.lineCap = 'round'; q.lineWidth = lw; q.strokeStyle = light((v) => `rgba(0,0,0,${v})`, dx); trace(q, long, dx); q.stroke(); }); if (T.night) dust(c, -B, -B, W + 2 * B, H + 2 * B);
      const land = () => { trace(c, long); c.lineTo(x1 + 60, H + B); c.lineTo(x0 - L, H + B); c.closePath(); }; c.save(); c.globalCompositeOperation = 'destination-out'; land(); c.fill(); c.restore(); const top = Math.min(...pts.map((p) => p[1])), q = c.createLinearGradient(0, top, 0, H - 20); if (T.night) { q.addColorStop(0, 'rgba(7,8,9,1)'); q.addColorStop(0.5, 'rgba(8,9,10,.75)'); q.addColorStop(1, 'rgba(13,14,16,0)'); } else { q.addColorStop(0, 'rgba(250,251,252,1)'); q.addColorStop(0.55, 'rgba(246,248,249,.7)'); q.addColorStop(1, 'rgba(227,230,232,0)'); } c.fillStyle = q; land(); c.fill();
      c.save(); c.lineJoin = c.lineCap = 'round'; c.lineWidth = T.night ? 1.3 : 1.7; c.strokeStyle = ramp(T.night ? 0.2 : 0.38)((v) => `rgba(${T.night ? '255,240,222' : rgb(T.ink)},${v})`, 0); trace(c, pts); c.stroke(); c.restore();
      /* both ends go softly into the wall */
      c.save(); c.globalCompositeOperation = 'destination-out'; for (const [a, b] of [[x0 + 6, x0 - L], [x1 + 4, x1 + 60]]) { const f = c.createLinearGradient(a, 0, b, 0); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, '#000'); c.fillStyle = f; c.fillRect(Math.min(a, b) - (b < a ? B : 0), -B, Math.abs(a - b) + B, H + 2 * B); } c.restore(); if (T.night) pin(c, x1, yE, 5.4, T); else { c.fillStyle = T.ink; ring(c, x1, yE, 4.6); c.fill(); }
    }, 90);
  }

  /* ============================================================ the wall: every market of the AI Pilot. items: [{ el: its place, read, line: the last closes, k: its place between low and high, side: 1 or -1 when the AI Pilot trades it, v: strength of its light, first }] */
  function wall(host, items) {
    sheet(host, (c, W, H, T, d, B) => {
      const at = host.getBoundingClientRect(); for (const m of items) {
        const b = m.el.getBoundingClientRect(), x = b.left - at.left, y = b.top - at.top, w = b.width, h = b.height, cx = x + w / 2, cy = y + h / 2; if (!w) continue;
        if (T.wire) {
          const l = m.read ? m.line : null; if (!l || l.length < 2) { c.fillStyle = T.line; c.fillRect(x + 4, Math.round(cy * d) / d, w - 8, 1 / d); continue; } const lo = Math.min(...l), hi = Math.max(...l), pad = m.first ? 10 : 7, p = l.map((v, i) => [x + 4 + ((w - (m.first ? 22 : 14)) * i) / (l.length - 1), y + h - pad - ((v - lo) / (hi - lo || 1)) * (h - pad * 2)]);
          if (m.side) wire(c, p, T, d, { s: m.first ? 0.62 : 0.42, w: m.first ? 1.9 : 1.6, end: m.first ? 4.8 : 3.8, a: 0.62 + 0.38 * m.v, fade: 0.2 }); else { c.save(); c.lineJoin = c.lineCap = 'round'; c.strokeStyle = m.first ? T.soft : T.dim; c.globalAlpha = m.first ? 0.95 : 0.7; c.lineWidth = m.first ? 1.4 : 1.1; trace(c, p); c.stroke(); const e = p[p.length - 1]; c.fillStyle = c.strokeStyle; ring(c, e[0], e[1], m.first ? 2.6 : 1.9); c.fill(); c.restore(); }
        } else {
          const r = Math.min(w, h) / 2 - (m.first ? 10 : 6); if (!m.read) { c.strokeStyle = T.line; c.lineWidth = 1; ring(c, cx, cy, r); c.stroke(); continue; } moon(c, cx, cy, r, T, d, { k: m.k, v: m.side ? m.v : 0 });
        }
      }
      if (!T.wire && T.night) dust(c, -B, -B, W + 2 * B, H + 2 * B);
    }, 120, items.map((m) => (m.read ? `${m.side}${m.v.toFixed(2)}|${m.k.toFixed(2)}|${m.line.length}` : '-')).join());
  }

  /* ============================================================ the month: every week is one wire. It rises on a won day and falls on a lost one, so its end is the result of the week. rows: weeks of seven days [{ v, has, past, now }] */
  function month(host, rows) {
    sheet(host, (c, W, H, T, d) => {
      if (!T.wire) return; const at = host.getBoundingClientRect(), box = [...host.querySelectorAll('.db-d')].map((n) => n.getBoundingClientRect()), sums = rows.map((r) => { let s = 0; return r.map((x) => (s += x.past ? x.v : 0)); }), top = Math.max(1e-9, ...sums.flat().map(Math.abs)), day = Math.max(1e-9, ...rows.flat().map((x) => Math.abs(x.v)));
      rows.forEach((r, j) => {
        const b = box.slice(j * 7, j * 7 + 7); if (b.length < 7 || !b[0].width) return; const n = r.filter((x) => x.past).length, big = b[0].height > 110, cy = b[0].top - at.top + b[0].height * (big ? 0.425 : 0.47), amp = b[0].height * (big ? 0.12 : 0.115), X = (i) => b[i].left - at.left + b[i].width / 2, Y = (i) => cy - (sums[j][i] / top) * amp;
        for (let i = n; i < 7; i++) { c.fillStyle = T.dim; ring(c, X(i), cy, 1.5); c.fill(); } if (!n) return;
        const l = [[b[0].left - at.left, cy], ...r.slice(0, n).map((x, i) => [X(i), Y(i)])]; if (n === 7) l.push([b[6].right - at.left + (big ? 8 : 0), Y(6)]); wire(c, l, T, d, { s: big ? 0.55 : 0.4, w: 1.6, fade: 0.06, end: 0 });
        r.slice(0, n).forEach((x, i) => {
          const px = X(i), py = Y(i), R = (big ? 4.2 : 3.2) + (big ? 6.2 : 3.6) * Math.sqrt(Math.abs(x.v) / day); if (!x.has) { c.fillStyle = T.night ? '#cfc8be' : T.ink; ring(c, px, py, x.now ? 3.4 : 1.9); c.fill(); return; }
          if (x.v >= 0) { if (!T.night) cast(c, d, 'rgba(18,24,32,.34)', 9, 4, 12, (k, off) => { k.fillStyle = '#000'; ring(k, px + off, py, R); k.fill(); }); pin(c, px, py, R, T); if (T.night) { c.fillStyle = '#fffaf3'; ring(c, px, py, R * 0.78); c.fill(); } }
          else { cast(c, d, T.night ? 'rgba(255,133,95,.5)' : 'rgba(18,24,32,.26)', T.night ? 13 : 8, T.night ? 0 : 4, T.night ? 0 : 11, (k, off) => { k.fillStyle = '#000'; ring(k, px + off, py, R); k.fill(); }); c.fillStyle = T.wall; ring(c, px, py, R); c.fill(); c.strokeStyle = T.down; c.lineWidth = 1.9; ring(c, px, py, R - 0.6); c.stroke(); }
        });
      });
    }, 30);
  }

  return { sheet, month, moon, climb, curve, wall, wire, disc, pin };
})();
