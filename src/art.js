// ============================================================
// ART — every sprite is a text grid. Each character is one pixel;
// the legend is PAL. Outlines are added automatically, then every
// sprite is smoothed 4x with Scale2x.
// ============================================================

import { CFG } from './config.js';

export const PAL = {
  '.': null,
  o: '#120b1c', // auto-outline ink
  // Hana
  h: '#2a1a3d', H: '#4a3568', p: '#ff4f9a', P: '#c22d6e',
  s: '#ffd9b8', S: '#e0a583', e: '#1d1326', w: '#ffffff',
  k: '#1a1424', K: '#2e263c', b: '#efe7d7',
  r: '#a32638', R: '#701a2b',
  W: '#f2eee2', V: '#c6bfae', f: '#3a2a22',
  g: '#6b6478', G: '#3a3448',
  m: '#ff8ec4', // cheek blush
  // zombies
  z: '#93b06b', Z: '#66814a', q: '#8dff70',
  t: '#5d5378', T: '#433a58',
  c: '#4a3a2a', // torn cloth / dirt
  // props / fx
  y: '#ffd75e', Y: '#fff3c0',
  d: '#7a5a3f', D: '#57402c',
  u: '#8a8296', U: '#625a72',
  n: '#26361f',
};

// ---------- tiny helpers ----------

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.imageSmoothingEnabled = false;
  return c;
}

function compose(w, h, parts) {
  const grid = Array.from({ length: h }, () => Array(w).fill('.'));
  for (const [rows, dx, dy] of parts) {
    rows.forEach((row, ry) => {
      for (let rx = 0; rx < row.length; rx++) {
        const ch = row[rx];
        if (ch === '.' || ch === ' ') continue;
        const gx = rx + dx, gy = ry + dy;
        if (gx >= 0 && gx < w && gy >= 0 && gy < h) grid[gy][gx] = ch;
      }
    });
  }
  return grid.map((r) => r.join(''));
}

function scale2x(src) {
  const w = src.width, h = src.height;
  const out = makeCanvas(w * 2, h * 2);
  const sctx = src.getContext('2d');
  const octx = out.getContext('2d');
  const inD = new Uint32Array(sctx.getImageData(0, 0, w, h).data.buffer);
  const outImg = octx.createImageData(w * 2, h * 2);
  const outD = new Uint32Array(outImg.data.buffer);
  const at = (x, y) => (x < 0 || x >= w || y < 0 || y >= h) ? 0 : inD[y * w + x];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const P = inD[y * w + x];
      const A = at(x, y - 1), B = at(x + 1, y), C = at(x - 1, y), D = at(x, y + 1);
      let e0 = P, e1 = P, e2 = P, e3 = P;
      if (C === A && C !== D && A !== B) e0 = A;
      if (A === B && A !== C && B !== D) e1 = B;
      if (D === C && D !== B && C !== A) e2 = C;
      if (B === D && B !== A && D !== C) e3 = B;
      const o = y * 2 * w * 2 + x * 2;
      outD[o] = e0; outD[o + 1] = e1;
      outD[o + w * 2] = e2; outD[o + w * 2 + 1] = e3;
    }
  }
  octx.putImageData(outImg, 0, 0);
  return out;
}

