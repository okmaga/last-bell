// ============================================================
// ARENA + DIFFICULTIES — hold the school gate against the horde.
// ============================================================

import { CFG } from './config.js';
import { drawText } from './art.js';

const G = CFG.GROUND_Y;

// Survive `duration` seconds. Spawn pressure scales with time.
export const DIFFICULTIES = [
  {
    id: 'easy',
    name: 'RECESS',
    subtitle: 'EASY · 8 MIN',
    duration: 8 * 60,
    theme: 'dusk',
    spawnMult: 0.75,
    hpMult: 0.85,
    speedMult: 0.9,
    gateMult: 1.25,
    coinMult: 1.15,
  },
  {
    id: 'normal',
    name: 'DETENTION',
    subtitle: 'NORMAL · 12 MIN',
    duration: 12 * 60,
    theme: 'school',
    spawnMult: 1,
    hpMult: 1,
    speedMult: 1,
    gateMult: 1,
    coinMult: 1,
  },
  {
    id: 'hard',
    name: 'LOCKDOWN',
    subtitle: 'HARD · 15 MIN',
    duration: 15 * 60,
    theme: 'boss',
    spawnMult: 1.35,
    hpMult: 1.25,
    speedMult: 1.12,
    gateMult: 0.85,
    coinMult: 0.9,
  },
];

// What can spawn at each fraction of the run (0–1).
export function rosterAt(progress) {
  if (progress < 0.12) return ['walker'];
  if (progress < 0.28) return ['walker', 'walker', 'runner'];
  if (progress < 0.48) return ['walker', 'runner', 'runner', 'spitter'];
  if (progress < 0.72) return ['walker', 'runner', 'spitter', 'brute'];
  return ['walker', 'runner', 'runner', 'spitter', 'brute', 'brute'];
}

// Seconds between spawn packs, scaled by difficulty + progress.
export function spawnInterval(progress, diff) {
  const base = 2.8 - progress * 1.6; // 2.8 → 1.2
  return Math.max(0.55, base / diff.spawnMult);
}

export function packSize(progress, diff) {
  const n = 1 + Math.floor(progress * 4) + (Math.random() < progress * 0.5 ? 1 : 0);
  return Math.min(6, Math.max(1, Math.round(n * Math.sqrt(diff.spawnMult))));
}

// ------------------------------------------------------------
// SCENERY — fixed schoolyard arena (no scrolling levels)
// ------------------------------------------------------------

const THEMES = {
  dusk:  { skyTop: '#241536', skyBot: '#83334f', far: '#1c1230', mid: '#241735', ground: '#241a30', groundTop: '#3a2a4e', moon: 0.65 },
  school:{ skyTop: '#160b1c', skyBot: '#4d1f33', far: '#1e1024', mid: '#241224', ground: '#20141f', groundTop: '#382338', moon: 0.8 },
  boss:  { skyTop: '#180a14', skyBot: '#5e1f2f', far: '#241019', mid: '#2a1420', ground: '#241019', groundTop: '#42222e', moon: 0.5 },
};

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function deco(seed) {
  const rng = mulberry32(seed * 9973 + 42);
  const d = { stars: [], skyline: [], pickets: [], lamps: [], tufts: [] };
  for (let i = 0; i < 50; i++) d.stars.push({ x: rng() * 900, y: rng() * 110, tw: rng() * 6.28 });
  let sx = -40;
  while (sx < 900) {
    const w = 28 + rng() * 50;
    d.skyline.push({ x: sx, w, h: 28 + rng() * 55, win: rng() });
    sx += w + rng() * 22;
  }
  for (let x = -20; x < 900; x += 13) if (rng() < 0.9) d.pickets.push(x);
  for (let x = 180; x < 820; x += 260) d.lamps.push(x);
  for (let x = 0; x < 900; x += 20 + rng() * 50) d.tufts.push({ x, h: 2 + rng() * 3 });
  return d;
}

