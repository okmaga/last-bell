// ============================================================
// LEVELS — three runs, each 1–3 minutes, each with its own mood.
// A level is just data: where zombies stand, where crates sit,
// where the ambushes trigger. Copy one, tweak it, make level 4.
// ============================================================

import { CFG } from './config.js';
import { blit, drawText } from './art.js';

const G = CFG.GROUND_Y;

export const LEVELS = [
  {
    name: 'DUSK STREET',
    subtitle: 'THE WALK HOME',
    theme: 'dusk',
    length: 5200,
    parTime: 110,
    exitX: 5080,
    spawns: [
      { x: 620, type: 'walker' }, { x: 790, type: 'walker' }, { x: 1060, type: 'walker' },
      { x: 1300, type: 'walker' }, { x: 1540, type: 'walker' }, { x: 1780, type: 'walker' },
      { x: 2060, type: 'walker' }, { x: 2098, type: 'walker' }, { x: 2390, type: 'walker' },
      { x: 2480, type: 'spitter' },
      { x: 2660, type: 'runner' }, { x: 2910, type: 'walker' }, { x: 3130, type: 'walker' },
      { x: 3168, type: 'walker' }, { x: 3780, type: 'runner' }, { x: 4030, type: 'walker' },
      { x: 4070, type: 'walker' }, { x: 4340, type: 'walker' }, { x: 4480, type: 'pouncer' },
      { x: 4660, type: 'walker' }, { x: 4890, type: 'runner' },
    ],
    ambushes: [
      { triggerX: 3460, msg: 'BEHIND YOU!', spawns: [{ dx: -70, type: 'walker' }, { dx: 60, type: 'walker' }, { dx: 105, type: 'walker' }] },
    ],
    platforms: [{ x: 1820, y: 192, w: 58 }, { x: 4180, y: 188, w: 58 }],
    crates: [940, 2140, 3320],
    pickups: [{ x: 2410, y: G }, { x: 4206, y: 188 }],
  },
  {
    name: 'GRAVEYARD SHIFT',
    subtitle: 'SHORTCUT. BAD IDEA.',
    theme: 'grave',
    length: 6200,
    parTime: 140,
    exitX: 6080,
    spawns: [
      { x: 600, type: 'walker' }, { x: 860, type: 'walker' }, { x: 1110, type: 'runner' },
      { x: 1360, type: 'walker' }, { x: 1610, type: 'walker' }, { x: 1750, type: 'pouncer' },
      { x: 1910, type: 'runner' },
      { x: 2160, type: 'walker' }, { x: 2410, type: 'walker' }, { x: 2800, type: 'brute' },
      { x: 3110, type: 'walker' }, { x: 3230, type: 'pouncer' }, { x: 3360, type: 'runner' },
      { x: 3610, type: 'walker' },
      { x: 3910, type: 'walker' }, { x: 3960, type: 'spitter' }, { x: 4210, type: 'runner' },
      { x: 4510, type: 'walker' }, { x: 4760, type: 'walker' }, { x: 4880, type: 'hurler' },
      { x: 5200, type: 'brute' }, { x: 5510, type: 'runner' }, { x: 5810, type: 'walker' },
    ],
    ambushes: [
      { triggerX: 1980, msg: 'THEY DIG FAST!', spawns: [{ dx: -80, type: 'runner' }, { dx: 90, type: 'runner' }] },
      { triggerX: 4380, spawns: [{ dx: -70, type: 'walker' }, { dx: 70, type: 'runner' }, { dx: 130, type: 'pouncer' }] },
    ],
    platforms: [{ x: 2550, y: 190, w: 60 }, { x: 4650, y: 186, w: 60 }],
    crates: [1210, 3500, 5010],
    pickups: [{ x: 3060, y: G }, { x: 4676, y: 186 }],
  },
  {
    name: 'THE SCHOOL GATE',
    subtitle: 'RING THE LAST BELL',
    theme: 'school',
    length: 6800,
    parTime: 170,
    exitX: 6660,
    spawns: [
      { x: 620, type: 'walker' }, { x: 910, type: 'runner' }, { x: 1160, type: 'walker' },
      { x: 1410, type: 'walker' }, { x: 1720, type: 'brute' }, { x: 2010, type: 'runner' },
      { x: 2150, type: 'hurler' },
      { x: 2310, type: 'walker' }, { x: 2350, type: 'walker' }, { x: 2560, type: 'spitter' },
      { x: 2710, type: 'runner' }, { x: 3010, type: 'walker' }, { x: 3310, type: 'brute' },
      { x: 3460, type: 'pouncer' },
      { x: 3610, type: 'runner' }, { x: 3910, type: 'walker' }, { x: 4210, type: 'runner' },
      { x: 4510, type: 'walker' }, { x: 4552, type: 'walker' }, { x: 4700, type: 'spitter' },
      { x: 4910, type: 'runner' }, { x: 5210, type: 'walker' }, { x: 5350, type: 'hurler' },
      { x: 5510, type: 'runner' },
    ],
    ambushes: [
      { triggerX: 2900, spawns: [{ dx: -80, type: 'walker' }, { dx: 80, type: 'walker' }] },
    ],
    finale: {
      x: 6280, // crossing this seals the gate until the horde is cleared
      waves: [
        [{ dx: -120, type: 'walker' }, { dx: -60, type: 'runner' }, { dx: 90, type: 'walker' }, { dx: 150, type: 'runner' }, { dx: -170, type: 'pouncer' }],
        [{ dx: -100, type: 'runner' }, { dx: 80, type: 'brute' }, { dx: 160, type: 'walker' }, { dx: 200, type: 'hurler' }, { dx: -150, type: 'walker' }],
      ],
    },
    platforms: [{ x: 2500, y: 190, w: 58 }, { x: 5100, y: 188, w: 58 }],
    crates: [1510, 3710, 5610],
    pickups: [{ x: 2506, y: 190 }, { x: 4710, y: G }, { x: 6100, y: G }],
  },
  {
    name: 'ROOFTOP RUN',
    subtitle: 'DODGE THE GOO',
    theme: 'roof',
    length: 7200,
    parTime: 195,
    exitX: 7080,
    spawns: [
      { x: 620, type: 'walker' }, { x: 880, type: 'spitter' }, { x: 1160, type: 'walker' },
      { x: 1420, type: 'runner' }, { x: 1700, type: 'walker' }, { x: 1730, type: 'walker' },
      { x: 2010, type: 'spitter' }, { x: 2260, type: 'runner' }, { x: 2350, type: 'hurler' },
      { x: 2560, type: 'brute' },
      { x: 2910, type: 'walker' }, { x: 3050, type: 'pouncer' }, { x: 3210, type: 'spitter' },
      { x: 3240, type: 'runner' },
      { x: 3510, type: 'walker' }, { x: 3810, type: 'runner' }, { x: 4110, type: 'spitter' },
      { x: 4160, type: 'walker' }, { x: 4460, type: 'brute' }, { x: 4810, type: 'runner' },
      { x: 5010, type: 'hurler' },
      { x: 5110, type: 'spitter' }, { x: 5160, type: 'walker' }, { x: 5460, type: 'runner' },
      { x: 5760, type: 'walker' }, { x: 6060, type: 'spitter' }, { x: 6110, type: 'runner' },
      { x: 6210, type: 'pouncer' }, { x: 6410, type: 'walker' },
    ],
    ambushes: [
      { triggerX: 1900, msg: 'THEY CLIMBED UP HERE?!', spawns: [{ dx: -80, type: 'runner' }, { dx: 90, type: 'runner' }] },
      { triggerX: 3920, spawns: [{ dx: -70, type: 'walker' }, { dx: 80, type: 'runner' }, { dx: 130, type: 'walker' }] },
      { triggerX: 5900, spawns: [{ dx: -90, type: 'runner' }, { dx: 90, type: 'spitter' }, { dx: -140, type: 'pouncer' }] },
    ],
    platforms: [
      { x: 1600, y: 190, w: 58 }, { x: 2450, y: 184, w: 58 }, { x: 3350, y: 190, w: 58 },
      { x: 4300, y: 182, w: 58 }, { x: 5300, y: 190, w: 58 }, { x: 6200, y: 186, w: 58 },
    ],
    crates: [1000, 2700, 4600, 6500],
    pickups: [{ x: 2455, y: 184 }, { x: 3900, y: G }, { x: 5305, y: 190 }, { x: 6700, y: G }],
  },
  {
    name: 'THE PRINCIPAL',
    subtitle: "DETENTION'S OVER",
    theme: 'boss',
    length: 5200,
    parTime: 200,
    exitX: 5080,
    spawns: [
      { x: 550, type: 'runner' }, { x: 800, type: 'walker' }, { x: 830, type: 'walker' },
      { x: 1100, type: 'spitter' }, { x: 1400, type: 'runner' }, { x: 1550, type: 'pouncer' },
      { x: 1700, type: 'brute' },
      { x: 2000, type: 'walker' }, { x: 2300, type: 'spitter' }, { x: 2350, type: 'runner' },
      { x: 2650, type: 'walker' }, { x: 2820, type: 'hurler' }, { x: 2950, type: 'runner' },
      { x: 3250, type: 'spitter' },
      { x: 3300, type: 'walker' }, { x: 3600, type: 'brute' }, { x: 3760, type: 'pouncer' },
      { x: 3900, type: 'runner' }, { x: 4060, type: 'hurler' }, { x: 4150, type: 'spitter' },
    ],
    ambushes: [
      { triggerX: 2500, spawns: [{ dx: -80, type: 'walker' }, { dx: -40, type: 'walker' }] },
    ],
    boss: { x: 4400 }, // crossing this starts the fight; gate opens when he falls
    platforms: [{ x: 1900, y: 190, w: 58 }, { x: 3450, y: 188, w: 58 }, { x: 4700, y: 184, w: 64 }],
    crates: [1250, 3050],
    pickups: [{ x: 1905, y: 190 }, { x: 3455, y: 188 }, { x: 4520, y: G }],
  },
];

