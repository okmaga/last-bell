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
    spawnMult: 0.9,
    hpMult: 0.85,
    speedMult: 0.9,
    gateMult: 1.25,
    coinMult: 1.15,
    packCap: 5,
  },
  {
    id: 'normal',
    name: 'DETENTION',
    subtitle: 'NORMAL · 12 MIN',
    duration: 12 * 60,
    theme: 'school',
    spawnMult: 1.45,
    hpMult: 1.05,
    speedMult: 1.05,
    gateMult: 1,
    coinMult: 1.05,
    packCap: 8,
  },
  {
    id: 'hard',
    name: 'LOCKDOWN',
    subtitle: 'HARD · 15 MIN',
    duration: 15 * 60,
    theme: 'boss',
    spawnMult: 1.9,
    hpMult: 1.3,
    speedMult: 1.18,
    gateMult: 0.85,
    coinMult: 1,
    packCap: 10,
  },
];

export function rosterAt(progress) {
  // Regular packs stay mixed; true tanks mostly arrive via rare BIG GUY events.
  if (progress < 0.08) return ['walker'];
  if (progress < 0.2) return ['walker', 'walker', 'runner'];
  if (progress < 0.38) return ['walker', 'runner', 'runner', 'spitter'];
  if (progress < 0.55) return ['walker', 'runner', 'spitter', 'spitter'];
  if (progress < 0.75) return ['walker', 'runner', 'runner', 'spitter', 'spitter', 'brute'];
  return ['walker', 'runner', 'runner', 'spitter', 'spitter', 'brute'];
}

export function spawnInterval(progress, diff) {
  // Faster packs as the run goes on; hard diffs go sub-second late.
  const base = 2.2 - progress * 1.45; // 2.2 → 0.75
  const floor = diff.id === 'hard' ? 0.35 : (diff.id === 'normal' ? 0.42 : 0.55);
  return Math.max(floor, base / diff.spawnMult);
}

export function packSize(progress, diff) {
  const surge = Math.random() < 0.18 + progress * 0.35 ? 2 : 0;
  const n = 2 + Math.floor(progress * 5) + surge + (Math.random() < progress ? 1 : 0);
  const cap = diff.packCap || 6;
  return Math.min(cap, Math.max(2, Math.round(n * Math.sqrt(diff.spawnMult))));
}

// ------------------------------------------------------------
// SCENERY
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

  const cx = W / 2;
  const gapL = cx - CFG.BASE_HALF_W - 8;
  const gapR = cx + CFG.BASE_HALF_W + 8;
  ctx.fillStyle = th.mid;
  ctx.fillRect(0, G - 26, Math.max(0, gapL), 26);
  ctx.fillRect(gapR, G - 26, W - gapR, 26);
  for (const p of d.pickets) {
    const x = p * (W / 480);
    if (x > gapL - 4 && x < gapR + 4) continue;
    if (x < -4 || x > W + 4) continue;
    ctx.fillRect(Math.round(x), G - 34, 2, 9);
  }
  ctx.fillRect(0, G - 30, Math.max(0, gapL), 2);
  ctx.fillRect(gapR, G - 30, W - gapR, 2);

  ctx.fillStyle = th.groundTop;
  ctx.fillRect(0, G, W, 3);
  ctx.fillStyle = th.ground;
  ctx.fillRect(0, G + 3, W, H - G - 3);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (const tuft of d.tufts) {
    const x = tuft.x * (W / 480);
    if (x < -4 || x > W + 4) continue;
    if (x > gapL && x < gapR) continue;
    ctx.fillRect(Math.round(x), G + 6 + tuft.h, 2, 1);
  }

  ctx.fillStyle = 'rgba(239,231,215,0.06)';
  ctx.fillRect(0, G - 2, gapL, 2);
  ctx.fillRect(gapR, G - 2, W - gapR, 2);

  for (const lx of d.lamps) {
    const x = lx * (W / 480);
    if (x > gapL - 20 && x < gapR + 20) continue;
    if (x < 20 || x > W - 20) continue;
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
}