let _deco = null;
const getDeco = () => (_deco ||= deco(7));

export function drawArena(ctx, view, theme, t, S) {
  const th = THEMES[theme] || THEMES.school;
  const d = getDeco();
  const W = view.w, H = view.h;

  const sky = ctx.createLinearGradient(0, 0, 0, G);
  sky.addColorStop(0, th.skyTop);
  sky.addColorStop(1, th.skyBot);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, G);

  ctx.fillStyle = '#efe7d7';
  for (const s of d.stars) {
    const x = ((s.x) % (W + 40)) - 10;
    ctx.globalAlpha = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * 1.7 + s.tw));
    ctx.fillRect(Math.round(x), Math.round(s.y), 1, 1);
  }
  ctx.globalAlpha = 1;

  const mx = W * 0.78, my = 42;
  ctx.globalAlpha = th.moon;
  ctx.fillStyle = '#ffe9c9';
  ctx.beginPath(); ctx.arc(mx, my, 16, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.beginPath(); ctx.arc(mx - 5, my - 3, 4, 0, 6.29); ctx.fill();
  ctx.globalAlpha = 1;

  ctx.fillStyle = th.far;
  for (const b of d.skyline) {
    const x = b.x * (W / 480);
    if (x + b.w < -20 || x > W + 20) continue;
    ctx.fillRect(Math.round(x), G - 38 - b.h, Math.round(b.w), 38 + b.h);
    if (b.win > 0.55) {
      ctx.fillStyle = 'rgba(255,79,80,0.45)';
      ctx.fillRect(Math.round(x + b.w * 0.3), Math.round(G - 20 - b.h * 0.6), 2, 3);
      ctx.fillStyle = th.far;
    }
  }

  // school building mass behind the gate
  ctx.fillStyle = th.mid;
  ctx.fillRect(0, G - 110, 96, 110);
  ctx.fillStyle = th.far;
  ctx.fillRect(8, G - 100, 18, 22);
  ctx.fillRect(36, G - 100, 18, 22);
  ctx.fillRect(64, G - 100, 18, 22);
  ctx.fillStyle = 'rgba(255,80,90,0.35)';
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      ctx.fillRect(12 + col * 28, G - 92 + row * 26, 10, 12);
    }
  }

  ctx.fillStyle = th.mid;
  ctx.fillRect(0, G - 26, W, 26);
  for (const p of d.pickets) {
    const x = p * (W / 480);
    if (x < 90 || x > W + 4) continue;
    ctx.fillRect(Math.round(x), G - 34, 2, 9);
  }
  ctx.fillRect(90, G - 30, W - 90, 2);

  ctx.fillStyle = th.groundTop;
  ctx.fillRect(0, G, W, 3);
  ctx.fillStyle = th.ground;
  ctx.fillRect(0, G + 3, W, H - G - 3);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (const tuft of d.tufts) {
    const x = tuft.x * (W / 480);
    if (x < -4 || x > W + 4) continue;
    ctx.fillRect(Math.round(x), G + 6 + tuft.h, 2, 1);
  }

  for (const lx of d.lamps) {
    const x = lx * (W / 480);
    if (x < 110 || x > W - 20) continue;
    const flicker = 0.55 + 0.45 * Math.sin(t * 9 + lx);
    ctx.fillStyle = '#221a2e';
    ctx.fillRect(Math.round(x), G - 64, 3, 64);
    ctx.fillRect(Math.round(x - 3), G - 66, 9, 3);
    ctx.fillStyle = `rgba(255,80,90,${0.9 * flicker})`;
    ctx.fillRect(Math.round(x - 1), G - 63, 5, 4);
    const grad = ctx.createRadialGradient(x + 1, G - 60, 2, x + 1, G - 60, 34);
    grad.addColorStop(0, `rgba(255,80,90,${0.2 * flicker})`);
    grad.addColorStop(1, 'rgba(255,80,90,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(x + 1, G - 60, 34, 0, 6.29); ctx.fill();
  }

  // faint yard path
  ctx.fillStyle = 'rgba(239,231,215,0.04)';
  ctx.fillRect(100, G - 2, W - 100, 2);
}

