// ============================================================
// ART — every sprite in the game is a little text grid below.
// Each character is one pixel; the legend is PAL. Edit a grid,
// refresh, and the game redraws. Outlines are added automatically.
// ============================================================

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

// Grid -> canvas texture. Adds a 1px ink outline around the silhouette,
// plus a pure-white twin used for hit flashes.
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
  const white = makeCanvas(c.width, c.height);
  const wx = white.getContext('2d');
  wx.drawImage(c, 0, 0);
  wx.globalCompositeOperation = 'source-in';
  wx.fillStyle = '#ffffff';
  wx.fillRect(0, 0, c.width, c.height);
  return { img: c, white, w: c.width, h: c.height, ax: Math.floor(c.width / 2), ay: c.height };
}

// Draw with a feet-bottom-center anchor (characters, props on the ground).
export function drawAnchored(ctx, spr, x, y, { flip = false, white = false, alpha = 1 } = {}) {
  const img = white ? spr.white : spr.img;
  ctx.save();
  if (alpha < 1) ctx.globalAlpha = alpha;
  if (flip) {
    ctx.translate(Math.round(x), Math.round(y - spr.ay));
    ctx.scale(-1, 1);
    ctx.drawImage(img, -spr.ax, 0);
  } else {
    ctx.drawImage(img, Math.round(x - spr.ax), Math.round(y - spr.ay));
  }
  ctx.restore();
}

export function blit(ctx, spr, x, y, alpha = 1) {
  if (alpha < 1) { ctx.save(); ctx.globalAlpha = alpha; }
  ctx.drawImage(spr.img, Math.round(x), Math.round(y));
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

// Leg poses (white knee socks + loafers).
const LEGS_RUN_A = [ // stride: front leg reaching, back leg pushing
  '.....WW....WWW........',
  '....WW......WW........',
  '....WW......WWW.......',
  '...VW........VW.......',
  '...WW........WWW......',
  '..fff.........fff.....',
  '..................    ',
];
const LEGS_RUN_B = [ // legs passing under the body
  '.......WWWWW..........',
  '.......WW.WW..........',
  '......VW..WW..........',
  '......WW..VW..........',
  '......WW...WW.........',
  '.....fff...fff........',
  '                      ',
];
const LEGS_RUN_C = [ // stride mirrored
  '.....WWW....WW........',
  '......WW....WW........',
  '.....WWW....WW........',
  '.....WV......VW.......',
  '....WWW......WW.......',
  '....fff......fff......',
  '                      ',
];
const LEGS_RUN_D = [ // passing, other knee up
  '.......WWWWW..........',
  '.......WW.WW..........',
  '.......WW.VW..........',
  '......VW..WW..........',
  '.....WW....WW.........',
  '....fff....fff........',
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

const heroFrame = (head, headDy, legs) =>
  bake(compose(22, 28, [[head, 0, headDy], [TORSO, 0, 11], [legs, 0, 21]]));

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
    run: [heroFrame(HEAD_A, 0, LEGS_RUN_A), heroFrame(HEAD_B, 1, LEGS_RUN_B),
          heroFrame(HEAD_A, 0, LEGS_RUN_C), heroFrame(HEAD_B, 1, LEGS_RUN_D)],
    idle: [heroFrame(HEAD_A, 0, LEGS_IDLE), heroFrame(HEAD_B, 1, LEGS_IDLE)],
    jump: [heroFrame(HEAD_A, 0, LEGS_JUMP)],
  };
  S.zombies = {
    walker: ZOMBIE_SKINS.map((remap) => [zFrame(ZBODY, ZLEGS_A, 18, 21, 14, remap), zFrame(ZBODY, ZLEGS_B, 18, 21, 14, remap)]),
    runner: ZOMBIE_SKINS.map((remap) => [zFrame(RBODY, RLEGS_A, 18, 17, 12, remap), zFrame(RBODY, RLEGS_B, 18, 17, 12, remap)]),
    brute:  ZOMBIE_SKINS.map((remap) => [zFrame(BBODY, BLEGS_A, 26, 23, 15, remap), zFrame(BBODY, BLEGS_B, 26, 23, 15, remap)]),
  };
  S.skull = [bake(SKULL_A), bake(SKULL_B)];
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
      ctx.save();
      ctx.translate(cx, y);
      ctx.scale(scale, scale);
      ctx.drawImage(s.img, 0, 0);
      ctx.restore();
      cx += s.w * scale + 6;
    }
  };
  row(S.hero.run, 8, 2);
  row(S.hero.idle.concat(S.hero.jump), 78, 2);
  row(S.zombies.walker.map((v) => v[0]), 148);
  row(S.zombies.runner.map((v) => v[0]), 148 + 0);
  row([S.zombies.walker[0][1], S.zombies.runner[0][0], S.zombies.runner[0][1]], 180);
  row(S.zombies.brute[0].concat([S.zombies.brute[1][0]]), 212);
  row(S.skull.concat([S.onigiri, S.crate, S.grave, S.flash[0], S.flash[1], S.portrait, S.heart]), 246);
  drawText(ctx, 'SPRITE SHEET', 6, 258, { scale: 1 });
}
