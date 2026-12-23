/**
 * Institutional Trading Terminal // Phone helper, part 1: the envelope of a push message
 *
 * Runs in your own Google account (Apps Script), where the crypto tools of a browser are missing. So the few pieces a push message needs are written out here:
 *   RFC 8291  the text is locked with the key of your phone. Google, Apple or Mozilla carry it, but only your phone can read it
 *   RFC 8292  the letter is signed, so that nobody else can write to your phone
 * Checked with the example of the standard, with the crypto of the browser, and with real messages (test/push_core.mjs, test/push_real.mjs).
 */
(function (root) {
  'use strict';
  const B = (v) => BigInt(v), Z = B(0), I = B(1), hex = (a) => B(`0x${[...a].map((x) => (x < 16 ? '0' : '') + x.toString(16)).join('') || '0'}`), num32 = (v) => { const s = v.toString(16).padStart(64, '0'), o = []; for (let i = 0; i < 64; i += 2) o.push(parseInt(s.slice(i, i + 2), 16)); return o; };
  const text = (s) => { const o = []; for (const c of unescape(encodeURIComponent(s))) o.push(c.charCodeAt(0)); return o; }, ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const to64 = (a) => { let o = ''; for (let i = 0; i < a.length; i += 3) { const n = (a[i] << 16) | ((a[i + 1] || 0) << 8) | (a[i + 2] || 0); o += ABC[n >> 18] + ABC[(n >> 12) & 63] + (i + 1 < a.length ? ABC[(n >> 6) & 63] : '') + (i + 2 < a.length ? ABC[n & 63] : ''); } return o; };
  const from64 = (s) => { const o = []; let n = 0, k = 0; for (const c of String(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')) { const v = ABC.indexOf(c); if (v < 0) throw new Error('not base64'); n = (n << 6) | v; k += 6; if (k >= 8) { k -= 8; o.push((n >> k) & 255); } } return o; };

  /* ============================================================ SHA-256 and what is built on it */
  const K = [], H0 = []; (function () { const frac = (x) => ((x - Math.floor(x)) * 4294967296) | 0; let n = 2; while (K.length < 64) { let prime = true; for (let f = 2; f * f <= n; f++) if (n % f === 0) { prime = false; break; } if (prime) { if (H0.length < 8) H0.push(frac(Math.sqrt(n))); K.push(frac(Math.cbrt(n))); } n++; } })();
  function sha(a) {
    const h = H0.slice(), l = a.length, m = a.slice(); m.push(128); while (m.length % 64 !== 56) m.push(0); const bits = l * 8; for (let i = 7; i >= 0; i--) m.push(i > 3 ? Math.floor(bits / 2 ** (8 * i)) & 255 : (bits >>> (8 * i)) & 255); const w = new Array(64), r = (x, n) => (x >>> n) | (x << (32 - n));
    for (let p = 0; p < m.length; p += 64) {
      for (let i = 0; i < 16; i++) w[i] = (m[p + i * 4] << 24) | (m[p + i * 4 + 1] << 16) | (m[p + i * 4 + 2] << 8) | m[p + i * 4 + 3]; for (let i = 16; i < 64; i++) { const x = w[i - 15], y = w[i - 2]; w[i] = (w[i - 16] + (r(x, 7) ^ r(x, 18) ^ (x >>> 3)) + w[i - 7] + (r(y, 17) ^ r(y, 19) ^ (y >>> 10))) | 0; }
      let [A, C, D, E, F, G, J, L] = h; for (let i = 0; i < 64; i++) { const t = (L + (r(F, 6) ^ r(F, 11) ^ r(F, 25)) + ((F & G) ^ (~F & J)) + K[i] + w[i]) | 0, u = ((r(A, 2) ^ r(A, 13) ^ r(A, 22)) + ((A & C) ^ (A & D) ^ (C & D))) | 0; L = J; J = G; G = F; F = (E + t) | 0; E = D; D = C; C = A; A = (t + u) | 0; }
      [A, C, D, E, F, G, J, L].forEach((v, i) => { h[i] = (h[i] + v) | 0; });
    } return h.flatMap((v) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]);
  }
  function hmac(key, a) { const k = (key.length > 64 ? sha(key) : key.slice()); while (k.length < 64) k.push(0); return sha(k.map((v) => v ^ 92).concat(sha(k.map((v) => v ^ 54).concat(a)))); }

  /* ============================================================ the curve P-256 */
  const p = B('0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff'), n = B('0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551'), b = B('0x5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604b'), GP = [B('0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296'), B('0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5'), I];
  const mod = (v, m = p) => { const x = v % m; return x < Z ? x + m : x; }, inv = (v, m = p) => { let [a, c, x, y] = [mod(v, m), m, I, Z]; while (a > I) { const q = c / a; [a, c, x, y] = [c - q * a, a, y - q * x, x]; } return mod(x, m); }, two = B(2), three = B(3), four = B(4), eight = B(8);
  function dbl([x, y, z]) { if (z === Z) return [x, y, z]; const d = mod(z * z), g = mod(y * y), e = mod(x * g), a = mod(three * (x - d) * (x + d)), X = mod(a * a - eight * e); return [X, mod(a * (four * e - X) - eight * g * g), mod(two * y * z)]; }
  function add(P, Q) { if (P[2] === Z) return Q; if (Q[2] === Z) return P; const [x1, y1, z1] = P, [x2, y2, z2] = Q, a = mod(z1 * z1), c = mod(z2 * z2), u1 = mod(x1 * c), u2 = mod(x2 * a), s1 = mod(y1 * z2 * c), s2 = mod(y2 * z1 * a); if (u1 === u2) return s1 === s2 ? dbl(P) : [I, I, Z]; const h = u2 - u1, r = s2 - s1, h2 = mod(h * h), h3 = mod(h * h2), v = mod(u1 * h2), X = mod(r * r - h3 - two * v); return [X, mod(r * (v - X) - s1 * h3), mod(h * z1 * z2)]; }
  function times(P, k) { let R = [I, I, Z]; for (const c of k.toString(2)) { R = dbl(R); if (c === '1') R = add(R, P); } return R; }
  const flat = ([x, y, z]) => { const i = inv(z), j = mod(i * i); return [mod(x * j), mod(y * j * i)]; }, raw = (P) => { const [x, y] = flat(P); return [4, ...num32(x), ...num32(y)]; }, point = (a) => { const x = hex(a.slice(1, 33)), y = hex(a.slice(33, 65)); if (a.length !== 65 || a[0] !== 4 || mod(y * y - (x * x * x - three * x + b)) !== Z) throw new Error('not a key of a phone'); return [x, y, I]; };
  const key = (a) => mod(hex(a), n - I) + I, pub = (d) => raw(times(GP, d)), shared = (d, their) => num32(flat(times(point(their), d))[0]);
  function sign(d, msg, seed) { const h = sha(msg), z = hex(h); for (let i = 0; ; i++) { const k = key(sha([...num32(d), ...h, ...seed, i])), r = mod(flat(times(GP, k))[0], n), s = mod(inv(k, n) * (z + r * d), n); if (r !== Z && s !== Z) return [...num32(r), ...num32(s)]; } }

  /* ============================================================ AES-128-GCM */
  const S = new Array(256); (function () { let a = 1, q = 1; do { a = a ^ ((a << 1) & 255) ^ (a & 128 ? 27 : 0); q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 255; if (q & 128) q ^= 9; const x = q ^ ((q << 1) | (q >> 7)) ^ ((q << 2) | (q >> 6)) ^ ((q << 3) | (q >> 5)) ^ ((q << 4) | (q >> 4)); S[a] = (x ^ 99) & 255; } while (a !== 1); S[0] = 99; })();
  function rounds(k) { const w = k.slice(); let c = 1; for (let i = 16; i < 176; i += 4) { let t = w.slice(i - 4, i); if (i % 16 === 0) { t = [S[t[1]] ^ c, S[t[2]], S[t[3]], S[t[0]]]; c = ((c << 1) ^ (c & 128 ? 283 : 0)) & 255; } for (let j = 0; j < 4; j++) w.push(w[i - 16 + j] ^ t[j]); } return w; }
  function block(w, a) { let s = a.map((v, i) => v ^ w[i]); const x2 = (v) => ((v << 1) ^ (v & 128 ? 27 : 0)) & 255; for (let r = 1; r < 11; r++) { const t = s.map((_, i) => S[s[(i + 4 * (i % 4)) % 16]]); if (r < 10) for (let c = 0; c < 16; c += 4) { const [e, f, g, h] = t.slice(c, c + 4), q = e ^ f ^ g ^ h; t[c] = e ^ q ^ x2(e ^ f); t[c + 1] = f ^ q ^ x2(f ^ g); t[c + 2] = g ^ q ^ x2(g ^ h); t[c + 3] = h ^ q ^ x2(h ^ e); } s = t.map((v, i) => v ^ w[r * 16 + i]); } return s; }
  function gcm(k, iv, plain) {
    const w = rounds(k), H = block(w, new Array(16).fill(0)), h = [0, 4, 8, 12].map((i) => (H[i] << 24) | (H[i + 1] << 16) | (H[i + 2] << 8) | H[i + 3]), ctr = (c) => block(w, [...iv, (c >>> 24) & 255, (c >>> 16) & 255, (c >>> 8) & 255, c & 255]);
    const out = []; for (let i = 0, c = 2; i < plain.length; i += 16, c++) { const q = ctr(c); for (let j = 0; j < 16 && i + j < plain.length; j++) out.push(plain[i + j] ^ q[j]); }
    let y = [0, 0, 0, 0]; const mix = (a) => { let z = [0, 0, 0, 0], v = h.slice(); for (let i = 0; i < 4; i++) y[i] ^= (a[i * 4] << 24) | (a[i * 4 + 1] << 16) | (a[i * 4 + 2] << 8) | a[i * 4 + 3]; for (let i = 0; i < 128; i++) { if (y[i >> 5] & (1 << (31 - (i & 31)))) z = z.map((q, j) => q ^ v[j]); const low = v[3] & 1; v = [v[0] >>> 1, (v[1] >>> 1) | (v[0] << 31), (v[2] >>> 1) | (v[1] << 31), (v[3] >>> 1) | (v[2] << 31)]; if (low) v[0] ^= 0xe1000000; } y = z; };
    for (let i = 0; i < out.length; i += 16) { const a = out.slice(i, i + 16); while (a.length < 16) a.push(0); mix(a); } const bits = out.length * 8; mix([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, (bits >>> 24) & 255, (bits >>> 16) & 255, (bits >>> 8) & 255, bits & 255]);
    const e = ctr(1); return out.concat(y.flatMap((v) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]).map((v, i) => v ^ e[i]));
  }

  /* ============================================================ the locked letter for one phone. sub: { endpoint, p256dh, auth }, salt: 16 bytes, d: a key for this letter only */
  function lock(sub, plain, salt, d) {
    const theirs = from64(sub.p256dh), mine = pub(d), ikm = hmac(hmac(from64(sub.auth), shared(d, theirs)), [...text('WebPush: info'), 0, ...theirs, ...mine, 1]), prk = hmac(salt, ikm), cek = hmac(prk, [...text('Content-Encoding: aes128gcm'), 0, 1]).slice(0, 16), nonce = hmac(prk, [...text('Content-Encoding: nonce'), 0, 1]).slice(0, 12);
    return [...salt, 0, 0, 16, 0, 65, ...mine, ...gcm(cek, nonce, [...plain, 2])];
  }
  /* who writes: a signed pass, good for twelve hours and only for the service of this phone */
  function pass(endpoint, d, site, now, seed) { const aud = String(endpoint).match(/^https:\/\/[^/]+/)[0], body = `${to64(text('{"typ":"JWT","alg":"ES256"}'))}.${to64(text(JSON.stringify({ aud, exp: Math.floor(now / 1000) + 43200, sub: site })))}`; return `vapid t=${body}.${to64(sign(d, text(body), seed))}, k=${to64(pub(d))}`; }
  /* everything for the request. random: a function that gives n random bytes */
  function letter(sub, message, { priv, site, now, random, ttl = 3600, urgent = true }) {
    const d = hex(from64(priv)); return { url: sub.endpoint, headers: { TTL: String(Math.max(0, Math.round(ttl))), Urgency: urgent ? 'high' : 'normal', 'Content-Encoding': 'aes128gcm', Authorization: pass(sub.endpoint, d, site, now, random(32)) }, body: lock(sub, text(typeof message === 'string' ? message : JSON.stringify(message)), random(16), key(random(32))) };
  }

  root.PushLetter = { letter, lock, pass, sign, pub, shared, gcm, sha, hmac, text, to64, from64, key, hex };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.PushLetter;
})(typeof globalThis !== 'undefined' ? globalThis : this);
