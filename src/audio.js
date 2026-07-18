// ============================================================
// AUDIO — every sound is synthesized live with WebAudio.
// No files, no downloads; tweak numbers to reshape a sound.
// ============================================================

let ctx = null, master = null, sfxBus = null, musicBus = null, noiseBuf = null;
let muted = false;

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.6;
    master.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 1; sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = 0.34; musicBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return ctx;
}

// iOS refuses to make noise until a real touch. Call this from any gesture.
export function unlockAudio() {
  const c = ac();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.6;
}
export const isMuted = () => muted;

function tone({ type = 'square', f0 = 440, f1 = f0, dur = 0.1, vol = 0.2, delay = 0, curve = 'exp', bus = null }) {
  const c = ac(); if (!c || muted) return;
  const t0 = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(Math.max(1, f0), t0);
  if (f1 !== f0) {
    if (curve === 'exp') o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
    else o.frequency.linearRampToValueAtTime(Math.max(1, f1), t0 + dur);
  }
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(bus || sfxBus);
  o.start(t0); o.stop(t0 + dur + 0.05);
}

function noise({ dur = 0.15, vol = 0.2, f = 1200, f1 = null, q = 1, delay = 0, type = 'lowpass' }) {
  const c = ac(); if (!c || muted) return;
  const t0 = c.currentTime + delay;
  const src = c.createBufferSource();
  src.buffer = noiseBuf; src.loop = true;
  const flt = c.createBiquadFilter();
  flt.type = type; flt.frequency.setValueAtTime(f, t0); flt.Q.value = q;
  if (f1) flt.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(flt); flt.connect(g); g.connect(sfxBus);
  src.start(t0); src.stop(t0 + dur + 0.05);
}