// ------------------------------------------------------------
// SCENERY
// ------------------------------------------------------------

const THEMES = {
  dusk:   { skyTop: '#241536', skyBot: '#83334f', far: '#1c1230', mid: '#241735', ground: '#241a30', groundTop: '#3a2a4e', fog: false, moon: 0.6 },
  grave:  { skyTop: '#0c1422', skyBot: '#20384a', far: '#131c2a', mid: '#182234', ground: '#161f2c', groundTop: '#2a3a4c', fog: true,  moon: 1.0 },
  school: { skyTop: '#160b1c', skyBot: '#4d1f33', far: '#1e1024', mid: '#241224', ground: '#20141f', groundTop: '#382338', fog: false, moon: 0.8 },
  roof:   { skyTop: '#0a0f22', skyBot: '#3a2f5e', far: '#141a30', mid: '#1c2140', ground: '#232842', groundTop: '#3c4266', fog: false, moon: 1.0, rail: true },
  boss:   { skyTop: '#180a14', skyBot: '#5e1f2f', far: '#241019', mid: '#2a1420', ground: '#241019', groundTop: '#42222e', fog: false, moon: 0.5 },
};

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function deco(lv) {
  if (lv._deco) return lv._deco;
  const rng = mulberry32(lv.length * 7 + lv.name.length);
  const d = { stars: [], skyline: [], pickets: [], graves: [], lamps: [], tufts: [] };
  for (let i = 0; i < 60; i++) d.stars.push({ x: rng() * 1200, y: rng() * 110, tw: rng() * 6.28 });
  let sx = -100;
  while (sx < lv.length * 0.35 + 600) {
    const w = 30 + rng() * 55;
    d.skyline.push({ x: sx, w, h: 30 + rng() * 60, win: rng() });
    sx += w + rng() * 26;
  }
  for (let x = -40; x < lv.length + 400; x += 13) if (rng() < 0.9) d.pickets.push(x);
  if (lv.theme === 'grave') {
    for (let x = 300; x < lv.length - 200; x += 140 + rng() * 260) d.graves.push({ x, flip: rng() < 0.5 });
  }
  if (lv.theme === 'dusk' || lv.theme === 'school' || lv.theme === 'boss') {
    for (let x = 260; x < lv.length - 100; x += 420) d.lamps.push(x);
  }
  for (let x = 0; x < lv.length + 400; x += 24 + rng() * 60) d.tufts.push({ x, h: 2 + rng() * 3 });
  lv._deco = d;
  return d;
}

