// ============================================================
// MAIN — boot, resolution, the game loop, and scene switching.
// ============================================================

import { CFG } from './config.js';
import { bakeAll, drawSheet } from './art.js';
import { initInput, beginFrame, endFrame, input, debugInput } from './input.js';
import { unlockAudio, setMuted, isMuted, stopMusic, startMusic } from './audio.js';
import { LEVELS } from './levels.js';
import { createGame } from './game.js';
import * as UI from './ui.js';

const canvas = document.getElementById('game');
const screenCtx = canvas.getContext('2d');
const buffer = document.createElement('canvas');
const ctx = buffer.getContext('2d');

const S = bakeAll();

// ---------- save data ----------

const SAVE_KEY = 'lastbell.save.v1';
let save = { unlocked: 1, levels: {}, muted: false };
try {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw) save = { ...save, ...JSON.parse(raw) };
} catch { /* private mode etc. — play without saving */ }
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* ok */ } };
setMuted(!!save.muted);
const persistMute = (m) => { save.muted = m; persist(); };

// ---------- resolution ----------

const view = { w: 480, h: CFG.VIEW_H };

function resize() {
  const cssW = window.innerWidth, cssH = window.innerHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  const scale = cssH / CFG.VIEW_H;
  view.w = Math.max(300, Math.ceil(cssW / scale));
  view.h = CFG.VIEW_H;
  buffer.width = view.w * CFG.RES;
  buffer.height = view.h * CFG.RES;
  ctx.imageSmoothingEnabled = false;
  screenCtx.imageSmoothingEnabled = false;
  document.body.classList.toggle('portrait', cssH > cssW && cssW < 700);
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 60));
resize();

function toInternal(clientX, clientY) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (clientX - r.left) * (view.w / r.width),
    y: (clientY - r.top) * (view.h / r.height),
  };
}

// ---------- scenes ----------

let scene = null;
let sheetMode = false;

function showTitle() {
  stopMusic();
  scene = UI.createTitle(S, { onStart: showLevels, onMutePersist: persistMute });
}

function showLevels() {
  stopMusic();
  scene = UI.createLevelSelect(S, save, { onPick: startLevel, onBack: showTitle });
}

function startLevel(i) {
  scene = createGame(S, i, {
    onFinish: (result) => showResults(result),
    onRetry: () => startLevel(i),
    onQuit: showLevels,
    onMutePersist: persistMute,
  });
  startMusic(i + 1);
}

function showResults(result) {
  const i = result.levelIndex;
  const rec = save.levels[i] || { stars: 0, best: 0 };
  const isNewBest = result.score > rec.best;
  save.levels[i] = { stars: Math.max(rec.stars, result.stars), best: Math.max(rec.best, result.score) };
  save.unlocked = Math.max(save.unlocked, Math.min(LEVELS.length, i + 2));
  persist();
  const hasNext = i + 1 < LEVELS.length;
  scene = UI.createResults(S, result, { hasNext, isNewBest }, {
    onNext: () => startLevel(i + 1),
    onRetry: () => startLevel(i),
    onLevels: showLevels,
  });
}

showTitle();

// ---------- the loop ----------
// rAF when visible; a timeout keeps ticking if the tab is hidden or throttled.

let last = performance.now();
let tSec = 0;
let rafId = 0, toId = 0;

function schedule() {
  rafId = requestAnimationFrame(tick);
  clearTimeout(toId);
  toId = setTimeout(() => { cancelAnimationFrame(rafId); tick(performance.now()); }, 90);
}

function tick(now = performance.now()) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  tSec += dt;

  beginFrame();
  scene.update(dt, view);
  endFrame();

  ctx.setTransform(CFG.RES, 0, 0, CFG.RES, 0, 0);
  if (sheetMode) drawSheet(ctx, S, view.w, view.h);
  else scene.draw(ctx, view, tSec);

  screenCtx.imageSmoothingEnabled = false;
  screenCtx.drawImage(buffer, 0, 0, buffer.width, buffer.height, 0, 0, canvas.width, canvas.height);
  schedule();
}
schedule();

// ---------- plumbing ----------

initInput(canvas, {
  toInternal,
  getView: () => view,
  onGesture: unlockAudio,
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) scene.forcePause?.();
});

if ('serviceWorker' in navigator && !['localhost', '127.0.0.1'].includes(location.hostname)) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

// ---------- debug & cheats (open the console and go wild) ----------

window.LB = {
  press: debugInput.press,
  tapAt: debugInput.tapAt,
  sheet(on = true) { sheetMode = on; },
  shot(full = false) { return (full ? canvas : buffer).toDataURL('image/png'); },
  state() {
    const d = scene.debug;
    return d
      ? { scene: 'game', x: Math.round(d.player.x), hp: d.player.hp, power: Math.round(d.player.power * 10) / 10, zombies: d.zombies.length, bullets: d.bullets.length, globs: d.globs.length, ult: d.st.ult, score: d.st.score, state: d.st.state, kills: d.st.kills, paused: d.st.paused, gateLocked: d.st.gateLocked, boss: d.boss ? { hp: d.boss.hp, state: d.boss.state, x: Math.round(d.boss.x) } : null }
      : { scene: 'menu' };
  },
  debug: () => scene.debug,
  cheat: {
    ult() { scene.debug?.cheat.ult(); },
    finish() { scene.debug?.cheat.finish(); },
    hurt() { scene.debug?.cheat.hurt(); },
    die() { scene.debug?.cheat.die(); },
    warp(x) { scene.debug?.cheat.warp(x); },
    bossHp(n) { const b = scene.debug?.boss; if (b) b.hp = n; },
    unlockAll() { save.unlocked = LEVELS.length; persist(); },
  },
  goto: { title: showTitle, levels: showLevels, level: startLevel },
  view,
};

// ---------- director mode (?auto=...) for automated screenshots ----------

const auto = new URLSearchParams(location.search).get('auto');
if (auto) {
  const P = debugInput.press;
  const seq = {
    title: [],
    sheet: [[100, () => { sheetMode = true; }]],
    levels: [[100, showLevels]],
    game: [[100, () => startLevel(0)], [400, () => P('right', true)], [1200, () => P('fire', true)]],
    fight: [[100, () => startLevel(0)], [400, () => P('right', true)], [3600, () => P('right', false)], [3650, () => P('fire', true)]],
    ult: [[100, () => startLevel(0)], [400, () => P('right', true)], [3600, () => { P('right', false); scene.debug?.cheat.ult(); }], [3900, () => P('ult', true)]],
    results: [[100, () => startLevel(0)], [800, () => scene.debug?.cheat.finish()]],
    dance: [[100, () => startLevel(0)], [300, () => scene.debug?.cheat.warp(5020)], [500, () => P('right', true)], [1600, () => P('right', false)]],
    dead: [[100, () => startLevel(0)], [600, () => scene.debug?.cheat.die()]],
    spit: [[100, () => startLevel(3)], [300, () => scene.debug?.cheat.warp(700)], [500, () => P('right', true)], [1300, () => P('right', false)]],
    boss: [[100, () => startLevel(4)], [300, () => scene.debug?.cheat.warp(4380)], [500, () => P('right', true)], [1600, () => { P('right', false); P('fire', true); }]],
  }[auto] || [];
  for (const [t, fn] of seq) setTimeout(fn, t);
}