function bake(rows, { remap = {}, outline = true } = {}) {
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const pad = outline ? 1 : 0;
  const c = makeCanvas(w + pad * 2, h + pad * 2);
  const x = c.getContext('2d');
  const solid = (cx, cy) => {
    if (cy < 0 || cy >= h || cx < 0 || cx >= w) return false;
    const ch = (rows[cy] || '')[cx];
    return ch && ch !== '.' && ch !== ' ';
  };
  for (let cy = -pad; cy < h + pad; cy++) {
    for (let cx = -pad; cx < w + pad; cx++) {
      if (solid(cx, cy)) {
        const ch = rows[cy][cx];
        x.fillStyle = remap[ch] || PAL[ch] || '#ff00ff';
        x.fillRect(cx + pad, cy + pad, 1, 1);
      } else if (outline && (solid(cx - 1, cy) || solid(cx + 1, cy) || solid(cx, cy - 1) || solid(cx, cy + 1))) {
        x.fillStyle = PAL.o;
        x.fillRect(cx + pad, cy + pad, 1, 1);
      }
    }
  }
  const hi = scale2x(scale2x(c));
  const white = makeCanvas(hi.width, hi.height);
  const wx = white.getContext('2d');
  wx.drawImage(hi, 0, 0);
  wx.globalCompositeOperation = 'source-in';
  wx.fillStyle = '#ffffff';
  wx.fillRect(0, 0, hi.width, hi.height);
  const dw = c.width * CFG.CHAR_SCALE, dh = c.height * CFG.CHAR_SCALE;
  return { img: hi, white, w: dw, h: dh, ax: dw / 2, ay: dh };
}

const snapR = (v) => Math.round(v * CFG.RES) / CFG.RES;

export function drawAnchored(ctx, spr, x, y, { flip = false, white = false, alpha = 1, scale = 1 } = {}) {
  const img = white ? spr.white : spr.img;
  const dw = spr.w * scale, dh = spr.h * scale;
  ctx.save();
  if (alpha < 1) ctx.globalAlpha = alpha;
  if (flip) {
    ctx.translate(snapR(x), snapR(y - dh));
    ctx.scale(-1, 1);
    ctx.drawImage(img, -dw / 2, 0, dw, dh);
  } else {
    ctx.drawImage(img, snapR(x - dw / 2), snapR(y - dh), dw, dh);
  }
  ctx.restore();
}

export function blit(ctx, spr, x, y, alpha = 1) {
  if (alpha < 1) { ctx.save(); ctx.globalAlpha = alpha; }
  ctx.drawImage(spr.img, snapR(x), snapR(y), spr.w, spr.h);
  if (alpha < 1) ctx.restore();
}

// ============================================================
// HANA — twin-tails, skeleton hoodie, skirt, blaster. Facing RIGHT.
// Canvas 24×32 so the silhouette has room for hair + gun.
// ============================================================

const HEAD_A = [
  '.......hhhhhhhh........',
  '......hhhhhhhhhh.......',
  '.....hhHHHHhhhhhh......',
  '.....hHHhhhhhhhhh......',
  '....hhhhhhhhhhhhhh.....',
  '...hhhhhhsssssssss.....',
  '...hh.hhhsswesssss.....',
  '..hhh.hhhssseessss.....',
  '..hpp.hhhsssmmssss.....',
  '..hpp..hhsssssssss.....',
  '...pp..hhssSsssSss.....',
  '..hh....hhsssssss......',
  '..hh......sssss........',
  '..hpp.....sss..........',
  '..hpp..................',
  '...pp..................',
];
const HEAD_B = [
  '.......hhhhhhhh........',
  '......hhhhhhhhhh.......',
  '.....hhHHHHhhhhhh......',
  '.....hHHhhhhhhhhh......',
  '....hhhhhhhhhhhhhh.....',
  '...hhhhhhsssssssss.....',
  '..hhh.hhhsswesssss.....',
  '..hhh.hhhssseessss.....',
  '...hpphhhsssmmssss.....',
  '...hpp.hhsssssssss.....',
  '....pp.hhssSsssSss.....',
  '...hh...hhsssssss......',
  '...hh.....sssss........',
  '...hpp....sss..........',
  '....pp.................',
  '....pp.................',
];

const TORSO = [
  '.....KKkkkkkkkkk.......',
  '....KKkkkkkkkkkkkk.....',
  '....Kkbbbbbbbbkkkkss...',
  '.....kkkkbbkkkkkkssgggg',
  '.....kkbbbbbbbbkssgGpGG',
  '.....kkkkkbbkkkkk..gg..',
  '.....kkbbbbbbkkkk..gg..',
  '......kkkkkkkkkk.......',
  '.....rrRrrRrrRrr.......',
  '....rrRrrRrrRrrRr......',
  '...rRrrRrrRrrRrrr......',
];

