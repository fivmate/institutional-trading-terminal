/**
 * Institutional Trading Terminal // Light
 * Real light on painted materials. Every surface is three pictures: colour, height and matter (roughness, metal, brushed).
 * A lamp shines on them, polished metal mirrors a small photo studio, and everything reacts when the lamp moves.
 * Used by the bookshelf (shelf.js). Without WebGL the same layers are shown as plain pictures.
 */
window.LIT = (function () {
  'use strict';
  const VS = `#version 300 es
in vec2 q; uniform vec2 uRes, uPiv; uniform vec4 uRect; uniform vec2 uRot; uniform vec4 uUV; out vec2 uv; out vec2 pos; out vec2 qq;
void main(){ qq = q; uv = mix(uUV.xy, uUV.zw, q); vec2 p = (q - uPiv) * uRect.zw; p = vec2(p.x*uRot.x - p.y*uRot.y, p.x*uRot.y + p.y*uRot.x); pos = uRect.xy + p; vec2 c = pos / uRes * 2. - 1.; gl_Position = vec4(c.x, -c.y, 0., 1.); }`;
  const FS = `#version 300 es
precision highp float; in vec2 uv, pos, qq; out vec4 o; uniform vec4 uBox;
uniform sampler2D A, H, M; uniform vec2 uPx, uRes, uRot; uniform vec3 uLight, uLcol, uAmb, uTint; uniform float uRelief, uMode, uLod, uAlpha, uEnv, uExp, uFall; uniform vec3 uBrush;
const float PI = 3.14159265;
vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
float hh(vec2 d){ return texture(H, uv + d * uPx).r; }
/* the studio that polished metal mirrors: a big soft lamp that moves with the light, a strip on the other side, a darker floor */
vec3 studio(vec3 r, float k){
  vec3 K = normalize(vec3((uLight.xy - uRes * .5) / 620. + vec2(-.3, -.62), .92)); float w = .1 + k * .62;
  float key = smoothstep(.9 - w, .985 + w * .1, dot(r, K)), strip = exp(-pow((r.x + K.x * .55 - .5) / (.05 + k * .5), 2.)) * .5, strip2 = exp(-pow((r.y + K.y * .4 + .56) / (.05 + k * .5), 2.)) * .5;
  float floor_ = mix(.02, .34, smoothstep(.5, -.8, r.y)) + .1 * smoothstep(-.2, -.75, r.x); return uLcol * (key * 1.2 + .34 * smoothstep(.1, 1.02, dot(r, K))) + vec3(.84, .92, 1.) * strip * .75 + vec3(1., .96, .9) * strip2 + uAmb * floor_ * 1.35;
}
float ggx(float nh, float a){ float d = nh * nh * (a * a - 1.) + 1.; return a * a / (PI * d * d); }
vec3 film(vec3 x){ x *= uExp; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main(){
  if (uMode > 1.5) { vec2 d = abs(qq - .5) * uBox.xy - (uBox.xy * .5 - uBox.z * 2. - uBox.w); float s = length(max(d, 0.)) + min(max(d.x, d.y), 0.) - uBox.w, a = (1. - smoothstep(-uBox.z, uBox.z * 2., s)) * uAlpha; o = vec4(uTint * a, a); return; } /* soft box */
  if (uMode > .5) { float a = textureLod(A, uv, uLod).a; o = vec4(uTint * a * uAlpha, a * uAlpha); return; } /* soft shadow or glow of a layer */
  vec4 t = texture(A, uv); if (t.a < .004) discard; vec3 c = lin(t.rgb / max(t.a, .001)), m = texture(M, uv).rgb; float rough = clamp(m.r, .05, 1.), metal = m.g;
  float dx = (hh(vec2(1., 0.)) - hh(vec2(-1., 0.))) * 2. + hh(vec2(1., 1.)) - hh(vec2(-1., 1.)) + hh(vec2(1., -1.)) - hh(vec2(-1., -1.));
  float dy = (hh(vec2(0., 1.)) - hh(vec2(0., -1.))) * 2. + hh(vec2(1., 1.)) - hh(vec2(1., -1.)) + hh(vec2(-1., 1.)) - hh(vec2(-1., -1.));
  vec2 g = vec2(dx, dy) / 8. * uRelief; g = vec2(g.x * uRot.x - g.y * uRot.y, g.x * uRot.y + g.y * uRot.x); vec3 N = normalize(vec3(-g, 1.));
  vec3 V = normalize(vec3((uRes * .5 - pos) / 1500., 1.)), P = vec3(pos, 0.), Lv = uLight - P; float far = length(Lv); vec3 L = Lv / far, Hv = normalize(L + V); float fall = 1. / (1. + pow(far / uFall, 2.)) * 2.;
  float nl = max(dot(N, L), 0.), nh = max(dot(N, Hv), 0.), nv = max(dot(N, V), .05), vh = max(dot(V, Hv), 0.), a = rough * rough + .02;
  vec3 F0 = mix(vec3(.04), c, metal), F = F0 + (1. - F0) * pow(1. - vh, 5.); vec3 spec = F * ggx(nh, a) * .25 / max(nv, .3);
  if (m.b > .02) { /* brushed metal: the shine stretches across the brush lines */
    vec2 d = uBrush.z > .5 ? normalize(pos - uBrush.xy + 1e-4) : vec2(uBrush.x, uBrush.y); vec3 T = normalize(vec3(d, 0.) - N * dot(N, vec3(d, 0.))); vec3 K = normalize(vec3((uLight.xy - pos) / max(uLight.z, 1.), 1.)); vec3 Hk = normalize(K + V);
    float th = dot(T, Hk), fan = pow(max(1. - th * th, 0.), 26. / (rough + .12)); vec3 K2 = normalize(vec3(-(uLight.xy - uRes * .5) / 1100. + vec2(.35, -.2), 1.)); float t2 = dot(T, normalize(K2 + V)), fan2 = pow(max(1. - t2 * t2, 0.), 60. / (rough + .12));
    spec = mix(spec, F * (fan * .62 + fan2 * .2), m.b);
  }
  vec3 R = reflect(-V, N), dif = c * (1. - metal) * (uAmb * (.62 + .38 * N.z) + uLcol * nl * fall * .95), mir = studio(R, rough) * F0 * uEnv * mix(.35, 1., metal) + (1. - metal) * studio(R, rough) * .04 * uEnv * (1. - rough);
  float matt = max(m.b, smoothstep(.16, .6, rough)); vec3 body = c * metal * mix(uAmb * .16 + uLcol * nl * fall * .05, uAmb * .8 + uLcol * nl * fall * .3, matt); vec3 x = dif + body + spec * uLcol * nl * fall * 1.1 + mir * mix(1., .55, m.b);
  o = vec4(pow(film(x), vec3(1. / 2.2)) * t.a * uAlpha, t.a * uAlpha);
}`;
  function open(canvas, opt = {}) {
    const o = { ambient: [0.34, 0.35, 0.38], color: [1, 0.95, 0.88], z: 430, fall: 1100, exposure: 1, env: 1, follow: 0.07, dpr: 2, ...opt }, gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'high-performance' });
    if (!gl) return null;
    const mk = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
    const pr = gl.createProgram(); gl.attachShader(pr, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, mk(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr)); gl.useProgram(pr);
    const u = {}, n = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const k = gl.getActiveUniform(pr, i).name; u[k] = gl.getUniformLocation(pr, k); }
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); const at = gl.getAttribLocation(pr, 'q'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1i(u.A, 0); gl.uniform1i(u.H, 1); gl.uniform1i(u.M, 2); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    const big = gl.getParameter(gl.MAX_TEXTURE_SIZE), layers = [], S = { gl, canvas, layers, w: 0, h: 0, dpr: 1, light: { x: 0, y: 0, z: o.z }, goal: { x: 0, y: 0 }, opt: o, dirty: true, lost: false };
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); S.lost = true; });
    const tex = (cv, mip) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!mip); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); if (mip) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); return t; };
    S.size = (w, h) => { S.dpr = Math.min(o.dpr, window.devicePixelRatio || 1); canvas.width = Math.round(w * S.dpr); canvas.height = Math.round(h * S.dpr); S.w = canvas.width / S.dpr; S.h = canvas.height / S.dpr; canvas.style.width = S.w + 'px'; canvas.style.height = S.h + 'px'; S.dirty = true; };
    /* w, h: size in screen points. paint(colour, height, matter) draws with the same points. Height: black is low, white is high. Matter: red = rough, green = metal, blue = brushed */
    S.layer = (l) => {
      const L = { x: 0, y: 0, rot: 0, pivot: [0, 0], relief: 8, brush: [0, 0, 0], alpha: 1, show: true, shadow: null, glow: null, ...l }; let k = L.scale || S.dpr; k = Math.min(k, big / L.w, big / L.h); L.k = k;
      const cv = [0, 1, 2].map(() => { const c = document.createElement('canvas'); c.width = Math.max(2, Math.round(L.w * k)); c.height = Math.max(2, Math.round(L.h * k)); return c; }), cx = cv.map((c) => { const x = c.getContext('2d'); x.scale(k, k); return x; });
      cx[1].fillStyle = '#000'; cx[1].fillRect(0, 0, L.w, L.h); cx[2].fillStyle = 'rgb(200,0,0)'; cx[2].fillRect(0, 0, L.w, L.h); L.paint(cx[0], cx[1], cx[2]); L.tex = [tex(cv[0], true), tex(cv[1]), tex(cv[2])]; L.px = [1 / cv[0].width, 1 / cv[0].height]; L.qw = k === S.dpr ? cv[0].width / k : L.w; L.qh = k === S.dpr ? cv[0].height / k : L.h; layers.push(L); S.dirty = true;
      L.free = () => { L.tex.forEach((t) => gl.deleteTexture(t)); const i = layers.indexOf(L); if (i >= 0) layers.splice(i, 1); S.dirty = true; }; return L;
    };
    const whole = (v) => Math.round(v * S.dpr) / S.dpr;
    const put = (L, mode, dx, dy, lod, alpha, tint) => {
      /* what stands still lies on whole screen pixels, so its lettering stays sharp */
      const z = L.zoom || 1, w = L.qw * z, h = L.qh * z, still = !mode && !L.rot && z === 1, x = still ? whole(L.x - L.pivot[0] * w) + L.pivot[0] * w : L.x + dx, y = still ? whole(L.y - L.pivot[1] * h) + L.pivot[1] * h : L.y + dy;
      gl.uniform4f(u.uUV, 0, 0, 1, 1);
      gl.uniform2f(u.uRes, S.w, S.h); gl.uniform2f(u.uPiv, L.pivot[0], L.pivot[1]); gl.uniform4f(u.uRect, x, y, w, h); gl.uniform2f(u.uRot, Math.cos(L.rot), Math.sin(L.rot)); gl.uniform1f(u.uMode, mode); gl.uniform1f(u.uLod, lod); gl.uniform1f(u.uAlpha, alpha); gl.uniform3f(u.uTint, ...tint);
      gl.uniform2f(u.uPx, ...L.px); gl.uniform1f(u.uRelief, L.relief * L.k); gl.uniform3f(u.uBrush, ...(L.brush[2] ? [L.brush[0] + L.x, L.brush[1] + L.y, 1] : L.brush)); L.tex.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    S.draw = () => {
      if (S.lost) return; gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform3f(u.uLight, S.light.x, S.light.y, S.light.z); gl.uniform3f(u.uLcol, ...o.color); gl.uniform3f(u.uAmb, ...o.ambient); gl.uniform1f(u.uEnv, o.env); gl.uniform1f(u.uExp, o.exposure); gl.uniform1f(u.uFall, o.fall);
      for (const L of layers) { if (!L.show) continue; if (L.y - L.pivot[1] * L.h > S.h + 60 || L.y + (1 - L.pivot[1]) * L.h < -60) continue; const s = L.shadow; if (s) { const kx = (L.x - S.light.x) / 900, ky = (L.y - S.light.y) / 900; put(L, 1, s.d * Math.max(-1.2, Math.min(1.2, kx)) + (s.x || 0), s.d * Math.max(-1.2, Math.min(1.2, ky)) + (s.y || 0), s.blur + Math.log2(L.k), s.alpha, [0, 0, 0]); } put(L, 0, 0, 0, 0, L.alpha, [0, 0, 0]); }
      if (S.after) S.after(); S.dirty = false;
    };
    /* a soft dark (or coloured) box, and one piece of a layer drawn again somewhere else: that is how a book leaves the shelf */
    S.box = (x, y, w, h, blur, alpha, tint = [0, 0, 0], round = 0) => { const p = blur * 2; gl.uniform2f(u.uRes, S.w, S.h); gl.uniform2f(u.uPiv, 0, 0); gl.uniform4f(u.uRect, x - p, y - p, w + 2 * p, h + 2 * p); gl.uniform2f(u.uRot, 1, 0); gl.uniform4f(u.uUV, 0, 0, 1, 1); gl.uniform1f(u.uMode, 2); gl.uniform4f(u.uBox, w + 2 * p, h + 2 * p, Math.max(0.5, blur), round); gl.uniform1f(u.uAlpha, alpha); gl.uniform3f(u.uTint, ...tint); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    S.piece = (L, rx, ry, rw, rh, x, y, zoom = 1, alpha = 1, rot = 0) => { gl.uniform2f(u.uRes, S.w, S.h); gl.uniform2f(u.uPiv, 0.5, 1); gl.uniform4f(u.uRect, x + rw / 2, y + rh, rw * zoom, rh * zoom); gl.uniform2f(u.uRot, Math.cos(rot), Math.sin(rot)); gl.uniform4f(u.uUV, rx / L.qw, ry / L.qh, (rx + rw) / L.qw, (ry + rh) / L.qh); gl.uniform1f(u.uMode, 0); gl.uniform1f(u.uLod, 0); gl.uniform1f(u.uAlpha, alpha); gl.uniform3f(u.uTint, 0, 0, 0); gl.uniform2f(u.uPx, ...L.px); gl.uniform1f(u.uRelief, L.relief * L.k); gl.uniform3f(u.uBrush, ...L.brush); L.tex.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    /* one step of the lamp towards its goal. Returns true when a new picture is needed */
    S.step = () => { const a = S.light, g = S.goal, dx = g.x - a.x, dy = g.y - a.y; if (Math.abs(dx) + Math.abs(dy) > 0.4) { a.x += dx * o.follow; a.y += dy * o.follow; S.dirty = true; } return S.dirty; };
    return S;
  }

  /* ------------------------------------------------------------ the same layers without WebGL: no live light, but everything is there */
  function flat(canvas) {
    const g = canvas.getContext('2d'); if (!g) return null; const layers = [], S = { plain: true, canvas, layers, w: 0, h: 0, dpr: 1, light: { x: 0, y: 0, z: 0 }, goal: { x: 0, y: 0 }, opt: {}, dirty: true, lost: false }, none = () => { const c = document.createElement('canvas'); c.width = c.height = 2; return c.getContext('2d'); }, ink = (c, a) => `rgba(${c.map((v) => Math.round(v * 255)).join(',')},${a})`;
    S.size = (w, h) => { S.dpr = Math.min(2, window.devicePixelRatio || 1); S.w = w; S.h = h; canvas.width = Math.round(w * S.dpr); canvas.height = Math.round(h * S.dpr); canvas.style.width = w + 'px'; canvas.style.height = h + 'px'; S.dirty = true; };
    S.layer = (l) => { const L = { x: 0, y: 0, rot: 0, pivot: [0, 0], alpha: 1, show: true, shadow: null, ...l }, c = document.createElement('canvas'), k = Math.min(L.scale || S.dpr, 8192 / L.w, 8192 / L.h); c.width = Math.max(2, Math.round(L.w * k)); c.height = Math.max(2, Math.round(L.h * k)); const x = c.getContext('2d'); x.scale(k, k); L.paint(x, none(), none()); L.pic = c; L.k = k; layers.push(L); S.dirty = true; L.free = () => { const i = layers.indexOf(L); if (i >= 0) layers.splice(i, 1); S.dirty = true; }; return L; };
    S.draw = () => { g.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); g.clearRect(0, 0, S.w, S.h); for (const L of layers) { if (!L.show) continue; const z = L.zoom || 1, s = L.shadow; g.save(); g.translate(L.x, L.y); g.rotate(L.rot); g.globalAlpha = L.alpha; if (s) { g.shadowColor = `rgba(0,0,0,${s.alpha * 0.8})`; g.shadowBlur = s.d * S.dpr; g.shadowOffsetY = (s.y || 0) * S.dpr; } g.drawImage(L.pic, -L.pivot[0] * L.w * z, -L.pivot[1] * L.h * z, L.w * z, L.h * z); g.restore(); } if (S.after) S.after(); S.dirty = false; };
    S.box = (x, y, w, h, blur, alpha, tint = [0, 0, 0], round = 0) => { g.save(); let far = 0; if (blur > 1) { far = S.w + w + blur * 8 + 200; g.shadowColor = ink(tint, alpha); g.shadowBlur = blur * 2; g.shadowOffsetX = far * S.dpr; } g.fillStyle = far ? '#000' : ink(tint, alpha); g.beginPath(); g.roundRect(x - far, y, Math.max(0, w), Math.max(0, h), round); g.fill(); g.restore(); };
    S.piece = (L, rx, ry, rw, rh, x, y, zoom = 1, alpha = 1) => { g.save(); g.globalAlpha = alpha; g.drawImage(L.pic, rx * L.k, ry * L.k, rw * L.k, rh * L.k, x + (rw * (1 - zoom)) / 2, y + rh * (1 - zoom), rw * zoom, rh * zoom); g.restore(); };
    S.step = () => S.dirty; return S;
  }

  /* ------------------------------------------------------------ small painters for heights */
  const rng = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const cache = new Map(), tile = (key, w, h, f) => { if (cache.has(key)) return cache.get(key); const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), im = x.createImageData(w, h); f(im.data, w, h); x.putImageData(im, 0, 0); cache.set(key, c); return c; };
  /* smooth noise that repeats without a seam */
  function noise(w, h, cell, seed) {
    const r = rng(seed), gx = Math.max(2, Math.round(w / cell)), gy = Math.max(2, Math.round(h / cell)), g = Float32Array.from({ length: gx * gy }, r), s = (t) => t * t * (3 - 2 * t);
    return (x, y) => { const fx = (x / w) * gx, fy = (y / h) * gy, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = s(fx - x0), ty = s(fy - y0), i = (a, b) => g[(((b % gy) + gy) % gy) * gx + (((a % gx) + gx) % gx)]; return (i(x0, y0) * (1 - tx) + i(x0 + 1, y0) * tx) * (1 - ty) + (i(x0, y0 + 1) * (1 - tx) + i(x0 + 1, y0 + 1) * tx) * ty; };
  }
  const grey = (d, k, v) => { d[k] = d[k + 1] = d[k + 2] = v; d[k + 3] = 255; };
  /* leather: small rounded cells with creases between them */
  const leather = () => tile('leather', 384, 384, (d, w, h) => {
    const r = rng(7), n = 1500, px = new Float32Array(n), py = new Float32Array(n), G = 24, cells = Array.from({ length: G * G }, () => []); for (let i = 0; i < n; i++) { px[i] = r() * w; py[i] = r() * h; cells[Math.floor((py[i] / h) * G) * G + Math.floor((px[i] / w) * G)].push(i); } const soft = noise(w, h, 90, 3), fine = noise(w, h, 3, 9);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let a = 1e9, b = 1e9; const cx = Math.floor((x / w) * G), cy = Math.floor((y / h) * G); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const p of cells[((cy + j + G) % G) * G + ((cx + i + G) % G)]) { let ex = Math.abs(px[p] - x), ey = Math.abs(py[p] - y); if (ex > w / 2) ex = w - ex; if (ey > h / 2) ey = h - ey; const q = ex * ex + ey * ey; if (q < a) { b = a; a = q; } else if (q < b) b = q; } const e = Math.min(1, (Math.sqrt(b) - Math.sqrt(a)) / 3.4); grey(d, (y * w + x) * 4, 40 + 150 * Math.sqrt(e) + 38 * soft(x, y) + 22 * fine(x, y)); }
  });
  /* book cloth: threads over and under */
  const cloth = () => tile('cloth', 192, 192, (d, w, h) => { const n = noise(w, h, 5, 4), m = noise(w, h, 40, 5); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const over = ((x >> 1) + (y >> 1)) & 1, v = over ? (x & 1 ? 200 : 150) : y & 1 ? 120 : 70; grey(d, (y * w + x) * 4, v * 0.72 + 46 * n(x, y) + 30 * m(x, y)); } });
  /* paper: soft fibres */
  const paper = () => tile('paper', 512, 512, (d, w, h) => { const a = noise(w, h, 3, 11), b = noise(w, h, 9, 12), c = noise(w, h, 70, 13); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) grey(d, (y * w + x) * 4, 96 + 60 * a(x, y) + 46 * b(x, y) + 40 * c(x, y)); });
  /* wood: long grain with pores. dark and light are rgb. Returns colour and height */
  const wood = (key, dark, light, W = 1024, H = 256, seed = 21) => {
    const n1 = noise(W, H, 210, seed), n2 = noise(W, H, 46, seed + 1), n3 = noise(W, H, 6, seed + 2), pore = noise(W * 1, H, 2.2, seed + 3), mk = (hgt) => tile(`wood${key}${hgt ? 'h' : 'c'}`, W, H, (d, w, h) => {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const warp = n1(x, y) * 74 + n2(x * 0.35, y) * 15, ring = 0.5 + 0.5 * Math.sin((y + warp) * 0.42), fib = n3(x * 0.05, y), po = pore(x * 0.045, y * 1) > 0.78 ? 1 : 0, v = Math.min(1, Math.max(0, 0.18 + 0.5 * ring * ring + 0.34 * fib - 0.36 * po + 0.16 * (n2(x * 0.2, y * 2) - 0.5))), k = (y * w + x) * 4; if (hgt) grey(d, k, 150 + 50 * fib - 90 * po + 18 * ring); else { for (let i = 0; i < 3; i++) d[k + i] = dark[i] + (light[i] - dark[i]) * v; d[k + 3] = 255; } } });
    return { c: mk(false), h: mk(true) };
  };
  /* fills a shape with a repeating tile */
  const fill = (x, t, scale = 1, dx = 0, dy = 0) => { const p = x.createPattern(t, 'repeat'); p.setTransform(new DOMMatrix([scale, 0, 0, scale, dx, dy])); x.fillStyle = p; };
  return { open, flat, rng, noise, tile, leather, cloth, paper, wood, fill };
})();