export function drawScenery(ctx, view, lv, camX, t, S) {
  const th = THEMES[lv.theme];
  const d = deco(lv);
  const W = view.w, H = view.h;

  const sky = ctx.createLinearGradient(0, 0, 0, G);
  sky.addColorStop(0, th.skyTop);
  sky.addColorStop(1, th.skyBot);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, G);

  // stars (slowest layer, twinkling)
  ctx.fillStyle = '#efe7d7';
  for (const s of d.stars) {
    const x = ((s.x - camX * 0.05) % 1200 + 1200) % 1200 - 60;
    if (x < -2 || x > W + 2) continue;
    ctx.globalAlpha = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * 1.7 + s.tw));
    ctx.fillRect(Math.round(x), Math.round(s.y), 1, 1);
  }
  ctx.globalAlpha = 1;

  // moon
  const mx = W * 0.72 - camX * 0.03, my = 46;
  ctx.globalAlpha = th.moon;
  ctx.fillStyle = '#ffe9c9';
  ctx.beginPath(); ctx.arc(mx, my, 17, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.beginPath(); ctx.arc(mx - 5, my - 3, 4, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(mx + 6, my + 5, 3, 0, 6.29); ctx.fill();
  ctx.globalAlpha = 1;

  // far skyline
  ctx.fillStyle = th.far;
  for (const b of d.skyline) {
    const x = b.x - camX * 0.22;
    if (x + b.w < -20 || x > W + 20) continue;
    ctx.fillRect(Math.round(x), G - 38 - b.h, Math.round(b.w), 38 + b.h);
    if (b.win > 0.55) {
      ctx.fillStyle = lv.theme === 'school' ? 'rgba(255,79,80,0.5)' : 'rgba(255,211,110,0.45)';
      ctx.fillRect(Math.round(x + b.w * 0.3), Math.round(G - 20 - b.h * 0.6), 2, 3);
      ctx.fillRect(Math.round(x + b.w * 0.62), Math.round(G - 34 - b.h * 0.3), 2, 3);
      ctx.fillStyle = th.far;
    }
  }

  // mid fence (or rooftop railing)
  ctx.fillStyle = th.mid;
  ctx.fillRect(0, G - 26, W, 26);
  if (th.rail) {
    for (const p of d.pickets) {
      const x = p - camX * 0.55;
      if (x < -4 || x > W + 4) continue;
      ctx.fillRect(Math.round(x), G - 38, 2, 13);
    }
    ctx.fillRect(0, G - 39, W, 2);
    ctx.fillRect(0, G - 27, W, 2);
  } else {
    for (const p of d.pickets) {
      const x = p - camX * 0.55;
      if (x < -4 || x > W + 4) continue;
      ctx.fillRect(Math.round(x), G - 34, 2, 9);
    }
    ctx.fillRect(0, G - 30, W, 2);
  }

  // ground band
  ctx.fillStyle = th.groundTop;
  ctx.fillRect(0, G, W, 3);
  ctx.fillStyle = th.ground;
  ctx.fillRect(0, G + 3, W, H - G - 3);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (const tuft of d.tufts) {
    const x = tuft.x - camX;
    if (x < -4 || x > W + 4) continue;
    ctx.fillRect(Math.round(x), G + 6 + tuft.h, 2, 1);
  }

  // world-anchored deco
  for (const gr of d.graves) {
    const x = gr.x - camX;
    if (x < -20 || x > W + 20) continue;
    blit(ctx, S.grave, x, G - S.grave.h + 2);
  }
  for (const lx of d.lamps) {
    const x = lx - camX;
    if (x < -30 || x > W + 30) continue;
    const redLamp = lv.theme === 'school' || lv.theme === 'boss';
    const flicker = redLamp ? 0.55 + 0.45 * Math.sin(t * 9 + lx) : 1;
    ctx.fillStyle = '#221a2e';
    ctx.fillRect(Math.round(x), G - 64, 3, 64);
    ctx.fillRect(Math.round(x - 3), G - 66, 9, 3);
    const glow = redLamp ? 'rgba(255,80,90,' : 'rgba(255,179,71,';
    ctx.fillStyle = glow + 0.9 * flicker + ')';
    ctx.fillRect(Math.round(x - 1), G - 63, 5, 4);
    const grad = ctx.createRadialGradient(x + 1, G - 60, 2, x + 1, G - 60, 34);
    grad.addColorStop(0, glow + 0.22 * flicker + ')');
    grad.addColorStop(1, glow + '0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(x + 1, G - 60, 34, 0, 6.29); ctx.fill();
  }
}

// Fog drifts OVER the action (graveyard only).
export function drawFog(ctx, view, lv, camX, t) {
  if (!THEMES[lv.theme].fog) return;
  ctx.save();
  ctx.globalAlpha = 0.07;
  ctx.fillStyle = '#bcd6e2';
  for (let i = 0; i < 5; i++) {
    const x = ((i * 260 + t * (6 + i * 2.5) - camX * 0.85) % (view.w + 320) + view.w + 320) % (view.w + 320) - 160;
    const y = G - 16 - i * 9 + Math.sin(t * 0.6 + i) * 4;
    ctx.beginPath();
    ctx.ellipse(x, y, 90, 11 + i * 2, 0, 0, 6.29);
    ctx.fill();
  }
  ctx.restore();
}

// The exit gate. Locked = sealed shut until the horde (or the boss) is done.
export function drawGate(ctx, x, t, locked) {
  const glow = locked ? '#ff5050' : '#ff4f9a';
  const pulse = 0.6 + 0.4 * Math.sin(t * (locked ? 10 : 4));
  ctx.fillStyle = '#2c2138';
  ctx.fillRect(x - 4, G - 74, 9, 74);
  ctx.fillRect(x + 35, G - 74, 9, 74);
  ctx.fillRect(x - 9, G - 82, 58, 9);
  ctx.fillStyle = '#38284a';
  ctx.fillRect(x - 7, G - 79, 54, 2);
  ctx.save();
  ctx.globalAlpha = pulse;
  const grad = ctx.createRadialGradient(x + 20, G - 50, 4, x + 20, G - 50, 38);
  grad.addColorStop(0, locked ? 'rgba(255,80,80,0.5)' : 'rgba(255,79,154,0.5)');
  grad.addColorStop(1, 'rgba(255,79,154,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(x - 25, G - 90, 90, 90);
  ctx.restore();
  drawText(ctx, locked ? 'SEALED' : 'GOAL', x + 20, G - 68, { scale: 1, color: glow, align: 'center' });
  if (locked) {
    ctx.fillStyle = '#1d1326';
    ctx.fillRect(x + 2, G - 66, 36, 66);
    ctx.fillStyle = '#38284a';
    for (let i = 0; i < 5; i++) ctx.fillRect(x + 4 + i * 7, G - 64, 3, 64);
  }
}