const LEGS_RUN_A = [
  '.........VV.WW.........',
  '.....ffVVVV.WW.........',
  '........VV...WW........',
  '..............WW.......',
  '..............WW.......',
  '..............WW.......',
  '.............fff.......',
];
const LEGS_RUN_B = [
  '........WW..VV.........',
  '.......WW...VVV........',
  '......WW.....VV........',
  '......WW.....ff........',
  '.....WW................',
  '.....ff................',
  '                       ',
];
const LEGS_RUN_C = [
  '.........WW.VV.........',
  '.....ffWWWW.VV.........',
  '........WW...VV........',
  '..............VV.......',
  '..............VV.......',
  '..............VV.......',
  '.............fff.......',
];
const LEGS_RUN_D = [
  '........VV..WW.........',
  '.......VV...WWW........',
  '......VV.....WW........',
  '......VV.....ff........',
  '.....VV................',
  '.....ff................',
  '                       ',
];
const LEGS_IDLE = [
  '........WW..WW.........',
  '........WW..WW.........',
  '........VW..WV.........',
  '........WW..WW.........',
  '........WW..WW.........',
  '.......fff..fff........',
  '                       ',
];
const LEGS_JUMP = [
  '.......WW....WW........',
  '......VWW...WWV........',
  '.....WWW...WWW.........',
  '....fff...fff..........',
  '                       ',
  '                       ',
  '                       ',
];

const heroFrame = (head, headDy, legs, torsoDy = 12, legsDy = 23) =>
  bake(compose(24, 32, [[head, 0, headDy], [TORSO, 0, torsoDy], [legs, 0, legsDy]]));

// ============================================================
// ZOMBIES — clear head, jaw, torn shirt, reaching arms. Face RIGHT.
// ============================================================

const ZBODY = [
  '......zzzzzzz.....',
  '.....zzzzzzzzz....',
  '.....zZzzqzzzz....',
  '.....zzzqqzzzz....',
  '.....zzwwwwzzz....',
  '......zwwwwz......',
  '.......zzzz.......',
  '.....cccccccc.....',
  '....cccttttccc....',
  '...cccTttttzzzzzz.',
  '...ccttttttzzzzz..',
  '...ccttttt..zz.zz.',
  '...ccTttttzzzz....',
  '....cctttt..zzz.z.',
  '.....ccttt........',
  '......ccc.........',
];
const ZLEGS_A = [
  '......TT....TT....',
  '......zz....zz....',
  '.....zz.....zz....',
  '.....zz......zz...',
  '....zz.......zz...',
  '....ff........ff..',
];
const ZLEGS_B = [
  '.......TT..TT.....',
  '.......zz..zz.....',
  '.......zz..zz.....',
  '......zz....zz....',
  '......zz....zz....',
  '.....ff.....ff....',
];

const RBODY = [
  '..................',
  '........zzzzzzz...',
  '.......zzzzzzzzz..',
  '.......zZzqzzzzz..',
  '.......zzzqqzzzz..',
  '........zwwwwz....',
  '.....c..zzzzz.....',
  '....cccccccc......',
  '...ccccttttzzzzz..',
  '...ccttTtttzzzz...',
  '...ccttttt.zz.zzz.',
  '...cctttttzzz.....',
  '....cctttt........',
  '.....cccc.........',
];
const RLEGS_A = [
  '...TT........TT...',
  '..zz..........zz..',
  '.zz............zz.',
  'ff..............ff',
];
const RLEGS_B = [
  '.....TT....TT.....',
  '.....zz.....zz....',
  '....zz......zz....',
  '...ff........ff...',
];