// Center schoolyard base.
export function drawBase(ctx, view, t, hpFrac) {
  const cx = view.w / 2;
  const hw = CFG.BASE_HALF_W;
  const pulse = 0.55 + 0.45 * Math.sin(t * (hpFrac < 0.25 ? 10 : 3.2));
  const glow = hpFrac < 0.25 ? '#ff5050' : CFG.ACCENT;

  ctx.fillStyle = '#2a2038';
  ctx.fillRect(cx - hw - 18, G - 10, (hw + 18) * 2, 14);
  ctx.fillStyle = '#3a2e4e';
  ctx.fillRect(cx - hw - 18, G - 10, (hw + 18) * 2, 3);
  ctx.fillStyle = '#1e162c';
  ctx.fillRect(cx - hw - 22, G + 2, (hw + 22) * 2, 6);

  for (const side of [-1, 1]) {
    const bx = cx + side * (hw + 6);
    ctx.fillStyle = '#322848';
    ctx.fillRect(bx - 5, G - 28, 10, 28);
    ctx.fillStyle = '#4a3a62';
    ctx.fillRect(bx - 7, G - 30, 14, 4);
    ctx.fillStyle = '#5a4a3a';
    ctx.fillRect(bx + side * 10 - 6, G - 12, 14, 6);
    ctx.fillRect(bx + side * 14 - 5, G - 18, 12, 6);
  }

  ctx.fillStyle = '#241a32';
  ctx.fillRect(cx - hw + 4, G - 96, hw * 2 - 8, 88);
  ctx.fillStyle = '#1a1226';
  ctx.fillRect(cx - hw + 10, G - 88, 16, 14);
  ctx.fillRect(cx + hw - 26, G - 88, 16, 14);
  ctx.fillStyle = 'rgba(255,80,90,0.28)';
  ctx.fillRect(cx - hw + 13, G - 85, 10, 8);
  ctx.fillRect(cx + hw - 23, G - 85, 10, 8);

  ctx.fillStyle = '#2c2138';
  ctx.fillRect(cx - 28, G - 86, 10, 86);
  ctx.fillRect(cx + 18, G - 86, 10, 86);
  ctx.fillRect(cx - 36, G - 94, 72, 10);
  ctx.fillStyle = '#38284a';
  ctx.fillRect(cx - 34, G - 91, 68, 2);

  ctx.fillStyle = hpFrac < 0.35 ? '#3a2230' : '#2a1c38';
  ctx.fillRect(cx - 16, G - 78, 32, 78);
  ctx.fillStyle = '#3d2a52';
  for (let i = 0; i < 4; i++) ctx.fillRect(cx - 12 + i * 7, G - 74, 3, 70);
  ctx.fillStyle = CFG.COIN;
  ctx.fillRect(cx + 8, G - 42, 3, 3);

  if (hpFrac < 0.7) {
    ctx.strokeStyle = `rgba(255,80,90,${0.35 + (1 - hpFrac) * 0.4})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - 10, G - 60); ctx.lineTo(cx - 2, G - 40); ctx.lineTo(cx - 6, G - 20);
    ctx.moveTo(cx + 10, G - 70); ctx.lineTo(cx + 6, G - 45);
    ctx.stroke();
  }

  ctx.fillStyle = CFG.ACCENT;
  ctx.globalAlpha = 0.85;
  ctx.fillRect(cx - 18, G - 108, 36, 12);
  ctx.globalAlpha = 1;
  drawText(ctx, 'BASE', cx, G - 106, { scale: 1, color: '#efe7d7', align: 'center' });

  ctx.save();
  ctx.globalAlpha = pulse * (0.35 + 0.5 * hpFrac);
  const grad = ctx.createRadialGradient(cx, G - 50, 6, cx, G - 40, 70);
  grad.addColorStop(0, hpFrac < 0.25 ? 'rgba(255,80,80,0.5)' : 'rgba(255,79,154,0.4)');
  grad.addColorStop(1, 'rgba(255,79,154,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(cx - 80, G - 110, 160, 110);
  ctx.restore();

  drawText(ctx, 'GATE', cx, G - 88, { scale: 1, color: glow, align: 'center' });
}

/**
 * Wooden barricades on both flanks. Level 0 = nothing.
 * Higher levels = taller / thicker pointed-stake palisade. hpFrac = damage look.
 * flash > 0 briefly tints the wood when a shot lands.
 */
export function drawWoodenWalls(ctx, view, t, level, hpFrac = 1, flash = 0) {
  if (level <= 0) return;
  const cx = view.w / 2;
  const hw = CFG.BASE_HALF_W;
  const depth = CFG.WALL_DEPTH;
  // height grows with level (lv1 short fence → lv5 tall palisade)
  const h = 26 + level * 12;
  const cracked = hpFrac <= 0 || hpFrac < 0.45;
  const broken = hpFrac <= 0;
  const pulse = 0.5 + 0.5 * Math.sin(t * 3);
  const hitTint = flash > 0;

  for (const side of [-1, 1]) {
    const x0 = cx + side * (hw + 2);
    const face = x0 + side * depth;

    // dirt berm under the palisade
    ctx.fillStyle = '#2a1c10';
    const bermW = depth + 10 + level * 2;
    const bermX = side < 0 ? face - bermW + 4 : face - 4;
    ctx.fillRect(bermX, G - 4, bermW, 6);
    ctx.fillStyle = '#3d2a16';
    ctx.fillRect(bermX + 2, G - 5, bermW - 4, 2);

    // pointed vertical stakes (main wooden look)
    const stakes = 3 + Math.min(4, level);
    for (let i = 0; i < stakes; i++) {
      const px = face - side * (i * 4.5);
      const sh = h - (i % 3) * 3 - (broken && i % 2 === 0 ? 10 : 0);
      if (sh < 8) continue;
      const wood = hitTint
        ? '#c4a060'
        : (i % 2 === 0 ? '#7a5530' : '#6a4524');
      const dark = i % 2 === 0 ? '#5a3c20' : '#4a3018';
      const sx = px - (side < 0 ? 4 : 0);
      // stake body
      ctx.fillStyle = wood;
      ctx.fillRect(sx, G - sh, 4, sh);
      // darker edge for roundness
      ctx.fillStyle = dark;
      ctx.fillRect(sx + (side < 0 ? 0 : 3), G - sh, 1, sh);
      // pointed tip
      ctx.fillStyle = hitTint ? '#e0c080' : '#9a7040';
      ctx.fillRect(sx + 1, G - sh - 4, 2, 4);
      ctx.fillRect(sx + (side < 0 ? 0 : 1), G - sh - 2, 3, 2);
      // bark nick
      ctx.fillStyle = 'rgba(30,18,8,0.4)';
      ctx.fillRect(sx + 1, G - sh + 6 + (i % 4) * 5, 2, 1);
    }

    // cross-brace planks
    const rails = 2 + Math.min(2, Math.floor(level / 2));
    for (let i = 0; i < rails; i++) {
      const py = G - 10 - i * Math.floor((h - 14) / Math.max(1, rails));
      if (broken && i === 0) continue;
      ctx.fillStyle = hitTint ? '#b89050' : (i % 2 === 0 ? '#8a6238' : '#7a5530');
      const pw = depth + 8 + level * 2;
      const px = side < 0 ? face - pw + 3 : face - 3;
      ctx.fillRect(px, py, pw, 3);
      // rope / lashing marks
      ctx.fillStyle = '#c4a060';
      ctx.fillRect(px + 3, py, 2, 3);
      ctx.fillRect(px + pw - 5, py, 2, 3);
      ctx.fillStyle = 'rgba(40,24,12,0.35)';
      ctx.fillRect(px + 6, py + 1, 4, 1);
    }

    // diagonal brace at higher levels
    if (level >= 2 && !broken) {
      ctx.strokeStyle = '#6a4524';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(face, G - 6);
      ctx.lineTo(face - side * (depth + 4), G - h + 8);
      ctx.stroke();
    }

    // damage cracks / gaps
    if (cracked) {
      ctx.fillStyle = `rgba(18,11,28,${broken ? 0.55 : 0.4 + 0.15 * pulse})`;
      ctx.fillRect(face - (side < 0 ? 3 : 0), G - h + 8, 5, 12);
      ctx.strokeStyle = 'rgba(255,80,90,0.5)';
      ctx.beginPath();
      ctx.moveTo(face, G - h + 4);
      ctx.lineTo(face + side * 7, G - h / 2);
      ctx.lineTo(face - side * 2, G - 8);
      ctx.stroke();
    }

    // warm rim light when healthy
    if (hpFrac > 0.5 && !hitTint) {
      ctx.save();
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = '#c4a060';
      const gx = side < 0 ? face - depth - 4 : face - 2;
      ctx.fillRect(gx, G - h - 4, depth + 10, h + 6);
      ctx.restore();
    }

    // impact flash wash
    if (hitTint) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.45, flash * 2);
      ctx.fillStyle = '#efe7d7';
      const gx = side < 0 ? face - depth - 2 : face - 2;
      ctx.fillRect(gx, G - h - 6, depth + 8, h + 8);
      ctx.restore();
    }
  }

  if (level > 0) {
    const col = broken ? '#ff5050' : (hpFrac < 0.3 ? '#ff8080' : '#c4a060');
    drawText(ctx, broken ? 'WALL DOWN' : `WOOD LV${level}`, cx, G - 126, {
      scale: 1, color: col, align: 'center',
      alpha: broken || hpFrac < 0.35 ? 0.55 + 0.45 * pulse : 0.35,
    });
  }
}

// Roofline where defense towers sit and grow upward.
export const TOWER_ROOF_Y = G - 92;

// Visual height for a tower at (possibly fractional) level.
export function towerShaftH(level) {
  const lv = Math.max(0, Math.min(5, level));
  return Math.round(22 + lv * 16); // ~22 → 102 px tall
}

// Muzzle / tip Y for aiming bullets from the turret top.
export function towerTipY(level) {
  return TOWER_ROOF_Y - towerShaftH(level) - 10;
}

/**
 * Tall rooftop defense tower.
 * - live=false, buildFrac: scaffold growing toward a level-1 tower
 * - live=true, level (can be fractional while upgrading): stone shaft + turret that grows/dresses up
 */
export function drawDefenseTower(ctx, x, t, {
  level = 1,
  buildFrac = 1,
  live = false,
  firing = false,
} = {}) {
  const roof = TOWER_ROOF_Y;
  const pulse = 0.5 + 0.5 * Math.sin(t * 6 + x * 0.1);

  // roof plinth always visible (empty slot marker)
  ctx.fillStyle = '#1c1428';
  ctx.fillRect(x - 11, roof - 2, 22, 8);
  ctx.fillStyle = '#3a2e4e';
  ctx.fillRect(x - 13, roof - 4, 26, 4);

  if (!live) {
    // construction scaffold growing up from the roof
    const target = towerShaftH(1);
    const h = Math.max(0, Math.round(target * Math.min(1, buildFrac)));
    if (h < 4) {
      // ghost silhouette so empty slots read as "tower goes here"
      ctx.globalAlpha = 0.22 + 0.08 * pulse;
      ctx.strokeStyle = '#b98cff';
      ctx.strokeRect(x - 7.5, roof - 36, 15, 34);
      ctx.fillStyle = 'rgba(185,140,255,0.15)';
      ctx.fillRect(x - 7, roof - 36, 14, 34);
      ctx.globalAlpha = 1;
      drawText(ctx, '?', x, roof - 42, { scale: 1, color: 'rgba(185,140,255,0.55)', align: 'center' });
      return;
    }
    // scaffold lattice
    ctx.fillStyle = `rgba(60,48,90,${0.55 + 0.25 * buildFrac})`;
    ctx.fillRect(x - 7, roof - h, 14, h);
    ctx.strokeStyle = '#b98cff';
    ctx.lineWidth = 1;
    for (let y = 0; y < h; y += 8) {
      ctx.strokeRect(x - 7.5, roof - y - 8, 15, 8);
    }
    // rising tip glow
    ctx.fillStyle = `rgba(255,79,154,${0.35 + 0.4 * pulse})`;
    ctx.fillRect(x - 3, roof - h - 4, 6, 6);
    drawText(ctx, `${Math.floor(buildFrac * 100)}%`, x, roof - h - 14, {
      scale: 1, color: '#b98cff', align: 'center',
      alpha: 0.7 + 0.3 * pulse,
    });
    return;
  }

  const lv = Math.max(0.15, level);
  const h = towerShaftH(lv);
  const top = roof - h;
  const tier = Math.floor(lv); // 1..5 for dress-up features

  // soft sky glow behind taller towers
  if (tier >= 2) {
    ctx.save();
    ctx.globalAlpha = 0.12 + 0.06 * tier + 0.06 * pulse;
    const g = ctx.createRadialGradient(x, top + 8, 2, x, top + 8, 28 + tier * 4);
    g.addColorStop(0, tier >= 4 ? 'rgba(255,79,154,0.7)' : 'rgba(185,140,255,0.6)');
    g.addColorStop(1, 'rgba(185,140,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, top + 8, 28 + tier * 4, 0, 6.29); ctx.fill();
    ctx.restore();
  }

  // main shaft — grows with level
  ctx.fillStyle = '#2a2038';
  ctx.fillRect(x - 8, top, 16, h);
  ctx.fillStyle = '#3a2e4e';
  ctx.fillRect(x - 8, top, 3, h);
  ctx.fillStyle = '#1a1226';
  ctx.fillRect(x + 5, top, 3, h);

  // floor bands / windows by tier
  ctx.fillStyle = 'rgba(255,79,154,0.35)';
  const floors = 1 + Math.min(4, tier);
  for (let i = 1; i <= floors; i++) {
    const fy = roof - Math.round((h * i) / (floors + 1));
    ctx.fillRect(x - 4, fy, 3, 3);
    ctx.fillRect(x + 1, fy, 3, 3);
  }

  // battlements (lv2+)
  if (tier >= 2) {
    ctx.fillStyle = '#4a3a62';
    for (let i = -2; i <= 2; i++) {
      ctx.fillRect(x + i * 4 - 2, top - 5, 3, 6);
    }
  }

  // side braces / buttresses (lv3+)
  if (tier >= 3) {
    ctx.fillStyle = '#322848';
    ctx.fillRect(x - 14, top + 10, 6, h - 14);
    ctx.fillRect(x + 8, top + 10, 6, h - 14);
    ctx.fillStyle = '#b98cff';
    ctx.globalAlpha = 0.5;
    ctx.fillRect(x - 12, top + 14, 2, 8);
    ctx.fillRect(x + 10, top + 14, 2, 8);
    ctx.globalAlpha = 1;
  }

  // banner (lv4+)
  if (tier >= 4) {
    ctx.fillStyle = CFG.ACCENT;
    ctx.fillRect(x + 10, top + 6, 2, 16);
    ctx.fillRect(x + 12, top + 6, 10, 7);
    ctx.fillStyle = '#efe7d7';
    ctx.fillRect(x + 14, top + 8, 5, 3);
  }

  // turret head
  const headW = 14 + Math.min(3, tier) * 2;
  ctx.fillStyle = '#241a32';
  ctx.fillRect(x - headW / 2, top - 12, headW, 14);
  ctx.fillStyle = '#4a3a62';
  ctx.fillRect(x - headW / 2, top - 12, headW, 3);

  // crystal / gun — upgrades visually
  if (tier >= 5) {
    // max: floating crystal + dual barrels
    ctx.fillStyle = CFG.ACCENT;
    ctx.globalAlpha = 0.75 + 0.25 * pulse;
    ctx.beginPath();
    ctx.moveTo(x, top - 28);
    ctx.lineTo(x + 5, top - 18);
    ctx.lineTo(x, top - 14);
    ctx.lineTo(x - 5, top - 18);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#b98cff';
    ctx.fillRect(x - 8, top - 16, 5, 4);
    ctx.fillRect(x + 3, top - 16, 5, 4);
  } else {
    ctx.fillStyle = tier >= 3 ? CFG.ACCENT : '#b98cff';
    ctx.fillRect(x - 3, top - 18, 6, 8);
    ctx.fillStyle = firing ? '#fff' : CFG.COIN;
    ctx.fillRect(x - 1, top - 22, 2, 6);
    if (tier >= 2) {
      ctx.fillStyle = '#b98cff';
      ctx.fillRect(x - 5, top - 15, 2, 3);
      ctx.fillRect(x + 3, top - 15, 2, 3);
    }
  }

  if (firing) {
    ctx.fillStyle = '#fff3c0';
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.arc(x, top - 24, 4 + pulse * 2, 0, 6.29);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // level badge
  drawText(ctx, `LV${Math.max(1, tier)}`, x, top - (tier >= 5 ? 36 : 30), {
    scale: 1, color: tier >= 4 ? CFG.ACCENT : '#b98cff', align: 'center',
    alpha: 0.85,
  });
}

// Shrine: stand still to deposit. Ring = paid/cost toward next unlock.
export function drawPad(ctx, pad, t, opts = {}) {
  const { canDeposit = false, depositing = false } = opts;
  const maxed = pad.level >= pad.max;
  const cost = Math.max(1, pad.cost || 1);
  const paid = maxed ? cost : (pad.paid || 0);
  const frac = maxed ? 1 : Math.min(1, paid / cost);
  const y = G - 4;
  const pulse = 0.5 + 0.5 * Math.sin(t * (depositing ? 10 : 4) + pad.x * 0.05);
  const col = maxed ? CFG.ACCENT : (canDeposit || frac > 0 ? CFG.COIN : 'rgba(239,231,215,0.45)');

  // stone pedestal
  ctx.fillStyle = '#2a2038';
  ctx.fillRect(pad.x - 14, y - 16, 28, 16);
  ctx.fillStyle = '#3a2e4e';
  ctx.fillRect(pad.x - 16, y - 18, 32, 4);
  ctx.fillStyle = '#1e162c';
  ctx.fillRect(pad.x - 12, y - 2, 24, 4);

  // gold fill = deposited progress
  if (frac > 0) {
    const fh = Math.max(2, Math.round(12 * frac));
    ctx.fillStyle = depositing ? `rgba(255,215,94,${0.55 + 0.35 * pulse})` : 'rgba(255,215,94,0.5)';
    ctx.fillRect(pad.x - 10, y - 4 - fh, 20, fh);
  }

  // progress ring
  const rx = pad.x, ry = y - 30, r = 15;
  ctx.beginPath();
  ctx.arc(rx, ry, r, 0, 6.29);
  ctx.strokeStyle = 'rgba(18,11,28,0.9)';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(rx, ry, r, 0, 6.29);
  ctx.strokeStyle = 'rgba(239,231,215,0.22)';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (frac > 0) {
    ctx.beginPath();
    ctx.arc(rx, ry, r, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.strokeStyle = depositing && Math.floor(t * 12) % 2 === 0 ? '#fff3c0' : CFG.COIN;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.lineCap = 'butt';
  }

  ctx.fillStyle = maxed ? CFG.ACCENT : (frac > 0 ? CFG.COIN : '#4a3a62');
  ctx.beginPath();
  ctx.arc(rx, ry, 4.5, 0, 6.29);
  ctx.fill();

  drawText(ctx, pad.label, pad.x, y - 60, { scale: 1, color: col, align: 'center' });
  if (maxed) {
    drawText(ctx, 'MAX', pad.x, y - 50, { scale: 1, color: CFG.ACCENT, align: 'center' });
  } else {
    drawText(ctx, `${Math.floor(paid)}/${cost}`, pad.x, y - 50, {
      scale: 1, color: canDeposit || depositing ? CFG.COIN : 'rgba(239,231,215,0.55)', align: 'center',
    });
  }

  // level pips
  const pipN = pad.max;
  let px = pad.x - (pipN * 5) / 2;
  for (let i = 0; i < pipN; i++) {
    ctx.fillStyle = i < pad.level ? CFG.ACCENT : 'rgba(239,231,215,0.2)';
    ctx.fillRect(px, y + 4, 3, 3);
    px += 5;
  }

  if (depositing) {
    drawText(ctx, 'BUILDING', pad.x, y - 72, {
      scale: 1, color: CFG.COIN, align: 'center', alpha: 0.7 + 0.3 * pulse,
    });
  } else if (canDeposit && !maxed) {
    drawText(ctx, 'STAND HERE', pad.x, y - 72, {
      scale: 1, color: '#efe7d7', align: 'center', alpha: 0.55 + 0.45 * pulse,
    });
  }
}

export function drawFog() {}
