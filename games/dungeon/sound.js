// Every sound is made here from noise and simple waves, so there are no files to load.
// It starts with your first click, as browsers want, and the button in the header turns it off.
(function (root) {
  const KEY = 'dungeon-card-sound', rnd = (a, b) => a + Math.random() * (b - a), pick = l => l[Math.floor(Math.random() * l.length)];

  // The instruments, on any audio context, so a test can also play them into a buffer.
  function kit(ctx, out) {
    const noise = (() => { const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();
    const room = ctx.createConvolver(), wet = ctx.createGain();
    { const n = Math.floor(ctx.sampleRate * 2), b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; } room.buffer = b; }
    wet.gain.value = 0.16; room.connect(wet).connect(out);
    const env = (t, dur, vol, attack = 0.004, echo = 0.3) => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); g.connect(out); if (echo) { const s = ctx.createGain(); s.gain.value = echo; g.connect(s).connect(room); } return g; };
    // Filtered noise that sweeps from f0 to f1.
    const hiss = (at, dur, type, f0, f1, vol, { q = 0.8, attack, echo } = {}) => { const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); s.connect(f).connect(env(t, dur, vol, attack, echo)); s.start(t, rnd(0, 1.5)); s.stop(t + dur + 0.02); };
    const tone = (at, dur, wave, f0, f1, vol, { attack, echo } = {}) => { const t = ctx.currentTime + at, o = ctx.createOscillator(); o.type = wave; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); o.connect(env(t, dur, vol, attack, echo)); o.start(t); o.stop(t + dur + 0.02); };
    // A kantele: a plucked string, worked out once per note.
    const strings = new Map();
    const pluck = (at, note, vol = 0.2, echo = 1) => {
      const hz = 440 * 2 ** ((note - 69) / 12);
      if (!strings.has(note)) { const n = Math.floor(ctx.sampleRate * 2.2), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0), p = Math.round(ctx.sampleRate / hz), ring = Float32Array.from({ length: p }, () => Math.random() * 2 - 1); for (let i = 1; i < p; i++) ring[i] = (ring[i] + ring[i - 1]) / 2; for (let i = 0; i < n; i++) { const k = i % p; d[i] = ring[k] * Math.min(1, (n - i) / 4000); ring[k] = (ring[k] + ring[(k + 1) % p]) * 0.4985; } strings.set(note, b); }
      const t = ctx.currentTime + at, s = ctx.createBufferSource(), g = ctx.createGain(), e = ctx.createGain(); s.buffer = strings.get(note); g.gain.value = vol; e.gain.value = echo; s.connect(g).connect(out); g.connect(e).connect(room); s.start(t);
    };
    const crunch = (at, n, vol = 0.3) => { for (let i = 0; i < n; i++) hiss(at + i * 0.028 + rnd(0, 0.012), rnd(0.03, 0.07), 'bandpass', rnd(900, 2600), rnd(500, 1100), vol * rnd(0.5, 1), { q: 1.4, echo: 0.1 }); };
    const glint = (at, n, lo, hi, vol, gap = 0.03) => { for (let i = 0; i < n; i++) { const f = rnd(lo, hi); tone(at + i * gap * rnd(0.4, 1.3), rnd(0.12, 0.45), 'sine', f, f * 0.995, vol * rnd(0.4, 1), { echo: 0.8 }); } };
    const thump = (at, vol, f = 150) => { tone(at, 0.2, 'sine', f, f * 0.3, vol, { echo: 0.15 }); hiss(at, 0.07, 'lowpass', 1500, 250, vol * 0.7, { echo: 0.1 }); };

    const SOUNDS = {
      deal: () => { hiss(0, 0.11, 'bandpass', 3400, 1300, 0.16, { q: 0.9, attack: 0.02, echo: 0.1 }); hiss(0.1, 0.03, 'lowpass', 1500, 500, 0.2); },
      hover: () => hiss(0, 0.05, 'bandpass', 2600, 3600, 0.035, { q: 1.5, attack: 0.015, echo: 0 }),
      tap: () => { tone(0, 0.06, 'triangle', 520, 260, 0.2, { echo: 0.2 }); hiss(0, 0.03, 'bandpass', 2000, 1200, 0.14); },
      slash: () => { hiss(0, 0.2, 'bandpass', 900, 5200, 0.34, { q: 1.1, attack: 0.05 }); },
      hit: (k = 1) => { thump(0, Math.min(0.75, 0.42 + k * 0.05), 170); hiss(0.01, 0.12, 'highpass', 2500, 4500, 0.13); },
      punch: () => { thump(0, 0.6, 130); crunch(0.02, 4, 0.3); },
      hurt: (k = 1) => { thump(0, Math.min(0.8, 0.4 + k * 0.04), 105); hiss(0.03, 0.5, 'highpass', 5200, 2600, 0.12, { attack: 0.02 }); for (let i = 0; i < 3; i++) tone(0.12 + i * 0.09, 0.07, 'sine', rnd(700, 900), 1500, 0.07); },
      burn: () => { hiss(0, 0.55, 'bandpass', 700, 260, 0.22, { attack: 0.08 }); for (let i = 0; i < 9; i++) hiss(rnd(0.02, 0.5), 0.018, 'highpass', 3000, 3000, rnd(0.08, 0.3), { echo: 0.1 }); },
      sizzle: () => { hiss(0, 0.6, 'highpass', 3800, 6500, 0.13, { attack: 0.03 }); hiss(0.05, 0.4, 'highpass', 6000, 4000, 0.09, { attack: 0.05 }); },
      crack: () => { for (const a of [0, 0.045, 0.11]) hiss(a, 0.03, 'highpass', 2200, 1200, 0.4, { echo: 0.4 }); glint(0.02, 5, 2400, 5200, 0.05); },
      shatter: () => { thump(0, 0.4, 210); hiss(0, 0.22, 'highpass', 3200, 6500, 0.3); glint(0.01, 13, 2200, 6400, 0.07, 0.032); },
      freeze: () => { hiss(0, 0.9, 'bandpass', 2000, 7200, 0.13, { q: 2.5, attack: 0.3 }); glint(0.1, 12, 1700, 4600, 0.05, 0.06); for (let i = 0; i < 6; i++) hiss(0.3 + rnd(0, 0.5), 0.02, 'highpass', 2600, 1500, 0.2); },
      crunch: () => crunch(0, 6, 0.34),
      avalanche: () => { hiss(0, 1.5, 'lowpass', 260, 1000, 0.6, { attack: 0.35 }); tone(0, 1.4, 'sine', 55, 38, 0.4, { attack: 0.25 }); crunch(0.5, 22, 0.3); },
      gulp: () => { for (let i = 0; i < 3; i++) tone(i * 0.13, 0.1, 'sine', 230 + i * 40, 520 + i * 70, 0.24, { echo: 0.15 }); },
      heal: () => { [76, 79, 83, 88].forEach((n, i) => pluck(i * 0.07, n, 0.17)); glint(0.12, 6, 2600, 5000, 0.03, 0.06); },
      coin: () => { pluck(0, 88, 0.15, 0.6); pluck(0.06, 93, 0.17, 0.6); },
      gold: () => { [79, 83, 86, 91, 95].forEach((n, i) => pluck(i * 0.055, n, 0.17)); glint(0.1, 8, 3000, 6000, 0.03); },
      combo: (n = 2) => { const base = 69 + Math.min(n, 7) * 2; [0, 4, 7, 12].forEach((k, i) => pluck(i * 0.045, base + k, 0.19)); },
      charge: () => { tone(0, 0.7, 'sawtooth', 110, 440, 0.06, { attack: 0.3 }); glint(0.2, 10, 1800, 5200, 0.05, 0.05); [69, 76, 81].forEach((n, i) => pluck(0.35 + i * 0.05, n, 0.22)); },
      whoosh: () => hiss(0, 0.6, 'bandpass', 380, 2400, 0.32, { q: 0.9, attack: 0.22 }),
      hop: () => { for (let i = 0; i < 3; i++) tone(i * 0.17, 0.12, 'triangle', 300, 620, 0.17); },
      build: () => { for (let i = 0; i < 4; i++) { thump(i * 0.1, 0.26, 120); crunch(i * 0.1, 3, 0.22); } },
      paper: () => { hiss(0, 0.3, 'bandpass', 2100, 5000, 0.28, { q: 0.7, attack: 0.03 }); for (let i = 0; i < 7; i++) hiss(rnd(0, 0.28), 0.02, 'highpass', 2500, 2500, 0.18); },
      turn: () => { [57, 64, 69, 72, 76].forEach((n, i) => pluck(i * 0.13, n, 0.24)); hiss(0, 1.6, 'bandpass', 350, 1100, 0.13, { attack: 0.6 }); },
      win: () => { [62, 66, 69, 74, 78, 81, 86].forEach((n, i) => pluck(i * 0.1, n, 0.24)); [62, 69, 74].forEach(n => pluck(0.85, n, 0.22)); },
      lose: () => { [69, 67, 64, 60, 57].forEach((n, i) => pluck(i * 0.21, n, 0.24)); hiss(0.1, 1.5, 'lowpass', 1200, 180, 0.13, { attack: 0.3 }); },
      sun: () => { tone(0, 1.9, 'sawtooth', 62, 41, 0.22, { attack: 0.3 }); tone(0, 1.9, 'sawtooth', 65.5, 43, 0.18, { attack: 0.3 }); hiss(0, 1.8, 'lowpass', 240, 750, 0.42, { attack: 0.5 }); },
    };
    return { SOUNDS, pluck, hiss, tone, noise };
  }

  // What each season sounds like when nothing happens: wind, a few animals, and someone playing the kantele far away.
  const PLACES = {
    autumn: { wind: [420, 0.05], notes: [57, 60, 62, 64, 67, 69, 72, 76], gap: [2.6, 5.5] },
    winter: { wind: [260, 0.085], notes: [52, 59, 64, 66, 71, 76, 78, 83], gap: [3.4, 7] },
    spring: { wind: [700, 0.028], notes: [62, 66, 69, 71, 74, 78, 81], gap: [2, 4.4], birds: true },
    summer: { wind: [900, 0.03], notes: [55, 59, 62, 64, 67, 71, 74, 79], gap: [2.2, 4.8], crickets: true },
    boss: { wind: [190, 0.13], notes: [50, 51, 57, 58, 62], gap: [0.42, 0.84], drone: true },
  };
  let ctx, master, k, on = true, place = 'autumn', wind, windGain, drone, timer;
  try { on = localStorage.getItem(KEY) !== 'off'; } catch {}
  function wake() {
    if (!on || !(root.AudioContext || root.webkitAudioContext)) return;
    if (!ctx) {
      ctx = new (root.AudioContext || root.webkitAudioContext)();
      const squash = ctx.createDynamicsCompressor(); squash.threshold.value = -16; squash.ratio.value = 5;
      master = ctx.createGain(); master.gain.value = 0.75; master.connect(squash).connect(ctx.destination);
      k = kit(ctx, master);
      const s = ctx.createBufferSource(), lfo = ctx.createOscillator(), sway = ctx.createGain(); s.buffer = k.noise; s.loop = true;
      wind = ctx.createBiquadFilter(); wind.type = 'bandpass'; wind.Q.value = 0.7; windGain = ctx.createGain(); windGain.gain.value = 0; lfo.frequency.value = 0.09; sway.gain.value = 120; lfo.connect(sway).connect(wind.frequency); lfo.start();
      s.connect(wind).connect(windGain).connect(master); s.start();
      drone = ctx.createGain(); drone.gain.value = 0; const low = ctx.createBiquadFilter(); low.frequency.value = 170; for (const f of [36.7, 36.9, 55]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(low); o.start(); } low.connect(drone).connect(master);
      settle(); play();
    }
    if (ctx.state === 'suspended') ctx.resume();
  }
  function settle() { if (!ctx) return; const p = PLACES[place], t = ctx.currentTime; wind.frequency.setTargetAtTime(p.wind[0], t, 1.5); windGain.gain.setTargetAtTime(p.wind[1], t, 1.5); drone.gain.setTargetAtTime(p.drone ? 0.13 : 0, t, 1.2); }
  function play() {
    clearTimeout(timer);
    const p = PLACES[place];
    if (on && !document.hidden && ctx.state === 'running') {
      const n = p.drone ? 1 : pick([1, 1, 2, 3]), at = Math.floor(rnd(0, p.notes.length - 1));
      for (let i = 0; i < n; i++) k.pluck(i * rnd(0.22, 0.34), p.notes[(at + i * 2) % p.notes.length], p.drone ? 0.1 : 0.075);
      if (p.birds && Math.random() < 0.5) { const f = rnd(2400, 3800), a = rnd(0, 1.5); for (let i = 0; i < 2 + rnd(0, 4); i++) k.tone(a + i * 0.12, 0.09, 'sine', f, f * rnd(1.1, 1.45), 0.022, { attack: 0.02, echo: 1 }); }
      if (p.crickets) for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) k.tone(j * 0.7 + i * 0.045, 0.03, 'sine', 4300, 4250, 0.011, { echo: 0.4 });
    }
    timer = setTimeout(play, rnd(...p.gap) * 1000);
  }
  for (const type of ['pointerdown', 'keydown']) addEventListener(type, wake, { capture: true });
  document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : on && ctx.resume(); });

  root.Sound = {
    kit,
    play(name, x) { if (on && k && ctx.state === 'running' && !document.hidden) k.SOUNDS[name](x); },
    place(id) { if (id !== place) { place = id; settle(); if (ctx) play(); } },
    get on() { return on; },
    toggle() { on = !on; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch {} if (on) wake(); else ctx?.suspend(); return on; },
  };
})(self);
