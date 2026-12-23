/**
 * Institutional Trading Terminal // Sounds
 * Every moment has its own sound. The browser makes them itself, there is no sound file.
 *
 *   Dark theme  : the inside of a fine watch. Ratchet, crown, lever, and the two gongs of a minute repeater.
 *   Bright theme: glass and water drops.
 *   Books       : paper, in both themes.
 *
 * A buy climbs and a sell falls, a target climbs further, a stop sinks. So the ear knows the direction before the eye.
 * The browser allows sound after the first click or key.
 */
window.SoundFX = (function () {
  'use strict';
  const MUTE = 'ict_v46_sound_muted', KEY = 'ict_v5_sound', get = (k) => { try { return localStorage.getItem(k); } catch (_) { return null; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch (_) { /* saving is blocked */ } };
  let muted = get(MUTE) === '1', prefs = { vol: 70, small: true, bell: true }; try { prefs = { ...prefs, ...JSON.parse(get(KEY) || '{}') }; } catch (_) { /* the standard */ }

  /* ============================================================ the instruments. Each one writes into a desk `d`: { c: context, dry, wet, t: start } */
  let noise = null; const hiss = (c) => { if (!noise || noise.sampleRate !== c.sampleRate) { noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const x = noise.getChannelData(0); let s = 7; for (let i = 0; i < x.length; i++) { s = (s * 16807) % 2147483647; x[i] = (s / 2147483647) * 2 - 1; } } return noise; };
  function out(d, pan, wet) { const c = d.c, g = c.createGain(), p = c.createStereoPanner(), w = c.createGain(); p.pan.value = pan; w.gain.value = wet; g.connect(p); p.connect(d.dry); p.connect(w); w.connect(d.wet); return g; }
  /* something that rings after a hit: a few tones at once, the high ones fade first */
  function ring(d, at, f, g, { parts, hit = 0.002, pan = 0, wet = 0.3, beat = 0 }) {
    const o = out(d, pan, wet), t = d.t + at; for (const [k, a, len] of parts) for (const s of beat ? [-beat, beat] : [0]) {
      if (f * k > 15000) continue; const v = d.c.createOscillator(), e = d.c.createGain(); v.frequency.value = f * k + s; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g * a * (beat ? 0.5 : 1), t + hit); e.gain.setTargetAtTime(0, t + hit, len / 4.6); v.connect(e).connect(o); v.start(t); v.stop(t + hit + len * 1.5);
    }
  }
  /* a short piece of noise through a narrow window: metal on metal, a finger on wood */
  function chip(d, at, f, g, { q = 3, len = 0.006, pan = 0, wet = 0.12, type = 'bandpass' } = {}) {
    if (type === 'bandpass') g *= Math.min(7, Math.sqrt((13e3 * q) / f)); /* a narrow window lets little through: this gives it back */
    const t = d.t + at, n = d.c.createBufferSource(), b = d.c.createBiquadFilter(), e = d.c.createGain(); n.buffer = hiss(d.c); b.type = type; b.frequency.value = f; b.Q.value = q; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + 0.0006); e.gain.setTargetAtTime(0, t + 0.0006, len);
    n.connect(b).connect(e).connect(out(d, pan, wet)); n.start(t, (at * 7.31 + f / 9000) % 0.8); n.stop(t + len * 9 + 0.01);
  }
  /* a tone that slides: a drop of water goes up, a knock on wood goes down */
  function slide(d, at, a, b, g, { time = 0.05, len = 0.09, pan = 0, wet = 0.3, type = 'sine' } = {}) {
    const t = d.t + at, v = d.c.createOscillator(), e = d.c.createGain(); v.type = type; v.frequency.setValueAtTime(a, t); v.frequency.exponentialRampToValueAtTime(b, t + time); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + 0.004); e.gain.setTargetAtTime(0, t + 0.012, len / 4.6); v.connect(e).connect(out(d, pan, wet)); v.start(t); v.stop(t + len * 2 + 0.05);
  }
  /* a breath: tones that swell and go */
  function swell(d, at, f, g, { up = 0.2, len = 0.7, pan = 0, wet = 0.5 } = {}) {
    const t = d.t + at, o = out(d, pan, wet); for (const s of [-0.9, 0.9]) { const v = d.c.createOscillator(), e = d.c.createGain(); v.frequency.value = f + s; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g / 2, t + up); e.gain.setTargetAtTime(0, t + up, (len - up) / 4); v.connect(e).connect(o); v.start(t); v.stop(t + len + 0.6); }
  }
  /* paper: many small grains of noise while the window wanders */
  function paper(d, at, len, from, to, g, pan0 = -0.3, pan1 = 0.3) {
    const t = d.t + at, n = d.c.createBufferSource(), b = d.c.createBiquadFilter(), h = d.c.createBiquadFilter(), e = d.c.createGain(), p = d.c.createStereoPanner(), w = d.c.createGain(); n.buffer = hiss(d.c); n.loop = true; b.type = 'bandpass'; b.Q.value = 0.8; b.frequency.setValueAtTime(from, t); b.frequency.exponentialRampToValueAtTime(to, t + len); h.type = 'highpass'; h.frequency.value = 500;
    e.gain.setValueAtTime(0, t); const k = Math.round(len / 0.011); let s = 3; for (let i = 1; i < k; i++) { s = (s * 16807) % 2147483647; const x = i / k; e.gain.linearRampToValueAtTime(g * Math.sin(Math.PI * x ** 0.7) * (0.35 + 0.65 * ((s % 1000) / 1000)), t + x * len); } e.gain.linearRampToValueAtTime(0, t + len);
    p.pan.setValueAtTime(pan0, t); p.pan.linearRampToValueAtTime(pan1, t + len); w.gain.value = 0.15; n.connect(b).connect(h).connect(e).connect(p); p.connect(d.dry); p.connect(w); w.connect(d.wet); n.start(t); n.stop(t + len + 0.02);
  }

  /* ============================================================ the two boxes of sound */
  const GONG = [[1, 1, 1.5], [2.74, 0.42, 0.8], [5.38, 0.2, 0.36], [8.9, 0.07, 0.14]], DULL = [[1, 1, 0.42], [2.74, 0.16, 0.18]], GLASS = [[1, 1, 0.85], [2.32, 0.2, 0.4], [4.25, 0.1, 0.16], [6.63, 0.04, 0.07]], BRASS = [[0.5, 0.35, 0.9], [1, 1, 0.8], [1.2, 0.5, 0.6], [1.5, 0.35, 0.5], [2, 0.6, 0.45], [2.67, 0.3, 0.3], [3.9, 0.22, 0.2], [5.4, 0.12, 0.1]];
  const gong = (d, at, f, g, pan = 0, parts = GONG) => { chip(d, at, 5200, g * 0.3, { len: 0.002 }); ring(d, at, f, g, { parts, beat: 0.55, pan, wet: 0.42 }); }, glass = (d, at, f, g, pan = 0) => ring(d, at, f, g, { parts: GLASS, hit: 0.003, pan, wet: 0.5 });
  /* one tooth of a wheel: three contacts within a hundredth of a second */
  const tooth = (d, at, g, f = 3100, pan = 0) => { chip(d, at, f, g, { q: 5, len: 0.0022, pan }); chip(d, at + 0.0045, f * 1.55, g * 0.6, { q: 7, len: 0.0016, pan }); chip(d, at + 0.0095, f * 0.62, g * 0.75, { q: 4, len: 0.0035, pan }); };
  /* the crown goes in or out */
  const crown = (d, at, g, up) => { tooth(d, at, g * 0.8, up ? 2300 : 3300); tooth(d, at + 0.03, g, up ? 3500 : 2100); slide(d, at + 0.03, up ? 180 : 250, up ? 270 : 135, g * 0.6, { time: 0.03, len: 0.06, wet: 0.1 }); };
  const drop = (d, at, f, g, pan = 0) => { slide(d, at, f, f * 2.1, g, { time: 0.045, len: 0.1, pan, wet: 0.5 }); slide(d, at + 0.052, f * 1.5, f * 2.7, g * 0.35, { time: 0.03, len: 0.06, pan, wet: 0.5 }); }, sink = (d, at, f, g, pan = 0) => slide(d, at, f * 1.9, f, g, { time: 0.06, len: 0.11, pan, wet: 0.45 });
  const knock = (d, at, g, f = 210) => { slide(d, at, f * 1.5, f, g, { time: 0.02, len: 0.07, wet: 0.15 }); chip(d, at, 1100, g * 0.2, { q: 1.4, len: 0.004 }); }, tap = (d, at, g) => { slide(d, at, 1500, 1180, g, { time: 0.012, len: 0.025, wet: 0.2 }); chip(d, at, 2600, g * 0.25, { q: 1.2, len: 0.0025 }); };
  /* paper and cloth sound the same everywhere */
  const BOOK = {
    book: (d) => { paper(d, 0, 0.12, 700, 1600, 0.05, -0.1, 0.1); slide(d, 0.05, 120, 62, 0.13, { time: 0.05, len: 0.1, wet: 0.1 }); paper(d, 0.16, 0.42, 1300, 4300, 0.13, 0.5, -0.45); paper(d, 0.44, 0.2, 3600, 1700, 0.05, -0.4, -0.1); },
    page: (d) => { paper(d, 0, 0.27, 1500, 5200, 0.12, 0.45, -0.45); chip(d, 0.27, 900, 0.03, { q: 1, len: 0.012, type: 'lowpass' }); },
    shut: (d) => { paper(d, 0, 0.16, 3000, 900, 0.07, -0.35, 0); slide(d, 0.14, 150, 58, 0.22, { time: 0.05, len: 0.12, wet: 0.16 }); chip(d, 0.14, 700, 0.12, { q: 0.8, len: 0.009, type: 'lowpass' }); },
    ribbon: (d) => { paper(d, 0, 0.13, 2600, 6800, 0.13, -0.1, 0.15); slide(d, 0.11, 900, 1250, 0.05, { time: 0.02, len: 0.04 }); },
    bell: (d) => { for (let i = 0; i < 9; i++) { const g = 0.075 * (1 - i * 0.05); chip(d, i * 0.115, 4200, g * 0.6, { len: 0.003 }); ring(d, i * 0.115, 788, g, { parts: BRASS, wet: 0.35, pan: 0 }); } }
  };
  const BOXES = {
    chronograph: {
      ...BOOK, tick: (d) => tooth(d, 0, 0.2), on: (d) => crown(d, 0, 0.2, true), off: (d) => crown(d, 0, 0.2, false),
      theme: (d) => { let t = 0; for (let i = 0; i < 11; i++) { tooth(d, t, 0.09 + i * 0.012, 2500 + i * 130, -0.3 + i * 0.06); t += 0.07 - i * 0.0042; } crown(d, t + 0.02, 0.24, true); gong(d, t + 0.06, 293.66, 0.06); },
      signalUp: (d) => { gong(d, 0, 440, 0.11, -0.15); gong(d, 0.17, 659.26, 0.12, 0.15); }, signalDown: (d) => { gong(d, 0, 659.26, 0.12, 0.15); gong(d, 0.17, 440, 0.12, -0.15); },
      news: (d) => { for (const t of [0, 0.62]) { gong(d, t, 740, 0.13, 0.2); gong(d, t + 0.2, 554.37, 0.14, -0.2); } swell(d, 0, 138.59, 0.06, { up: 0.5, len: 1.4 }); },
      placed: (d) => { crown(d, 0, 0.26, true); gong(d, 0.045, 587.33, 0.085); }, waiting: (d) => { crown(d, 0, 0.22, true); tooth(d, 0.17, 0.17); tooth(d, 0.42, 0.13); },
      target: (d) => { [440, 587.33, 739.99].forEach((f, i) => gong(d, i * 0.1, f, 0.1, -0.2 + i * 0.2)); }, targets: (d) => { [440, 587.33, 739.99, 880, 1174.66].forEach((f, i) => gong(d, i * 0.1, f, 0.1, -0.35 + i * 0.17)); swell(d, 0.3, 293.66, 0.05, { up: 0.3, len: 1.1 }); },
      stop: (d) => { knock(d, 0, 0.13, 120); gong(d, 0.02, 293.66, 0.13, 0, DULL); gong(d, 0.2, 220, 0.14, 0, DULL); }, closed: (d) => { crown(d, 0, 0.24, false); gong(d, 0.05, 440, 0.085, 0, DULL); }, cancel: (d) => { for (let i = 0; i < 4; i++) tooth(d, i * 0.055, 0.24 - i * 0.04, 3300 - i * 420); }, no: (d) => { knock(d, 0, 0.17, 130); knock(d, 0.13, 0.17, 112); },
      headline: (d) => { [0, 0.06, 0.12, 0.24, 0.3].forEach((t, i) => tooth(d, t, i === 3 ? 0.26 : 0.17, 2700, 0.25)); }, mind: (d) => { swell(d, 0, 220, 0.07, { up: 0.16, len: 0.6, pan: -0.2 }); swell(d, 0.09, 329.63, 0.06, { up: 0.16, len: 0.6, pan: 0.2 }); tooth(d, 0.3, 0.13); }, night: (d) => { gong(d, 0, 587.33, 0.05, 0.2); gong(d, 0.45, 440, 0.05, 0); gong(d, 0.9, 293.66, 0.06, -0.2); }
    },
    daylight: {
      ...BOOK, tick: (d) => tap(d, 0, 0.13), on: (d) => drop(d, 0, 620, 0.15), off: (d) => sink(d, 0, 560, 0.15),
      theme: (d) => { [784, 1174.7, 987.8, 1568, 1318.5, 1975.5, 2349.3, 1760, 3136].forEach((f, i) => glass(d, 0.03 + i * 0.062, f, 0.045 - i * 0.002, -0.7 + i * 0.17)); swell(d, 0, 392, 0.045, { up: 0.35, len: 1 }); },
      signalUp: (d) => { glass(d, 0, 784, 0.13, -0.15); glass(d, 0.15, 1174.7, 0.13, 0.15); }, signalDown: (d) => { glass(d, 0, 1174.7, 0.13, 0.15); glass(d, 0.15, 784, 0.14, -0.15); },
      news: (d) => { swell(d, 0, 493.88, 0.08, { up: 0.3, len: 1.3 }); swell(d, 0.05, 739.99, 0.05, { up: 0.3, len: 1.3 }); [0.1, 0.3, 0.7, 0.9].forEach((t, i) => glass(d, t, i % 2 ? 1108.7 : 1480, 0.12, i % 2 ? -0.25 : 0.25)); },
      placed: (d) => { drop(d, 0, 520, 0.2); glass(d, 0.1, 1568, 0.08, 0.1); }, waiting: (d) => { drop(d, 0, 470, 0.09); drop(d, 0.2, 470, 0.05, 0.2); },
      target: (d) => { [784, 987.77, 1174.7].forEach((f, i) => glass(d, i * 0.09, f, 0.12, -0.2 + i * 0.2)); }, targets: (d) => { [784, 987.77, 1174.7, 1568, 1975.5].forEach((f, i) => glass(d, i * 0.09, f, 0.115, -0.35 + i * 0.17)); swell(d, 0.25, 392, 0.05, { up: 0.3, len: 1.1 }); },
      stop: (d) => { knock(d, 0, 0.12, 190); glass(d, 0.01, 329.63, 0.13, 0); glass(d, 0.19, 261.63, 0.14, 0); }, closed: (d) => { tap(d, 0, 0.13); glass(d, 0.03, 659.26, 0.11); }, cancel: (d) => { sink(d, 0, 640, 0.08, 0.1); sink(d, 0.11, 480, 0.08, -0.1); }, no: (d) => { knock(d, 0, 0.17, 230); knock(d, 0.12, 0.17, 200); },
      headline: (d) => { drop(d, 0, 900, 0.05, 0.3); drop(d, 0.09, 1150, 0.045, 0.1); drop(d, 0.2, 1000, 0.05, 0.35); }, mind: (d) => { swell(d, 0, 587.33, 0.06, { up: 0.2, len: 0.7, pan: -0.2 }); swell(d, 0.1, 880, 0.045, { up: 0.2, len: 0.7, pan: 0.2 }); glass(d, 0.32, 1760, 0.03); }, night: (d) => { glass(d, 0, 784, 0.06, 0.2); glass(d, 0.42, 659.26, 0.06, 0); glass(d, 0.84, 523.25, 0.07, -0.2); }
    }
  };
  /* small ones belong to a click and can be switched off alone */
  const SMALL = new Set(['tick', 'on', 'off', 'theme', 'book', 'page', 'shut', 'ribbon', 'cancel']);
  const NAMES = [['signalUp', 'Buy signal'], ['signalDown', 'Sell signal'], ['placed', 'Order placed'], ['waiting', 'Order waits'], ['target', 'First target'], ['targets', 'Second target'], ['stop', 'Stop'], ['closed', 'Trade closed'], ['no', 'Order refused'], ['news', 'Big news ahead'], ['headline', 'New headline'], ['mind', 'The AI has a new opinion'], ['bell', 'Opening bell'], ['night', 'The day is studied'], ['theme', 'Theme'], ['book', 'Open a book'], ['page', 'Next book'], ['ribbon', 'Bookmark'], ['on', 'Switch']];

  /* ============================================================ the room they sound in */
  function room(c, bright) { const len = bright ? 1.5 : 1, b = c.createBuffer(2, Math.ceil(c.sampleRate * len), c.sampleRate); let s = 11; for (let k = 0; k < 2; k++) { const x = b.getChannelData(k); let low = 0; for (let i = 0; i < x.length; i++) { s = (s * 16807) % 2147483647; const v = (s / 2147483647) * 2 - 1, t = i / x.length; low += (v - low) * (bright ? 0.55 : 0.3) * (1 - t * 0.7); x[i] = low * (1 - t) ** (bright ? 3.2 : 4.2) * (i < c.sampleRate * 0.008 ? i / (c.sampleRate * 0.008) : 1); } } return b; }
  function desk(c, theme, vol) { const main = c.createGain(), dry = c.createGain(), wet = c.createGain(), v = c.createConvolver(), lim = c.createDynamicsCompressor(); main.gain.value = vol; v.buffer = room(c, theme === 'daylight'); wet.connect(v); const w = c.createGain(); w.gain.value = 0.9; v.connect(w); dry.connect(main); w.connect(main); lim.threshold.value = -9; lim.ratio.value = 6; main.connect(lim); lim.connect(c.destination); return { c, main, dry, wet, theme }; }

  let ctx = null, on = null; const last = new Map(), themeNow = () => (document.documentElement.dataset.theme === 'daylight' ? 'daylight' : 'chronograph'), loud = () => (prefs.vol / 100) ** 1.6 * 1.7;
  function wake() { if (muted) return null; const X = window.AudioContext || window.webkitAudioContext; if (!X) return null; if (!ctx) { if (!allowed) return null; ctx = new X({ latencyHint: 'interactive' }); } if (ctx.state === 'suspended') ctx.resume().catch(() => { /* before the first click */ }); return ctx; }
  let allowed = false; const unlock = () => { allowed = true; wake(); }; for (const k of ['pointerdown', 'keydown']) addEventListener(k, unlock, { once: true, passive: true, capture: true });

  function play(name, force) {
    const theme = themeNow(), f = BOXES[theme][name]; if (!f || (!force && ((SMALL.has(name) && !prefs.small) || (name === 'bell' && !prefs.bell)))) return false; const c = wake(); if (!c) return false;
    const t = performance.now(); if (t - (last.get(name) || -1e9) < (SMALL.has(name) ? 70 : 350)) return false; last.set(name, t); /* the same sound twice at once is only louder */
    if (!on || on.theme !== theme) { const old = on; on = desk(c, theme, loud()); if (old) setTimeout(() => old.main.disconnect(), 3000); } on.main.gain.value = loud(); on.t = c.currentTime + 0.012; try { f(on); } catch (_) { return false; } return true;
  }
  /* one sound as numbers, for the tests */
  async function render(name, theme, secs = 3) { const c = new OfflineAudioContext(2, 44100 * secs, 44100), d = desk(c, theme, loud()); d.t = 0.02; BOXES[theme][name](d); return c.startRendering(); }

  const set = (o) => { Object.assign(prefs, o); prefs.vol = Math.max(0, Math.min(100, +prefs.vol || 0)); put(KEY, JSON.stringify(prefs)); };
  function toggleMute() { muted = !muted; put(MUTE, muted ? '1' : '0'); if (!muted) { allowed = true; play('on', true); } return muted; }
  return { play, render, set, NAMES, SMALL, BOXES, get prefs() { return prefs; }, get ready() { return !!ctx && ctx.state === 'running'; }, isMuted: () => muted, toggleMute };
})();