const SBODY_A = [
  '....zzzzzz........',
  '...zzzzzzzz.......',
  '...zZzqzzzz.......',
  '...zzzzqzzz.......',
  '....zwwwwzz.......',
  '.....zzzzz........',
  '...cccccccc.......',
  '..cccctttttc......',
  '..ccTtttttttzz....',
  '..ccttttttttt.....',
  '..ccttTtttttt.....',
  '...ccttttttt......',
  '....ccttttt.......',
  '.....cccc.........',
];
const SBODY_B = [
  '...zzzzzzz........',
  '..zzzzzzzzz.......',
  '..zZzqzzzzz.......',
  '..zzzzzqzzzz......',
  '..zzwwwwwzzz......',
  '..zwwwwwwzz.......',
  '...zzzzzzz........',
  '..ccccccccc.......',
  '.cccctttttttz.....',
  '.ccTttttttttt.....',
  '.ccttttTttttt.....',
  '..ccttttttttt.....',
  '...ccttttttt......',
  '....cccccc........',
];
const SLEGS = [
  '.....TT....TT.....',
  '.....zz....zz.....',
  '.....zz....zz.....',
  '....zz......zz....',
  '...ff........ff...',
];

const BBODY = [
  '.........zzzzzzzz.........',
  '........zzzzzzzzzz........',
  '........zZzzqzzzzz........',
  '........zzzzzzzqzz........',
  '.....zzzzzzzzzzzzzz.......',
  '...zzzzzzzzzzzzzzzzzzz....',
  '..zzzzzzcccccccczzzzzz....',
  '..zzzz.ccccttttcc.zzzzz...',
  '.zzzz..ccTtttttt...zzzzz..',
  '.zzzz..ccttttttt...zzzzz..',
  '.zzz...ccttttttt....zzzz..',
  '.zzz...ccTtttttt....zzz...',
  '.zz....cctttttttt...zzz...',
  '.zz....cctttttttt....zz...',
  '.......ccttttttt..........',
  '........ccttttt...........',
  '.........cccc.............',
];
const BLEGS_A = [
  '.......TTT...TTT..........',
  '.......zzz...zzz..........',
  '......zzz.....zzz.........',
  '......zzz.....zzz.........',
  '.....zzz.......zzz........',
  '.....zzz.......zzz........',
  '....fff.........fff.......',
];
const BLEGS_B = [
  '........TTT..TTT..........',
  '........zzz..zzz..........',
  '.......zzz....zzz.........',
  '.......zzz....zzz.........',
  '......zzz.....zzz.........',
  '......zzz.....zzz.........',
  '.....fff.......fff........',
];

const zFrame = (body, legs, w, h, legDy, remap) =>
  bake(compose(w, h, [[body, 0, 0], [legs, 0, legDy]]), { remap });

export const ZOMBIE_SKINS = [
  {},
  { z: '#b3a55e', Z: '#8a7d42', t: '#6b4a4a', T: '#4d3333', c: '#5a4030' },
  { z: '#7ba8a2', Z: '#567d78', t: '#4f5d82', T: '#38425e', c: '#3a4050' },
];

const BOSS_SKIN = { t: '#7a1f2e', T: '#511420', q: '#ff5050', z: '#86a361', Z: '#5d7a43', c: '#5a1828' };

// ============================================================
// PROPS & FX
// ============================================================

