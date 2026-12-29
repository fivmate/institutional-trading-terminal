/**
 * Institutional Trading Terminal // Every market there is
 * Turns the measured list (markets_data.js) into markets the terminal can open, keeps your favourites and finds a market by any of its names.
 * The eight tested markets live in feeds.js. Everything here can be opened, watched and practised on, but no strategy was tested on it.
 */
window.Markets = (function () {
  'use strict';
  const F = window.Feeds, D = window.MARKET_DATA, DAY = 864e5, LIST = 'ict_v5_pairs', FAVS = 'ict_v5_favs', MOST = 20;
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (_) { return d; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* storage full or blocked */ } };
  const GROUPS = [['index', 'Indices'], ['metal', 'Metals and energy'], ['fx', 'Currencies'], ['crypto', 'Crypto'], ['share', 'Shares']];
  /* the tested eight: the names people look for */
  const EIGHT = {
    QQQ: ['US100', 'The 100 biggest companies of the Nasdaq', 'index', 'nas100 us100 ustec nq ndx tech qqq'], SPY: ['US500', '500 big US companies', 'index', 'sp500 spx us500 es snp spy sp'], 'XAU/USD': ['XAUUSD', 'One ounce in US dollars', 'metal', 'xau gc bullion'], PAXGUSDT: ['PAXG/USDT', 'A token for one ounce of gold, day and night', 'metal', 'paxg pax crypto'],
    BTCUSDT: ['BTC/USDT', 'Bitcoin in US dollars, day and night', 'crypto', 'btc xbt'], ETHUSDT: ['ETH/USDT', 'Ethereum in US dollars, day and night', 'crypto', 'eth ether'], 'EUR/USD': ['EURUSD', 'Euro, US dollar', 'fx', 'eur 6e fiber'], 'GBP/USD': ['GBPUSD', 'British pound, US dollar', 'fx', 'gbp 6b cable sterling']
  };
  const DOLLAR = new Set(['USDT', 'USDC', 'FDUSD', 'USD1', 'U', 'USD', 'RLUSD', 'USDS', 'TUSD', 'BUSD']), CASH = new Set([...DOLLAR, 'USDE', 'DAI', 'BFUSD', 'XUSD', 'RWUSD', 'FRAX', 'EURI', 'EUR', 'AEUR', 'KGST', 'USDP']), MONEY = { TRY: 'Turkish lira', EUR: 'euro', BRL: 'Brazilian real', JPY: 'Japanese yen', IDR: 'Indonesian rupiah', ZAR: 'South African rand', ARS: 'Argentine peso', MXN: 'Mexican peso', COP: 'Colombian peso', KZT: 'Kazakh tenge', AED: 'UAE dirham', THB: 'Thai baht' };
  /* the money a market is priced in */
  const PRICED = { DE30: 'EUR', FR40: 'EUR', STOXX50: 'EUR', UK100: 'GBP', JP225: 'JPY', HK50: 'HKD', AUS200: 'AUD' }, cash = (code, group) => PRICED[code] || (group === 'fx' || /^(XAU|XAG|BTC)[A-Z]{3}$/.test(code) ? code.slice(3) : 'USD');
  const list = [], by = new Map(), gone = new Set(), skip = new Set((D.skip || '').split(' '));
  function put(m) { if (by.has(m.id)) return; by.set(m.id, m); list.push(m); return m; }

  for (const m of F.MARKETS) { const [sub, about, group, find] = EIGHT[m.id]; put(Object.assign(m, { sub, about, group, find, cur: 'USD', rank: list.length })); }
  function bi(line) {
    const [code, name, what, group, kind, digits, ppm, pair, find] = line.split('|'), cost = ppm / 1e6, p = pair.replace('-', ''), about = kind === 'stock' ? 'Share, traded in New York' : group === 'share' ? 'A token that follows the share, day and night' : what;
    return { id: code, name, short: group === 'fx' ? code.slice(0, 3) : code.replace(/USDT?$/, ''), sub: group === 'fx' ? code : code.replace(/USDT$/, ''), about, group, kind, src: 'biquote', code, digits: +digits, cost, floor: cost * 0.6, pair: p || undefined, flip: /-$/.test(pair) || undefined, cur: cash(code, group), find: find || '', rank: 20 + list.length };
  }
  function bin(base, quote, digits, at) {
    const share = D.shares[base], coin = D.coins[base] || base, usd = DOLLAR.has(quote), first = quote === 'USDT', name = `${share ? `${share} token` : coin}${first ? '' : ` / ${quote}`}`;
    return { id: base + quote, name, short: base, sub: `${base}/${quote}`, about: share ? `A token that follows the share, day and night, on Binance` : `${coin} in ${usd ? `US dollars (${quote})` : MONEY[quote] || D.coins[quote] || quote}, on Binance`, group: share ? 'share' : 'crypto', kind: 'crypto', src: 'binance', code: base + quote, digits, cost: 0.0015, pair: usd && !share && !CASH.has(base) && base !== 'BTC' && base !== 'PAXG' && base !== 'XAUT' ? 'BTCUSDT' : undefined, cur: usd ? 'USD' : quote, find: share ? base.slice(0, -1).toLowerCase() : '', rank: 500 + at + (first ? 0 : quote === 'USDC' ? 2000 : 4000) };
  }
  for (const l of D.biquote.split('\n')) put(bi(l));
  for (const q in D.binance) D.binance[q].split(' ').forEach((x, i) => { const k = x.lastIndexOf(':'); put(bin(x.slice(0, k), q, +x.slice(k + 1), i)); });
  try { const s = read(LIST, null); if (s) { for (const x of s.coin || []) put(bin(x[0], x[1], x[2], 900)); for (const x of s.line || []) put(bi(x)); for (const k of s.gone || []) gone.add(k); } } catch (_) { /* a damaged list */ }
  for (const m of list) if (m.pair && !by.has(m.pair)) m.pair = by.has(m.pair.replace('/', '')) ? m.pair.replace('/', '') : undefined;
  F.add(list);

  /* ---- once a day the list is compared with what the exchanges trade now: new pairs come in, closed ones go out */
  let busy = null;
  function refresh() {
    const s = read(LIST, {}); if (busy || F.now() - (s.at || 0) < DAY) return busy || Promise.resolve(false);
    busy = (async () => {
      const [a, b] = await Promise.allSettled([F.getJSON('https://data-api.binance.vision/api/v3/exchangeInfo?permissions=SPOT&showPermissionSets=false&symbolStatus=TRADING', 2e4), F.getJSON('https://biquote.io/api/symbols?quotedWithinDays=7', 2e4)]), out = { at: F.now(), coin: s.coin || [], line: s.line || [], gone: [] };
      if (a.status === 'fulfilled' && (a.value.symbols || []).length > 500) {
        const open = new Set(); for (const x of a.value.symbols) { const f = (x.filters || []).find((z) => z.filterType === 'PRICE_FILTER'), t = String((f && f.tickSize) || '0.01').replace(/0+$/, ''), m = by.get(x.symbol); open.add(x.symbol); if (!m) { const q = [x.baseAsset, x.quoteAsset, t.includes('.') ? t.split('.')[1].length : 0]; out.coin.push(q); put(bin(...q, 900)); } }
        for (const m of list) if (m.src === 'binance' && !open.has(m.code)) out.gone.push(m.id);
      } else out.gone.push(...[...gone].filter((k) => by.get(k) && by.get(k).src === 'binance'));
      if (b.status === 'fulfilled' && b.value.length > 200) {
        const open = new Set(b.value.map((x) => x.name)); for (const m of list) if (m.src !== 'binance' && !open.has(m.code)) out.gone.push(m.id);
        for (const x of b.value) { if (by.has(x.name) || skip.has(x.name) || !/^[A-Z0-9]{2,16}USDT$/.test(x.name) || x.type !== 'Stock') continue; const t = x.name.slice(0, -4), n = String(x.description || t).replace(/[|<>\n]/g, ' ').slice(0, 40); if (by.has(t) || by.has(`${t}BUSDT`)) continue; const l = `${x.name}|${n} token|${t}, a token that follows the share, day and night|share|crypto|${Math.max(2, +x.digits || 2)}|2000||${t.toLowerCase()}`; out.line.push(l); put(bi(l)); }
      } else out.gone.push(...[...gone].filter((k) => by.get(k) && by.get(k).src !== 'binance'));
      if (a.status !== 'fulfilled' && b.status !== 'fulfilled') return false; gone.clear(); out.gone.forEach((k) => gone.add(k)); write(LIST, out); F.add(list); return true;
    })().catch(() => false).finally(() => { busy = null; });
    return busy;
  }

  /* ---- finding: by code, by name, by the names traders use */
  const plain = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, '');
  const flat = (t) => plain(t).replace(/[^\p{L}\p{N}]+/gu, '');
  function card(m) { return m._k || (m._k = { code: flat(m.sub), id: flat(m.code), base: flat(m.short), name: plain(m.name), words: plain(`${m.name} ${m.about}`).split(/[^\p{L}\p{N}]+/u).filter(Boolean), also: m.find ? m.find.split(' ') : [] }); }
  function points(m, word) {
    const k = card(m); if (k.code === word || k.id === word) return 100; if (k.also.includes(word)) return 96; if (k.base === word) return 92; if (flat(k.name) === word) return 94; if (k.name.startsWith(word)) return 80; if (k.code.startsWith(word) || k.id.startsWith(word)) return 74;
    if (k.words.includes(word)) return 66; if (k.also.some((x) => x.startsWith(word))) return 62; if (word.length > 1 && k.words.some((x) => x.startsWith(word))) return 56; if (word.length > 2 && (k.id.includes(word) || k.name.includes(word))) return 30; return 0;
  }
  function find(text, group) {
    const all = list.filter((m) => !gone.has(m.id) && (!group || m.group === group)), q = plain(text).trim(); if (!q) return all;
    const one = flat(q), words = q.split(/[^\p{L}\p{N}]+/u).filter(Boolean), out = [];
    for (const m of all) { let s = one ? points(m, one) : 0; if (words.length > 1) { let sum = 0; for (const w of words) { const p = points(m, w); if (!p) { sum = 0; break; } sum += p; } s = Math.max(s, sum / words.length); } if (s) out.push([s - Math.min(m.rank, 6000) / 1000 + (m.tested ? 3 : 0), m]); }
    return out.sort((a, b) => b[0] - a[0]).map((x) => x[1]);
  }

  /* ---- the markets that come first everywhere: gold, Nasdaq, S&P 500, euro, Bitcoin. In the beginning they are also the favourites, and favourites stand on the board */
  const FIRST = ['XAU/USD', 'QQQ', 'SPY', 'EUR/USD', 'BTCUSDT'], START = FIRST, ears = []; let favs = (Array.isArray(read(FAVS, null)) ? read(FAVS, null) : START).filter((id) => by.has(id)).slice(0, MOST), fresh = false;
  /* once: a board from before gets this order too. The first eight of the old terminal become these five, and favourites of your own stay behind them */
  if (!read('ict_v8_first', 0)) { const had = read(FAVS, null); fresh = true; if (Array.isArray(had)) { favs = had.join() === 'QQQ,SPY,XAU/USD,PAXGUSDT,BTCUSDT,ETHUSDT,EUR/USD,GBP/USD' ? FIRST.slice() : [...FIRST, ...favs.filter((id) => !FIRST.includes(id))].slice(0, MOST); write(FAVS, favs); } write('ict_v8_first', 1); }
  const tell = () => ears.forEach((f) => f()), save = () => { write(FAVS, favs); tell(); };
  addEventListener('storage', (e) => { if (e.key === FAVS) { const l = read(FAVS, START); if (Array.isArray(l)) { favs = l.filter((id) => by.has(id)); tell(); } } });

  return {
    GROUPS, MOST, FIRST, fresh, all: () => list.filter((m) => !gone.has(m.id)), count: () => list.length - gone.size, find, refresh, group: (id) => (GROUPS.find((g) => g[0] === id) || [])[1],
    get favs() { return favs; }, isFav: (id) => favs.includes(id), onFavs: (f) => ears.push(f),
    /* gives false when the board is full */
    fav(id, on = !favs.includes(id)) { if (!by.has(id) || on === favs.includes(id)) return true; if (on && favs.length >= MOST) return false; favs = on ? [...favs, id] : favs.filter((x) => x !== id); save(); return true; },
    move(id, to) { const i = favs.indexOf(id); if (i < 0) return; const l = favs.filter((x) => x !== id); l.splice(Math.max(0, Math.min(l.length, to)), 0, id); if (l.join() !== favs.join()) { favs = l; save(); } }
  };
})();
