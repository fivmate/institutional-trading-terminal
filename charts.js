/**
 * Institutional Trading Terminal // Report charts (SVG)
 * line() and bars() draw the charts on the Playbook, Track Record and Ledger pages.
 * Every chart has one scale, a pointer tooltip with all values, arrow-key reading and a table view.
 */
window.Charts = (function () {
  'use strict';
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const kept = new WeakMap();

  /* Straight edges belong on whole screen pixels, or they get a soft shadow. px: the edge of an area. mid: the middle of a thin line. hair: the thinnest sharp line of this screen, also as --hair for the styles */
  const dots = () => window.devicePixelRatio || 1, F3 = (v) => +v.toFixed(3), hair = () => Math.max(1, Math.floor(dots() + 0.01)) / dots(), px = (v) => F3(Math.round(v * dots()) / dots()), mid = (v) => F3(px(v - hair() / 2) + hair() / 2);
  (function fine() { document.documentElement.style.setProperty('--hair', `${F3(hair())}px`); matchMedia(`(resolution: ${dots()}dppx)`).addEventListener('change', () => { fine(); document.querySelectorAll('.chart').forEach((el) => kept.get(el) && el.clientWidth && kept.get(el)()); }, { once: true }); })();

  /* one shared tooltip */
  let tip = null;
  function showTip(html, x, y) {
    if (!tip) { tip = document.createElement('div'); tip.className = 'tip'; tip.setAttribute('role', 'status'); if (tip.showPopover) tip.popover = 'manual'; document.body.append(tip); }
    tip.innerHTML = html; tip.hidden = false;
    /* an open window covers the whole page, so the tip is laid above the newest one */
    if (tip.showPopover) { const over = document.querySelectorAll('dialog[open]').length + (document.fullscreenElement ? 100 : 0), up = tip.matches(':popover-open'); if (up && over !== tip.over) tip.hidePopover(); if (!up || over !== tip.over) tip.showPopover(); tip.over = over; }
    const r = tip.getBoundingClientRect(), W = innerWidth, H = innerHeight;
    tip.style.left = `${Math.max(8, Math.min(W - r.width - 8, x + 16 + r.width > W - 8 ? x - r.width - 16 : x + 16))}px`;
    tip.style.top = `${Math.max(8, Math.min(H - r.height - 8, y - r.height / 2))}px`;
  }
  const hideTip = () => { if (!tip || tip.hidden) return; tip.hidden = true; if (tip.showPopover && tip.matches(':popover-open')) tip.hidePopover(); };
  addEventListener('scroll', hideTip, { passive: true, capture: true });

  function niceTicks(lo, hi, n = 4) {
    const span = hi - lo || 1, raw = span / n, p = 10 ** Math.floor(Math.log10(raw)), f = raw / p;
    const step = (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p, out = [];
    for (let v = Math.ceil(lo / step - 1e-9) * step, i = 0; v <= hi + step * 1e-6 && i < 200; i++, v += step) out.push(Math.abs(v) < step * 1e-6 ? 0 : v);
    return out;
  }
  function logTicks(lo, hi, room) {
    const all = []; for (let e = Math.floor(Math.log10(lo)); e <= Math.ceil(Math.log10(hi)); e++) for (const k of [1, 2, 5]) { const v = k * 10 ** e; if (v >= lo * 0.999 && v <= hi * 1.001) all.push(v); }
    if (all.length < 2) return niceTicks(lo, hi, 3);
    while (all.length > room) for (let i = all.length - 2; i > 0; i -= 2) all.splice(i, 1);
    return all;
  }
  function timeTicks(t0, t1, w, clock) {
    const out = [], days = (t1 - t0) / 864e5, max = Math.max(2, Math.floor(w / 84));
    if (clock && days < 1.5) { const step = 6e4 * ([1, 2, 5, 10, 15, 30, 60, 120, 180, 360].find((s) => (days * 1440) / s <= max) || 720); for (let t = Math.ceil(t0 / step) * step; t <= t1; t += step) out.push([t, clock(t)]); return out; }
    const a = new Date(t0), mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    if (days > 900) {
      const years = days / 365, step = [1, 2, 3, 5, 10].find((s) => years / s <= max) || 10;
      for (let y = Math.ceil((a.getUTCFullYear() + 0.01) / step) * step; Date.UTC(y, 0) <= t1; y += step) if (Date.UTC(y, 0) >= t0) out.push([Date.UTC(y, 0), String(y)]);
    } else if (days > 45) {
      const step = [1, 2, 3, 6].find((s) => days / 30 / s <= (w < 420 ? w / 50 : max)) || 6; /* a phone has room for a short name every 50 points */
      for (let m = a.getUTCMonth() + 1, y = a.getUTCFullYear(); Date.UTC(y, m) <= t1; m++) { const d = new Date(Date.UTC(y, m)); if (d.getUTCMonth() % step === 0) out.push([+d, d.getUTCMonth() ? mon[d.getUTCMonth()] : String(d.getUTCFullYear())]); }
    } else {
      const step = Math.max(1, Math.ceil(days / max));
      for (let t = Math.ceil(t0 / 864e5) * 864e5; t <= t1; t += step * 864e5) { const d = new Date(t); out.push([t, `${d.getUTCDate()} ${mon[d.getUTCMonth()]}`]); }
    }
    return out;
  }
  /* long lines: keep the high and low of every pixel so no drop is hidden */
  function thin(xs, ys, w) {
    const n = xs.length; if (n < w * 2.5) return xs.map((x, i) => [x, ys[i]]).filter((p) => Number.isFinite(p[1]));
    const out = []; let i = 0;
    while (i < n) {
      const px = Math.floor(xs[i]); let lo = i, hi = i, j = i;
      while (j < n && Math.floor(xs[j]) === px) { if (ys[j] < ys[lo]) lo = j; if (ys[j] > ys[hi]) hi = j; j++; }
      if (Number.isFinite(ys[lo])) { out.push([xs[Math.min(lo, hi)], ys[Math.min(lo, hi)]]); if (lo !== hi) out.push([xs[Math.max(lo, hi)], ys[Math.max(lo, hi)]]); }
      i = j;
    }
    return out;
  }
  const path = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('');

  /**
   * o: { times, series:[{name, values, cls, dash, area, glow: light under this line}], under: paints a picture behind the lines, height, log, y:format, x:format, clock: the time of day for charts of a few hours, zero, glow: light under every line, bands:[[from,to]], bandName, refs:[{v,name}], range:{lo:[], hi:[], name}: the area between two lines, label, pad }
   */
  function line(el, o) {
    kept.set(el, () => line(el, o)); watch(el);
    const W = Math.max(260, el.clientWidth), H = o.height || 260, ends = W > 620 && o.ends !== false;
    const far = o.scale === 'right', mL = o.left ?? (far ? 0 : 54), mR = ends ? o.right ?? 104 : far ? o.slim ?? 56 : 10, mT = 12, mB = 26, w = W - mL - mR, h = H - mT - mB;
    const n = o.times.length; if (n < 2) { el.innerHTML = '<p class="empty">Not enough data yet.</p>'; return; }
    const t0 = o.times[0], t1 = o.times[n - 1];
    let lo = Infinity, hi = -Infinity;
    for (const s of o.series) for (const v of s.values) if (Number.isFinite(v)) { if (v < lo) lo = v; if (v > hi) hi = v; }
    for (const r of o.refs || []) { lo = Math.min(lo, r.v); hi = Math.max(hi, r.v); }
    if (o.range) { for (const v of o.range.lo) lo = Math.min(lo, v); for (const v of o.range.hi) hi = Math.max(hi, v); }
    if (o.zero) { lo = Math.min(0, lo); hi = Math.max(0, hi); }
    if (hi === lo) { hi += Math.abs(hi) * 0.01 || 1; lo -= Math.abs(lo) * 0.01 || 1; }
    const f = o.log ? Math.log : (v) => v, pad = (f(hi) - f(lo)) * 0.05;
    const a = f(lo) - (o.zero && lo === 0 ? 0 : pad), b = f(hi) + (o.zero && hi === 0 ? 0 : pad);
    const X = (t) => mL + (w * (t - t0)) / (t1 - t0 || 1), Y = (v) => mT + h * (1 - (f(v) - a) / (b - a));
    const fy = o.y || ((v) => String(Math.round(v))), ticks = o.log ? logTicks(lo, hi, Math.max(3, Math.floor(h / 44))) : niceTicks(lo, hi, Math.max(2, Math.floor(h / 48)));
    const xs = o.times.map(X);
    let g = '';
    for (const q of o.bands || []) { const x0 = Math.max(mL, X(q[0])), x1 = Math.min(mL + w, X(q[1])); if (x1 > x0) g += `<rect class="band${q[2] ? ' ' + q[2] : ''}" x="${px(x0)}" y="${mT}" width="${F3(Math.max(hair(), px(x1) - px(x0)))}" height="${h}"/>`; }
    if (o.range) g += `<path class="range" d="${path(thin(xs, o.range.hi.map(Y), w))}${path(thin(xs, o.range.lo.map(Y), w).reverse()).replace('M', 'L')}Z"/>`;
    for (const v of ticks) g += `<line class="grid" x1="${mL}" x2="${mL + w}" y1="${mid(Y(v))}" y2="${mid(Y(v))}"/>${far ? '' : `<text class="tick" x="${mL - 8}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end">${esc(fy(v))}</text>`}`;
    for (const [t, name] of timeTicks(t0, t1, w, o.clock)) if (!far || X(t) > 24) g += `<text class="tick" x="${X(t).toFixed(1)}" y="${H - 7}" text-anchor="middle">${name}</text>`;
    /* the name of a line stands where no curve runs through it: left or right, above or below */
    const runs = (x0, y0, x1, y1) => o.series.some((s) => { for (let i = 1; i < n; i++) { if (xs[i] < x0 || xs[i - 1] > x1) continue; const p = Y(s.values[i - 1]), q = Y(s.values[i]); if (Math.min(p, q) < y1 && Math.max(p, q) > y0) return true; } return false; });
    for (const r of o.refs || []) {
      const y = Y(r.v), wide = String(r.name).length * 7.4 + 8, spots = [[mL + 6, y - 6, 0], [mL + 6, y + 17, 0], [mL + w - 6, y - 6, 1], [mL + w - 6, y + 17, 1]], [x, v, end] = spots.find(([p, u, e]) => u > mT + 11 && u < mT + h - 3 && !runs(e ? p - wide : p - 4, u - 14, e ? p + 4 : p + wide, u + 4)) || spots[0];
      g += `<line class="ref" x1="${mL}" x2="${mL + w}" y1="${mid(y)}" y2="${mid(y)}"/><text class="tick" x="${x}" y="${v.toFixed(1)}"${end ? ' text-anchor="end"' : ''}>${esc(r.name)}</text>`;
    }
    const tags = [];
    for (const s of o.series.slice().reverse()) {
      const pts = thin(xs, s.values.map((v) => (Number.isFinite(v) ? Y(v) : NaN)), w);
      if (!pts.length) continue;
      if (s.area || o.glow || s.glow) { const base = (s.area ? Math.min(mT + h, Math.max(mT, Y(s.from ?? 0))) : mT + h).toFixed(1); g += `<path class="fill ${s.cls}${s.area ? '' : ' glow'}" d="${path(pts)}L${pts[pts.length - 1][0].toFixed(1)} ${base}L${pts[0][0].toFixed(1)} ${base}Z"/>`; }
      g += `<path class="ln ${s.cls}${s.dash ? ' dash' : ''}" d="${path(pts)}"/>`;
      const last = pts[pts.length - 1]; g += `<circle class="dot ${s.cls}" cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="4"/>`;
      let z = n - 1; while (z > 0 && !Number.isFinite(s.values[z])) z--; if (z > n - 1 - n * 0.06) tags.push({ y: last[1], name: s.short || s.name, v: s.values[z] }); /* a line that ends early has no name at the right edge */
    }
    if (ends) { tags.sort((p, q) => p.y - q.y); for (let i = 1; i < tags.length; i++) if (tags[i].y - tags[i - 1].y < 42) tags[i].y = tags[i - 1].y + 42; const over = tags.length ? Math.max(0, tags[tags.length - 1].y - (mT + h)) : 0; for (const q of tags) g += `<text class="end" x="${mL + w + 12}" y="${(q.y - over).toFixed(1)}">${esc(q.name)}<tspan class="endv" x="${mL + w + 12}" dy="18">${esc(fy(q.v))}</tspan></text>`; }
    if (far) { const sink = ends && tags.length ? Math.max(0, tags[tags.length - 1].y - (mT + h)) : 0; for (const v of ticks) { const y = Y(v) + 4; if (!ends || !tags.some((q) => y > q.y - sink - 17 && y < q.y - sink + 34)) g += `<text class="tick" x="${mL + w + 12}" y="${y.toFixed(1)}">${esc(fy(v))}</text>`; } }
    const legend = o.series.length > 1 || o.range || (o.bands && o.bandName) ? `<div class="legend">${o.series.map((s) => `<span><i class="key ${s.cls}${s.dash ? ' dash' : ''}"></i>${esc(s.name)}</span>`).join('')}${o.range ? `<span><i class="key range"></i>${esc(o.range.name)}</span>` : ''}${o.bandName ? `<span><i class="key band"></i>${esc(o.bandName)}</span>` : ''}</div>` : '';
    el.innerHTML = `${legend}<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" tabindex="0" aria-label="${esc(o.label || 'Chart')}">${g}<g class="cross" hidden><line y1="${mT}" y2="${mT + h}"/>${o.series.map((s) => `<circle r="4.5" class="dot ${s.cls}"/>`).join('')}</g></svg>`;
    const svg = el.querySelector('svg'), cross = svg.querySelector('.cross'), vl = cross.querySelector('line'), dots = [...cross.querySelectorAll('circle')];
    if (o.under) o.under(el, svg, { xs, Y, W, H, w, h, mL, mT });
    let at = n - 1;
    const show = (i, cx, cy) => {
      at = Math.max(0, Math.min(n - 1, i)); cross.removeAttribute('hidden'); cross.setAttribute('visibility', 'visible');
      vl.setAttribute('x1', mid(xs[at])); vl.setAttribute('x2', mid(xs[at]));
      o.series.forEach((s, k) => { const v = s.values[at]; dots[k].setAttribute('visibility', Number.isFinite(v) ? 'visible' : 'hidden'); if (Number.isFinite(v)) { dots[k].setAttribute('cx', xs[at]); dots[k].setAttribute('cy', Y(v)); } });
      const r = svg.getBoundingClientRect(), k = r.width / W;
      showTip(`<b>${esc((o.x || dateText)(o.times[at]))}</b>${o.series.map((s) => (Number.isFinite(s.values[at]) ? `<div><i class="key ${s.cls}"></i><span>${esc(s.name)}</span><strong>${esc((o.tipY || fy)(s.values[at]))}</strong></div>` : '')).join('')}${o.range ? `<div><i class="key range"></i><span>${esc(o.range.name)}</span><strong>${esc(fy(o.range.lo[at]))} to ${esc(fy(o.range.hi[at]))}</strong></div>` : ''}${o.more ? o.more(at) : ''}`, r.left + xs[at] * k, cy ?? r.top + r.height * 0.4);
    };
    const off = () => { cross.setAttribute('visibility', 'hidden'); hideTip(); };
    const move = (e) => { const r = svg.getBoundingClientRect(), x = ((e.clientX - r.left) * W) / r.width; if (x < mL - 12 || x > mL + w + 12) return off(); let p = 0, q = n - 1; while (p < q) { const m = (p + q) >> 1; if (xs[m] < x) p = m + 1; else q = m; } if (p && x - xs[p - 1] < xs[p] - x) p--; show(p, e.clientX, e.clientY); };
    svg.addEventListener('pointermove', move); svg.addEventListener('pointerdown', move); svg.addEventListener('pointerleave', off); svg.addEventListener('blur', off);
    svg.addEventListener('keydown', (e) => { const s = e.shiftKey ? Math.ceil(n / 20) : 1; if (e.key === 'ArrowLeft') show(at - s); else if (e.key === 'ArrowRight') show(at + s); else if (e.key === 'Escape') return off(); else return; e.preventDefault(); });
  }

  /**
   * The last hours and where price should stay.
   * o: { past:[{t,v}], pts:[{t,lo50,hi50,lo,hi,lo95,hi95}], height, y:format, x:time in the tooltip, tick:time on the axis, label }. Closed hours take no room.
   */
  function fan(el, o) {
    kept.set(el, () => fan(el, o)); watch(el);
    const a = o.past, b = o.pts, n = a.length + b.length, W = Math.max(260, el.clientWidth), H = o.height || 380, wide = W > 620; if (a.length < 2 || !b.length) { el.innerHTML = '<p class="empty">Not enough candles yet.</p>'; return; }
    const fy = o.y || String, mL = wide ? 78 : 64, mR = wide ? 118 : 12, mT = 14, mB = 26, w = W - mL - mR, h = H - mT - mB, p0 = a[a.length - 1].v; let lo = Infinity, hi = -Infinity; for (const p of a) { lo = Math.min(lo, p.v); hi = Math.max(hi, p.v); } for (const p of b) { lo = Math.min(lo, p.lo95); hi = Math.max(hi, p.hi95); }
    const pad = (hi - lo) * 0.04, X = (i) => mL + (w * i) / (n - 1), Y = (v) => mT + (h * (hi + pad - v)) / (hi - lo + 2 * pad), x0 = X(a.length - 1), at = (i) => (i < a.length ? a[i].t : b[i - a.length].t), F = (v) => v.toFixed(1);
    let g = `<rect class="soon" x="${px(x0)}" y="${mT}" width="${F3(mL + w - px(x0))}" height="${h}"/>`; for (const v of niceTicks(lo, hi, Math.max(3, Math.floor(h / 62)))) g += `<line class="grid" x1="${mL}" x2="${mL + w}" y1="${mid(Y(v))}" y2="${mid(Y(v))}"/><text class="tick" x="${mL - 8}" y="${F(Y(v) + 4)}" text-anchor="end">${esc(fy(v))}</text>`;
    let lastX = -99; const step = [36e5, 72e5, 108e5, 144e5, 216e5].find((s) => (w * (s / 9e5)) / n >= 62) || 288e5; for (let i = 0; i < n; i++) if (at(i) % step === 0 && X(i) - lastX > 56 && X(i) < mL + w - 14) { lastX = X(i); g += `<text class="tick" x="${F(lastX)}" y="${H - 7}" text-anchor="middle">${esc(o.tick(at(i)))}</text>`; }
    const area = (u, d, cls) => { g += `<path class="${cls}" d="M${F(x0)} ${F(Y(p0))}${b.map((p, i) => `L${F(X(a.length + i))} ${F(Y(p[u]))}`).join('')}${b.slice().reverse().map((p, i) => `L${F(X(n - 1 - i))} ${F(Y(p[d]))}`).join('')}Z"/>`; }; area('hi95', 'lo95', 'fan'); area('hi', 'lo', 'fan'); area('hi50', 'lo50', 'fan in');
    for (const k of ['hi', 'lo']) g += `<path class="ln s2 edge" d="M${F(x0)} ${F(Y(p0))}${b.map((p, i) => `L${F(X(a.length + i))} ${F(Y(p[k]))}`).join('')}"/>`;
    g += `<path class="ln s0" d="${path(a.map((p, i) => [X(i), Y(p.v)]))}"/><circle class="dot s0" cx="${F(x0)}" cy="${F(Y(p0))}" r="4.5"/>`; const e = b[b.length - 1];
    if (wide) { const tags = [[e.hi95, '95%'], [e.hi, '80%', 1], [e.hi50, '50%'], [e.lo50, '50%'], [e.lo, '80%', 1], [e.lo95, '95%']].map(([v, t, s]) => ({ v, t, s, y: Y(v) })); for (let i = 1; i < 6; i++) if (tags[i].y - tags[i - 1].y < 16) tags[i].y = tags[i - 1].y + 16; for (const q of tags) g += `<text class="${q.s ? 'end' : 'tick'}" x="${mL + w + 10}" y="${F(q.y + 4)}">${q.t} ${esc(fy(q.v))}</text>`; }
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" tabindex="0" aria-label="${esc(o.label || 'Expected move')}">${g}<g class="cross" visibility="hidden"><line y1="${mT}" y2="${mT + h}"/></g></svg>`;
    const svg = el.querySelector('svg'), cr = svg.querySelector('.cross'), vl = cr.querySelector('line'); let cur = a.length + 3;
    const show = (i, cx, cy) => {
      cur = Math.max(0, Math.min(n - 1, i)); cr.setAttribute('visibility', 'visible'); vl.setAttribute('x1', mid(X(cur))); vl.setAttribute('x2', mid(X(cur))); const r = svg.getBoundingClientRect(), z = r.width / W, p = cur < a.length ? null : b[cur - a.length], line2 = (t, u, d) => `<div><span>${t}</span><strong>${esc(fy(d))} to ${esc(fy(u))}</strong></div>`;
      showTip(`<b>${esc(o.x(at(cur)))}</b>${p ? line2('5 in 10', p.hi50, p.lo50) + line2('8 in 10', p.hi, p.lo) + line2('19 in 20', p.hi95, p.lo95) : `<div><span>Price</span><strong>${esc(fy(a[cur].v))}</strong></div>`}`, cx ?? r.left + X(cur) * z, cy ?? r.top + r.height * 0.4);
    };
    const off = () => { cr.setAttribute('visibility', 'hidden'); hideTip(); }, move = (ev) => { const r = svg.getBoundingClientRect(), x = ((ev.clientX - r.left) * W) / r.width; if (x < mL - 10 || x > mL + w + 10) return off(); show(Math.round(((x - mL) / w) * (n - 1)), ev.clientX, ev.clientY); };
    svg.addEventListener('pointermove', move); svg.addEventListener('pointerdown', move); svg.addEventListener('pointerleave', off); svg.addEventListener('blur', off);
    svg.addEventListener('keydown', (ev) => { if (ev.key === 'ArrowLeft') show(cur - 1); else if (ev.key === 'ArrowRight') show(cur + 1); else if (ev.key === 'Escape') return off(); else return; ev.preventDefault(); });
  }

  /** o: { cats, series:[{name, values, cls}], height, y, label, every (label step), tones: value => class } */
  function bars(el, o) {
    kept.set(el, () => bars(el, o)); watch(el);
    const W = Math.max(260, el.clientWidth), H = o.height || 220, mL = o.left ?? 46, mR = 6, mT = 12, mB = 26, w = W - mL - mR, h = H - mT - mB, n = o.cats.length;
    if (!n) { el.innerHTML = '<p class="empty">Nothing to show yet.</p>'; return; }
    let lo = 0, hi = 0; for (const s of o.series) for (const v of s.values) if (Number.isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    if (hi === lo) hi = 1; const pad = (hi - lo) * 0.06; if (hi > 0) hi += pad; if (lo < 0) lo -= pad;
    const Y = (v) => mT + (h * (hi - v)) / (hi - lo), slot = w / n, k = o.series.length, bw = Math.max(hair() * 2, px(Math.max(2, Math.min(24, (slot * 0.78 - 2 * (k - 1)) / k)))), fy = o.y || String;
    let g = ''; for (const v of niceTicks(lo, hi, Math.min(7, Math.max(2, Math.floor(h / 46))))) g += `<line class="${v === 0 ? 'base' : 'grid'}" x1="${mL}" x2="${mL + w}" y1="${mid(Y(v))}" y2="${mid(Y(v))}"/><text class="tick" x="${mL - 8}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end">${esc(fy(v))}</text>`;
    const every = o.every || Math.max(1, Math.ceil((o.catWidth || 44) / slot));
    o.cats.forEach((c, i) => {
      const x0 = mL + i * slot + (slot - (bw * k + 2 * (k - 1))) / 2;
      o.series.forEach((s, j) => {
        const v = s.values[i]; if (!Number.isFinite(v) || v === 0) return;
        const x = px(x0 + j * (bw + 2)), y0 = px(Y(0)), ht = Math.max(hair(), F3(Math.abs(px(Y(v)) - y0))), y = v > 0 ? F3(y0 - ht) : y0, r = Math.min(4, bw / 2, ht);
        g += `<path class="bar ${o.tones ? o.tones(v, i) : s.cls}" d="${v > 0 ? `M${x} ${y + ht}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + bw - r}Q${x + bw} ${y} ${x + bw} ${y + r}V${y + ht}Z` : `M${x} ${y}V${y + ht - r}Q${x} ${y + ht} ${x + r} ${y + ht}H${x + bw - r}Q${x + bw} ${y + ht} ${x + bw} ${y + ht - r}V${y}Z`}"/>`;
      });
      if (i % every === 0) g += `<text class="tick" x="${(mL + (i + 0.5) * slot).toFixed(1)}" y="${H - 7}" text-anchor="middle">${esc(c)}</text>`;
      g += `<rect class="hit" data-i="${i}" x="${(mL + i * slot).toFixed(1)}" y="${mT}" width="${slot.toFixed(1)}" height="${h}"/>`;
    });
    const legend = k > 1 ? `<div class="legend">${o.series.map((s) => `<span><i class="key box ${s.cls}"></i>${esc(s.name)}</span>`).join('')}</div>` : '';
    el.innerHTML = `${legend}<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" tabindex="0" aria-label="${esc(o.label || 'Chart')}">${g}</svg>`;
    const svg = el.querySelector('svg'); let at = 0;
    const show = (i, cx, cy) => {
      at = Math.max(0, Math.min(n - 1, i)); svg.querySelectorAll('.hit.on').forEach((x) => x.classList.remove('on')); svg.querySelector(`.hit[data-i="${at}"]`).classList.add('on');
      const r = svg.getBoundingClientRect(), z = r.width / W;
      showTip(`<b>${esc(o.catName ? o.catName(at) : o.cats[at])}</b>${o.series.map((s) => `<div><i class="key box ${o.tones ? o.tones(s.values[at], at) : s.cls}"></i><span>${esc(o.nameOf ? o.nameOf(s.values[at]) : s.name)}</span><strong>${Number.isFinite(s.values[at]) ? esc((o.tipY || fy)(s.values[at])) : '–'}</strong></div>`).join('')}${o.more ? o.more(at) : ''}`, cx ?? r.left + (mL + (at + 0.5) * slot) * z, cy ?? r.top + r.height * 0.4);
    };
    const off = () => { svg.querySelectorAll('.hit.on').forEach((x) => x.classList.remove('on')); hideTip(); };
    svg.addEventListener('pointermove', (e) => { const t = e.target.closest('.hit'); if (t) show(+t.dataset.i, e.clientX, e.clientY); });
    svg.addEventListener('pointerdown', (e) => { const t = e.target.closest('.hit'); if (t) show(+t.dataset.i, e.clientX, e.clientY); });
    svg.addEventListener('pointerleave', off); svg.addEventListener('blur', off);
    svg.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') show(at - 1); else if (e.key === 'ArrowRight') show(at + 1); else if (e.key === 'Escape') return off(); else return; e.preventDefault(); });
  }

  /* redraw when the space changes */
  const seen = new WeakMap();
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver((list) => { for (const e of list) { const w = Math.round(e.contentRect.width); if (w && Math.abs(w - (seen.get(e.target) || 0)) > 1) { const first = !seen.has(e.target); seen.set(e.target, w); if (!first) requestAnimationFrame(() => kept.get(e.target) && kept.get(e.target)()); } } }) : null;
  const watch = (el) => { if (ro && !seen.has(el)) { seen.set(el, Math.round(el.clientWidth)); ro.observe(el); } };
  const dateText = (t) => new Date(t).toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });

  function table(head, rows, cls = '') { return `<div class="scroll"><table class="data ${cls}"><thead><tr>${head.map((x) => `<th scope="col">${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((x, i) => (i ? `<td data-h="${esc(head[i])}">${x}</td>` : `<th scope="row">${x}</th>`)).join('')}</tr>`).join('')}</tbody></table></div>`; }

  /* a chart that has gone is not drawn again when its place changes */
  const drop = (el) => kept.delete(el);
  return { line, bars, fan, drop, table, esc, showTip, hideTip, dateText, niceTicks, px, mid, hair };
})();