const SKULL_A = [
  '.bbbbbbb.',
  'bbbbbbbbb',
  'bppbbbppb',
  'bbbbpbbbb',
  'bbbbbbbbb',
  '.b.b.b.b.',
];
const SKULL_B = [
  '.bbbbbbb.',
  'bbbbbbbbb',
  'bppbbbppb',
  'bbbbpbbbb',
  'b.b.b.b.b',
  '.bbbbbbb.',
];
const ONIGIRI = [
  '...WW...',
  '..WWWW..',
  '.WWWWWW.',
  '.WWWWWW.',
  'WWWWWWWW',
  'WnnnnnnW',
  '.nnnnnn.',
];
const COIN = [
  '..yyy..',
  '.yYYYy.',
  'yYwwYYy',
  'yYYwYYy',
  'yYYYyYy',
  '.yYYYy.',
  '..yyy..',
];
const CRATE = [
  'DDDDDDDDDDDD',
  'DddddddddddD',
  'DdDddddddDdD',
  'DddDddddDddD',
  'DdddDddDdddD',
  'DddddDDddddD',
  'DddddDDddddD',
  'DdddDddDdddD',
  'DddDddddDddD',
  'DdDddddddDdD',
  'DddddddddddD',
  'DDDDDDDDDDDD',
];
const GRAVE = [
  '...uuuuuu...',
  '..uuuuuuuu..',
  '.uuUuuuuuu..',
  '.uuuuUUuuuu.',
  '.uuuUuuUuuu.',
  '.uuuuUUuuuu.',
  '.uuuuUuuuuu.',
  '.uuuuuuuuuu.',
  '.uUuuuuuuUu.',
  '.uuuuuuuuuu.',
  'uuuuuuuuuuuu',
  'uuuuuuuuuuuu',
];
const TOWER = [
  '...KKKK...',
  '..KKggKK..',
  '.KKgGPgKK.',
  '.KKggggKK.',
  '..KKggKK..',
  '...KKKK...',
  '..KK..KK..',
  '.KK....KK.',
  'KK......KK',
  'KK......KK',
];
const FLASH_A = [
  '...Y...',
  '.y.Y.y.',
  '..yYy..',
  'YYYwYYY',
  '..yYy..',
  '.y.Y.y.',
  '...Y...',
];
const FLASH_B = [
  '.......',
  '..y.y..',
  '...Y...',
  '.yYwYy.',
  '...Y...',
  '..y.y..',
  '.......',
];
const PORTRAIT = [
  '.hhhhhhhhhh.',
  'hhhhhhhhhhhh',
  'hhHHhhhhHHhh',
  'hhhhhhhhhhhh',
  'hhsssssssshh',
  'hsswesswessh',
  'hsseessee.sh',
  'pssmmssmmssp',
  'pssSssssSssp',
  '.ssssssssss.',
  '.kkkkkkkkkk.',
  'kkkbbkkbbkkk',
];
const HEART = [
  '.WW.WW.',
  'WppWppW',
  'WpppppW',
  '.WpppW.',
  '..WpW..',
  '...W...',
];

// ============================================================
// FONT — 3x5 pixels, uppercase.
// ============================================================

const GLYPHS = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110',
  E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101',
  I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111',
  M: '101111111101101', N: '110101101101101', O: '111101101101111', P: '110101110100100',
  Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101',
  Y: '101101010010010', Z: '111001010100111',
  0: '010101101101010', 1: '010110010010111', 2: '110001010100111', 3: '111001011001111',
  4: '101101111001001', 5: '111100110001110', 6: '011100111101111', 7: '111001010010010',
  8: '111101010101111', 9: '111101111001110',
  '!': '010010010000010', '?': '110001010000010', '.': '000000000000010', ',': '000000000010100',
  ':': '000010000010000', "'": '010010000000000', '-': '000000111000000', '+': '000010111010000',
  x: '000101010101000', '/': '001001010100100', '#': '101111111010000', '*': '010111010101000',
  '(': '010100100100010', ')': '010001001001010',
};

export function drawText(ctx, text, x, y, { scale = 1, color = '#efe7d7', align = 'left', outline = true, alpha = 1 } = {}) {
  text = String(text).toUpperCase();
  const wTotal = text.length * 4 * scale - scale;
  if (align === 'center') x -= Math.floor(wTotal / 2);
  if (align === 'right') x -= wTotal;
  ctx.save();
  if (alpha < 1) ctx.globalAlpha = alpha;
  const draw = (ox, oy, col) => {
    let cx = x + ox;
    ctx.fillStyle = col;
    for (const ch of text) {
      const bits = GLYPHS[ch] || (ch === ' ' ? null : GLYPHS['?']);
      if (bits) {
        for (let i = 0; i < 15; i++) {
          if (bits[i] === '1') ctx.fillRect(cx + (i % 3) * scale, y + oy + Math.floor(i / 3) * scale, scale, scale);
        }
      }
      cx += 4 * scale;
    }
  };
  if (outline) draw(scale, scale, PAL.o);
  draw(0, 0, color);
  ctx.restore();
  return wTotal;
}

