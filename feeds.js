/**
 * Institutional Trading Terminal // Price feeds
 *
 *   Binance : every crypto pair and the 24/7 gold token (live stream)
 *   Biquote : indices, metals, oil, currencies and shares (its live line sends every price at once, asking every 2.5 seconds is the safety net)
 *   Broker  : MetaTrader 5, used automatically when the page is opened with start_mt5_bridge.bat
 *   Deriv   : only for the left side of a chart. Biquote keeps few candles (five hours of 1 minute gold), Deriv a whole year.
 *
 * Every candle list that leaves this file is sorted, checked and in real UTC time.
 * A timeframe that a source does not have is built from its smaller candles.
 */
(function (root) {
  'use strict';
  const MIN = 6e4, HOUR = 36e5, DAY = 864e5, WEEK = 7 * DAY, MONTH = 30 * DAY;
  const TF = { '1m': MIN, '2m': 2 * MIN, '3m': 3 * MIN, '5m': 5 * MIN, '10m': 10 * MIN, '15m': 15 * MIN, '30m': 30 * MIN, '45m': 45 * MIN, '1h': HOUR, '2h': 2 * HOUR, '3h': 3 * HOUR, '4h': 4 * HOUR, '6h': 6 * HOUR, '8h': 8 * HOUR, '12h': 12 * HOUR, '1d': DAY, '1w': WEEK, '1M': MONTH };
  /* a month has no fixed length, every other candle has */
  const endOf = (t, ms) => { if (ms !== MONTH) return t + ms; const d = new Date(t); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1); };
  /* where the candle of a moment begins. Weeks start on Monday in crypto and on Sunday evening everywhere else, and a Sunday evening belongs to the day and the month of its Monday */
  function slotOf(t, ms, crypto) {
    if (ms === MONTH) { const d = new Date(!crypto && new Date(t).getUTCDay() === 0 ? t + DAY : t); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1); }
    const k = ms === WEEK ? (crypto ? 3 : 4) * DAY : 0, s = Math.floor((t + k) / ms) * ms - k; return ms === DAY && !crypto && new Date(t).getUTCDay() === 0 ? s + DAY : s;
  }

  /* cost = full round trip (spread and fees) as a share of price. pair = the market used for SMT.
     flip = the pair normally runs the other way: ICT reads gold against the dollar index. */
  const MARKETS = [
    { id: 'XAU/USD', name: 'Gold', short: 'XAU', kind: 'metal', src: 'biquote', code: 'XAUUSD', digits: 2, cost: 0.00012, pair: 'DXY', flip: true },
    { id: 'QQQ', name: 'Nasdaq 100', short: 'NQ', kind: 'index', src: 'biquote', code: 'USTEC', digits: 2, cost: 0.00006, pair: 'SPY' },
    { id: 'SPY', name: 'S&P 500', short: 'ES', kind: 'index', src: 'biquote', code: 'US500', digits: 2, cost: 0.00008, pair: 'QQQ' },
    { id: 'EUR/USD', name: 'Euro', short: 'EUR', kind: 'fx', src: 'biquote', code: 'EURUSD', digits: 5, cost: 0.00008, pair: 'GBP/USD' },
    { id: 'BTCUSDT', name: 'Bitcoin', short: 'BTC', kind: 'crypto', src: 'binance', code: 'BTCUSDT', digits: 1, cost: 0.001, pair: 'ETHUSDT' },
    { id: 'ETHUSDT', name: 'Ethereum', short: 'ETH', kind: 'crypto', src: 'binance', code: 'ETHUSDT', digits: 2, cost: 0.001, pair: 'BTCUSDT' },
    { id: 'PAXGUSDT', name: 'Gold 24/7', short: 'PAXG', kind: 'crypto', src: 'binance', code: 'PAXGUSDT', digits: 2, cost: 0.001, pair: 'DXY', flip: true },
    { id: 'GBP/USD', name: 'Pound', short: 'GBP', kind: 'fx', src: 'biquote', code: 'GBPUSD', digits: 5, cost: 0.0001, pair: 'EUR/USD' }
  ];
  /* the eight above are the tested ones. The others come from markets.js: they can be opened, watched and practised on, but nobody has tested them here */
  for (const m of MARKETS) m.tested = true;
  const HELPERS = [{ id: 'DXY', name: 'the dollar index', say: 'the dollar index', short: 'DXY', kind: 'fx', src: 'biquote', code: 'DXY', digits: 3, cost: 0 }];
  const known = new Map([...MARKETS, ...HELPERS].map((m) => [m.id, m]));
  const market = (id) => known.get(id) || null;
  function add(list) { for (const m of list) { const old = known.get(m.id); if (!old) known.set(m.id, m); else if (!old.tested) Object.assign(old, m); } }

  /* ------------------------------------------------ the clock: follow the exchange, not a wrong PC clock */
  let skew = 0, synced = false;
  const now = () => Date.now() + skew;
  async function syncClock() {
    try {
      const a = Date.now(), r = await getJSON('https://data-api.binance.vision/api/v3/time', 5000), b = Date.now();
      const d = r.serverTime - (a + b) / 2;
      skew = Math.abs(d) > 1500 ? Math.round(d) : 0; synced = true;
    } catch (_) { /* keep the PC clock */ }
    return skew;
  }

  async function getJSON(url, wait = 9000) {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), wait);
    try {
      const r = await fetch(url, { signal: stop.signal, cache: 'no-store' });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } finally { clearTimeout(timer); }
  }

  function clean(list) {
    const out = [];
    list.sort((a, b) => a.time - b.time);
    for (const b of list) {
      if (!(Number.isFinite(b.time) && b.open > 0 && b.high > 0 && b.low > 0 && b.close > 0)) continue;
      b.high = Math.max(b.high, b.open, b.close); b.low = Math.min(b.low, b.open, b.close);
      if (out.length && out[out.length - 1].time === b.time) out[out.length - 1] = b; else out.push(b);
    }
    return out;
  }
  const closed = (bars, ms, t = now()) => { let n = bars.length; while (n && endOf(bars[n - 1].time, ms) > t) n--; return n === bars.length ? bars : bars.slice(0, n); };
  /* bigger candles out of smaller ones. The first one is left out when its beginning is missing */
  function build(bars, ms, crypto) {
    const out = []; let z = null;
    for (const b of bars) { const t = slotOf(b.time, ms, crypto); if (z && z.time === t) { if (b.high > z.high) z.high = b.high; if (b.low < z.low) z.low = b.low; z.close = b.close; } else out.push((z = { time: t, open: b.open, high: b.high, low: b.low, close: b.close, cut: b.time !== t })); }
    if (out.length > 1 && out[0].cut) out.shift(); for (const b of out) delete b.cut; return out;
  }

  /* ------------------------------------------------ MetaTrader 5
     Broker candles use the broker's own clock, a fixed number of hours ahead of New York.
     The first candle after a weekend is always Sunday 17:00 (forex) or 18:00 (gold, indices) in New York,
     so it tells us the difference without guessing. */
  const broker = { on: false, shift: new Map() };
  const servedByBridge = () => typeof location !== 'undefined' && location.port === '8765' && /^(127\.0\.0\.1|localhost)$/.test(location.hostname);
  async function checkBroker() {
    if (!servedByBridge()) return false;
    try { const h = await getJSON('/mt5/health', 2500); broker.on = !!(h.ok && h.connected); } catch (_) { broker.on = false; }
    return broker.on;
  }
  function brokerShift(h1, kind) {
    for (let i = h1.length - 1; i > 0; i--) {
      if (h1[i].time - h1[i - 1].time < 30 * HOUR) continue;
      const d = Math.floor(h1[i].time / DAY), wd = (d + 4) % 7;
      const sunday = (d - wd) * DAY + (kind === 'fx' ? 17 : 18) * HOUR;
      const s = Math.round((h1[i].time - sunday) / (30 * MIN)) * 30 * MIN;
      if (Math.abs(s) <= 14 * HOUR) return s;
    }
    return null;
  }
  function brokerToUTC(time, shift) { const wall = time - shift, d = Math.floor(wall / DAY); return root.ICTEngine.nyAt(d, Math.floor((wall - d * DAY) / MIN)); }
  /* MetaTrader repeats its last price while it is offline. So every price keeps the moment it was really made. */
  function brokerTime(id, ms) { const s = broker.shift.get(id) || [...broker.shift.values()][0]; return s && ms > 0 ? brokerToUTC(ms, s.v) + (ms % MIN) : 0; }
  async function brokerCandles(m, tf, limit) {
    const get = async (t, n) => ((await getJSON(`/mt5/candles?symbol=${encodeURIComponent(m.id)}&tf=${t}&limit=${n}`, 6000)).bars || []);
    let s = broker.shift.get(m.id);
    if (!s || now() - s.at > 6 * HOUR) {
      const v = brokerShift(clean(await get('1h', 500)), m.kind);
      if (v == null) throw new Error('broker clock unknown');
      broker.shift.set(m.id, (s = { v, at: now() }));
    }
    return (await get(tf, limit)).map((b) => ({ time: brokerToUTC(b.time, s.v), open: +b.open, high: +b.high, low: +b.low, close: +b.close }));
  }

  /* ------------------------------------------------ candles */
  /* what each source has itself, and the smaller candles for the rest */
  const OWN = { binance: new Set(['1m', '3m', '5m', '15m', '30m', '1h', '2h', '4h', '6h', '8h', '12h', '1d', '1w', '1M']), biquote: new Set(['1m', '5m', '15m', '30m', '1h', '4h', '1d']) };
  const FROM = { '2m': '1m', '3m': '1m', '10m': '5m', '45m': '15m', '2h': '1h', '3h': '1h', '6h': '1h', '8h': '4h', '12h': '4h', '1w': '1d', '1M': '1d' };
  const native = (m, tf) => OWN[m.src].has(tf);
  const BIN = ['https://data-api.binance.vision', 'https://api.binance.com'];
  const fromBin = (l) => l.map((k) => ({ time: k[0], open: +k[1], high: +k[2], low: +k[3], close: +k[4] })), fromBi = (r) => (r.bars || []).map((b) => ({ time: Date.parse(b.openTime), open: +b.open, high: +b.high, low: +b.low, close: +b.close }));
  /* for the phone helper, which has no page: the address of the day candles, and the candles out of the answer */
  const dayLink = (id, limit = 500, tf = '1d') => { const m = market(id); return m.src === 'binance' ? `${BIN[0]}/api/v3/klines?symbol=${encodeURIComponent(m.code)}&interval=${tf}&limit=${limit}` : `https://biquote.io/api/${m.code}/ohlc?interval=${tf}&limit=${limit}`; }, dayBars = (id, r) => clean((market(id).src === 'binance' ? fromBin : fromBi)(r));
  async function binance(m, tf, { limit = 1000, from, to }) {
    const q = `/api/v3/klines?symbol=${encodeURIComponent(m.code)}&interval=${tf}&limit=${limit}${from ? `&startTime=${Math.floor(from)}` : ''}${to ? `&endTime=${Math.floor(to)}` : ''}`;
    let err;
    for (const base of BIN) {
      try { return fromBin(await getJSON(base + q)); } catch (e) { err = e; }
    }
    throw err;
  }
  /* Biquote often sends one list after the other. So only three are asked at a time, and by rank:
     1 the open chart, 2 the other markets, 3 the nightly study. The open chart never waits for the others. */
  const lane = { busy: 0, line: [], wake: 0 }; let pace = 700; /* what one list takes at the moment, in ms */
  function queue(key, url, rank) { return new Promise((ok, no) => { lane.line.push({ key, url, rank, ok, no }); if (!lane.wake) { lane.wake = 1; Promise.resolve().then(serve); } }); }
  function hurry(key, rank) { for (const j of lane.line) if (j.key === key && rank < j.rank) j.rank = rank; }
  function serve() {
    lane.wake = 0;
    while (lane.line.length) {
      const i = lane.line.reduce((a, x, k) => (x.rank < lane.line[a].rank ? k : a), 0); if (lane.busy >= (lane.line[i].rank <= 1 ? 6 : 3)) return;
      const j = lane.line.splice(i, 1)[0], t0 = Date.now(); lane.busy++; getJSON(j.url, 20e3).then(j.ok, j.no).finally(() => { lane.busy--; pace = pace * 0.55 + (Date.now() - t0) * 0.45; serve(); });
    }
  }
  async function biquote(m, tf, { limit = 500, rank = 1 }, key) {
    return fromBi(await queue(key, `https://biquote.io/api/${m.code}/ohlc?interval=${tf}&limit=${limit}`, rank));
  }

  /* ------------------------------------------------ what is here already is not asked again
     Near the New York open Biquote needs five to twenty seconds for a list of 500 candles, a moment for one of fifteen, and it answers one question after the other. Long lists hold back the live prices too.
     So every full list stays, in the memory and in this browser for the next visit, and only its end is asked for. If the end does not fit exactly to what is here, the whole list comes again. */
  const FULL = 500, own = new WeakMap(); /* own: the lists of this source, and when they were read */
  const attic = (() => {
    let db = null; const T = 'lists', late = (ok) => setTimeout(ok, 1500, null);
    const open = () => db || (db = new Promise((ok) => { let I = null; try { I = root.indexedDB; } catch (_) { /* not allowed here */ } if (!I) return ok(null); const w = late(ok), say = (v) => { clearTimeout(w); ok(v); }; try { const r = I.open('itt_candles', 1); r.onupgradeneeded = () => r.result.createObjectStore(T); r.onsuccess = () => { const d = r.result; d.onversionchange = () => { d.close(); db = null; }; say(d); }; r.onerror = () => say(null); } catch (_) { say(null); } }));
    const run = async (mode, f) => { const d = await open(); if (!d) return null; return new Promise((ok) => { const w = late(ok), say = (v) => { clearTimeout(w); ok(v); }; try { const t = d.transaction(T, mode), q = f(t.objectStore(T)); t.oncomplete = () => say(q.result); t.onabort = t.onerror = () => say(null); } catch (_) { say(null); } }); };
    return {
      async get(k) { const v = await run('readonly', (s) => s.get(k)), d = v && v.d; if (!(d instanceof Float64Array) || d.length % 5 || !(v.at <= now() + MIN)) return null; const l = []; for (let i = 0; i < d.length; i += 5) l.push({ time: d[i], open: d[i + 1], high: d[i + 2], low: d[i + 3], close: d[i + 4] }); return { l, at: v.at }; },
      put(k, l, at) { const d = new Float64Array(l.length * 5); l.forEach((b, i) => d.set([b.time, b.open, b.high, b.low, b.close], i * 5)); run('readwrite', (s) => s.put({ at, d }, k)); },
      /* a list that nobody has used for two weeks goes */
      sweep() { run('readwrite', (s) => { const q = s.openCursor(); q.onsuccess = () => { const c = q.result; if (!c) return; if (!(now() - c.value.at < 14 * DAY)) c.delete(); c.continue(); }; return q; }); }
    };
  })();
  /* had = a list and when it was read, e = its new end, which begins at place i. Every candle that was finished then must be the same now, and there must be at least one */
  function fitsOn(had, e, i, ms) {
    let n = 0; for (let j = 0; i + j < had.l.length && j < e.length; j++) { const a = had.l[i + j], b = e[j]; if (a.time !== b.time) return false; if (endOf(a.time, ms) > had.at - 90e3) break; if (a.open !== b.open || a.high !== b.high || a.low !== b.low || a.close !== b.close) return false; n++; } return n > 0;
  }
  /* rank: a function, because a list that waits can become more urgent. was = the list from before, as a promise */
  async function complete(m, tf, key, rank, was) {
    const ms = TF[tf], k = `${m.code}|${tf}`, get = async (limit) => clean(await biquote(m, tf, { limit, rank: rank() }, key)), old = was ? await was.catch(() => null) : null, had = old && own.has(old) ? { l: old, at: own.get(old) } : await attic.get(k); let l = null, t = now();
    if (had && had.l.length >= 200) {
      const n = Math.max(8, Math.ceil((t - had.l[had.l.length - 1].time) / ms) + 5);
      if (n <= 240) { const e = await get(n), i = e.length ? had.l.findIndex((b) => b.time === e[0].time) : -1; if (i >= 0 && fitsOn(had, e, i, ms)) l = had.l.slice(0, i).map((b) => ({ ...b })).concat(e).slice(-FULL); else t = now(); }
    }
    if (!l) l = await get(FULL); own.set(l, t); if (l.length >= 200) attic.put(k, l, t); return l;
  }
  if (typeof document !== 'undefined') setTimeout(attic.sweep, 90e3);

  /* ------------------------------------------------ days that the first source lost. Only the AI Pilot reads them, the charts stay as the source sends them
     On 31 July, 21 August and 4 December 2026, normal Fridays, its day lists have no candle for nearly every market. Such a hole looks like a gap on the day chart that never was, and the bigger picture counts these gaps.
     Its own four hour candles still hold a day for about six weeks, the second source for a year. A day that was found once is kept, 0 = nobody has it, so it was a holiday there */
  const LOST = 'ict_v8_days', KNOWN = Object.fromEntries('XAUUSD 20546 20665=4106.13,4107.02,4021.45,4047.06 20686=4526.58,4632.33,4509.19,4605.17 20791=3728.276,3789.724,3630.648,3784.51|USTEC 20665=28661.46,28799.41,28157.51,28474.91 20686=29303.7,29476.6,29161.95,29337.65 20791=27600.555,27718.045,26863.805,26944.545|US500 20665=7506.11,7539.51,7426.11,7516.51 20686=7662.45,7709.15,7661.45,7686.85 20791=7400.91,7411.91,7294.53,7305.58|EURUSD 20665=1.15231,1.15471,1.14553,1.15399 20686=1.16876,1.17113,1.16691,1.16767 20791=1.081295,1.086005,1.078975,1.083075|GBPUSD 20665=1.34603,1.34949,1.34002,1.34916 20686=1.36431,1.36757,1.36186,1.36438 20791=1.296475,1.301415,1.291815,1.299355|US30 20665=52616.55,52771.5,52126,52631.5 20686=52837,53375.45,52830,53302.45 20791=51138.95,51462.95,50861.05,50866.05|DE30 20259 20446 20448 20453 20546 20549 20574 20665=25771.8,25928.85,25584.35,25748.3 20686=26012.7,26172.25,25975.75,26107.2 20791=25858.75,26015.85,25694.35,25852.85 20811|UK100 20213 20234 20259 20325 20448 20546 20549 20577 20598 20665=10962.06,11006.31,10844.47,10887.72 20686=10760.85,10836.85,10739.85,10815.3 20696 20791=10960.1,11040.495,10947.1,10985.505 20815|JP225 20259 20665=64833,66043,63178.5,63818.5 20686=64960.5,66150,64895.5,65614.5 20791=61874,62179,59761,60186|HK50 20196 20199 20209 20213 20270 20362 20368 20390 20448 20501 20502 20503 20546 20549 20550 20574 20598 20623 20635 20665=26162.3,26166.85,25878.3,26166.3 20686=25793.8,26005.9,25791.8,26004.4 20727 20745 20791=22395,22564.9,22175.1,22291.1|FR40 20259 20448 20546 20549 20574 20665=8529.79,8592.49,8496.39,8551.49 20686=8476.8,8503.35,8451.05,8488.65 20791=8367.49,8406.995,8334.5,8340.255|STOXX50 20259 20446 20448 20453 20546 20549 20574 20665=6413.31,6448.31,6356.81,6391.81 20686=6445.01,6480.01,6440.01,6472.01 20791=6229.305,6247.3,6179.31,6194.81 20811|AUS200 20448 20546 20665=9048.41,9052.41,8873.01,8913.01 20686=9062.46,9097.16,9043.16,9088.36 20791=9159.28,9230.3,9146.31,9195.31|XAGUSD 20546 20665=59.073,59.159,57.029,57.668 20686=68.217,70.026,67.932,69.009 20791=45.708,46.483,43.115,46.318|XCUUSD 20083 20196 20199 20213 20234 20259 20325 20448 20546 20549 20577 20598 20661 20665 20669 20683 20684 20686 20696 20698 20706 20717 20718 20725 20731 20773=13331.395,13350.73,13205.8,13306.65 20782=11843.56,12039.53,11574.73,11646.16 20791=12453.465,12475.95,12015.31,12303.19 20815|XPTUSD 20546 20665=1657.76,1662.56,1617.31,1652.54 20686=1850.37,1911.52,1841.7,1879.54 20791=1355.42,1380.14,1310.76,1374.19|USOIL 20259 20546 20665 20686 20791=83.724,83.889,81.074,82.43|UKOIL 20196 20259 20546 20661 20665 20669 20683 20684 20686 20706 20717 20725 20731 20791=92.204,92.29,89.145,90.539|XNGUSD 20259 20546 20665 20686 20791=3.4429,3.4768,3.32975,3.33965|USDJPY 20665=160.183,160.877,157.524,157.651 20686=158.898,159.136,158.357,158.985 20791=160.9265,161.1695,160.3775,160.6825|AUDUSD 20665=0.70247,0.70447,0.69916,0.7041 20686=0.71189,0.71802,0.71189,0.71704 20791=0.66195,0.66278,0.65539,0.65842|USDCAD 20665=1.40119,1.40589,1.40038,1.40122 20686=1.3782,1.37821,1.37322,1.37677 20791=1.427245,1.428815,1.417615,1.421155|USDCHF 20665=0.8058,0.81287,0.8054,0.80729 20686=0.79963,0.80207,0.79833,0.80138 20791=0.852945,0.854475,0.849075,0.851915|NZDUSD 20665=0.58745,0.58956,0.58494,0.58934 20686=0.59531,0.5988,0.59513,0.59781 20791=0.53885,0.54019,0.53611,0.53823|EURGBP 20665=0.85606,0.85658,0.85425,0.85533 20686=0.85669,0.85765,0.85567,0.85584 20791=0.833985,0.836175,0.833165,0.833535|EURJPY 20665=184.589,185.169,181.846,181.93 20686=185.707,186.013,185.439,185.641 20791=174.0065,174.2665,173.6705,174.0315|GBPJPY 20665=215.618,216.32,212.517,212.7 20686=216.781,217.107,216.454,216.907 20791=208.643,208.901,208.024,208.782|DXY 20259 20665 20686 20791=105.0925,105.3105,104.643,104.898|XPDUSD 20546 20665=1317.74,1321.03,1260.66,1285.08 20686=1337.26,1369.42,1332.7,1351.98 20791=946.47,981.6,929.71,977.12|AUDJPY 20665=112.519,112.986,110.885,110.988 20686=113.115,114.166,113.107,113.992 20791=106.529,106.779,105.535,105.794|EURAUD 20665=1.64043,1.6408,1.63403,1.63914 20686=1.64176,1.64176,1.62708,1.62845 20791=1.63343,1.6483,1.63107,1.64498|GBPAUD 20665=1.91612,1.91829,1.91096,1.91619 20686=1.91644,1.91644,1.90004,1.90281 20791=1.95858,1.9745,1.95582,1.97347|EURCHF 20665=0.92854,0.93272,0.92832,0.93163 20686=0.93458,0.93633,0.9343,0.93575 20791=0.922255,0.923015,0.919825,0.922675|CADJPY 20665 20686 20791=112.758,113.23,112.57,113.069'.split('|').filter(Boolean).map((s) => { const [c, ...l] = s.split(' '); return [c, Object.fromEntries(l.map((x) => { const [d, v] = x.split('='); return [d, v ? v.split(',').map(Number) : 0]; }))]; }));
  let found = null; const foundOf = (m) => { if (!found) found = read(LOST, {}); return { ...KNOWN[m.code], ...found[m.id] }; }, keepFound = (m, o) => { found = read(LOST, {}); found[m.id] = { ...found[m.id], ...o }; write(LOST, found); };
  const dayNo = (t) => Math.round(t / DAY), weekday = (d) => (d + 4) % 7 > 0 && (d + 4) % 7 < 6, feast = (d) => /^(12-25|01-01)$/.test(new Date(d * DAY).toISOString().slice(5, 10));
  /* the weekdays without a candle, until yesterday */
  function holes(m, l) {
    if (m.src !== 'biquote' || m.kind === 'crypto' || l.length < 2) return []; const have = new Set(l.map((b) => dayNo(b.time))), k = foundOf(m), end = dayNo(l[l.length - 1].time), to = Math.min(Math.max(end, Math.floor(now() / DAY)) - 1, end + 4), o = [];
    for (let d = dayNo(l[0].time) + 1; d <= to; d++) if (weekday(d) && !have.has(d) && k[d] !== 0 && !feast(d)) o.push(d); return o;
  }
  function mend(m, l) { const g = holes(m, l); if (!g.length) return l; const k = foundOf(m), add = g.filter((d) => k[d]).map((d) => ({ time: d * DAY, open: k[d][0], high: k[d][1], low: k[d][2], close: k[d][3] })); return add.length ? clean(l.concat(add)) : l; }
  /* made of four hour candles. A day counts when nearly all of its candles are there. none: this source has nothing of that day, although its list goes on after it */
  function remake(gone, small) {
    const by = new Map(), o = {}, none = []; for (const b of small) { const d = Math.floor(b.time / DAY); if (by.has(d)) by.get(d).push(b); else by.set(d, [b]); } const all = [...by.keys()], n = all.filter(weekday).map((d) => by.get(d).length).sort((a, b) => a - b), usual = n[n.length >> 1] || 1, first = all[0], last = all[all.length - 1];
    for (const d of gone) { const q = by.get(d); if (q && d > first && (d < last || now() >= (d + 1) * DAY) && q.length >= Math.ceil(usual * 0.8)) o[d] = [q[0].open, Math.max(...q.map((b) => b.high)), Math.min(...q.map((b) => b.low)), q[q.length - 1].close]; else if (all.length && (d <= first || d < last)) none.push(d); } return { o, none };
  }
  /* from the second source, moved by the distance of the last day that both have */
  function borrow(m, gone, twins, l) {
    const have = new Map(l.map((b) => [dayNo(b.time), b])), o = {}; if (twins.length < 30) return o; twins.forEach((b, i) => { const d = dayNo(b.time); if (!gone.includes(d)) return; const p = [1, 2, 3].map((k) => twins[i - k]).find((x) => x && have.has(dayNo(x.time))); if (!p) return; const off = have.get(dayNo(p.time)).close - p.close; o[d] = [b.open, b.high, b.low, b.close].map((v) => +(v + off).toFixed(m.digits)); });
    for (const d of gone) if (!(d in o) && d < dayNo(twins[twins.length - 1].time)) o[d] = 0; return o;
  }
  const heals = new Map(); async function entire(m, l, rank) {
    l = mend(m, l); const k = foundOf(m), gone = holes(m, l).filter((d) => !k[d]), key = `${m.id}|${gone}`; if (!gone.length) return l;
    if (!heals.has(key)) { const job = (async () => {
      let r = { o: {}, none: [] }; try { r = remake(gone, await candles(m.id, '4h', { rank })); } catch (_) { /* the next reading tries again */ } const o = r.o, rest = gone.filter((d) => !(d in o));
      if (rest.length && TWIN[m.code]) { try { Object.assign(o, borrow(m, rest, await deriv(m, DAY, now(), 365), l)); } catch (_) { /* the next reading tries again */ } } else for (const d of r.none) o[d] = 0;
      if (Object.keys(o).length) keepFound(m, o); })(); heals.set(key, job); job.finally(() => setTimeout(() => heals.delete(key), MIN)); }
    await Promise.race([heals.get(key), new Promise((ok) => setTimeout(ok, 6000))]); return mend(m, l);
  }

  /* One request per list at a time. A list fetched after its last candle closed is still complete, so it is reused. */
  const store = new Map(), good = (c, ms, t, o) => c && (c.busy || o.to || (c.at <= t + 500 && c.at >= Math.floor(t / ms) * ms + 1500 && t - c.at < (o.maxAge ?? 10 * MIN)));
  function candles(id, tf, o = {}) {
    const m = market(id), ms = TF[tf], t = now();
    if (!m || !ms) return Promise.reject(new Error('unknown market')); if (o.to && m.src !== 'binance') o = { ...o, to: 0 }; /* this source knows no other end than now */
    if (!native(m, tf)) { const base = FROM[tf], k = Math.round(ms / TF[base]); return candles(id, base, o.limit ? { ...o, limit: Math.min(1000, (o.limit + 1) * k) } : o).then((b) => build(b, ms, m.kind === 'crypto')); }
    const key = `${id}|${tf}|${o.to || ''}`, c = o.from || o.limit ? null : store.get(key);
    if (good(c, ms, t, o)) { if (c.busy) { c.rank = Math.min(c.rank, o.rank || 1); hurry(key, c.rank); } return c.p; } const e = { at: t, busy: true, rank: o.rank || 1, p: null };
    const job = (async () => {
      if (m.src === 'binance') return clean(await binance(m, tf, o));
      if (broker.on && tf !== '1d' && m.tested) { try { const b = clean(await brokerCandles(m, tf, 500)); if (b.length > 50) return b; } catch (_) { /* fall back to Biquote */ } }
      return o.from || o.limit || o.to ? clean(await biquote(m, tf, o, key)) : complete(m, tf, key, () => e.rank, c && !c.busy ? c.p : null);
    })();
    if (o.from || o.limit) return job;
    e.p = job;
    store.set(key, e);
    job.then(() => { e.busy = false; e.at = Math.max(t, 0); }, () => { if (store.get(key) === e) store.delete(key); });
    if (store.size > 170) for (const k of store.keys()) { if (store.size <= 140) break; if (k !== key) store.delete(k); }
    return job;
  }

  /* Everything the engine needs for one chart. Only closed candles, except the chart's own live candle. */
  const higher = (tf) => (TF[tf] < HOUR ? '1h' : TF[tf] < 4 * HOUR ? '4h' : TF[tf] < DAY ? '1d' : tf === '1d' ? '1w' : '1M');
  /* head: how long the first source may take before the second one is asked. sure: only the first source. age: how old the chart's own list may be, when its last candle was late */
  async function pack(id, tf, { to = null, rank = 1, head = 0, sure = false, age = 0 } = {}) {
    const m = market(id), t = to || now(), o = to ? { to, rank } : { rank, head, sure }, hi = higher(tf);
    const soft = (p) => p.catch(() => []); let short = false;
    /* the partner market only gives a bonus point, so the rules do not wait long for it */
    const partner = () => { let here = false; const p = soft(soon(m.pair, tf, o)).then((b) => { here = true; return b; }); return to || sure || rank > 1 ? p : Promise.race([p, new Promise((r) => setTimeout(() => { if (!here) short = true; r([]); }, head || 2500))]); };
    const [bars, m15, h1, d1, big, pair, first] = await Promise.all([
      soon(id, tf, age ? { ...o, maxAge: age } : o), soon(id, '15m', o), soon(id, '1h', o), soon(id, '1d', { ...o, raw: true }), soon(id, hi, o),
      m.pair && !(to && market(m.pair).src !== 'binance') ? partner() : [], soft(firstGaps(m, t, !!to, rank))
    ]);
    if (!to && rank <= 1) measure(m);
    return {
      id, tf, asOf: t, bars, second: short || [bars, m15, h1, d1, big].some((l) => lent.has(l)),
      feed: root.ICTEngine.makeFeed({ m15: closed(m15, TF['15m'], t), h1: closed(h1, HOUR, t), d1, kind: m.kind }),
      htf: { bars: closed(big, TF[hi], t), ms: TF[hi], label: { '1d': 'Day', '1w': 'Week', '1M': 'Month' }[hi] || hi.toUpperCase() },
      daily: { bars: closed(workdays(m, '1d', d1), DAY, t) },
      corr: { bars: closed(pair, TF[tf], t), sign: m.flip ? -1 : 1, name: m.pair ? market(m.pair).say || market(m.pair).name : '' },
      first, d1, m15
    };
  }

  /* First presented gaps need the 1 minute chart. They are kept for the week. */
  const FIRST = 'ict_v10_first_gaps'; if (!read(FIRST, null)) { const o = read('ict_v5_first_gaps', null); if (o && typeof o === 'object') { for (const x of Object.values(o)) for (const d of Object.values(x || {})) if (d && typeof d === 'object') { delete d[90]; delete d.live90; } write(FIRST, o); } }
  async function firstGaps(m, t, past, rank) {
    const E = root.ICTEngine, p = E.ny(t), save = past ? {} : read(FIRST, {}), mine = save[m.id] || (save[m.id] = {});
    const due = [420, 570, 810].filter((w) => p.mins >= w + 4 && !(mine[p.day] || {})[w]);
    if (due.length && p.wd >= 1 && p.wd <= 5) {
      const from = E.nyAt(p.day, due[0] - 25);
      const m1 = m.src === 'binance' ? await candles(m.id, '1m', past ? { from, to: t, limit: 1000 } : { from, limit: 1000 }) : past ? [] : await soon(m.id, '1m', { maxAge: MIN, rank });
      const got = E.firstPresented(closed(m1, MIN, t), p.day), day = mine[p.day] || (mine[p.day] = {});
      for (const w of due) {
        const covered = m1.length && m1[0].time <= E.nyAt(p.day, w + 1), list = got.filter((g) => g.win === E.hm(w));
        if (covered && (p.mins >= w + 31 || list.some((g) => g.disp))) day[w] = list;
        else if (p.mins >= w + 31) day[w] = day['live' + w] || []; /* too late: the 1 minute chart no longer reaches back */
        else day['live' + w] = list;
      }
      for (const [k, x] of Object.entries(save)) { for (const d of Object.keys(x)) if (+d < p.day - 6) delete x[d]; if (k !== m.id && !Object.keys(x).length) delete save[k]; }
      if (!past) write(FIRST, save);
    }
    const out = [];
    for (const d of Object.values(mine)) for (const [k, list] of Object.entries(d)) if (!(k.startsWith('live') && d[k.slice(4)])) out.push(...list);
    return out;
  }
  function read(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (_) { return d; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* storage full or blocked */ } }

  /* The finest closed candles from a moment until now. Used to check demo trades for the time the page was shut. */
  async function since(id, from) {
    const m = market(id), t = now();
    if (m.src === 'binance') {
      const mins = (t - from) / MIN, tf = mins <= 3000 ? '1m' : mins <= 14000 ? '5m' : mins <= 42000 ? '15m' : '1h';
      let out = [], at = from;
      for (let k = 0; k < 4; k++) {
        const b = await candles(id, tf, { from: at, limit: 1000 });
        out = out.concat(b); if (b.length < 1000) break;
        at = b[b.length - 1].time + TF[tf];
      }
      return closed(out, TF[tf], t).map((b) => ({ ...b, end: b.time + TF[tf] }));
    }
    let out = [], until = Infinity;
    for (const tf of ['1m', '5m', '15m', '1h', '4h', '1d']) {
      const b = closed(await candles(id, tf, { maxAge: 20e3 }), TF[tf], t);
      if (!b.length) continue;
      out = b.filter((x) => x.time >= from && x.time < until).map((x) => ({ ...x, end: x.time + TF[tf] })).concat(out);
      if (b[0].time <= from) break;
      until = Math.min(until, b[0].time);
    }
    return out;
  }

  /* ------------------------------------------------ older candles, for the left side of a chart
     They are for looking only. The study and every result use the main source and nothing else.
     Binance goes back for years. Biquote keeps few candles, so its markets go on with Deriv, which keeps a year.
     Two sources never have exactly the same price: where both have candles the middle difference is measured, and the older part is moved by it. */
  const TWIN = { USTEC: 'OTC_NDX', US500: 'OTC_SPC', US30: 'OTC_DJI', DE30: 'OTC_GDAXI', UK100: 'OTC_FTSE', FR40: 'OTC_FCHI', STOXX50: 'OTC_SX5E', JP225: 'OTC_N225', HK50: 'OTC_HSI', AUS200: 'OTC_AS51' };
  for (const c of 'XAUUSD XAGUSD XPTUSD XPDUSD AUDCAD AUDCHF AUDJPY AUDNZD AUDUSD EURAUD EURCAD EURCHF EURGBP EURJPY EURNZD EURUSD GBPAUD GBPCAD GBPCHF GBPJPY GBPNZD GBPUSD NZDJPY NZDUSD USDCAD USDCHF USDJPY USDMXN USDPLN'.split(' ')) TWIN[c] = `frx${c}`;
  const GRAN = new Set([MIN, 2 * MIN, 3 * MIN, 5 * MIN, 10 * MIN, 15 * MIN, 30 * MIN, HOUR, 2 * HOUR, 4 * HOUR, 8 * HOUR]), HALF = { '45m': '15m', '3h': '1h', '6h': '2h', '12h': '4h' };
  const line = { ws: null, n: 0, wait: new Map(), rest: 0 };
  function dial() {
    const s = (line.ws = new WebSocket('wss://api.derivws.com/trading/v1/options/ws/public'));
    s.onmessage = (e) => { let d; try { d = JSON.parse(e.data); } catch (_) { return; } const j = line.wait.get(d.req_id); if (!j) return; line.wait.delete(d.req_id); clearTimeout(j.t); if (d.error) j.no(new Error(d.error.message || 'refused')); else j.ok(d); };
    s.onclose = s.onerror = () => { if (line.ws === s) line.ws = null; for (const [k, j] of line.wait) if (j.s === s) { line.wait.delete(k); clearTimeout(j.t); j.no(new Error('second source closed')); } };
    return s;
  }
  function ask(msg) {
    return new Promise((ok, no) => {
      const s = line.ws && line.ws.readyState < 2 ? line.ws : dial(), id = ++line.n, j = { ok, no, s, t: setTimeout(() => { line.wait.delete(id); no(new Error('second source is slow')); }, 14e3) }, send = () => s.send(JSON.stringify({ ...msg, req_id: id }));
      line.wait.set(id, j); if (s.readyState === 1) send(); else s.addEventListener('open', send, { once: true });
      clearTimeout(line.rest); line.rest = setTimeout(() => { if (line.ws && !line.wait.size) { line.ws.close(); line.ws = null; } }, 60e3);
    });
  }
  const flying = new Map(); /* two parts of the page often want the same list in the same second: it is asked once */
  async function deriv(m, ms, end, count = 5000) {
    const to = String(Math.floor(end / 1000)), q = [m.code, ms, to, count].join('|'); if (!flying.has(q)) { const p = ask({ ticks_history: TWIN[m.code], style: 'candles', granularity: ms / 1000, count, end: to }); flying.set(q, p); p.catch(() => { /* told below */ }).then(() => setTimeout(() => flying.delete(q), 2000)); } const d = await flying.get(q);
    return clean((d.candles || []).map((k) => ({ time: k.epoch * 1000, open: +k.open, high: +k.high, low: +k.low, close: +k.close }))).filter((b) => b.time % ms === 0);
  }
  const fits = new Map();
  function fitOf(m) {
    if (!fits.has(m.id)) {
      /* the exact distance needs a list of both. While the main one is slow nobody waits for it: the distance that is known from before, or the live price of this moment, is good enough for looking at old candles */
      const list = deriv(m, 15 * MIN, now()), near = () => list.then((l) => { if (!l.length) throw new Error('second source is empty'); return apart(m, l[l.length - 1], 15 * MIN); }), exact = Promise.all([candles(m.id, '15m'), list]).then(([a, b]) => { const at = new Map(a.map((x) => [x.time, x.close])), d = b.filter((x) => at.has(x.time)).map((x) => at.get(x.time) - x.close).sort((x, y) => x - y); if (d.length < 8) throw new Error('the two sources do not overlap'); return d[d.length >> 1]; });
      const job = new Promise((ok, no) => { exact.then(ok, () => near().then(ok, no)); setTimeout(() => near().then(ok, () => { /* then the exact one it is */ }), 2000); });
      fits.set(m.id, job); job.catch(() => fits.delete(m.id));
    }
    return fits.get(m.id);
  }
  /* ------------------------------------------------ the second source steps in
     Near the New York open the first one can need ten seconds for a single list, and a chart must not stay empty then. So after a short wait the second one is asked too, and the first answer wins.
     Its candles are moved to the price of the first source. The last hours measured in both say how far, or the live price of this moment. */
  const GAP = 'ict_v5_gap', HOLD = { '1m': 301, '5m': 289, '15m': 193, '30m': 193, '1h': 169, '4h': 181, '1d': 365 }, asked = new Map(), lent = new WeakSet();
  const twin = (m, tf) => m.src === 'biquote' && !broker.on && TWIN[m.code] && (GRAN.has(TF[tf]) || TF[tf] === DAY);
  const gapOf = (m) => { const k = read(GAP, {})[m.id]; return k && now() - k[1] < 4 * DAY ? k[0] : /^frx/.test(TWIN[m.code] || '') ? 0 : null; };
  async function apart(m, z, ms) {
    const fine = gapOf(m); if (/^frx/.test(TWIN[m.code])) return fine; /* gold and currencies cost the same in both */
    /* the second source closes some indices while the first one goes on. Its last price is hours old then and says nothing about the distance. A big candle does not show that, so the newest minute is asked */
    if (ms > MIN) { const l = await deriv(m, MIN, now(), 3).catch(() => []); z = l[l.length - 1]; } if (!z || now() > z.time + 3 * MIN) { if (fine != null) return fine; throw new Error('the second source is closed'); }
    for (let i = 0; i < 12; i++) { const q = quotes.get(m.id); if (q && q.at > 1 && now() - q.at < 8e3) { const v = q.price - z.close; return fine != null && Math.abs(fine - v) < q.price * 6e-4 ? fine : v; } if (fine != null) return fine; await new Promise((r) => setTimeout(r, 200)); }
    throw new Error('no price to compare');
  }
  async function spare(id, tf) {
    /* one answer holds only a day of small candles, so the day before is asked with it */
    const m = market(id), ms = TF[tf], n = HOLD[tf] || 300, [a, old] = await Promise.all([deriv(m, ms, now(), n), ms < HOUR ? deriv(m, ms, friday(now()), n).catch(() => []) : []]), b = clean(old.concat(a)).slice(-n); if (!a.length || b.length < 30) throw new Error('second source is empty');
    const off = await apart(m, a[a.length - 1], ms), f = (v) => +(v + off).toFixed(m.digits), l = b.map((x) => ({ time: x.time, open: f(x.open), high: f(x.high), low: f(x.low), close: f(x.close) })); lent.add(l); return l;
  }
  /* how far the two are apart now: the middle difference of the last four hours, from lists that are there anyway */
  function measure(m) {
    if (!twin(m, '15m') || now() - (asked.get(m.id) || 0) < 30 * MIN) return; asked.set(m.id, now());
    Promise.all([candles(m.id, '15m', { rank: 2 }), deriv(m, 15 * MIN, now(), 40)]).then(([a, b]) => { const at = new Map(b.map((x) => [x.time, x.close])), d = a.slice(-20, -1).filter((x) => at.has(x.time)).map((x) => x.close - at.get(x.time)).sort((x, y) => x - y); if (d.length > 7) write(GAP, { ...read(GAP, {}), [m.id]: [+d[d.length >> 1].toFixed(m.digits + 1), now()] }); }).catch(() => asked.delete(m.id));
  }
  /* candles for the open chart, from whoever has them first. While the first source is slow the second one is asked first, that also takes work off the slow one */
  function soon(id, tf, o = {}) { const m = market(id), p = quick(id, tf, o); return m && tf === '1d' && !o.raw ? p.then((l) => workdays(m, tf, l)) : p; }
  /* A Sunday evening belongs to the Monday after it. The main source prints it as a tiny day of its own, and every rule that counts days would be wrong by it. raw: the levels, the weeks and the months are made from the list as it came */
  function workdays(m, tf, l) { if (tf !== '1d' || m.kind === 'crypto' || !l.length) return l; const o = root.TrendEngine.mergeSundays(l); if (lent.has(l)) lent.add(o); return o; }
  function quick(id, tf, o) {
    const m = market(id), main = () => candles(id, tf, o); if (!m || o.sure || o.to || o.from || o.limit || (o.rank || 1) > 1) return main(); if (!twin(m, tf)) return m.src === 'biquote' && !broker.on && TWIN[m.code] && FROM[tf] ? soon(id, FROM[tf], { ...o, raw: true }).then((b) => { const l = build(b, TF[tf], false); if (lent.has(b)) lent.add(l); return l; }) : main();
    if (good(store.get(`${id}|${tf}|`), TF[tf], now(), o) && !store.get(`${id}|${tf}|`).busy) return main();
    const two = [main, () => spare(id, tf)], slow = !o.head && pace > 3000; if (slow) two.reverse();
    return new Promise((ok, no) => {
      let done = false, open = 2, why; const go = (f) => f().then((b) => { if (done) return; if (!b.length) throw new Error('empty list'); done = true; ok(b); }).catch((e) => { why = why || e; if (!--open && !done) no(why); });
      let sent = false; const next = () => { if (!sent) { sent = true; go(two[1]); } }; go(async () => { try { return await two[0](); } catch (e) { next(); throw e; } }); setTimeout(() => { if (!done) next(); }, o.head || (slow ? 1800 : 1200));
    });
  }
  /* an answer covers only a day or two of small candles, so a weekend can look empty: go back to Friday evening */
  const friday = (t) => { const d = Math.floor(t / DAY), wd = (d + 4) % 7, back = wd === 6 ? 1 : wd === 0 ? 2 : wd === 1 ? 3 : 0; return back ? (d - back) * DAY + 22 * HOUR + 5 * MIN : t - DAY; };
  /* before: the time of the oldest candle the chart has now. Gives { bars, end, src }: end = nothing older exists */
  async function older(id, tf, before) {
    const m = market(id), ms = TF[tf], crypto = m.kind === 'crypto', base = native(m, tf) ? tf : FROM[tf];
    if (m.src === 'binance') { const raw = clean(await binance(m, base, { limit: 1000, to: before - 1 })), b = base === tf ? raw : build(raw, ms, crypto); return { bars: b.filter((x) => x.time < before), end: raw.length < 990, src: 'binance' }; }
    const small = GRAN.has(ms) ? ms : TF[HALF[tf]]; if (!TWIN[m.code] || !small) return { bars: [], end: true, src: '' };
    let end = before; const fit = fitOf(m);
    for (let k = 0; k < 6; k++) {
      const [off, raw] = await Promise.all([fit, deriv(m, small, end)]); if (raw.length && raw[raw.length - 1].time > end + DAY) break; /* it sends today's candles again: a year is over */
      const old = (small === ms ? raw : build(raw, ms, false)).filter((b) => b.time < before), f = (v) => +(v + off).toFixed(m.digits);
      if (old.length) return { bars: old.map((b) => ({ time: b.time, open: f(b.open), high: f(b.high), low: f(b.low), close: f(b.close) })), end: false, src: 'deriv' };
      end = friday(end);
    }
    return { bars: [], end: true, src: 'deriv' };
  }
  /* For the story of a piece of news: [when a candle ended, its close]. Binance keeps all small candles, the second source a year of them. The rest has only the list that is here anyway, a few days of it. own: do not ask the second source */
  async function around(id, tf, from, to, own = false) {
    const m = market(id), t = now(), end = Math.min(to, t), ms = TF[tf]; if (!m || !(end > from)) return []; const out = (l, step) => l.filter((b) => b.time + step > from && b.time < end).map((b) => [Math.min(b.time + step, t), b.close]);
    if (m.src === 'binance') return out(clean(await binance(m, tf, { limit: 1000, from, to: end })), ms);
    if (TWIN[m.code] && !own) return out(await deriv(m, ms, end, Math.ceil((end - from) / ms) + 1), ms); if (ms < 5 * MIN) return [];
    const l = await candles(id, tf, { rank: 2 }); if (tf === '15m' || (l.length && l[0].time <= from + 20 * HOUR)) return out(l, ms); return out(await candles(id, '15m', { rank: 2 }), TF['15m']);
  }
  const reach = (m) => (m.src === 'binance' ? 'binance' : TWIN[m.code] ? 'deriv' : '');

  /* ------------------------------------------------ live price of one market */
  const seen = (q) => { const time = Date.parse(q.lastQuoteAt || q.timestamp) || now(); return { price: +q.mid || (+q.bid + +q.ask) / 2, bid: +q.bid, ask: +q.ask, time, open: q.marketState !== 'closed' && !q.stale, rest: now() - time > 10 * MIN ? time : 0 }; };
  async function tick(id) {
    const m = market(id);
    if (m.src === 'binance') { const r = await getJSON(`${BIN[0]}/api/v3/ticker/price?symbol=${encodeURIComponent(m.code)}`, 5000); return { price: +r.price, time: now(), open: true }; }
    if (broker.on && m.tested) { try { const r = await getJSON(`/mt5/tick?symbol=${encodeURIComponent(id)}`, 2500); const at = brokerTime(id, r.time); if (r.mid > 0 && Math.abs(now() - at) < 3 * MIN) return { price: r.mid, bid: r.bid, ask: r.ask, time: Math.min(now(), at), open: true }; } catch (_) { /* fall back */ } }
    return seen(await getJSON(`https://biquote.io/api/${m.code}`, 8000));
  }
  /* the prices of many markets with one question to each source: { id: {price, change, open} }. Coins send the change since midnight (world time) themselves.
     The other source counts its day change from an older close, so it is not used: see yesterday() */
  async function glance(ids) {
    const l = ids.map(market).filter(Boolean), out = {}, bi = l.filter((m) => m.src !== 'binance'), bin = l.filter((m) => m.src === 'binance'), jobs = [];
    if (bi.length) jobs.push(getJSON(`https://biquote.io/api/latest?${bi.map((m) => `symbols=${encodeURIComponent(m.code)}`).join('&')}`, 7000).then((r) => { for (const m of bi) if (r[m.code]) out[m.id] = { ...seen(r[m.code]), change: null }; }));
    for (let i = 0; i < bin.length; i += 20) { const part = bin.slice(i, i + 20); jobs.push(getJSON(`${BIN[0]}/api/v3/ticker/tradingDay?type=MINI&symbols=${encodeURIComponent(JSON.stringify(part.map((m) => m.code)))}`, 7000).then((r) => { for (const x of r) { const m = part.find((y) => y.code === x.symbol); if (m) out[m.id] = { price: +x.lastPrice, change: +x.openPrice ? x.lastPrice / x.openPrice - 1 : null, time: now(), open: true }; } })); }
    await Promise.all(jobs.map((j) => j.catch(() => { /* the other source still answers */ }))); return out;
  }
  /* markets outside the test have no measured costs: take the spread of this moment, and for crypto the exchange fee on top */
  async function fee(m) {
    if (m.tested) return; try {
      if (m.src === 'binance') { const r = await getJSON(`${BIN[0]}/api/v3/ticker/bookTicker?symbol=${encodeURIComponent(m.code)}`, 4000), a = +r.askPrice, b = +r.bidPrice; if (a > 0 && b > 0) m.cost = 0.001 + Math.max(0, a - b) / a; return; }
      const q = await tick(m.id), s = (q.ask - q.bid) / q.price; if (s > 0 && s < 0.2) m.cost = Math.max(m.floor || 0.00006, s * 1.15);
    } catch (_) { /* the usual spread from the list stays */ }
  }

  /* what one unit of the money a market is priced in is worth in US dollars. Only the written size of an order needs it */
  const worth = new Map();
  async function dollars(m) {
    const c = m.cur || 'USD', k = worth.get(c); if (c === 'USD') return 1; if (k && now() - k.at < (k.fresh ? HOUR : 30e3)) return k.v; const ask = async (id) => (market(id) ? (await tick(id).catch(() => ({}))).price || 0 : 0);
    const v = (await ask(`${c}/USD`)) || (await ask(`${c}USD`)) || 1 / ((await ask(`USD${c}`)) || Infinity) || (await ask(`${c}USDT`)) || null; worth.set(c, { v: v || (k && k.v) || null, at: now(), fresh: !!v }); return worth.get(c).v;
  }
  /* the same without asking: 1 for a market in dollars, null while the rate is not known yet */
  const worthOf = (m) => (!m.cur || m.cur === 'USD' ? 1 : (worth.get(m.cur) || { v: null }).v);

  /* one lot, the way MetaTrader brokers count it: how many units, and what a unit is called. Shares and most coins are traded by the piece, so they have no lots.
     A lot of a stock index is a deal of the broker: at most of them the point costs $1, at some 10, 20, 50 or 100 (`point`) */
  const LOT = { XAU: [100, 'ounces'], XAG: [5000, 'ounces'], XPT: [100, 'ounces'], XPD: [100, 'ounces'], USO: [1000, 'barrels'], UKO: [1000, 'barrels'] };
  function lotOf(m, point = 1) {
    const a = m.code.slice(0, 3), g = m.group || m.kind; if (m.src === 'binance') return m.id === 'BTCUSDT' || m.id === 'ETHUSDT' ? { n: 1, unit: m.short } : null;
    if (LOT[a]) return { n: LOT[a][0], unit: LOT[a][1] }; return g === 'fx' ? { n: 1e5, unit: m.short } : g === 'index' ? { n: point, unit: 'point' } : null;
  }

  /* many prices can come within a moment: hand on the first one at once and then the newest every 160 ms, together with the first, highest and lowest of those that came after it */
  function gather(fn) {
    let h = null; return (q) => { if (h) { if (!h.q) h.first = q.price; h.q = q; h.hi = Math.max(h.hi, q.price); h.lo = Math.min(h.lo, q.price); return; } fn(q); const n = (h = { q: null, first: 0, hi: -Infinity, lo: Infinity }); setTimeout(() => { h = null; if (n.q) fn({ ...n.q, first: n.first, hi: n.hi, lo: n.lo }); }, 160); };
  }
  /* ------------------------------------------------ the live line of Biquote. Measured on 22 December 2026 next to Binance futures, one of the fastest places there is:
     gold and the Nasdaq arrive here at the same moment. With questions every 2.5 seconds they were 1 to 3 seconds late.
     Measured again on 26 December 2026 with the Bitcoin price of this line against Binance: 0.3 s behind, and the page adds nothing to that. Gold sent about 100 new prices a minute on 22 December */
  const wire = (() => {
    const ears = new Map(), at = new Map(), END = '\u001e', who = new Map(), lentAt = new Map(); let aid = null, aidFor = '', bad = 0, calm = 0, any = 0, born = 0, watch = 0, ws = null, up = false, tries = 0, sent = new Set(), heard = 0, beat = 0, soon = 0, rest = 0, late = 0;
    const send = (o) => { try { ws.send(JSON.stringify(o) + END); } catch (_) { /* it closes by itself */ } };
    function ask() { soon = 0; if (!up) return; const plus = [...ears.keys()].filter((c) => !sent.has(c)), less = [...sent].filter((c) => !ears.has(c)); if (plus.length) send({ type: 1, target: 'Subscribe', arguments: [plus] }); if (less.length) send({ type: 1, target: 'Unsubscribe', arguments: [less] }); sent = new Set(ears.keys()); }
    function take(t) {
      const q = seen(t), n = now(); q.open = n - q.time < 60e3; /* the first answer can repeat the last price of a closed market */ if (!(q.price > 0) || !q.open || !ears.has(t.symbol)) return;
      at.set(t.symbol, n); any = n; late = n - q.time; for (const f of ears.get(t.symbol)) f(q);
    }
    function open() {
      if (ws || !ears.size || typeof WebSocket === 'undefined') return; let s; try { s = ws = new WebSocket('wss://biquote.io/hubs/tick'); } catch (_) { return; } let hello = false; up = false; sent = new Set(); heard = Date.now();
      s.onopen = () => { if (s === ws) send({ protocol: 'json', version: 1 }); };
      s.onmessage = (e) => {
        if (s !== ws) return; heard = Date.now();
        for (const part of String(e.data).split(END)) { if (!part) continue; let m; try { m = JSON.parse(part); } catch (_) { continue; } if (!hello) { hello = true; if (m.error) return s.close(); up = true; tries = 0; ask(); } else if (m.type === 1 && m.target === 'ReceiveTick' && m.arguments && m.arguments[0]) take(m.arguments[0]); else if (m.type === 7) return s.close(); }
      };
      s.onclose = () => { if (s === ws) { ws = null; up = false; again(); } }; clearInterval(beat);
      beat = setInterval(() => { if (ws && Date.now() - heard > 45e3) { const o = ws; ws = null; up = false; o.onclose = null; o.close(); again(); } else if (up) send({ type: 6 }); }, 12e3);
    }
    function again() { if (ears.size) setTimeout(open, Math.min(20e3, 1000 * 2 ** tries++)); }
    /* Around the New York open this line can need many seconds to connect. Until it speaks, the second source sends the prices, moved to the same level. Its prices never fill or close a demo trade */
    function help() {
      const t = now(), l = !ears.size || (up && t - any < 8000) || t - born < 1200 ? [] : [...ears.keys()].filter((c) => { const m = who.get(c); return m && TWIN[c] && gapOf(m) != null && root.ICTEngine.marketOpen(t, m.kind); }).sort();
      if (!l.length) { if (aid && (!ears.size || (up && t - any < 3000))) { const o = aid; aid = null; aidFor = ''; o.close(); } return; } if ((aid && l.join() === aidFor) || t < calm) return;
      const old = aid, fail = () => { calm = now() + Math.min(60e3, 1500 * 2 ** bad++); }; let s; try { s = aid = new WebSocket('wss://api.derivws.com/trading/v1/options/ws/public'); } catch (_) { aid = old; fail(); return; } aidFor = l.join(); if (old) old.close(); s.onopen = () => s.send(JSON.stringify({ ticks: l.map((c) => TWIN[c]), subscribe: 1 }));
      s.onmessage = (e) => { let d; try { d = JSON.parse(e.data); } catch (_) { return; } const k = d.tick, c = k && l.find((x) => TWIN[x] === k.symbol), n = now(); if (s !== aid || !c || !ears.has(c) || n - (at.get(c) || 0) < 4000 || n - k.epoch * 1000 > 60e3) return; const g = gapOf(who.get(c)); if (g == null) return; bad = 0; lentAt.set(c, n); for (const f of ears.get(c)) f({ price: +(+k.quote + g).toFixed(6), bid: +k.bid + g, ask: +k.ask + g, time: Math.min(n, k.epoch * 1000 + 500), open: true, aid: true }); };
      s.onclose = () => { if (s === aid) { aid = null; aidFor = ''; fail(); } };
    }
    function on(code, fn, m) {
      if (m) who.set(code, m); if (!born) born = now(); if (!watch) watch = setInterval(help, 700);
      clearTimeout(rest); if (!ears.has(code)) ears.set(code, new Set()); ears.get(code).add(fn); open(); if (!soon) soon = setTimeout(ask, 60);
      return () => { const s = ears.get(code); if (!s || !s.delete(fn) || s.size) return; ears.delete(code); at.delete(code); if (!soon) soon = setTimeout(ask, 60); if (!ears.size) rest = setTimeout(() => { if (ws && !ears.size) { const o = ws; ws = null; up = false; clearInterval(beat); o.onclose = null; o.close(); } }, 20e3); };
    }
    return { on, fresh: (code) => (up && now() - (at.get(code) || 0) < 5000) || now() - (lentAt.get(code) || 0) < 5000, get aid() { return !!aid; }, get up() { return up; }, get late() { return late; } };
  })();

  /**
   * Follow one chart. onBars gets the newest candles; `done` marks a finished one.
   * onTick gets the live price. onState gets 'live', 'slow' or 'down'.
   */
  function stream(id, tf, { onBars, onTick, onState }) {
    const m = market(id), ms = TF[tf], own = native(m, tf);
    let dead = false, ws = null, last = now(), tries = 0, state = '', shut = false, busy = false, nextFill = 0, traded = 0, told = 0, halt = false; /* halt: the clock says open, and the source has had no new price for ten minutes. A holiday, an early close, or a market with its own hours */
    const trade = gather((q) => { if (!dead && onTick) onTick(q); }), off = m.src === 'binance' ? null : wire.on(m.code, gather((q) => { if (dead || (broker.on && m.tested)) return; if (halt) nextFill = 0; shut = halt = false; last = told = now(); say('live'); onTick && onTick(q); }), m);
    const say = (s) => { if (s !== state && !dead) { state = s; onState && onState(s); } };
    const open = () => root.ICTEngine.marketOpen(now(), m.kind);

    /* a week or month candle can still be running long after the last trade. So the newest minute candle says whether a coin is still traded */
    let sleeps = null; const asleep = async () => { if (m.src !== 'binance' || now() - traded < 2 * MIN) return (sleeps = false); const l = await candles(id, '1m', { limit: 2, from: null }).catch(() => null); if (l) sleeps = l.length > 0 && now() > l[l.length - 1].time + 11 * MIN; return sleeps; }; /* no answer this time: the last one counts. null: not known yet */
    async function refill() {
      if (busy || dead) return; busy = true;
      try {
        const [b, old] = await Promise.all([candles(id, tf, m.src === 'binance' ? { limit: 4, from: null } : { limit: tf === '1d' ? 8 : 4 }).then((l) => workdays(m, tf, l)), asleep()]);
        if (dead) return;
        const t = now(), z = b[b.length - 1], still = old || (m.src === 'binance' && z && t > endOf(z.time, ms) + 10 * MIN); if (!still && old === null) return; /* the next round knows it */ last = t; say(still || halt ? 'still' : 'live');
        onBars(b.slice(-4).map((x) => ({ ...x, done: endOf(x.time, ms) <= t - 1200 })));
      } catch (_) { /* the watchdog reports it */ } finally { busy = false; }
    }
    function connect() {
      if (dead) return;
      const c = encodeURIComponent(m.code.toLowerCase()), s = (ws = new WebSocket(`wss://data-stream.binance.vision:443/stream?streams=${c}@kline_${own ? tf : FROM[tf]}/${c}@aggTrade`));
      s.onopen = () => { tries = 0; refill(); };
      s.onmessage = (e) => {
        if (dead || s !== ws) return;
        const d = JSON.parse(e.data).data || {}, k = d.k; if (d.e === 'aggTrade') { last = now(); traded = last; say('live'); return trade({ price: +d.p, time: last, open: true }); } if (!k) return;
        last = now(); say('live'); if (!own) { if (last - traded > 3000 && onTick) onTick({ price: +k.c, time: last, open: true }); return; } /* a built candle grows with every price, and is fetched again when it closes */
        onBars([{ time: k.t, open: +k.o, high: +k.h, low: +k.l, close: +k.c, done: !!k.x }]);
      };
      s.onclose = () => { if (dead || s !== ws) return; ws = null; tries++; setTimeout(connect, Math.min(30e3, 800 * 2 ** tries)); };
    }
    async function pollTick() {
      if (dead || m.src === 'binance') return;
      let hard = false; const began = Date.now();
      if (!wire.fresh(m.code) || (broker.on && m.tested)) try { const q = await tick(id); if (!dead && q.price > 0 && !(q.rest && now() - told < 10 * MIN)) { shut = !q.open; last = now(); halt = !!q.rest && open() && root.ICTEngine.marketOpen(last - 10 * MIN, m.kind); say(halt ? 'still' : 'live'); onTick && onTick(q); } } catch (_) { hard = true; /* the watchdog reports it */ }
      const quiet = shut || halt || !open(); if (Date.now() - began > 1200) hard = true; /* a slow or failed answer: the source has trouble, so it is asked less often */
      if (!dead) setTimeout(pollTick, quiet ? (halt ? 15e3 : 45e3) : typeof document !== 'undefined' && document.hidden ? 8000 : hard ? 2500 : 1000);
    }
    const beat = setInterval(() => {
      const t = now(), age = t - last, quiet = m.src !== 'binance' && (shut || halt || !open());
      /* the live stream can be blocked on some networks: then ask about every second instead (two small questions, 4 of the 6,000 points a minute that Binance gives) */
      const wait = m.src !== 'binance' ? Infinity : ws && ws.readyState === 1 ? 12e3 : 0; /* this check runs once a second, and a question that is still on its way is not asked twice */
      if (t >= nextFill || age > wait) { nextFill = t + (quiet ? 120e3 : m.src === 'binance' ? 45e3 : 20e3); refill(); }
      if (Math.floor(t / ms) !== Math.floor((t - 1000) / ms) && !quiet) setTimeout(refill, 1700); /* a candle just closed */
      if (!quiet) { if (age > 60e3) say('down'); else if (age > 25e3) say('slow'); }
    }, 1000);
    if (m.src === 'binance') connect(); else pollTick();
    nextFill = now() + 20e3;
    return { refill, stop() { dead = true; clearInterval(beat); if (off) off(); if (ws) { ws.onclose = null; ws.close(); } } };
  }

  /* ------------------------------------------------ the market board: price and day change of the tested eight, your favourites and the markets of open trades */
  /* the day candles of the tested markets stay on this PC. Who comes back on the same day sees the first page complete at once */
  const KEEP = 'itt_days_';
  function keepDays(m, d, at) { if (m.tested && d.length > 30) write(KEEP + m.id, { at, l: d.slice(m.kind === 'crypto' ? -420 : -520).map((x) => [x.time / DAY, x.open, x.high, x.low, x.close]) }); }
  /* was this day candle finished when it was read? Its day was over, or the market had closed for the week */
  const whole = (z, at, kind) => at >= z.time + DAY || (at >= z.time && !root.ICTEngine.marketOpen(at, kind) && !root.ICTEngine.marketOpen(z.time + DAY - MIN, kind));
  function keptDays(m) {
    const r = m.tested ? read(KEEP + m.id, null) : null, k = r && (Array.isArray(r) ? r : r.l), at = (r && r.at) || 0; if (!Array.isArray(k) || k.length < 30) return null; const d = k.map(([t, open, high, low, close]) => ({ time: t * DAY, open, high, low, close })), z = d[d.length - 1].time / DAY, t = now(), today = Math.floor(t / DAY), wd = (today + 4) % 7;
    return { d, at, sure: z === today || (m.kind !== 'crypto' && z === today - (wd === 6 ? 1 : wd === 0 ? 2 : 9) && !root.ICTEngine.marketOpen(t, m.kind) && whole(d[d.length - 1], at, m.kind)) }; /* no new day has begun since */
  }
  const quotes = new Map(); let followed = MARKETS.slice(), again = null;
  const turned = (z) => z && now() >= z.time + DAY; /* the day of this candle is over */
  /* the close that the change of today is measured from. d = day candles, Sunday evenings already in Monday */
  const dayBefore = (m, d) => { const z = d[d.length - 1]; return turned(z) && root.ICTEngine.marketOpen(now(), m.kind) ? z.close : d.length > 1 ? d[d.length - 2].close : null; };
  /* the same for a market that is not on the board: a list of five days, asked after everything else */
  const eves = new Map();
  async function yesterday(id) {
    const m = market(id), k = eves.get(id), t = now(); if (!m) return null; let d = k && t < k.till ? k.d : null;
    if (!d) { d = await candles(id, '1d', { limit: 5, rank: 3 }); if (m.kind !== 'crypto') d = root.TrendEngine.mergeSundays(d); eves.set(id, { d, till: Math.min((Math.floor(t / DAY) + 1) * DAY, t + 30 * MIN) }); }
    return d.length ? dayBefore(m, d) : null; /* the list is kept, the answer is not: it changes when the market opens */
  }
  function follow(ids) { const l = [...new Set([...MARKETS.map((m) => m.id), ...ids])].map(market).filter(Boolean), fresh = l.filter((m) => !followed.includes(m)), same = !fresh.length && l.length === followed.length; followed = l; if (!same && again) again(fresh); }
  function board(onQuote) {
    /* live = a real quote of this moment; the last daily close is only a starting value */
    const put = (id, price, live, aid, rest = 0) => { /* rest: since when nothing has been traded, as far as the source knows */
      const q = quotes.get(id) || {}, z = q.days && q.days[q.days.length - 1];
      /* the first price of a new day: the last one of the old day is what it is compared with, and the day candles are read again */
      if (live && turned(z) && q.turn !== z.time) { q.turn = z.time; q.prev = q.at >= z.time ? q.price : z.close; later(market(id), 4e3 + Math.random() * 2e4); }
      q.price = price; if (live || rest) q.rest = rest; if (live) { q.at = now(); q.aid = !!aid; }
      if (q.prev) q.change = price / q.prev - 1;
      quotes.set(id, q); onQuote && onQuote(id, q, !!live);
    };
    /* days = complete, for every rule and every number. view = good enough to look at while the real list is on its way */
    const use = (m, d, sure, at = 0) => { if (m.kind !== 'crypto') d = root.TrendEngine.mergeSundays(d); const q = quotes.get(m.id) || {}; if (sure) { q.prev = dayBefore(m, d); q.days = d; q.read = at; } q.view = d; quotes.set(m.id, q); put(m.id, q.at ? q.price : d[d.length - 1].close, false); };
    const plans = new Map(), later = (m, ms) => { clearTimeout(plans.get(m.id)); plans.set(m.id, setTimeout(() => base(m, 20e3), ms)); }; /* one plan for every market */
    async function base(m, again = 4e3) { /* a failed first try comes back after 4 seconds, later ones after 20 */
      clearTimeout(plans.get(m.id)); const none = () => !(quotes.get(m.id) || {}).view;
      if (none()) { const k = keptDays(m); if (k) use(m, k.d, k.sure, k.at); else if (twin(m, '1d')) setTimeout(() => { if (none()) spare(m.id, '1d').then((d) => { if (none()) use(m, d, false); }).catch(() => { /* the first source answers later */ }); }, 1500); }
      try { const t = now(), d = await candles(m.id, '1d', { rank: 2 }), at = Math.min(t, (store.get(`${m.id}|1d|`) || { at: t }).at); keepDays(m, d, at); use(m, d, true, at); } catch (_) { later(m, again); }
    }
    const all = () => followed.forEach((m) => base(m)); all();
    setInterval(all, 15 * MIN);
    let tries = 0, sock = null, soon = 0, heard = Date.now(); const bin = () => followed.filter((m) => m.src === 'binance');
    function connect() {
      const l = bin(), s = (sock = new WebSocket(`wss://data-stream.binance.vision:443/stream?streams=${l.map((m) => encodeURIComponent(m.code.toLowerCase()) + '@miniTicker').join('/')}`));
      s.onmessage = (e) => { tries = 0; heard = Date.now(); const d = JSON.parse(e.data).data, m = d && l.find((x) => x.code === d.s); if (m) put(m.id, +d.c, true); };
      s.onclose = () => { if (s !== sock) return; tries++; setTimeout(() => { if (s === sock) connect(); }, Math.min(60e3, 1500 * 2 ** tries)); };
    }
    setInterval(() => { if (!bin().length || Date.now() - heard < 6e4) return; heard = Date.now(); const old = sock; connect(); if (old) old.close(); }, 15e3);
    /* the others come over the live line */
    const ties = new Map(), tie = () => { const l = followed.filter((m) => m.src !== 'binance'); for (const m of l) if (!ties.has(m.id)) ties.set(m.id, wire.on(m.code, gather((q) => { if (!(broker.on && m.tested)) put(m.id, q.price, true, q.aid); }), m)); for (const [id, off] of ties) if (!l.some((m) => m.id === id)) { off(); ties.delete(id); } }; tie();
    connect(); again = (fresh) => { tie(); fresh.forEach((m) => base(m)); if (fresh.some((m) => m.src === 'binance')) { clearTimeout(soon); soon = setTimeout(() => { const old = sock; connect(); if (old) old.close(); }, 400); } next(0); };
    /* one question a second (about) for those the live line does not send, and every two and a half seconds while there is nothing to ask or the answer is slow. With MetaTrader the tested ones are asked there, one after the other */
    let k = 0, timer = 0, busy = false; const next = (ms) => { clearTimeout(timer); timer = setTimeout(round, ms); };
    const look = (id, x) => { const old = quotes.get(id) || {}; if (x.rest && now() - (old.at || 0) < 10 * MIN) return; /* the second source knows better */ const on = x.open && !x.rest; put(id, x.price, on, false, x.rest || 0); if (!on) quotes.get(id).at = quotes.get(id).at || 1; };
    /* the coins have their own line. Does it not come through, they are asked too: one question for all of them, every 15 seconds */
    setInterval(() => { const t = now(), l = followed.filter((m) => m.src === 'binance' && t - ((quotes.get(m.id) || {}).at || 0) > 10e3); if (l.length) glance(l.map((m) => m.id)).then((r) => { for (const m of l) if (r[m.id] && r[m.id].price > 0) look(m.id, r[m.id]); }).catch(() => { /* next time */ }); }, 15e3);
    async function round() {
      if (busy) return next(400); busy = true; const t = now(), l = followed.filter((m) => m.src !== 'binance' && (root.ICTEngine.marketOpen(t, m.kind) || !(quotes.get(m.id) || {}).at)), mine = broker.on ? l.filter((m) => m.tested) : [], rest = l.filter((m) => !mine.includes(m) && !wire.fresh(m.code)); let hard = !mine.length && !rest.length;
      try {
        if (mine.length) { const m = mine[k++ % mine.length], q = await tick(m.id); if (q.price > 0) look(m.id, q); }
        if (rest.length) { const r = await glance(rest.map((m) => m.id)); for (const m of rest) if (r[m.id] && r[m.id].price > 0) look(m.id, r[m.id]); }
      } catch (_) { hard = true; /* next round */ } finally { busy = false; }
      if (now() - t > 1200) hard = true;
      next(typeof document !== 'undefined' && document.hidden ? 12e3 : !l.length ? 8000 : l.every((m) => (quotes.get(m.id) || {}).rest) ? 15e3 : hard ? 2500 : 1200);
    }
    round();
  }

  root.Feeds = { get synced() { return synced; }, TF, MARKETS, market, known, add, native, endOf, slotOf, build, workdays, soon, get pace() { return pace; }, older, around, reach, glance, yesterday, fee, dollars, worthOf, lotOf, wire, follow, now, syncClock, candles: (id, tf, o = {}) => (o.whole && tf === '1d' ? candles(id, tf, o).then((l) => entire(market(id), l, o.rank || 1)) : candles(id, tf, o)), closed, pack, since, tick, stream, board, quotes, whole, broker, checkBroker, bridgeHere: servedByBridge, brokerShift, brokerToUTC, brokerTime, getJSON, dayLink, dayBars, holes: (id, l) => holes(market(id), l), mend: (id, l) => mend(market(id), l), remake(id, l, small) { const m = market(id), k = foundOf(m), r = remake(holes(m, l).filter((d) => !k[d]), small); for (const d of r.none) r.o[d] = 0; if (Object.keys(r.o).length) keepFound(m, r.o); return mend(m, l); } };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.Feeds;
})(typeof window !== 'undefined' ? window : globalThis);
