/**
 * Institutional Trading Terminal // What the news did
 *
 * After big news: the official number, and what your favourite markets made of it.
 *   1. Events   : the last weeks from the official calendars (read on 23 December 2026), then everything that is in the calendar of the Newswire
 *   2. Numbers  : from the offices that publish them. Each one is asked for once and kept
 *   3. Prices   : from half an hour before until four hours after, for the markets with your star
 *   4. Headline : how a news desk put it. That is where "higher than expected" comes from. The expected number itself has no open source, so none is shown
 * It tells what happened, never what comes next, and nothing trades on it.
 */
window.Aftermath = (function () {
  'use strict';
  const A = window.App, E = window.ICTEngine, F = window.Feeds, M = window.Markets, N = window.NewsRadar, { esc, ico } = A, MIN = 6e4, DAY = 864e5, KEY = 'ict_v8_after', END = 240, AGO = 45 * DAY, HOLD = 80 * DAY;
  const dayOf = (iso) => Math.round(Date.parse(`${iso}T00:00:00Z`) / DAY), dateOf = (t) => { const p = E.ny(t); return p.dateKey; };

  /* ============================================================ 1. events. What came out before the calendar of this terminal begins */
  const US = (code, title, date, mins = 510, impact = 'HIGH') => ({ code, title, cur: 'USD', impact, ts: E.nyAt(dayOf(date), mins) }), EU = (code, title, cur, at, impact = 'HIGH') => ({ code, title, cur, impact, ts: Date.parse(at) });
  const PAST = [
    US('PCE', 'US PCE inflation and GDP', '2026-11-25'), EU('EUCPI', 'Euro area inflation, first count', 'EUR', '2026-12-01T10:00Z'), US('NFP', 'US jobs report (NFP)', '2026-12-04'), US('FOMC', 'Fed rate decision', '2026-12-09', 840), US('CPI', 'US inflation (CPI)', '2026-12-10'),
    EU('UKGDP', 'UK growth (GDP)', 'GBP', '2026-12-11T07:00Z', 'MED'), US('PPI', 'US producer prices (PPI)', '2026-12-15'), EU('UKJOBS', 'UK jobs report', 'GBP', '2026-12-15T07:00Z'), US('RETAIL', 'US retail sales', '2026-12-16'), EU('UKCPI', 'UK inflation (CPI)', 'GBP', '2026-12-16T07:00Z'),
    EU('BOE', 'Bank of England decision', 'GBP', '2026-12-17T12:00Z'), EU('ECB', 'ECB rate decision', 'EUR', '2026-12-17T13:15Z')
  ];
  /* their numbers as they were published: what, the new one, the one before */
  const FACT = {
    'PCE 2026-11-25': [['In a year', '3.8%', '3.7%'], ['In the month', '0.3%', '0.5%']], 'EUCPI 2026-12-01': [['In a year', '3.7%', '4.0%']], 'NFP 2026-12-04': [['New jobs', '−6,000', '+144,000'], ['Unemployment', '4.0%', '4.1%']], 'FOMC 2026-12-09': [['Fed rate', '4.00 to 4.25%', '3.75 to 4.00%']],
    'CPI 2026-12-10': [['In a year', '3.7%', ''], ['In the month', '−0.1%', '0.4%']], 'UKGDP 2026-12-11': [['In the month', '0.0%', '0.2%']], 'PPI 2026-12-15': [['In a year', '5.7%', '6.3%'], ['In the month', '−0.1%', '0.1%']], 'UKJOBS 2026-12-15': [['Unemployment', '4.7%', '4.6%']],
    'RETAIL 2026-12-16': [['In the month', '0.0%', '0.3%'], ['In a year', '6.2%', '']], 'UKCPI 2026-12-16': [['In a year', '3.6%', '3.6%']], 'BOE 2026-12-17': [['Bank Rate', '4.00%', '4.00%']], 'ECB 2026-12-17': [['Deposit rate', '2.75%', '2.50%']],
    'PCE 2026-12-23': [['In a year', '3.8%', '3.9%'], ['In the month', '0.1%', '0.3%'], ['Growth (GDP)', '4.3%', '2.2%']], 'DGO 2026-12-23': [['In the month', '−1.6%', '0.1%']]
  };
  const FIRST = ['FOMC', 'NFP', 'CPI', 'PCE', 'ECB', 'BOE', 'PPI', 'EUCPI', 'UKCPI', 'RETAIL', 'UKJOBS'], rank = (e) => (e.impact === 'HIGH' ? 0 : 50) + (FIRST.indexOf(e.code) + 1 || 20);
  const mine = () => (M.favs.length ? M.favs.slice() : [A.live.id]);
  /* news of the same minute is one entry. Only what moves one of your markets is there */
  function list(t = F.now(), med = N.prefs().includeMed, ago = AGO) {
    const favs = mine(), m = new Map();
    for (const e of [...PAST, ...N.events()]) {
      if (e.allDay || e.code === 'EARLY' || e.ts > t || e.ts < t - ago || (e.impact !== 'HIGH' && !med)) continue; const ids = favs.filter((id) => F.market(id) && N.touches(e, id)); if (!ids.length) continue;
      const g = m.get(e.ts) || m.set(e.ts, { ts: e.ts, all: [], ids: [] }).get(e.ts); g.all.push(e); g.ids = favs.filter((id) => g.ids.includes(id) || ids.includes(id));
    }
    for (const g of m.values()) { g.all.sort((a, b) => rank(a) - rank(b)); g.lead = g.all[0]; } return [...m.values()].sort((a, b) => b.ts - a.ts);
  }

  /* what was found out once stays in this browser: { ts: { n: { code: figures }, c: { code: read late, with corrections }, g: { code: did not come out }, h: headline, m: { market: prices }, w: { what: [tries, not before] } } }.
     A backup file can bring anything into this memory, so only what has the right shape is taken */
  const word = (x) => typeof x === 'string' && x.length < 60 && !/[<>&"'`]/.test(x), num = Number.isFinite;
  function sound(s) {
    const o = {}, some = (x, ok) => { const l = x && typeof x === 'object' ? Object.entries(x).filter(([, v]) => ok(v)) : []; return l.length ? Object.fromEntries(l) : null; }; if (!s || typeof s !== 'object') return o;
    for (const [ts, b] of Object.entries(s)) {
      if (!(+ts > 0) || !b || typeof b !== 'object') continue; const h = b.h, c = { n: some(b.n, (v) => Array.isArray(v) && v.length > 0 && v.every((x) => Array.isArray(x) && x.length === 3 && x.every(word))), c: some(b.c, (v) => v === 1), g: some(b.g, (v) => v === 1), h: Array.isArray(h) && typeof h[0] === 'string' && typeof h[1] === 'string' && /^https:\/\//.test(h[2]) && num(h[3]) ? h.slice(0, 4) : null, m: some(b.m, (v) => v === 'shut' || v === 'none' || (Array.isArray(v) && v.length > 3 && v.every(num))), w: some(b.w, (v) => Array.isArray(v) && v.length === 2 && v.every(num)) };
      o[ts] = Object.fromEntries(Object.entries(c).filter(([, v]) => v));
    } return o;
  }
  let store = sound(A.read(KEY, null)), dirty = 0; const box = (ts) => store[ts] || (store[ts] = {});
  function keep() { clearTimeout(dirty); dirty = setTimeout(() => { const old = F.now() - HOLD; for (const k of Object.keys(store)) if (+k < old) delete store[k]; A.write(KEY, store); }, 400); }
  addEventListener('storage', (e) => { if (e.key === KEY) { const s = A.read(KEY, null); if (s) store = sound(s); paint(); } });
  /* nobody is asked again and again: 3 minutes later, then 10, 30, two hours, half a day, and then once a day for a week */
  const REST = [3, 10, 30, 120, 720], due = (ts, k) => { const w = (store[ts] && store[ts].w && store[ts].w[k]) || [0, 0]; return w[0] < 12 && F.now() >= w[1]; }, tried = (ts, k) => { const b = box(ts), w = (b.w = b.w || {}), n = (w[k] || [0])[0]; w[k] = [n + 1, F.now() + (REST[n] || 1440) * MIN]; keep(); }, busy = new Set();

  /* ============================================================ 2. the official numbers */
  const get = (u, ms = 25e3) => F.getJSON(u, ms), r1 = (x) => Math.round(x * 10 + (x < 0 ? -1e-6 : 1e-6)) / 10, pc = (x, d = 1) => { const v = d === 1 ? r1(x) : x; return `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(d)}%`; }, jobs = (x) => `${x < 0 ? '−' : '+'}${Math.round(Math.abs(x) * 1000).toLocaleString('en-US')}`;
  /* a list of months, each one as year times twelve plus month */
  const bls = async (s) => { const d = await get(`https://api.bls.gov/publicAPI/v1/timeseries/data/${s}`); return new Map(d.Results.series[0].data.filter((x) => /^M(0\d|1[0-2])$/.test(x.period) && +x.value > 0).map((x) => [+x.year * 12 + +x.period.slice(1), +x.value])); };
  const bea = async (s) => { const d = (await get(`https://api.db.nomics.world/v22/series/BEA/${s}?observations=1`)).series.docs[0]; return new Map(d.period.map((p, i) => { const [y, q] = p.split('-'); return [/^Q/.test(q) ? +y * 4 + +q.slice(1) : +y * 12 + +q, +d.value[i]]; }).filter((x) => Number.isFinite(x[1]))); };
  const ons = async (s) => { const d = await get(`https://www.ons.gov.uk/${s}/data`), W = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']; return new Map(d.months.map((x) => { const [y, m] = x.date.split(' '); return [+y * 12 + W.indexOf(m) + 1, +x.value]; })); };
  const stat = async (q) => { const d = await get(`https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/${q}&format=JSON`); return new Map(Object.entries(d.dimension.time.category.index).filter(([, i]) => d.value[i] != null).map(([p, i]) => { const [y, m] = p.split('-'); return [/^Q/.test(m) ? +y * 4 + +m.slice(1) : +y * 12 + +m, d.value[i]]; })); };
  const year = (m, k) => (m.get(k) && m.get(k - 12) ? (m.get(k) / m.get(k - 12) - 1) * 100 : null), month = (m, k) => (m.get(k) && m.get(k - 1) ? (m.get(k) / m.get(k - 1) - 1) * 100 : null), same = (m, k) => (Number.isFinite(m.get(k)) ? m.get(k) : null);
  const fig = (what, f, m, k, say = pc) => { const a = f(m, k), b = f(m, k - 1); return a == null ? null : [what, say(a), b == null ? '' : say(b)]; }, all = (l) => (l[0] ? l.filter(Boolean) : null);
  /* the month a release speaks about, back from the month it comes out in */
  const mon = (e, back) => { const [y, m] = dateOf(e.ts).split('-').map(Number); return y * 12 + m - back; };
  const OFFICE = {
    CPI: ['Bureau of Labor Statistics', 'https://www.bls.gov/cpi/', async (e) => { const [a, b] = await Promise.all([bls('CUUR0000SA0'), bls('CUSR0000SA0')]), k = mon(e, 1); return all([fig('In a year', year, a, k), fig('In the month', month, b, k)]); }],
    PPI: ['Bureau of Labor Statistics', 'https://www.bls.gov/ppi/', async (e) => { const [a, b] = await Promise.all([bls('WPUFD4'), bls('WPSFD4')]), k = mon(e, 1); return all([fig('In a year', year, a, k), fig('In the month', month, b, k)]); }],
    NFP: ['Bureau of Labor Statistics', 'https://www.bls.gov/ces/', async (e) => { const [a, b] = await Promise.all([bls('CES0000000001'), bls('LNS14000000')]), k = mon(e, 1); return all([fig('New jobs', (m, i) => (m.get(i) && m.get(i - 1) ? m.get(i) - m.get(i - 1) : null), a, k, jobs), fig('Unemployment', same, b, k)]); }],
    PCE: ['Bureau of Economic Analysis', 'https://www.bea.gov/data/personal-consumption-expenditures-price-index', async (e) => { const [a, g] = await Promise.all([bea('NIPA-T20804/DPCERG-M'), bea('NIPA-T10101/A191RL-Q').catch(() => new Map())]), k = mon(e, 1); /* the growth of the last whole quarter before this release, never a later one */ return all([fig('In a year', year, a, k), fig('In the month', month, a, k), fig('Growth (GDP)', same, g, Math.floor(k / 3))]); }],
    FOMC: ['Federal Reserve', 'https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm', async (e) => { const d = dateOf(e.ts), far = (n) => new Date((dayOf(d) + n) * DAY).toISOString().slice(0, 10), l = (await get(`https://markets.newyorkfed.org/api/rates/unsecured/effr/search.json?startDate=${far(-6)}&endDate=${far(8)}&type=rate`)).refRates.sort((a, b) => a.effectiveDate.localeCompare(b.effectiveDate)), was = l.filter((x) => x.effectiveDate <= d).pop(), is = l.find((x) => x.effectiveDate > d), say = (x) => `${(+x.targetRateFrom).toFixed(2)} to ${(+x.targetRateTo).toFixed(2)}%`; return is && was ? [['Fed rate', say(is), say(was)]] : null; }],
    ECB: ['European Central Bank', 'https://www.ecb.europa.eu/press/govcdec/mopo/html/index.en.html', async (e) => { /* a new rate counts from the Wednesday after */ const d = dayOf(dateOf(e.ts)), far = (n) => new Date((d + n) * DAY).toISOString().slice(0, 10), j = await get(`https://data-api.ecb.europa.eu/service/data/FM/D.U2.EUR.4F.KR.DFR.LEV?startPeriod=${far(0)}&endPeriod=${far(9)}&format=jsondata`, 45e3), when = j.structure.dimensions.observation[0].values.map((x) => x.id), o = Object.entries(Object.values(j.dataSets[0].series)[0].observations).map(([i, v]) => [when[i], v[0]]).sort((a, b) => a[0].localeCompare(b[0])); return o.length && o[o.length - 1][0] >= far(6) ? [['Deposit rate', pc(o[o.length - 1][1], 2), pc(o[0][1], 2)]] : null; }],
    EUCPI: ['Eurostat', 'https://ec.europa.eu/eurostat/web/main/news/euro-indicators', async (e) => all([fig('In a year', same, await stat('prc_hicp_minr?geo=EA&unit=RCH_A&coicop18=TOTAL&lastTimePeriod=9'), mon(e, 1))])],
    EUGDP: ['Eurostat', 'https://ec.europa.eu/eurostat/web/main/news/euro-indicators', async (e) => all([fig('In the quarter', same, await stat('namq_10_gdp?geo=EA&unit=CLV_PCH_PRE&s_adj=SCA&na_item=B1GQ&lastTimePeriod=6'), Math.ceil(mon(e, 1) / 3))])],
    UKCPI: ['Office for National Statistics', 'https://www.ons.gov.uk/economy/inflationandpriceindices', async (e) => all([fig('In a year', same, await ons('economy/inflationandpriceindices/timeseries/d7g7/mm23'), mon(e, 1))])],
    UKJOBS: ['Office for National Statistics', 'https://www.ons.gov.uk/employmentandlabourmarket', async (e) => all([fig('Unemployment', same, await ons('employmentandlabourmarket/peoplenotinwork/unemployment/timeseries/mgsx/lms'), mon(e, 3))])],
    UKGDP: ['Office for National Statistics', 'https://www.ons.gov.uk/economy/grossdomesticproductgdp', async (e) => all([fig('In the month', same, await ons('economy/grossdomesticproductgdp/timeseries/ecyx/mgdp'), mon(e, 2))])],
    BOE: ['Bank of England', 'https://www.bankofengland.co.uk/monetary-policy/the-interest-rate-bank-rate'], RETAIL: ['Census Bureau', 'https://www.census.gov/retail/sales.html'], DGO: ['Census Bureau', 'https://www.census.gov/manufacturing/m3/adv/current/index.html'], HOMES: ['Census Bureau', 'https://www.census.gov/construction/nrs/current/index.html'],
    CONF: ['Conference Board', 'https://www.conference-board.org/topics/consumer-confidence'], CLAIMS: ['Department of Labor', 'https://www.dol.gov/ui/data.pdf'], ISM: ['ISM', 'https://www.ismworld.org/supply-management-news-and-reports/reports/ism-pmi-reports/']
  };
  const about = (e, k) => (store[e.ts] && store[e.ts][k] && store[e.ts][k][e.code]) || null, fact = (e) => FACT[`${e.code} ${dateOf(e.ts)}`] || null, figures = (e) => fact(e) || about(e, 'n');
  /* how many numbers belong to a report. When an office answers and still does not have them after so many days, the report did not come out at its hour (a government that is shut, for example). And after so many days the next report can already have corrected it */
  const NEED = { CPI: 2, PPI: 2, NFP: 2, PCE: 3 }, MUST = { CPI: 1, PPI: 1, NFP: 1, FOMC: 4, EUCPI: 3, EUGDP: 3, UKCPI: 1, UKJOBS: 1, UKGDP: 1 }, FIX = { NFP: 25, PPI: 25, PCE: 25, UKGDP: 25, EUCPI: 12, EUGDP: 12 };
  const whole = (e) => !!fact(e) || (about(e, 'n') || []).length >= (NEED[e.code] || 1), lost = (e) => !figures(e) && !!about(e, 'g'), gone = (g) => g.all.every(lost);
  async function number(e) {
    const o = OFFICE[e.code], k = `n${e.code}`, id = `${e.ts}${k}`; if (!o || !o[2] || whole(e) || lost(e) || busy.has(id) || !due(e.ts, k) || (e.code === 'ECB' && F.now() < e.ts + 6 * DAY)) return; busy.add(id); let got = null, said = false;
    try { got = await o[2](e); said = true; } catch (_) { /* the office does not answer now */ } finally { busy.delete(id); }
    const b = box(e.ts), had = (about(e, 'n') || []).length, days = (F.now() - e.ts) / DAY, set = (n, v) => { b[n] = { ...b[n], [e.code]: v }; keep(); }; if (got && got.length > had) { set('n', got); if (days > (FIX[e.code] || 1e3)) set('c', 1); } else if (!got && said && !had && days > (MUST[e.code] || 1e3)) set('g', 1);
    if (!whole(e)) tried(e.ts, k); if (got || lost(e)) paint();
  }

  /* ============================================================ 3. the prices */
  /* [size of a usual hour in %, last minute that is known, minute, move in hundredths of a basis point, minute, move, ...]. shut: the market slept. none: nobody kept these prices */
  const kept = (ts, id) => (store[ts] && store[ts].m && store[ts].m[id]) || null, full = (ts, x) => typeof x === 'string' || (Array.isArray(x) && x[1] >= END), asked = new Map();
  async function prices(ts, id) {
    const k = `${ts}|${id}`, had = kept(ts, id), t = F.now(), kind = (F.market(id) || {}).kind; if (full(ts, had) || busy.has(k) || t - (asked.get(k) || 0) < (had ? 55e3 : 20e3)) return; busy.add(k); asked.set(k, t); let out = null;
    try {
      let down = false, [five, one] = await Promise.all([F.around(id, '5m', ts - 1470 * MIN, ts + (END + 5) * MIN).catch(() => { down = true; return []; }), F.around(id, '1m', ts - 11 * MIN, ts + 31 * MIN).catch(() => [])]); const near = (l) => l.some(([z]) => z <= ts && z > ts - 16 * MIN), open = E.marketOpen(ts - 5 * MIN, kind) && E.marketOpen(ts, kind);
      /* the second source sleeps at night in some markets that trade, or it does not answer at all: then the main one is asked, as far back as it goes */
      if (!near(five) && open) { five = await F.around(id, '5m', ts - 1470 * MIN, ts + (END + 5) * MIN, true); one = []; } const z = five.length ? five[five.length - 1][0] : 0; let rest = false;
      if (near(five) && Math.min(t, ts + END * MIN) - z > 15 * MIN && E.marketOpen(z + 10 * MIN, kind)) try { const own = await F.around(id, '5m', ts - 1470 * MIN, ts + (END + 5) * MIN, true), by = new Map(five), last = own.filter(([a]) => by.has(a)).pop(); if (last) five = five.concat(own.filter(([a]) => a > z).map(([a, c]) => [a, c * (by.get(last[0]) / last[1])])); } catch (_) { rest = true; /* asked again in a minute */ }
      if (!near(five)) { if (!open) out = 'shut'; else if (t > ts + 20 * MIN && !down) out = 'none'; }
      else { /* a Monday has no day before it, so the Friday tells what is usual */ let day = five.filter(([z]) => z <= ts); if (day.length < 60) day = await F.around(id, '5m', ts - 1470 * MIN - 3 * DAY, ts - 3 * DAY).catch(() => day); /* it closed right after the news: no price of the hour after it exists */ out = shape(ts, five, one, day, kind, rest) || (t > ts + 20 * MIN ? (E.marketOpen(ts + 10 * MIN, kind) ? 'none' : 'shut') : null); }
    } catch (_) { /* once more in a minute */ } finally { busy.delete(k); }
    /* what was seen once stays, also when nobody has these prices any more */
    if (typeof out === 'string' && Array.isArray(had)) { asked.set(k, Infinity); out = null; }
    if (out) { const b = box(ts); b.m = { ...b.m, [id]: out }; keep(); A.emit('after', ts); } paint();
  }
  /* a usual hour in %, for the rare case that nobody kept the day before */
  const HOURLY = { fx: 0.06, metal: 0.18, index: 0.15, crypto: 0.4, stock: 0.5 };
  function shape(ts, five, one, day, kind, rest) {
    const at = new Map(), min = (z) => Math.ceil((z - ts) / MIN - 1e-6); for (const [z, c] of five) { const m = min(z); if (m >= -30 && m <= END) at.set(m, c); } for (const [z, c] of one) { const m = min(z); if (m >= -10 && m <= 30) at.set(m, c); }
    const all = [...at.keys()].sort((x, y) => x - y), before = all.filter((m) => m <= 0).pop(), last = all[all.length - 1]; if (before == null || !(last > 0)) return null; const p0 = at.get(before);
    /* a usual hour: the middle size of all one hour moves in the day before */
    const by = new Map(day); let sum = 0, n = 0; for (const [z, c] of day) { const o = by.get(z - 60 * MIN); if (o) { sum += Math.abs(c / o - 1); n++; } }
    /* every minute at first, then one point in every five minutes, then one in every ten. News at an odd minute (8:37) has its candles at odd places, so each step takes the first one it finds */
    let step = null; const l = all.filter((m) => { const k = m <= 0 ? Math.floor(m / 5) : m < 15 ? m / 100 : m < 120 ? 1e3 + Math.floor(m / 5) : 2e3 + Math.floor(m / 10), next = k !== step; step = k; return next || m === last || m === before; });
    return [n > 11 ? +((sum / n) * 100).toFixed(4) : HOURLY[kind] || 0.3, !rest && F.now() > ts + (END + 6) * MIN ? END : last, ...l.flatMap((m) => [m, Math.round((at.get(m) / p0 - 1) * 1e6)])];
  }
  /* the move at one minute, in %, how many times the usual, and what that makes it */
  function read(x, at) { let v = 0, m = 0; for (let i = 2; i < x.length; i += 2) { if (x[i] > at) break; if (x[i] > 0) { m = x[i]; v = x[i + 1] / 1e4; } } const u = (x[0] || 0.1) * Math.sqrt(Math.max(1, m) / 60), k = v / u; return { v, m, k, way: Math.abs(k) < 0.5 ? 'flat' : v > 0 ? 'up' : 'down' }; }
  /* the story is over, but this market was not seen until this minute */
  const cut = (ts, x, at) => x[1] < END && F.now() > ts + (END + 40) * MIN && at - x[1] > 15;
  const WORD = { up: 'Bullish', down: 'Bearish', flat: 'Flat' }, pct = (v) => A.pct(v / 100, 2);

  /* ============================================================ 4. the headline of a news desk */
  const SAY = { PCE: /\binflation|\bpce\b|\bgdp\b|economy (grew|expanded|shrank)/i, CPI: /\binflation|\bcpi\b|consumer prices/i, PPI: /wholesale (prices|inflation)|producer prices?|\bppi\b/i, FOMC: /\b(fed|federal reserve|fomc)\b/i, NFP: /\b(jobs|payrolls?|unemployment|hiring|job (market|growth))\b/i, RETAIL: /retail sales|consumer spending|shoppers/i, ECB: /\b(ecb|european central bank)\b/i, BOE: /bank of england|\bboe\b/i, EUCPI: /euro ?(zone|area).*inflation|inflation.*euro ?(zone|area)/i, EUGDP: /euro ?(zone|area).*(gdp|economy|growth)/i, UKCPI: /\b(uk|british|britain)\b.*inflation|inflation.*\b(uk|britain)\b/i, UKJOBS: /\b(uk|british|britain)\b.*(jobs|unemployment|wage|labou?r)/i, UKGDP: /\b(uk|british|britain)\b.*(gdp|economy|growth)/i, DGO: /durable goods/i, HOMES: /new home sales/i, CONF: /consumer confidence/i, CLAIMS: /jobless claims/i, ISM: /\bism\b|(factory|manufacturing|services) (activity|sector|index)/i };
  async function words(g) {
    const S = window.Senses, k = `${g.ts}h`, b = store[g.ts] || {}, t = F.now(), sure = b.h && (b.h[3] >= 6 || t > g.ts + 60 * MIN); if (sure || busy.has(k) || !S || !S.on || !SAY[g.lead.code] || t < g.ts + 3 * MIN || !due(g.ts, 'h')) return; busy.add(k); let h = null;
    try { h = await S.said(g.ts, SAY[g.lead.code], g.lead.cur === 'USD', /^(FOMC|ECB|BOE)$/.test(g.lead.code)); } catch (_) { /* the desks do not answer now */ } finally { busy.delete(k); } if (h) box(g.ts).h = h; tried(g.ts, 'h'); if (h) paint();
  }

  /* ============================================================ the picture: a seismograph. One line for every market, all of them on the same clock. The minutes after the news get more room than the hours: 15 minutes, 1 hour and 4 hours stand at a quarter, at half and at the end */
  const X0 = 14, X = (m) => (m < 0 ? X0 * (1 + m / 30) : X0 + (100 - X0) * Math.sqrt(m / END)), back = (x) => (x <= X0 ? 0 : END * ((x - X0) / (100 - X0)) ** 2), H = 54, MARKS = [[15, '15m'], [60, '1h'], [240, '4h']], U = { open: null, more: 8, at: 60, scrub: null, play: null, fresh: 0, all: false, el: null, list: [] };
  const long = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`);
  function way(x, k) { let d = '', y = H / 2; for (let i = 2; i < x.length; i += 2) { y = H / 2 - (x[i + 1] / 1e4 / (x[0] || 0.1)) * k; d += `${d ? 'L' : 'M'}${(X(x[i]) * 10).toFixed(1)} ${y.toFixed(1)}`; } return d; }
  /* the height of the line at one minute, between two points it goes straight */
  function high(x, at) { let m0 = x[2], v0 = x[3]; for (let i = 2; i < x.length; i += 2) { if (x[i] >= at) { const w = x[i] === m0 ? 1 : (at - m0) / (x[i] - m0); return (v0 + (x[i + 1] - v0) * w) / 1e4; } m0 = x[i]; v0 = x[i + 1]; } return v0 / 1e4; }
  function quake(g) {
    const ids = U.all ? g.ids : g.ids.slice(0, 8), l = ids.map((id) => [id, kept(g.ts, id)]), live = l.filter((x) => Array.isArray(x[1])), far = Math.max(1, ...live.map(([, x]) => (x[1] >= END ? END : x[x.length - 2]))), goal = U.scrub ?? U.at, at = U.fresh ? 0 : Math.min(U.play ?? goal, far), runs = U.play != null || !!U.fresh;
    /* one scale for all, so the picture shows who was shaken most */
    let top = 3; for (const [, x] of live) for (let i = 3; i < x.length; i += 2) top = Math.max(top, Math.abs(x[i]) / 1e4 / (x[0] || 0.1)); const k = (H * 0.62) / top;
    const rows = l.map(([id, x]) => {
      const name = `<b>${esc(F.market(id).name)}</b>`; if (!Array.isArray(x)) return `<div class="qk off" data-id="${esc(id)}"><span class="n">${name}</span><span class="w"></span><span class="v">${x === 'shut' ? 'Closed then' : x === 'none' ? 'No prices kept' : '<i class="wait"></i>'}</span></div>`;
      const r = read(x, at), one = read(x, 15), turned = at >= 30 && Math.abs(one.k) >= 1 && one.v * r.v < 0, d = way(x, k), svg = (c) => `<svg class="${c}" viewBox="0 0 1000 ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}"/></svg>`, y = 50 - (high(x, Math.min(at, x[x.length - 2])) / (x[0] || 0.1)) * (k / H) * 100;
      return `<div class="qk ${r.way}" data-id="${esc(id)}"><span class="n">${name}${cut(g.ts, x, at) ? `<small>only ${long(x[1])}</small>` : turned ? `<small>first ${pct(one.v)}</small>` : ''}</span><span class="w">${svg('far')}${svg('lit')}<i style="top:${y.toFixed(1)}%"></i></span><span class="v"><b>${WORD[r.way]}</b><em class="num">${pct(r.v)}</em></span></div>`;
    }).join('');
    return { at, css: `quake${U.fresh ? ' fresh' : ''}`, inner: `<div class="qk-h"><span>${A.time(g.ts)}</span></div><div class="qk-b">${rows}<div class="qk-o"><i></i><u></u></div></div><div class="qk-x" role="group" aria-label="How long after the news">${MARKS.map(([m, w]) => `<button type="button" data-at="${m}" aria-pressed="${U.scrub == null && U.at === m}" aria-label="${m < 60 ? '15 minutes' : m === 60 ? '1 hour' : '4 hours'} after the news" style="left:${X(m).toFixed(2)}%">${w}</button>`).join('')}${runs || !live.length ? '' : U.scrub != null ? `<span style="left:${Math.max(14, Math.min(88, X(at))).toFixed(2)}%">${long(Math.round(at))}</span>` : at < goal ? `<em class="so">${long(Math.max(1, Math.round(at)))} so far</em>` : ''}</div>${g.ids.length > 8 ? `<p class="more"><button type="button" class="btn small line" data-allfavs>${U.all ? 'Show fewer' : `All ${g.ids.length} favourites`}</button></p>` : ''}` };
  }
  const frame = (g) => { const q = quake(g); return `<div class="${q.css}" style="--at:${X(q.at).toFixed(2)}%">${q.inner}</div>`; };
  /* only the picture, many times a second while time runs or a finger moves */
  function tick() { const el = U.el && U.el.querySelector('.quake'), g = U.list.find((x) => x.ts === U.open); if (!el || !g) return; const q = quake(g); el.className = q.css; el.style.setProperty('--at', `${X(q.at).toFixed(2)}%`); el._h = ''; A.swap(el, q.inner); }
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden; let film = 0;
  /* time runs from one minute to another, the first minutes slower than the hours, as the picture shows them */
  function run(from, to, ms) { cancelAnimationFrame(film); U.play = null; if (calm()) return tick(); const a = X(from), b = X(to), t0 = performance.now(), step = (t) => { const p = Math.max(0, Math.min(1, (t - t0) / ms)), e = p < 0.5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2; U.play = p < 1 ? back(a + (b - a) * e) : null; tick(); if (p < 1) film = requestAnimationFrame(step); }; U.play = from; film = requestAnimationFrame(step); }
  /* the story begins when the prices are there. One slow market does not hold it up for long */
  function begin(g) { if (!U.fresh || !g) return; const n = g.ids.filter((id) => kept(g.ts, id)).length, late = performance.now() - U.fresh; if (n === g.ids.length || (n && late > 1500)) { U.fresh = 0; run(0, U.at, 1300); } else { clearTimeout(U.soon); U.soon = setTimeout(() => begin(g), 250); } }
  /* the same in one line: who gained, who lost */
  const names = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`), HOW = ['', '', 'both', 'all three', 'all four', 'all five', 'all six', 'all seven', 'all eight'];
  function summary(g) {
    if (gone(g)) return 'No report came out at this hour.'; const s = { up: [], down: [], flat: [] }; let wait = 0, shut = 0, none = 0; for (const id of g.ids) { const x = kept(g.ts, id); if (!x) wait++; else if (x === 'shut') shut++; else if (x === 'none' || cut(g.ts, x, U.at)) none++; else s[read(x, U.at).way].push(F.market(id).name); } if (wait) return ''; const n = g.ids.length - shut - none; if (!n) return none ? 'No prices of this hour are left.' : 'Your markets were closed then.';
    const who = (l) => (l.length === n && n > 1 ? HOW[n] || `all ${n}` : names(l)); return [s.up.length ? `<b class="up">Bullish</b> for ${esc(who(s.up))}` : '', s.down.length ? `<b class="down">Bearish</b> for ${esc(who(s.down))}` : '', s.flat.length ? `${s.flat.length === n && n > 1 ? 'No clear move' : `${esc(names(s.flat))} flat`}` : ''].filter(Boolean).join('. ') + '.';
  }

  /* one piece of news in plain words, for the chart, the day list and the calendar. id: only what it did to this market. null: it is not in the list of results */
  const has = (ts) => list().some((x) => x.ts === ts), SIGN = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" }, plain = (h) => h.replace(/<[^>]+>/g, '').replace(/&(amp|lt|gt|quot|#39);/g, (_, k) => SIGN[k]);
  function brief(ts, id) {
    const g = list().find((x) => x.ts === ts); if (!g) return null; if (gone(g)) return 'No report came out at this hour.'; if (id) { const x = kept(ts, id); if (!x) prices(ts, id); if (!Array.isArray(x)) return ''; const r = read(x, U.at); return r.m < 1 ? '' : `${WORD[r.way]}, ${pct(r.v)} after ${long(r.m)}`; }
    for (const i of g.ids) prices(ts, i); const s = plain(summary(g)), m = Math.max(1, Math.min(U.at, Math.floor((F.now() - ts) / MIN))); return !s ? 'Press it to see what it did.' : /^(Your|No) /.test(s) ? s : `After ${long(m)}: ${s.charAt(0).toLowerCase()}${s.slice(1)}`;
  }
  /* wherever a piece of news can be pressed, its result opens */
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-news]'); if (b) show(+b.dataset.news); });

  const day = (ts) => { const a = window.Clock.parts(ts, A.set), n = window.Clock.parts(F.now(), A.set).day - a.day; return n === 0 ? 'Today' : n === 1 ? 'Yesterday' : new Date(a.day * DAY).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }); };
  function entry(g, open) {
    const f = figures(g.lead), o = OFFICE[g.lead.code], h = (store[g.ts] || {}).h, more = g.all.slice(1).map((e) => { const x = figures(e); return `${esc(e.title)}${x ? ` ${esc(x[0][1])}` : ''}`; }), sum = open ? '' : summary(g);
    return `<section class="after${open ? ' open' : ''}" data-ts="${g.ts}"><button type="button" class="after-h" data-open="${g.ts}" aria-expanded="${open}"><span class="t">${day(g.ts)}, ${A.time(g.ts)}${g.lead.usual ? ', usual time' : ''}</span><b>${esc(g.lead.title)}</b>${f && !open ? `<span class="f num">${esc(f[0][1])}<small>${esc(f[0][0].replace(/^(?!Fed)[A-Z]/, (c) => c.toLowerCase()))}</small></span>` : ''}${open ? '' : `<span class="s">${sum || '<i class="wait"></i>'}</span>`}</button>${open ? `<div class="after-b">${more.length ? `<p class="with">With ${names(more)}</p>` : ''}${f ? `<dl>${f.map(([w, v, p]) => `<div><dt>${esc(w)}</dt><dd class="num${v.length > 9 ? ' long' : ''}">${esc(v)}</dd>${p ? `<dd class="was num">${esc(p)} before</dd>` : ''}</div>`).join('')}</dl>` : ''}${h ? `<p class="said"><a href="${esc(h[2])}" target="_blank" rel="noopener noreferrer">${esc(h[0])}</a> <span>${esc(h[1])}</span></p>` : ''}${o ? `<p class="from">${lost(g.lead) ? 'This report did not come out at its hour. It was probably moved:' : f ? (about(g.lead, 'c') ? 'Numbers, with later corrections:' : 'Numbers:') : 'The number stands here:'} <a href="${o[1]}" target="_blank" rel="noopener noreferrer">${esc(o[0])}</a></p>` : ''}${gone(g) ? '' : frame(g)}</div>` : ''}</section>`;
  }
  function paint(el) {
    if (el) U.el = el; el = U.el; if (!el || !el.isConnected || el.dataset.tab !== 'results' || !el.closest('dialog[open]')) return; const l = (U.list = list()), show = l.slice(0, U.more); if (U.open === null && l.length) U.open = l[0].ts;
    A.swap(el, l.length ? `${show.map((g) => entry(g, g.ts === U.open)).join('')}${l.length > U.more ? '<p class="more"><button type="button" class="btn" data-older>Show earlier news</button></p>' : ''}<p class="dim small">${M.favs.length ? 'These are your favourite markets' : 'No market has a star, so this is the open one'}, ${{ 15: '15 minutes', 60: 'one hour', 240: 'four hours' }[U.at]} after the news. <button type="button" class="linkish" data-stars>${M.favs.length ? 'Choose them' : 'Choose your favourites'} with the star</button>. The lines are drawn against a usual hour of each market, so a big shock looks big everywhere. This is what happened. It does not say where the price goes next.</p>` : `<p class="empty">No big news for ${M.favs.length ? 'your favourite markets' : 'the open market'} in the last weeks. <button type="button" class="linkish" data-stars>Choose them with the star</button>.</p>`);
    for (const g of show) want(g, g.ts === U.open); begin(l.find((g) => g.ts === U.open));
  }
  /* only what is on the screen, or nearly, is asked for */
  function want(g, open) { const s = U.el.querySelector(`[data-ts="${g.ts}"]`), r = s && s.getBoundingClientRect(), v = U.el.getBoundingClientRect(); if (!r || (!open && (r.top > v.bottom + 260 || r.bottom < v.top - 260))) return; for (const id of g.ids) prices(g.ts, id); for (const e of g.all) number(e); if (open) words(g); }

  /* ------------------------------------------------------------ hands: open an entry, choose the time, move along the lines */
  function press(e) {
    const b = e.target.closest('button'); if (!b) return false; const x = b.dataset; if (x.open) { const ts = +x.open; cancelAnimationFrame(film); U.open = U.open === ts ? 0 : ts; U.scrub = U.play = null; U.fresh = calm() ? 0 : performance.now(); paint(); if (U.open) { const s = U.el.querySelector(`[data-ts="${ts}"]`), r = s.getBoundingClientRect(), v = U.el.getBoundingClientRect(); if (r.top < v.top || r.bottom > v.bottom) U.el.scrollBy({ top: Math.min(r.top - v.top - 8, r.bottom - v.bottom + 20), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } return true; }
    if (x.at) { const was = Math.min(U.scrub ?? U.at, END); U.at = +x.at; U.scrub = null; paint(); run(was, U.at, 750); return true; } if (x.older != null) { U.more += 8; paint(); return true; } if (x.allfavs != null) { U.all = !U.all; paint(); return true; } if (x.stars != null) { const d = b.closest('dialog'); if (d) d.close(); window.Finder.open('fav'); return true; } return false;
  }
  function hands(d) {
    const over = (e) => (e.target.closest ? e.target.closest('.qk-o') : null), go = (e) => { const o = over(e); if (!o) return stop(); const r = o.getBoundingClientRect(), m = Math.max(1, Math.min(END, back(((e.clientX - r.left) / r.width) * 100))); if (U.fresh) return; cancelAnimationFrame(film); U.play = null; U.scrub = m < 30 ? Math.round(m) : Math.round(m / 5) * 5; tick(); }, stop = () => { if (U.scrub != null) { const was = U.scrub; U.scrub = null; run(was, U.at, 420); } };
    d.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch' || e.buttons) go(e); }); d.addEventListener('pointerdown', (e) => { if (over(e)) go(e); }); for (const k of ['pointerup', 'pointercancel']) d.addEventListener(k, (e) => { if (e.pointerType === 'touch') stop(); }); d.addEventListener('pointerleave', stop); let wait = 0; d.addEventListener('scroll', () => { clearTimeout(wait); wait = setTimeout(() => paint(), 160); }, { capture: true, passive: true });
  }
  /* open the window at one piece of news */
  function fresh() { cancelAnimationFrame(film); U.scrub = U.play = null; U.fresh = calm() ? 0 : performance.now(); }
  function show(ts) { if (ts) { U.open = ts; const i = list().findIndex((g) => g.ts === ts); if (i >= U.more) U.more = Math.ceil((i + 1) / 8) * 8; } window.Panels.openWire('results'); if (ts && U.el) { const s = U.el.querySelector(`[data-ts="${ts}"]`); if (s) s.scrollIntoView({ block: 'start' }); } }

  /* ------------------------------------------------------------ while the terminal is open the newest news is read by itself, so the window is ready when you open it. Some markets have no second source, and theirs would be gone after a few days */
  function ahead() { if (!A.lead || document.hidden) return; const l = list().filter((g) => F.now() - g.ts < 3 * DAY); l.slice(0, 4).forEach((g, i) => { for (const id of g.ids.slice(0, 12)) if (!i || !F.reach(F.market(id))) prices(g.ts, id); }); if (l[0] && F.now() - l[0].ts > 4 * MIN) for (const e of l[0].all) number(e); }
  setTimeout(ahead, 45e3); A.on('minute', () => { if (new Date(F.now()).getUTCMinutes() % 5 === 1) ahead(); paint(); }); M.onFavs(() => paint()); A.on('settings', () => paint()); A.on('look', () => paint());

  /* the headline that was found, without asking anybody */
  const headline = (ts) => (store[ts] && store[ts].h) || null;
  return { list, figures, lost, headline, fresh, prices, number, words, kept, read, paint, press, hands, show, summary, brief, has, PAST, FACT, OFFICE, SAY, U, WORD, X, back };
})();
