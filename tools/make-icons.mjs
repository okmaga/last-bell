// Generates the PWA icons (no dependencies — hand-rolled PNG encoder).
// Run: node tools/make-icons.mjs
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// ---- tiny PNG writer ----
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
};
function encodePNG(w, h, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0; // filter: none
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---- icon artwork: skull on a hoodie-purple field, pink glow eyes ----
const PAL = {
  '.': [26, 18, 40, 255],   // background
  '_': [20, 13, 31, 255],   // background shadow ring
  b: [239, 231, 215, 255],  // bone
  B: [214, 202, 178, 255],  // bone shade
  p: [255, 79, 154, 255],   // pink glow
  o: [18, 11, 28, 255],     // ink
};
const ICON = [
  '................',
  '...._______.....',
  '...._ooooo_.....',
  '...obbbbbbbo....',
  '..obbbbbbbbbo...',
  '..obbbbbbbbbo...',
  '..obbbbbbbbbo...',
  '..obppbbbppbo...',
  '..obppbbbppbo...',
  '..obbbbobbbbo...',
  '...obbbobbbo....',
  '...obbbbbbbo....',
  '....obobobo.....',
  '.....ooooo......',
  '................',
  '................',
];

function render(size) {
  const grid = 16;
  const cell = Math.floor(size / grid);
  const off = Math.floor((size - cell * grid) / 2);
  const rgba = Buffer.alloc(size * size * 4);
  const put = (x, y, [r, g, b, a]) => {
    const i = (y * size + x) * 4;
    rgba[i] = r; rgba[i + 1] = g; rgba[i + 2] = b; rgba[i + 3] = a;
  };
  const bg = PAL['.'];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) put(x, y, bg);
  for (let gy = 0; gy < grid; gy++) {
    for (let gx = 0; gx < grid; gx++) {
      const col = PAL[ICON[gy][gx]] || bg;
      for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) {
        put(off + gx * cell + x, off + gy * cell + y, col);
      }
    }
  }
  return encodePNG(size, size, rgba);
}

mkdirSync(join(root, 'icons'), { recursive: true });
writeFileSync(join(root, 'icons', 'icon-512.png'), render(512));
writeFileSync(join(root, 'icons', 'icon-192.png'), render(192));
writeFileSync(join(root, 'icons', 'apple-touch-icon.png'), render(180));
console.log('icons written: 512, 192, 180');
