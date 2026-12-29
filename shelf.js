/**
 * Institutional Trading Terminal // The shelf and the opened book
 * All 814 lessons as real books. The colour tells the course, the thickness tells how long the lesson is. The spines are painted once
 * (colour, height, matter) and a live lamp shines on them (lit.js). A click opens the book: its video on the left page, its key
 * takeaways on the right page. Data: books_data.js, takeaways.js (loaded when the Library opens).
 */
window.Shelf = (function () {
  'use strict';
  const A = window.App, L = window.LIT, B = window.BOOKS, { $, $$, esc, clamp, read, write } = A;
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches, mix = (a, b, t) => a + (b - a) * t, hash = (n) => { const s = Math.sin(n * 12.9898 + 4.1414) * 43758.5453; return s - Math.floor(s); }, g8 = (v) => `rgb(${v},${v},${v})`;
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), css = (c, a = 1) => `rgba(${c.map((v) => Math.round(clamp(v, 0, 255))).join(',')},${a})`, shade = (c, f) => (f < 0 ? c.map((v) => v * (1 + f)) : c.map((v) => v + (255 - v) * f)), lum = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;

  /* ============================================================ the books: a course stands together, inside it the lessons follow each other */
  const COURSES = B.courses, ORDER = [0, 10, 12, 15, 16, 6, 8, 11, 9, 17, 18, 5, 1, 19, 2, 7, 20, 3, 4, 13, 14], NUM = /(?:Episode|Lecture #|Vol\.?|Model #?|Development|Concepts - |Part) ?#?0*(\d+)/i;
  const books = B.lessons.map((l, i) => ({ i, s: l[0], part: l[1], title: l[2], min: l[3], vid: l[4], list: B.lists[l[5]], no: l[6] || +(l[2].match(NUM) || [0, 0])[1], k: hash(i + 1), k2: hash(i * 3 + 7) }));
  const sorted = ORDER.flatMap((s) => books.filter((b) => b.s === s).map((b, k) => [b, b.part * 1000 + b.no, k]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map((x) => x[0])), COUNT = COURSES.map((_, s) => books.filter((b) => b.s === s).length);
  const long = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`), course = (b) => COURSES[b.s] + (b.part ? `, month ${b.part}` : ''), video = (b, at) => `https://www.youtube.com/watch?v=${b.vid}${b.list ? `&list=${b.list}` : ''}${at ? `&t=${at}s` : ''}`, playlist = (b) => (b.list ? `https://www.youtube.com/playlist?list=${b.list}` : '');
  /* the short name of a book: its course is always written next to it, so only what tells the books apart */
  for (const b of books) b.short = b.title.replace(/^(2025 Lecture Series|ICT 2024 Mentorship|ICT Mentorship 2023|ICT 2023 Mentorship|2026 ICT Mentorship|OTE Pattern Recognition Series|ICT Precision Trading Concepts|ICT Institutional Price Action|ICT Price Action Chronicles|ICT - Mastering High Probability Scalping|ICT Charter Price Action|ICT Mentorship 2022|2022 ICT Mentorship|(?:ICT )?Pattern Recognition(?: Drills?)?|ICT Forex Scout Sniper Basic Field Guide|ICT (?:Forex )?Price Action (?:Lesson|Lecture))\s*[-:,]?\s*/i, '').replace(/^ICT\s+(?:-\s+|202\d\s+)?(?=[A-Z0-9])/, '').replace(/^- /, '').replace(/^Ep 0*(\d+)$/, 'Episode $1').replace(/^Vol\.? ?0*(\d+)/, 'Volume $1').replace(/^(\d)$/, 'Part $1') || b.title;

  /* bookmarks: the reader puts them in, this browser remembers them */
  const KEY = 'ict_v5_bookmarks', marks = new Set([].concat(read(KEY, [])).filter((i) => books[i])); addEventListener('storage', (e) => { if (e.key !== KEY) return; marks.clear(); for (const i of [].concat(read(KEY, []))) if (books[i]) marks.add(i); A.emit('bookmark', -1); });
  const hear = (name) => window.SoundFX && window.SoundFX.play(name);
  function mark(i) { hear('ribbon'); if (marks.has(i)) marks.delete(i); else marks.add(i); write(KEY, [...marks]); A.emit('bookmark', i); return marks.has(i); }

  /* ============================================================ one binding, cloth with foil, in two lights: daylight, and a lamp at night. The books stand on one thin line in front of the wall of the page */
  const font = () => window.Look.font, cloth = (...c) => ({ c, h: 0.88 }), foilDark = { rough: 150 };
  const MONTH = ['#6e1f28', '#7c2b22', '#80431b', '#6b5513', '#4d5b2a', '#1f4f3a', '#17494f', '#1d3e63', '#2a3270', '#47295f', '#6a2352', '#33363d'];
  const BIND = {
    row: 326, top: 24, board: 50, side: 0, relief: 9, round: 2.5, ribbon: '#c3202f',
    tones: [{ month: MONTH, icon: '#4f8fc4', h: 0.9, vary: 0.01 }, cloth('#12325c', '#173a66'), cloth('#5a1d23', '#651f28'), { ...cloth('#b7a58a', '#c2b196'), dark: true }, cloth('#1c2027', '#262b33'), cloth('#1e4a3c', '#235446'), cloth('#a8482a'), cloth('#2b2f6b', '#323781'), cloth('#7d6a24'), cloth('#4a4f57'), cloth('#8a3d2a', '#96452f'), cloth('#0f5a5e'), { ...cloth('#b98a4a', '#c49556'), dark: true }, cloth('#3c2148', '#462854'), cloth('#7f1d2f'), cloth('#5b3a28', '#65422f'), cloth('#59603a'), cloth('#6f4358'), { ...cloth('#a5b09b', '#b0baa6'), dark: true }, cloth('#2b638c', '#336d97'), cloth('#24776b', '#2b8175')],
    dress(b, T, k) {
      const { x, y, w, h, foil } = k, col = T.dark ? '#2a221a' : '#efe9de', m = T.dark ? foilDark : {}, top = y + 15, low = y + h - 15; foil(m, (p) => { p.fillRect(x, top, w, 1.4); p.fillRect(x, top + 4, w, 0.8); p.fillRect(x, low - 1.4, w, 1.4); p.fillRect(x, low - 5, w, 0.8); }, col, 26);
      title(b, k, 13.5, 500, y + 26, y + h - (b.no && w > 17 ? 44 : 26), (d) => foil(m, d, col, 12)); if (b.no && w > 17) foil(m, (p) => { p.font = `500 ${Math.min(13.5, w * 0.5)}px ${font()}`; p.textAlign = 'center'; p.textBaseline = 'middle'; p.fillText(b.no, x + w / 2, y + h - 30); }, col);
    }
  };
  /* shade: how dark the shadows are, dye: how light the cloth is (less is deeper, so the titles stand out), foot: the glow of the line on the feet of the books, gap: how much darker than the wall the empty place of a book is */
  const LIGHT = {
    night: { shade: 1, dye: 0.88, foot: 'rgba(255,214,170,', gap: 0.5, light: { z: 320, fall: 620, ambient: [0.24, 0.25, 0.28], exposure: 0.74, env: 1.5, color: [1, 0.93, 0.84] } },
    day: { shade: 0.45, dye: 0.68, gap: 0.93, light: { z: 420, fall: 1500, ambient: [0.56, 0.58, 0.62], exposure: 0.8, env: 1.1, color: [1, 0.96, 0.9] } }
  };
  const cfg = () => { const o = LIGHT[window.Look.light() ? 'day' : 'night']; return { ...BIND, ...o, hole: rgb(window.Look.css('--ground')).map((v) => (v / 255) * o.gap) }; }, tone = (b, T = BIND.tones[b.s]) => (T.month ? T.month[(b.part + 11) % 12] : T.c[Math.floor(b.k * T.c.length)]), colour = (i) => tone(books[i]), chip = (s) => { const T = BIND.tones[s]; return T.icon || T.c[0]; };

  /* ============================================================ painting. a is colour, H is height, M is matter (rough, metal) */
  function fit(x, t, w) { if (x.measureText(t).width <= w) return t; let a = 0, b = t.length; while (a < b) { const m = (a + b + 1) >> 1; if (x.measureText(t.slice(0, m).trimEnd() + '…').width <= w) a = m; else b = m - 1; } return a > 2 ? t.slice(0, a).trimEnd() + '…' : ''; }
  /* the title runs down the spine: one line, or two lines on a thick book when it is too long for one */
  function title(b, k, size, weight, from, to, print) {
    const { x, w } = k, len = to - from, t = b.short, set = (s) => { for (const p of [k.A, k.H, k.M]) p.font = `${weight} ${s}px ${font()}`; }; let s = Math.min(size, w * 0.52), two = null; set(s);
    const wide = (q) => k.A.measureText(q).width, small = (over, low) => { if (over > len) { s = Math.min(s, Math.max(low, (s * len) / over)); set(s); } };
    if (wide(t) > len && w >= 28) { /* the best place for the break is where both lines are about as long */
      const words = t.split(' '); let best = Infinity; s = Math.min(size, (w - 4.5) / 2.12); set(s); for (let n = 1; n < words.length; n++) { const a = words.slice(0, n).join(' '), z = words.slice(n).join(' '), m = Math.max(wide(a), wide(z) * 1.001); if (m < best && !/ [-&]$/.test(a)) { best = m; two = [a, z]; } }
      if (two) { small(best, 10.6); two = two.map((q) => fit(k.A, q, len)); } else { s = Math.min(size, w * 0.52); set(s); } }
    if (!two) small(wide(t), 11.6);
    const list = two || [fit(k.A, t, len)]; list.forEach((line, n) => line && print((p) => { p.save(); p.translate(x + w / 2 + (two ? (n ? -0.54 : 0.54) * s : 0), from); p.rotate(Math.PI / 2); p.textBaseline = 'middle'; p.textAlign = 'left'; p.fillText(line, 0, 0.5); p.restore(); }));
  }
  function paintRow(row, o, a, H, M, W, HH) {
    const floor = HH - o.board, top = row.top, dk = o.shade, groups = []; H.fillStyle = '#333'; H.fillRect(0, 0, W, HH); for (const b of row.books) { const g = groups[groups.length - 1]; if (g && b.x - g.x1 < 3) { g.x1 = b.x + b.w; g.last = b; } else groups.push({ x0: b.x, x1: b.x + b.w, last: b }); }
    for (const b of row.books) {
      const T = o.tones[b.s], c = shade(rgb(tone(b, T)).map((v) => v * (T.dark ? 1 : o.dye)), (b.k2 - 0.5) * 0.1), h = Math.round((floor - top) * (T.h + (b.k2 - 0.5) * (T.vary ?? 0.02))), y = floor - h, x = b.x, w = b.w - 1; b.y = y; b.h = h; b.up = 0;
      a.save(); a.fillStyle = `rgba(0,0,0,${0.5 * dk})`; a.fillRect(x, y + 4, w + 1, h - 4); /* soft gap to the neighbours */
      const r = o.round, shape = (p) => { p.beginPath(); p.moveTo(x, floor); p.lineTo(x, y + r); p.quadraticCurveTo(x, y, x + r, y); p.lineTo(x + w - r, y); p.quadraticCurveTo(x + w, y, x + w, y + r); p.lineTo(x + w, floor); p.closePath(); };
      shape(a); a.clip(); a.fillStyle = css(c); a.fillRect(x, y, w, h); const e = a.createLinearGradient(x, 0, x + w, 0); e.addColorStop(0, 'rgba(0,0,0,.5)'); e.addColorStop(0.16, 'rgba(0,0,0,.06)'); e.addColorStop(0.42, 'rgba(255,255,255,.05)'); e.addColorStop(0.84, 'rgba(0,0,0,.08)'); e.addColorStop(1, 'rgba(0,0,0,.55)');
      /* the round back of the book, then the threads of the cloth */
      H.save(); shape(H); H.clip(); const q = H.createLinearGradient(x, 0, x + w, 0), n = 8; for (let i = 0; i <= n; i++) { const u = (i / n) * 2 - 1; q.addColorStop(i / n, g8(Math.round(24 + 150 * Math.sqrt(Math.max(0, 1 - u * u * 0.94))))); } H.fillStyle = q; H.fillRect(x, y, w, h);
      H.globalCompositeOperation = 'overlay'; H.globalAlpha = 0.34; L.fill(H, L.cloth(), 0.5, b.k * 300, b.k2 * 300); H.fillRect(x, y, w, h); H.globalCompositeOperation = 'source-over'; H.globalAlpha = 1; a.globalCompositeOperation = 'soft-light'; a.globalAlpha = 0.5; L.fill(a, L.cloth(), 0.5, b.k * 300, b.k2 * 300); a.fillRect(x, y, w, h); a.globalCompositeOperation = 'source-over'; a.globalAlpha = 1;
      M.save(); shape(M); M.clip(); M.fillStyle = 'rgb(205,0,0)'; M.fillRect(x, y, w, h); o.dress(b, T, { A: a, H, M, x, y, w, h, foil }); a.fillStyle = e; a.fillRect(x, y, w, h); a.restore(); H.restore(); M.restore();
    }
    for (const g of groups) {
      /* where the books touch the line it is a little darker by day, and at night the line shines up on them */
      const f = a.createLinearGradient(0, floor - (o.foot ? 64 : 22), 0, floor); f.addColorStop(0, o.foot ? o.foot + '0)' : 'rgba(0,0,0,0)'); f.addColorStop(1, o.foot ? o.foot + '.3)' : `rgba(0,0,0,${0.4 * dk})`); a.fillStyle = f; a.fillRect(g.x0, floor - 64, g.x1 - g.x0 - 1, 64);
      /* the last book of a group throws a soft shadow on the wall beside it */
      const s = a.createLinearGradient(g.x1 - 1, 0, g.x1 + 19, 0); s.addColorStop(0, `rgba(0,0,0,${0.075 * dk})`); s.addColorStop(0.4, `rgba(0,0,0,${0.03 * dk})`); s.addColorStop(1, 'rgba(0,0,0,0)'); a.fillStyle = s; for (let i = 0; i < 6; i++) a.fillRect(g.x1 - 1, g.last.y + 8 + i * 5, 20, floor - g.last.y - 8 - i * 5);
    }
    for (const b of row.books) if (marks.has(b.i)) ribbon(b, o, a, H, M, W, dk);
    /* foil: metal pressed a little into the cover */
    function foil(p, draw, col, deep = 34) { a.fillStyle = a.strokeStyle = col; draw(a); H.fillStyle = H.strokeStyle = `rgba(0,0,0,${deep / 100})`; draw(H); M.fillStyle = M.strokeStyle = `rgb(${p.rough ?? 74},255,0)`; draw(M); }
  }
  function ribbon(b, o, a, H, M, W, dk) {
    const w = clamp(b.w * 0.34, 7, 11), x = Math.round(b.x + b.w * 0.5 - w / 2 + (b.k - 0.5) * b.w * 0.2), y = b.y + 1, h = 17, c = rgb(o.ribbon), way = (p) => { p.beginPath(); p.moveTo(x, y); p.lineTo(x + 0.8, y - h); p.lineTo(x + w / 2 + 0.8, y - h + 4); p.lineTo(x + w + 0.8, y - h); p.lineTo(x + w, y); p.closePath(); p.fill(); };
    a.fillStyle = `rgba(0,0,0,${0.5 * dk})`; a.save(); a.beginPath(); a.rect(0, 0, W, y); a.clip(); a.translate(2.5, 2); way(a); a.restore(); const q = a.createLinearGradient(x, 0, x + w, 0); q.addColorStop(0, css(shade(c, -0.2))); q.addColorStop(0.35, css(shade(c, 0.24))); q.addColorStop(1, css(shade(c, -0.3))); a.fillStyle = q; way(a); H.fillStyle = '#ccc'; way(H); M.fillStyle = 'rgb(120,0,0)'; way(M); b.up = h + 1;
  }

  /* ============================================================ which book stands where. groups: [{ name, label, books }], k makes the books of a short list thicker */
  function place(groups, width, k) {
    const rows = [], gap = 24, thick = (b) => Math.round(mix(21, 45, Math.sqrt(clamp(b.min / 120, 0.02, 1))) * k); let row = null, x = 0;
    for (const g of groups) { let first = true; for (const b of g.books) { const w = thick(b); if (!row || x + (first && x ? gap : 0) + w > width) { row = { books: [], tags: [], end: 0 }; rows.push(row); x = 0; } else if (first && x) x += gap; if (first || !row.tags.length) row.tags.push({ x, g, first, l: [] }); row.tags[row.tags.length - 1].l.push(b); row.books.push({ ...b, x, w, tag: row.tags[row.tags.length - 1] }); x += w; row.end = x; first = false; } }
    /* every board says what stands on it: the months of the mentorship, or the lessons of a course that goes on over several boards */
    const span = (a, z, w) => (a === z ? `, ${w} ${a}` : `, ${w}s ${a} ${z === a + 1 ? 'and' : 'to'} ${z}`);
    for (const r of rows) for (const t of r.tags) { const l = t.l, g = t.g, a = l[0], z = l[l.length - 1]; t.text = t.first ? g.label : g.name; t.more = g.unit === 'month' ? span(a.part, z.part, 'month') + (t.first && width > 900 ? ', one colour for each month' : '') : g.unit && !t.first ? (l.every((b) => b.no) ? span(a.no, z.no, g.unit) : g.books.every((b) => !b.no) ? span(g.books.indexOf(a) + 1, g.books.indexOf(z) + 1, g.unit) : '') : ''; }
    /* a full row ends exactly at the side of the shelf */
    rows.forEach((r, n) => { if (n === rows.length - 1 && r.end < width * 0.8) return; const f = width / r.end; for (const b of r.books) { const s = Math.round(b.x * f), e = Math.round((b.x + b.w) * f); b.x = s; b.w = e - s; } for (const t of r.tags) t.x = r.books.find((b) => b.tag === t).x; }); return rows;
  }

  /* ============================================================ the wall: only the rows near the window are painted, one canvas follows the page */
  function wall(host, pick) {
    const scene = document.createElement('div'), tip = document.createElement('div'); scene.className = 'wall'; tip.className = 'wall-tip'; tip.hidden = true; host.append(scene, tip);
    let S = null, cv = null, o = cfg(), groups = [], rows = [], flat = [], W = 0, RH = o.row, hot = null, lift = 0, raf = 0, find = null, mouse = null, woke = 0, last = 0, tab = -1; const PAD = 130, near = () => host.offsetParent !== null && !document.hidden;
    /* the lamp needs 3D from the graphics card. Without it the same books are shown as a flat picture */
    function lamp() { if (S && !S.lost) return; const fresh = () => { if (cv) cv.remove(); cv = document.createElement('canvas'); cv.className = 'wall-light'; cv.setAttribute('aria-hidden', 'true'); scene.prepend(cv); }; for (const r of rows) r.L = null; S = null; fresh(); try { S = L.open(cv, { dpr: innerWidth < 900 ? 2 : 1.5, follow: 0.09, ...o.light }); } catch (e) { console.error('shelf:', e); } if (!S) { fresh(); S = L.flat(cv); } }
    const drop = () => { for (const r of rows) if (r.L) { r.L.free(); r.L = null; } }, size = () => { if (S) S.size(W, Math.min(innerHeight + 2 * PAD, scene.offsetHeight)); }, ask = () => { if (!raf) raf = requestAnimationFrame(frame); }, wake = () => { woke = performance.now(); ask(); };
    function build(force) {
      const w = Math.round(host.clientWidth); if (!w || (w === W && !force)) return; W = w; lamp(); drop(); const phone = w < 640, few = groups.reduce((n, g) => n + g.books.length, 0) < (phone ? 9 : 26); RH = phone ? Math.round(o.row * 0.88) : o.row; hot = null; tip.hidden = true;
      rows = place(groups, w - 2 * o.side, few ? 1.3 : 1); flat = []; for (const r of rows) { r.top = phone ? Math.round(o.top * 0.7) : o.top; for (const b of r.books) { b.x += o.side; flat.push(b); } for (const t of r.tags) t.x += o.side; } scene.style.height = rows.length * RH + 'px'; $$('.wall-row', scene).forEach((e) => e.remove());
      const f = document.createDocumentFragment(); if (!flat.some((b) => b.i === tab)) tab = flat.length ? flat[0].i : -1; rows.forEach((r, n) => { const e = document.createElement('div'); e.className = 'wall-row'; e.style.cssText = `top:${n * RH}px;height:${RH}px`; e.innerHTML = r.tags.map((t, i) => `<span class="wall-name${t.first ? '' : ' on'}" aria-hidden="true" style="left:${t.x}px;max-width:${(r.tags[i + 1] ? r.tags[i + 1].x : w) - t.x - 14}px">${esc(t.text)}${t.more ? `<i>${esc(t.more)}</i>` : ''}</span>`).join('') + r.books.map((b) => `<button type="button" data-b="${b.i}" tabindex="${b.i === tab ? 0 : -1}" style="left:${b.x}px;width:${b.w}px;top:${r.top}px;bottom:${o.board}px" aria-label="${esc(b.short)}, ${esc(course(b))}, ${long(b.min)}"></button>`).join(''); f.append(e); }); scene.append(f); names(); size(); wake();
    }
    /* a name that does not fit gets shorter. The last one of a board may reach to the left, a narrow place takes two lines. Nothing is ever cut */
    function names() {
      const all = $$('.wall-name', scene); if (!all.length) return; const c = document.createElement('canvas').getContext('2d'); c.font = getComputedStyle(all[0]).font; const wide = (x) => c.measureText(x).width + 2; let n = 0;
      for (const r of rows) { let end = -14; r.tags.forEach((t, i) => {
        const e = all[n++], next = r.tags[i + 1], room = next ? next.x - t.x - 14 : W - t.x, forms = [t.text + t.more, t.text, t.g.name, t.g.short].filter(Boolean); let x = forms.find((f) => wide(f) <= room), left = t.x;
        if (!x && !next && (x = forms.find((f) => wide(f) <= W - end - 14))) left = W - wide(x);
        if (x) e.innerHTML = x === forms[0] && t.more ? `${esc(t.text)}<i>${esc(t.more)}</i>` : esc(x);
        else {
          const w = String(t.g.short || t.g.name).split(' '), cuts = w.slice(1).map((_, k) => [w.slice(0, k + 1).join(' '), w.slice(k + 1).join(' ')]), most = (p) => Math.max(...p.map(wide)), two = cuts.sort((p, q) => most(p) - most(q))[0];
          if (!two || most(two) > room) { e.hidden = true; return; } e.classList.add('two'); e.innerHTML = two.map(esc).join('<br>'); x = two[0].length > two[1].length ? two[0] : two[1];
        }
        e.style.left = `${left}px`; e.style.maxWidth = 'none'; end = left + wide(x);
      }); }
    }
    function frame(t) {
      raf = 0; if (!S || !W || !near()) return; if (S.lost) { build(true); if (!S || S.lost) return; } const box = scene.getBoundingClientRect(), idle = !mouse && !calm() && t - woke < 45000; if (idle && !hot && t - last < 30 && !S.dirty) return ask(); last = t;
      const k = S.dpr, off = Math.round(clamp(-box.top - PAD, 0, Math.max(0, box.height - S.h)) * k) / k, cy = box.top + off; let made = 0; const on = [];
      rows.forEach((r, n) => { const y = n * RH - off, see = y < S.h && y + RH > 0, soon = y < S.h + RH && y + RH > -RH; if ((see || (soon && !made)) && !r.L) { r.L = S.layer({ w: W, h: RH, relief: o.relief, paint: (a, h, m) => paintRow(r, o, a, h, m, W, RH) }); made++; } if (r.L) { r.L.y = y; r.L.x = 0; r.L.show = see; if (y > S.h + RH * 3 || y < -RH * 4) { r.L.free(); r.L = null; } } if (see) on.push(r); }); if (made || S.off !== off) { S.dirty = true; S.off = off; }
      const g = mouse && mouse[1] > box.top - 200 ? [mouse[0] - box.left, mouse[1] - cy] : [W * 0.5 + (calm() ? 0 : Math.sin(t / 5200) * W * 0.24), Math.max(0, -cy) + Math.min(innerHeight, S.h) * 0.36]; S.goal.x = g[0]; S.goal.y = g[1]; if (!S.light.x) { S.light.x = g[0]; S.light.y = g[1]; }
      const more = S.step(), goal = hot && !hot.leave ? 1 : 0; lift += (goal - lift) * (calm() ? 1 : 0.2); const move = Math.abs(goal - lift) > 0.004; if (!move && hot && hot.leave) { hot = null; S.dirty = true; } if (move) S.dirty = true;
      /* the book under the hand comes out of the shelf */
      S.after = () => { if (!hot || !hot.r.L) return; const { b, r } = hot, e = lift, y = r.L.y, dy = -15 * e; S.box(b.x + 1, y + b.y + 3, b.w - 2, b.h - 3, 1.5, 0.86 * e, o.hole); S.box(b.x + 5 * e, y + b.y + dy + 14 * e, b.w, b.h, 9, 0.5 * e * (0.3 + 0.7 * o.shade)); const up = b.up || 1, k = S.dpr, on = (v) => Math.round(v * k) / k, x0 = on(b.x - 0.5), y0 = on(b.y - up), x1 = on(b.x + b.w - 0.5), y1 = on(b.y + b.h); S.piece(r.L, x0, y0, x1 - x0, y1 - y0, x0, on(y) + y0 + on(dy)); };
      cv.style.transform = `translateY(${off}px)`; if (more || move || made) S.draw(); if (more || move || made || idle) ask();
    }
    const at = (el) => { const i = el && el.dataset ? +el.dataset.b : NaN; for (const r of rows) { const b = r.books.find((q) => q.i === i); if (b) return { b, r, t: el }; } return null; }, over = (e) => at(e.target.closest && e.target.closest('[data-b]'));
    function show(h) {
      if (!h) { if (hot) hot.leave = true; tip.hidden = true; return ask(); } if (!hot || hot.b !== h.b) lift = hot && !hot.leave ? 0.25 : 0; hot = { ...h, leave: false }; const p = h.t.getBoundingClientRect(), q = host.getBoundingClientRect(); tip.innerHTML = `<b>${esc(h.b.short)}</b><span>${esc(course(h.b))}. ${long(h.b.min)}</span>`; tip.hidden = false;
      const w = tip.offsetWidth, tall = tip.offsetHeight, room = p.top - Math.max(0, parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--top')) || 0) - 30; tip.style.left = clamp(p.left - q.left + p.width / 2 - w / 2, 4, q.width - w - 4) + 'px'; tip.style.top = (room > tall ? p.top - q.top + (h.b.y || h.r.top) - h.r.top - tall - 26 - (h.b.up || 0) : p.bottom - q.top + 12) + 'px'; ask();
    }
    scene.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; mouse = [e.clientX, e.clientY]; const h = over(e); if ((h && h.b) !== (hot && !hot.leave && hot.b)) show(h); ask(); }); scene.addEventListener('pointerleave', () => { mouse = null; show(null); wake(); });
    scene.addEventListener('focusin', (e) => { if (e.target.matches('[data-b]')) { $$('[data-b][tabindex="0"]', scene).forEach((x) => (x.tabIndex = -1)); e.target.tabIndex = 0; tab = +e.target.dataset.b; if (e.target.matches(':focus-visible')) show(at(e.target)); } }); scene.addEventListener('focusout', () => show(null)); scene.addEventListener('click', (e) => { const h = over(e); if (h) { tip.hidden = true; pick(h.b.i); } });
    /* arrow keys walk along the shelf, up and down go to the next board */
    scene.addEventListener('keydown', (e) => {
      const n = flat.findIndex((b) => b.i === tab), k = e.key; if (n < 0 || !/^(Arrow|Home$|End$)/.test(k) || e.ctrlKey || e.metaKey || e.altKey) return; let to = k === 'ArrowRight' ? flat[n + 1] : k === 'ArrowLeft' ? flat[n - 1] : k === 'Home' ? flat[0] : k === 'End' ? flat[flat.length - 1] : null; e.preventDefault();
      if (k === 'ArrowDown' || k === 'ArrowUp') { const b = flat[n], r = rows.findIndex((x) => x.books.includes(b)), next = rows[r + (k === 'ArrowDown' ? 1 : -1)], mid = b.x + b.w / 2; if (next) to = next.books.reduce((a, x) => (Math.abs(x.x + x.w / 2 - mid) < Math.abs(a.x + a.w / 2 - mid) ? x : a)); } if (to) focus(to.i);
    });
    const focus = (i) => { const b = $(`[data-b="${i}"]`, scene); if (b) b.focus(); return !!b; };
    addEventListener('scroll', () => { if (near()) wake(); }, { passive: true }); addEventListener('resize', () => { if (near()) { build(); size(); wake(); } }); new ResizeObserver(() => { if (Math.round(host.clientWidth) !== W) requestAnimationFrame(() => build()); }).observe(host); document.addEventListener('visibilitychange', () => { if (near()) wake(); }); A.on('bookmark', (i) => { for (const r of rows) if (r.L && (i < 0 || r.books.some((b) => b.i === i))) { r.L.free(); r.L = null; } wake(); });
    return {
      set(list) { groups = list; build(true); }, wake() { build(); size(); wake(); }, focus, get order() { return flat.map((b) => b.i); }, get rows() { return rows.length; },
      /* the other binding: same places, new paint, new lamp. It is drawn at once, so the change of the look shows it finished */
      dress(now) { o = cfg(); if (S) { Object.assign(S.opt, o.light); S.light.z = o.light.z; } if (!W || host.offsetParent === null) { W = 0; return; } build(true); if (now) { cancelAnimationFrame(raf); raf = 0; frame(performance.now()); } }
    };
  }

  /* ============================================================ the takeaways come as their own file, the first time the Library opens */
  let coming = null; const takeaways = () => coming || (coming = new Promise((ok) => { if (window.TAKEAWAYS) return ok(window.TAKEAWAYS); const s = document.createElement('script'); s.src = 'takeaways.js?v=b43d72c9'; s.onload = () => ok(window.TAKEAWAYS || null); s.onerror = () => { coming = null; s.remove(); ok(null); }; document.head.append(s); }));

  /* ============================================================ the opened book */
  let dlg = null, now = -1, before = null, hooks = { order: () => [], word() {}, go() {}, leave() {} }; const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l11-6.8a.8.8 0 0 0 0-1.4l-11-6.8a.8.8 0 0 0-1.2.7z"/></svg>', out = 'target="_blank" rel="noopener"';
  const beside = (i, d) => { let l = hooks.order(); if (!l.includes(i)) l = sorted.map((b) => b.i); return l[(l.indexOf(i) + d + l.length) % l.length]; };
  function leftPage(b, t) { const said = window.LESSONS.quotes.find((x) => x[0] === b.i && x[3].length < 150), words = t ? t[4].filter((w) => window.Library.find(w).list.some((x) => x !== b.i)) : []; return `<p class="bk-course">${esc(course(b))}</p><h2 id="bkTitle">${esc(b.short)}</h2><a class="bk-video" href="${esc(video(b))}" ${out} aria-label="Watch the video on YouTube, ${long(b.min)}"><img src="https://i.ytimg.com/vi/${b.vid}/hqdefault.jpg" alt="" onerror="this.remove()" onload="Shelf.sharp(this)"><i>${PLAY}</i><span>${long(b.min)}</span></a><div class="bk-links"><a class="bk-go" href="${esc(video(b))}" ${out}>Watch on YouTube</a>${b.list ? `<a href="${esc(playlist(b))}" ${out}>Open the whole playlist</a>` : ''}</div>${t ? `<p class="bk-about">${esc(t[0])}</p>` : ''}${said ? `<blockquote class="bk-said">“${esc(said[3].charAt(0).toUpperCase() + said[3].slice(1))}”</blockquote>` : ''}${words.length ? `<p class="bk-words">More books about ${words.map((w, i) => `<span><button type="button" data-word="${esc(w)}">${esc(w)}</button>${i < words.length - 1 ? '<i>,</i>' : ''}</span>`).join(' ')}</p>` : ''}`; }
  /* the lessons speak in New York hours. The few that count in GMT say so themselves */
  const HOUR = /\b\d{1,2}:\d\d\b|\b\d{1,2} ?[ap]\.m\b/i, hours = (t) => { const s = t ? [t[0], ...t[1].map((x) => x[0]), t[2], t[3] || ''].join(' ') : ''; return HOUR.test(s) && !/GMT/.test(s); };
  const rightPage = (b, t) => `<div class="bk-top"><h3>Key takeaways</h3>${hours(t) ? '<span>Hours are New York time</span>' : ''}</div>${t ? `<ol class="bk-keys">${t[1].map(([k, at]) => `<li><span>${esc(k)}</span>${at != null ? `<a href="${esc(video(b, at))}" ${out} title="Watch this part" aria-label="Watch this part on YouTube">${PLAY}</a>` : ''}</li>`).join('')}</ol><dl><dt>On the chart</dt><dd>${esc(t[2])}</dd>${t[3] ? `<dt>Be careful</dt><dd>${esc(t[3])}</dd>` : ''}</dl>` : `<p class="bk-wait">The takeaways could not be loaded. ${location.protocol === 'file:' ? 'The file takeaways.js must lie in the folder of the website.' : 'Check your connection and open the book again.'} The video link on the left works without it.</p>`}`;
  const MARK = (has) => (has ? '<span class="w">Take the bookmark out</span><span class="n">Bookmarked</span>' : '<span class="w">Put a bookmark in</span><span class="n">Bookmark</span>');
  const tools = (b) => { const p = books[beside(b.i, -1)], n = books[beside(b.i, 1)], has = marks.has(b.i); return `<button type="button" class="bk-step" data-open="${p.i}" title="${esc(p.short)}" aria-label="Previous book: ${esc(p.short)}">${A.ico('chev')}<span>Previous book</span></button><button type="button" data-mark aria-pressed="${has}">${MARK(has)}</button><button type="button" data-shut><span class="w">Close the book</span><span class="n">Close</span></button><button type="button" class="bk-step next" data-open="${n.i}" title="${esc(n.short)}" aria-label="Next book: ${esc(n.short)}"><span>Next book</span>${A.ico('chev')}</button>`; };
  function make() {
    dlg = document.createElement('dialog'); dlg.className = 'bk'; dlg.setAttribute('aria-labelledby', 'bkTitle'); document.body.append(dlg);
    dlg.addEventListener('click', (e) => {
      const n = e.target.closest('[data-open]'), w = e.target.closest('[data-word]'), m = e.target.closest('[data-mark]'); if (n) return hooks.go(+n.dataset.open); if (w) { hooks.leave(true); return hooks.word(w.dataset.word); }
      if (m) { const has = mark(now); m.setAttribute('aria-pressed', has); m.innerHTML = MARK(has); const r = $('.bk-ribbon', dlg); r.hidden = !has; r.classList.add('new'); return; } if (e.target === dlg || e.target.closest('[data-shut]') || e.target.classList.contains('bk-room')) hooks.leave();
    });
    dlg.addEventListener('close', () => { document.documentElement.classList.remove('reading'); if (now >= 0 && !dlg.open) hooks.leave(true); }); /* the search or another window closed it from outside */
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); hooks.leave(); }); dlg.addEventListener('keydown', (e) => { if (e.altKey || e.ctrlKey || e.metaKey || !/^Arrow(Left|Right)$/.test(e.key)) return; e.preventDefault(); hooks.go(beside(now, e.key === 'ArrowRight' ? 1 : -1)); });
  }
  async function open(i) {
    const b = books[i]; if (!b) return; if (!dlg) make(); const was = dlg.open && !dlg.classList.contains('out'), quick = window.TAKEAWAYS; if (was && now === i) return; clearTimeout(before); dlg.classList.remove('out'); now = i; hear(was ? 'page' : 'book');
    const draw = (t) => { dlg.style.setProperty('--cover', colour(i)); dlg.innerHTML = `<div class="bk-room"><article class="bk-book${was ? ' stay' : ''}"><div class="bk-back"></div><div class="bk-edge l"></div><div class="bk-edge r"></div><section class="bk-page l">${leftPage(b, t)}</section><section class="bk-page r">${rightPage(b, t)}</section><div class="bk-ribbon"${marks.has(i) ? '' : ' hidden'}></div><div class="bk-front"><div class="bk-face"><span>${esc(course(b))}</span><b>${esc(b.short)}</b></div></div></article><div class="bk-tools">${tools(b)}</div></div>`; };
    const t = quick || (await takeaways()); if (now !== i) return; draw(t && t[i]); if (!dlg.open) { dlg.showModal(); document.documentElement.classList.add('reading'); } $('.bk-room', dlg).scrollTop = 0; const f = $('[data-shut]', dlg); if (f) f.focus({ preventScroll: true });
  }
  function shut() { if (!dlg || !dlg.open) { now = -1; return; } now = -1; const end = () => { dlg.classList.remove('out'); if (now >= 0) return; dlg.close(); dlg.innerHTML = ''; document.documentElement.classList.remove('reading'); }; hear('shut'); if (calm()) return end(); dlg.classList.add('out'); clearTimeout(before); before = setTimeout(end, 260); }
  /* a new look while a book is open: only its cover changes, the paper follows by itself */
  A.on('look', () => { if (dlg && dlg.open && now >= 0) dlg.style.setProperty('--cover', colour(now)); });

  /* the small picture of a video is there at once, the big one takes its place when it has arrived. Not every old video has a big one */
  const sharp = (img) => { if (!/hqdefault/.test(img.src)) return; const big = new Image(); big.onload = () => { if (big.naturalWidth > 480) img.src = big.src; }; big.src = img.src.replace('hqdefault', 'maxresdefault'); };

  return { books, sorted, ORDER, COURSES, COUNT, marks, mark, colour, chip, long, course, video, playlist, wall, takeaways, open, shut, sharp, use(h) { hooks = { ...hooks, ...h }; }, get at() { return now; } };
})();
