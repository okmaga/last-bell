// ============================================================
// ART — every sprite in the game is a little text grid below.
// Each character is one pixel; the legend is PAL. Edit a grid,
// refresh, and the game redraws. Outlines are added automatically,
// then every sprite is smoothed 4x with Scale2x so it renders
// crisp at the supersampled resolution.
// ============================================================

import { CFG } from './config.js';

export const PAL = {
  '.': null,
  o: '#120b1c', // auto-outline ink
  // Hana
  h: '#332647', H: '#4b3a6b', p: '#ff4f9a', P: '#c22d6e',
  s: '#ffd9b8', S: '#e0a583', e: '#1d1326', w: '#ffffff',
  k: '#221a2e', K: '#39304e', b: '#efe7d7',
  r: '#a32638', R: '#701a2b',
  W: '#f2eee2', V: '#c6bfae', f: '#3a2a22',
  g: '#6b6478', G: '#3a3448',
  // zombies
  z: '#93b06b', Z: '#66814a', q: '#8dff70',
  t: '#5d5378', T: '#433a58',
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

// Merge part grids (arrays of strings) into one char grid.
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

// Classic Scale2x: doubles pixel-art resolution while smoothing staircase
// diagonals, without blurring. Applied twice = 4x.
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

// Grid -> canvas texture. Adds a 1px ink outline around the silhouette,
// upscales 4x via Scale2x, plus a pure-white twin used for hit flashes.
// spr.w/spr.h are DISPLAY dimensions (logical px, already CHAR_SCALE big).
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

// Draw with a feet-bottom-center anchor (characters, props on the ground).
// `scale` multiplies the display size (bosses pass 2).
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
// HANA — built from parts so every animation frame stays in sync.
// Facing RIGHT; the game flips her when she runs left.
// ============================================================

// Head + twin-tails (tails trail behind her, pink tips). Two variants for bounce.
const HEAD_A = [
  '......hhhhhhhh........',
  '.....hhhhhhhhhh.......',
  '....hhHHHhhhhhhh......',
  '....hHHhhhhhhhhh......',
  '...hhhhhhhhhhhhhh.....',
  '..hhhhhhhhsssssss.....',
  '..hh.hhhhhsssswess....',
  '.hhh.hhhhhssssees.....',
  '.hpp.hhhhhssssees.....',
  '.hpp..hhhsssssss......',
  '..pp..hhhsssssss......',
  '.hh....hhsssss........',
  '.hh.......sss.........',
  '.hpp......sss.........',
  '.hpp..................',
  '..pp..................',
];
const HEAD_B = [
  '......hhhhhhhh........',
  '.....hhhhhhhhhh.......',
  '....hhHHHhhhhhhh......',
  '....hHHhhhhhhhhh......',
  '...hhhhhhhhhhhhhh.....',
  '..hhhhhhhhsssssss.....',
  '.hhh.hhhhhsssswess....',
  '.hhh.hhhhhssssees.....',
  '..hpphhhhhssssees.....',
  '..hpp.hhhsssssss......',
  '...pp.hhhsssssss......',
  '..hh...hhsssss........',
  '..hh......sss.........',
  '..hpp.....sss.........',
  '...pp.................',
  '...pp.................',
];

// Hoodie torso, skeleton ribcage print, arm out holding the blaster.
const TORSO = [
  '....KKkkkkkkkkk.......',
  '...KKkkkkkkkkkkkk.....',
  '...Kkbbbbbbbbkkkkss...',
  '....kkkkbbkkkkkkssgggg',
  '....kkbbbbbbbbkssgGpGG',
  '....kkkkkbbkkkkk..gg..',
  '....kkbbbbbbkkkk..gg..',
  '.....kkkkkkkkkk.......',
  '....rrRrrRrrRrr.......',
  '...rrRrrRrrRrrRr......',
];

// Leg poses (white knee socks + loafers). A real 4-frame sprint:
// contact (front foot planted, back leg folded up behind) -> flight
// (knee driving forward, both feet off the ground) -> contact with the
// other leg -> flight. Near leg is W, far leg is shaded V.
const LEGS_RUN_A = [ // contact: near leg planted ahead, far leg folded behind
  '........VV.WW.........',
  '....ffVVVV.WW.........',
  '.......VV...WW........',
  '.............WW.......',
  '.............WW.......',
  '.............WW.......',
  '............fff.......',
];
const LEGS_RUN_B = [ // flight: far knee drives forward, near leg trails
  '.......WW..VV.........',
  '......WW...VVV........',
  '.....WW.....VV........',
  '.....WW.....ff........',
  '....WW................',
  '....ff................',
  '                      ',
];
const LEGS_RUN_C = [ // contact: far leg planted ahead, near leg folded behind
  '........WW.VV.........',
  '....ffWWWW.VV.........',
  '.......WW...VV........',
  '.............VV.......',
  '.............VV.......',
  '.............VV.......',
  '............fff.......',
];
const LEGS_RUN_D = [ // flight: near knee drives forward, far leg trails
  '.......VV..WW.........',
  '......VV...WWW........',
  '.....VV.....WW........',
  '.....VV.....ff........',
  '....VV................',
  '....ff................',
  '                      ',
];
const LEGS_IDLE = [
  '.......WW..WW.........',
  '.......WW..WW.........',
  '.......VW..WV.........',
  '.......WW..WW.........',
  '.......WW..WW.........',
  '......fff..fff........',
  '                      ',
];
const LEGS_JUMP = [ // knees tucked mid-air
  '......WW....WW........',
  '.....VWW...WWV........',
  '....WWW...WWW.........',
  '...fff...fff..........',
  '                      ',
  '                      ',
  '                      ',
];

// torsoDy/legsDy give the run its bounce: body sits low on contact
// frames, lifts (with feet off the ground) on flight frames.
const heroFrame = (head, headDy, legs, torsoDy = 11, legsDy = 21) =>
  bake(compose(22, 28, [[head, 0, headDy], [TORSO, 0, torsoDy], [legs, 0, legsDy]]));

// The victory taunt: bent forward, head low on the left, skirt shaking
// high on the right, twin-tails dangling. Two frames = the wiggle.
const DANCE_A = [ // butt up
  '......................',
  '.............rrrrr....',
  '............rrrrrrr...',
  '...........rRrrRrrr...',
  '..........kkrrrrrr....',
  '.........kkkkrrrr.....',
  '....hhh.kkkkkk..WW....',
  '...hhhhhkkbbkk..WW....',
  '..hhHHhhkkbbkk..WW....',
  '..hhhhhhhkkkk...WW....',
  '..hsewsshkkkk...WW....',
  '..hssssshkkk....WW....',
  '..hhssss.ss.....WW....',
  '..hpp....ss.....VW....',
  '..hpp....ss.....WW....',
  '...pp....sss....WW....',
  '................WW....',
  '...............WW.....',
  '...............WW.....',
  '..............WW......',
  '.............fff......',
];
const DANCE_B = [ // butt down-left, tails swung — shake it
  '......................',
  '......................',
  '............rrrrr.....',
  '...........rrrrrrr....',
  '..........rRrrRrrr....',
  '.........kkrrrrrr.....',
  '........kkkkrrrr......',
  '....hhh.kkkkkk.WW.....',
  '...hhhhhkkbbkk.WW.....',
  '..hhHHhhkkbbkk.WW.....',
  '..hhhhhhhkkkk..WW.....',
  '..hsewsshkkkk..WW.....',
  '..hssssshkkk...WW.....',
  '..hhssss.ss....WW.....',
  '...hpp...ss....VW.....',
  '...hpp...ss....WW.....',
  '....pp...sss..WW......',
  '..............WW......',
  '..............WW......',
  '.............WW.......',
  '............fff.......',
];

// ============================================================
// ZOMBIES — hunched, glowing eyes, arms out front. Facing right.
// ============================================================

const ZBODY = [ // walker head + torso + reaching arms (18 wide)
  '......zzzzzz......',
  '.....zzzzzzzz.....',
  '.....zZzzzzzz.....',
  '.....zzzqzzzz.....',
  '.....zzzzzzqz.....',
  '......zzzzzz......',
  '.......zZZz.......',
  '.....tttttt.......',
  '....tttttttzzzzzz.',
  '....ttTtttzzzzzz..',
  '....tttttt..zz.zz.',
  '....tTttttzzzz....',
  '....tttttt..zzz.z.',
  '.....ttttt........',
  '.....tttt.........',
];
const ZLEGS_A = [
  '.....TT....TT.....',
  '.....zz....zz.....',
  '....zz.....zz.....',
  '....zz......zz....',
  '...zz.......zz....',
  '...ff........ff...',
];
const ZLEGS_B = [
  '......TT..TT......',
  '......zz..zz......',
  '......zz..zz......',
  '.....zz....zz.....',
  '.....zz....zz.....',
  '....ff.....ff.....',
];

const RBODY = [ // runner: leaning hard, jaw open (18 wide)
  '..................',
  '........zzzzzz....',
  '.......zzzzzzzz...',
  '.......zZzqzzzz...',
  '.......zzzzzzqz...',
  '........zzwwzz....',
  '.....t..zzzzz.....',
  '....ttttttt.......',
  '...ttttttttzzzzz..',
  '...tttTttzzzzz....',
  '...tttttt.zz.zzz..',
  '...ttttttzzz......',
  '....ttttt.........',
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

const SBODY_A = [ // spitter: pot-bellied, head tipped back (18 wide)
  '....zzzzz.........',
  '...zzzzzzz........',
  '...zZzqzzz........',
  '...zzzzqzz........',
  '....zwwzzz........',
  '.....zzzz.........',
  '...ttttttt........',
  '..ttttttttt.......',
  '..ttTttttttzz.....',
  '..tttttttttt......',
  '..tttTtttttt......',
  '...tttttttt.......',
  '....tttttt........',
];
const SBODY_B = [ // windup: jaw WIDE, cheeks puffed — goo incoming
  '...zzzzzz.........',
  '..zzzzzzzz........',
  '..zZzqzzzz........',
  '..zzzzzqzzz.......',
  '..zzwwwwzzz.......',
  '..zwwwwwzz........',
  '...zzzzzz.........',
  '..ttttttttt.......',
  '.tttttttttttz.....',
  '.ttTttttttttt.....',
  '.tttttTtttttt.....',
  '..ttttttttttt.....',
  '...tttttttt.......',
];
const SLEGS = [
  '.....TT....TT.....',
  '.....zz....zz.....',
  '.....zz....zz.....',
  '....zz......zz....',
  '...ff........ff...',
];

const PNC_A = [ // pouncer: coiled sprinter's crouch, claws down (18 wide)
  '..........zzzzzz..',
  '.........zzzzzzzz.',
  '.........zZzqzzzz.',
  '.........zzzzqzz..',
  '....tt....zwwzz...',
  '...tttt..zzzzz....',
  '..tttttttttzz.....',
  '..ttTtttttt.zz....',
  '..ttttttttt..zz...',
  '..zz..ttt....zz...',
  '.zz....zz....zz...',
  '.zz....zz...zz....',
  '.ff....ff...ff....',
];
const PNC_B = [ // mid-leap: stretched flat, claws out, legs trailing
  '...........zzzzzz.',
  '..........zzzzzzzz',
  '..........zZzqzzzz',
  '....tt....zzzzqzz.',
  '..tttttttttzwwzz..',
  '.ttttTttttttzzz...',
  '.zz..tttt...zz.zz.',
  'zz....zz.....zz...',
];

const HBODY_A = [ // hurler: tall and thin, bone held at its side (18 wide)
  '.....zzzzzz.......',
  '....zzzzzzzz......',
  '....zZzqzzzz......',
  '....zzzzqzzz......',
  '.....zzzzzz.......',
  '......zZZz........',
  '....tttttt.zz.....',
  '...ttttttt..zz....',
  '...ttTtttt...zz...',
  '...ttttttt...zzbb.',
  '...tTttttt....bb..',
  '...ttttttt....bb..',
  '....tttttt........',
  '....tttttt........',
  '....tttttt........',
  '.....tttt.........',
  '.....tttt.........',
];
const HBODY_B = [ // windup: bone raised overhead — incoming!
  '.........bb..bb...',
  '.........bbbbbb...',
  '.........bb..bb...',
  '...........zz.....',
  '.....zzzzzzzz.....',
  '....zzzzzzzzz.....',
  '....zZzqzzzzz.....',
  '....zzwwzzzz......',
  '.....zzzzzz.......',
  '....tttttt........',
  '...tttttttt.......',
  '...ttTttttt.......',
  '...tttttttt.......',
  '...tTtttttt.......',
  '....tttttt........',
  '....tttttt........',
  '.....tttt.........',
];
const HLEGS = [
  '.....TT...TT......',
  '.....zz...zz......',
  '....zz.....zz.....',
  '....zz.....zz.....',
  '....ff.....ff.....',
];

const BBODY = [ // brute: a wall of zombie (26 wide)
  '.........zzzzzzz..........',
  '........zzzzzzzzz.........',
  '........zZzzqzzzz.........',
  '........zzzzzzzqz.........',
  '.....zzzzzzzzzzzz.........',
  '...zzzzzzzzzzzzzzzzz......',
  '..zzzzzztttttttzzzzzz.....',
  '..zzzz.ttttttttt.zzzzz....',
  '.zzzz..ttTttttt...zzzzz...',
  '.zzzz..tttttttt...zzzzz...',
  '.zzz...tttttttt....zzzz...',
  '.zzz...tTtttttt....zzz....',
  '.zz....ttttttttt...zzz....',
  '.zz....ttttttttt....zz....',
  '.......tttttttt...........',
  '........tttttt............',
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

// Palette swaps so hordes don't look like clones.
export const ZOMBIE_SKINS = [
  {},
  { z: '#b3a55e', Z: '#8a7d42', t: '#6b4a4a', T: '#4d3333' },
  { z: '#7ba8a2', Z: '#567d78', t: '#4f5d82', T: '#38425e' },
];

// THE PRINCIPAL: brute frames in a blood-red suit, angry eyes.
const BOSS_SKIN = { t: '#7a1f2e', T: '#511420', q: '#ff5050', z: '#86a361', Z: '#5d7a43' };

// ============================================================
// PROPS & FX
// ============================================================

const SKULL_A = [ // ult projectile — it chomps as it flies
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
const DECOY = [ // training-dummy zombie: painted face on a wooden post
  '....zzzzzzz.....',
  '...zzzzzzzzz....',
  '...zezzzzzez....',
  '...zzezzzezz....',
  '...zzzwwwwzz....',
  '....zzzzzzz.....',
  '.ddDDddddDDdd...',
  '......DDd.......',
  '......DDd.......',
  '....ddDDddd.....',
  '......DDd.......',
  '......DDd.......',
  '......DDd.......',
  '.....dDDdd......',
];
const BONE_A = [ // hurler projectile — spins as it flies
  'bb...bb',
  '.bbbbb.',
  'bb...bb',
];
const BONE_B = [
  'b.b',
  'bbb',
  '.b.',
  '.b.',
  '.b.',
  'bbb',
  'b.b',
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
const PORTRAIT = [ // HUD face chip (facing the camera)
  '.hhhhhhhhhh.',
  'hhhhhhhhhhhh',
  'hhHHhhhhHHhh',
  'hhhhhhhhhhhh',
  'hhsssssssshh',
  'hsswesswessh',
  'hsseessee.sh',
  'pssssssssssp',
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
// FONT — 3x5 pixels, uppercase. Used for every word in the game.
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
    run: [heroFrame(HEAD_B, 1, LEGS_RUN_A, 12, 21), heroFrame(HEAD_A, 0, LEGS_RUN_B, 11, 20),
          heroFrame(HEAD_B, 1, LEGS_RUN_C, 12, 21), heroFrame(HEAD_A, 0, LEGS_RUN_D, 11, 20)],
    idle: [heroFrame(HEAD_A, 0, LEGS_IDLE), heroFrame(HEAD_B, 1, LEGS_IDLE)],
    jump: [heroFrame(HEAD_A, 0, LEGS_JUMP)],
    dance: [bake(DANCE_A), bake(DANCE_B)],
  };
  S.zombies = {
    walker:  ZOMBIE_SKINS.map((remap) => [zFrame(ZBODY, ZLEGS_A, 18, 21, 14, remap), zFrame(ZBODY, ZLEGS_B, 18, 21, 14, remap)]),
    runner:  ZOMBIE_SKINS.map((remap) => [zFrame(RBODY, RLEGS_A, 18, 17, 12, remap), zFrame(RBODY, RLEGS_B, 18, 17, 12, remap)]),
    brute:   ZOMBIE_SKINS.map((remap) => [zFrame(BBODY, BLEGS_A, 26, 23, 15, remap), zFrame(BBODY, BLEGS_B, 26, 23, 15, remap)]),
    spitter: ZOMBIE_SKINS.map((remap) => [zFrame(SBODY_A, SLEGS, 18, 17, 12, remap), zFrame(SBODY_B, SLEGS, 18, 17, 12, remap)]),
    pouncer: ZOMBIE_SKINS.map((remap) => [bake(PNC_A, { remap }), bake(PNC_B, { remap })]),
    hurler:  ZOMBIE_SKINS.map((remap) => [zFrame(HBODY_A, HLEGS, 18, 22, 17, remap), zFrame(HBODY_B, HLEGS, 18, 22, 17, remap)]),
  };
  S.boss = [zFrame(BBODY, BLEGS_A, 26, 23, 15, BOSS_SKIN), zFrame(BBODY, BLEGS_B, 26, 23, 15, BOSS_SKIN)];
  S.skull = [bake(SKULL_A), bake(SKULL_B)];
  S.bone = [bake(BONE_A), bake(BONE_B)];
  S.decoy = bake(DECOY);
  S.onigiri = bake(ONIGIRI);
  S.crate = bake(CRATE);
  S.grave = bake(GRAVE);
  S.flash = [bake(FLASH_A, { outline: false }), bake(FLASH_B, { outline: false })];
  S.portrait = bake(PORTRAIT);
  S.heart = bake(HEART);
  return S;
}

// Debug: draw every baked sprite on one sheet (open console: LB.sheet()).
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
  row(S.hero.run, 6, 1.5);
  row(S.hero.idle.concat(S.hero.jump, S.hero.dance, [S.decoy]), 66, 1.5);
  row(S.zombies.walker.map((v) => v[0]).concat(S.zombies.runner.map((v) => v[0])), 126);
  row(S.zombies.spitter.map((v) => v[0]).concat([S.zombies.spitter[0][1]], S.zombies.pouncer.map((v) => v[0]), [S.zombies.pouncer[0][1]]), 168);
  row(S.zombies.hurler.map((v) => v[0]).concat([S.zombies.hurler[0][1]], S.boss, S.bone), 210);
  row(S.zombies.brute[0].concat([S.zombies.brute[1][0], S.skull[0], S.skull[1], S.onigiri, S.crate, S.grave, S.flash[0], S.portrait, S.heart]), 246);
  drawText(ctx, 'SPRITE SHEET', 6, 256, { scale: 1 });
}
