/**
 * Institutional Trading Terminal // Execution Desk chart
 *
 * Pan, zoom, pinch, drag the price or time scale, crosshair, drawing tools, order lines and every ICT layer.
 * Drawings are pinned to TIME and PRICE, so they stay on their candle when new candles arrive or the timeframe changes.
 */
(function () {
  'use strict';
  const E = window.ICTEngine, F = window.Feeds, MIN = 6e4, HOUR = 36e5, DAY = 864e5;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (_) { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* storage full or blocked */ } };

  /* ============================================================ the clock the user reads
     The rules always run on New York time. This only changes how times are written on the screen. */
  const MON = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '), LONG = 'January February March April May June July August September October November December'.split(' '), WD = 'Sun Mon Tue Wed Thu Fri Sat'.split(' ');
  const TAGS = { 'America/New_York': 'NY', 'Asia/Dhaka': 'BDT', 'Europe/London': 'LDN', UTC: 'UTC', 'America/Chicago': 'CHI', 'Asia/Dubai': 'DXB', 'Asia/Tokyo': 'TYO', local: 'LOC' };
  const shifts = new Map(), makers = new Map(), two = (n) => (n < 10 ? '0' : '') + n;
  function offset(t, tz) {
    if (!tz || tz === 'America/New_York') return E.nyOffset(t);
    if (tz === 'UTC') return 0;
    if (tz === 'local') return -new Date(t).getTimezoneOffset() * MIN;
    const k = tz + Math.floor(t / HOUR); let v = shifts.get(k);
    if (v == null) {
      let f = makers.get(tz);
      if (!f) makers.set(tz, (f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })));
      const p = {}; for (const x of f.formatToParts(t)) p[x.type] = +x.value;
      v = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(t / 1000) * 1000; shifts.set(k, v);
    }
    return v;
  }
  const Clock = {
    TAGS, offset,
    parts(t, o) { const l = t + offset(t, o.timezone), d = new Date(l); return { day: Math.floor(l / DAY), mo: d.getUTCMonth(), d: d.getUTCDate(), wd: d.getUTCDay(), h: d.getUTCHours(), m: d.getUTCMinutes(), s: d.getUTCSeconds(), mins: d.getUTCHours() * 60 + d.getUTCMinutes() }; },
    time(t, o, sec) { const p = Clock.parts(t, o), x = sec ? `:${two(p.s)}` : ''; return o.timeFormat === '12h' ? `${p.h % 12 || 12}:${two(p.m)}${x} ${p.h < 12 ? 'AM' : 'PM'}` : `${two(p.h)}:${two(p.m)}${x}`; },
    date(t, o) { const p = Clock.parts(t, o); return o.dateFormat === 'DD/MM' ? `${two(p.d)}/${two(p.mo + 1)}` : o.dateFormat === 'MM/DD' ? `${two(p.mo + 1)}/${two(p.d)}` : `${MON[p.mo]} ${p.d}`; },
    full(t, o) { return `${WD[Clock.parts(t, o).wd]} ${Clock.date(t, o)}, ${Clock.time(t, o)}`; },
    /* the name of one candle. Days, weeks and months are dates and have no time of day; an old candle says its year */
    stamp(t, o, ms) {
      if (ms < DAY) { const y = new Date(t).getUTCFullYear(), c = Clock.full(t, o); return Date.now() - t > 300 * DAY ? c.replace(', ', ` ${y}, `) : c; }
      const d = new Date(t), day = `${Clock.date(t, { ...o, timezone: 'UTC' })}, ${d.getUTCFullYear()}`; return ms > 27 * DAY ? `${LONG[d.getUTCMonth()]} ${d.getUTCFullYear()}` : ms > DAY ? `Week of ${day}` : `${WD[d.getUTCDay()]} ${day}`;
    },
    tag: (o) => TAGS[o.timezone] || 'NY'
  };
  window.Clock = Clock;

  /* ============================================================ words for everything drawn on the chart */
  const ZONE = {
    FVG: ['FVG', 'Fair value gap', 'Price moved too fast here and often comes back to fill it.'],
    IFVG: ['Inversion', 'Inversion gap', 'This gap failed. Price closed through it, so it can hold from the other side.'],
    BPR: ['BPR', 'Balanced price range', 'Two opposite gaps cover the same prices.'],
    VI: ['VI', 'Volume imbalance', 'The candle bodies do not touch, only the wicks do.'],
    UNI: ['Unicorn', 'Unicorn', 'A breaker and a gap at the same price.'],
    OB: ['OB', 'Order block', 'The last opposite candles before a strong move. It holds until a candle closes beyond its middle.'],
    BRK: ['Breaker', 'Breaker block', 'Liquidity was taken, then price closed back through this candle.'],
    PROP: ['Propulsion', 'Propulsion block', 'A candle that used an order block and pushed away again.'],
    REJ: ['Rejection', 'Rejection block', 'A long wick at an old high or low. The line stands where the candle bodies ended.'],
    SUSP: ['Suspension', 'Suspension block', 'One candle with a body gap on both sides.']
  };
  const GAPS = new Set(['FVG', 'IFVG', 'BPR', 'VI', 'UNI']);
  const KEEP = { FVG: 3, IFVG: 1, BPR: 1, VI: 1, UNI: 1, OB: 2, BRK: 1, PROP: 1, REJ: 1, SUSP: 1 };
  const LAYERS = { range: true, way: false, fvg: true, ob: true, liq: true, mss: true, po3: true, levels: true, ipda: false, figures: false, ranges: false, gaps: false, ote: false, sd: false, first: true, signals: true, blueprint: true, news: true, sessions: true };
  const FIB = [[0, '0'], [0.5, '0.5'], [0.62, '0.62'], [0.705, '0.705'], [0.79, '0.79'], [1, '1']];
  let face = '"Segoe UI",system-ui,sans-serif'; const FONT = (w, z) => `${w} ${z}px ${face}`;
  /* The two looks bring their own inks (look.js). These two sets are for a chart without a look, on a dark or a bright ground.
     buy, sell: zones and sweeps. win, loss: targets and stops. day: highs and lows of days, weeks, months. open: opening prices and kill zones.
     mid: session ranges, gaps, OTE. cone: the expected move. own, pick: your drawings, and the one you chose. tag: the live price. hold: the crosshair. */
  const INK = {
    dark: { ink: '244,246,250', soft: '#a4abb8', halo: 'rgba(8,10,16,.8)', chip: 'rgba(6,8,13,.92)', buy: '#7fdcb8', sell: '#ff9d8c', win: '#7fdcb8', loss: '#ff9d8c', day: '#dfe5f0', open: '#f0c987', mid: '#a9bdd6', cone: '#8fabff', news: '#f0c987', own: '#a9c1ff', pick: '#f0c987', tag: ['#5d86ff', '#2746b8'], hold: '#f4f6fa', holdInk: '#10131a' },
    pale: { ink: '12,16,24', soft: '#565f6c', halo: 'rgba(255,255,255,.84)', chip: 'rgba(255,255,255,.95)', buy: '#08784a', sell: '#b8301c', win: '#08784a', loss: '#b8301c', day: '#1d2735', open: '#7a5200', mid: '#6a45d8', cone: '#1b3df5', news: '#7a5200', own: '#1b3df5', pick: '#c4185f', tag: ['#4a67ff', '#1634e0'], hold: '#10151d', holdInk: '#fff' }
  };
  const rgbOf = (hex) => { const n = parseInt(String(hex).slice(1, 7), 16) || 0; return [n >> 16, (n >> 8) & 255, n & 255]; };
  const tint = (hex, a) => `rgba(${rgbOf(hex)},${a})`;

  /* ---------------------------------------------------------- the colours of the layers
     Lessons: the colours ICT uses on the charts of the lessons, each with one shade for a bright wall and one for a dark wall.
     Buy side is blue and sell side is red ("Buy side blue. I keep with that", 2026). A gap shaded blue is read as discount, one shaded pink or red as premium (2023).
     An inversion gap is always orange, the first presented gap is an orange box, opening prices are black and dashed, the highs of the last day, week and month are blue
     (and their lows red, as sell side), new week and new day gaps are purple, fib lines are light blue (here the OTE zone; a fib you draw yourself keeps the ink of the look) and a target is green. Big news is the red folder of the calendar.
     Where the lessons have no habit (expected move, direction, round prices, 20 to 60 days, session ranges) a quiet colour of its own stands.
     Plain: the inks of the look, as it was before. A colour of your own for one part wins over both.
     Every shade can be read on its wall (4.5 to 1 or more on all four), and blue against red or rose also holds for eyes that mix up red and green.
     On a background of your own choice (Settings, My colours) the dark shade is taken on a bright wall and the bright shade on a dark wall and, if it still stands too close, it is fitted like a colour of your own. */
  const HUES = { blue: ['#1957c8', '#6aa6ff'], rose: ['#b81d5b', '#ff7fa8'], red: ['#bf1f2c', '#ff6f6f'], orange: ['#a34c00', '#ffa13d'], purple: ['#6238c9', '#b59cff'], cyan: ['#086f93', '#69cdec'], green: ['#0c7340', '#4ecb88'], teal: ['#0a726c', '#52cabd'], gold: ['#7d5c00', '#eec04a'], slate: ['#465672', '#a6b4cf'], sand: ['#6e5f4b', '#bbac96'] };
  /* layer: [part, its name in the menu, the colour of the lessons, the ink of the look] */
  const PAINT = {
    range: [['fill', 'Expected move', 'teal', 'cone']], way: [['line', 'Middle line', 'teal', 'ink']], sessions: [['kill', 'Killzones', 'blue', 'open']], news: [['big', 'News', 'red', 'news']],
    liq: [['up', 'Buy side, over old highs', 'blue', 'ink'], ['down', 'Sell side, under old lows', 'red', 'ink']], mss: [['up', 'Shift up', 'blue', 'buy'], ['down', 'Shift down', 'red', 'sell']],
    fvg: [['up', 'Buy side', 'blue', 'buy'], ['down', 'Sell side', 'rose', 'sell'], ['inv', 'Inversion gap', 'orange', '']], ob: [['up', 'Buy side', 'blue', 'buy'], ['down', 'Sell side', 'red', 'sell']],
    first: [['box', 'First gap', 'orange', 'open']], levels: [['up', 'Highs', 'blue', 'day'], ['down', 'Lows', 'red', 'day']], ipda: [['line', 'Highs and lows', 'slate', 'day']], figures: [['line', 'Round prices', 'sand', 'ink']],
    po3: [['line', 'Opening prices', 'ink', 'open']], ranges: [['line', 'Session ranges', 'gold', 'mid']], gaps: [['box', 'Opening gaps', 'purple', 'mid']], ote: [['box', 'OTE', 'cyan', 'mid']], sd: [['line', 'Targets', 'green', 'mid']],
    signals: [['up', 'Buy, target and win', 'green', 'win'], ['down', 'Sell, stop and loss', 'red', 'loss']], blueprint: [['up', 'Target and profit', 'green', 'win'], ['down', 'Stop and loss', 'red', 'loss']]
  };
  const hexOf = (l) => '#' + l.map((v) => clamp(Math.round(+v), 0, 255).toString(16).padStart(2, '0')).join('');
  const lumOf = (hex) => { const [r, g, b] = rgbOf(hex).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  /* a colour of your own that stands too close to the wall is made darker or brighter, step by step, until it can be read there (3 to 1). Its hue stays */
  const FIT = new Map();
  function fitTo(hex, bg) {
    const key = hex + bg; if (FIT.has(key)) return FIT.get(key); const B = lumOf(bg), bright = B > 0.18, con = (h) => { const a = lumOf(h); return (Math.max(a, B) + 0.05) / (Math.min(a, B) + 0.05); }; let l = rgbOf(hex), out = hex;
    for (let i = 0; i < 60 && con(out) < 3; i++) { l = bright ? l.map((v) => v * 0.93) : l.map((v) => v + (255 - v) * 0.09 + 1); out = hexOf(l); }
    if (FIT.size > 300) FIT.clear(); FIT.set(key, out); return out;
  }
  /* a colour of the lessons on this wall: the dark shade on a bright wall, the bright shade on a dark one (the same border as in fitTo, so a shade is never pushed through the wall and keeps its hue). On the four walls of the looks that is the shade made for that wall, untouched. On a background of your own choice it is fitted like a colour of your own, so that no layer fades into the wall */
  const SHADE = new Map();
  function shadeFor(hue, bg) {
    const key = hue + bg; if (SHADE.has(key)) return SHADE.get(key); const [d, n] = HUES[hue], out = fitTo(lumOf(bg) > 0.18 ? d : n, bg);
    if (SHADE.size > 300) SHADE.clear(); SHADE.set(key, out); return out;
  }
  /* what was saved is read with care: only the two ways, and only real colours for parts that exist */
  const cleanPaint = (p) => { const o = { mode: p && p.mode === 'plain' ? 'plain' : 'lessons', own: {} }; if (p && p.own && typeof p.own === 'object') for (const k in PAINT) for (const [part] of PAINT[k]) { const v = p.own[`${k}.${part}`]; if (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)) o.own[`${k}.${part}`] = v.toLowerCase(); } return o; };

  function mount(canvas, on = {}) {
    const g = canvas.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)');
    const PAD = { top: 58, ribbon: 27, time: 28 };
    const s = {
      w: 0, h: 0, dpr: 1, pw: 0, ph: 0, bars: [], tfMs: 3e5, id: '', digits: 2, kind: 'crypto', name: '', tf: '', view: null, cone: null, signals: [], trades: [], events: [], draft: null, blind: false,
      step: 9, right: 0, lo: 0, hi: 1, a: 0, b: 0, auto: true, snap: true, tool: 'cross', sel: null, pend: null, mx: -1, my: -1, hits: [], shown: null, live: false, ax: 0, ease: false, ft: 0,
      layers: { ...LAYERS, ...read('ict_v5_layers', {}) }, paint: cleanPaint(read('ict_v5_paint', null)), theme: { bg: '#0b0f22', bullBody: '#7df0bd', bearBody: '#ff8f7d', bullWick: '#7df0bd', bearWick: '#ff8f7d' }, look: 'flat', z: 13,
      opts: { timezone: 'America/New_York', timeFormat: '24h', dateFormat: 'MMM DD', showGrid: true, showName: false, showCrosshair: true, showPriceLine: true, showClosedTrades: true, showTradePnl: true, allZones: false }
    };
    let c = {}, raf = 0, busy = [], late = [], tags = [], act = null, fling = 0, holdTimer = 0, glide = null, said = new Map(), saying = new Map();
    const moving = () => !!fling || !!(act && act.type === 'pan' && act.moved);
    const ptr = new Map(), book = read('ict_v3_drawings', {}), undos = {}, redos = {};

    /* ---------------------------------------------------------- places on the chart */
    /* the chart always moves by whole screen points. With parts of a point every candle would round on its own and the picture trembles */
    const shift = () => Math.round(s.right * s.step * s.dpr) / s.dpr, X = (i) => s.pw - shift() + i * s.step, I = (x) => (x - s.pw + shift()) / s.step;
    const Y = (p) => PAD.top + s.ph * (1 - (p - s.lo) / (s.hi - s.lo)), P = (y) => s.lo + (1 - (y - PAD.top) / s.ph) * (s.hi - s.lo);
    const last = () => s.bars[s.bars.length - 1];
    function find(t) { const B = s.bars; let a = 0, b = B.length; while (a < b) { const m = (a + b) >> 1; if (B[m].time <= t) a = m + 1; else b = m; } return a - 1; }
    /* time to candle number, with a fraction inside the candle; also works left and right of the data */
    function iAt(t) {
      const B = s.bars, n = B.length; if (!n) return 0; if (!Number.isFinite(t)) return n - 1; if (t < B[0].time) return (t - B[0].time) / s.tfMs;
      const i = find(t); if (i >= n - 1) return n - 1 + (t - B[n - 1].time) / s.tfMs;
      return i + Math.min(1, (t - B[i].time) / s.tfMs);
    }
    function tAt(i) { const B = s.bars, n = B.length; if (!n) return 0; if (i < 0) return B[0].time + i * s.tfMs; if (i >= n - 1) return B[n - 1].time + (i - n + 1) * s.tfMs; const k = Math.floor(i); return B[k].time + (i - k) * s.tfMs; }
    let coin = null, coinOf = -1; const money = (p) => { if (coinOf !== s.digits) { coinOf = s.digits; coin = new Intl.NumberFormat('en-US', { minimumFractionDigits: coinOf, maximumFractionDigits: coinOf }); } return coin.format(p); };
    const want = () => { if (!raf) raf = requestAnimationFrame(draw); }; let boxed = '', asked = new Map();

    /* the browser tells how many real pixels lie under the chart. So one drawn pixel is always one screen pixel, also when Windows enlarges everything to 125% or 150% */
    function size(list) {
      const r = canvas.getBoundingClientRect(); if (!r.width || !r.height) return; const d = devicePixelRatio || 1, b = ((list && list[0] && list[0].devicePixelContentBoxSize) || [])[0], q = b && Math.abs(b.inlineSize - r.width * d) < 3 ? b : null, k = Math.min(1, 3 / d), on = (v) => Math.round(Math.round(v * d * 64) / 64); /* browsers count in 64ths of a pixel */
      const key = [r.left, r.width, r.height, d].join(), W = Math.round((q ? q.inlineSize : on(r.right) - on(r.left)) * k), H = Math.round((q ? q.blockSize : on(r.bottom) - on(r.top)) * k);
      if (s.w && !s.unfit && s.dpr === d * k && ((!q && key === boxed) || (W === canvas.width && H === canvas.height))) return; boxed = key; /* nothing has changed: the picture stays, and the price scale glides instead of jumping */
      s.dpr = d * k; canvas.width = W; canvas.height = H; s.w = canvas.width / s.dpr; s.h = canvas.height / s.dpr; s.snap = true; draw(); if (s.unfit && s.bars.length) { home(); draw(); }
    }
    /* the normal view: the newest candles, at a width that fits the screen. Candles that came before the chart had a size wait for it. */
    function home() { const all = s.w < 700 ? 56 : 98, n = s.bars.length + 9; s.unfit = !(s.pw > 0); s.step = n >= all ? clamp(s.pw / all, 3, 16) : clamp(s.pw / Math.max(24, n), 3, 30); /* a few candles stand wider */ s.right = s.bars.length - 1 + Math.max(6, (s.w < 700 ? 60 : 120) / s.step, (s.layers.range || s.layers.way) && ROOM[s.tf] ? ROOM[s.tf] + 1.3 : 0); s.rest = { step: s.step, end: s.right - s.bars.length + 1 }; }
    const resting = () => !!s.rest && Math.abs(s.step - s.rest.step) < 1e-4 && Math.abs(s.right - s.bars.length + 1 - s.rest.end) < 1e-3; /* nobody has moved or zoomed it */

    /* ---------------------------------------------------------- colours follow the background */
    function look() {
      const bg = rgbOf(s.theme.bg), light = (0.2126 * bg[0] + 0.7152 * bg[1] + 0.0722 * bg[2]) / 255 > 0.45, p = { ...INK[light ? 'pale' : 'dark'], ...(s.look === 'mono' && s.theme.inks) };
      c = { ...p, light, bg: s.theme.bg, ink: (a) => `rgba(${p.ink},${a})`, up: p.win, down: p.loss, L: {}, hue: {} };
      /* every part of every layer gets its colour: your own one, or the one of the lessons for this wall, or the ink of the look. hue says if it is a colour and not the plain ink */
      const P = s.paint, ink = hexOf(String(p.ink).split(','));
      for (const k in PAINT) for (const [part, , hue, role] of PAINT[k]) { const id = `${k}.${part}`, own = P.own[id]; c.hue[id] = !!own || P.mode !== 'plain'; c.L[id] = own ? fitTo(own, s.theme.bg) : P.mode === 'plain' ? (role === 'ink' ? ink : role ? p[role] : '') : hue === 'ink' ? ink : shadeFor(hue, s.theme.bg); }
      c.up = c.L['blueprint.up']; c.down = c.L['blueprint.down']; /* targets and stops of the demo trades, and the ruler */
    }
    const side = (q) => (q > 0 ? c.buy : c.sell), small = () => Math.max(13, s.z - 0.5), paintOf = (k, part) => c.L[`${k}.${part}`], sideOf = (k, q) => paintOf(k, q > 0 ? 'up' : 'down'), isHued = (k, part) => c.hue[`${k}.${part}`];

    /* small text; keeps a list of used places so words never sit on each other */
    function word(text, x, y, { align = 'left', color = c.ink(0.9), chip = false, plate = false, force = false, hold = false, over = false, most = 0, at = y, id = '' } = {}) { /* at: the height of the thing it belongs to. id: how its place is remembered */
      const z = s.z, edge = PAD.top - 24, base = PAD.top + s.ph; if (force && at > edge && at < base) y = clamp(y, edge + z / 2 + 5, base - z / 2 - 5); g.font = FONT(c.light || chip ? 500 : 400, z); const w = g.measureText(text).width, x0 = Math.max(chip ? 10 : 6, Math.min(align === 'right' ? x - w : align === 'center' ? x - w / 2 : x, most ? most - w : 1e9)), box = [x0 - 8, y - z / 2 - 5, x0 + w + 8, y + z / 2 + 5];
      const key = id || text.replace(/[\d.,:]+/g, '#'), old = said.get(key), m = old == null && said.size ? 7 : 0; /* a new word needs a little more room than one that is already there, so words do not flicker */
      if (!force && (y - z / 2 < edge + m / 2 || y + z / 2 > base - m / 2)) return null; /* never half a word at the edge of the chart */
      if (!force && busy.some((b) => (!id || b.id !== id) && !(over && b.sign) && box[0] - m < b[2] && box[2] + m > b[0] && box[1] - m < b[3] && box[3] + m > b[1])) return null;
      const t = performance.now(), t0 = old ?? (said.size ? t : 0), k = calm.matches ? 1 : clamp((t - t0) / 160, 0, 1), was = g.globalAlpha; saying.set(key, t0); if (k < 1) want();
      busy.push(box); const paint = () => { g.globalAlpha = was * k; g.font = FONT(c.light || chip ? 500 : 400, z); g.textBaseline = 'middle'; g.textAlign = 'left'; /* a dark or white chip behind order words, a quiet plate for the names of zones, for all others only a soft edge in the colour of the ground */
      if (chip) { g.fillStyle = c.chip; g.beginPath(); g.roundRect(box[0], box[1], box[2] - box[0], box[3] - box[1], 8); g.fill(); } else if (plate) { g.fillStyle = c.halo; g.beginPath(); g.roundRect(x0 - 6, y - z / 2 - 2, w + 12, z + 5, 5); g.fill(); } else { g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = c.halo; g.strokeText(text, Math.round(x0 * s.dpr) / s.dpr, Math.round((y + 1) * s.dpr) / s.dpr); }
      g.fillStyle = color; print(text, x0, y + 1); g.globalAlpha = was; }; if (hold === 'low') plain.push(paint); else if (hold) tags.push(paint); else paint(); return box;
    }
    /* ---------------------------------------------------------- names keep away from the candles.
       A name looks for a free place beside its line and remembers the candle it stands at. While the chart is moved the name travels with that candle, so nothing jumps.
       When the chart rests, a name that got a candle in its way looks again. Without a free place it is not written; the line still tells it at the pointer */
    const plain = [] /* plates that lie over the lines, but under the words of a plan */, spots = new Map(), turn = {}; let still = true, stirred = 0, stood = '', calmly = 0;
    /* the chart rests when nothing has moved for a moment. The first picture of a market counts as rest */
    function rest(jumped) { const k = [s.step, X(s.bars.length - 1), s.lo, s.hi, s.pw, s.ph].join(), t = performance.now(); if (k !== stood) { if (stood) stirred = t; stood = k; } s.still = still = jumped || !said.size || t - stirred > 180; if (!still) { clearTimeout(calmly); calmly = setTimeout(want, 190); } }
    /* the arrows of the study signals and the signs of a sweep have their fixed place. Names go around them */
    function signs() {
      const add = (x, y, id) => { if (x < -10 || x > s.pw + 10) return; const b = [x - 5, y - 8, x + 5, y + 8]; b.id = id; b.sign = true; busy.push(b); };
      if (s.layers.signals) for (const q of s.signals) { const i = iAt(q.barTime), b = s.bars[Math.round(i)], up = q.side === 'BULL'; if (b && i > -0.5) add(X(i), up ? Y(b.low) + 24 : Y(b.high) - 24, `sign|${q.barTime}|${q.side}`); }
      if (s.layers.liq && s.view) for (const r of s.view.raids.slice(-14)) add(X(iAt(r.t)), Y(r.p) + (r.s > 0 ? 13 : -13), '');
    }
    /* the pale candles of the expected move and the threads of the direction are candles too */
    function coming() { const w = s.wave, f = s.fan, l = (w && w.list) || []; if (w && (l.length || f)) busy.push(Object.assign([(l.length ? l[0][0] : f.x0) - 1, w.y0 - 1, Math.max(l.length ? l[l.length - 1][0] + w.wide : 0, f ? f.x1 : 0) + 1, w.y1 + 1], { area: true })); }
    function onCandles(x0, y0, x1, y1) { const z = X(0), st = s.step, top = P(y0), low = P(y1), B = s.bars; for (let k = Math.max(0, Math.ceil((x0 - z) / st - 0.5)), e = Math.min(B.length - 1, Math.floor((x1 - z) / st + 0.5)); k <= e; k++) if (B[k].high > low && B[k].low < top) return true; return false; }
    /* ys: the heights it may stand at. places gives [left edge, which height, distance to the right end of the chart if it belongs there] */
    function put(text, id, ys, places, o = {}) {
      while (asked.has(id)) { if (Math.abs(asked.get(id) - ys[0]) < 2) return null; id += '+'; } asked.set(id, ys[0]); /* the same name on the same line is written once */
      const r = s.z / 2, end = s.pw - 6, top = PAD.top - 24, base = PAD.top + s.ph; g.font = FONT(c.light ? 500 : 400, s.z); const w = g.measureText(text).width;
      const free = (x, q, m) => x >= 14 && x + w <= end && q - r > top + m && q + r < base - m && !busy.some((b) => b.id !== id && x - 8 - m < b[2] && x + w + 8 + m > b[0] && q - r - 5 - m < b[3] && q + r + 5 + m > b[1]) && !onCandles(x - 2 - m / 2, q - r - m / 3, x + w + 2 + m / 2, q + r + m / 3);
      let at = spots.get(id), x = 0, q = 0, gone = false; if (at) { x = at.end ? s.pw - at.end - w : X(iAt(at.t)) + at.dx; gone = x < 13; x = Math.max(14, x); q = ys[at.side]; }
      if (!still) { if (!at || q == null || x + w > end) return null; }
      else if (!at || q == null || gone || !free(x, q, said.has(id) || !said.size ? 0 : 7)) { /* the same room that word() wants */
        const x0 = at ? x : -99, q0 = q; at = null; for (const [x2, side, end2] of places(w)) if (free(x2, ys[side], 7)) { const t = tAt(I(x2)); at = { t, dx: x2 - X(iAt(t)), side, end: end2 || 0 }; x = x2; q = ys[side]; break; }
        if (!at) { spots.delete(id); return null; } if (Math.abs(x - x0) > 1 || Math.abs(q - q0) > 1) said.delete(id); /* it comes softly at a new place */ spots.set(id, at);
      }
      const b = word(text, x, q, { ...o, id }); if (b) s.names.push({ id, text, x, y: q, w, o: X(0) }); return b;
    }
    /* along a line from its start to the right, first on its own side, then on the other one. end: the line goes on to the right end, where no candles stand */
    const along = (from, to, end = false) => function* (w) {
      const x1 = end ? Math.min(to, X(s.bars.length - 1) + s.step) : to, x0 = Math.max(14, from);
      for (const side of [0, 1]) { for (let x = x0; x + w <= x1; x += 12) yield [x, side]; if (end) for (let d = 12; s.pw - d - w >= x0 && (d === 12 || s.pw - d - w > x1); d += 12) yield [s.pw - d - w, side, d]; }
    };
    /* the line of another level would run through the words: then they stand on the other side of their own line */
    function turned(k, [a, b]) { const cut = (v, m) => (s.lines || []).some((p) => Math.abs(Y(p) - v) < s.z / 2 + m); if (still) turn[k] = cut(a, turn[k] ? 5 : 1) && !cut(b, turn[k] ? 1 : 5); return !!turn[k]; }
    /* a straight line takes whole pixels of the screen, so it is as sharp as the edge of a ruler, also on a screen that is enlarged to 125% */
    const line = (x0, y0, x1, y1, color, w = 1, dash = null) => {
      const d = s.dpr, flat = y0 === y1, up = x0 === x1, p = flat || up ? Math.max(1, Math.round(w * d)) : w * d, on1 = (v) => (Math.round(v * d - p / 2) + p / 2) / d; if (flat) y0 = y1 = on1(y0); else if (up) x0 = x1 = on1(x0);
      g.strokeStyle = color; g.lineWidth = p / d; g.setLineDash(dash ? dash.map((v) => Math.max(1, Math.round(v * d)) / d) : []); g.beginPath(); g.moveTo(flat ? Math.round(x0 * d) / d : x0, y0); g.lineTo(x1, y1); g.stroke(); g.setLineDash([]);
    };
    const priced = (name, p) => `${name}${/\d$/.test(name) ? '\u2002' : ' '}${money(p)}`; /* 'Target 1' and its price stand a little apart */
    const print = (text, x, y) => g.fillText(text, Math.round(x * s.dpr) / s.dpr, Math.round(y * s.dpr) / s.dpr);
    const whole = (v) => (s.ease ? v : Math.round(v * s.dpr) / s.dpr);
    const crisp = (v) => Math.round(v * s.dpr) / s.dpr + 0.5 / s.dpr;
    /* a level: small engraved points */
    const dots = (x0, x1, y, color, dash) => line(x0, y, x1, y, color, 1, dash || [2, 4]);
    /* a zone: a thin sheet with clear edges */
    function slab(x, y, w, h, f, k = 1) {
      const b = whole(y + h), e = 1 / s.dpr; x = Math.round(x * s.dpr) / s.dpr; y = whole(y); h = Math.max(e, b - y);
      g.fillStyle = tint(f, 0.15 * k); g.fillRect(x, y, w, h); g.fillStyle = tint(f, 0.4 + 0.32 * k); g.fillRect(x, y, w, e); g.fillRect(x, y + h - e, w, e);
    }

    /* ---------------------------------------------------------- scales */
    function ticks(lo, hi, n) { const raw = (hi - lo) / n, p = 10 ** Math.floor(Math.log10(raw)), f = raw / p, st = (f < 1.5 ? 1 : f < 3.5 ? 2.5 : f < 7.5 ? 5 : 10) * p, out = []; if (st > 0) for (let v = Math.ceil(lo / st) * st, i = 0; v <= hi && i < 200; i++, v += st) out.push(v + 0); return out; }
    function fit() {
      const n = s.bars.length; s.a = clamp(Math.floor(I(0)), 0, n - 1); s.b = clamp(Math.ceil(I(s.pw)), 0, n - 1); if (!s.auto || (act && act.type === 'draft')) { s.snap = false; return; } /* the scale is in your hands */
      let lo = Infinity, hi = -Infinity; for (let i = s.a; i <= s.b; i++) { const b = s.bars[i]; if (b.high > hi) hi = b.high; if (b.low < lo) lo = b.low; }
      if (!(hi > lo)) { lo = last().close * 0.999; hi = last().close * 1.001; }
      const span = hi - lo; let l2 = lo, h2 = hi; const take = (p, far = 0.5) => { if (p != null && p > lo - span * far && p < hi + span * far) { l2 = Math.min(l2, p); h2 = Math.max(h2, p); } };
      if (I(s.pw) > n - 2) { const d = s.draft; if (d) for (const p of [d.entry, d.sl, d.tp, d.tp2]) take(p, 1); for (const t of s.layers.blueprint ? s.trades.filter(alive) : []) for (const p of t.plain ? [t.entry, t.sl] : t.status === 'WAITING' ? [t.entry, t.sl, t.tp, t.tp2] : [t.entry, t.sl, t.tp]) take(p, s.reach ? 1e9 : t.status === 'WAITING' ? 1 : 0.5); const q = s.layers.signals && s.view && s.view.signal; if (q) for (const p of [q.entry, q.sl, q.tp1]) take(p); const m = (s.layers.range || (s.layers.way && s.way && s.way.ways)) && ahead(); if (m) for (const p of [m.hi, m.lo]) if (p > lo - span * 0.55 && p < hi + span * 0.55) { l2 = Math.min(l2, p); h2 = Math.max(h2, p); } }
      /* the price scale stands still as long as every candle in view fits and is big enough. Only then it glides to a new place, once and softly */
      const go = moving(), room = h2 - l2, now = s.hi - s.lo, fits = l2 >= s.lo + now * 0.012 && h2 <= s.hi - now * 0.012 && room > now * (go ? 0.5 : 0.74), pad = room * (go ? 0.11 : 0.07); l2 -= pad; h2 += pad;
      if (s.snap || (calm.matches && (s.ease || !fits))) { s.lo = l2; s.hi = h2; s.snap = s.ease = false; return; } const t = performance.now(); if (!s.ease) { if (fits) return; s.ease = true; s.ft = t - 14; s.vl = s.vh = 0; }
      const dt = clamp(t - s.ft, 1, 48) / 1000; s.ft = t; [s.lo, s.vl] = soft(s.lo, l2, s.vl || 0, dt); [s.hi, s.vh] = soft(s.hi, h2, s.vh || 0, dt);
      if ((Math.abs(h2 - s.hi) + Math.abs(l2 - s.lo) + (Math.abs(s.vl) + Math.abs(s.vh)) * 0.012) * s.ph < now * 0.4) { s.lo = l2; s.hi = h2; s.ease = false; } else want();
    }
    /* a move that starts and ends softly, like a door with a good damper */
    function soft(at, to, v, dt) { const o = 2 / 0.15, x = o * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), d = at - to, q = (v + o * d) * dt; return [to + (d + q) * e, (v - o * q) * e]; }

    /* ---------------------------------------------------------- background, grid, sessions */
    function ground() {
      const { w, h, pw } = s; g.fillStyle = s.theme.bg; g.fillRect(0, 0, w, h);
      if (s.opts.showName && s.name) { g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c.ink(c.light ? 0.05 : 0.04); g.font = FONT(c.light ? 500 : 400, Math.min(pw * 0.14, s.ph * 0.36)); g.fillText(s.name, pw / 2, PAD.top + s.ph * 0.5); g.textAlign = 'left'; }
    }
    const NICE = [1, 5, 15, 30, 60, 120, 240, 360, 720, 1440, 2880, 5760, 10080, 20160, 43200, 86400, 172800, 345600];
    /* day, week and month charts: the first candle of a month or a year carries the word, on close views the days in between too */
    function dates(more, end, bottom) {
      const { pw } = s, out = [], big = s.tfMs > 27 * DAY, wide = (big ? 1 : s.tfMs > DAY ? 4.35 : s.kind === 'crypto' ? 30.4 : 21.7) * s.step, k = [1, 2, 3, 6, 12, 24, 60, 120].find((q) => q * wide >= 76) || 240, days = s.tfMs > DAY || wide < 300 ? [] : wide < 640 ? [8, 15, 22] : [4, 8, 12, 16, 20, 24, 28];
      const part = (i) => { const t = tAt(i) + (s.tfMs === 7 * DAY && s.kind !== 'crypto' ? DAY : 0), d = new Date(t); return { t, d: d.getUTCDate(), m: d.getUTCFullYear() * 12 + d.getUTCMonth() }; }; let was = part(s.a - more - 1);
      for (let i = s.a - more; i <= end + more; i++) {
        const p = part(i), x = X(i), flip = p.m !== was.m, year = flip && p.m % 12 === 0; if (flip && s.opts.showGrid && (year || (wide >= 76 && k === 1)) && x > 0 && x < pw) line(crisp(x - s.step / 2), 0, crisp(x - s.step / 2), bottom, c.ink(year ? 0.14 : 0.07));
        if (flip ? p.m % k === 0 : days.some((q) => p.d >= q && was.d < q)) out.push({ x, flip, text: !flip ? `${MON[p.m % 12]} ${p.d}` : year || k >= 12 ? String(Math.floor(p.m / 12)) : MON[p.m % 12] }); was = p;
      }
      return out;
    }
    function scales() {
      const { pw, h, w } = s, bottom = PAD.top + s.ph, per = s.tfMs / MIN, need = Math.max(1, Math.ceil(84 / s.step)) * per, st = NICE.find((x) => x >= need) || 345600;
      const list = ticks(s.lo, s.hi, Math.max(3, s.ph / 76)), up2 = s.live && s.now; g.font = FONT(400, s.z); g.textBaseline = 'middle';
      const t0 = clamp(Y(s.shown ?? last().close) - 14, PAD.top - 14, bottom - (up2 ? 44 : 28)), t1 = t0 + (up2 ? 44 : 28); /* the place of the price tag */
      if (s.look !== 'mono') { g.fillStyle = c.ink(0.08); g.fillRect(pw, 0, 1, h); }
      for (const v of list) { const y = crisp(Y(v)); if (y < PAD.top - 20 || y > bottom - 4) continue; if (s.opts.showGrid) line(0, y, pw, y, c.ink(0.06)); if ((y > t0 - 9 && y < t1 + 9) || (s.book && s.book.all.some((q) => q.at != null && Math.abs(q.at - y) < 19))) continue; g.fillStyle = c.soft; g.textAlign = 'right'; print(money(v), w - 13, y + 1); }
      /* which times get a word does not depend on where the view begins, so the words travel with the candles and slide out at the edge */
      const more = Math.ceil(130 / s.step), end = Math.ceil(I(pw)), list2 = per >= 1440 ? dates(more, end, bottom) : [], lines = (1440 / per) * s.step >= 64; let prev = Clock.parts(tAt(s.a - more - 1), s.opts).day, lf = -1e9;
      if (per < 1440) for (let i = s.a - more; i <= end + more; i++) {
        const t = tAt(i), p = Clock.parts(t, s.opts), x = X(i), flip = p.day !== prev; prev = p.day;
        if (flip && (lines || p.day % 7 === 4) && s.opts.showGrid && x > 0 && x < pw) line( /* a line for every day, or for every Monday when the days are narrow */crisp(x - s.step / 2), 0, crisp(x - s.step / 2), bottom, c.ink(0.12));
        if (st >= 1440 ? flip && p.day % (st / 1440) === 0 : flip) { if (x - lf >= 72) { lf = x; list2.push({ x, t, flip: true }); } } else if (st < 1440 && (st % per === 0 ? p.mins % st < per : (per < 60 ? p.mins : Math.floor(p.mins / per) * per) % st === 0)) list2.push({ x, t });
      }
      g.save(); g.beginPath(); g.rect(0, bottom, pw, h - bottom); g.clip(); g.textAlign = 'center'; const days = list2.filter((q) => q.flip);
      for (const q of list2) { if (q.x < -40 || q.x > pw + 40 || (!q.flip && days.some((z) => Math.abs(z.x - q.x) < 66))) continue; g.font = FONT(q.flip ? 500 : 400, s.z); g.fillStyle = q.flip ? c.ink(1) : c.soft; g.globalAlpha = clamp((Math.min(q.x, pw - q.x) - 16) / 12, 0, 1); print(q.text || (q.flip ? (s.blind ? 'New day' : Clock.date(q.t, s.opts)) : Clock.time(q.t, s.opts)), q.x, h - PAD.time / 2); g.globalAlpha = 1; } /* no half times at the two ends */
      g.restore(); g.textAlign = 'left';
    }
    const TONE = { prime: 'open', range: 'mid', avoid: 'loss', quiet: null };
    function sessions() {
      if (!s.layers.sessions || s.tfMs > HOUR) return; const y = PAD.top + s.ph, end = Math.ceil(I(s.pw)), seg = [], far = Math.ceil(170 / s.step);
      for (let i = s.a - far; i <= end + far; i++) { const t = tAt(i), p = E.ny(t), off = p.wd === 6 || (p.wd === 0 && p.mins < 1080) || (p.wd === 5 && p.mins >= 1020), q = off ? null : E.SESSIONS.find((z) => p.mins >= z.from && p.mins < z.to), l = seg[seg.length - 1]; if (l && l.q === q) l.b = i; else seg.push({ q, a: i, b: i }); }
      for (const v of seg) {
        const x0 = Math.max(0, X(v.a) - s.step / 2), x1 = Math.min(s.pw, X(v.b) + s.step / 2), w = x1 - x0; if (w <= 0) continue; const k = v.q ? TONE[v.q.kind] : null, col = k === 'open' ? paintOf('sessions', 'kill') : k ? c[k] : c.ink(0.4);
        if (s.look === 'mono' && v.q && v.q.kind === 'avoid') { g.fillStyle = tint(c.loss, 0.7); g.fillRect(x0 + 1.5, y + 2, Math.max(1, w - 3), 1); } if (v.q && v.q.kind === 'prime') { g.fillStyle = tint(col, c.light ? 0.035 : 0.028); g.fillRect(x0, 0, w, y); }
        g.fillStyle = s.look === 'mono' && k === 'loss' ? 'transparent' : k ? tint(col, v.q.kind === 'prime' ? 0.95 : 0.55) : c.ink(0.18); g.beginPath(); g.roundRect(x0 + 1.5, y + 1, Math.max(1, w - 3), 3, 1.5); g.fill();
        const name = v.q ? v.q.name : 'Weekend'; g.font = FONT(400, small()); const tw = g.measureText(name).width; const nx = Math.min(x0 + 7, X(v.b) + s.step / 2 - tw - 6), seen = clamp(1 - Math.max(-nx, nx + tw + 2 - s.pw) / 8, 0, 1); if (seen && tw < X(v.b) - X(v.a) + s.step - 12) { g.save(); g.globalAlpha = seen; g.beginPath(); g.rect(x0, y, w, PAD.ribbon); g.clip(); g.fillStyle = v.q && v.q.kind === 'prime' ? c.ink(0.95) : c.soft; g.textBaseline = 'middle'; g.textAlign = 'left'; print(name, nx, y + PAD.ribbon / 2 + 3.5); g.restore(); } /* at the left edge the end of the session pushes its name out, at both edges it fades */
      }
      if (s.tfMs <= 9e5 && s.step > 3) { g.fillStyle = c.ink(0.5); let seen = -1; for (let i = s.a; i <= end; i++) { const t = tAt(i), p = E.ny(t); if (p.wd === 0 || p.wd === 6) continue; const m = E.MACROS.find((q) => p.mins < q.to && p.mins + s.tfMs / MIN > q.from); if (!m || seen === p.day * 1e4 + m.from) continue; seen = p.day * 1e4 + m.from; const x0 = X(iAt(E.nyAt(p.day, m.from))) - s.step / 2, x1 = X(iAt(E.nyAt(p.day, m.to))) - s.step / 2; g.fillRect(x0 + 1, y + 6, Math.max(2, x1 - x0 - 3), 1.5); } }
    }

    /* ---------------------------------------------------------- ICT layers */
    function zones() {
      const v = s.view; if (!v) return; const px = last().close, groups = {}, xr = s.pw;
      for (const z of v.zones) { if (!(GAPS.has(z.kind) ? s.layers.fvg : s.layers.ob)) continue; const mid = (z.top + z.bottom) / 2, k = z.kind + (mid > px); (groups[k] = groups[k] || []).push({ z, d: Math.abs(mid - px) }); }
      const list = []; for (const l of Object.values(groups)) { l.sort((a, b) => a.d - b.d); list.push(...l.slice(0, s.opts.allZones ? 40 : KEEP[l[0].z.kind])); }
      if (!s.opts.allZones) { list.sort((a, b) => a.d - b.d); list.length = Math.min(list.length, 6); }
      list.sort((a, b) => GAPS.has(a.z.kind) - GAPS.has(b.z.kind));
      for (const { z } of list) {
        const x0 = X(iAt(z.t)) - s.step / 2, yt = Y(z.top), yb = Math.max(yt + 2, Y(z.bottom)), end = PAD.top + s.ph; if (x0 > xr || yb < PAD.top + 4 || yt > end - 4) continue; const y0 = Math.max(PAD.top, yt), y1 = Math.min(end, yb), ym = (yt + yb) / 2;
        const gap = GAPS.has(z.kind), col = (z.kind === 'IFVG' && paintOf('fvg', 'inv')) || sideOf(gap ? 'fvg' : 'ob', z.s), l = Math.max(0, x0), w = xr - l, sh = Math.max(2, y1 - y0); if (w < 6) continue;
        if (gap) {
          slab(l, y0, w, sh, col, z.kind === 'UNI' ? 1.5 : z.kind === 'FVG' ? 1 : 0.7);
          if (z.kind === 'IFVG') { g.save(); g.beginPath(); g.rect(l, y0, w, sh); g.clip(); g.strokeStyle = tint(col, 0.22); g.lineWidth = 1; g.beginPath(); for (let q = l - sh; q < l + w; q += 9) { g.moveTo(q, y1); g.lineTo(q + sh, y0); } g.stroke(); g.restore(); }
          if (sh > 22 && ym > y0 && ym < y1) line(l, crisp(ym), xr, crisp(ym), tint(col, 0.35), 1, [2, 5]);
        } else if (z.kind === 'REJ') { const yr = crisp(clamp(Y(z.s > 0 ? z.top : z.bottom), PAD.top, end)); line(l, yr, xr, yr, tint(col, 0.75), 1.2); if (x0 >= 0) { g.fillStyle = tint(col, 0.5); g.beginPath(); g.roundRect(x0, y0, 2, sh, 1); g.fill(); } /* only the edge of the bodies counts, the wick is the short bar at its beginning */
        } else { slab(l, y0, w, sh, col, 0.4); if (z.kind === 'OB' && sh > 22 && ym > y0 && ym < y1) line(l, crisp(ym), xr, crisp(ym), tint(col, 0.35), 1, [2, 5]); if (x0 >= 0) { g.fillStyle = tint(col, 0.9); g.beginPath(); g.roundRect(x0, y0, 3, sh, 1.5); g.fill(); } }
        const w1 = s.wave, yc = (y0 + y1) / 2, off = w1 && yc > w1.y0 - 12 && yc < w1.y1 + 12; if (sh >= s.z + 3) late.push(() => put(ZONE[z.kind][1], `zone|${z.kind}|${z.t}|${z.s}`, [yc], function* (w) { if (!off) for (let d = 12; s.pw - d - w > l + 12; d += 12) yield [s.pw - d - w, 0, d]; else for (let x = Math.max(18, l + 12); x + w + 14 <= w1.x; x += 8) yield [x, 0]; }, { color: col, plate: true, hold: true })); /* a thin zone tells its name when the pointer is on it */
        s.hits.push({ x0: l, y0: y0 - 3, x1: xr, y1: y1 + 3, title: `${ZONE[z.kind][1]}, ${z.s > 0 ? 'buy side' : 'sell side'}`, text: `${money(z.bottom)} to ${money(z.top)}${z.deep ? `, ${Math.round(z.deep * 100)}% filled` : ''}. ${ZONE[z.kind][2]}` });
      }
    }
    function firsts() {
      if (!s.layers.first || !s.view || s.tfMs > 9e5) return; const today = E.nyDay(last().time);
      for (const f of s.view.first) { if (f.second || E.nyDay(f.t) < today - 1) continue; const x0 = X(iAt(f.t)) - s.step / 2, x1 = Math.min(s.pw - 4, X(iAt(E.nyAt(E.nyDay(f.t), 960)))), yt = Y(f.top), yb = Math.max(yt + 2, Y(f.bottom)); if (x1 < 0 || x0 > s.pw || yb < PAD.top + 4 || yt > PAD.top + s.ph - 4) continue; const y0 = Math.max(PAD.top, yt), y1 = Math.min(PAD.top + s.ph, yb); g.fillStyle = tint(paintOf('first', 'box'), 0.08); g.fillRect(x0, y0, x1 - x0, y1 - y0); g.strokeStyle = tint(paintOf('first', 'box'), 0.6); g.lineWidth = 1; g.setLineDash([4, 3]); g.strokeRect(crisp(x0), crisp(y0), x1 - x0, y1 - y0); g.setLineDash([]); late.push(() => put(`First gap ${s.opts.timezone === 'America/New_York' ? '' : 'NY '}${f.win}`, `first|${f.t}`, [y0 - 11, y1 + 11], along(x0 + 6, Math.max(x1, x0 + 160)), { color: paintOf('first', 'box'), plate: true, hold: true })); s.hits.push({ x0, y0: y0 - 3, x1, y1: y1 + 3, title: `First presented gap after ${f.win}${s.opts.timezone === 'America/New_York' ? '' : ' New York time'}`, text: `${money(f.bottom)} to ${money(f.top)}. The first clear 1 minute gap after the window opens.` }); }
    }
    /* working days from day a to day b */
    const worked = (a, b) => { let n = 0; for (let d = a + 1; d <= b; d++) { const w = (((d + 4) % 7) + 7) % 7; if (w > 0 && w < 6) n++; } return n; };
    /* named price lines end at the right side; when two are too close the more important one is written */
    function levels() {
      const v = s.view, L = v && v.levels, out = [], add = (name, p, t, col, pri, dash, more) => { if (p != null && Number.isFinite(p)) out.push({ name, p, t, col, pri, dash, more }); }; if (!L) return; const O = L.opens, lvH = paintOf('levels', 'up'), lvL = paintOf('levels', 'down'), ip = paintOf('ipda', 'line'), rg = paintOf('ranges', 'line'), gp = paintOf('gaps', 'box'), ot = paintOf('ote', 'box');
      if (s.layers.levels) { if (L.pd) { add('Yesterday’s high', L.pd.hi, L.pd.hiT, lvH, 9); add('Yesterday’s low', L.pd.lo, L.pd.loT, lvL, 9); } if (L.pw) { add('Last week’s high', L.pw.hi, L.pw.hiT, lvH, 8); add('Last week’s low', L.pw.lo, L.pw.loT, lvL, 8); } if (L.pm) { add('Last month’s high', L.pm.hi, L.pm.hiT, lvH, 8); add('Last month’s low', L.pm.lo, L.pm.loT, lvL, 8); } }
      /* round prices: .00, and .20, .50, .80 between them. On a wide chart the steps get ten times bigger until the lines have room */
      if (s.layers.figures) {
        let st = 10 ** (Math.floor(Math.log10(last().close)) - 2); if (s.kind === 'index' && last().close > 1000) st = Math.max(st, 100); /* the lessons count an index in steps of 100 points */ const k = s.ph / (s.hi - s.lo); while (st * k < 56) st *= 10; const all = st * k >= 130, t = tAt(s.a), n0 = Math.floor(s.lo / st), n1 = Math.ceil(s.hi / st);
        for (let n = n0; n <= n1; n++) for (const [f, name, pri] of all ? [[0, 'Big figure', 2], [0.5, 'Mid figure', 1], [0.2, '20 level', 0], [0.8, '80 level', 0]] : [[0, 'Big figure', 2], [0.5, 'Mid figure', 1]]) add(name, +((n + f) * st).toPrecision(12), t, paintOf('figures', 'line'), pri, f ? [1.5, 5] : [1.5, 2.5], 'fig');
      }
      if (s.layers.po3) { const o = (k, name, pri) => O[k] && add(name, O[k].p, O[k].t, paintOf('po3', 'line'), pri, [6, 4]); const ny = (n) => (s.opts.timezone === 'America/New_York' ? n : `NY ${n.charAt(0).toLowerCase()}${n.slice(1)}`); o('midnight', ny('Midnight open'), 7); o('o830', ny('08:30 open'), 5); o('o930', ny('09:30 open'), 5); o('o1330', ny('13:30 open'), 4); o('week', 'Week open', 4); o('month', 'Month open', 3); }
      if (s.layers.ranges) { for (const [k, n] of [['asia', 'Asian'], ['london', 'London'], ['pre', 'Pre-market'], ['nyam', 'Morning'], ['lunch', 'Lunch'], ['mor', 'Midnight range'], ['or30', 'Opening range']]) { const r = L.sess[k]; if (r) { add(`${n} high`, r.hi, r.hiT, rg, 6); add(`${n} low`, r.lo, r.loT, rg, 6); } } for (const [k, n] of [['cbdr', 'CBDR'], ['flout', 'Flout']]) { const r = L[k]; if (r) { add(`${n} high`, r.hi, r.hiT, rg, 4, [2, 3]); add(`${n} low`, r.lo, r.loT, rg, 4, [2, 3]); } } if (L.adr) { add('5-day range top', L.adr.hi, last().time, rg, 3, [2, 3]); add('5-day range bottom', L.adr.lo, last().time, rg, 3, [2, 3]); } }
      /* each of the last three days: yesterday stands in its own layer, the two days before it here */
      if (s.layers.ipda && s.tfMs < DAY) for (const r of (L.past || []).slice(1)) { const n = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][(((r.day + 4) % 7) + 7) % 7]; add(`${n}’s high`, r.hi, r.hiT, ip, 6, [3, 4]); add(`${n}’s low`, r.lo, r.loT, ip, 6, [3, 4]); }
      if (s.layers.first && s.tfMs <= 9e5) for (const f of v.first) if (f.win === '09:30' && !f.second && E.nyDay(f.t) < E.nyDay(last().time) - 1 && worked(E.nyDay(f.t), E.nyDay(last().time)) <= 3) add(`First gap of ${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][E.ny(f.t).wd]}`, (f.top + f.bottom) / 2, f.t, paintOf('first', 'box'), 5, [2, 4]);
      if (s.layers.ipda) for (const [k, w] of [['hi', 'high'], ['lo', 'low']]) { const m = new Map(); for (const n of [20, 40, 60]) { const r = L.ipda[n]; if (r) m.set(r[k], [...(m.get(r[k]) || []), n]); } for (const [p, n] of m) add(`${n.length > 2 ? '20, 40 and 60' : n.join(' and ')}-day ${w}`, p, L.ipda[n[0]][`${k}T`], ip, 7, [9, 4], 'far'); }
      if (s.layers.gaps) {
        const box = (q, name) => { if (!q) return; const x0 = Math.max(0, X(iAt(q.t))), y0 = Y(q.top), y1 = Math.max(y0 + 1.5, Y(q.bottom)); if (x0 > s.pw || y1 < PAD.top || y0 > PAD.top + s.ph) return; g.fillStyle = tint(gp, 0.13); g.fillRect(x0, y0, s.pw - x0, y1 - y0); line(x0, crisp((y0 + y1) / 2), s.pw, crisp((y0 + y1) / 2), tint(gp, 0.6), 1, [3, 4]); add(name, q.ce, q.t, gp, 5, [3, 4]); s.hits.push({ x0, y0: y0 - 3, x1: s.pw, y1: y1 + 3, title: name, text: `${money(q.bottom)} to ${money(q.top)}, middle ${money(q.ce)}.` }); };
        box(L.org, 'Opening range gap'); L.ndogs.slice(0, 3).forEach((q, i) => box(q, i ? 'Daily gap' : 'New day gap')); L.nwogs.slice(-2).forEach((q, i, a) => box(q, i === a.length - 1 ? 'New week gap' : 'Weekly gap'));
      }
      if (s.layers.ote && v.ote) { const q = v.ote, x0 = Math.max(0, X(iAt(q.t))), y0 = Math.min(Y(q.a), Y(q.b)), y1 = Math.max(Y(q.a), Y(q.b)); g.fillStyle = tint(ot, 0.14); g.fillRect(x0, y0, s.pw - x0, y1 - y0); add('OTE 0.705', q.mid, q.t, ot, 6, [6, 3]); s.hits.push({ x0, y0, x1: s.pw, y1, title: 'Optimal trade entry', text: `${money(Math.min(q.a, q.b))} to ${money(Math.max(q.a, q.b))}: 62% to 79% back into the last move.` }); }
      if (s.layers.sd && v.sd) for (const q of v.sd.list) add(`Target ${q.k} SD`, q.p, v.sd.t, paintOf('sd', 'line'), q.k === 2 || q.k === 2.5 ? 5 : 2, [2, 4]);
      /* a level of the last months is often outside the picture: then it is written at the edge, with its price */
      for (const up of [true, false]) {
        const l = out.filter((q) => q.more === 'far' && (up ? Y(q.p) < PAD.top - 6 : Y(q.p) > PAD.top + s.ph)).sort((a, b) => (up ? a.p - b.p : b.p - a.p)), rows = []; g.font = FONT(500, s.z);
        for (const q of l) { const t = `${q.name} ${money(q.p)}`, r = rows[rows.length - 1]; if (r && g.measureText(`${r}, ${t} ↑`).width < s.pw * 0.62) rows[rows.length - 1] = `${r}, ${t}`; else rows.push(t); }
        let i = 0; for (const t of rows) { const say = `${up ? '↑' : '↓'} ${t}`, w = g.measureText(say).width + 20, at = () => (up ? PAD.top + 14 + i * 24 : PAD.top + s.ph - 16 - i * 24); while (i < s.ph / 24 - 1 && busy.some((b) => !b.area && !b.sign && b[0] < w && b[1] < at() + 11 && b[3] > at() - 11)) i++; if (i < s.ph / 24 - 1) word(say, 12, at(), { color: ip, chip: true, force: true, hold: 'low' }); i++; }
      }
      out.sort((a, b) => b.pri - a.pri); const used = [], goal = s.layers.liq && v.draw ? v.draw.p : NaN; s.marks = [];
      for (const q of out) {
        const y = crisp(Y(q.p)); if (y < PAD.top - 6 || y > PAD.top + s.ph) continue; const x0 = clamp(X(iAt(q.t)), 0, s.pw - 60);
        if (q.more === 'fig') { line(0, y, s.pw, y, tint(q.col, q.pri === 2 ? 0.5 : 0.3), 1, q.dash); if (!used.some((u) => Math.abs(u - y) < 21) && put(`${q.name} ${money(q.p)}`, `level|${q.name}|${q.p}`, [y], along(14, s.pw - 12), { color: isHued('figures', 'line') ? q.col : c.soft, hold: true })) used.push(y); s.hits.push({ x0: 0, y0: y - 4, x1: s.pw, y1: y + 4, title: q.name, text: `${money(q.p)}. A round price, shown for study.` }); continue; }
        dots(x0, s.pw, y, tint(q.col, 0.55), q.dash); s.marks.push(q);
        /* the name stands where the line begins and outside of the candles: above a high, below a low. With no room there it moves along its line to the first free place */
        if (!used.some((u) => Math.abs(u - y) < 14)) { const d = (/ (low|bottom)$/.test(q.name) ? 1 : -1) * (s.z / 2 + 5); if (put(Math.abs(q.p - goal) < 1e-9 ? `${q.name}, next target` : q.name, `level|${q.name}|${q.p}`, [y + d, y - d], along(x0 + 6, s.pw - 12, true), { color: q.col, hold: true })) { used.push(y); q.said = true; } }
        s.hits.push({ x0, y0: y - 5, x1: s.pw, y1: y + 5, title: q.name, text: money(q.p) });
      }
    }
    function liquidity() {
      const v = s.view; if (!v || !s.layers.liq) return; const once = new Set(), pools = [...v.pools].sort((a, b) => b.w - a.w || a.t - b.t).filter((z) => { const k = `${z.s}|${z.p}`; return !once.has(k) && once.add(k); }); /* yesterday’s high can be last week’s high too: once both are old they are one line */ const px = last().close, near = (a) => a.sort((p, q) => Math.abs(p.p - px) - Math.abs(q.p - px)).slice(0, s.opts.allZones ? 14 : 3), xr = X(s.bars.length - 1) + s.step * 2;
      for (const q of [...near(pools.filter((z) => z.p > px && z.w >= 2)), ...near(pools.filter((z) => z.p < px && z.w >= 2))]) {
        const y = crisp(Y(q.p)), x0 = Math.max(0, X(iAt(q.t))); if (y < PAD.top || y > PAD.top + s.ph || x0 > s.pw) continue; const top = q.s < 0, pc = paintOf('liq', top ? 'up' : 'down'), ph = isHued('liq', top ? 'up' : 'down'); line(x0, y, xr, y, tint(pc, ph ? (q.w >= 3 ? 0.85 : 0.55) : q.w >= 3 ? 0.42 : 0.26), 1);
        const d = (top ? -1 : 1) * (s.z / 2 + 5); const aim = !!v.draw && v.draw.p === q.p && v.draw.s === q.s; if (xr - x0 > 110 && !(s.marks || []).some((z) => z.said && Math.abs(z.p - q.p) < 1e-9)) put(aim ? `${q.name}, next target` : q.name, `pool|${q.name}|${q.t}`, [y + d, y - d], along(x0 + 11, xr), { color: ph ? pc : c.soft, hold: true });
        s.hits.push({ x0, y0: y - 5, x1: xr, y1: y + 5, title: q.name, text: `${money(q.p)}. ${top ? 'Buy stops rest above it.' : 'Sell stops rest below it.'}${aim ? ' It is the nearest old price in the direction of the bigger picture.' : ''}` });
      }
      for (const r of v.raids.slice(-14)) {
        const x = X(iAt(r.t)), y = Y(r.p) + (r.s > 0 ? 13 : -13); if (x < -10 || x > s.pw + 10 || y < PAD.top || y > PAD.top + s.ph) continue; const part = r.s > 0 ? 'down' : 'up', col = isHued('liq', part) ? paintOf('liq', part) : side(r.s);
        const v = r.s > 0 ? 1 : -1, px = Math.max(1, Math.round(1.4 * s.dpr)), at = (Math.round((y - 3.5 * v) * s.dpr) + (px % 2) / 2) / s.dpr; const arm = s.step < 9 ? 6.4 : 8.5; g.save(); g.strokeStyle = col; g.lineWidth = px / s.dpr; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(x - arm, at); g.lineTo(x - 3.4, at); g.lineTo(x, at + 8 * v); g.lineTo(x + 3.4, at); g.lineTo(x + arm, at); g.stroke(); g.restore(); /* a line with a dip: the line is the old high or low, the dip is price that runs through it and comes back */
        s.hits.push({ x0: x - 9, y0: y - 9, x1: x + 9, y1: y + 9, title: `${r.name} swept`, text: `Price ran the stops ${r.s > 0 ? 'below' : 'above'} ${money(r.level)} and closed back.` });
      }
    }
    function shiftLines() {
      const v = s.view; if (!v || !s.layers.mss) return;
      let left = Math.min(9, v.shifts.length); /* nine lines, but only the newest four say their name */
      for (const q of v.shifts.slice(-9)) { left--; const x0 = X(iAt(q.from)), x1 = X(iAt(q.t)), y = crisp(Y(q.p)); if (x1 < 0 || x0 > s.pw || y < PAD.top || y > PAD.top + s.ph) continue; const col = sideOf('mss', q.s), strong = q.type === 'MSS'; line(x0, y, x1, y, tint(col, strong ? 0.95 : 0.5), strong ? 1.6 : 1, strong ? null : [2, 3]); if (left < 4) { const d = (q.s > 0 ? -1 : 1) * (s.z / 2 + 4); put(q.type, `shift|${q.type}|${q.t}`, [y + d, y - d], (w) => [0, 1].flatMap((k) => [[(x0 + x1 - w) / 2, k], [x1 - s.step / 2 - 5 - w, k], [x0 + s.step / 2 + 5, k]]), { color: col, hold: true }); } s.hits.push({ x0: x0 - 3, y0: y - 7, x1: x1 + 3, y1: y + 7, title: strong ? 'Market structure shift' : 'Change in state of delivery', text: `Price closed ${q.s > 0 ? 'above' : 'below'} ${money(q.p)}.` }); }
      if (v.smt) { const q = v.smt, x0 = X(iAt(q.t1)), x1 = X(iAt(q.t2)), o = q.s > 0 ? 10 : -10; if (x1 > 0 && x0 < s.pw) { const sc = isHued('mss', q.s > 0 ? 'up' : 'down') ? sideOf('mss', q.s) : c.mid; line(x0, Y(q.p1) + o, x1, Y(q.p2) + o, sc, 1.6); const m = (Y(q.p1) + Y(q.p2)) / 2; put(`SMT with ${q.name}`, `smt|${q.t2}`, [m + o * 2, m + o * 3.4, m - o * 1.2], (w) => [0, 1, 2].flatMap((k) => [[(x0 + x1 - w) / 2, k], [x1 - w, k], [x0, k]]), { color: sc }); } }
    }

    /* ---------------------------------------------------------- candles */
    /* every edge lies on a whole pixel of the screen, like on TradingView: one pixel of line around the body, one pixel of wick, nothing half tinted. Only while the scale glides the heights may stand between two pixels */
    function candles() {
      const { a, b, step, dpr, theme: th } = s, n = s.bars.length, px = Math.max(1, Math.floor(dpr + 0.01)); let bp = step < 3 ? px : Math.max(px, Math.round((step - Math.max(1.4, step * 0.2)) * dpr)); if (bp > px && (bp - px) % 2) bp--; /* so the wick stands exactly in the middle */
      const zero = Math.round((s.pw - shift()) * dpr), half = (bp - px) / 2, R = s.ease ? (v) => v * dpr : (v) => Math.round(v * dpr), rim = bp >= px * 2 + 2, two = () => [new Path2D(), new Path2D()], wick = two(), edge = two(), body = two();
      for (let i = a; i <= b; i++) {
        const q = s.bars[i], cl = i === n - 1 && s.shown != null ? s.shown : q.close, k = cl >= q.open ? 0 : 1, x = zero + Math.round(i * step * dpr - bp / 2 + 1e-6), y0 = R(Y(Math.max(q.open, cl))), h = Math.max(px, R(Y(Math.min(q.open, cl))) - y0), hi = R(Y(Math.max(q.high, cl))), lo = Math.max(hi + px, R(Y(Math.min(q.low, cl))));
        wick[k].rect(x + half, hi, px, lo - hi); if (step < 3) continue; edge[k].rect(x, y0, bp, h); if (rim && h > px * 2) body[k].rect(x + px, y0 + px, bp - px * 2, h - px * 2);
      }
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); const col = [[th.bullWick, th.bullBody, th.bullBorder], [th.bearWick, th.bearBody, th.bearBorder]];
      for (const k of [0, 1]) { g.fillStyle = col[k][0]; g.fill(wick[k]); g.fillStyle = col[k][2] || col[k][1]; g.fill(edge[k]); if (rim) { g.fillStyle = col[k][1]; g.fill(body[k]); } }
      g.restore();
    }

    /* ---------------------------------------------------------- older candles come from a second source: a thin line shows where it begins */
    function seam() {
      if (!s.seam) return; const x = crisp(X(iAt(s.seam)) - s.step / 2); if (x < 2 || x > s.pw + 200) return; line(x, PAD.top + 4, x, PAD.top + s.ph, c.ink(0.34), 1, [1, 4]); word('Older candles, second source', Math.min(x, s.pw) - 10, PAD.top + s.ph - 16, { align: 'right', color: c.ink(0.72), hold: true });
    }

    /* ---------------------------------------------------------- the expected move: the likely high and low of the next time, and how big the coming candles usually are.
       Every chart looks as far as its free space on the right: 1 minute candles 15 minutes, 5 minute candles an hour, 15 minute candles 4 hours, hour candles 16 hours, day candles 10 days.
       Counted on real candles of gold, Nasdaq, S&P 500, euro and Bitcoin: price ends between the two lines in 78 of 100 cases, each line alone holds in 76 to 80, and of two coming candles the one drawn bigger is bigger in 71.
       Closed times take no room, because the next candles stand side by side as well. Which way price goes is a question for the layer Direction, nothing here points up or down. */
    const SOON = { '1m': '15 min', '2m': '30 min', '3m': '45 min', '5m': 'hour', '10m': '2 hours', '15m': '4 hours', '30m': '8 hours', '45m': '8 hours', '1h': '16 hours', '2h': '24 hours', '3h': '36 hours', '4h': '2 days', '6h': '3 days', '8h': '4 days', '12h': '5 days', '1d': '10 days', '1w': '8 weeks', '1M': '6 months' };
    const BRIEF = { '1m': '15m', '2m': '30m', '3m': '45m', '5m': '1h', '10m': '2h', '15m': '4h', '30m': '8h', '45m': '8h', '1h': '16h', '2h': '24h', '3h': '36h', '4h': '2d', '6h': '3d', '8h': '4d', '12h': '5d', '1d': '10d', '1w': '8w', '1M': '6mo' };
    const STEPS = { '1m': 1, '2m': 2, '3m': 3, '5m': 4, '10m': 8, '15m': 16, '30m': 32, '45m': 32, '1h': 64, '2h': 96, '3h': 144, '4h': 192, '6h': 288, '8h': 384, '12h': 480 }, ROOM = { '1m': 15, '2m': 15, '3m': 15, '5m': 12, '10m': 12, '15m': 16, '30m': 16, '45m': 11, '1h': 16, '2h': 12, '3h': 12, '4h': 12, '6h': 12, '8h': 12, '12h': 10, '1d': 10, '1w': 8, '1M': 6 }; let known = {}; /* quarter hours, and candles */
    function ahead() {
      const q = s.cone, B = s.bars, n = B.length; if (!q || !n) return null; const Q = 9e5, h = q.far ? q.pts.length : STEPS[s.tf], own = !q.far && n > 1 && B[n - 1].time > q.at, from = own ? B[n - 1].time : q.at, price = own ? B[n - 2].close : q.price; if (!h || q.pts.length < h) return null;
      if (known.q === q && known.from === from && known.price === price && known.tf === s.tf && known.n === n) return known.r; const i0 = iAt(from) - 0.5, part = []; let r = null, left = h * Q, v = 0, i = i0, first = 0;
      /* the usual moves, one part after the other: days for the big charts, quarter hours for all others */
      if (q.far) for (const p of q.pts) { const v0 = v; v += p.s * p.s; part.push({ a: i, b: (i += 1 / q.per), v0, v1: v, s: p.s }); left = 0; }
      else for (const p of q.pts) { const a = Math.max(from, p.t - Q), b = Math.min(p.t, a + left); if (b <= a) continue; if (!first) first = a; const v0 = v; v += (p.s * p.s * (b - a)) / Q; part.push({ a: i, b: (i += (b - a) / s.tfMs), v0, v1: v, s: p.s }); left -= b - a; if (left <= 0) break; }
      if (left <= 0 && v > 0) {
        let k = q.k; if (!q.far) { let u = 0; for (let j = 0; j < h; j++) u += q.pts[j].s ** 2; k = q.pts[h - 1].w[1] / Math.sqrt(u); } const w = k * Math.sqrt(v), size = [];
        /* the coming candles, only their size: small candles share their quarter hour, big ones add their quarter hours or days up */
        const V = (x) => { for (const p of part) if (x < p.b) return x > p.a ? p.v0 + ((p.v1 - p.v0) * (x - p.a)) / (p.b - p.a) : p.v0; return v; };
        for (let j = n; j + 0.5 <= i + 0.02; j++) { let z = 0; if (s.tfMs >= Q) z = Math.sqrt(V(j + 0.5) - V(j - 0.5)) * (q.size || 1); else { const m = part.findIndex((p) => j >= p.a && j < p.b), p = part[m]; if (p) { const mid = (p.a + p.b) / 2, o = part[j < mid ? m - 1 : m + 1], f = o ? Math.abs(j - mid) / ((p.b - p.a + o.b - o.a) / 2) : 0; z = (p.s * (1 - f) + (o ? o.s * f : 0)) * Math.sqrt(s.tfMs / Q); } } if (z > 0) size.push([j, z]); }
        r = { i0, i1: i, price, k, part, size, v, hi: price * Math.exp(w), lo: price * Math.exp(-w), shut: !q.far && first > from + Q };
      }
      known = { q, from, price, tf: s.tf, n, r }; return r;
    }
    function range() {
      s.wave = null; const q = s.layers.range && ahead(); if (!q) return; const x0 = X(q.i0), xe = Math.max(X(q.i1), x0 + 40), x1 = Math.min(xe, s.pw); if (x1 - x0 < 20) return;
      const top = PAD.top, base = PAD.top + s.ph, fade = (f, stops) => { const l = g.createLinearGradient(x0, 0, x1, 0); for (const [k, a] of stops) l.addColorStop(k, f(a)); return l; };
      /* where price will probably be: it opens like the root of the time, as every random walk does */
      const path = []; for (const p of q.part) { const xa = X(p.a), xb = X(p.b), n = clamp(Math.ceil((xb - xa) / 5), 1, 16); for (let j = 1; j <= n; j++) { const f = p.v0 ? j / n : (j / n) ** 2; path.push([xa + (xb - xa) * f, p.v0 + (p.v1 - p.v0) * f]); } if (xa > s.pw + 40) break; }
      const edge = (k) => path.map(([x, v]) => [x, Y(q.price * Math.exp(k * q.k * Math.sqrt(v)))]); g.beginPath(); g.moveTo(x0, Y(q.price)); for (const [x, y] of edge(1)) g.lineTo(x, y); for (const [x, y] of edge(-1).reverse()) g.lineTo(x, y); g.closePath(); g.fillStyle = fade((a) => tint(paintOf('range', 'fill'), a), [[0, 0.3], [1, 0.1]]); g.fill();
      const wide = Math.max(1, Math.round(clamp(s.step * 0.32, 1, 7) * s.dpr)) / s.dpr, list = []; let ya = 1e9, yb = -1e9;
      for (const [i, z] of q.size) { const xi = X(i); if (xi > s.pw + s.step) break; const y0 = Y(q.price * Math.exp(0.665 * z)), y1 = Y(q.price * Math.exp(-0.665 * z)); list.push([Math.round((xi - wide / 2) * s.dpr) / s.dpr, y0, Math.max(wide, y1 - y0), 0.64 - 0.4 * clamp((xi - x0) / (xe - x0), 0, 1)]); ya = Math.min(ya, y0); yb = Math.max(yb, y1); }
      if (list.length) s.wave = { x: x0, y0: ya, y1: yb, list, wide };
      /* the two prices. A line outside of the picture leaves its price at the edge */
      const say = `, ${q.shut ? 'first' : 'next'} ${SOON[s.tf]}`, xt = Math.min(xe + 4, s.pw - 6), one = Math.max(1, Math.round(s.dpr)) / s.dpr, o = { align: 'right', color: isHued('range', 'fill') ? paintOf('range', 'fill') : c.ink(0.88), hold: true, plate: true };
      /* long words, or short ones where the long ones would stand on candles */
      const bare = (t, y) => { g.font = FONT(c.light ? 500 : 400, s.z); const a = xt - g.measureText(t).width - 4; if (a < 2) return false; for (let i = Math.min(s.bars.length - 1, Math.ceil(I(xt))); i >= 0 && X(i) > a - s.step / 2; i--) if (Y(s.bars[i].high) < y + 9 && Y(s.bars[i].low) > y - 9) return false; return true; };
      for (const [name, p, k] of [['Likely high', q.hi, -1], ['Likely low', q.lo, 1]]) {
        const y = Y(p), long = `${name} ${money(p)}${say}`, all = [long, `${name} ${money(p)}, ${BRIEF[s.tf]}`, `${k < 0 ? 'High' : 'Low'} ${money(p)}`], pick = (v) => all.find((t) => bare(t, v)) || all[2], write = (l, sign = '') => { for (const v of l) for (const t of all.slice(all.indexOf(pick(v)))) if (word(sign + t, xt, v, o)) return; for (const v of l) if (word(sign + all[2], xt, v, { ...o, over: true })) return; }; if (k < 0 ? y < top - 4 : y > base - 3) { write([k < 0 ? top + 17 : base - 13], k < 0 ? '↑ ' : '↓ '); continue; }
        const y0 = Math.round(y * s.dpr) / s.dpr; g.fillStyle = fade((a) => (isHued('range', 'fill') ? tint(paintOf('range', 'fill'), a) : c.ink(a)), [[0, 0], [0.35, 0.12], [1, 0.9]]); g.fillRect(x0, y0, x1 - x0, one); const free = (v) => v > top + 5 && v < base - 11, two = [y + k * 12, y - k * 12].filter(free); if (two.length > 1 && turned(k, two)) two.reverse(); write(two);
      }
    }
    /* the sizes stand on top of the zones, but under the candles. They step back while the direction is on */
    function pulse() { const w = s.wave; if (!w || !w.list) return; for (const [x, y, h, a] of w.list) { g.fillStyle = isHued('range', 'fill') ? tint(paintOf('range', 'fill'), a * (s.fan ? 0.4 : 1)) : c.ink(a * (s.fan ? 0.4 : 1)); g.beginPath(); g.roundRect(x, y, w.wide, h, w.wide / 2); g.fill(); } }
    /* ---------------------------------------------------------- direction: the way price really took after the 30 moments of the past that looked most like this one (moments.js).
       Every thread is one of them, placed at the newest finished candle and measured in the moves that are usual now. The strong line is their middle. The words at the top say how many went up and how often that was right */
    function fan() {
      s.fan = null; const q = s.way, n = s.bars.length; if (!s.layers.way || !q || !q.ways) { s.way0 = 0; return; } const b = q.since ? find(q.since) : q.open ? n - 2 : n - 1; if (b < 0) return; const x0 = X(b + 0.5); if (x0 > s.pw - 10) return;
      const m = ahead(), p0 = s.bars[b].close, u = m ? clamp(Math.sqrt(m.v / (m.i1 - m.i0)), q.usual * 0.4, q.usual * 3) : q.usual, line = (w) => [[x0, Y(p0)], ...Array.from(w, (v, h) => [X(b + 1.5 + h), Y(p0 * Math.exp(v * u))])], end = (w) => w[w.length - 1], l = q.ways.map((w) => [line(w), end(w)]), y = l.map(([w]) => end(w)[1]).sort((a, d) => a - d);
      s.fan = { x0, x1: X(b + 0.5 + q.ahead), l, mid: line(q.mid) }; const w = s.wave || { x: x0, y0: 1e9, y1: -1e9 }; s.wave = { ...w, x: Math.min(w.x, x0), y0: Math.min(w.y0, y[4]), y1: Math.max(w.y1, y[y.length - 5]) };
    }
    function way() {
      const f = s.fan; if (!f) return; const t = performance.now(); if (!s.way0) s.way0 = t; const k = calm.matches ? 1 : clamp((t - s.way0) / 900, 0, 1), go = 1 - (1 - k) ** 3; if (k < 1) want();
      const run = (l) => { g.beginPath(); l.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }; g.save(); g.beginPath(); g.rect(f.x0 - 6, PAD.top - 2, (f.x1 - f.x0 + 14) * go, s.ph + 2); g.clip(); g.lineJoin = g.lineCap = 'round';
      g.lineWidth = 1; for (const [l, e] of f.l) { g.strokeStyle = tint(e > 0 ? s.theme.bullWick : s.theme.bearWick, 0.34); run(l); }
      g.strokeStyle = c.halo; g.lineWidth = 5; run(f.mid); g.strokeStyle = paintOf('way', 'line'); g.lineWidth = 2; run(f.mid); g.restore();
      if (k === 1 || go > 0.98) { const [x, y] = f.mid[f.mid.length - 1]; if (x > s.pw - 3 || y < PAD.top - 2 || y > PAD.top + s.ph) return; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fillStyle = s.theme.bg; g.fill(); g.lineWidth = 2; g.strokeStyle = paintOf('way', 'line'); g.stroke(); }
    }

    /* ---------------------------------------------------------- signals, trades, order lines */
    const box = (x0, x1, p0, p1, col, a) => { const y0 = whole(Y(p0)), y1 = whole(Y(p1)); x0 = Math.round(x0 * s.dpr) / s.dpr; x1 = Math.round(x1 * s.dpr) / s.dpr; g.fillStyle = tint(col, a); g.fillRect(x0, Math.min(y0, y1), x1 - x0, Math.max(1, Math.abs(y1 - y0))); };
    function signals() {
      if (!s.layers.signals) return; const now = s.view && s.view.signal && !follows(s.view.signal) ? s.view.signal : null;
      for (const q of s.signals) {
        const i = iAt(q.barTime), x = X(i), k = Math.round(i), b = s.bars[k]; if (x < -20 || x > s.pw + 20 || !b || i < -0.5) continue; const up = q.side === 'BULL', col = paintOf('signals', up ? 'up' : 'down'), y = up ? Y(b.low) + 24 : Y(b.high) - 24, d = up ? 1 : -1;
        g.fillStyle = col; g.beginPath(); g.moveTo(x, y - 9 * d); g.lineTo(x - 7, y + 2 * d); g.lineTo(x + 7, y + 2 * d); g.closePath(); g.fill(); g.fillRect(x - 2, y + 2 * d - (up ? 0 : 6), 4, 6);
        const end = q.st === 'DONE' ? `${q.r >= 0 ? '+' : '−'}${Math.abs(q.r).toFixed(1)}R` : q.st === 'MISSED' ? 'missed' : q.st === 'EXPIRED' ? 'expired' : q.st === 'FILLED' ? 'running' : 'waiting'; if (s.step > 3.4) put(end, `sign|${q.barTime}|${q.side}`, [y + 18 * d, y, y + 34 * d], (w) => [[x - w / 2, 0], [x + 14, 1], [x - 14 - w, 1], [x - w / 2, 2]], { color: q.st === 'DONE' ? paintOf('signals', q.r >= 0 ? 'up' : 'down') : c.soft, hold: true });
        s.hits.push({ x0: x - 11, y0: y - 13, x1: x + 11, y1: y + 13, title: `Study signal: ${up ? 'buy' : 'sell'}, ${q.model}`, text: `Entry ${money(q.entry)}, stop ${money(q.sl)}, target ${money(q.tp1)}. ${q.st === 'DONE' ? `Result ${end}.` : `Now: ${end}.`}` });
      }
      if (now) { const x0 = X(iAt(now.time)), x1 = Math.min(s.pw - 2, X(s.bars.length - 1) + s.step * 9); const SU = paintOf('signals', 'up'), SD = paintOf('signals', 'down'); box(x0, x1, now.entry, now.sl, SD, 0.13); box(x0, x1, now.entry, now.tp1, SU, 0.11); for (const [p, t, col] of [[now.entry, 'Entry', c.ink(0.95)], [now.sl, 'Stop', SD], [now.tp1, 'Target 1', SU], [now.tp2, 'Target 2', SU]]) { const y = crisp(Y(p)); if (y < PAD.top + 4) continue; /* there stand the tools */ line(x0, y, x1, y, col, 1.4, t === 'Target 2' ? [5, 4] : null); if (!(s.book && s.book.words.some((z) => Math.abs(z.y - y) < s.z + 11))) word(priced(t, p), x1 - 12, y, { align: 'right', color: col, chip: true, force: t !== 'Target 2' }); } }
    }
    /* ---------------------------------------------------------- your trades
       A finished trade keeps its box. One that waits or runs looks like the plan it came from: its lines go on to the price scale, where a small plate carries each price.
       Nothing of it hides behind a zone. A word that would stand on another one is left out, the line and the plate still tell it. Is an order above or below the picture, a sign at the edge says where, and a click brings it in */
    const alive = (t) => !t.closedAt && t.status !== 'CANCELLED', follows = (q) => s.layers.blueprint && s.trades.some((t) => alive(t) && (t.signalId === q.id || (t.side === q.side && Math.abs(t.entry - q.entry) < 0.6 * 10 ** -(s.digits ?? 2)))); /* a signal that is on the account already is drawn once, as the order */
    function plan() {
      const l = s.layers.blueprint ? s.trades.filter(alive) : []; if (!l.length) return null; const base = PAD.top + s.ph, now = Y(s.shown ?? last().close), h = s.live && s.now ? 44 : 28, top = clamp(now - 14, PAD.top - 14, base - h), all = [], near = (q) => q.y > PAD.top - 3 && q.y < base - 1;
      for (const t of l) {
        const wait = t.status === 'WAITING', up = t.side === 'BULL', won = (t.pnl || 0) >= 0, fee = t.entry * (t.cost || 0), risk = Math.abs(t.entry - (t.initSL ?? t.sl)) + fee || 1e-9, both = !t.partialTaken && t.tp2 != null && t.tp2 !== t.tp, pays = (p) => { const v = ((up ? 1 : -1) * (p - t.entry) - fee) / risk; return `${v < -0.05 ? '−' : ''}${Math.abs(v).toFixed(1)}R`; }; /* after fees, like in the order form */
        const add = (rank, k, p, name, col, more = '') => all.push({ rank, k, p, name, col, more, t, wait, y: Y(p) }), goal = t.partialTaken ? t.tp2 : t.tp; add(0, 'entry', t.entry, wait ? `Waiting to ${up ? 'buy' : 'sell'}` : `${up ? 'Buy' : 'Sell'}${!s.opts.showTradePnl ? '' : t.say ? ` ${t.say}` : ` ${won ? '+' : '−'}$${Math.abs(t.pnl || 0).toFixed(2)}`}`, wait ? c.ink(1) : won ? c.up : c.down); add(1, 'sl', t.sl, 'Stop', c.down);
        if (!t.plain && goal != null && !(t.own && t.partialTaken)) { add(2, 'tp', goal, t.own ? 'Half out' : both ? 'Target 1' : 'Target', c.up, pays(goal)); if (both) add(3, 'tp2', t.tp2, 'Target 2', c.up, pays(t.tp2)); }
      }
      all.sort((a, b) => a.rank - b.rank);
      /* the plates on the scale begin at the live price and go outwards. One that would have to move too far away from its line is left out, then the word carries the price */
      for (const k of [1, -1]) { let at = k > 0 ? top + h + 2 : top - 2, was = null; for (const q of all.filter((z) => near(z) && (z.y >= now ? 1 : -1) === k).sort((a, b) => k * (a.y - b.y) || a.rank - b.rank)) { const y = k > 0 ? Math.max(q.y, at + 11) : Math.min(q.y, at - 11); if (was && Math.abs(was.y - q.y) < 1) continue; if (Math.abs(y - q.y) > 30 || y > base - 11 || y < PAD.top - 12 || (!q.wait && q.k === 'entry' && Math.abs(y - q.y) > 1)) continue; q.at = y; at = y + k * 13; was = q; } }
      const words = [], used = s.draft ? Object.values(draftWords()) : [], n = { 1: 0, '-1': 0 }, room = (y) => !used.some((v) => Math.abs(v - y) < s.z + 11); g.font = FONT(500, s.z); const put2 = (q, y, text, over = 0) => { used.push(y); words.push({ q, y, text, over, w: g.measureText(text).width }); };
      for (const q of all) if (q.k === 'entry' && !near(q)) { const k = q.y > PAD.top ? 1 : -1; if (n[k]++ > 2) continue; let y = k > 0 ? base - 17 : PAD.top + 14; for (let j = 0; j < 9 && !room(y); j++) y -= k * 14; if (room(y)) put2(q, y, `\u2003\u2002${q.name}${q.wait || !s.opts.showTradePnl ? ` ${money(q.p)}` : ''}`, k); }
      for (const q of all) if (near(q)) { const y = clamp(q.y, PAD.top + 2, base - s.z / 2 - 6); if (room(y)) put2(q, y, `${q.at == null && (q.wait || q.k !== 'entry') ? priced(q.name, q.p) : q.name}${q.more ? `\u2002${q.more}` : ''}`); }
      return { all, words, plan: s.draft ? Object.values(draftWords()) : [] };
    }
    /* the coloured fields, under the candles */
    function trades() {
      if (!s.layers.blueprint) return; const n = s.bars.length;
      for (const t of s.trades) {
        if (t.status === 'CANCELLED' || (t.closedAt && !s.opts.showClosedTrades)) continue; const on2 = alive(t), wait = t.status === 'WAITING', x0 = wait ? Math.min(X(n - 1) + s.step, s.pw - 96) : X(iAt(t.openedAt)), x1 = t.closedAt ? Math.max(x0 + 8, X(iAt(t.closedAt))) : wait ? s.pw : Math.min(s.pw - 2, Math.max(x0 + 60, X(n - 1) + s.step * 7)); if (x1 < 0 || x0 > s.pw) continue;
        const goal = t.partialTaken ? t.tp2 : t.tp, k = on2 ? 1 : 0.6, up = t.side === 'BULL', won = (t.pnl || 0) >= 0; box(x0, x1, t.entry, t.initSL ?? t.sl, c.down, 0.12 * k); if (!t.plain && goal != null) box(x0, x1, t.entry, goal, c.up, 0.12 * k); if (on2) continue;
        line(x0, crisp(Y(t.entry)), x1, crisp(Y(t.entry)), c.ink(0.9 * k), 1.4); if (t.exitPrice) { line(x0, Y(t.entry), x1, Y(t.exitPrice), tint(won ? c.up : c.down, 0.9), 1.4, [3, 3]); g.fillStyle = won ? c.up : c.down; g.beginPath(); g.arc(x1, Y(t.exitPrice), 3.4, 0, 7); g.fill(); }
        const cash = !s.opts.showTradePnl ? '' : t.say ? ` ${t.say}` : ` ${won ? '+' : '−'}$${Math.abs(t.pnl || 0).toFixed(2)}`, said = word(`${up ? 'Buy' : 'Sell'}${cash}`, Math.max(12, x0 + 10), Y(t.entry) + (up ? 15 : -15), { color: won ? c.up : c.down, hold: true, most: s.pw - 12, at: Y(t.entry) });
        const spot = (a, b, e, f) => s.hits.push({ x0: a, y0: b, x1: e, y1: f, trade: t.id, title: `${t.ict || t.mode === 'ICT' ? 'ICT plan,' : 'Demo'} ${up ? 'buy' : 'sell'}`, text: 'Click to see why it was made, and why the stop and the target are there.' }); if (said) spot(...said); if (t.exitPrice) spot(x1 - 10, Y(t.exitPrice) - 10, x1 + 10, Y(t.exitPrice) + 10);
      }
    }
    /* a line stops in front of a word and goes on behind it */
    function around(x0, x1, y, col, w, dash) {
      const l = busy.filter((b) => !b.sign && !b.area && b[2] < s.pw - 1 && y > b[1] + 2 && y < b[3] - 2 && b[2] > x0 && b[0] < x1).sort((a, b) => a[0] - b[0]); let x = x0;
      for (const b of l) { if (b[0] + 3 > x) line(x, y, b[0] + 3, y, col, w, dash); x = Math.max(x, b[2] - 3); } if (x < x1) line(x, y, x1, y, col, w, dash);
    }
    /* how long an order waits. A practice day does not tell its date */
    const lasts = (t) => { const d = Math.round((t.expires - t.placedAt) / DAY); return !s.blind ? `until ${Clock.full(t.expires, s.opts)}` : d > 0 ? `${d} day${d > 1 ? 's' : ''}` : `until ${Clock.time(t.expires, s.opts)}`; };
    /* the lines and the words, above everything else */
    function orders() {
      const o = s.book; if (!o) return; const base = PAD.top + s.ph, from = draftX(), tells = (t) => { const wait = t.status === 'WAITING', goal = t.plain ? null : t.partialTaken ? t.tp2 : t.tp; return { title: `${wait ? 'Waiting to' : t.ict || t.mode === 'ICT' ? 'ICT plan,' : 'Demo'} ${t.side === 'BULL' ? 'buy' : 'sell'}${t.lots ? ` ${t.lots.toFixed(2)} lots` : ''}`, text: `${wait ? 'At' : 'From'} ${money(t.entry)}, stop ${money(t.sl)}${goal == null ? '' : t.own ? (t.partialTaken ? ', half is out' : `, half out at ${money(goal)}`) : `, target ${money(goal)}`}${wait && t.expires ? `, waits ${lasts(t)}` : ''}.` }; };
      for (const q of o.all) { if (q.y < PAD.top - 24 || q.y > base) continue; const y = crisp(q.y), x0 = q.wait ? from : clamp(X(iAt(q.t.openedAt)), -4, from), first = q.k === 'entry'; if (first && q.wait && from > 40) around(0, from - 8, y, c.ink(0.3), 1, [2, 6]); around(x0, s.pw, y, first ? c.ink(0.95) : q.col, 1.4, q.k === 'tp2' || (first && q.wait) ? [5, 4] : null); s.hits.push({ x0, y0: y - 5, x1: s.pw, y1: y + 5, ...tells(q.t) }); }
      for (const z of o.words) {
        const b = word(z.text, s.pw - 12, z.y, { align: 'right', color: z.q.col, chip: true, force: true, hold: true, id: `order|${z.q.t.id}|${z.q.k}${z.over}` }); if (!b) continue; const t = tells(z.q.t); s.hits.push({ x0: b[0], y0: b[1], x1: b[2], y1: b[3], trade: z.q.t.id, far: z.over, title: t.title, text: `${t.text} ${z.over ? 'Click to bring it into the picture.' : 'Click to see why.'}` });
        if (z.over) { const x = b[0] + 16, y = z.y, k = z.over; tags.push(() => { g.strokeStyle = z.q.col; g.lineWidth = 1.6; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x - 4.5, y - 2.4 * k); g.lineTo(x, y + 2.4 * k); g.lineTo(x + 4.5, y - 2.4 * k); g.stroke(); g.lineCap = 'butt'; g.lineJoin = 'miter'; }); }
      }
    }
    /* the prices of an order on the scale: thin frames, so the live price stays the strongest */
    function plates() {
      if (!s.book) return; const d = s.dpr, on1 = (v) => Math.round(v * d) / d, e = Math.max(1, Math.round(d)) / d, x = on1(s.pw + 4), wide = on1(s.w - s.pw - 9), h = on1(22); g.font = FONT(c.light ? 600 : 500, s.z); g.textAlign = 'center'; g.textBaseline = 'middle';
      for (const q of s.book.all) if (q.at != null) { const y = on1(q.at - 11), col = q.k === 'entry' ? c.ink(1) : q.col; g.fillStyle = s.theme.bg; g.strokeStyle = q.k === 'entry' ? c.ink(0.62) : q.col; g.lineWidth = e; g.beginPath(); g.roundRect(x + e / 2, y + e / 2, wide - e, h - e, s.look === 'mono' ? 3 : 6); g.fill(); g.stroke(); g.fillStyle = col; print(money(q.p), x + wide / 2, y + h / 2 + 1); } g.textAlign = 'left';
    }
    const ORDER = [['tp2', 'Target 2', 'up'], ['tp', 'Target 1', 'up'], ['sl', 'Stop', 'down'], ['entry', 'Entry', 'ink']];
    const draftX = () => clamp(X(s.bars.length - 1) - s.step * 10, 10, s.pw - 200);
    const seen = (k) => s.draft[k] != null && (Y(s.draft[k]) >= PAD.top + 4 || s.hot === k);
    function draftWords() {
      const l = ORDER.map(([k], i) => ({ k, i })).filter((q) => seen(q.k)).map((q) => ({ ...q, at: Y(s.draft[q.k]) })).sort((a, b) => a.at - b.at || (s.draft.side === 'BEAR' ? b.i - a.i : a.i - b.i)), gap = s.z + 12, groups = [];
      for (const q of l) { let z = { list: [q], top: q.at }; for (let p = groups[groups.length - 1]; p && z.top < p.top + p.list.length * gap; p = groups[groups.length - 1]) { groups.pop(); const list = [...p.list, ...z.list]; z = { list, top: list.reduce((a, x, i) => a + x.at - i * gap, 0) / list.length }; } groups.push(z); }
      const at = groups.flatMap((z) => z.list.map((q, i) => z.top + i * gap)), n = l.length; for (let i = n - 1; i >= 0; i--) at[i] = Math.min(at[i], Math.max(l[i].at, PAD.top + s.ph - 14), i < n - 1 ? at[i + 1] - gap : Infinity);
      for (let i = 0; i < n; i++) at[i] = Math.max(at[i], Math.min(l[i].at, PAD.top + 15), i ? at[i - 1] + gap : -Infinity); return Object.fromEntries(l.map((q, i) => [q.k, at[i]]));
    }
    function orderLines() {
      const d = s.draft; if (!d) return; const x0 = draftX(), x1 = s.pw, fee = d.fee || 0, risk = Math.abs(d.entry - d.sl) + fee || 1e-9, one = d.tp2 == null, up = d.side === 'BEAR' ? -1 : 1, pays = (k) => { const v = k === 'sl' ? 1 : (up * (d[k] - d.entry) - fee) / risk; return `${v < -0.05 ? '−' : ''}${Math.abs(v).toFixed(1)}R`; }; /* after fees, like in the ledger */ box(x0, x1, d.entry, d.sl, c.down, 0.16); box(x0, x1, d.entry, d.tp, c.up, 0.13);
      const at = draftWords(); for (const [k, name, col] of ORDER) { if (!seen(k)) continue; const y = crisp(Y(d[k])), color = col === 'ink' ? c.ink(1) : c[col], hot = s.hot === k; line(x0, y, x1, y, color, hot ? 2.6 : 1.6); const r = k === 'entry' || Math.abs(d.entry - d.sl) < Math.abs(d.entry) * 1e-6 ? '' : `\u2002${pays(k)}`; g.fillStyle = color; g.beginPath(); g.roundRect(x0 - 6, y - 11, 12, 22, 6); g.fill(); g.fillStyle = c.light ? '#fff' : '#17181c'; g.fillRect(x0 - 2, y - 4, 1.3, 8); g.fillRect(x0 + 0.8, y - 4, 1.3, 8); word(`${priced(one && k === 'tp' ? 'Target' : name, d[k])}${r}`, x0 + 18, Math.abs(at[k] - y) < 1 ? y : at[k], { color, chip: true, force: true }); }
    }
    const tradeAt = (p) => { if (s.tool === 'cross') for (let k = s.hits.length - 1; k >= 0; k--) { const q = s.hits[k]; if (q.trade && p.x >= q.x0 && p.x <= q.x1 && p.y >= q.y0 && p.y <= q.y1) return q; } return null; }; /* the topmost one, like the words at the pointer */
    const newsAt = (p) => { const h = on.told && s.tool === 'cross' && nearNews(p.x, p.y, 14); return h && on.told(h.news) ? h.news : 0; };
    function draftAt(p) { const d = s.draft; if (!d || p.x < draftX() - 10) return null; let best = null, m = 9; const x = p.x - draftX(); if (x > 14 && x < 170) { const at = draftWords(); for (const [k] of ORDER) if (at[k] != null && Math.abs(at[k] - p.y) < 11) return k; } for (const [k] of ORDER) if (d[k] != null) { const q = Math.abs(Y(d[k]) - p.y); if (q < m) { m = q; best = k; } } return best; }

    /* ---------------------------------------------------------- your own drawings */
    function mine() {
      if (!s.id) return []; const l = book[s.id] || (book[s.id] = []);
      /* drawings of the old version were pinned to a candle number of a 220 candle chart */
      if (s.bars.length > 50) for (const d of l) for (const k of ['p1', 'p2']) if (d[k] && d[k].t == null) d[k] = { t: tAt(s.bars.length - 220 + (+d[k].idx || 0)), price: d[k].price };
      return l;
    }
    const keep = () => { write('ict_v3_drawings', book); on.drawings && on.drawings({ undo: !!(undos[s.id] || []).length, redo: !!(redos[s.id] || []).length, count: mine().length, sel: s.sel != null }); };
    const mark = () => { (undos[s.id] = undos[s.id] || []).push(JSON.stringify(mine())); if (undos[s.id].length > 60) undos[s.id].shift(); redos[s.id] = []; };
    const PX = (q) => [X(iAt(q.t)), Y(q.price)];
    function drawings() {
      const list = mine(), all = s.pend ? [...list, s.pend] : list;
      all.forEach((d, n) => {
        const on2 = n === s.sel, col = on2 ? c.pick : c.own;
        if (d.type === 'hline') { const y = crisp(Y(d.price)); if (y < PAD.top || y > PAD.top + s.ph) return; line(0, y, s.pw, y, col, on2 ? 2 : 1.4); word(money(d.price), 14, y - 12, { color: col }); return; }
        const [x0, y0] = PX(d.p1), [x1, y1] = PX(d.p2);
        if (d.type === 'trendline') line(x0, y0, x1, y1, col, on2 ? 2.4 : 1.7);
        else if (d.type === 'rect') { g.fillStyle = tint(c.own, 0.11); g.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)); g.strokeStyle = col; g.lineWidth = on2 ? 2 : 1.2; g.strokeRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)); }
        else if (d.type === 'fib') { const xl = Math.min(x0, x1), xr = Math.max(x0, x1, xl + 90), at = (k) => d.p2.price + (d.p1.price - d.p2.price) * k; g.fillStyle = tint(c.mid, 0.13); g.fillRect(xl, Math.min(Y(at(0.62)), Y(at(0.79))), xr - xl, Math.abs(Y(at(0.62)) - Y(at(0.79)))); line(x0, y0, x1, y1, tint(c.mid, 0.5), 1, [3, 3]); for (const [k, t] of FIB) { const y = crisp(Y(at(k))); line(xl, y, xr, y, k === 0.705 ? c.mid : tint(c.mid, 0.6), k === 0.705 ? 1.6 : 1); if (xr > 0 && xl < s.pw) word(`${t}  ${money(at(k))}`, xr + 8, y, { color: c.mid, force: k === 0.705, most: s.pw - 8, hold: true }); } }
        else if (d.type === 'ruler') { const up = d.p2.price >= d.p1.price, k = up ? c.up : c.down, bars = Math.round(iAt(d.p2.t) - iAt(d.p1.t)), diff = d.p2.price - d.p1.price; g.fillStyle = tint(k, 0.12); g.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)); line((x0 + x1) / 2, y0, (x0 + x1) / 2, y1, k, 1.6); if (Math.max(x0, x1) > 0 && Math.min(x0, x1) < s.pw) word(`${up ? '+' : '−'}${money(Math.abs(diff))}  ${up ? '+' : '−'}${Math.abs((100 * diff) / d.p1.price).toFixed(2)}%  ${Math.abs(bars)} candle${Math.abs(bars) === 1 ? '' : 's'}`, (x0 + x1) / 2, y1 + (up ? -16 : 16), { align: 'center', color: k, chip: true, force: true, at: y1, most: s.pw - 12, hold: true }); }
        if (on2) for (const [x, y] of [[x0, y0], [x1, y1]]) { g.fillStyle = s.theme.bg; g.strokeStyle = c.pick; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); g.stroke(); }
      });
    }
    const far = (px, py, x0, y0, x1, y1) => { const dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy, k = l ? clamp(((px - x0) * dx + (py - y0) * dy) / l, 0, 1) : 0; return Math.hypot(px - x0 - k * dx, py - y0 - k * dy); };
    function drawingAt(p) {
      const l = mine(); for (let n = l.length - 1; n >= 0; n--) {
        const d = l[n]; if (d.type === 'hline') { if (Math.abs(Y(d.price) - p.y) < 7) return { n, part: 'all' }; continue; } const [x0, y0] = PX(d.p1), [x1, y1] = PX(d.p2);
        if (Math.hypot(p.x - x0, p.y - y0) < 10) return { n, part: 'p1' }; if (Math.hypot(p.x - x1, p.y - y1) < 10) return { n, part: 'p2' };
        const hit = d.type === 'rect' || d.type === 'ruler' ? Math.min(far(p.x, p.y, x0, y0, x1, y0), far(p.x, p.y, x1, y0, x1, y1), far(p.x, p.y, x1, y1, x0, y1), far(p.x, p.y, x0, y1, x0, y0)) : far(p.x, p.y, x0, y0, x1, y1); if (hit < 7) return { n, part: 'all' };
      }
      return null;
    }
    /* points jump to the nearest open, high, low or close */
    function pin(p) { const i = Math.round(I(p.x)), b = s.bars[i]; let price = P(p.y); if (b) { let m = 10; for (const v of [b.open, b.high, b.low, b.close]) { const q = Math.abs(Y(v) - p.y); if (q < m) { m = q; price = v; } } } return { t: tAt(b ? i : I(p.x)), price }; }

    /* ---------------------------------------------------------- news, live price, crosshair */
    function news() {
      if (!s.layers.news || s.tfMs > HOUR || !s.bars.length) return; const y = PAD.top + s.ph, t0 = tAt(I(0)), t1 = tAt(I(s.pw));
      for (const big of [false, true]) for (const e of s.events) { if (e.allDay || e.ts < t0 || e.ts > t1 || (e.impact === 'HIGH') !== big) continue; const x = crisp(X(iAt(e.ts)) - s.step / 2), hi = e.impact === 'HIGH'; if (hi) line(x, PAD.top + 8, x, y, tint(paintOf('news', 'big'), 0.5), 1, [2, 4]); const gem = (r, k) => { g.fillStyle = k; g.beginPath(); g.moveTo(x, y + 2.5 - r); g.lineTo(x + r, y + 2.5); g.lineTo(x, y + 2.5 + r); g.lineTo(x - r, y + 2.5); g.fill(); }; gem(8.5, s.theme.bg); gem(6, s.theme.bg); gem(6, hi ? paintOf('news', 'big') : tint(paintOf('news', 'big'), 0.6)); s.hits.push({ x0: x - 9, y0: y - 8, x1: x + 9, y1: y + PAD.ribbon, title: e.title, news: e.ts, big: hi, get text() { const did = !s.blind && on.did && on.did(e.ts), over = s.now && e.ts < s.now(); if (did && did.startsWith('After')) return did; /* the time stands on the plate below, so the answer has room */ return `${s.blind ? '' : Clock.full(e.ts, s.opts) + '. '}${did || (hi ? `Big news${over ? '' : ': stand aside around it'}.` : 'Medium news.')}`; } }); }
    }
    /* a small plate on the price scale: the live price and the time this candle has left, or the crosshair */
    function tag(y, text, fill, ink, sub) {
      const { w, pw } = s, h = sub ? 44 : 28, y0 = clamp(y - 14, PAD.top - 14, PAD.top + s.ph - h), x = pw + 4, wide = w - pw - 9, mid = x + wide / 2; g.fillStyle = fill; if (Array.isArray(fill)) { const q = g.createLinearGradient(0, y0, 0, y0 + h); q.addColorStop(0, fill[0]); q.addColorStop(1, fill[1]); g.fillStyle = q; }
      g.beginPath(); g.roundRect(x, y0, wide, h, s.look === 'mono' ? 3 : 6); g.fill();
      g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = FONT(c.light ? 600 : 500, s.z + 0.5); print(text, mid, y0 + 15); if (sub) { g.font = FONT(400, 13); g.globalAlpha = 0.86; print(sub, mid, y0 + 32); g.globalAlpha = 1; } g.textAlign = 'left';
    }
    function price(under) { /* first the dotted line, under the names; at the end the plate on the scale */
      const b = last(), p = s.shown ?? b.close, y = Y(p), col = Array.isArray(c.tag) ? c.tag[0] : c.tag; if (under) { if (s.opts.showPriceLine) dots(0, s.pw, crisp(y), tint(col, 0.85), c.light ? [1, 4] : [1, 3]); return; }
      const left = s.live && s.now ? F.endOf(b.time, s.tfMs) - s.now() : 0, m = Math.floor(left / MIN), sec = Math.floor((left % MIN) / 1000), sub = left > 0 ? (m >= 2880 ? `${Math.floor(m / 1440)} days` : m >= 60 ? `${Math.floor(m / 60)}:${two(m % 60)}:${two(sec)}` : `${two(m)}:${two(sec)}`) : null; tag(y, money(b.close), c.tag, c.tagInk || '#fff', sub);
    }
    function cross() {
      const { mx, my, w, h, pw } = s; if (moving()) return; if (mx < 0 || mx > pw || my < PAD.top - 24 || my > PAD.top + s.ph + PAD.ribbon) return; const i = Math.round(I(mx)), x = crisp(X(i)); if (s.opts.showCrosshair && my <= PAD.top + s.ph) { line(x, PAD.top - 10, x, PAD.top + s.ph, c.ink(0.38)); line(0, crisp(my), pw, crisp(my), c.ink(0.38)); tag(my, money(P(my)), c.hold, c.holdInk); }
      const t = tAt(i), text = s.blind ? Clock.time(t, s.opts) : Clock.stamp(t, s.opts, s.tfMs); g.font = FONT(500, s.z); const tw = g.measureText(text).width + 24, tx = clamp(x - tw / 2, 4, pw - tw - 4); g.fillStyle = c.hold; g.beginPath(); g.roundRect(tx, h - PAD.time + 1, tw, PAD.time - 3, s.look === 'mono' ? 3 : 6); g.fill(); g.fillStyle = c.holdInk; g.textBaseline = 'middle'; g.textAlign = 'left'; print(text, tx + 12, h - PAD.time / 2 + 0.5);
    }
    function nearNews(x, y, reach) { let best = null, far = reach; for (const q of s.hits) if (q.news && y >= q.y0 - 4 && y <= q.y1) { const d = Math.abs((q.x0 + q.x1) / 2 - x); if (d < far - 0.01 || (best && q.big && !best.big && d < far + 0.01)) { far = d; best = q; } } return best; }
    function tell() { if (!on.hover || moving()) return; const { mx, my } = s, n = s.bars.length; if (!n) return; const inside = mx >= 0 && mx <= s.pw && my >= 0, i = inside ? clamp(Math.round(I(mx)), 0, n - 1) : n - 1; let hit = null; if (inside && (!act || act.type === 'cross')) for (let k = s.hits.length - 1; k >= 0; k--) { const q = s.hits[k]; if (mx >= q.x0 && mx <= q.x1 && my >= q.y0 && my <= q.y1) { hit = q; break; } } if (hit && hit.news) hit = nearNews(mx, my, 14) || hit; on.hover({ bar: s.bars[i], prev: s.bars[i - 1], live: i === n - 1, hit, x: mx, y: my }); }

    /* ---------------------------------------------------------- one frame */
    function draw() {
      for (let i = 0; i < 6; i++) g.restore(); /* did an error stop the picture before, its cut-off area is forgotten here */
      raf = 0; if (!s.w) return; const jumped = s.snap; g.setTransform(s.dpr, 0, 0, s.dpr, 0, 0); look(); g.font = FONT(c.light ? 600 : 500, s.z + 0.5);
      /* the price column keeps one width for this market: it used to follow the numbers, and the whole chart jumped with it */
      const wide = Math.max(...[...'0123456789'].map((d) => g.measureText(d).width)), big = s.bars.length ? money(Math.max(s.hi, last().close)) : '', ax = big ? Math.ceil([...big].reduce((a, d) => a + (/\d/.test(d) ? wide : g.measureText(d).width), 0)) + 31 : 72;
      if (ax > s.ax || (ax < s.ax && !act && !fling)) s.ax = ax; s.pw = Math.round((s.w - Math.max(56, s.ax)) * s.dpr) / s.dpr; const said1 = s.view && s.tfMs < DAY && document.documentElement.hasAttribute('data-full'); /* the score of the setup stands in the corner */ PAD.top = 58 + (s.layers.way && s.way ? (s.w < 700 ? 42 : 21) : 0) + (said1 && s.w < 700 ? 21 : 0); saying = new Map(); s.ph = s.h - PAD.top - PAD.ribbon - PAD.time; asked.clear(); busy = [[0, 0, said1 && s.w >= 700 ? 640 : 340, 51], [s.pw - 184, 0, s.w, 42]]; if (PAD.top > 58) busy.push([0, 50, s.w < 700 ? s.pw : 660, PAD.top - 7]); /* the prices of the candle and the bigger picture are written at the top left, the small tools stand at the top right */ late = []; tags = []; s.hits = []; s.lines = (s.marks || []).map((q) => q.p); s.marks = []; s.names = []; ground(); if (!s.bars.length) return; fit(); rest(jumped); signs();
      if (s.shown != null) { const to = last().close, gap = to - s.shown; if (Math.abs(gap) < (s.hi - s.lo) * 0.0006 || calm.matches) s.shown = null; else { s.shown += gap * 0.28; want(); } }
      s.book = plan(); if (s.book) for (const z of s.book.words) busy.push([s.pw - 20 - z.w, z.y - s.z / 2 - 6, s.pw, z.y + s.z / 2 + 6]);
      if (s.draft) { const at = draftWords(); for (const [k] of ORDER) if (s.draft[k] != null) { const x = draftX(), y = Y(s.draft[k]), z = at[k] ?? y; busy.push([x - 6, Math.min(y, z) - 12, x + 190, Math.max(y, z) + 12]); } } /* other words keep away from the order lines */
      { const q = s.layers.signals && s.view && s.view.signal; if (q && !follows(q)) { g.font = FONT(500, s.z); const x1 = Math.min(s.pw - 2, X(s.bars.length - 1) + s.step * 9) - 12, half = s.z / 2 + 5, base = PAD.top + s.ph; for (const [t, p] of [['Entry', q.entry], ['Stop', q.sl], ['Target 1', q.tp1]]) { const y0 = Y(p); if (y0 < PAD.top + 4 || y0 > base) continue; const y = clamp(y0, PAD.top - 24 + half, base - half); busy.push([x1 - g.measureText(priced(t, p)).width - 8, y - half, x1 + 8, y + half]); } } }
      scales(); sessions(); g.save(); g.beginPath(); g.rect(0, PAD.top - 24, s.pw, s.ph + 24); g.clip(); range(); fan(); coming(); firsts(); zones(); pulse(); way(); trades(); candles(); seam(); price(true); late.forEach((f) => f()); levels(); liquidity(); shiftLines(); plain.splice(0).forEach((f) => f()); signals(); drawings(); orders(); orderLines(); g.restore(); news(); g.save(); g.beginPath(); g.rect(0, PAD.top - 24, s.pw, s.ph + 24); g.clip(); tags.forEach((f) => f()); g.restore(); plates(); price(); cross(); tell(); said = saying; if (on.first) on.first(Math.max(0, X(0) - s.step / 2));
    }

    /* ---------------------------------------------------------- hands */
    const pos = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    /* older candles are asked for early, so that the empty side is seldom seen */
    const pull = () => { if (on.more && s.live && s.pw > 0 && s.bars.length && I(0) < 24 + (s.pw / s.step) * 0.7) on.more(); };
    const edge = () => { const n = s.bars.length; s.right = clamp(s.right, Math.min(12, n - 1), n - 1 + (s.pw * 0.7) / s.step); pull(); };
    function stretch(lo, hi, f) { if (!s.bars.length) return; const m = (lo + hi) / 2, p = Math.abs(last().close) || 1, half = clamp(((hi - lo) / 2) * f, Math.max(p * 1e-5, 2 * 10 ** -(s.digits ?? 2)), Math.max(p * 3, (hi - lo) / 2)); s.lo = m - half; s.hi = m + half; setAuto(false); }
    function zoomAt(k, x = s.pw) { const i = I(x), st = clamp(s.step * k, 1.1, 64); s.step = st; s.right = i + (s.pw - x) / st; edge(); want(); }
    function setAuto(v, reach = false) { s.reach = reach; if (s.auto !== v) { s.auto = v; on.auto && on.auto(v); } s.ease = v; s.vl = s.vh = 0; s.ft = performance.now() - 14; want(); }
    /* a layer that shows the coming candles gets the free space it needs, softly, if the newest candle stands in view */
    function make() { const n = s.bars.length - 1, to = (ROOM[s.tf] || 0) + 1.3, was = s.right - n; if (n < 1 || !ROOM[s.tf] || was < 0 || was >= to || act) return; if (resting()) s.rest.end = to; stopFling(); if (calm.matches) { s.right = n + to; want(); return; } const t0 = performance.now(), go = (t) => { const k = clamp((t - t0) / 420, 0, 1); s.right = s.bars.length - 1 + was + (to - was) * (1 - (1 - k) ** 3); want(); fling = k < 1 ? requestAnimationFrame(go) : 0; }; fling = requestAnimationFrame(go); }
    const stopFling = () => { cancelAnimationFrame(fling); fling = 0; if (glide) { cancelAnimationFrame(glide.raf); glide = null; } };
    /* the wheel: every turn runs out softly around the mouse */
    function wheelZoom(k, x) {
      const to = clamp((glide ? glide.to : s.step) * k, 1.1, 64); if (calm.matches) return zoomAt(to / s.step, x); if (glide) { glide.to = to; if (Math.abs(glide.x - x) > 2) { glide.x = x; glide.i = I(x); } return; }
      glide = { to, x, i: I(x), t: performance.now(), raf: 0 }; const go = (t) => { const q = glide; if (!q) return; const dt = clamp(t - q.t, 1, 40); q.t = t; let st = s.step * Math.pow(q.to / s.step, 1 - Math.exp(-dt / 60)); const end = Math.abs(Math.log(q.to / st)) < 0.003; if (end) st = q.to; s.step = st; s.right = q.i + (s.pw - q.x) / st; edge(); want(); if (end) glide = null; else q.raf = requestAnimationFrame(go); }; glide.raf = requestAnimationFrame(go);
    }
    canvas.addEventListener('wheel', (e) => { if (!s.bars.length) return; e.preventDefault(); cancelAnimationFrame(fling); fling = 0; const p = pos(e); if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey) { stopFling(); s.right += (e.deltaX || e.deltaY) / s.step; edge(); want(); } else if (p.x > s.pw) stretch(s.lo, s.hi, Math.exp(clamp(e.deltaY * (e.deltaMode === 1 ? 33 : 1), -120, 120) * 0.00074)); else wheelZoom(Math.exp(-clamp(e.deltaY * (e.deltaMode === 1 ? 33 : 1) * (e.ctrlKey ? 9 : 1), -240, 240) * 0.0011), p.x); }, { passive: false });
    canvas.addEventListener('pointerdown', (e) => {
      if (!s.bars.length || e.button > 0) return; const p = pos(e); canvas.focus({ preventScroll: true }); canvas.setPointerCapture(e.pointerId); ptr.set(e.pointerId, p); stopFling(); clearTimeout(holdTimer);
      if (ptr.size === 2) { const [a, b] = [...ptr.values()]; act = { type: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y) || 1, step: s.step, at: I((a.x + b.x) / 2) }; s.pend = null; return; }
      if (p.x >= s.pw) act = { type: 'sy', y: p.y, lo: s.lo, hi: s.hi }; else if (p.y >= PAD.top + s.ph) act = { type: 'sx', x: p.x, step: s.step };
      else {
        const k = draftAt(p); if (k) { act = { type: 'draft', k, dy: p.y - Y(s.draft[k]) }; s.hot = k; return want(); }
        if (s.tool !== 'cross') { const q = pin(p); if (s.tool === 'hline') { mark(); mine().push({ type: 'hline', price: q.price }); s.sel = mine().length - 1; keep(); done(); return want(); } if (s.pend) { s.pend.p2 = q; finish(); return; } s.pend = { type: s.tool, p1: q, p2: q }; act = { type: 'make', x: p.x, y: p.y }; return want(); }
        const h = drawingAt(p); if (h) { s.sel = h.n; act = { type: 'move', ...h, x: p.x, y: p.y, from: { i: I(p.x), p: P(p.y) }, was: JSON.parse(JSON.stringify(mine()[h.n])), moved: false }; keep(); return want(); }
        if (s.sel != null) { s.sel = null; keep(); }
        act = { type: 'pan', x: p.x, y: p.y, right: s.right, lo: s.lo, hi: s.hi, v: 0, lx: p.x, lt: e.timeStamp };
      }
      /* a finger that rests on the chart or on a news mark below it brings the crosshair, and the second line says what is there */
      if (e.pointerType === 'touch' && act && (act.type === 'pan' || (act.type === 'sx' && nearNews(p.x, p.y, 14)))) holdTimer = setTimeout(() => { const q = ptr.get(e.pointerId); if (act && q && (act.type === 'pan' ? !act.moved : act.type === 'sx' && Math.hypot(q.x - p.x, q.y - p.y) < 6)) { act = { type: 'cross' }; s.mx = q.x; s.my = q.y; want(); } }, 380);
    });
    canvas.addEventListener('pointermove', (e) => {
      const p = pos(e); if (ptr.has(e.pointerId)) ptr.set(e.pointerId, p); if (e.pointerType !== 'touch' || (act && act.type === 'cross')) { s.mx = p.x; s.my = p.y; }
      if (!act) { if (s.pend) s.pend.p2 = pin(p); const k = draftAt(p), was = s.hot; s.hot = p.x < s.pw ? k : null; canvas.style.cursor = p.x >= s.pw ? 'ns-resize' : newsAt(p) ? 'pointer' : p.y >= PAD.top + s.ph ? 'ew-resize' : k ? 'ns-resize' : s.tool !== 'cross' ? 'crosshair' : drawingAt(p) || tradeAt(p) ? 'pointer' : 'crosshair'; if (was !== s.hot || true) want(); return; }
      if (act.type === 'pinch') { if (ptr.size < 2) return; const [a, b] = [...ptr.values()], x = (a.x + b.x) / 2; s.step = clamp((act.step * Math.hypot(a.x - b.x, a.y - b.y)) / act.d, 1.1, 64); s.right = act.at + (s.pw - x) / s.step; edge(); }
      else if (act.type === 'pan') { if (!act.moved) { if (Math.abs(p.x - act.x) + Math.abs(p.y - act.y) < 4) return; act.moved = true; act.x = act.lx = p.x; act.y = p.y; canvas.style.cursor = 'grabbing'; } const dx = p.x - act.x, dy = p.y - act.y, dt = Math.max(1, e.timeStamp - act.lt); act.v = act.v * 0.6 + ((p.x - act.lx) / dt) * 0.4; act.lx = p.x; act.lt = e.timeStamp; s.right = act.right - dx / s.step; edge();
        /* no hand moves quite straight. While the scale is automatic only a clear pull up or down frees it */
        if (s.auto) { if (Math.abs(dx) > 90) act.flat = true; if (!act.flat && e.pointerType !== 'touch' && Math.abs(dy) > 34 && Math.abs(dy) > 1.6 * Math.abs(dx)) { act.y = p.y; act.lo = s.lo; act.hi = s.hi; setAuto(false); } }
        else { const k = ((p.y - act.y) / s.ph) * (act.hi - act.lo); s.lo = act.lo + k; s.hi = act.hi + k; } }
      else if (act.type === 'sy') stretch(act.lo, act.hi, clamp(1 + (p.y - act.y) * 0.006, 0.12, 8));
      else if (act.type === 'sx') { const i = s.right; s.step = clamp(act.step * Math.exp((p.x - act.x) * 0.006), 1.1, 64); s.right = i; edge(); }
      else if (act.type === 'draft') { on.draft && on.draft(act.k, +P(p.y - act.dy).toFixed(s.digits)); }
      else if (act.type === 'make' && s.pend) s.pend.p2 = pin(p);
      else if (act.type === 'move') { if (!act.moved) { if (Math.abs(p.x - act.x) + Math.abs(p.y - act.y) < 4) return; act.moved = true; mark(); } const d = mine()[act.n], di = I(p.x) - act.from.i, dp = P(p.y) - act.from.p, w = act.was; if (d.type === 'hline') d.price = pin(p).price; else if (act.part === 'all') for (const k of ['p1', 'p2']) d[k] = { t: tAt(iAt(w[k].t) + di), price: w[k].price + dp }; else d[act.part] = pin(p); }
      want();
    });
    const finish = () => { mark(); mine().push(s.pend); s.sel = mine().length - 1; s.pend = null; keep(); done(); want(); };
    const done = () => { s.tool = 'cross'; on.tool && on.tool('cross'); };
    function lift(e) {
      clearTimeout(holdTimer); ptr.delete(e.pointerId); const p = pos(e), a = act; act = null; s.hot = null; if (!a) return; canvas.style.cursor = 'crosshair';
      if (a.type === 'make' && s.pend && Math.hypot(p.x - a.x, p.y - a.y) > 14) finish(); else if (a.type === 'move') keep(); else if (a.type === 'draft') on.draft && on.draft(null);
      else if (a.type === 'pan' && a.moved && e.type === 'pointerup' && Math.abs(a.v) > 0.25 && e.timeStamp - a.lt < 60 && !calm.matches) { let v = a.v, t0 = performance.now(); const go = (t) => { const dt = Math.min(40, t - t0); t0 = t; s.right -= (v * dt) / s.step; v *= Math.exp(-dt / 260); edge(); want(); fling = Math.abs(v) > 0.05 ? requestAnimationFrame(go) : 0; }; fling = requestAnimationFrame(go); }
      else if ((a.type === 'sx' || (a.type === 'pan' && !a.moved)) && e.type === 'pointerup' && Math.abs(p.x - a.x) < 5 && newsAt(p)) { opened = e.pointerType === 'touch'; on.news(newsAt(p)); }
      else if (a.type === 'pan' && !a.moved && e.type === 'pointerup' && on.trade) { const h = tradeAt(p); if (h) { opened = e.pointerType === 'touch'; if (h.far) { reached = performance.now(); if (I(s.pw) < s.bars.length - 1) home(); setAuto(true, true); } else on.trade(h.trade); } }
      if (e.pointerType === 'touch') { s.mx = s.my = -1; } want();
    }
    canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift); let opened = false, reached = -1e9;
    canvas.addEventListener('touchend', (e) => { if (opened && e.cancelable) e.preventDefault(); opened = false; }, { passive: false });
    /* on a phone the page scrolls when a finger goes up or down on the chart, except while it holds a line, a drawing, an axis, the crosshair or two fingers */
    const grip = (e) => { if (e.cancelable && (e.touches.length > 1 || !s.auto || (act && act.type !== 'pan'))) e.preventDefault(); };
    canvas.addEventListener('touchstart', grip, { passive: false }); canvas.addEventListener('touchmove', grip, { passive: false });
    canvas.addEventListener('pointerleave', () => { if (!act) { s.mx = s.my = -1; s.hot = null; want(); } });
    canvas.addEventListener('dblclick', () => { if (performance.now() - reached > 700) setAuto(true); }); /* the second press on a sign at the edge must not undo the first */
    canvas.addEventListener('keydown', (e) => { const k = e.key, n = e.shiftKey ? 20 : 4; if (k === 'ArrowLeft') s.right -= n; else if (k === 'ArrowRight') { if (!s.live) return; /* in the Simulator this key plays the next candle */ s.right += n; } else if (k === '+' || k === '=') return zoomAt(1.18); else if (k === '-') return zoomAt(0.85); else if (k === 'End') return api.reset(); else if ((k === 'Delete' || k === 'Backspace') && s.sel != null) api.remove(); else return; e.preventDefault(); edge(); want(); });
    { const ro = new ResizeObserver(size); try { ro.observe(canvas, { box: 'device-pixel-content-box' }); } catch (_) { ro.observe(canvas); } } if (document.fonts) document.fonts.ready.then(want);

    const api = {
      state: s, LAYERS, draw: want, size,
      /* a new market or timeframe: everything old is cleared at once so nothing wrong can stay on the screen */
      open({ id, name, tf, tfMs, digits, kind, blind = false, now = null }) { Object.assign(s, { id, name, tf, tfMs, digits, kind, blind, now, bars: [], view: null, cone: null, signals: [], trades: [], draft: null, sel: null, pend: null, shown: null, snap: true, auto: true, reach: false, book: null, live: false, ax: 0, ease: false, seam: 0 }); said = new Map(); spots.clear(); stood = ''; act = null; clearTimeout(holdTimer); stopFling(); on.auto && on.auto(true); keep(); want(); },
      set(x) {
        const old = s.bars, n0 = old.length, t0 = n0 ? last().time : 0, p0 = n0 ? last().close : null; Object.assign(s, x);
        if (x.bars && x.bars.length) { const n = x.bars.length; if (!n0) { home(); s.snap = true; } else {
          /* the place is remembered by the time of a candle, not by its number: another list may hold older candles, and more or fewer of them. Who looks at the newest candle keeps looking at the newest one */
          const j = clamp(Math.floor(s.right), 0, n0 - 1), k = Math.max(0, find(old[j].time)) - j, end = s.right - (n0 - 1); if (act) { if (act.right != null) act.right += k; if (act.at != null) act.at += k; if (act.from) act.from.i += k; } if (glide) glide.i += k; s.right = end >= 0 && !act && !fling && !glide ? n - 1 + end : s.right + k;
        } if (p0 != null && last().close !== p0 && last().time === t0) { if (s.shown == null) s.shown = p0; } else s.shown = null; keep2(); pull(); }
        want();
      },
      setLayer(k, v) { s.layers[k] = v; if (k === 'way') s.way0 = 0; if (v && (k === 'way' || k === 'range')) make(); write('ict_v5_layers', s.layers); want(); },
      /* the colours of the layers: lessons or plain, and your own colour for single parts. palette: what every part looks like right now (colour), and what its colour window opens with (value) */
      get paint() { return { mode: s.paint.mode, own: { ...s.paint.own } }; }, setPaint(p) { s.paint = cleanPaint(p); write('ict_v5_paint', s.paint); want(); },
      /* a second tab chose colours: this one reads them again, and writes nothing */
      syncPaint() { s.paint = cleanPaint(read('ict_v5_paint', null)); want(); },
      palette() { look(); return Object.fromEntries(Object.entries(PAINT).map(([k, l]) => [k, l.map(([part, name]) => { const id = `${k}.${part}`, colour = c.L[id] || c.L[`${k}.up`]; return { part, name, colour, value: s.paint.own[id] || colour, own: !!s.paint.own[id] }; })])); }, /* kind: mono for a chart that writes with the inks of the look, flat for one without a look; font and size are the letters of the page */
      setTheme(t, kind = 'flat', font = '', z = 13) { s.theme = { bullBorder: '', bearBorder: '', ...t }; s.look = kind; s.z = z; if (font) face = font; s.ax = 0; want(); }, setOpts(o) { Object.assign(s.opts, o); want(); },
      setTool(t) { s.tool = t; s.pend = null; canvas.style.cursor = 'crosshair'; want(); }, get tool() { return s.tool; },
      zoom: (k) => zoomAt(k), auto: () => setAuto(true), fit() { if (!s.bars.length || !resting()) return; s.pw = s.w - Math.max(56, s.ax); home(); s.snap = true; draw(); }, reset() { stopFling(); home(); setAuto(true); },
      goto(t) { stopFling(); s.right = iAt(t) + (s.pw * 0.45) / s.step; edge(); setAuto(true); },
      undo() { if (s.pend) { s.pend = null; return want(); } const u = undos[s.id]; if (!u || !u.length) return; (redos[s.id] = redos[s.id] || []).push(JSON.stringify(mine())); book[s.id] = JSON.parse(u.pop()); s.sel = null; keep(); want(); },
      redo() { const r = redos[s.id]; if (!r || !r.length) return; (undos[s.id] = undos[s.id] || []).push(JSON.stringify(mine())); book[s.id] = JSON.parse(r.pop()); s.sel = null; keep(); want(); },
      clear() { if (!mine().length) return; mark(); book[s.id] = []; s.sel = null; s.pend = null; keep(); want(); }, remove() { if (s.sel == null) return; mark(); mine().splice(s.sel, 1); s.sel = null; keep(); want(); }, esc() { s.pend = null; s.sel = null; keep(); want(); },
      picture(title) { Object.assign(s, { snap: true, shown: null, mx: -1, my: -1 }); said = new Map(); draw(); const o = document.createElement('canvas'), k = s.dpr; o.width = canvas.width; o.height = canvas.height; const q = o.getContext('2d'); q.drawImage(canvas, 0, 0); q.fillStyle = c.ink(0.95); q.font = FONT(500, 17 * k); q.textBaseline = 'top'; q.fillText(title, 18 * k, 13 * k); window.Look.logo(q, 18 * k, 36 * k, 13.5 * k, c.ink(0.95)); q.fillStyle = c.soft; q.font = FONT(400, 14 * k); q.fillText('Institutional Trading Terminal', 36 * k, 36 * k); return o; }
    };
    /* old index drawings can only be moved to real time once candles are here */
    let moved = ''; function keep2() { if (moved !== s.id && s.bars.length > 50) { moved = s.id; mine(); keep(); } }
    return api;
  }

  window.DeskChart = { mount, LAYERS, PAINT, HUES };
})();
