/**
 * Institutional Trading Terminal // A trade as a picture
 * One idea of the AI Pilot on a card of 1200 by 1500 points, in the colours of the theme: to save, to keep in a journal or to show to others.
 * It carries the logo, the numbers, the record of this kind of trade and the words "not advice".
 */
window.TradeCard = (function () {
  'use strict';
  const A = window.App, L = window.Pilot, G = window.Look, F = window.Feeds, P = window.Panels, W = 1200, H = 1500, PAD = 84;

  async function make(x) {
    const cv = document.createElement('canvas'), g = cv.getContext('2d'), light = G.light(), ink = G.css('--text'), soft = G.css('--muted'), line = G.css('--line'), sun = G.css('--sun'), fam = G.font, tall = light ? 500 : 400, firm = light ? 600 : 500; cv.width = W; cv.height = H;
    try { await Promise.all([400, 500, 600].map((w) => document.fonts.load(`${w} 60px ${fam}`))); } catch (_) { /* the next font in the row stands in */ }
    const m = F.market(x.id), z = window.PilotPage.mine(x), way = L.WAY[x.way], buy = x.q.side > 0, grade = L.grade(x.score), say = (s, px, py, size, col = ink, weight = 400, align = 'left', track = 0) => { g.font = `${weight} ${size}px ${fam}`; g.fillStyle = col; g.textAlign = align; g.letterSpacing = `${track}px`; g.fillText(s, px, py); }, wide = (s, size, weight = 400, track = 0) => { g.font = `${weight} ${size}px ${fam}`; g.letterSpacing = `${track}px`; return g.measureText(s).width; };
    /* the ground: slate with a soft light from the left, or white with coloured glass behind it */
    g.fillStyle = light ? '#fbfcfc' : '#17181c'; g.fillRect(0, 0, W, H); const spot = (px, py, r, a, b) => { const o = g.createRadialGradient(px, py, 0, px, py, r); o.addColorStop(0, a); o.addColorStop(1, b); g.fillStyle = o; g.fillRect(0, 0, W, H); }; if (light) { spot(1120, 60, 760, 'rgba(47,198,191,.30)', 'rgba(47,198,191,0)'); spot(120, 1420, 760, 'rgba(27,61,245,.13)', 'rgba(27,61,245,0)'); spot(1180, 1180, 640, 'rgba(238,85,149,.15)', 'rgba(238,85,149,0)'); } else { spot(220, -80, 1000, 'rgba(255,240,228,.12)', 'rgba(255,240,228,0)'); spot(1200, 1500, 800, 'rgba(127,161,255,.09)', 'rgba(127,161,255,0)'); }
    G.logo(g, PAD, 74, 48, ink); say('Institutional Trading Terminal', PAD + 66, 109, 30, ink, 500); say(window.PilotPage.dayText(L.S.day), W - PAD, 109, 30, soft, 400, 'right');
    /* what to do, as large as it fits, and its grade as a ring */
    const cx = W - PAD - 92, cy = 262, title = `${buy ? 'Buy' : 'Sell'} ${m.name}`, room = cx - 92 - 50 - PAD; let size = 122; while (size > 60 && wide(title, size, tall, -0.025 * size) > room) size -= 3; say(title, PAD - 5, 262 + size * 0.2, size, ink, tall, 'left', -0.025 * size); say(`${way[0]}. ${way[1]}`, PAD, 372, 0 || fitSize(`${way[0]}. ${way[1]}`, 33, room + 40), soft);
    const part = A.clamp(x.score / 0.25, 0.05, 1), arc = g.createConicGradient(-Math.PI / 2, cx, cy); for (const [p, c] of light ? [[0, '#00696b'], [0.5, '#12c3bd'], [1, '#5be3dc']] : [[0, '#f3c8b2'], [0.6, '#d1906f'], [1, '#c9805e']]) arc.addColorStop(p, c); g.lineWidth = 22; g.strokeStyle = light ? '#dfe7e8' : '#30333a'; g.beginPath(); g.arc(cx, cy, 81, 0, 7); g.stroke(); g.strokeStyle = arc; g.beginPath(); g.arc(cx, cy, 81, -Math.PI / 2, -Math.PI / 2 + part * Math.PI * 2); g.stroke(); say(grade, cx, cy + 23, 64, ink, tall, 'center', -2);
    function fitSize(s, max, r) { let k = max; while (k > 22 && wide(s, k) > r) k--; return k; }
    /* the chart, the same one as on the page */
    g.save(); g.translate(PAD, 424); g.letterSpacing = '0px'; window.PilotPage.chart(g, 2, W - PAD * 2, 600, x); g.restore(); g.textBaseline = 'alphabetic';
    const y = 1096, rule = (py) => { g.fillStyle = line; g.fillRect(PAD, py, W - PAD * 2, 2); }, en = z.en, stop = en ? en - z.side * z.risk : null, cell = (i, a, b) => { const px = PAD + (i * (W - PAD * 2)) / 3; say(a, px, y + 44, 27, soft); say(b, px, y + 102, 50, ink, tall, 'left', -1.4); }; rule(y - 16); cell(0, 'Entry', en ? A.price(en, m) : 'First price'); cell(1, 'Stop', stop ? A.price(stop, m) : '–'); cell(2, 'Won so far', `${Math.round(x.rec.won * 100)}%`); rule(y + 140);
    const text = `It goes out at ${way[2]}. ${Math.round(x.rec.n).toLocaleString('en-US')} trades of this kind made ${A.rText(x.rec.m)} each on average, after costs. 1R is the money between entry and stop.`; let row = '', py = y + 196; for (const w of text.split(' ')) { if (wide(`${row} ${w}`, 29) > W - PAD * 2) { say(row, PAD, py, 29, ink); py += 42; row = w; } else row = row ? `${row} ${w}` : w; } say(row, PAD, py, 29, ink);
    say('A practice idea of the AI Pilot from a study and demo tool. Not advice.', PAD, H - 62, 25, soft); void firm; void sun; return cv;
  }
  /* a phone opens its own share menu, a computer saves the file */
  async function save(x, from) {
    if (from) from.disabled = true; try {
      const cv = await make(x), blob = await new Promise((ok) => cv.toBlob(ok, 'image/png')), name = `${x.q.side > 0 ? 'buy' : 'sell'}-${L.nameOf(x.id)}-${new Date(L.S.day).toISOString().slice(0, 10)}.png`.toLowerCase().replace(/[^a-z0-9.]+/g, '-'), file = new File([blob], name, { type: 'image/png' });
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }).catch(() => { /* closed again */ }); return; } P.download(name, blob, 'image/png'); P.toast('The picture is in your downloads.');
    } catch (e) { console.warn('[card]', e.message); P.toast('The picture could not be made.', 'down'); } finally { if (from) from.disabled = false; }
  }
  return { make, save };
})();
