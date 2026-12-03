#!/usr/bin/env node
// Draws the site's little 1990s-style animated GIFs as pixel art and writes them to src/static/img/.
// No dependencies: includes a minimal GIF89a encoder. Run once with: npm run make-gifs
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, '..', 'static', 'img');

// ---------- palette (index 0 is transparent) ----------
const PALETTE = [
  [255, 255, 255], // 0 transparent
  [0, 0, 0],       // 1 black
  [255, 255, 255], // 2 white
  [255, 0, 0],     // 3 red
  [255, 128, 0],   // 4 orange
  [255, 255, 0],   // 5 yellow
  [0, 192, 0],     // 6 green
  [0, 0, 255],     // 7 blue
  [255, 0, 255],   // 8 magenta
  [0, 255, 255],   // 9 cyan
  [128, 128, 128], // 10 grey
  [0, 0, 128],     // 11 navy
  [208, 208, 208], // 12 light grey
  [96, 96, 96],    // 13 dark grey
  [0, 0, 0], [0, 0, 0],
];

// ---------- minimal GIF89a encoder ----------
function lzw(pixels, minCodeSize) {
  const clear = 1 << minCodeSize, eoi = clear + 1;
  let codeSize = minCodeSize + 1, next = eoi + 1, table = new Map();
  const out = [];
  let cur = 0, nbits = 0;
  const emit = (code) => {
    cur |= code << nbits; nbits += codeSize;
    while (nbits >= 8) { out.push(cur & 255); cur >>>= 8; nbits -= 8; }
  };
  emit(clear);
  let prefix = pixels[0];
  for (let i = 1; i < pixels.length; i++) {
    const k = pixels[i], key = (prefix << 8) | k;
    if (table.has(key)) { prefix = table.get(key); continue; }
    emit(prefix);
    if (next === 4096) {
      emit(clear); next = eoi + 1; codeSize = minCodeSize + 1; table = new Map();
    } else {
      if (next >= (1 << codeSize)) codeSize++;
      table.set(key, next++);
    }
    prefix = k;
  }
  emit(prefix);
  emit(eoi);
  if (nbits > 0) out.push(cur & 255);
  return out;
}

function gif(w, h, frames, delayCs) {
  const b = [];
  const u16 = (n) => b.push(n & 255, (n >> 8) & 255);
  b.push(...Buffer.from('GIF89a'));
  u16(w); u16(h);
  b.push(0xf3, 0, 0); // global colour table, 16 colours
  PALETTE.forEach((c) => b.push(...c));
  if (frames.length > 1) { // loop forever
    b.push(0x21, 0xff, 0x0b, ...Buffer.from('NETSCAPE2.0'), 0x03, 0x01, 0, 0, 0);
  }
  for (const px of frames) {
    b.push(0x21, 0xf9, 0x04, (2 << 2) | 1); u16(delayCs); b.push(0, 0); // restore to background, index 0 transparent
    b.push(0x2c); u16(0); u16(0); u16(w); u16(h); b.push(0);
    b.push(4); // LZW minimum code size for 16 colours
    const data = lzw(px, 4);
    for (let i = 0; i < data.length; i += 255) { const chunk = data.slice(i, i + 255); b.push(chunk.length, ...chunk); }
    b.push(0);
  }
  b.push(0x3b);
  return Buffer.from(b);
}

function canvas(w, h) {
  const px = new Array(w * h).fill(0);
  return {
    px,
    set(x, y, c) { if (x >= 0 && y >= 0 && x < w && y < h) px[y * w + x] = c; },
    rect(x, y, rw, rh, c) { for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) this.set(x + i, y + j, c); },
  };
}

// ---------- tumbling dice: an old clip-art style 3D cube (front, top and right faces) ----------
// Front face 18x18 at (x0, y0+6); the top and right faces recede up-right by 6 pixels.
const GRID = [0.2, 0.5, 0.8];
const PIPS = {
  1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]],
  5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
};
function dieFrame([front, top, right], dy) {
  const c = canvas(32, 32);
  const x0 = 3, y0 = 3 + dy, W = 18, D = 7;
  const fy = y0 + D; // front face top edge
  // top face (light grey), right face (dark grey, dithered), front face (white)
  for (let k = 0; k <= D; k++) for (let x = x0 + k; x <= x0 + W + k; x++) c.set(x, fy - k, 12);
  for (let k = 0; k <= D; k++) for (let y = fy - k; y <= fy + W - k; y++) c.set(x0 + W + k, y, (k + y) % 2 ? 10 : 13);
  c.rect(x0, fy, W + 1, W + 1, 2);
  // pips
  PIPS[front].forEach(([i, j]) => c.rect(x0 + Math.round(GRID[i] * W) - 1, fy + Math.round(GRID[j] * W) - 1, 3, 3, 1));
  PIPS[top].forEach(([i, j]) => { const v = 1 - GRID[j]; c.rect(x0 + Math.round(GRID[i] * W + v * D) - 1, fy - Math.round(v * D), 2, 1, 1); });
  PIPS[right].forEach(([i, j]) => { const v = GRID[i]; c.rect(x0 + W + Math.round(v * D), fy - Math.round(v * D) + Math.round(GRID[j] * W) - 1, 1, 2, 1); });
  // black outline
  for (let x = x0; x <= x0 + W; x++) { c.set(x, fy, 1); c.set(x, fy + W, 1); c.set(x + D, fy - D, 1); }
  for (let y = fy; y <= fy + W; y++) { c.set(x0, y, 1); c.set(x0 + W, y, 1); c.set(x0 + W + D, y - D, 1); }
  for (let k = 0; k <= D; k++) { c.set(x0 + k, fy - k, 1); c.set(x0 + W + k, fy - k, 1); c.set(x0 + W + k, fy + W - k, 1); }
  return c.px;
}

const poses = [[1, 2, 3], [5, 1, 3], [6, 5, 3], [2, 6, 3], [3, 2, 6], [4, 1, 5]];
const bounce = [0, -2, -3, -2, 0, -1];

// ---------- black arrow pointing right, sliding along ----------
function arrowFrame(colour, dx) {
  const c = canvas(24, 16);
  for (let y = 0; y < 16; y++) {
    const half = Math.abs(y - 7.5);
    if (half < 3) c.rect(1 + dx, y, 12, 1, colour);          // shaft
    const tip = 22 - Math.round(half * 1.25) + dx - 3;
    for (let x = 12 + dx; x <= tip; x++) c.set(x, y, colour); // head
  }
  return c.px;
}

// ---------- favicon: a yellow question mark on a navy square, like the header banner ----------
function faviconFrame() {
  const c = canvas(16, 16);
  c.rect(0, 0, 16, 16, 11);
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
  Q.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '#') c.set(4 + x, 3 + y, 5); }));
  return c.px;
}

fs.mkdirSync(OUT, { recursive: true });
const files = {
  'dice.gif': gif(32, 32, poses.map((p, i) => dieFrame(p, bounce[i])), 14),
  'dice-still.gif': gif(32, 32, [dieFrame(poses[0], 0)], 0),
  'arrow.gif': gif(24, 16, [0, 2, 3, 2].map((dx) => arrowFrame(1, dx)), 18),
  'favicon.gif': gif(16, 16, [faviconFrame()], 0),
};
for (const [name, buf] of Object.entries(files)) {
  fs.writeFileSync(path.join(OUT, name), buf);
  console.log(`wrote src/static/img/${name} (${buf.length} bytes)`);
}