// Defensive school gate on the left. hpFrac 0–1 drives damage cracks / glow.
export function drawGate(ctx, t, hpFrac, locked = false) {
  const x = CFG.GATE_X;
  const pulse = 0.55 + 0.45 * Math.sin(t * (hpFrac < 0.25 ? 10 : 3.5));
  const glow = hpFrac < 0.25 ? '#ff5050' : CFG.ACCENT;

  ctx.fillStyle = '#2c2138';
  ctx.fillRect(x - 6, G - 86, 10, 86);
  ctx.fillRect(x + CFG.GATE_W - 4, G - 86, 10, 86);
  ctx.fillRect(x - 12, G - 94, CFG.GATE_W + 24, 10);
  ctx.fillStyle = '#38284a';
  ctx.fillRect(x - 10, G - 91, CFG.GATE_W + 20, 2);

  // door panels
  ctx.fillStyle = hpFrac < 0.35 ? '#3a2230' : '#2a1c38';
  ctx.fillRect(x + 6, G - 78, CFG.GATE_W - 12, 78);
  ctx.fillStyle = '#3d2a52';
  for (let i = 0; i < 5; i++) ctx.fillRect(x + 10 + i * 7, G - 74, 3, 70);

  // cracks when hurt
  if (hpFrac < 0.7) {
    ctx.strokeStyle = `rgba(255,80,90,${0.35 + (1 - hpFrac) * 0.4})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 14, G - 60); ctx.lineTo(x + 22, G - 40); ctx.lineTo(x + 18, G - 20);
    ctx.moveTo(x + 34, G - 70); ctx.lineTo(x + 30, G - 45);
    ctx.stroke();
  }

  ctx.save();
  ctx.globalAlpha = pulse * (0.4 + 0.6 * hpFrac);
  const grad = ctx.createRadialGradient(x + CFG.GATE_W / 2, G - 50, 4, x + CFG.GATE_W / 2, G - 50, 42);
  grad.addColorStop(0, hpFrac < 0.25 ? 'rgba(255,80,80,0.55)' : 'rgba(255,79,154,0.45)');
  grad.addColorStop(1, 'rgba(255,79,154,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(x - 30, G - 100, CFG.GATE_W + 60, 100);
  ctx.restore();

  drawText(ctx, 'GATE', x + CFG.GATE_W / 2, G - 88, { scale: 1, color: glow, align: 'center' });
}

export function drawPad(ctx, pad, t, canAfford) {
  const pulse = 0.5 + 0.5 * Math.sin(t * 4 + pad.x * 0.05);
  const col = canAfford ? CFG.COIN : 'rgba(239,231,215,0.35)';
  ctx.save();
  ctx.globalAlpha = 0.25 + 0.15 * pulse;
  ctx.fillStyle = canAfford ? 'rgba(255,215,94,0.35)' : 'rgba(185,140,255,0.2)';
  ctx.beginPath();
  ctx.ellipse(pad.x, G - 2, CFG.PAD_R, 8, 0, 0, 6.29);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = col;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(pad.x, G - 2, CFG.PAD_R - 2, 6, 0, 0, 6.29);
  ctx.stroke();

  drawText(ctx, pad.label, pad.x, G - 38, { scale: 1, color: col, align: 'center' });
  if (pad.level >= pad.max) {
    drawText(ctx, 'MAX', pad.x, G - 28, { scale: 1, color: CFG.ACCENT, align: 'center' });
  } else {
    drawText(ctx, `${pad.cost}`, pad.x, G - 28, { scale: 1, color: CFG.COIN, align: 'center' });
  }
}

// Fog leftover API for title screen if needed
export function drawFog() {}
