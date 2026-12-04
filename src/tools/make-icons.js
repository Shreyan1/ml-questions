#!/usr/bin/env node
// Draws the site icons as pixel art, in the same Windows 95 style as the page: a navy screen with the
// yellow question mark of the header, set into a raised grey bevel like the page's buttons and table headers.
// Writes, with no dependencies (its own PNG and ICO encoders):
//   src/static/img/favicon.ico           16, 32 and 48 px, for browsers and bookmarks
//   src/static/img/favicon-32.png        for browsers that prefer PNG
//   src/static/img/apple-touch-icon.png  180 px, for phone home screens
// Usage: npm run make-icons   (only needed if you change the pixel art below)
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const OUT = path.join(__dirname, '..', 'static', 'img');

// Palette: the page's own colours (style.css).
const C = {
  white: [255, 255, 255], light: [223, 223, 223], face: [192, 192, 192], shadow: [128, 128, 128], black: [0, 0, 0],
  navy: [0, 0, 128], gold: [255, 204, 0], goldDark: [160, 120, 0],
};

// The question mark from the old 16 px favicon, 7 × 10.
const Q = [
  '.#####.',
  '##...##',
  '##...##',
  '.....##',
  '....##.',
  '...##..',
  '...##..',
  '.......',
  '...##..',
  '...##..',
];

function canvas(n, fill) {
  const px = Array.from({ length: n * n }, () => fill);
  return { n, px, set(x, y, c) { if (x >= 0 && y >= 0 && x < n && y < n) px[y * n + x] = c; }, get(x, y) { return px[y * n + x]; } };
}

// Win95 raised bevel, two pixels deep: white then light grey top-left, black then dark grey bottom-right.
function bevel(c) {
  const n = c.n;
  for (let i = 0; i < n; i++) {
    c.set(i, 0, C.white); c.set(0, i, C.white);
    c.set(i, n - 1, C.black); c.set(n - 1, i, C.black);
  }
  for (let i = 1; i < n - 1; i++) {
    c.set(i, 1, C.light); c.set(1, i, C.light);
    c.set(i, n - 2, C.shadow); c.set(n - 2, i, C.shadow);
  }
}

function glyph(c, x0, y0, scale, shade) {
  const on = (x, y) => Q[y] && Q[y][x] === '#';
  Q.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch !== '#') return;
    for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) c.set(x0 + x * scale + dx, y0 + y * scale + dy, C.gold);
    // a one-pixel darker edge on the right and bottom of each stroke, for a 1990s clip-art look
    if (shade) {
      if (!on(x + 1, y)) for (let dy = 0; dy < scale; dy++) c.set(x0 + (x + 1) * scale, y0 + y * scale + dy, C.goldDark);
      if (!on(x, y + 1)) for (let dx = 0; dx <= scale; dx++) c.set(x0 + x * scale + dx, y0 + (y + 1) * scale, C.goldDark);
    }
  }));
}

// 16 px: a black outline (so the edge shows on white and on dark tab bars) with a one-pixel highlight and
// shadow inside it, round the navy screen; the question mark stays as large as possible.
function icon16() {
  const c = canvas(16, C.navy);
  for (let i = 0; i < 16; i++) { c.set(i, 0, C.black); c.set(0, i, C.black); c.set(i, 15, C.black); c.set(15, i, C.black); }
  for (let i = 1; i < 15; i++) { c.set(i, 1, C.white); c.set(1, i, C.white); c.set(i, 14, C.shadow); c.set(14, i, C.shadow); }
  glyph(c, 4, 3, 1, false);
  return c;
}

// 32 px: two-pixel bevel, a grey face, a sunken navy screen and a shaded question mark.
function icon32() {
  const c = canvas(32, C.face);
  bevel(c);
  for (let y = 4; y < 28; y++) for (let x = 4; x < 28; x++) c.set(x, y, C.navy);
  for (let i = 3; i < 29; i++) { c.set(i, 3, C.shadow); c.set(3, i, C.shadow); c.set(i, 28, C.white); c.set(28, i, C.white); }
  glyph(c, 9, 6, 2, true);
  return c;
}

function scaleUp(c, k, pad = 0, padColour = C.face) {
  const n = c.n * k + pad * 2;
  const out = canvas(n, padColour);
  for (let y = 0; y < c.n; y++) for (let x = 0; x < c.n; x++) {
    const col = c.get(x, y);
    for (let dy = 0; dy < k; dy++) for (let dx = 0; dx < k; dx++) out.set(pad + x * k + dx, pad + y * k + dy, col);
  }
  return out;
}

// ---- PNG and ICO encoders ----
const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function crc32(buf) { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(c) {
  const n = c.n;
  const raw = Buffer.alloc(n * (n * 3 + 1));
  for (let y = 0; y < n; y++) {
    raw[y * (n * 3 + 1)] = 0;
    for (let x = 0; x < n; x++) c.get(x, y).forEach((v, i) => { raw[y * (n * 3 + 1) + 1 + x * 3 + i] = v; });
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(n, 0); ihdr.writeUInt32BE(n, 4); ihdr[8] = 8; ihdr[9] = 2; // 8-bit RGB
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
// ICO with PNG images inside (supported by every current browser and by Windows since Vista).
function ico(images) {
  const head = Buffer.alloc(6); head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(images.length, 4);
  let offset = 6 + 16 * images.length;
  const dir = images.map(({ size, data }) => {
    const e = Buffer.alloc(16);
    e[0] = size % 256; e[1] = size % 256; e.writeUInt16LE(1, 4); e.writeUInt16LE(32, 6);
    e.writeUInt32LE(data.length, 8); e.writeUInt32LE(offset, 12);
    offset += data.length;
    return e;
  });
  return Buffer.concat([head, ...dir, ...images.map((i) => i.data)]);
}

const i16 = icon16(), i32 = icon32();
const files = {
  'favicon.ico': ico([{ size: 16, data: png(i16) }, { size: 32, data: png(i32) }, { size: 48, data: png(scaleUp(i16, 3)) }]),
  'favicon-32.png': png(i32),
  'apple-touch-icon.png': png(scaleUp(i32, 5, 10)),   // 32 × 5 + 2 × 10 = 180
};
fs.mkdirSync(OUT, { recursive: true });
for (const [name, buf] of Object.entries(files)) {
  fs.writeFileSync(path.join(OUT, name), buf);
  console.log(`wrote src/static/img/${name} (${buf.length} bytes)`);
}