export const sfx = {
  shot()      { tone({ type: 'square', f0: 950, f1: 240, dur: 0.07, vol: 0.16 }); noise({ dur: 0.05, vol: 0.1, f: 3200, type: 'highpass' }); },
  shotBig()   { tone({ type: 'square', f0: 620, f1: 150, dur: 0.1, vol: 0.2 }); noise({ dur: 0.08, vol: 0.14, f: 2400, type: 'highpass' }); },
  power()     { [523, 784, 1046, 1568].forEach((f, i) => tone({ type: 'square', f0: f, dur: 0.1, vol: 0.13, delay: i * 0.05 })); },
  pounce()    { tone({ type: 'sawtooth', f0: 180, f1: 430, dur: 0.16, vol: 0.16 }); noise({ dur: 0.12, vol: 0.1, f: 900, f1: 2200, q: 2, type: 'bandpass' }); },
  throwBone() { noise({ dur: 0.16, vol: 0.18, f: 600, f1: 2600, q: 3, type: 'bandpass' }); tone({ type: 'triangle', f0: 300, f1: 170, dur: 0.12, vol: 0.1 }); },
  hit()       { noise({ dur: 0.08, vol: 0.22, f: 900, f1: 300 }); tone({ type: 'triangle', f0: 160, f1: 90, dur: 0.08, vol: 0.15 }); },
  splat()     { noise({ dur: 0.22, vol: 0.3, f: 700, f1: 120 }); tone({ type: 'sawtooth', f0: 110, f1: 38, dur: 0.25, vol: 0.2 }); },
  brutehit()  { tone({ type: 'sawtooth', f0: 80, f1: 45, dur: 0.15, vol: 0.25 }); },
  hurt()      { tone({ type: 'square', f0: 320, f1: 140, dur: 0.22, vol: 0.24 }); noise({ dur: 0.18, vol: 0.16, f: 800, f1: 200 }); },
  jump()      { tone({ type: 'sine', f0: 300, f1: 560, dur: 0.11, vol: 0.16 }); },
  land()      { noise({ dur: 0.06, vol: 0.1, f: 500, f1: 150 }); },
  pickup()    { tone({ type: 'triangle', f0: 660, dur: 0.08, vol: 0.18 }); tone({ type: 'triangle', f0: 990, dur: 0.12, vol: 0.18, delay: 0.07 }); },
  streak(n)   { tone({ type: 'square', f0: 520 + n * 40, f1: 780 + n * 40, dur: 0.09, vol: 0.14 }); },
  ultReady()  { [523, 659, 784, 1046].forEach((f, i) => tone({ type: 'triangle', f0: f, dur: 0.14, vol: 0.16, delay: i * 0.07 })); },
  ult()       { noise({ dur: 0.9, vol: 0.32, f: 2400, f1: 120 }); tone({ type: 'sine', f0: 60, f1: 34, dur: 0.8, vol: 0.4 }); tone({ type: 'sawtooth', f0: 220, f1: 55, dur: 0.7, vol: 0.18, delay: 0.05 }); },
  skull()     { tone({ type: 'square', f0: 1200, f1: 500, dur: 0.05, vol: 0.05 }); },
  groan()     { tone({ type: 'sawtooth', f0: 70 + Math.random() * 30, f1: 42, dur: 0.7, vol: 0.07, curve: 'lin' }); },
  gurgle()    { tone({ type: 'sawtooth', f0: 140, f1: 70, dur: 0.35, vol: 0.12 }); noise({ dur: 0.3, vol: 0.08, f: 500, f1: 200 }); },
  spit()      { noise({ dur: 0.12, vol: 0.2, f: 1400, f1: 400 }); tone({ type: 'square', f0: 520, f1: 210, dur: 0.09, vol: 0.12 }); },
  gloop()     { tone({ type: 'sine', f0: 240, f1: 90, dur: 0.12, vol: 0.14 }); noise({ dur: 0.1, vol: 0.12, f: 600, f1: 200 }); },
  roar()      { tone({ type: 'sawtooth', f0: 65, f1: 38, dur: 0.9, vol: 0.3, curve: 'lin' }); noise({ dur: 0.7, vol: 0.2, f: 300, f1: 80 }); },
  charge()    { noise({ dur: 0.5, vol: 0.25, f: 400, f1: 1600, q: 2, type: 'bandpass' }); tone({ type: 'sawtooth', f0: 50, f1: 90, dur: 0.5, vol: 0.2 }); },
  bossDie()   { [220, 165, 110, 55].forEach((f, i) => tone({ type: 'sawtooth', f0: f, f1: f * 0.7, dur: 0.4, vol: 0.22, delay: i * 0.18 })); noise({ dur: 1.2, vol: 0.3, f: 2000, f1: 60 }); tone({ type: 'sine', f0: 55, f1: 30, dur: 1.0, vol: 0.4, delay: 0.1 }); },
  rise()      { noise({ dur: 0.4, vol: 0.18, f: 400, f1: 90 }); tone({ type: 'sawtooth', f0: 90, f1: 50, dur: 0.4, vol: 0.1 }); },
  taunt()     { [784, 659, 784, 659, 880, 784].forEach((f, i) => tone({ type: 'triangle', f0: f, dur: 0.11, vol: 0.16, delay: i * 0.12 })); },
  boing()     { tone({ type: 'sine', f0: 300, f1: 90, dur: 0.18, vol: 0.18 }); tone({ type: 'sine', f0: 90, f1: 260, dur: 0.16, vol: 0.14, delay: 0.14 }); },
  uiTap()     { tone({ type: 'triangle', f0: 700, f1: 900, dur: 0.05, vol: 0.12 }); },
  star()      { tone({ type: 'triangle', f0: 880, f1: 1320, dur: 0.16, vol: 0.2 }); },
  dead()      { [392, 311, 262, 196].forEach((f, i) => tone({ type: 'triangle', f0: f, dur: 0.28, vol: 0.18, delay: i * 0.16 })); },
  goal()      { [523, 659, 784, 880, 1046].forEach((f, i) => tone({ type: 'triangle', f0: f, dur: 0.2, vol: 0.18, delay: i * 0.09 })); },
};

// ------------------------------------------------------------
// MUSIC — five little loops, one mood per level, composed on
// the fly. Each style picks its own tempo, key, groove and lead.
// ------------------------------------------------------------

let musicTimer = null, nextNoteTime = 0, step = 0, style = null;

const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);

