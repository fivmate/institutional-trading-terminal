/**
 * Institutional Trading Terminal // AI Pilot, the senses
 *
 * What it sees besides candles, all of it free and open to everyone:
 *   1. Order flow : who pushes, buyers or sellers? For 17 markets, from the open trades of contracts that follow the same price.
 *                   Gold, silver, oil, Nasdaq, S&P 500 and coins have such contracts. Currencies and the other indices have none.
 *   2. Liquidity  : where do orders wait? The order book of the one market you look at, twice a second.
 *   3. Movement   : a jump or a one-sided rush is noticed within a minute, and put next to the headline that came just before.
 *   4. World news : headlines of ten official news desks. Each one is watched for ten minutes: did the market care?
 * Tested on a year of five minute candles: order flow did not foretell the direction (50 to 55 of 100 right). So it informs, it never trades.
 */
window.Senses = (function () {
  'use strict';
  const A = window.App, F = window.Feeds, E = window.ICTEngine, N = window.NewsRadar, SEC = 1000, MIN = 6e4, HOUR = 36e5, DAY = 864e5, KEY = 'ict_v6_senses', API = 'https://fapi.binance.com';
  const SYM = { 'XAU/USD': 'XAUUSDT', QQQ: 'QQQUSDT', SPY: 'SPYUSDT', BTCUSDT: 'BTCUSDT', ETHUSDT: 'ETHUSDT', XAGUSD: 'XAGUSDT', USOIL: 'CLUSDT', UKOIL: 'BZUSDT', XNGUSD: 'NATGASUSDT', XCUUSD: 'COPPERUSDT', XPTUSD: 'XPTUSDT', SOLUSDT: 'SOLUSDT', XRPUSDT: 'XRPUSDT', BNBUSDT: 'BNBUSDT', DOGEUSDT: 'DOGEUSDT', ADAUSDT: 'ADAUSDT', LTCUSDT: 'LTCUSDT' }, IDS = Object.keys(SYM);
  const S = { on: true, ...A.read(KEY, {}) }, ln = (a, b) => Math.log(a / b), clamp = A.clamp, name = (id) => (F.market(id) || { name: id }).name;
  const has = (id) => !!SYM[id];

  /* ============================================================ 1. order flow of all 17 markets, once a minute. bar: [time, open, high, low, close, money, trades, money of buyers] */
  const flow = new Map(), bar = (k) => [k[0], +k[1], +k[2], +k[3], +k[4], +k[7], +k[8], +k[10]]; let polling = false, polled = 0, down = 0;
  async function one(id) {
    const f = flow.get(id) || flow.set(id, { id, bars: [], hours: null, note: 0 }).get(id), full = f.bars.length < 300 || F.now() - f.bars[f.bars.length - 1][0] > 90 * MIN;
    const l = (await F.getJSON(`${API}/fapi/v1/klines?symbol=${SYM[id]}&interval=1m&limit=${full ? 490 : A.clamp(Math.ceil((F.now() - f.bars[f.bars.length - 1][0]) / MIN) + 2, 2, 99)}`, 9000)).map(bar); if (!l.length) return; f.bars = full ? l : [...f.bars.filter((b) => b[0] < l[0][0]), ...l].slice(-490); f.at = F.now();
    if (!f.hours || F.now() - f.hoursAt > 6 * HOUR) { const h = (await F.getJSON(`${API}/fapi/v1/klines?symbol=${SYM[id]}&interval=1h&limit=337`, 9000)).map(bar); f.hoursAt = F.now(); f.hours = usual(h.slice(0, -1)); }
  }
  /* what is usual in every hour of the week: money, trades and the size of the move. Two weeks back */
  function usual(h) { const m = new Map(), put = (k, b) => { const a = m.get(k) || m.set(k, [0, 0, 0, 0]).get(k); a[0]++; a[1] += b[5]; a[2] += b[6]; a[3] += ln(b[2], b[3]); }; for (const b of h) { put(hourOf(b[0]), b); put('all', b); } return m; }
  const hourOf = (t) => { const d = new Date(t), w = d.getUTCDay(); return `${w === 0 || w === 6 ? 'w' : 'd'}${d.getUTCHours()}`; };
  const norm = (f, t) => { const a = f.hours && (f.hours.get(hourOf(t)) || f.hours.get('all')); return a && a[0] ? { money: a[1] / a[0] / 60, trades: a[2] / a[0] / 60, move: a[3] / a[0] } : null; };
  /* the last n minutes of one market: share of the buyers, money, times the usual, move */
  function sum(id, n, skip = 0) {
    const f = flow.get(id); if (!f || !f.bars.length || F.now() - f.at > 4 * MIN) return null; /* this market has not answered for a while */ const end = f.bars.length - skip, l = f.bars.slice(Math.max(0, end - n), end); if (!l.length) return null; const money = l.reduce((a, b) => a + b[5], 0), buy = l.reduce((a, b) => a + b[7], 0), trades = l.reduce((a, b) => a + b[6], 0), u = norm(f, l[l.length - 1][0]);
    return { n: l.length, money, buy, share: money ? buy / money : 0.5, trades, times: u && u.money ? money / l.length / u.money : null, move: l[l.length - 1][4] / l[0][1] - 1, from: l[0][0], size: Math.max(...l.map((b) => b[2])) / Math.min(...l.map((b) => b[3])) - 1, usual: u ? u.move * Math.sqrt(l.length / 60) : null };
  }
  async function poll() {
    if (polling || !S.on) return; polling = true; let ok = 0; try { const l = IDS.slice(); await Promise.all(Array.from({ length: 4 }, async () => { while (l.length) { const id = l.shift(); try { await one(id); ok++; } catch (_) { /* the next minute asks again */ } } })); } finally { polling = false; }
    down = ok ? 0 : down + 1; if (ok) { polled = F.now(); if (A.lead) { watch(); react(); } A.emit('sense', 'flow'); }
  }

  /* ============================================================ 3. movement: only what is rare, at most one note for a market in half an hour */
  const notes = () => A.read('ict_v6_notes', []);
  function note(id, text, kind, x = {}) { const l = notes(); l.unshift({ t: F.now(), id, text, kind, ...x }); A.write('ict_v6_notes', l.slice(0, 60)); flow.get(id).note = F.now(); A.emit('sense', 'note', l[0]); }
  const manyTimes = (v) => (v < 2.75 ? 'more than twice' : v < 3.5 ? 'three times' : v < 4.5 ? 'four times' : v < 5.5 ? 'five times' : v < 10.5 ? `${Math.round(v)} times` : 'more than ten times');
  function watch() {
    for (const id of IDS) {
      const f = flow.get(id), m = F.market(id); if (!f || !f.hours || F.now() - (f.note || 0) < 30 * MIN || F.now() - f.at > 2 * MIN || !E.marketOpen(F.now(), m.kind)) continue; const s = sum(id, 5, 1); if (!s || s.n < 5 || !s.usual || s.times == null) continue;
      const far = Math.abs(s.move) / s.usual, up = s.move > 0, big = s.share > 0.5 ? s.share / (1 - s.share) : (1 - s.share) / s.share;
      if (far > 1.9 && s.times > 1.5) { const n = near(id); note(id, `${m.name} ${up ? 'rose' : 'fell'} ${A.pct(Math.abs(s.move), 2).replace('+', '')} in five minutes, with ${s.times > 2 ? `${manyTimes(s.times)} ` : 'more than '}the usual money.`, 'move', { move: s.move, times: +far.toFixed(1), why: n ? [n.source, n.text, n.url || ''] : null }); }
      else if (big > 2.6 && s.times > 2.5) note(id, `${m.name}: ${s.share > 0.5 ? 'buyers were' : 'sellers were'} ${big > 4.5 ? 'more than 4' : Math.round(big)} to 1 for five minutes, with ${manyTimes(s.times)} the usual money.`, 'rush', { share: s.share });
    }
  }
  /* the newest headline about this market in the last quarter hour */
  const near = (id) => N.wire().find((x) => x.news && x.mk && x.mk.includes(id) && F.now() - x.ts < 15 * MIN) || null;

  /* ============================================================ 4. world news. Only what can move a market is kept */
  const DESKS = [['reuters.com', 'Reuters'], ['bloomberg.com', 'Bloomberg'], ['cnbc.com', 'CNBC'], ['wsj.com', 'Wall Street Journal'], ['apnews.com', 'AP'], ['marketwatch.com', 'MarketWatch'], ['financialtimes.com', 'Financial Times'], ['asia.nikkei.com', 'Nikkei Asia'], ['federalreserve.gov', 'Federal Reserve'], ['ecb.europa.eu', 'ECB']];
  const TOPICS = [
    ['Interest rates', 'MACRO', ['XAU/USD', 'QQQ', 'SPY'], /\b(fed|fomc|federal reserve|fed chair|rate (cut|hike|decision|rise)s?|interest rates?|central banks?|ecb|lagarde|bank of (japan|england|canada|korea)|boj|treasury (yield|bond|note)s?|treasuries|bond (yield|market|sell-?off)s?|yields?|monetary policy)\b/i],
    ['US economy', 'MACRO', ['SPY', 'QQQ', 'XAU/USD'], /\b(inflation|cpi|pce|ppi|consumer (price|confidence|spending|sentiment)s?|jobs report|payrolls?|unemployment|jobless claims|gdp|recession|retail sales|durable goods|home sales|economic growth|federal deficit|government shutdown|debt ceiling)\b/i],
    ['Gold and metals', 'GOLD', ['XAU/USD', 'XAGUSD', 'XCUUSD'], /\b(gold (price|falls|rises|hits|jumps|slips|gains|drops|climbs|rally|futures|holds|steady)|bullion|(price of|spot|record) gold|silver (price|falls|rises|futures|hits)|precious metals?|copper|platinum|palladium|aluminium|aluminum)\b/i],
    ['Oil and gas', 'MACRO', ['USOIL', 'UKOIL', 'XNGUSD'], /\b(oil (price|prices|falls|rises|futures|output|supply|tanker|tankers|field|exports?|sanctions|production)|crude|brent|wti|opec\+?|gasoline|diesel|natural gas|lng|strait of hormuz|refinery|refineries|barrels?)\b/i],
    ['Coins', 'CRYPTO', ['BTCUSDT', 'ETHUSDT'], /\b(bitcoin|btc|crypto|cryptocurrenc(y|ies)|ethereum|ether|solana|stablecoins?|coinbase|binance|blockchain)\b/i],
    ['Trade and tariffs', 'MACRO', ['SPY', 'QQQ', 'XAU/USD'], /\b(tariffs?|trade (war|deal|talks|truce|pact|deficit|surplus)|sanctions?|export (controls?|curbs?|ban)|chip (exports?|sales|ban|curbs)|rare earths?|import duties)\b/i],
    ['War and conflict', 'MACRO', ['XAU/USD', 'USOIL', 'SPY'], /\b(war|ceasefire|missiles?|air ?strikes?|drone (attack|strike)s?|invasion|troops|iran|israel|gaza|ukraine|houthis?|hezbollah|nuclear (talks|deal|program|weapons?)|taiwan strait|military (action|operation|strike)s?)\b/i],
    ['Currencies', 'MACRO', ['XAU/USD', 'EUR/USD'], /\b((us |u\.s\. )?dollar (falls|rises|index|slips|gains|weakens|strengthens|hits|drops|jumps)|(the|weak(er)?|strong(er)?) (dollar|euro|yen|pound|yuan)|sterling|forex|currency (market|intervention)s?|yen (falls|rises|weakens|slips|hits))\b/i],
    ['Shares', 'MACRO', ['QQQ', 'SPY'], /\b(stock market|wall street|s&p 500|nasdaq|dow jones|stocks? (fall|rise|rally|slide|slump|jump|drop|gain|climb|tumble|sell-?off|surge|sink|open|close|edge|slip|futures)s?|stocks|shares? (fall|rise|jump|drop|surge|slump|tumble|soar|plunge|slide|sink|climb|gain)s?|share price|earnings|profit warning|nvidia|ai bubble|chipmakers?|market (rout|crash|rally|turmoil|value)|bear market|bull market|ipo)\b/i]
  ];
  /* what sounds like the topic and still moves nothing: talk shows, lists, live pages, courts, one small company */
  const CHAT = /\b(scams?|scammers?|phishing|fraud alerts?|be suspicious|beware|podcast|newsletter|opinion|op-?ed|quiz|listen|sign up|subscribe|follow (all|along|live|our|the latest)|here (are|is)|here['\u2019]s (how|why|what)|things to (know|watch)|what (you|to|we) (need to )?know|how to|column(ist)?|essay|interview with|in (photos|pictures)|obituar(y|ies)|lawsuits?|sues?|sued|on trial|charged with|arrest(ed|s)?|sentenced|stolen|theft|smuggl\w+|fda|vaccines?|therapy|museum|movie|film|novel|students?|retirees?|401\(?k\)?|personal finance|your (money|portfolio|savings|wallet)|cramer|santa|christmas|lottery|letter to|apologi\w+|wealthy|everyday investors|fund investors|investors (should|need)|investing (themes?|strateg\w+|ideas?|tips?)|weekend reads|(an|one|this|contrarian|former) (analysts?|strategist|trader)|according to an? \w+|tax (bills?|loss\w*)|etfs?|best stocks|top (market )?movers|biggest moves|live updates|explained|memoir|gifts?|women|cannabis|features team|episode|your week in|rollercoaster|dividend|cheap valuation|chart pattern|death cross|bubble)\b/i;
  /* prices that really moved */
  const MOVED = /\b(ris(e|es|ing)|rose|gain(s|ed)?|fall(s|ing)?|fell|slid(e|es)?|slump\w*|drop(s|ped)?|jump(s|ed)?|surg(e|es|ed)|sinks?|sank|tumbl\w+|plung\w+|rall(y|ies|ied)|climb(s|ed)?|dips?|slip(s|ped)?|higher|lower|record (high|low)s?|sell-?off|rout|crash(es|ed)?|rebound(s|ed)?|(winning|losing) streak|profit warning|hit global|halt(s|ed)?|pull(s|ed)? back)\b/i;
  const WHOLE = /\b(stock markets?|wall street|s&p 500|nasdaq|dow|stocks|stock futures|ftse|dax|nikkei|hang seng|kospi|stoxx|cac 40|indexes|indices|chipmakers?|tech shares|market (rout|crash|rally|turmoil)|nvidia|apple|microsoft|amazon|alphabet|google|meta|tesla|broadcom|tsmc|asml|openai)\b/i;
  const FORCE = /\b(strikes?|attack(s|ed)?|ceasefire|truce|missiles?|invasion|invades?|troops|deal|talks|sanctions?|escalat\w+|retaliat\w+|hormuz|drones?|bomb\w*|explosions?|nuclear|blockade|tankers?)\b/i, TALK = /\b(testif\w+|hearing|senators?|senate|lawmakers?|congress|polls?|protest\w*|refugees?|funeral|veterans?|documentary)\b/i;
  const topic = (s) => { const t = TOPICS.find((x) => x[3].test(s)); return !t || CHAT.test(s) || /\?/.test(s) || (t[0] === 'Shares' && (!WHOLE.test(s) || !MOVED.test(s))) || (t[0] === 'War and conflict' && (!FORCE.test(s) || TALK.test(s))) ? null : t; };
  /* the text without the address, tags and pictures in it */
  const tidy = (s) => String(s || '').replace(/https?:\/\/\S+/g, '').replace(/\b[\w-]+(\.[\w-]+)+\/\S*/g, '').replace(/#(\w+)/g, '$1').replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F\u200D]/gu, '').replace(/^\W*(breaking( news)?|just in|new|exclusive|urgent|watch|listen)\s*[:|-]\s*/i, '').replace(/\s+/g, ' ').trim();
  let reading = false, readAt = 0, desksOk = 0;
  async function news() {
    if (reading || !S.on || !A.lead) return 0; reading = true; let added = 0, ok = 0; const first = !readAt;
    try {
      await Promise.all(DESKS.map(async ([who, title]) => {
        try {
          const d = await F.getJSON(`https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?actor=${who}&limit=${first ? 30 : 12}&filter=posts_no_replies`, 12e3); ok++;
          for (const { post, reason } of d.feed || []) {
            if (reason || !post || !post.record) continue; const ts = Date.parse(post.record.createdAt), ex = post.embed && post.embed.external; if (!(ts > F.now() - 12 * HOUR) || ts > F.now() + 5 * MIN) continue;
            const raw = tidy(post.record.text), head = tidy(ex && ex.title), text = (raw.length > 24 && raw.length <= 170 ? raw : head || raw).slice(0, 178), t = topic(`${raw} ${head}`); if (!t || text.length < 24) continue;
            const link = (ex && ex.uri) || ((post.record.facets || []).flatMap((x) => x.features || []).find((x) => x.uri) || {}).uri || '';
            if (N.post({ tag: t[1], source: title, text, urgent: /^\W*(breaking|just in|urgent)\b/i.test(post.record.text), key: `bs_${post.uri.split('/').pop()}`, ts: Math.min(ts, F.now()), url: /^https:\/\//.test(link) ? link : '', topic: t[0], mk: t[2], news: true })) added++;
          }
        } catch (_) { /* this desk is silent for now */ }
      }));
    } finally { reading = false; readAt = F.now(); desksOk = ok; } if (added) A.emit('sense', 'news', added); return added;
  }
  /* how the desks put one piece of news in the hour after it. The best headline has the number in it and says how that compares with what was expected. Gives [text, desk, address, how sure] */
  const EARLY = /\b(ahead of|before (the|today)|await\w*|waiting for|preview|futures|to watch|what (it|this|that|to|the)|here['\u2019]?s|live|due (out|at|on|today)|will (be|show|reveal|get)|(is|are) (expected|forecast|set|likely) to|could|might|should|why|how|traders? (bet|see)|week ahead|coming up|later today|minutes until)\b|\?/i, VERSUS = /\b(expect\w*|forecasts?|estimat\w+|consensus|surpris\w+|unexpected(ly)?|predict\w+|hotter|cooler|(better|worse|higher|lower|stronger|weaker|faster|slower|more|less|fewer) than)\b/i, FIGURE = /\d\s?(%|percent|percentage|basis|bps|k\b|thousand|million|billion)|\b\d{1,3},\d{3}\b|\b(quarter|half)[- ](a[- ])?(percentage[- ])?point\b|\b(unchanged|flat)\b/i;
  const DONE = /\b(rais(e|es|ed)|hik(e|es|ed)|cuts?|lower(s|ed)?|holds?|held|keeps?|kept|leaves?|left|approv(es|ed)|delivers?|delivered)\b.{0,60}\b(rates?|points?|borrowing costs)\b/i;
  /* other countries publish in the same minute: Canada its jobs together with the US. Such a headline does not belong to US news */
  const ABROAD = /\b(canad\w+|mexic\w+|brazil\w*|uk|u\.k\.|brit(ain|ish)|euro(pe\w*| ?zone| area)|german\w*|france|french|ital(y|ian\w*)|spain|spanish|swiss|switzerland|swed\w+|norw\w+|turk(ey|ish)|russia\w*|japan\w*|chin(a|ese)|indian?s?|korea\w*|taiwan\w*|australia\w*|new zealand|south africa\w*)\b/i, HOME = /\bU\.?S\.?(?![a-z])|\b(United States|America\w*|Fed|Federal Reserve|FOMC|Washington|[Nn]on-?farm)\b/, foreign = (x) => { const a = x.search(ABROAD), h = x.search(HOME); return a < 0 ? 0 : h < 0 ? 2 : a < h ? 1 : 0; };
  async function said(ts, re, us, rate) {
    const at = Math.min(F.now(), ts + 75 * MIN), l = DESKS.filter(([d]) => d !== 'asia.nikkei.com' && (d !== 'ecb.europa.eu' || !us) && (d !== 'federalreserve.gov' || us)), all = []; let ok = 0;
    await Promise.all(l.map(async ([who, title]) => {
      try {
        const d = await F.getJSON(`https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?actor=${who}&limit=40&filter=posts_no_replies&cursor=${encodeURIComponent(new Date(at).toISOString())}`, 12e3); ok++;
        for (const { post, reason } of d.feed || []) {
          if (reason || !post || !post.record) continue; const t = Date.parse(post.record.createdAt), min = (t - ts) / MIN, ex = post.embed && post.embed.external; if (!(min >= -0.5 && min <= 75)) continue; const link = (ex && ex.uri) || ((post.record.facets || []).flatMap((x) => x.features || []).find((x) => x.uri) || {}).uri || '';
          for (const s of new Set([tidy(post.record.text), tidy(ex && ex.title)])) { if (s.length < 24 || s.length > 190 || !re.test(s) || EARLY.test(s) || /\bmay\b/.test(s) || !/^https:\/\//.test(link) || (us && foreign(s) === 2)) continue; all.push([s, title, link, (FIGURE.test(s) ? 3 : 0) + (VERSUS.test(s) ? 3 : 0) + (rate ? (DONE.test(s) ? 3 : -2) : 0) - (/^(federalreserve|ecb)/.test(who) ? 3 : 0) + (min <= 20 ? 2 : min <= 45 ? 1 : 0) + (s.length <= 130 ? 0.5 : 0) - (CHAT.test(s) ? 4 : 0) - (us && foreign(s) ? 4 : 0) - (/\b(stocks|shares|wall street|dow|s&p|nasdaq|bitcoin|gold|yields?|dollar)\b/i.test(s) ? 1.5 : 0) - min / 100]); }
        }
      } catch (_) { /* this desk is silent for now */ }
    }));
    if (!ok) throw new Error('no desk answers'); all.sort((a, b) => b[3] - a[3]); const z = all[0]; return z && z[3] >= 3 ? [z[0], z[1], z[2], +z[3].toFixed(1)] : null;
  }
  /* did the market care? Ten minutes after a headline the move is compared with what is usual in that hour */
  function react() {
    let any = false; for (const x of N.wire()) {
      if (!x.mk || x.rx || F.now() - x.ts < 11 * MIN || F.now() - x.ts > 6 * HOUR) continue; let best = null;
      for (const id of x.mk) { const f = flow.get(id), m = F.market(id); if (!f || !f.hours || !m || !E.marketOpen(x.ts, m.kind)) continue; const i = f.bars.findIndex((b) => b[0] > x.ts - MIN), j = f.bars.findIndex((b) => b[0] >= x.ts + 10 * MIN); if (i < 0 || j < 0 || f.bars[i][0] > x.ts + 2 * MIN) continue; const u = norm(f, x.ts), move = f.bars[j][1] / f.bars[i][1] - 1, times = u && u.move ? Math.abs(move) / (u.move * Math.sqrt(1 / 6) * 0.6) : 0; if (!best || times > best[2]) best = [id, +move.toFixed(5), +times.toFixed(1)]; }
      if (best) { N.mark(x.id, { rx: best }); any = true; }
    } if (any) A.emit('sense', 'news', 0);
  }

  /* ============================================================ how the crowd stands: share of the accounts that are long */
  const crowd = new Map(); let crowdAt = 0;
  async function people() { if (F.now() - crowdAt < 5 * MIN) return; crowdAt = F.now(); const l = IDS.slice(); await Promise.all(Array.from({ length: 3 }, async () => { while (l.length) { const id = l.shift(); try { const r = await F.getJSON(`${API}/futures/data/globalLongShortAccountRatio?symbol=${SYM[id]}&period=5m&limit=1`, 9000); if (r && r[0]) crowd.set(id, +r[0].longAccount); } catch (_) { /* not for every market */ } } })); A.emit('sense', 'flow'); }

  /* ============================================================ 2. liquidity: every trade and the order book of one market, while you look at it */
  const T = { id: null, cols: [], ready: false, state: '', since: 0 }; let sock = null, bids = new Map(), asks = new Map(), last = 0, wait = [], beat = 0, clock = 0, round = 0, sec = null, big = [];
  const fineOf = (p) => { const x = p * 0.00005, e = 10 ** Math.floor(Math.log10(x)), k = x / e; return (k < 1.5 ? 1 : k < 3.5 ? 2 : k < 7.5 ? 5 : 10) * e; }, HALF = 160; /* rows above and below the price: 0.8% each way */
  function listen(id) {
    if (!has(id) || !S.on) { hush(); return false; } if (T.id === id && sock) return true; hush(); const me = ++round, s = SYM[id].toLowerCase(); Object.assign(T, { id, cols: [], ready: false, state: 'wait', since: F.now(), fine: 0, price: 0, tries: 0 }); big = []; bids = new Map(); asks = new Map(); last = 0; wait = [];
    const connect = () => {
      if (me !== round) return; const w = sock = [new WebSocket(`wss://fstream.binance.com/market/stream?streams=${s}@aggTrade`), new WebSocket(`wss://fstream.binance.com/public/stream?streams=${s}@depth@500ms`)]; beat = Date.now();
      w[0].onmessage = (m) => { if (me !== round) return; const d = JSON.parse(m.data).data; beat = Date.now(); trade(+d.p, +d.q * +d.p, !d.m, d.T); };
      w[1].onmessage = (m) => { if (me !== round) return; const d = JSON.parse(m.data).data; beat = Date.now(); if (!last) { wait.push(d); if (wait.length === 1) book(id, me); } else change(d, me, id); };
      w.forEach((x) => { x.onclose = () => { if (me === round && sock === w) { sock = null; T.state = 'lost'; w.forEach((y) => y.close()); last = 0; wait = []; setTimeout(connect, Math.min(20e3, 1500 * 2 ** T.tries++)); } }; });
    };
    connect(); clearInterval(clock); clock = setInterval(second, SEC); return true;
  }
  function hush() { round++; clearInterval(clock); if (sock) { const w = sock; sock = null; w.forEach((x) => { x.onclose = null; x.onmessage = null; try { x.close(); } catch (_) { /* gone */ } }); } T.id = null; T.ready = false; T.state = ''; }
  /* the whole book once, then only the changes. A gap in the numbers means: ask again */
  async function book(id, me) {
    try { const d = await F.getJSON(`${API}/fapi/v1/depth?symbol=${SYM[id]}&limit=1000`, 9000); if (me !== round) return; bids = new Map(d.bids.map((x) => [+x[0], +x[1]])); asks = new Map(d.asks.map((x) => [+x[0], +x[1]])); last = d.lastUpdateId; T.reach = [+d.bids[d.bids.length - 1][0], +d.asks[d.asks.length - 1][0]]; const l = wait.filter((x) => x.u >= last); wait = []; let f = true; for (const x of l) { if (!f || x.U <= last) { apply(x); f = false; } } if (!T.fine) T.fine = fineOf(+d.bids[0][0]); T.ready = true; T.state = 'live'; T.tries = 0; if (!T.price) T.price = (+d.bids[0][0] + +d.asks[0][0]) / 2; second(); }
    catch (_) { if (me === round) setTimeout(() => { wait = []; last = 0; }, 2500); }
  }
  const apply = (d) => { for (const [p, q] of d.b) +q ? bids.set(+p, +q) : bids.delete(+p); for (const [p, q] of d.a) +q ? asks.set(+p, +q) : asks.delete(+p); last = d.u; };
  function change(d, me, id) { if (d.u <= last) return; if (d.pu > last) { last = 0; wait = [d]; book(id, me); return; } apply(d); }
  function trade(p, usd, buy, t) { T.price = p; if (!sec) sec = { buy: 0, sell: 0, hi: p, lo: p, bp: 0, sp: 0 }; if (buy) { sec.buy += usd; sec.bp += usd * p; } else { sec.sell += usd; sec.sp += usd * p; } sec.hi = Math.max(sec.hi, p); sec.lo = Math.min(sec.lo, p); if (big.length < 40 || usd > big[big.length - 1].usd) { big.push({ t, p, usd, buy }); big.sort((a, b) => b.usd - a.usd); if (big.length > 60) big.length = 60; } }
  /* one column of the picture every second: the money that waits at every price */
  function second() {
    if (!T.id) return; if (Date.now() - beat > 20e3 && sock) { sock[0].close(); return; } if (!T.ready || !last || !bids.size || !asks.size) return; let bb = 0, ba = Infinity; for (const p of bids.keys()) if (p > bb) bb = p; for (const p of asks.keys()) if (p < ba) ba = p; if (bb > ba * 1.002) return;
    const mid = (bb + ba) / 2, f = T.fine, base = Math.round(mid / f) - HALF, v = new Float32Array(2 * HALF), put = (m) => { for (const [p, q] of m) { const k = Math.floor(p / f) - base; if (k >= 0 && k < 2 * HALF) v[k] += p * q; } }; put(bids); put(asks);
    const x = sec || { buy: 0, sell: 0, hi: mid, lo: mid, bp: 0, sp: 0 }; sec = null; T.cols.push({ t: Math.floor(F.now() / SEC) * SEC, mid, bb, ba, base, v, buy: x.buy, sell: x.sell, bp: x.buy ? x.bp / x.buy : 0, sp: x.sell ? x.sp / x.sell : 0 }); if (T.cols.length > 1800) T.cols.splice(0, 60); const old = F.now() - 10 * MIN; big = big.filter((q) => q.t > old); A.emit('sense', 'tape');
  }
  /* how much waits within a share of the price, on both sides, and the biggest wall there */
  function depth(share = 0.002) {
    const c = T.cols[T.cols.length - 1]; if (!c) return null; let buy = 0, sell = 0; const lo = c.mid * (1 - share), hi = c.mid * (1 + share); for (const [p, q] of bids) if (p >= lo) buy += p * q; for (const [p, q] of asks) if (p <= hi) sell += p * q; return { buy, sell };
  }
  function walls(rows = 4) {
    const c = T.cols[T.cols.length - 1]; if (!c) return null; const f = T.fine, at = (i, col) => { const k = i - col.base; let s = 0; for (let j = k; j < k + rows; j++) s += col.v[j] || 0; return s; }, m = Math.floor(c.mid / f / rows) * rows, all = [], out = {};
    for (const side of [-1, 1]) { let best = null; for (let i = m + side * 2 * rows, n = 0; n < HALF / rows - 3; i += side * rows, n++) { const s = at(i, c); all.push(s); if (!best || s > best.usd) best = { i, usd: s }; } if (best) { let age = 0; for (let k = T.cols.length - 1; k >= 0 && at(best.i, T.cols[k]) > best.usd * 0.6; k--) age++; out[side < 0 ? 'below' : 'above'] = { usd: best.usd, price: (best.i + rows / 2) * f, age, far: ((best.i + rows / 2) * f) / c.mid - 1 }; } }
    all.sort((a, b) => a - b); const mid = all[all.length >> 1] || 1; for (const k in out) out[k].times = out[k].usd / mid; return out;
  }
  /* the contract stands at its own price. This carries it over to the price of your chart */
  let ratio = new Map(); function scale(id = T.id) { const q = F.quotes.get(id), f = flow.get(id), p = id === T.id && T.price ? T.price : f && f.bars.length ? f.bars[f.bars.length - 1][4] : 0; if (q && q.price && p && F.now() - q.at < 20e3) { const r = q.price / p, o = ratio.get(id); if (!o || Math.abs(r / o - 1) > 0.0004) ratio.set(id, r); } return ratio.get(id) || (Object.is(SYM[id], id) ? 1 : p && q && q.price ? q.price / p : 1); }

  /* ============================================================ the clock */
  let hidden = 0; const busy = () => S.on && (A.lead || T.id);
  function start() {
    const go = () => { if (busy()) poll(); if (A.lead && F.now() - readAt > (document.hidden ? 10 : 2.4) * MIN) news(); }; setTimeout(go, 5200); A.on('minute', () => setTimeout(go, 2200)); A.on('lead', () => setTimeout(go, 900));
    document.addEventListener('visibilitychange', () => { clearTimeout(hidden); if (document.hidden) hidden = setTimeout(() => { if (T.id) { T.paused = T.id; hush(); } }, 3 * MIN); else { if (T.paused) { const id = T.paused; T.paused = null; listen(id); } go(); } });
  }
  const choose = (on) => { S.on = !!on; A.write(KEY, { ...A.read(KEY, {}), on: S.on }); if (!on) hush(); else { poll(); news(); } A.emit('sense', 'switch'); };

  return { start, poll, news, said, people, listen, hush, choose, sum, depth, walls, scale, near, notes, has, name, crowd, flow, T, IDS, SYM, DESKS, TOPICS, topic, tidy, HALF, get big() { return big; }, get on() { return S.on; }, get at() { return polled; }, get down() { return down; }, get readAt() { return readAt; }, get desks() { return desksOk; } };
})();
