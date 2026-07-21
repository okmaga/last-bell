// ============================================================
// MAIN — boot, resolution, game loop, scene switching.
// ============================================================

import { CFG } from './config.js';
import { bakeAll, drawSheet } from './art.js';
import { initInput, beginFrame, endFrame, input, debugInput } from './input.js';
import { unlockAudio, setMuted, isMuted, stopMusic, startMusic } from './audio.js';
import { DIFFICULTIES } from './levels.js';
import { createGame } from './game.js';
import * as UI from './ui.js';

const canvas = document.getElementById('game');
const screenCtx = canvas.getContext('2d');
const buffer = document.createElement('canvas');
const ctx = buffer.getContext('2d');

const S = bakeAll();

// ---------- save data ----------

const SAVE_KEY = 'lastbell.save.v2';
let save = { diffs: {}, muted: false };
try {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw) save = { ...save, ...JSON.parse(raw) };
} catch { /* private mode */ }
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* ok */ } };
setMuted(!!save.muted);
const persistMute = (m) => { save.muted = m; persist(); };

// ---------- resolution ----------

const view = { w: 480, h: CFG.VIEW_H };

function resize() {
  const cssW = window.innerWidth, cssH = window.innerHeight;
  const dpr = Math.min(3, window.devicePixelRatio || 1);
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
let currentDiff = 1;

function showTitle() {
  stopMusic();
  scene = UI.createTitle(S, { onStart: showDiffSelect, onMutePersist: persistMute });
}

function showDiffSelect() {
  stopMusic();
  scene = UI.createDiffSelect(S, save, { onPick: startRun, onBack: showTitle });
}

function startRun(i) {
  currentDiff = i;
  scene = createGame(S, i, {
    onFinish: (result) => showResults(result),
    onRetry: () => startRun(i),
    onQuit: showDiffSelect,
    onMutePersist: persistMute,
  });
  startMusic(Math.min(5, i + 2));
}

function showResults(result) {
  const i = result.diffIndex;
  const rec = save.diffs[i] || { bestScore: 0, bestTime: 0, wins: 0 };
  const isNewBest = result.score > (rec.bestScore || 0);
  save.diffs[i] = {
    bestScore: Math.max(rec.bestScore || 0, result.score),
    bestTime: Math.max(rec.bestTime || 0, result.time),
    wins: (rec.wins || 0) + (result.won ? 1 : 0),
  };
  persist();
  scene = UI.createResults(S, result, { isNewBest }, {
    onRetry: () => startRun(i),
    onMenu: showDiffSelect,
  });
}

showTitle();

// ---------- the loop ----------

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

// ---------- debug & cheats ----------

window.LB = {
  press: debugInput.press,
  tapAt: debugInput.tapAt,
  sheet(on = true) { sheetMode = on; },
  shot(full = false) { return (full ? canvas : buffer).toDataURL('image/png'); },
  state() {
    const d = scene.debug;
    return d
      ? {
        scene: 'game', x: Math.round(d.player.x), hp: d.player.hp,
        zombies: d.zombies.filter((z) => z.hp > 0).length,
        ult: d.st.ult, score: d.st.score, coins: d.st.coins,
        time: Math.round(d.st.time), gate: d.gate.hp,
        state: d.st.state, kills: d.st.kills, deaths: d.st.deaths, paused: d.st.paused,
        groundCoins: d.coins?.filter((c) => !c.taken).length ?? 0,
      }
      : { scene: 'menu' };
  },
  cheat: {
    ult() { scene.debug?.cheat.ult(); },
    finish() { scene.debug?.cheat.finish(); },
    hurt() { scene.debug?.cheat.hurt(); },
    die() { scene.debug?.cheat.die(); },
    coins(n) { scene.debug?.cheat.coins(n); },
    time(n) { scene.debug?.cheat.time(n); },
    warp(x) { scene.debug?.cheat.warp(x); },
    build(id) { scene.debug?.cheat.build(id); },
    big() { scene.debug?.cheat.big(); },
  },
  goto: { title: showTitle, diffs: showDiffSelect, run: startRun },
  view,
  DIFFICULTIES,
};

// ---------- director mode (?auto=...) ----------

const auto = new URLSearchParams(location.search).get('auto');
if (auto) {
  const P = debugInput.press;
  const seq = {
    title: [],
    sheet: [[100, () => { sheetMode = true; }]],
    diffs: [[100, showDiffSelect]],
    game: [[100, () => startRun(0)], [400, () => P('right', true)], [800, () => P('fire', true)]],
    fight: [[100, () => startRun(1)], [300, () => P('fire', true)], [500, () => scene.debug?.cheat.coins(40)]],
    ult: [[100, () => startRun(0)], [400, () => { scene.debug?.cheat.ult(); }], [700, () => P('ult', true)]],
    results: [[100, () => startRun(0)], [600, () => scene.debug?.cheat.finish()]],
    dead: [[100, () => startRun(0)], [500, () => scene.debug?.cheat.die()], [1200, () => scene.debug?.cheat.die()], [2000, () => scene.debug?.cheat.die()]],
  }[auto] || [];
  for (const [t, fn] of seq) setTimeout(fn, t);
}
