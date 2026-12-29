/**
 * Institutional Trading Terminal // Sounds
 * Every moment has its own sound. The browser makes them itself, there is no sound file.
 *
 *   Filament: one thin wire under tension. It is plucked, damped with a finger, or stroked.
 *   Halo    : soft bowls, felt and breath, in a large quiet room.
 *   Books   : paper, in both looks.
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

  /* a wire that is plucked: the shape it has under the finger runs round and round in a line as long as one swing, and gets softer each time. So every note is worked out like a real string, once */
  const WIRES = new Map();
  function wireNote(c, f, len, h) {
    const key = [c.sampleRate, f, len, h].join(), old = WIRES.get(key); if (old) return old; if (WIRES.size > 80) WIRES.clear();
    const R = c.sampleRate, n = R / f + h, N = Math.floor(n - 0.1), z = n - N, C = (1 - z) / (1 + z), total = Math.ceil(R * Math.min(2.4, len * 1.2 + 0.05)), keep = 10 ** (-3 / (f * len)), b = c.createBuffer(1, total, R), x = b.getChannelData(0), line = new Float32Array(N);
    const at = 0.19 * N; let s = 7, mean = 0; for (let i = 0; i < N; i++) { s = (s * 16807) % 2147483647; const bend = i < at ? i / at : (N - i) / (N - at), edge = i < at ? 1 - at / N : -at / N; line[i] = bend * 0.62 + edge * 0.3 + ((s / 2147483647) * 2 - 1) * 0.07; mean += line[i] / N; }
    for (let i = 0; i < N; i++) line[i] -= mean; /* the finger pulls near the end of the wire, that makes a thin, clear tone */
    let p = 0, a = 0, o = 0, top = 1e-6; for (let i = 0; i < total; i++) { const y = line[p], q = p + 1 === N ? 0 : p + 1, v = keep * ((1 - h) * y + h * line[q]), w = C * v + a - C * o; a = v; o = w; line[p] = w; p = q; x[i] = y; if (y > top) top = y; else if (-y > top) top = -y; }
    const end = Math.round(R * 0.02); for (let i = 0; i < total; i++) x[i] = (x[i] / top) * (total - i < end ? (total - i) / end : 1); WIRES.set(key, b); return b;
  }
  function pluck(d, at, f, g, { len = 1.2, pan = 0, wet = 0.2, h = 0.34 } = {}) { const n = d.c.createBufferSource(), e = d.c.createGain(); n.buffer = wireNote(d.c, f, len, h); e.gain.value = g; n.connect(e).connect(out(d, pan, wet)); n.start(d.t + at); }
  /* air that moves: noise through a wide window that opens and closes slowly */
  function air(d, at, len, from, to, g, pan0 = 0, pan1 = 0) {
    const t = d.t + at, n = d.c.createBufferSource(), b = d.c.createBiquadFilter(), e = d.c.createGain(), p = d.c.createStereoPanner(), w = d.c.createGain(), k = 48; n.buffer = hiss(d.c); n.loop = true; b.type = 'bandpass'; b.Q.value = 0.7; b.frequency.setValueAtTime(from, t); b.frequency.exponentialRampToValueAtTime(to, t + len);
    e.gain.setValueAtTime(0, t); for (let i = 1; i <= k; i++) e.gain.linearRampToValueAtTime(g * Math.sin(Math.PI * (i / k) ** 0.8) ** 2, t + (i / k) * len); p.pan.setValueAtTime(pan0, t); p.pan.linearRampToValueAtTime(pan1, t + len); w.gain.value = 0.5; n.connect(b).connect(e).connect(p); p.connect(d.dry); p.connect(w); w.connect(d.wet); n.start(t); n.stop(t + len + 0.02);
  }

  /* ============================================================ the two boxes of sound */
  const BRASS = [[0.5, 0.35, 0.9], [1, 1, 0.8], [1.2, 0.5, 0.6], [1.5, 0.35, 0.5], [2, 0.6, 0.45], [2.67, 0.3, 0.3], [3.9, 0.22, 0.2], [5.4, 0.12, 0.1]], BOWL = [[1, 1, 1.9], [2.71, 0.13, 0.8], [5.18, 0.03, 0.3]], SHUT = [[1, 1, 0.55], [2.71, 0.08, 0.2]];
  const bowl = (d, at, f, g, pan = 0, parts = BOWL, hit = 0.02) => { ring(d, at, f, g, { parts, hit, beat: 0.6, pan, wet: 0.55 }); chip(d, at, 380, g * 0.16, { q: 0.7, len: 0.012, pan, type: 'lowpass' }); };
  /* a finger with felt on it */
  const felt = (d, at, f, g, pan = 0) => { slide(d, at, f * 1.16, f, g, { time: 0.03, len: 0.085, pan, wet: 0.13 }); chip(d, at, 520, g * 0.35, { q: 0.7, len: 0.006, pan, type: 'lowpass' }); };
  /* the finger lies on the wire: only a short dry note */
  const mute = (d, at, f, g, pan = 0, len = 0.17) => { pluck(d, at, f, g, { len, pan, wet: 0.14, h: 0.4 }); chip(d, at, 5200, g * 0.1, { len: 0.0014, pan }); };
  const knock = (d, at, g, f = 210) => { slide(d, at, f * 1.5, f, g, { time: 0.02, len: 0.07, wet: 0.15 }); chip(d, at, 1100, g * 0.2, { q: 1.4, len: 0.004 }); };
  /* paper and cloth sound the same everywhere */
  const BOOK = {
    book: (d) => { paper(d, 0, 0.12, 700, 1600, 0.05, -0.1, 0.1); slide(d, 0.05, 120, 62, 0.13, { time: 0.05, len: 0.1, wet: 0.1 }); paper(d, 0.16, 0.42, 1300, 4300, 0.13, 0.5, -0.45); paper(d, 0.44, 0.2, 3600, 1700, 0.05, -0.4, -0.1); },
    page: (d) => { paper(d, 0, 0.27, 1500, 5200, 0.12, 0.45, -0.45); chip(d, 0.27, 900, 0.03, { q: 1, len: 0.012, type: 'lowpass' }); },
    shut: (d) => { paper(d, 0, 0.16, 3000, 900, 0.07, -0.35, 0); slide(d, 0.14, 150, 58, 0.22, { time: 0.05, len: 0.12, wet: 0.16 }); chip(d, 0.14, 700, 0.12, { q: 0.8, len: 0.009, type: 'lowpass' }); },
    ribbon: (d) => { paper(d, 0, 0.13, 2600, 6800, 0.13, -0.1, 0.15); slide(d, 0.11, 900, 1250, 0.05, { time: 0.02, len: 0.04 }); },
    bell: (d) => { for (let i = 0; i < 9; i++) { const g = 0.075 * (1 - i * 0.05); chip(d, i * 0.115, 4200, g * 0.6, { len: 0.003 }); ring(d, i * 0.115, 788, g, { parts: BRASS, wet: 0.35, pan: 0 }); } }
  };
  const BOXES = {
    wire: {
      ...BOOK, tick: (d) => mute(d, 0, 1760, 0.24, 0, 0.09), on: (d) => { mute(d, 0, 880, 0.21, -0.08); mute(d, 0.06, 1318.51, 0.24, 0.08); }, off: (d) => { mute(d, 0, 1318.51, 0.22, 0.08); mute(d, 0.06, 880, 0.23, -0.08); },
      theme: (d) => { [293.66, 369.99, 440, 493.88, 587.33, 739.99, 880, 987.77, 1174.66, 1479.98, 1760, 1975.53, 2349.32].forEach((f, i) => pluck(d, 0.046 * i - 0.0011 * i * i, f, 0.1 + i * 0.004, { len: 1.5, pan: -0.6 + i * 0.1, wet: 0.35 })); },
      signalUp: (d) => { pluck(d, 0, 587.33, 0.26, { pan: -0.15 }); pluck(d, 0.15, 880, 0.27, { pan: 0.15 }); }, signalDown: (d) => { pluck(d, 0, 880, 0.26, { pan: 0.15 }); pluck(d, 0.15, 587.33, 0.28, { pan: -0.15 }); },
      news: (d) => { pluck(d, 0, 146.83, 0.2, { len: 2 }); [0, 0.62].forEach((t, k) => [0, 0.09, 0.18, 0.27].forEach((s, i) => pluck(d, t + s, k ? 739.99 : 880, 0.13 + i * 0.035, { len: i === 3 ? 1.1 : 0.4, pan: k ? -0.25 : 0.25 }))); },
      placed: (d) => { [293.66, 440, 587.33, 880].forEach((f, i) => pluck(d, i * 0.017, f, 0.13, { len: 1.1, pan: -0.15 + i * 0.1 })); }, waiting: (d) => { mute(d, 0, 587.33, 0.2, 0, 0.13); mute(d, 0.2, 587.33, 0.13, 0.15, 0.13); },
      target: (d) => { [587.33, 739.99, 880].forEach((f, i) => pluck(d, i * 0.1, f, 0.22, { pan: -0.2 + i * 0.2 })); }, targets: (d) => { pluck(d, 0, 146.83, 0.15, { len: 2 }); [587.33, 739.99, 880, 1174.66, 1479.98].forEach((f, i) => pluck(d, i * 0.09, f, 0.21, { len: 1.4, pan: -0.35 + i * 0.17 })); },
      stop: (d) => { knock(d, 0, 0.1, 110); mute(d, 0, 293.66, 0.3, 0, 0.3); mute(d, 0.19, 196, 0.33, 0, 0.42); }, closed: (d) => { pluck(d, 0, 440, 0.2, { len: 0.7 }); pluck(d, 0.012, 587.33, 0.13, { len: 0.7, pan: 0.1 }); }, cancel: (d) => { [1174.66, 880, 659.26].forEach((f, i) => mute(d, i * 0.062, f, 0.26 - i * 0.035, 0.12 - i * 0.12, 0.13)); }, no: (d) => { for (const t of [0, 0.14]) { knock(d, t, 0.12, 118); mute(d, t, 146.83, 0.26, 0, 0.16); } },
      headline: (d) => { [0, 0.07, 0.21].forEach((t, i) => mute(d, t, 1318.51, 0.11 + (i === 2 ? 0.03 : 0), 0.25)); }, mind: (d) => { pluck(d, 0, 880, 0.1, { len: 1.3, pan: -0.2, h: 0.5, wet: 0.4 }); pluck(d, 0.17, 1318.51, 0.1, { len: 1.3, pan: 0.2, h: 0.5, wet: 0.4 }); }, night: (d) => { [880, 587.33, 440, 293.66].forEach((f, i) => pluck(d, i * 0.34, f, 0.1, { len: 1.6, pan: 0.24 - i * 0.16, h: 0.46, wet: 0.4 })); }
    },
    halo: {
      ...BOOK, tick: (d) => felt(d, 0, 640, 0.11), on: (d) => { felt(d, 0, 494, 0.12, -0.06); felt(d, 0.065, 740, 0.12, 0.06); }, off: (d) => { felt(d, 0, 740, 0.12, 0.06); felt(d, 0.065, 494, 0.13, -0.06); },
      theme: (d) => { air(d, 0, 1.15, 300, 2600, 0.07, -0.5, 0.5); [220, 329.63, 440, 554.37, 659.26, 987.77].forEach((f, i) => swell(d, i * 0.085, f, 0.07 - i * 0.006, { up: 0.32, len: 1.35, pan: -0.4 + i * 0.16 })); },
      signalUp: (d) => { bowl(d, 0, 440, 0.13, -0.15); bowl(d, 0.2, 659.26, 0.13, 0.15); }, signalDown: (d) => { bowl(d, 0, 659.26, 0.12, 0.15); bowl(d, 0.2, 440, 0.14, -0.15); },
      news: (d) => { air(d, 0, 1.5, 420, 1100, 0.05); swell(d, 0, 164.81, 0.08, { up: 0.5, len: 1.6 }); [0, 0.24, 0.62, 0.86].forEach((t, i) => bowl(d, t, i % 2 ? 493.88 : 659.26, 0.125, i % 2 ? -0.25 : 0.25, BOWL, 0.008)); },
      placed: (d) => { felt(d, 0, 262, 0.17); bowl(d, 0.05, 659.26, 0.085); }, waiting: (d) => { felt(d, 0, 392, 0.14); felt(d, 0.22, 392, 0.08, 0.2); },
      target: (d) => { [440, 554.37, 659.26].forEach((f, i) => bowl(d, i * 0.13, f, 0.115, -0.2 + i * 0.2)); }, targets: (d) => { swell(d, 0.1, 220, 0.07, { up: 0.4, len: 1.5 }); [440, 554.37, 659.26, 880, 987.77].forEach((f, i) => bowl(d, i * 0.12, f, 0.105, -0.35 + i * 0.17)); },
      stop: (d) => { felt(d, 0, 131, 0.16); bowl(d, 0.01, 329.63, 0.13, 0, SHUT); bowl(d, 0.22, 246.94, 0.15, 0, SHUT); }, closed: (d) => { felt(d, 0, 330, 0.09); bowl(d, 0.02, 440, 0.1, 0, SHUT); }, cancel: (d) => { felt(d, 0, 622, 0.11, 0.1); felt(d, 0.12, 466, 0.11, -0.1); }, no: (d) => { felt(d, 0, 185, 0.2); felt(d, 0.15, 165, 0.2); },
      headline: (d) => { felt(d, 0, 988, 0.06, 0.3); felt(d, 0.1, 1175, 0.06, 0.15); felt(d, 0.21, 988, 0.05, 0.3); }, mind: (d) => { swell(d, 0, 440, 0.075, { up: 0.22, len: 0.85, pan: -0.2 }); swell(d, 0.13, 659.26, 0.06, { up: 0.22, len: 0.85, pan: 0.2 }); }, night: (d) => { [659.26, 493.88, 329.63].forEach((f, i) => bowl(d, i * 0.5, f, 0.07, 0.2 - i * 0.2, BOWL, 0.03)); }
    }
  };
  /* small ones belong to a click and can be switched off alone */
  const SMALL = new Set(['tick', 'on', 'off', 'theme', 'book', 'page', 'shut', 'ribbon', 'cancel']);
  const NAMES = [['signalUp', 'Buy signal'], ['signalDown', 'Sell signal'], ['placed', 'Order placed'], ['waiting', 'Order waits'], ['target', 'First target'], ['targets', 'Second target'], ['stop', 'Stop'], ['closed', 'Trade closed'], ['no', 'Order refused'], ['news', 'Big news ahead'], ['headline', 'New headline'], ['mind', 'The AI has a new opinion'], ['bell', 'Opening bell'], ['night', 'The day is studied'], ['theme', 'The other look'], ['book', 'Open a book'], ['page', 'Next book'], ['ribbon', 'Bookmark'], ['on', 'Switch']];

  /* ============================================================ the room they sound in */
  function room(c, large) { const len = large ? 2.2 : 0.9, b = c.createBuffer(2, Math.ceil(c.sampleRate * len), c.sampleRate); let s = 11; for (let k = 0; k < 2; k++) { const x = b.getChannelData(k); let low = 0; for (let i = 0; i < x.length; i++) { s = (s * 16807) % 2147483647; const v = (s / 2147483647) * 2 - 1, t = i / x.length; low += (v - low) * (large ? 0.24 : 0.5) * (1 - t * 0.7); x[i] = low * (1 - t) ** (large ? 3 : 4.4) * (i < c.sampleRate * 0.008 ? i / (c.sampleRate * 0.008) : 1); } } return b; }
  function desk(c, theme, vol) { const main = c.createGain(), dry = c.createGain(), wet = c.createGain(), v = c.createConvolver(), lim = c.createDynamicsCompressor(); main.gain.value = vol; v.buffer = room(c, theme === 'halo'); wet.connect(v); const w = c.createGain(); w.gain.value = 0.9; v.connect(w); dry.connect(main); w.connect(main); lim.threshold.value = -9; lim.ratio.value = 6; main.connect(lim); lim.connect(c.destination); return { c, main, dry, wet, theme }; }

  let ctx = null, on = null; const last = new Map(), themeNow = () => ((document.documentElement.dataset.theme || '').startsWith('halo') ? 'halo' : 'wire'), loud = () => (prefs.vol / 100) ** 1.6 * 1.7;
  function wake() { if (muted) return null; const X = window.AudioContext || window.webkitAudioContext; if (!X) return null; if (!ctx) { if (!allowed) return null; ctx = new X({ latencyHint: 'interactive' }); } if (ctx.state !== 'running') ctx.resume().catch(() => { /* before the first click */ }); return ctx; }
  let allowed = false; const unlock = () => { allowed = true; wake(); }; for (const k of ['pointerdown', 'keydown']) addEventListener(k, unlock, { once: true, passive: true, capture: true });

  function play(name, force) {
    const theme = themeNow(), f = BOXES[theme][name]; if (!f || (!force && ((SMALL.has(name) && !prefs.small) || (name === 'bell' && !prefs.bell) || (!SMALL.has(name) && window.Alerts && window.Alerts.hush())))) return false; const c = wake(); if (!c) return false;
    const t = performance.now(); if (t - (last.get(name) || -1e9) < (SMALL.has(name) ? 70 : 350)) return false; last.set(name, t); /* the same sound twice at once is only louder */
    if (!on || on.theme !== theme) { const old = on; on = desk(c, theme, loud()); if (old) setTimeout(() => old.main.disconnect(), 3000); } on.main.gain.value = loud(); on.t = c.currentTime + 0.012; try { f(on); } catch (_) { return false; } return true;
  }
  /* one sound as numbers, for the tests */
  async function render(name, theme, secs = 3) { const c = new OfflineAudioContext(2, 44100 * secs, 44100), d = desk(c, theme, loud()); d.t = 0.02; BOXES[theme][name](d); return c.startRendering(); }

  const set = (o) => { Object.assign(prefs, o); prefs.vol = Math.max(0, Math.min(100, +prefs.vol || 0)); put(KEY, JSON.stringify(prefs)); };
  function toggleMute() { muted = !muted; put(MUTE, muted ? '1' : '0'); if (!muted) { allowed = true; play('on', true); } return muted; }
  return { play, render, set, NAMES, SMALL, BOXES, get prefs() { return prefs; }, get ready() { return !!ctx && ctx.state === 'running'; }, isMuted: () => muted, toggleMute };
})();
