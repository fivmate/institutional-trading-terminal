/**
 * Institutional Trading Terminal // Scene
 * The one picture of the terminal. Large on the first page, small at the top of the other pages, and always the real market:
 *   wire   the last hours as one thin wire in front of a wall. By day it throws a shadow, at night it glows
 *   halo   a disc in front of a light. One turn is one day, the trading hours are brighter, the brightest place is now
 * Both can be turned back: pull the end of the wire along the wire, or the light around the disc. It paints only while something moves.
 */
window.Scene = (function () {
  'use strict';
  const A = window.App, E = window.ICTEngine, F = window.Feeds, { $, clamp, live } = A, TAU = Math.PI * 2, MIN = 6e4, DAY = 1440, calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rgb = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255), ease = (x) => 1 - (1 - clamp(x, 0, 1)) ** 3, VS = '#version 300 es\nin vec2 q; void main(){ gl_Position = vec4(q, 0., 1.); }';

  /* ============================================================ a disc in front of a light */
  const HALO = `#version 300 es
precision highp float; uniform vec2 uRes; uniform float uDpr, uDark, uNow, uPow, uOpen, uEdge; uniform vec3 uD, uWall, uFace, uLamp, uL; uniform vec4 uA[4]; uniform vec2 uFade; uniform sampler2D uT; out vec4 o; const float TAU = 6.28318531;
float apart(float a, float b){ float d = abs(a - b); return min(d, TAU - d); }
/* the light at one hour of the day: quiet all around, brighter in the hours the lessons trade, brightest now. x: distance from the disc, the light widens with it */
float lamp(float a, float x){ float w = .045 + x * .62, v = uDark > .5 ? .40 : .64, s2 = .0042 + x * x * .34, d = apart(a, uNow); for (int i = 0; i < 4; i++) if (uA[i].z > 0.) for (int k = -1; k <= 1; k++) { float q = a + float(k) * TAU; v += uA[i].z * smoothstep(uA[i].x - w, uA[i].x + w, q) * (1. - smoothstep(uA[i].y - w, uA[i].y + w, q)); }
  return v * smoothstep(-.25 - w, .0, uOpen * (TAU + .5) - a) + (1.55 * exp(-d * d / s2) * pow(.0042 / s2, .30) + .5 * exp(-d * d / (.05 + x * x))) * smoothstep(.7, 1., uOpen); }
void main(){ vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uDpr, W = uRes / uDpr, v = p - uD.xy; float R = uD.z, r = length(v), a = mod(atan(v.x, -v.y), TAU), d = r - R, g = texture(uT, p / 256.).r - .5, g2 = texture(uT, p / 90.).g - .5; vec3 c;
  vec3 wall = uWall * (1. + (uDark > .5 ? .22 : .032) * (.5 - smoothstep(0., 1., distance(p, uL.xy) / (W.x * .85)))) ; wall *= 1. + g * (uDark > .5 ? .05 : .012) + g2 * (uDark > .5 ? .05 : .012);
  float x = max(d, 0.), I = lamp(a, x / R) * uPow, near = 1. / (1. + pow(x / (R * .058), 1.7)), wide = 1. / (1. + pow(x / (R * .33), 2.1)), e = near * .95 + wide * .34;
  if (uDark < .5) { /* by day the sun comes from the side too, so the disc throws a soft shadow on the wall */
    float s = length(p - uD.xy - vec2(uD.x - uL.x, uD.y - uL.y) / 900. * R * .117 - vec2(0., R * .045)) - R; wall *= 1. - .055 * (1. - smoothstep(R * -.17, R * .29, s)); c = 1. - (1. - wall) * exp(-I * e * uLamp * 2.5); }
  else { c = wall + uLamp * I * (e * .92 + .05 / (1. + pow(x / (R * 1.1), 2.))) * vec3(1., mix(1., .93, smoothstep(0., R * .6, x)), mix(1., .82, smoothstep(0., R * .6, x))); c = 1. - exp(-c * 1.18); }
  /* the disc itself: matt, a little rounded at its edge */
  float in1 = smoothstep(.55, -.55, d); if (in1 > 0.) { float z = r / R, up = dot(v / max(r, 1.), normalize(uL.xy - uD.xy)); vec3 f = uFace * (1. + (uDark > .5 ? .5 : .018) * up * z * z * .5); f *= 1. + g * (uDark > .5 ? .035 : .008); float rim = smoothstep(-3.2, -.2, d); f = mix(f, uDark > .5 ? f + uLamp * .20 * lamp(a, 0.) * uPow : mix(f * .955, vec3(1.), .5 + .5 * up), rim * (uDark > .5 ? .55 : .75)); c = mix(c, f, in1); }
  c = mix(c, uWall, max(smoothstep(uFade.x, uFade.y, p.y), smoothstep(uEdge * .62, uEdge, r))); c += (texture(uT, gl_FragCoord.xy / 256. + .31).b - .5) / 180.;
  /* only what is different from the wall is painted, so the picture can lie over words and grow or shrink on its way to another page */
  vec3 q = c - uWall, k = max(q / (1. - uWall), -q / uWall); float al = clamp(max(k.r, max(k.g, k.b)), 0., 1.); o = vec4(clamp(c - uWall * (1. - al), 0., 1.), al); }`;

  /* ============================================================ one picture, two sizes */
  const ROOMS = ['playbook', 'record', 'ledger', 'lab'];
  function mount({ hero, label, top, onTurn }) {
    const box = $('#scene'), [cg, ci] = box.children, x2 = ci.getContext('2d'), m = { x: 0, y: 0, tx: 0, ty: 0, in: false, px: -1, py: -1 }, data = { id: '', price: 0, m15: [], cone: null }, turn = { held: false, back: 0, goal: 0, a: 0, said: '' };
    let host = hero, big = true, on = false, art = '', W = 0, H = 0, dpr = 1, raf = 0, gl = null, prog = null, noise = null, dead = false, born = 0, breath = -1e9, last = 0, cur = 0, cost = 4, away = false;
    const look = () => window.Look.now(), css = (k) => window.Look.css(k), phone = () => W <= 860, gut = () => (phone() ? 20 : hero.querySelector('.board') ? hero.querySelector('.board').offsetLeft || 40 : 40), dark = () => !look().bright;

    /* ------------------------------------------------------------ halo */
    let disc = { x: 0, y: 0, r: 1 }, names = { size: '' };
    function open() {
      gl = cg.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' }); if (!gl) { dead = true; return; } const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const n = 256, px = new Uint8Array(n * n * 4); let s = 7; for (let i = 0; i < px.length; i++) { s = (s * 16807) % 2147483647; px[i] = s & 255; } noise = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, noise); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      const part = (t, src) => { const q = gl.createShader(t); gl.shaderSource(q, src); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(q)); return q; }, p = gl.createProgram(); gl.attachShader(p, part(gl.VERTEX_SHADER, VS)); gl.attachShader(p, part(gl.FRAGMENT_SHADER, HALO)); gl.bindAttribLocation(p, 0, 'q'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const at = {}; prog = { p, u: (k) => (k in at ? at[k] : (at[k] = gl.getUniformLocation(p, k))) };
    }
    cg.addEventListener('webglcontextlost', (e) => { e.preventDefault(); gl = prog = null; }); cg.addEventListener('webglcontextrestored', () => { dead = false; wake(); });
    function layHalo() {
      if (!big) { disc = { x: W / 2, y: H / 2, r: Math.min(W, H) * 0.29 }; return; }
      const small = phone(), t0 = top(); disc = small ? { x: W / 2, y: t0 + 30 + Math.min(W * 0.37, 190), r: Math.min(W * 0.37, 190) } : { x: W / 2, y: t0 + (H - t0 - 122) / 2 + 2, r: Math.min(W * 0.185, (H - t0 - 122) / 2 - 66, 330) }; host.style.setProperty('--hr', `${disc.r.toFixed(1)}px`); host.style.setProperty('--hy', `${disc.y.toFixed(1)}px`);
    }
    const angle = () => ((E.ny(F.now() - turn.back * MIN).mins + ((F.now() - turn.back * MIN) % MIN) / MIN) / DAY) * TAU, prime = E.SESSIONS.filter((s) => s.kind === 'prime');
    function drawHalo(t) {
      layHalo(); const T = look(), k = calm() ? 1 : ease((t - born - 80) / 1700), since = (t - breath) / 900, puff = since > 0 && since < 1 ? Math.sin(since * Math.PI) : 0, now = angle(), c = x2; if (!gl && !dead) open();
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
      if (gl && prog) {
        const u = prog.u, a = new Float32Array(16); gl.viewport(0, 0, cg.width, cg.height); gl.useProgram(prog.p); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindTexture(gl.TEXTURE_2D, noise); gl.uniform1i(u('uT'), 0); gl.uniform2f(u('uRes'), cg.width, cg.height); gl.uniform1f(u('uDpr'), dpr);
        prime.forEach((s, i) => a.set([(s.from / DAY) * TAU, (s.to / DAY) * TAU, dark() ? 0.42 : 0.36, 0], i * 4)); gl.uniform4fv(u('uA'), a); gl.uniform1f(u('uDark'), dark() ? 1 : 0); gl.uniform1f(u('uNow'), now); gl.uniform1f(u('uOpen'), k); gl.uniform1f(u('uPow'), 1 + 0.14 * puff);
        gl.uniform3f(u('uD'), disc.x, disc.y, disc.r); gl.uniform3fv(u('uWall'), rgb(T.wall)); gl.uniform3fv(u('uFace'), rgb(T.face)); gl.uniform3fv(u('uLamp'), rgb(T.lit)); gl.uniform3f(u('uL'), W * (0.24 + m.x * 0.5), H * (-0.1 + m.y * 0.5), 1); gl.uniform2f(u('uFade'), big ? H - (phone() ? 84 : 150) : 1e5, big ? H - 4 : 2e5); gl.uniform1f(u('uEdge'), big ? 1e5 : Math.min(W, H) / 2); gl.drawArrays(gl.TRIANGLES, 0, 3);
      } else { /* a computer without 3D: the same picture with simple means */
        const g = c.createRadialGradient(disc.x, disc.y, disc.r * 0.9, disc.x, disc.y, disc.r * 1.7), col = rgb(T.lit).map((v) => Math.round(v * 255)); g.addColorStop(0, `rgba(${col},${dark() ? 0.5 : 0.95})`); g.addColorStop(0.25, `rgba(${col},${dark() ? 0.16 : 0.5})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(0, 0, W, H); c.fillStyle = T.face; c.beginPath(); c.arc(disc.x, disc.y, disc.r, 0, TAU); c.fill(); if (dark()) { const R = disc.r + 5; c.fillStyle = T.lit; c.beginPath(); c.arc(disc.x + Math.sin(now) * R, disc.y - Math.cos(now) * R, 4, 0, TAU); c.fill(); }
      }
      /* the names of the trading hours stand outside of the light */
      if (big && !phone()) { c.font = `400 14px ${window.Look.font}`; c.fillStyle = css('--text'); c.globalAlpha = k * 0.78; c.textBaseline = 'middle'; const R = disc.r + 52, size = W + '|' + H; if (names.size !== size) names = { size, at: -1e9, boxes: [], where: {} }; if (t - names.at > 400) { names.at = t; const o = host.getBoundingClientRect(), q = document.createRange(); names.boxes = [...host.querySelectorAll('#hDate, #hHead, #hLeft, .call, .hero-text .row > a')].map((e) => { q.selectNodeContents(e); return (e.matches('a') ? e : q).getBoundingClientRect(); }).filter((z) => z.width).map((z) => [z.left - o.left - 18, z.top - o.top - 20, z.right - o.left + 18, z.bottom - o.top + 20]); }
        for (const s of prime) { const word = s.name.replace(' killzone', ''), w = c.measureText(word).width, spot = (f) => { const g = (((s.from + s.to) / 2 + (f * (s.to - s.from)) / 2) / DAY) * TAU, x = disc.x + Math.sin(g) * R, y = disc.y - Math.cos(g) * R, out = Math.sin(g) > 0, a = out ? x : x - w; return names.boxes.some((b) => a < b[2] && a + w > b[0] && y - 7 < b[3] && y + 7 > b[1]) ? null : { x, y, out }; }; let p = s.id in names.where ? spot(names.where[s.id]) : null; if (!p) { const f = [0, -0.3, 0.3, -0.6, 0.6, -0.9, 0.9].find(spot); if (f == null) { delete names.where[s.id]; continue; } p = spot((names.where[s.id] = f)); } c.textAlign = p.out ? 'left' : 'right'; c.fillText(word, p.x, p.y); } c.globalAlpha = 1; }
      /* by day light cannot mark the present, so a small point of ink does */
      if (!dark()) { const R = disc.r - (big ? 17 : 8); c.globalAlpha = k; c.fillStyle = css('--text'); c.beginPath(); c.arc(disc.x + Math.sin(now) * R, disc.y - Math.cos(now) * R, big ? 3.4 : 2.2, 0, TAU); c.fill(); c.globalAlpha = 1; }
      return k < 1 || puff > 0;
    }

    /* ------------------------------------------------------------ wire */
    let five = [], fiveId = '', fiveAt = 0, wire = null, mist = null, tile = null;
    function fetchFive() { const id = data.id; if (!id || (fiveId === id && Date.now() - fiveAt < 24e4)) return; fiveAt = Date.now(); if (fiveId !== id) { five = []; fiveId = id; } F.candles(id, '5m', { limit: 300 }).then((l) => { if (id === data.id && l.length > 30) { five = l; if (on && art === 'wire') wake(); } }).catch(() => { /* the quarter hours are enough */ }); }
    function layWire() {
      const small = phone(), n = !big ? 130 : small ? 110 : 236, fine = five.length > 30 && fiveId === data.id, l = (fine ? five : data.m15).slice(-(fine ? n : Math.ceil(n / 3))); if (l.length < 20) return (wire = null);
      const xn = !big ? W - (host.lastElementChild.offsetWidth || 150) - 24 : small ? W * 0.8 : W * 0.795, y0 = !big ? H * 0.2 : small ? top() + 158 : top() + (H - top()) * 0.33, y1 = !big ? H * 0.64 : small ? H - 88 : H - 296, C = big && data.cone && data.cone.pts ? data.cone.pts.slice(0, 16) : null, pr = cur || l[l.length - 1].close, all = l.flatMap((b) => [b.high, b.low]).concat(pr, C && C.length ? [C[C.length - 1].hi, C[C.length - 1].lo] : []), hi = Math.max(...all), lo = Math.min(...all), Y = (p) => y1 - ((p - lo) / (hi - lo || 1)) * (y1 - y0), sx = xn / (l.length - 1);
      return (wire = { l, pts: l.map((b, i) => [i * sx, Y(i === l.length - 1 ? pr : b.close)]), xn, sx, Y, y0, y1, C, pr, ms: l[1].time - l[0].time, py: (y1 - y0) / (hi - lo || 1) });
    }
    /* a place on the wire, also between two candles */
    const spot = (i) => { const p = wire.pts, a = clamp(Math.floor(i), 0, p.length - 1), b = Math.min(p.length - 1, a + 1), f = clamp(i - a, 0, 1); return [p[a][0] + (p[b][0] - p[a][0]) * f, p[a][1] + (p[b][1] - p[a][1]) * f]; };
    const trace = (c, list, dx = 0, dy = 0) => { c.beginPath(); list.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0] + dx, p[1] + dy)); };
    const dust = () => { if (!tile) { const q = document.createElement('canvas'), n = q.width = q.height = 160, z = q.getContext('2d'), d = z.createImageData(n, n); let s = 11; for (let i = 0; i < d.data.length; i += 4) { s = (s * 16807) % 2147483647; const v = s & 1 ? 255 : 0; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = (s >> 8) % 5; } z.putImageData(d, 0, 0); tile = x2.createPattern(q, 'repeat'); } return tile; };
    function drawWire(t) {
      const c = x2, T = look(), ink = css('--text'), soft = css('--muted'), night = dark(); fetchFive(); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, W, H); if (!layWire()) return false;
      const { pts, l, xn, Y, C } = wire, n = pts.length - 1, k = calm() ? 1 : ease((t - born - 60) / 1900), at = Math.max(1, (n - turn.back) * k), end = spot(at), path = [...pts.slice(0, Math.floor(at) + 1), end], since = (t - breath) / 900, puff = since > 0 && since < 1 ? Math.sin(since * Math.PI) : 0, lx = W * (0.3 + m.x * 0.5), ly = H * (m.y * 0.6 - 0.05), late = turn.back > 0.4 && k === 1; wire.end = end;
      if (big) { const wash = c.createRadialGradient(lx, ly, 0, lx, ly, W * 0.8); wash.addColorStop(0, night ? 'rgba(255,255,255,.022)' : 'rgba(255,255,255,.95)'); wash.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = wash; c.fillRect(0, 0, W, H); }
      /* the hours are written on the wall below the wire, with a thin line from their first to their last minute */
      if (big) {
        const base = wire.y1 + (phone() ? 44 : 64), spans = []; c.font = `400 ${phone() ? 13 : 14}px ${window.Look.font}`; c.textBaseline = 'alphabetic'; c.textAlign = 'left'; let run = null; for (let i = 0; i < l.length; i++) { const q = E.ny(l[i].time).mins, s = E.SESSIONS.find((z) => q >= z.from && q < z.to), id = s && (s.kind === 'prime' || s.kind === 'range') ? s.id : ''; if (!run || run.id !== id) { run = { id, a: i, b: i }; spans.push(run); } else run.b = i; }
        const say = 'Next 4 hours, 8 times in 10', sayW = phone() || !C || !C.length ? 0 : c.measureText(say).width, sayX = sayW && sayW < W - xn - 20 ? Math.max(xn + 14, W - gut() - sayW) : 0, nowId = (spans.find((s) => at >= s.a - 0.5 && at <= s.b + 0.5) || {}).id; for (const s of spans) { if (!s.id) continue; const a = pts[s.a][0], b = pts[s.b][0], reach = k < 1 ? end[0] : xn; if (b - a < 34 || a > reach) continue; const lit = s.id === nowId; c.globalAlpha = clamp((reach - a) / 90, 0, 1); c.fillStyle = lit ? ink : soft; c.fillRect(Math.round(a), Math.round(base), Math.round(Math.min(b, reach) - a), lit ? 1.5 : 1 / dpr); const word = { asia: 'Asia', london: 'London', nyam: phone() ? 'New York' : 'New York morning', nypm: phone() ? 'Afternoon' : 'New York afternoon' }[s.id]; const from = Math.max(a, gut()), to = from + c.measureText(word || "").width; if (word && to < b + 60 && to < (sayX || W) - 24) c.fillText(word, Math.round(from), base + 24); c.globalAlpha = 1; }
        /* where price should stay in the next four hours */
        if (C && C.length && k === 1 && !late) {
          c.strokeStyle = c.fillStyle = soft; c.lineWidth = 1; c.setLineDash([1, 5]); c.lineCap = 'round'; const step = (9e5 / wire.ms) * wire.sx, x1 = Math.min(xn + C.length * step, W - 26), z = C[C.length - 1]; for (const q of ['hi', 'lo']) { c.beginPath(); c.moveTo(xn, end[1]); C.forEach((p, i) => c.lineTo(Math.min(xn + (i + 1) * step, W + 40), Y(p[q]))); c.stroke(); } c.setLineDash([]); c.lineCap = 'butt';
          if (!phone()) { const x = x1 + 12, room = W - x > 74; c.textBaseline = 'middle'; c.textAlign = room ? 'left' : 'right'; for (const q of ['hi', 'lo']) c.fillText(A.price(z[q]), room ? x : W - 14, Y(z[q]) + (room ? 0 : q === 'hi' ? -14 : 14)); c.textBaseline = 'alphabetic'; c.textAlign = 'left'; if (sayX) c.fillText(say, Math.round(sayX), base + 24); }
        }
      }
      c.lineJoin = c.lineCap = 'round'; const some = (f) => { if (big) return f(1); const q = c.createLinearGradient(0, 0, end[0], 0); q.addColorStop(0, f(0)); q.addColorStop(0.42, f(1)); q.addColorStop(1, f(1)); return q; }; /* in the small picture the wire comes softly out of the wall */
      /* what came later is only a thin memory while you hold the end of the wire */
      if (late) { c.strokeStyle = soft; c.globalAlpha = 0.45; c.lineWidth = 1; trace(c, [end, ...pts.slice(Math.floor(at) + 1)]); c.stroke(); c.globalAlpha = 1; }
      if (!night) {
        const s = big ? 1 : 0.62, dx = ((W * 0.5 - lx) / W) * 34 * s, dy = (26 + ((H * 0.2 - ly) / H) * 18) * s, far = 4000; /* the shadow is drawn alone: the wire that throws it stands outside of the picture */
        for (const [blur, a, o, w] of [[20, 0.32, 1, 3.6], [9, 0.10, 0.46, 2.4]]) { c.save(); c.shadowColor = `rgba(18,24,32,${a})`; c.shadowBlur = blur * s * dpr; c.shadowOffsetX = (far + dx * o) * dpr; c.shadowOffsetY = dy * o * dpr; c.lineWidth = w * (big ? 1 : 0.8); c.strokeStyle = some((v) => `rgba(0,0,0,${v})`); trace(c, path, -far); if (!big) { const q = c.createLinearGradient(-far, 0, end[0] - far, 0); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(0.42, '#000'); c.strokeStyle = q; } c.stroke(); c.beginPath(); c.arc(end[0] - far, end[1], big ? 6 : 4.4, 0, TAU); c.fillStyle = '#000'; c.fill(); c.restore(); }
        const p3 = ink.length === 7 ? rgb(ink).map((v) => Math.round(v * 255)) : [14, 17, 20]; c.strokeStyle = some((v) => `rgba(${p3},${v})`); c.lineWidth = big ? 1.9 : 1.6; trace(c, path); c.stroke(); if (big) { c.strokeStyle = 'rgba(255,255,255,.2)'; c.lineWidth = 0.5; trace(c, path, -0.2, -0.3); c.stroke(); }
        const R = (big ? 6.5 : 4.8) * (turn.held ? 1.25 : 1), g = c.createRadialGradient(end[0] - R * 0.37, end[1] - R * 0.43, 0.4, end[0], end[1], R * 1.15); g.addColorStop(0, T.pin[0]); g.addColorStop(0.42, T.pin[1]); g.addColorStop(1, T.pin[2]); c.fillStyle = g; c.beginPath(); c.arc(end[0], end[1], R, 0, TAU); c.fill();
      } else {
        /* the light it throws on the wall: painted very small and pulled large, so it is perfectly soft */
        const s = big ? 1 : 0.5, q = big ? 10 : 5, mw = Math.ceil(W / q), mh = Math.ceil(H / q); mist = mist || document.createElement('canvas'); mist.width = mw; mist.height = mh; const z = mist.getContext('2d'); z.setTransform(1 / q, 0, 0, 1 / q, 0, 0); z.lineJoin = z.lineCap = 'round'; const far = W * 2, gr = (a, b) => { const f = z.createLinearGradient(0, 0, end[0], 0); f.addColorStop(0, `rgba(255,226,196,${big ? a : 0})`); f.addColorStop(1, `rgba(255,236,216,${b})`); return f; }; for (const [w, blur, a] of [[26, 150, 0.30], [12, 56, 0.34], [6, 20, 0.34]]) { z.shadowColor = `rgba(255,214,170,${a})`; z.shadowBlur = (blur * s) / q; z.shadowOffsetX = far / q; z.lineWidth = w * s; z.strokeStyle = gr(0.35, 1); z.save(); z.translate(-far, 0); trace(z, path); z.stroke(); z.restore(); } z.shadowBlur = 0; z.shadowColor = 'transparent';
        c.save(); c.globalCompositeOperation = 'lighter'; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.globalAlpha = Math.min(1, (big ? 0.9 : 0.8) + puff * 0.1); c.drawImage(mist, 0, 0, mw * q, mh * q); c.globalAlpha = 1;
        const f = c.createLinearGradient(0, 0, end[0], 0); f.addColorStop(0, `rgba(255,232,208,${big ? 0.34 : 0})`); f.addColorStop(0.55, 'rgba(255,240,224,.66)'); f.addColorStop(1, 'rgba(255,250,244,1)'); c.shadowColor = 'rgba(255,206,156,.9)'; c.shadowBlur = 11 * dpr * (big ? 1 : 0.7); c.strokeStyle = f; c.lineWidth = big ? 1.5 : 1.35; trace(c, path); c.stroke(); c.shadowBlur = 0;
        const R = (92 + puff * 26) * (big ? 1 : 0.5) * (turn.held ? 1.2 : 1), b = c.createRadialGradient(end[0], end[1], 0, end[0], end[1], R); b.addColorStop(0, 'rgba(255,240,222,.62)'); b.addColorStop(0.12, 'rgba(255,222,186,.24)'); b.addColorStop(0.42, 'rgba(255,206,160,.07)'); b.addColorStop(1, 'rgba(255,200,150,0)'); c.fillStyle = b; c.fillRect(end[0] - R, end[1] - R, R * 2, R * 2); c.restore(); c.fillStyle = '#fffaf3'; c.beginPath(); c.arc(end[0], end[1], (big ? 3.6 : 2.7) * (turn.held ? 1.3 : 1), 0, TAU); c.fill();
      }
      if (big) { /* very fine grain, so that the soft light has no steps; and the picture ends softly above the markets */ c.fillStyle = dust(); c.fillRect(0, 0, W, H); if (!phone()) { c.globalCompositeOperation = 'destination-out'; const z = c.createLinearGradient(0, H - 130, 0, H); z.addColorStop(0, 'rgba(0,0,0,0)'); z.addColorStop(1, '#000'); c.fillStyle = z; c.fillRect(0, H - 130, W, 130); c.globalCompositeOperation = 'source-over'; } }
      else host.style.setProperty('--py', `${(end[1] - H / 2).toFixed(1)}px`);
      return k < 1 || puff > 0;
    }

    /* ------------------------------------------------------------ the pointer: the light moves with it, and the wire or an hour under it tells its name */
    let used = A.read('ict_v8_pulled', 0); const hint = () => (used || turn.held ? '' : `<i>${matchMedia('(pointer: coarse)').matches ? 'Pull' : 'Hold and pull'} to go back</i>`);
    function name() {
      let html = '', x = 0, y = 0, foot = 0; const see = big && (m.in || turn.held);
      if (see && art === 'wire' && wire) { const n = wire.pts.length - 1, i = turn.held ? n - turn.back : clamp(m.px / wire.sx, 0, n), p = spot(i); if (turn.held || (m.px <= wire.xn + 14 && Math.abs(m.py - p[1]) < 130 && m.px > 6)) { const j = Math.round(i), b = wire.l[j]; html = `<b>${A.price(j === n ? wire.pr : b.close)}</b>${A.time(b.time)}${hint()}`; x = p[0]; y = Math.min(...wire.pts.filter((q) => Math.abs(q[0] - x) < 58).map((q) => q[1]), p[1]) - 16; foot = p[1]; } }
      if (see && art === 'halo' && !turn.held) { const dx = m.px - disc.x, dy = m.py - disc.y, r = Math.hypot(dx, dy); if (r > disc.r - 16 && r < disc.r + 74) { const g = (Math.atan2(dx, -dy) + TAU) % TAU, q = Math.round((g / TAU) * 96) * 15, s = E.SESSIONS.find((z) => q % DAY >= z.from && q % DAY < z.to); html = `<b>${A.time(E.nyAt(E.ny(F.now()).day, q % DAY))}</b>${s ? s.name : ''}`; x = disc.x + (dx / r) * disc.r; y = disc.y + (dy / r) * disc.r - 12; } }
      if (label.dataset.h !== html) { label.dataset.h = html; if (html) label.innerHTML = html; } label.style.opacity = html ? 1 : 0; if (html) { const w = label.offsetWidth, left = clamp(x - w / 2, 12, W - w - 12); label.style.transform = `translate(${left.toFixed(1)}px, ${(y - label.offsetHeight).toFixed(1)}px)`; label.style.setProperty('--at', `${x - left}px`); label.style.setProperty('--stem', `${foot ? Math.max(8, foot - y - 5) : 16}px`); }
    }

    /* ------------------------------------------------------------ turning back: only the past can be shown, and it goes home by itself */
    const most = () => (art === 'wire' ? (wire ? wire.pts.length - 1 : 0) : DAY), place = (e) => { const r = ci.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, bearing = (x, y) => Math.atan2(x - disc.x, disc.y - y);
    const near = (x, y, wide = 0) => { if (!big) return false; if (art === 'halo') { const r = Math.hypot(x - disc.x, y - disc.y); return r > disc.r - 60 && r < disc.r + 74; } return !!wire && x <= wire.xn + 26 + wide && Math.abs(y - spot(clamp(x / wire.sx, 0, wire.pts.length - 1))[1]) < 44 + wide; };
    /* the price at an earlier minute, from the finest candles there are */
    function priceAt(t) { const l = five.length > 30 && fiveId === data.id && five[0].time <= t ? five : data.m15; let i = l.length - 1; while (i > 0 && l[i].time > t) i--; const b = l[i]; if (!b || b.time > t) return 0; const ms = l.length > 1 ? l[1].time - l[0].time : 9e5; return b.open + (b.close - b.open) * clamp((t - b.time) / ms, 0, 1); }
    function tell() {
      let t = 0, p = 0; if (turn.held && turn.back >= 1) { if (art === 'wire' && wire) { const b = wire.l[Math.round(wire.pts.length - 1 - turn.back)]; t = b.time; p = b.close; } else { t = F.now() - turn.back * MIN; p = priceAt(t); } }
      const key = p ? `${Math.round(t / MIN)}|${p}` : ''; if (key === turn.said) return; turn.said = key; onTurn(p ? { t, p } : null); ci.setAttribute('aria-valuetext', p ? `${A.time(t)}, ${A.price(p)}` : 'Now'); ci.setAttribute('aria-valuenow', String(-Math.round(turn.back * (art === 'wire' && wire ? wire.ms / MIN : 1))));
    }
    ci.addEventListener('pointerdown', (e) => { if (!on || !big || e.button) return; const [x, y] = place(e); if (!near(x, y, e.pointerType === 'touch' ? 24 : 0)) return; turn.held = true; m.px = x; m.py = y; if (art === 'wire') turn.goal = clamp(wire.pts.length - 1 - x / wire.sx, 0, most()); else turn.a = bearing(x, y); try { ci.setPointerCapture(e.pointerId); } catch (_) { /* the finger left already */ } wake(); });
    ci.addEventListener('pointermove', (e) => { if (!turn.held) return; const [x, y] = place(e); if (art === 'wire') { if (wire) turn.goal = clamp(wire.pts.length - 1 - x / wire.sx, 0, most()); } else { const b = bearing(x, y); let d = b - turn.a; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU; turn.a = b; turn.goal = clamp(turn.goal - (d / TAU) * DAY, 0, DAY); } if (turn.goal > 2 && !used) { used = 1; A.write('ict_v8_pulled', 1); } wake(); });
    const drop = () => { if (!turn.held) return; turn.held = false; turn.goal = 0; ci.style.cursor = ''; tell(); wake(); }; for (const k of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) ci.addEventListener(k, drop);
    ci.addEventListener('keydown', (e) => { const hour = art === 'wire' ? 12 : 60, d = { ArrowLeft: hour / 4, ArrowRight: -hour / 4, ArrowDown: hour, ArrowUp: -hour }[e.key]; if (!big || !on) return; if (d) { turn.held = true; turn.goal = clamp(turn.goal + d, 0, most()); if (!turn.goal) drop(); wake(); e.preventDefault(); } else if (e.key === 'Escape' || e.key === 'Home') drop(); });

    /* ------------------------------------------------------------ one frame. The next one comes only when something moves, and never more often than this computer likes */
    function frame(t) {
      raf = 0; if (!on || document.hidden) return; if (host.getBoundingClientRect().bottom < -60) { away = true; return; } const gap = clamp(cost * 3.2, 0, 70); if (t - last < gap && !turn.held) { wake(); return; }
      const dt = Math.min(60, t - last); last = t; const k = 1 - Math.exp(-dt / 190); m.x += (m.tx - m.x) * k; m.y += (m.ty - m.y) * k; let busy = Math.abs(m.tx - m.x) + Math.abs(m.ty - m.y) > 0.002;
      if (data.price) { const d = data.price - cur; if (!cur || calm() || Math.abs(d) < Math.abs(cur) * 2e-6) cur = data.price; else { cur += d * (1 - Math.exp(-dt / 150)); busy = busy || art === 'wire'; } }
      if (turn.back !== turn.goal) { const d = turn.goal - turn.back; if (calm() || Math.abs(d) < 0.25) turn.back = turn.goal; else { turn.back += d * (1 - Math.exp(-dt / (turn.held ? 42 : 170))); busy = true; } } if (turn.held) tell();
      const t0 = performance.now(); try { busy = (art === 'wire' ? drawWire(t) : drawHalo(t)) || busy; } catch (e) { if (art === 'halo' && !dead) { dead = true; gl = null; busy = true; } console.error('scene:', e); } cost += (performance.now() - t0 - cost) * 0.2; name(); box.style.opacity = 1; if (busy) wake();
    }
    const wake = () => { if (!raf && on) raf = requestAnimationFrame(frame); };
    function size() { W = box.clientWidth; H = box.clientHeight; dpr = Math.min(2, devicePixelRatio || 1); for (const c of [cg, ci]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); } }
    /* once now, without waiting for the next frame: when the page changes, the picture has to stand there at once */
    const now = () => { cancelAnimationFrame(raf); raf = 0; last = performance.now() - 40; const h = cost; cost = 0; frame(performance.now()); cost = h; };
    hero.addEventListener('pointermove', (e) => { if (!on || !big || e.pointerType === 'touch') return; const r = box.getBoundingClientRect(); m.px = e.clientX - r.left; m.py = e.clientY - r.top; m.in = !e.target.closest('a, button, .board'); ci.style.cursor = turn.held ? 'grabbing' : m.in && near(m.px, m.py) ? 'grab' : ''; if (!calm()) { m.tx = clamp(m.px / r.width, 0, 1) - 0.32; m.ty = clamp(m.py / r.height, 0, 1) - 0.1; } wake(); });
    hero.addEventListener('pointerleave', () => { m.in = false; m.tx = m.ty = 0; wake(); }); document.addEventListener('visibilitychange', wake); addEventListener('scroll', () => { if (away) { away = false; wake(); } }, { passive: true });
    let late = 0; addEventListener('resize', () => { clearTimeout(late); late = setTimeout(() => { if (on && box.clientWidth && (box.clientWidth !== W || (big && !phone() && Math.abs(box.clientHeight - H) > 2))) { size(); wake(); } }, 120); });

    /* ------------------------------------------------------------ large in the first room, small at the top of the others */
    function corner(room) {
      const head = $(`#room-${room} .page-head`); if (!head) return null; let a = $('.inst', head); if (!a) { a = document.createElement('a'); a.className = 'inst num'; a.href = '#desk'; a.title = 'Open the chart'; a.innerHTML = '<span class="inst-q"><small></small><b></b><i></i></span>'; head.classList.add('has'); head.append(a); } return a;
    }
    function words() { if (big || !on) return; const [n, p, c] = host.lastElementChild.children, q = F.quotes.get(live.id), d = q && q.prev && live.price ? live.price / q.prev - 1 : null, put = (e, s) => { if (e.textContent !== s) e.textContent = s; }; put(n, live.m.name); put(p, live.price ? A.price(live.price) : '–'); put(c, d == null ? '' : A.pct(d)); c.className = d == null ? '' : A.tone(d); host.setAttribute('aria-label', `${live.m.name}, ${p.textContent}. Open the chart`); }
    function go(room) {
      const to = room === 'floor' ? hero : ROOMS.includes(room) ? corner(room) : null; drop(); turn.back = turn.goal = 0; m.in = false; m.x = m.y = m.tx = m.ty = 0; label.style.opacity = 0; if (!to) { on = false; return; } const first = !on && !art; on = true; away = false; host = to; big = to === hero; if (box.parentElement !== to) to.prepend(box); box.classList.toggle('small', !big);
      ci.tabIndex = big ? 0 : -1; ci.setAttribute('aria-hidden', String(!big)); kind(); words(); size(); if (first) born = performance.now(); now(); there = first ? null : stand();
    }
    /* from page to page the picture does not jump: the wire or the disc travels to its new place and size. The old and the new picture lie exactly on each other all the way */
    let here = null, there = null, ride = []; const still = () => { for (const x of ride) x.cancel(); ride = []; };
    function stand() { if (!on || !box.isConnected || (art === 'wire' && !(wire && wire.end))) return null; const r = box.getBoundingClientRect(), [x, y] = art === 'wire' ? wire.end : [disc.x, disc.y]; return { art, id: data.id, left: r.left, top: r.top, x, y, kx: art === 'wire' ? wire.sx / wire.ms : disc.r, ky: art === 'wire' ? wire.py : disc.r }; }
    function glide() {
      const a = here, b = there; here = there = null; if (!a || !b || a.art !== b.art || a.id !== b.id || a.top + a.y < -40 || a.top + a.y > innerHeight + 40) return;
      const kx = a.kx / b.kx, ky = a.ky / b.ky, dx = a.left + a.x - b.left - b.x, dy = a.top + a.y - b.top - b.y, o = { duration: 720, easing: 'cubic-bezier(.3, .8, .2, 1)', fill: 'both' }, root = document.documentElement, at = (p) => `${p.x}px ${p.y}px`; if (!(kx > 0.05 && kx < 20 && ky > 0.02 && ky < 50)) return; const run = (k, z) => ride.push(root.animate(k, z));
      run([{ transformOrigin: at(b), transform: `translate(${dx}px, ${dy}px) scale(${kx}, ${ky})`, opacity: 0 }, { opacity: 1, offset: 0.4 }, { transformOrigin: at(b), transform: 'translate(0px, 0px) scale(1, 1)', opacity: 1 }], { ...o, pseudoElement: '::view-transition-new(scene)' });
      run([{ transformOrigin: at(a), transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(1, 1)`, opacity: 1 }, { opacity: 0, offset: 0.4 }, { transformOrigin: at(a), transform: `translate(${a.left - b.left - dx}px, ${a.top - b.top - dy}px) scale(${1 / kx}, ${1 / ky})`, opacity: 0 }], { ...o, pseudoElement: '::view-transition-old(scene)' });
    }
    function kind() { const a = look().art; if (a !== art) { art = a; turn.back = turn.goal = 0; turn.held = false; tell(); } ci.setAttribute('aria-label', art === 'wire' ? 'The last hours of the market as a thin wire. The arrow keys go back in time.' : 'A disc with a light behind it. One turn is one day. The arrow keys go back in time.'); }
    function feed() { const other = live.id !== data.id; data.id = live.id; data.price = live.price; data.m15 = live.m15; if (other) { cur = live.price; five = []; born = performance.now(); } words(); wake(); }
    A.on('moved', still); A.on('leave', () => { still(); here = stand(); }); A.on('room', go); A.on('moving', () => { try { glide(); } catch (_) { /* then it only fades */ } }); A.on('open', feed); A.on('view', feed); A.on('bars', feed); A.on('price', () => { const was = data.price; feed(); if (was && live.price !== was && !calm() && performance.now() - breath > 6000) breath = performance.now(); });
    A.on('quote', (id) => { if (id === live.id) words(); }); A.on('minute', wake); A.on('settings', wake); A.on('look', () => { kind(); if (on && host.isConnected) { size(); now(); } });
    return { cone(c) { data.cone = c; wake(); }, flash() { breath = performance.now(); wake(); }, redraw: wake, get art() { return art; }, get big() { return big; }, get on() { return on; }, get plain() { return dead; }, get back() { return turn.back; }, get used() { return !!used; }, get cost() { return cost; }, get wire() { return wire; }, get disc() { return disc; } };
  }
  return { mount };
})();