// bass arrays are midi roots, 4 notes per bar over a 2-bar loop.
// kick/snare are 16th-step numbers. lead fires on its steps with prob.
const STYLES = [
  { // 1 DUSK STREET — warm, easy stroll home
    bpm: 102, bassWave: 'triangle', bassVol: 0.2, bassLen: 1.6,
    bass: [57, 57, 62, 62, 54, 54, 50, 52],
    kick: [0, 4, 8, 12], kickVol: 0.34,
    hatEvery: 2, hatVol: 0.04, hatAccent: 0.07,
    lead: { steps: [3, 10], prob: 0.45, wave: 'triangle', scale: [69, 71, 74, 76, 78, 81], len: 3 },
  },
  { // 2 GRAVEYARD SHIFT — slow, hollow, a cold wind between graves
    bpm: 88, bassWave: 'sine', bassVol: 0.26, bassLen: 3.4,
    bass: [50, 50, 46, 46, 48, 48, 45, 45],
    kick: [0, 7, 8], kickVol: 0.3,
    hatEvery: 4, hatVol: 0.03, hatAccent: 0.05,
    lead: { steps: [2, 11], prob: 0.3, wave: 'sine', scale: [62, 65, 67, 70, 74], len: 5, slide: true },
    wind: true,
  },
  { // 3 THE SCHOOL GATE — the original driving A-minor synthwave
    bpm: 112, bassWave: 'sawtooth', bassVol: 0.16, bassLen: 1.8,
    bass: [57, 57, 60, 57, 55, 55, 53, 55],
    kick: [0, 4, 8, 12], kickVol: 0.4,
    hatEvery: 2, hatVol: 0.05, hatAccent: 0.09,
    lead: { steps: [3, 10], prob: 0.5, wave: 'triangle', scale: [69, 72, 74, 76, 79, 81], len: 3 },
  },
  { // 4 ROOFTOP RUN — quick and airy, arpeggios up in the wind
    bpm: 124, bassWave: 'square', bassVol: 0.12, bassLen: 1.2,
    bass: [52, 52, 55, 55, 50, 50, 48, 48],
    kick: [0, 4, 8, 12], kickVol: 0.34,
    hatEvery: 1, hatVol: 0.035, hatAccent: 0.07,
    lead: { steps: [3, 10], prob: 0.4, wave: 'triangle', scale: [76, 79, 81, 83, 86], len: 2 },
    arp: { notes: [64, 67, 71, 74], vol: 0.07 },
  },
  { // 5 THE PRINCIPAL — detention drums, a low growl with a snare
    bpm: 132, bassWave: 'sawtooth', bassVol: 0.2, bassLen: 1.4,
    bass: [45, 45, 46, 45, 45, 48, 46, 45],
    kick: [0, 3, 8, 11], kickVol: 0.42,
    snare: [4, 12],
    hatEvery: 2, hatVol: 0.05, hatAccent: 0.1,
    lead: { steps: [3, 7, 10], prob: 0.5, wave: 'square', scale: [69, 72, 75, 78], len: 2 },
  },
];

function scheduleBar(t, bar) {
  const s = style;
  const spb = 60 / s.bpm;
  const s16 = spb / 4;
  for (let i = 0; i < 16; i++) {
    const d = t + i * s16 - ctx.currentTime;
    if (s.kick.includes(i)) tone({ type: 'sine', f0: 120, f1: 40, dur: 0.12, vol: s.kickVol, delay: d, bus: musicBus });
    if (s.snare && s.snare.includes(i)) noise({ dur: 0.1, vol: 0.11, f: 1700, f1: 900, delay: d });
    if (i % s.hatEvery === 0) noise({ dur: 0.03, vol: i % 4 === 2 ? s.hatAccent : s.hatVol, f: 6000, type: 'highpass', delay: d });
    if (i % 2 === 0) {
      const note = s.bass[(bar * 4 + Math.floor(i / 4)) % s.bass.length];
      tone({ type: s.bassWave, f0: midi(note - 12), dur: s16 * s.bassLen, vol: s.bassVol, delay: d, bus: musicBus });
    }
    const L = s.lead;
    if (L && L.steps.includes(i) && Math.random() < L.prob) {
      const n = L.scale[Math.floor(Math.random() * L.scale.length)];
      tone({ type: L.wave, f0: midi(n), f1: midi(n) * (L.slide ? 0.94 : 0.995), dur: s16 * L.len, vol: 0.09, delay: d, bus: musicBus });
    }
    if (s.arp && i === 0 && bar % 2 === 0) {
      s.arp.notes.forEach((n, k) => tone({ type: 'triangle', f0: midi(n), dur: s16 * 0.9, vol: s.arp.vol, delay: d + k * s16 * 0.5, bus: musicBus }));
    }
  }
  if (s.wind && Math.random() < 0.4) {
    noise({ dur: spb * 2.5, vol: 0.035, f: 300, f1: 1100, q: 2, type: 'bandpass', delay: t - ctx.currentTime });
  }
}

export function startMusic(level = 1) {
  const c = ac(); if (!c) return;
  stopMusic();
  style = STYLES[Math.max(0, Math.min(STYLES.length - 1, level - 1))];
  nextNoteTime = c.currentTime + 0.1;
  step = 0;
  musicTimer = setInterval(() => {
    if (muted) return;
    const spb = 60 / style.bpm;
    while (nextNoteTime < c.currentTime + 0.3) {
      scheduleBar(nextNoteTime, step);
      nextNoteTime += spb * 4;
      step++;
    }
  }, 120);
}

export function stopMusic() {
  if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
}
