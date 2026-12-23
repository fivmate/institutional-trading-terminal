/**
 * Institutional Trading Terminal // A code for the camera of a phone
 * Turns a web address into a QR code (ISO 18004, bytes, level M: up to 15% may be covered or dirty). It is made here in the page, no other website sees the address.
 */
window.QrCode = (function () {
  'use strict';
  /* version 1 to 15: check bytes of a block, then [blocks, data bytes] once or twice. ALIGN: where the small squares stand */
  const M = [[10, 1, 16], [16, 1, 28], [26, 1, 44], [18, 2, 32], [24, 2, 43], [16, 4, 27], [18, 4, 31], [22, 2, 38, 2, 39], [22, 3, 36, 2, 37], [26, 4, 43, 1, 44], [30, 1, 50, 4, 51], [22, 6, 36, 2, 37], [22, 8, 37, 1, 38], [24, 4, 40, 5, 41], [24, 5, 41, 5, 42]];
  const ALIGN = ['', '6 18', '6 22', '6 26', '6 30', '6 34', '6 22 38', '6 24 42', '6 26 46', '6 28 50', '6 30 54', '6 32 58', '6 34 62', '6 26 46 66', '6 26 48 70'].map((s) => (s ? s.split(' ').map(Number) : []));
  const MASK = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0, (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0];
  const EXP = new Uint8Array(512), LOG = new Uint8Array(256); for (let i = 0, v = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = v; LOG[v] = i; v = (v << 1) ^ (v & 128 ? 0x11d : 0); } const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
  /* the check bytes of one block */
  function check(data, n) { let g = [1]; for (let i = 0; i < n; i++) { const o = new Array(g.length + 1).fill(0); g.forEach((v, k) => { o[k] ^= v; o[k + 1] ^= mul(v, EXP[i]); }); g = o; } const r = new Array(n).fill(0); for (const b of data) { const f = b ^ r.shift(); r.push(0); for (let i = 0; i < n; i++) r[i] ^= mul(g[i + 1], f); } return r; }

  function make(text) {
    const bytes = [...new TextEncoder().encode(text)], v = M.findIndex((m, i) => m[1] * m[2] + (m[3] || 0) * (m[4] || 0) >= bytes.length + (i > 8 ? 3 : 2)) + 1; if (!v) throw new Error('too long for a code'); const m = M[v - 1], n = 17 + v * 4, room = m[1] * m[2] + (m[3] || 0) * (m[4] || 0);
    let bits = '0100' + bytes.length.toString(2).padStart(v > 9 ? 16 : 8, '0') + bytes.map((b) => b.toString(2).padStart(8, '0')).join(''); bits += '0'.repeat(Math.min(4, room * 8 - bits.length)); bits += '0'.repeat((8 - (bits.length % 8)) % 8); const data = bits.match(/.{8}/g).map((s) => parseInt(s, 2)); for (let k = 0; data.length < room; k++) data.push(k % 2 ? 17 : 236);
    const blocks = []; let at = 0; for (const [count, size] of [[m[1], m[2]], [m[3] || 0, m[4] || 0]]) for (let i = 0; i < count; i++) { const d = data.slice(at, (at += size)); blocks.push([d, check(d, m[0])]); }
    const all = []; for (let i = 0; i < Math.max(...blocks.map((b) => b[0].length)); i++) for (const b of blocks) if (i < b[0].length) all.push(b[0][i]); for (let i = 0; i < m[0]; i++) for (const b of blocks) all.push(b[1][i]);

    const g = Array.from({ length: n }, () => new Uint8Array(n)), fix = Array.from({ length: n }, () => new Uint8Array(n)), set = (x, y, on) => { if (x < 0 || y < 0 || x >= n || y >= n) return; g[y][x] = on ? 1 : 0; fix[y][x] = 1; };
    for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); } for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); set(cx + x, cy + y, d !== 2 && d !== 4); }
    const a = ALIGN[v - 1], z = a.length - 1; a.forEach((cx, i) => a.forEach((cy, k) => { if ((i === 0 && k === 0) || (i === 0 && k === z) || (i === z && k === 0)) return; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(cx + x, cy + y, Math.max(Math.abs(x), Math.abs(y)) !== 1); }));
    const format = (mask) => { let r = mask; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); const b = ((mask << 10) | r) ^ 0x5412, on = (i) => (b >>> i) & 1; for (let i = 0; i < 6; i++) set(8, i, on(i)); set(8, 7, on(6)); set(8, 8, on(7)); set(7, 8, on(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, on(i)); for (let i = 0; i < 8; i++) set(n - 1 - i, 8, on(i)); for (let i = 8; i < 15; i++) set(8, n - 15 + i, on(i)); set(8, n - 8, 1); }; format(0);
    if (v > 6) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25); const b = (v << 12) | r; for (let i = 0; i < 18; i++) { const p = n - 11 + (i % 3), q = Math.floor(i / 3), on = (b >>> i) & 1; set(p, q, on); set(q, p, on); } }
    let k = 0; for (let right = n - 1; right > 0; right -= 2) { if (right === 6) right = 5; for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const x = right - j, y = ((right + 1) & 2) === 0 ? n - 1 - i : i; if (!fix[y][x] && k < all.length * 8) { g[y][x] = (all[k >> 3] >>> (7 - (k & 7))) & 1; k++; } } }
    const flip = (f) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fix[y][x] && f(x, y)) g[y][x] ^= 1; };
    /* the pattern that is easiest to read for a camera */
    const bad = () => {
      let p = 0, dark = 0; const row = (get) => { for (let i = 0; i < n; i++) { let run = 0, was = -1, s = ''; for (let j = 0; j < n; j++) { const c = get(i, j); s += c; if (c === was) run++; else { if (run > 4) p += run - 2; run = 1; was = c; } } if (run > 4) p += run - 2; for (const q of ['10111010000', '00001011101']) for (let j = s.indexOf(q); j >= 0; j = s.indexOf(q, j + 1)) p += 40; } }; row((i, j) => g[i][j]); row((i, j) => g[j][i]);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { dark += g[y][x]; if (x && y && g[y][x] === g[y][x - 1] && g[y][x] === g[y - 1][x] && g[y][x] === g[y - 1][x - 1]) p += 3; } return p + Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10;
    };
    let best = 0, low = Infinity; MASK.forEach((f, i) => { flip(f); format(i); const p = bad(); if (p < low) { low = p; best = i; } flip(f); }); flip(MASK[best]); format(best); return { n, version: v, get: (x, y) => g[y][x] === 1 };
  }

  /* a picture for the page. Always dark on white, because a camera needs it that way. The three corners are round and the logo sits in the middle, that costs less than the code can bear */
  function svg(text, { dark = '#11131a', blue = '#2440d8', label = 'Code for the camera of your phone' } = {}) {
    const q = make(text), n = q.n, c = n > 36 ? 9 : 0, a = (n - c) / 2, eye = (x, y) => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7), hole = (x, y) => c && x >= a && x < a + c && y >= a && y < a + c; let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { if (!q.get(x, y) || eye(x, y) || hole(x, y)) continue; let w = 1; while (x + w < n && q.get(x + w, y) && !eye(x + w, y) && !hole(x + w, y)) w++; d += `M${x} ${y}h${w}v1h-${w}z`; x += w; }
    const ring = [[0, 0], [n - 7, 0], [0, n - 7]].map(([x, y]) => `<path fill="${dark}" fill-rule="evenodd" d="M${x + 2} ${y}h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2zM${x + 2} ${y + 1}a1 1 0 0 0-1 1v3a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-3a1 1 0 0 0-1-1z"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx=".8" fill="${blue}"/>`).join('');
    const logo = c ? `<g transform="translate(${a + 0.9} ${a + 0.9}) scale(${(c - 1.8) / 32})"><rect width="32" height="32" rx="7.5" fill="#0f1115"/><path fill="#f5f1eb" d="M4 20h6v8H4zM12 6h6v20h-6zM20 4h6v8h-6z"/><path fill="#3c5cff" d="M12 12h6v8h-6z"/></g>` : '';
    return `<svg class="qr" viewBox="-4 -4 ${n + 8} ${n + 8}" role="img" aria-label="${label}" shape-rendering="geometricPrecision"><rect x="-4" y="-4" width="${n + 8}" height="${n + 8}" rx="3" fill="#fff"/><path shape-rendering="crispEdges" fill="${dark}" d="${d}"/>${ring}${logo}</svg>`;
  }
  return { make, svg };
})();
