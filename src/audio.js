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
  uiTap()     { tone({ type: 'triangle', f0: 700, f1: 900, dur: 0.05, vol: 0.12 }); },
  star()      { tone({ type: 'triangle', f0: 880, f1: 1320, dur: 0.16, vol: 0.2 }); },
  dead()      { [392, 311, 262, 196].forEach((f, i) => tone({ type: 'triangle', f0: f, dur: 0.28, vol: 0.18, delay: i * 0.16 })); },
  goal()      { [523, 659, 784, 880, 1046].forEach((f, i) => tone({ type: 'triangle', f0: f, dur: 0.2, vol: 0.18, delay: i * 0.09 })); },
};

// ------------------------------------------------------------
// MUSIC — a dark little synthwave loop, composed on the fly.
// ------------------------------------------------------------

let musicTimer = null, nextNoteTime = 0, step = 0, intensity = 1;

const BASS = [57, 57, 60, 57, 55, 55, 53, 55]; // A A C A G G F G (midi)
const LEAD_SCALE = [69, 72, 74, 76, 79, 81];   // A minor pentatonic-ish
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);

function scheduleBar(t, bar) {
  const spb = 60 / 112; // 112 BPM
  const s16 = spb / 4;
  for (let i = 0; i < 16; i++) {
    const t0 = t + i * s16;
    // kick on the quarters, hats on the 8ths
    if (i % 4 === 0) { tone({ type: 'sine', f0: 120, f1: 40, dur: 0.12, vol: 0.4, delay: t0 - ctx.currentTime, bus: musicBus }); }
    if (i % 2 === 0) { noise({ dur: 0.03, vol: i % 4 === 2 ? 0.09 : 0.05, f: 6000, type: 'highpass', delay: t0 - ctx.currentTime }); }
    // bass 8ths
    if (i % 2 === 0) {
      const note = BASS[(bar * 2 + Math.floor(i / 8)) % BASS.length];
      tone({ type: 'sawtooth', f0: midi(note - 12), dur: s16 * 1.8, vol: 0.16, delay: t0 - ctx.currentTime, bus: musicBus });
    }
    // sparse lead, more talkative at higher intensity
    if (intensity > 0.5 && (i === 3 || i === 10) && Math.random() < 0.5 * intensity) {
      const n = LEAD_SCALE[Math.floor(Math.random() * LEAD_SCALE.length)];
      tone({ type: 'triangle', f0: midi(n), f1: midi(n) * 0.995, dur: s16 * 3, vol: 0.09, delay: t0 - ctx.currentTime, bus: musicBus });
    }
  }
}

export function startMusic(level = 1) {
  const c = ac(); if (!c) return;
  stopMusic();
  intensity = 0.4 + level * 0.3;
  nextNoteTime = c.currentTime + 0.1;
  step = 0;
  musicTimer = setInterval(() => {
    if (muted) return;
    const spb = 60 / 112;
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