export const textWidth = (text, scale = 1) => String(text).length * 4 * scale - scale;

// ============================================================
// BAKE EVERYTHING
// ============================================================

export function bakeAll() {
  const S = {};
  S.hero = {
    run: [heroFrame(HEAD_B, 1, LEGS_RUN_A, 13, 24), heroFrame(HEAD_A, 0, LEGS_RUN_B, 12, 23),
          heroFrame(HEAD_B, 1, LEGS_RUN_C, 13, 24), heroFrame(HEAD_A, 0, LEGS_RUN_D, 12, 23)],
    idle: [heroFrame(HEAD_A, 0, LEGS_IDLE), heroFrame(HEAD_B, 1, LEGS_IDLE)],
    jump: [heroFrame(HEAD_A, 0, LEGS_JUMP)],
  };
  S.zombies = {
    walker:  ZOMBIE_SKINS.map((remap) => [zFrame(ZBODY, ZLEGS_A, 18, 22, 15, remap), zFrame(ZBODY, ZLEGS_B, 18, 22, 15, remap)]),
    runner:  ZOMBIE_SKINS.map((remap) => [zFrame(RBODY, RLEGS_A, 18, 18, 13, remap), zFrame(RBODY, RLEGS_B, 18, 18, 13, remap)]),
    brute:   ZOMBIE_SKINS.map((remap) => [zFrame(BBODY, BLEGS_A, 26, 24, 16, remap), zFrame(BBODY, BLEGS_B, 26, 24, 16, remap)]),
    spitter: ZOMBIE_SKINS.map((remap) => [zFrame(SBODY_A, SLEGS, 18, 18, 13, remap), zFrame(SBODY_B, SLEGS, 18, 18, 13, remap)]),
  };
  S.boss = [zFrame(BBODY, BLEGS_A, 26, 24, 16, BOSS_SKIN), zFrame(BBODY, BLEGS_B, 26, 24, 16, BOSS_SKIN)];
  S.skull = [bake(SKULL_A), bake(SKULL_B)];
  S.onigiri = bake(ONIGIRI);
  S.coin = bake(COIN);
  S.crate = bake(CRATE);
  S.grave = bake(GRAVE);
  S.tower = bake(TOWER);
  S.flash = [bake(FLASH_A, { outline: false }), bake(FLASH_B, { outline: false })];
  S.portrait = bake(PORTRAIT);
  S.heart = bake(HEART);
  return S;
}

export function drawSheet(ctx, S, w, h) {
  ctx.fillStyle = '#2a1e3f';
  ctx.fillRect(0, 0, w, h);
  let x = 6;
  const row = (sprs, y, scale = 1) => {
    let cx = x;
    for (const s of sprs) {
      ctx.drawImage(s.img, cx, y, s.w * scale, s.h * scale);
      cx += s.w * scale + 6;
    }
  };
  row(S.hero.run, 6, 1.4);
  row(S.hero.idle.concat(S.hero.jump), 70, 1.4);
  row(S.zombies.walker.map((v) => v[0]).concat(S.zombies.runner.map((v) => v[0])), 130);
  row(S.zombies.spitter.map((v) => v[0]).concat([S.zombies.spitter[0][1]], S.boss), 175);
  row(S.zombies.brute[0].concat([S.tower, S.coin, S.onigiri, S.skull[0], S.flash[0], S.portrait, S.heart]), 220);
  drawText(ctx, 'SPRITE SHEET', 6, 256, { scale: 1 });
}
