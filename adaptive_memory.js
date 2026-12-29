/**
 * Institutional Trading Terminal // Edge Memory
 * Remembers how your own demo trades ended, for every market, hour, setup and side.
 * It says nothing before 20 trades of one kind. After that, a kind that keeps losing gets half size. It can never make a trade bigger.
 * Shown in the Quant Lab, saved in this browser only.
 */
(function (root) {
  'use strict';

  const STORAGE_KEY = 'ict_apex_adaptive_v1';
  const MIN_SAMPLES = 20;      // anti-overfitting floor before any nudge activates
  const MAX_SCORE_NUDGE = 6;   // bounded [-6, +6] points max

  function loadStore() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (raw && typeof raw === 'object' && raw.buckets && typeof raw.buckets === 'object') { for (const k of Object.keys(raw.buckets)) if (!raw.buckets[k] || typeof raw.buckets[k] !== 'object') delete raw.buckets[k]; if (!raw.seenIds || typeof raw.seenIds !== 'object') raw.seenIds = {}; return raw; }
    } catch (_) {}
    return { version: 1, updatedAt: null, totalRecorded: 0, buckets: {}, seenIds: {}, scrubbed: 1 };
  }

  function saveStore(store) {
    try {
      store.updatedAt = new Date().toISOString();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch (_) {}
  }

  /* once, for rows of the old version: it could open EUR/USD with the gold price. Such a result is no lesson, so its row is dropped. */
  let most = 500;
  function scrub(limitUsd) {
    if (limitUsd > 0) most = limitUsd;
    const store = loadStore(); if (store.scrubbed) return 0;
    let n = 0;
    for (const [k, b] of Object.entries(store.buckets)) {
      const badLoss = b.losses > 0 && b.grossLossUsd / b.losses > most, badWin = b.wins > 0 && b.grossWinUsd / b.wins > most * 4;
      if (badLoss || badWin) { store.totalRecorded = Math.max(0, (store.totalRecorded || 0) - (b.trades || 0)); delete store.buckets[k]; n++; }
    }
    store.scrubbed = 1; saveStore(store); return n;
  }

  function normalizeSession(sessionLabel) {
    const s = String(sessionLabel || 'OTHER').toUpperCase();
    if (s.includes('LONDON') && (s.includes('OPEN') || s.includes('KILLZONE'))) return 'LONDON_OPEN';
    if (s.includes('SILVER')) return 'SILVER_BULLET';
    if (s.includes('NY AM') || s.includes('AM SESSION') || s.includes('NEW YORK MORNING')) return 'NY_AM';
    if (s.includes('NY PM') || s.includes('PM SESSION') || s.includes('NEW YORK AFTERNOON')) return 'NY_PM';
    if (s.includes('ASIAN')) return 'ASIAN';
    if (s.includes('MACRO')) return 'MACRO';
    return 'OTHER';
  }

  function normalizeModel(noteOrModel) {
    const s = String(noteOrModel || 'ICT').toUpperCase();
    if (s.includes('1ST') || s.includes('FIRST')) return 'FIRST_FVG';
    if (s.includes('UNICORN')) return 'UNICORN';
    if (s.includes('JUDAS')) return 'JUDAS';
    if (s.includes('TURNED')) return 'TURNED_GAP';
    if (s.includes('SWEEP + SHIFT')) return 'SWEEP_SHIFT';
    if (s.includes('SILVER')) return 'SILVER_BULLET';
    if (s.includes('IFVG') || s.includes('INVERSION')) return 'IFVG';
    if (s.includes('BREAKER') || s.includes('BRK')) return 'BREAKER';
    if (s.includes('OB')) return 'ORDER_BLOCK';
    if (s.includes('FVG')) return 'FVG';
    return 'PURE_ICT';
  }

  /* the saved short names in plain words */
  const WORDS = { LONDON_OPEN: 'London killzone', SILVER_BULLET: 'Silver Bullet', NY_AM: 'New York morning', NY_PM: 'New York afternoon', ASIAN: 'Asian range', MACRO: 'Macro', OTHER: 'Other hours', FIRST_FVG: 'First presented gap', UNICORN: 'Unicorn', JUDAS: 'Judas swing', SWEEP_SHIFT: 'Sweep + shift', IFVG: 'Inversion gap', TURNED_GAP: 'Turned gap', BREAKER: 'Breaker', ORDER_BLOCK: 'Order block', FVG: 'Fair value gap', PURE_ICT: 'Other setup' };
  const words = (k) => WORDS[k] || String(k || '').replace(/[^A-Za-z0-9 _/-]/g, '').replace(/_/g, ' ').toLowerCase();

  function makeKey(symbol, session, model, side) {
    return [
      String(symbol || 'UNKNOWN').toUpperCase(),
      normalizeSession(session),
      normalizeModel(model),
      String(side || 'ANY').toUpperCase()
    ].join('|');
  }

  function ensureBucket(store, key) {
    if (!store.buckets[key]) {
      store.buckets[key] = {
        trades: 0,
        wins: 0,
        losses: 0,
        bes: 0,
        grossWinUsd: 0,
        grossLossUsd: 0,
        sumR: 0,
        netPnl: 0,
        wickedAfterStop: 0,
        lastTs: null
      };
    }
    return store.buckets[key];
  }

  function computeMetrics(b) {
    const trades = b.trades || 0;
    const winRate = trades ? (b.wins / trades) * 100 : 0;
    const avgR = trades ? b.sumR / trades : 0;
    const profitFactor = b.grossLossUsd > 0 ? (b.grossWinUsd / b.grossLossUsd) : (b.grossWinUsd > 0 ? 9.99 : 0);
    const mature = trades >= MIN_SAMPLES;

    let scoreNudge = 0;
    let riskMult = 1;
    let status = 'LEARNING';

    if (mature) {
      if (profitFactor >= 1.45 && avgR >= 0.25) {
        scoreNudge = Math.min(MAX_SCORE_NUDGE, Math.round(2 + (avgR * 4)));
        status = 'PROVEN_EDGE';
      } else if (profitFactor < 0.85 || avgR <= -0.15) {
        scoreNudge = -Math.min(MAX_SCORE_NUDGE, Math.round(2 + Math.abs(avgR) * 5));
        riskMult = 0.5;
        status = 'WEAK_EDGE';
      } else {
        status = 'NEUTRAL';
      }
    }

    return {
      trades,
      wins: b.wins,
      losses: b.losses,
      winRate: Number(winRate.toFixed(1)),
      avgR: Number(avgR.toFixed(2)),
      profitFactor: Number(profitFactor.toFixed(2)),
      netPnl: Number(b.netPnl.toFixed(2)),
      mature,
      scoreNudge,
      riskMult,
      status
    };
  }

  /**
   * Record a closed trade once (idempotent via tradeId).
   * trade = { id, rawSymbol|symbol, session, note|model, side, pnl, initRiskUsd, wickedAfterStop? }
   */
  function recordOutcome(trade) {
    if (!trade) return null;
    const store = loadStore();
    const id = String(trade.id || `${trade.openedAt || ''}_${trade.closedAt || ''}_${trade.symbol || ''}`);
    if (id && store.seenIds[id]) return null;

    const pnl = Number(trade.pnl || 0);
    const riskUsd = Math.max(0.01, Math.abs(Number(trade.initRiskUsd || trade.riskUsd || 50)));
    const rMult = Math.max(-5, Math.min(10, pnl / riskUsd));
    const key = makeKey(trade.rawSymbol || trade.symbol, trade.session, trade.model || trade.note, trade.side);

    const b = ensureBucket(store, key);
    b.trades += 1;
    if (pnl > 0.01) { b.wins += 1; b.grossWinUsd += pnl; }
    else if (pnl < -0.01) { b.losses += 1; b.grossLossUsd += Math.abs(pnl); }
    else { b.bes += 1; }
    b.sumR += rMult;
    b.netPnl += pnl;
    if (trade.wickedAfterStop) b.wickedAfterStop += 1;
    b.lastTs = new Date().toISOString();

    if (id) store.seenIds[id] = 1;
    store.totalRecorded += 1;
    saveStore(store);
    return { key, metrics: computeMetrics(b) };
  }

  /**
   * Query bounded calibration advice for a candidate setup.
   * Returns neutral { scoreNudge: 0, riskMult: 1, mature: false } until >= 20 trades exist.
   */
  function evaluateSetup({ symbol, session, model, side }) {
    const store = loadStore();
    const key = makeKey(symbol, session, model, side);
    const b = store.buckets[key];
    if (!b) {
      return {
        key,
        trades: 0,
        mature: false,
        scoreNudge: 0,
        riskMult: 1,
        status: 'LEARNING',
        minSamples: MIN_SAMPLES
      };
    }
    return { key, minSamples: MIN_SAMPLES, ...computeMetrics(b) };
  }

  function getSummary() {
    const store = loadStore();
    const rows = Object.entries(store.buckets)
      .map(([key, b]) => ({ key, ...computeMetrics(b) }))
      .sort((a, b) => b.trades - a.trades);
    return {
      totalRecorded: store.totalRecorded,
      updatedAt: store.updatedAt,
      minSamples: MIN_SAMPLES,
      rows
    };
  }

  function exportJSON() {
    return JSON.stringify(loadStore(), null, 2);
  }

  function importJSON(jsonText) {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object' || !parsed.buckets) {
      throw new Error('This is not an Edge Memory file');
    }
    /* only real numbers get in, whatever the file says */
    const clean = { version: 1, updatedAt: null, totalRecorded: 0, buckets: {}, seenIds: {} };
    for (const [k, b] of Object.entries(parsed.buckets).slice(0, 2000)) {
      if (!b || typeof b !== 'object' || k.split('|').length !== 4 || /[<>"'&]/.test(k)) continue;
      const n = {}; for (const f of ['trades', 'wins', 'losses', 'bes', 'grossWinUsd', 'grossLossUsd', 'sumR', 'netPnl', 'wickedAfterStop']) n[f] = Number.isFinite(+b[f]) ? +b[f] : 0;
      n.lastTs = null; clean.buckets[k] = n; clean.totalRecorded += n.trades;
    }
    for (const k of Object.keys(parsed.seenIds || {}).slice(0, 20000)) clean.seenIds[k] = 1;
    saveStore(clean); scrub();
    return getSummary();
  }

  function reset() {
    try { localStorage.removeItem(STORAGE_KEY); } catch (_) { /* storage blocked */ }
    return getSummary();
  }

  root.AdaptiveMemory = {
    MIN_SAMPLES,
    MAX_SCORE_NUDGE,
    words,
    recordOutcome,
    evaluateSetup,
    getSummary,
    exportJSON,
    importJSON,
    scrub,
    reset
  };
})(typeof window !== 'undefined' ? window : globalThis);
