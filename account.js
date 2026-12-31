/**
 * Institutional Trading Terminal // Demo account
 *
 * Pretend money only. Nothing in this file can reach a broker.
 *  - Every trade pays the real cost of its market (spread and fees), at entry and at exit.
 *  - The size is worked out so that a full stop, fees included, costs the risk you chose. A broker sells steps of 0.01 lots,
 *    so the size is rounded down to whole steps and never up.
 *  - A price is only used for the market it belongs to, and never when it is old or far away from the trade.
 *  - Trades of the AI Pilot have no target. Their stop works like any other, its rule closes them, and every night costs interest.
 *  - Trades are checked with 1 minute candles for the time the page was closed. If a candle touches both the stop
 *    and the target, the stop counts.
 */
(function (root) {
  'use strict';
  const E = root.ICTEngine, Desk = E.Desk, MIN = 6e4, DAY = 864e5, START = 5000;
  const RULES = { risk: 1, maxRisk: 2, dayLoss: 3, twoLosses: true, openRisk: 3, cooldown: 30, dayTrades: 10, autopilot: false, xmasRest: true, lotPoint: 1, signals: false };
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (_) { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (_) { return false; } };
  const drop = (k) => { try { localStorage.removeItem(k); } catch (_) { /* blocked */ } };
  const FEELS = { calm: 'Calm', sure: 'Too sure', rush: 'In a hurry', fear: 'Afraid', back: 'Wanted my money back' };
  const usd = (v) => `${v < 0 ? '−' : ''}$${Math.abs(v).toFixed(2)}`;
  const riskOf = (t) => Math.max(0.01, Math.abs(+t.initRiskUsd || (t.initRisk || Math.abs(t.entry - (t.initSL ?? t.sl))) * (t.qty || 0)) || 0.01);
  const rOf = (t) => (t.pnl || 0) / riskOf(t);
  const idOf = (t) => t.rawSymbol || t.symbol, WHO = { AUTO: 'AI Pilot, chart signals', PILOT: 'AI Pilot', ICT: 'ICT plan' }, whoOf = (t) => WHO[t.mode] || 'You';
  /* a price that cannot belong to this trade is never used. A trade without a target may run for months, so it gets more room */
  const sane = (t, p) => (t.plain ? p / t.entry < 8 && p / t.entry > 0.1 : p / t.entry < 1.6 && p / t.entry > 0.6);

  function create({ trades: K = 'ict_apex_trades', balance: B = 'ict_apex_balance', rules: KR = 'ict_v5_rules', day: KD = 'ict_v5_day', now = () => Date.now(), memory = null, cap = 3000, tabs = false, step = null, behind = null } = {}) {
    let list = [], balance = START, rules = { ...RULES }, day = null, rev = null, kept = 0, full = false;
    const far = new Set();   // open trades of the old version that never had a price of their own market
    const ears = { change: [], event: [], full: [], fresh: [], page: [] }, tell = (k, x) => ears[k].forEach((f) => f(x));
    const active = (t) => Desk.isOpen(t) || t.status === 'WAITING';

    /* two open tabs share one account, and the news from the other tab can come late. Every save leaves a mark: is it not ours,
       the saved account is taken over first and only then something is changed. Otherwise one loss could count twice */
    const KV = K + '_mark', seen = () => { try { return localStorage.getItem(KV); } catch (_) { return rev; } };
    const mark = () => { if (!tabs) return; try { localStorage.setItem(KV, Date.now().toString(36) + Math.random().toString(36).slice(2, 8)); } catch (_) { /* storage full */ } rev = seen(); };
    /* fresh: these trades came from outside and may have missed prices. The page looks up their candles before a live price may act */
    const sync = () => { if (!tabs || seen() === rev) return false; load(); tell('fresh'); tell('change'); return true; };

    function load() {
      rev = seen(); const raw = read(K, []); list = (Array.isArray(raw) ? raw : []).filter((t) => t && t.side && t.entry > 0);
      const b = parseFloat(read(B, NaN)); balance = Number.isFinite(b) ? b : START;
      const old = read('ict_v3_layout', {}); rules = { ...RULES, risk: Math.min(RULES.maxRisk, +old.riskPct || RULES.risk), ...read(KR, {}) }; { const r = read(KR, {}); if (r.losses != null && r.twoLosses == null) rules.twoLosses = r.losses > 0; } /* saved by the newer version under another name */ day = read(KD, null); tidy(); if (apart()) save(true);
      if (memory && memory.scrub) memory.scrub(0.1 * Math.max(balance, START));
    }
    /* trades of older versions get what they need today */
    function tidy() {
      for (const t of list) {
        /* the number of a trade is written into the page. Is it anything else, out of a damaged or foreign file, the trade gets a new one */
        if (!/^[\w.-]{1,40}$/.test(String(t.id))) t.id = Math.floor(now() - Math.random() * 1e9);
        for (const k of ['realizedPnl', 'pnl', 'qty']) if (!Number.isFinite(t[k])) t[k] = +t[k] || 0;
        { const ok = (v) => Number.isFinite(v) && v > 0 && v < 4e12, T = ['placedAt', 'openedAt', 'closedAt'], good = T.map((k) => t[k]).find(ok) || now(); for (const k of T) if (t[k] != null && !ok(t[k])) t[k] = good; const f = t.why && t.why.f; if (f && !(Array.isArray(f) && f.every(Array.isArray))) t.why = { ...t.why, f: Array.isArray(f) ? f.filter(Array.isArray) : [] }; }
        /* trades of the old version: after the first target it had already cut the size to 20% */
        if (Desk.isOpen(t) && t.partialTaken && t.left == null) { t.qty /= 0.2; t.left = 0.2; t.tp2 = t.tp2 ?? t.tp; t.tp = t.initTP ?? t.tp; }
        if (Desk.isOpen(t) && !(t.initRisk > 0)) t.initRisk = Math.abs(t.entry - (t.initSL ?? t.sl)) || t.entry * 0.001;
        if (t.booked == null) t.booked = t.realizedPnl || 0;
        if (active(t) && !t.plain && !(t.tp2 > 0)) t.tp2 = t.tp; /* without a second target everything goes out at the first */
      }
    }
    /* for some hours on 31 December 2026 the day trades of another website, Ebb & Flow, stood on this account. They do not belong here, so they are put aside, and the balance is what it would be without them. No other version knows such a trade, so not one may stay */
    function apart() {
      const k = 'ict_v8_day_aside', l = list.filter((t) => t.mode === 'DAY'); drop('ict_day_bot'); drop('itt_day_candles'); if (!l.length) return false; const ids = new Set(l.map((t) => t.id)), had = read(k, []);
      keep(k, [...(Array.isArray(had) ? had : []).filter((t) => t && !ids.has(t.id)), ...l]); balance -= l.reduce((a, t) => a + (t.booked || 0), 0); list = list.filter((t) => !ids.has(t.id));
      /* did one of them begin before today, its result is part of what the day began with: then the day is counted again */
      const d = E.ny(now()).day; if (day && l.some((t) => (day.v && day.v[t.id] != null) || !(E.nyDay(t.openedAt) >= d))) { day = null; drop(KD); } return true;
    }
    /* a browser gives a page only a few megabytes. Is it full, lists that can be fetched again and the stories of old trades make room.
       If even that is not enough, neither the trades nor the balance are written, so the two always fit together, and the page says so */
    const spare = () => { try { for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (/^itt_/.test(k)) localStorage.removeItem(k); } } catch (_) { /* blocked */ } }, blocked = () => { try { return !localStorage.length; } catch (_) { return true; } };
    const keep = (k, v) => write(k, v) || (!blocked() && (spare(), write(k, v)));
    function save(quiet) {
      const thin = (n) => { for (let i = n; i < list.length; i++) if (list[i].why) delete list[i].why; }; thin(1000); let ok = keep(K, list.slice(0, cap)); if (!ok && !blocked()) { thin(60); ok = write(K, list.slice(0, cap)); }
      if (ok) { try { localStorage.setItem(B, balance.toFixed(2)); } catch (_) { spare(); try { localStorage.setItem(B, balance.toFixed(2)); } catch (__) { /* it is as long as the old one, so this cannot really happen */ } } mark(); }
      const was = full; full = !ok && !blocked(); if (full && !was) tell('full'); if (!quiet) tell('change');
    }
    /* the balance moves only by money that was really won, lost or paid */
    function settle(t) { const d = (t.realizedPnl || 0) - (t.booked || 0); if (d) { balance += d; t.booked = t.realizedPnl; } }
    const floating = () => list.reduce((a, t) => a + (Desk.isOpen(t) ? (t.pnl || 0) - (t.booked || 0) : 0), 0);
    const equity = () => balance + floating();

    /* ------------------------------------------------ money limits, counted per New York day */
    const closedToday = () => { const k = E.ny(now()).day; return list.filter((t) => t.closedAt && t.status !== 'CANCELLED' && E.nyDay(t.closedAt) === k); };
    /* the day begins with what the account was worth at midnight. Is that asked for the first time later in the day, what ended since then is taken out again.
       Of a trade from an earlier day only a loss counts: how much of a win was already there at midnight is not known.
       v: what every open trade was worth at that moment. Candles from before midnight that are read later correct it */
    const val = (t) => (Desk.isOpen(t) ? t.pnl : t.booked) || 0;
    function today() {
      const t = E.ny(now()); if (!day || day.key !== t.dateKey) { day = { key: t.dateKey, v: Object.fromEntries(list.filter(Desk.isOpen).map((x) => [x.id, val(x)])), start: equity() - closedToday().reduce((a, x) => a + (E.nyDay(x.openedAt || x.closedAt) === t.day ? x.pnl || 0 : Math.min(0, x.pnl || 0)), 0) }; write(KD, day); } return day;
    }
    const atRisk = (t) => (t.status === 'WAITING' ? riskOf(t) : Math.max(0, (t.booked || 0) - Desk.worth(t, t.sl)));
    function limits(add = 0, bot = false) {
      const d = today(), pnl = equity() - d.start, floor = -Math.abs(d.start) * (rules.dayLoss / 100), lost = closedToday().filter((t) => t.mode !== 'PILOT' && t.mode !== 'ICT' && rOf(t) < -0.2).length, open = list.filter(active).reduce((a, t) => a + atRisk(t), 0), room = Math.max(1, balance) * (rules.openRisk / 100);
      let stop = null;
      if (balance <= 0) stop = 'The demo account is empty. Start a fresh one in the Trade Ledger.';
      else if (pnl <= floor) stop = `Daily loss limit reached (${rules.dayLoss}%). Trading opens again tomorrow, New York time.`;
      else if (rules.twoLosses && lost >= 2 && !bot) stop = 'Two losses today. You are done until tomorrow, New York time.';
      else if (add && open + add > room * 1.001) stop = `Too much at risk at once. Open risk is ${usd(open)}, the most allowed is ${usd(room)}.`;
      return { stop, pnl, floor, lost, open, room, start: d.start };
    }

    /* market: then the size is whole steps of 0.01 lots. least = what the smallest step would risk with this stop */
    function size({ entry, sl, cost = 0, risk = rules.risk, scale = 1, market = null }) {
      const pct = Math.min(rules.maxRisk, Math.max(0.1, +risk || rules.risk)) * scale, want = Math.max(0, balance) * (pct / 100), dist = Math.abs(entry - sl), fee = entry * cost, one = dist + fee, raw = dist > 0 ? want / one : 0;
      const s = (market && step && step(market)) || 0, n = s ? Math.floor(raw / s + 1e-6) : 0, qty = s ? n * s : raw; return { cash: s ? qty * one : want, want, pct, qty, least: s * one, lots: s ? n / 100 : null, feeShare: dist > 0 ? fee / dist : Infinity };
    }

    /**
     * Opens a demo trade or leaves a waiting order.
     * o: { market:{id,short,cost,digits}, tf, side, type:'MARKET'|'LIMIT', entry, sl, tp, tp2, price, priceAt, mode, grade, model, note, session, expires, signalId, risk, scale, followed, why }
     */
    function place(o) {
      sync(); const t0 = now(), m = o.market, s = o.side === 'BULL' ? 1 : -1, bad = (error, wait) => (wait ? { error, wait } : { error }); if (!o.plain && !(o.tp2 > 0)) o = { ...o, tp2: o.tp }; /* no second target: everything goes out at the first */
      if (!(o.price > 0) || !o.priceAt || t0 - o.priceAt > 30e3) return bad('No live price for this market right now', true);
      let entry = o.type === 'LIMIT' ? o.entry : o.price; const instant = o.type !== 'LIMIT' || s * (o.price - entry) <= 0; if (instant) entry = o.price;
      if (entry / o.price > 1.25 || entry / o.price < 0.8) return bad('The entry is far away from the live price');
      const wrong = Desk.check({ side: o.side, entry, sl: o.sl, tp: o.tp, tp2: o.tp2, plain: o.plain }); if (wrong) return bad(wrong);
      if (step && step(m) === null) return bad('The exchange rate for this market is still on its way, so the lots are not known. Try again in a moment', true);
      const z = size({ entry, sl: o.sl, cost: m.cost, risk: o.risk, scale: o.scale, market: m }); if (!(z.qty > 0)) return bad(z.least > z.want ? `Too small: with this stop even 0.01 lots risk ${usd(z.least)}, and you allow ${usd(z.want)}` : 'The size is zero');
      if (z.feeShare > 0.5) return bad(`The stop is too close: fees would eat ${z.feeShare > 0.99 ? 'more than the whole' : `${Math.round(z.feeShare * 100)}% of the`} risk`);
      const lim = limits(z.cash, o.mode === 'PILOT'); if (lim.stop) return bad(lim.stop);
      const base = {
        id: t0 + Math.floor(Math.random() * 999), mode: o.mode || 'MANUAL', symbol: m.short, rawSymbol: m.id, tf: o.tf, session: o.session || 'Other', grade: o.grade || '', model: o.model || '', note: o.note || '', signalId: o.signalId || null,
        side: o.side, entry, sl: o.sl, tp: o.tp ?? null, tp2: o.tp2 ?? o.tp ?? null, ...(o.plain ? { plain: true, night: o.night || 0, nights: 0, rule: o.rule || null } : {}), qty: z.qty, lots: z.lots, cost: m.cost, initRiskUsd: +z.cash.toFixed(2), followed: o.followed !== false, placedAt: t0, openedAt: t0, closedAt: null, exitPrice: null, booked: 0, v: 5,
        ...(o.why ? { why: { ...o.why, b: +balance.toFixed(2) } } : {}) /* what the chart and the checks said at this moment, for the story of the trade */
      };
      const t = instant ? begin(base, t0) : { ...base, initSL: o.sl, initTP: o.tp, initRisk: Math.abs(entry - o.sl), realizedPnl: 0, status: 'WAITING', pnl: 0, expires: o.expires || t0 + DAY, seen: Math.ceil(t0 / MIN) * MIN, ...((o.mode || 'MANUAL') === 'MANUAL' && (o.stay || s * (o.price - o.tp) >= 0) ? { stay: true } : {}) }; /* stay: the price has to come through the target to reach the entry, or it is your own idea. Then the target coming first ends nothing */
      list.unshift(t); settle(t); save(); tell('event', { type: instant ? 'open' : 'waiting', trade: t }); return { trade: t };
    }
    function begin(t, time) { const n = Desk.make({ ...t, openedAt: time }); n.booked = 0; n.seen = Math.ceil(time / MIN) * MIN; n.pnl = Desk.worth(n, n.entry); return n; }

    /* every night costs interest. It is taken once for each night, when the new day begins (00:00 UTC) */
    function sleep(t, time) { if (!t.night || !Desk.isOpen(t)) return false; const n = Math.floor(time / DAY) - Math.floor(t.openedAt / DAY), d = n - (t.nights || 0); if (d <= 0) return false; t.nights = n; t.realizedPnl -= d * t.night * t.entry * t.qty * (t.left ?? 1); return true; }
    /* one price or one finished candle for one trade; returns what happened */
    function feed(t, bar, set, isTick) {
      const s = t.side === 'BULL' ? 1 : -1, near = (p) => sane(t, p); if (!near(bar.high) || !near(bar.low)) return null; const slept = sleep(t, bar.time);
      if (t.status === 'WAITING') {
        /* the clock comes first: an order whose time is over cannot fill any more, also not at the first price after a weekend */
        const out = (why) => { t.status = 'CANCELLED'; t.closedAt = bar.time; t.note = [t.note, why].filter(Boolean).join('. '); return 'cancel'; }; if (bar.time >= t.expires) return out('Time ran out');
        const hit = s > 0 ? bar.low <= t.entry : bar.high >= t.entry, gone = !t.stay && (s > 0 ? bar.high >= t.tp : bar.low <= t.tp); if (!hit) return gone ? out('Target came first') : null;
        /* a live price that jumped over the entry counts like a candle: is it already beyond the stop, the trade lost its risk and not more */
        Object.assign(t, begin(t, bar.time)); settle(t); const r = Desk.step(t, { open: t.entry, high: s > 0 ? t.entry : bar.high, low: s > 0 ? bar.low : t.entry, close: bar.close, time: bar.time }, set);
        settle(t); if (r.closed) { finish(t); return 'stop'; } t.pnl = Desk.worth(t, bar.close); return 'filled';
      }
      /* a stop that was moved in the middle of a minute: the candle of that minute, and those before it, are still checked against the old one. What happened after the move was seen by the live prices */
      const now0 = t.sl, early = !isTick && t.slAt && bar.time < t.slAt; if (early) t.sl = t.slWas;
      const r = Desk.step(t, bar, set); if (!r.closed) { if (early) t.sl = s > 0 ? Math.max(t.sl, now0) : Math.min(t.sl, now0); else if (isTick && t.sl !== now0) moved(t, now0, bar.time); }
      settle(t); if (r.closed) { finish(t); return r.list.includes('tp2') ? 'tp2' : r.list.includes('clock') ? 'clock' : 'stop'; }
      t.pnl = Desk.worth(t, bar.close); return r.list[r.list.length - 1] || (slept ? 'night' : null);
    }
    function moved(t, was, time) { if (!(t.slAt > t.seen)) t.slWas = was; t.slAt = time; }
    function finish(t) { if (memory && t.mode && t.mode !== 'PILOT' && t.mode !== 'ICT') memory.recordOutcome({ ...t, model: t.model || t.note }); }

    function tick(id, price, set, time = now()) {
      if (!(price > 0) || sync()) return; let big = false, any = false, odd = false;
      for (const t of list) { if (!active(t) || idOf(t) !== id) continue; any = true; if (t.v !== 5 && !far.has(t.id) && (price / t.entry > 1.6 || price / t.entry < 0.6)) { far.add(t.id); odd = true; } const e = feed(t, { open: price, high: price, low: price, close: price, time }, set, true); if (e) { big = true; tell('event', { type: e, trade: t }); } }
      if (big) save(); else if (any) tell('change', odd ? undefined : 'price');
    }
    /* finished 1 minute candles catch what the live price missed. since: from when on they were asked. The answer is false when a trade needs older ones, then they are fetched again */
    function bars(id, rows, set, since = 0) {
      if (sync()) return false; const d = today(), dawn = E.nyAt(E.ny(now()).day, 0); let big = false, whole = true, fix = false; for (const t of list) {
        if (!active(t) || idOf(t) !== id) continue; const from = t.seen || Math.ceil(t.openedAt / MIN) * MIN, was = val(t); let night = null; if (from < since) { whole = false; continue; }
        for (const b of rows) { if (b.time < (t.seen || from)) continue; const e = feed(t, b, set, false); if (b.time < dawn) night = val(t); t.seen = b.end; if (e) { big = true; tell('event', { type: e, trade: t, late: now() - b.end > 3 * MIN }); } if (!active(t)) break; }
        if (night != null) { const v = d.v || (d.v = {}); d.start += night - (v[t.id] ?? was); v[t.id] = night; fix = true; }
      }
      if (fix) write(KD, d);
      /* was there no room the last time, the trades and the balance are written together again, never one of them alone */
      if (big || full) save(); else if (now() - kept > 10 * MIN) { kept = now(); write(K, list.slice(0, cap)); mark(); }
      return whole;
    }
    /* another tab is in charge: only show the running result here */
    const peek = (id, price) => { for (const t of list) if (Desk.isOpen(t) && idOf(t) === id && sane(t, price)) t.pnl = Desk.worth(t, price); };
    const watch = () => { const m = new Map(); for (const t of list) if (active(t)) { const f = t.seen || Math.ceil(t.openedAt / MIN) * MIN; m.set(idOf(t), Math.min(m.get(idOf(t)) ?? Infinity, f)); } return m; };

    const late = () => ({ error: 'One moment. The prices that were missed are checked first.', wait: true });
    function close(id, price, priceAt) {
      sync(); const t = list.find((x) => x.id === id); if (!t || !active(t)) return { error: 'This trade is already closed' }; if (behind && behind(idOf(t))) return late();
      if (t.status === 'WAITING') { t.status = 'CANCELLED'; t.closedAt = now(); save(); tell('event', { type: 'cancel', trade: t }); return { trade: t }; }
      if (!(price > 0) || now() - (priceAt || 0) > 90e3 || !sane(t, price)) return { error: 'No fresh price for this market. Try again in a moment.' };
      Desk.finish(t, price, 'CLOSED', now()); t.status = t.pnl >= 0 ? 'CLOSED (+)' : 'CLOSED (−)'; settle(t); finish(t); save(); tell('event', { type: 'close', trade: t }); return { trade: t };
    }
    /* a stop may only move closer to profit, never further away */
    function protect(id, sl, price, priceAt) {
      sync(); const t = list.find((x) => x.id === id); if (!t || !Desk.isOpen(t)) return { error: 'This trade is not open' }; if (behind && behind(idOf(t))) return late(); const s = t.side === 'BULL' ? 1 : -1; if (s * (sl - t.sl) <= 0) return { error: 'A stop can only move towards profit' };
      if (!(price > 0) || now() - (priceAt || 0) > 90e3) return { error: 'No fresh price for this market. Try again in a moment.' }; if (s * (price - sl) <= 0) return { error: 'Not yet. Price must first move past your entry and the fees.' }; moved(t, t.sl, now()); t.sl = sl; save(); return { trade: t }; }

    /* ------------------------------------------------ the study signals, of the open chart and of the watch, followed with demo money. Off at first: they lost a little in our tests */
    function autopilot(sig, { market, tf, price, priceAt, pausedMins = 0, story = null }) {
      sync(); if (!rules.autopilot || !rules.signals) return { skip: 'Chart signals are off' }; if (sig.st !== 'ARMED') return { skip: 'The signal is no longer waiting' };
      if (list.some((t) => t.signalId === sig.id)) return { skip: 'Already placed' };
      if (pausedMins) return { skip: `Paused for ${pausedMins} more min` };
      if (list.some((t) => active(t) && idOf(t) === market.id)) return { skip: `Already in a ${market.name} trade` };
      const auto = list.filter((t) => t.mode === 'AUTO' && t.closedAt && t.status !== 'CANCELLED'), lastHere = auto.find((t) => idOf(t) === market.id), wait = lastHere ? rules.cooldown * MIN - (now() - lastHere.closedAt) : 0;
      if (wait > 0) return { skip: `Resting ${Math.ceil(wait / MIN)} more min after the last trade` };
      if (closedToday().filter((t) => t.mode === 'AUTO').length >= rules.dayTrades) return { skip: `${rules.dayTrades} trades today: enough` };
      let scale = 1, why = '';
      if (auto[0] && auto[0].pnl < 0) { scale = 0.5; why = 'half size after a loss'; } else if (auto.length >= 5 && auto.slice(0, 5).every((t) => t.pnl > 0)) { scale = 0.5; why = 'half size after five wins'; }
      const mem = memory && memory.evaluateSetup({ symbol: market.id, session: sig.session, model: sig.model, side: sig.side }); if (mem && mem.mature && mem.riskMult < 1) { scale = Math.min(scale, 0.5); why = 'half size: this setup lost so far'; }
      const r = place({ market, tf, side: sig.side, type: 'LIMIT', entry: sig.entry, sl: sig.sl, tp: sig.tp1, tp2: sig.tp2, price, priceAt, mode: 'AUTO', grade: sig.grade, model: sig.model, session: sig.session, note: why, expires: sig.expires, signalId: sig.id, scale, why: story && story() });
      return r.error ? { skip: r.error } : r;
    }

    /* ------------------------------------------------ results */
    const done = (l = list) => l.filter((t) => t.closedAt && !active(t) && t.status !== 'CANCELLED');
    function stats(l = done()) {
      const x = { n: l.length, wins: 0, net: 0, sumR: 0, gp: 0, gl: 0, dd: 0, ddPct: 0, hours: Array.from({ length: 24 }, () => ({ n: 0, r: 0 })), markets: {}, models: {}, modes: {}, feels: {}, curve: [], followed: 0 };
      const sorted = l.slice().sort((a, b) => a.closedAt - b.closedAt), total = sorted.reduce((a, t) => a + (t.pnl || 0), 0); let e = balance - total - list.filter((t) => Desk.isOpen(t)).reduce((a, t) => a + (t.booked || 0), 0), top = e;
      /* the drop in percent is worked out step by step, each result against the money that was there on that day. So a new balance typed in later cannot make an old drop look small */
      const typed = flows(); let have = e - typed.reduce((a, f) => a + f[1], 0), ix = 1, high = 1, fi = 0; if (sorted.length) x.curve.push({ t: Math.min(sorted[0].openedAt || sorted[0].closedAt, sorted[0].closedAt - MIN, typed.length ? typed[0][0] - MIN : Infinity), v: have });
      const paid = (t) => { while (fi < typed.length && typed[fi][0] < t) { have += typed[fi][1]; x.curve.push({ t: typed[fi++][0], v: have }); } };
      const put = (o, k, r) => { const q = o[k] || (o[k] = { n: 0, r: 0, w: 0 }); q.n++; q.r += r; if (r > 0.02) q.w++; };
      for (const t of sorted) { const p = t.pnl || 0, r = rOf(t); if (r > 0.02) x.wins++; if (p > 0) x.gp += p; else x.gl -= p; x.net += p; x.sumR += r; if (t.followed !== false) x.followed++; if (!WHO[t.mode]) { const h = E.ny(t.openedAt || t.closedAt).hour; x.hours[h].n++; x.hours[h].r += r; } put(x.markets, idOf(t), r); put(x.models, t.model || t.note || 'Manual', r); put(x.modes, whoOf(t), r); if (t.j && FEELS[t.j.f]) put(x.feels, FEELS[t.j.f], r); e += p; top = Math.max(top, e); x.dd = Math.max(x.dd, top - e); paid(t.closedAt); if (have > 0) ix *= Math.max(0, 1 + p / have); have += p; high = Math.max(high, ix); x.ddPct = Math.max(x.ddPct, 1 - ix / high); x.curve.push({ t: t.closedAt, v: have, id: t.id, p }); }
      if (x.n) paid(Infinity);
      x.winRate = x.n ? x.wins / x.n : 0; x.avgR = x.n ? x.sumR / x.n : 0; x.pf = x.gl ? x.gp / x.gl : x.gp ? Infinity : 0; return x;
    }
    /* the journal. Every finished trade of yours has a page that the terminal writes from the facts. What you write yourself is kept with the trade and stands in its place:
       the feeling (f, or 'none' when you took the terminal's word away), how it went (n), what you learned (l), and the logic of the trade in your own words, line by line (w).
       Everything the form lets you write is kept: nothing is cut after it was saved */
    function journal(id, j) {
      sync(); const t = list.find((x) => x.id === id); if (!t || active(t) || t.status === 'CANCELLED') return false; const s = (v, most = 2000) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, most), w = String(j.w || '').slice(0, 9000).split(/\r?\n/).map((y) => s(y, 9000)).filter(Boolean).join('\n'), x = { f: FEELS[j.f] || j.f === 'none' ? j.f : '', n: s(j.n), l: s(j.l), ...(w ? { w } : {}), at: now() };
      if (x.f || x.n || x.l || x.w) { t.j = x; t.jr = 1; } else delete t.j; save(); return true;
    }
    /* two small things the journal keeps with a finished trade: that its page was read (jr), and how the price went on the way and afterwards
       (jw: best point, worst point, best and worst afterwards in steps of the risk, candles afterwards, minutes of one candle) */
    function paged(id, o = {}) {
      sync(); const t = list.find((x) => x.id === id); if (!t || active(t) || t.status === 'CANCELLED') return false; let changed = false;
      if (o.read && !t.jr) { t.jr = 1; changed = true; }
      if (Array.isArray(o.way) && o.way.length === 6 && o.way.every(Number.isFinite)) { const w = o.way.map((v, i) => (i < 4 ? Math.max(-99, Math.min(99, +v.toFixed(2))) : Math.max(0, Math.round(v)))); if (JSON.stringify(w) !== JSON.stringify(t.jw || null)) { t.jw = w; changed = true; } }
      if (changed) { save(true); tell('page'); } return changed;
    }

    /* proof before real money: all five must be true, and even then nothing is promised */
    function readiness() {
      const l = done().filter((t) => t.v === 5), x = stats(l), first = l.length ? Math.min(...l.map((t) => t.openedAt)) : null, days = first ? Math.floor((now() - first) / DAY) : 0;
      /* a handful of trades proves nothing, so three of the marks stay empty before trade 20 and say so */
      const say = (now, later) => (!x.n ? later : x.n < 20 ? `${now} so far, counts from trade 20` : later), avg = `${Math.abs(x.avgR) < 0.005 ? '' : x.avgR > 0 ? '+' : '−'}${Math.abs(x.avgR).toFixed(2)}R`, kept = `${x.n ? Math.round((100 * x.followed) / x.n) : 0}%`, drop = `${(x.ddPct * 100).toFixed(1)}%`;
      return [
        { id: 'days', name: '90 days on demo', have: days, need: 90, text: `${days} of 90 days`, ok: days >= 90 }, { id: 'trades', name: '40 finished trades', have: x.n, need: 40, text: `${x.n} of 40 trades`, ok: x.n >= 40 },
        { id: 'edge', name: 'Winning after fees', have: Math.max(0, x.avgR), need: 0.1, text: say(avg, x.n ? `${avg} a trade, needs +0.10R` : 'Needs +0.10R a trade'), ok: x.n >= 20 && x.avgR >= 0.1 },
        { id: 'drop', name: 'Worst drop under 10%', have: x.n ? Math.max(0, 0.1 - x.ddPct) : 0, need: 0.1, text: say(drop, x.n ? `${drop} so far` : 'No trades yet'), ok: x.n >= 20 && x.ddPct < 0.1 },
        { id: 'rules', name: 'Rules kept', have: x.n ? x.followed / x.n : 0, need: 0.9, text: say(kept, x.n ? `${kept} of trades, needs 90%` : 'No trades yet'), ok: x.n >= 20 && x.followed / x.n >= 0.9 }
      ];
    }

    /* ------------------------------------------------ repair, reset, export */
    /* the old version could open EUR/USD with the gold price. Such a trade loses many times its risk, which a stop never allows. */
    const broken = () => list.filter((t) => t.v !== 5 && t.status !== 'CANCELLED' && (active(t) ? far.has(t.id) : t.closedAt && (Math.abs(t.pnl || 0) > 8 * riskOf(t) || (t.exitPrice && (t.exitPrice / t.entry > 1.6 || t.exitPrice / t.entry < 0.6)))));
    function repair() { sync(); const l = broken(); if (!l.length || (!keep('ict_v5_removed', [...read('ict_v5_removed', []), ...l]) && !blocked())) return 0; const ids = new Set(l.map((t) => t.id)); balance -= l.reduce((a, t) => a + (active(t) ? t.booked || 0 : t.pnl || 0), 0); list = list.filter((t) => !ids.has(t.id)); day = null; drop(KD); save(); return l.length; }
    const ASIDE = 'ict_v5_before_reset', KF = K + '_flows', flows = () => { const l = read(KF, []); return (Array.isArray(l) ? l : []).filter((f) => Array.isArray(f) && Number.isFinite(f[0]) && Number.isFinite(f[1])); }, me = () => ({ at: now(), balance, list, flows: flows() });
    /* nothing is cleared before the old account is really put aside. No room for two copies: then it is moved, if it must be without the stories of its trades.
       force: the person has saved it as a file, so it may go */
    function reset(start = START, force = false) {
      sync(); const mine = me(); let ok = keep(ASIDE, mine) || blocked();
      if (!ok) { const raw = localStorage.getItem(K); drop(K); ok = write(ASIDE, mine) || write(ASIDE, { ...mine, list: list.map(({ why, ...t }) => t) }); if (!ok && !force) { try { localStorage.setItem(K, raw); } catch (_) { /* it was there a moment ago */ } return false; } if (!ok) drop(ASIDE); }
      list = []; balance = start; day = null; drop(KD); drop(KF); save(); return true;
    }
    /* the two accounts change places, so the trades made since then are not lost either. Together they need no more room than before: both come out first, then both go back in.
       Does that fail, both are put back exactly as they were */
    function undoReset() {
      sync(); const x = read(ASIDE, null), mine = me(); if (!x) return false; const l = Array.isArray(x.list) ? x.list : [], two = [K, ASIDE], was = two.map((k) => localStorage.getItem(k)); two.forEach(drop);
      if ((mine.list.length && !keep(ASIDE, mine)) || !keep(K, l)) { two.forEach(drop); two.forEach((k, i) => { if (was[i] != null) try { localStorage.setItem(k, was[i]); } catch (_) { /* it was there a moment ago */ } }); return false; }
      list = l; balance = x.balance; tidy(); day = null; drop(KD); apart(); if (x.flows && x.flows.length) write(KF, x.flows); else drop(KF); save(); tell('fresh'); return true;
    }
    const setBalance = (v) => { if (!(v >= 10 && v <= 1e7)) return false; sync(); const b = +(+v).toFixed(2); if (list.length && b !== balance) write(KF, [...flows(), [now(), +(b - balance).toFixed(2)]].slice(-300)); balance = b; day = null; today(); save(); return true; };
    const setRules = (r) => { rules = { ...rules, ...r, ...('twoLosses' in r ? { losses: r.twoLosses ? 2 : 0 } : {}) }; rules.maxRisk = 2; rules.risk = Math.min(rules.maxRisk, Math.max(0.1, +rules.risk || 1)); write(KR, rules); tell('change'); };
    function csv(page = null) {
      const q = (v) => `"${String(v ?? '').replace(/"/g, '""').replace(/^([=+@-])/, "'$1")}"`, iso = (t) => (t ? new Date(t).toISOString() : ''), num = (v) => (Number.isFinite(v) ? v : '');
      const rows = [['Opened (UTC)', 'Closed (UTC)', 'Market', 'Timeframe', 'Side', 'By', 'Model', 'Entry', 'Stop at start', 'Target 1', 'Target 2', 'Exit', 'Lots', 'Dollars per 1.00 of price', 'Risk $', 'Result $', 'Result R', 'Status', 'Session', 'Rules kept', 'Why', 'Felt', 'How it went', 'Learned', 'Logic', 'Your own words'].map(q).join(',')];
      for (const t of list) { const p = (page && page(t)) || (t.j ? { f: FEELS[t.j.f], n: t.j.n, l: t.j.l, w: t.j.w } : {}); rows.push([q(iso(t.openedAt)), q(iso(t.closedAt)), q(idOf(t)), q(t.tf), q(t.side === 'BULL' ? 'Buy' : 'Sell'), q(whoOf(t)), q(t.model), num(t.entry), num(t.initSL ?? t.sl), num(t.initTP ?? t.tp), num(t.tp2), num(t.exitPrice), num(t.lots ?? NaN), num(t.qty), num(riskOf(t)), num(+(t.pnl || 0).toFixed(2)), num(+rOf(t).toFixed(2)), q(t.status.replace('−', '-')), q(t.session), q(t.followed === false ? 'No' : 'Yes'), q(t.note), ...['f', 'n', 'l', 'w', 'own'].map((k) => q(String(p[k] || '').replace(/\s*\r?\n\s*/g, ' ')))].join(',')); }
      return '\ufeff' + rows.join('\r\n');
    }

    load();
    return {
      START, on: (k, f) => ears[k].push(f), load, save, get list() { return list; }, get balance() { return balance; }, get rules() { return rules; }, active, equity, floating, today, limits, size, place, tick, peek, bars, watch, close, protect, autopilot,
      done, stats, readiness, broken, repair, reset, undoReset, canUndoReset: () => !!read('ict_v5_before_reset', null), setBalance, setRules, csv, journal, paged, rOf, riskOf, idOf, usd,
      copy: () => ({ [K]: JSON.stringify(list), [B]: balance.toFixed(2) }) /* for the backup file: what is here, also when the browser could not save it */
    };
  }

  /* one file with everything the terminal saved in this browser */
  const Backup = {
    make(more = {}) { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^ict_/.test(k)) o[k] = localStorage.getItem(k); } return JSON.stringify({ app: 'Institutional Trading Terminal', made: new Date().toISOString(), data: { ...o, ...more } }, null, 1); },
    restore(text) { let x = null; try { x = JSON.parse(text); } catch (_) { /* not our file */ } const d = x && x.data; if (!d || typeof d !== 'object') throw new Error('This is not a backup file of the terminal'); const keys = Object.keys(d).filter((k) => /^ict_[a-z0-9_]+$/i.test(k) && typeof d[k] === 'string'); if (!keys.length) throw new Error('The backup file is empty');
      /* the terminal never saves page code. A file that holds some comes from somebody else */
      if (keys.some((k) => /<\s*\/?\s*(script|img|svg|iframe|object|embed|link|style|video|audio|math|form|meta|base|template)\b/i.test(d[k]))) throw new Error('This file holds foreign code. Nothing was changed.');
      const mine = []; for (let i = 0; i < localStorage.length; i++) if (/^ict_/.test(localStorage.key(i))) mine.push(localStorage.key(i)); const old = mine.map((k) => [k, localStorage.getItem(k)]);
      try { mine.forEach(drop); for (const k of keys) localStorage.setItem(k, d[k]); } catch (_) { keys.forEach(drop); for (const [k, v] of old) localStorage.setItem(k, v); throw new Error('This browser has no room for the backup. Nothing was changed.'); } return keys.length; }
  };

  root.DemoAccount = { create, Backup, RULES, FEELS, START, rOf, riskOf, idOf, whoOf, mine: (t) => !WHO[t.mode], usd };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.DemoAccount;
})(typeof window !== 'undefined' ? window : globalThis);
