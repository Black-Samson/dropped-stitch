// Turns words into stitches and back.
// 8 yarn colours means each stitch holds 3 bits. Reed-Solomon repair bytes
// let a sweater survive some wrong stitches; a checksum catches the rest.

export const YARN = [
  [214, 31, 44], [255, 201, 23], [0, 122, 82], [245, 240, 225],
  [28, 52, 138], [255, 112, 178], [62, 196, 214], [92, 36, 20],
];
export const COLS = 64;
export const ROWS = 72;
export const NECK = { from: 23, to: 41, depth: 7 }; // stitches left out for the neckline
const MAGIC = [0x44, 0x53, 1]; // "DS", version 1
const BLOCKS = 4;
const REPAIR = 64; // repair bytes per block: fixes up to 32 wrong bytes in each

// ---- finite field arithmetic for Reed-Solomon ----
const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
const inv = (a) => EXP[255 - LOG[a]];
const evalPoly = (p, x) => p.reduce((y, c) => mul(y, x) ^ c, 0); // highest power first

let GEN = [1];
for (let i = 0; i < REPAIR; i++) {
  const next = new Array(GEN.length + 1).fill(0);
  GEN.forEach((c, j) => { next[j] ^= c; next[j + 1] ^= mul(c, EXP[i]); });
  GEN = next;
}

function addRepair(data) {
  const out = new Uint8Array(data.length + REPAIR);
  out.set(data);
  for (let i = 0; i < data.length; i++) {
    const f = out[i];
    if (f) for (let j = 1; j < GEN.length; j++) out[i + j] ^= mul(GEN[j], f);
  }
  out.set(data);
  return out;
}

function repair(block) {
  const n = block.length;
  const syn = Array.from({ length: REPAIR }, (_, i) => evalPoly([...block], EXP[i]));
  if (syn.every((s) => s === 0)) return { block, fixed: 0 };
  // Berlekamp-Massey finds where the errors are (lowest power first here)
  let C = [1], B = [1], L = 0, m = 1, b = 1;
  for (let i = 0; i < REPAIR; i++) {
    let d = syn[i];
    for (let j = 1; j <= L; j++) d ^= mul(C[j] || 0, syn[i - j]);
    if (!d) { m++; continue; }
    const T = C.slice(), k = mul(d, inv(b));
    while (C.length < B.length + m) C.push(0);
    B.forEach((c, j) => { C[j + m] ^= mul(k, c); });
    if (2 * L <= i) { L = i + 1 - L; B = T; b = d; m = 1; } else m++;
  }
  while (C.length > 1 && C[C.length - 1] === 0) C.pop();
  if (L > REPAIR / 2 || C.length - 1 !== L) throw new Error('unreadable');
  const where = [];
  for (let p = 0; p < n; p++) if (evalPoly([...C].reverse(), EXP[(255 - p) % 255]) === 0) where.push(p);
  if (where.length !== L) throw new Error('unreadable');
  // Forney works out what each wrong byte should have been
  const omega = new Array(REPAIR).fill(0);
  for (let i = 0; i < REPAIR; i++) for (let j = 0; j <= i && j < C.length; j++) omega[i] ^= mul(C[j], syn[i - j]);
  const fixed = Uint8Array.from(block);
  for (const p of where) {
    const xi = EXP[(255 - p) % 255];
    let slope = 0;
    for (let j = 1; j < C.length; j += 2) slope ^= mul(C[j], evalPoly([1, ...new Array(j - 1).fill(0)], xi));
    if (!slope) throw new Error('unreadable');
    fixed[n - 1 - p] ^= mul(EXP[p % 255], mul(evalPoly([...omega].reverse(), xi), inv(slope)));
  }
  return { block: fixed, fixed: where.length };
}

function crc32(bytes) {
  let c = ~0;
  for (const v of bytes) { c ^= v; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); }
  return ~c >>> 0;
}

// ---- layout ----
export const isGap = (col, row) => {
  if (row < 6 && Math.abs(col - (COLS - 1) / 2) > 26 + row) return true; // sloped shoulders
  const mid = (NECK.from + NECK.to - 1) / 2, half = (NECK.to - NECK.from) / 2;
  const x = (col - mid) / half;
  return Math.abs(x) <= 1 && row < NECK.depth * Math.sqrt(1 - x * x);
};

// Decorative stitches. They carry no words, so they are skipped when reading.
const DEER = [
  'b..b..........b..b', 'b..b..........b..b', 'bb.b.b......b.b.bb', '.bbb.b......b.bbb.',
  '...bbb......bbb...', '.....bb....bb.....', '.p...bbbbbbbb...p.', '.ppbbbbbbbbbbbbpp.',
  '..pbbbwwbbwwbbbp..', '....bbwkbbkwbb....', '....bbwkbbkwbb....', '.....bbbbbbbb.....',
  '.....bwwrrwwb.....', '.....wwrrrrww.....', '.....wwwrrwww.....', '......wwwwww......',
];
const INK = { r: 0, y: 1, g: 2, w: 3, k: 4, p: 5, '.': 6, b: 7 };
export const motif = (c, r) => {
  if (r >= 12 && r < 18) { const z = Math.abs((c % 8) - 4) + 12; return r === z ? 0 : r === z + 1 ? 3 : 2; }
  if (r >= 60 && r < 67) { const k = r - 60, x = Math.abs((c % 8) - 3.5); return k < 6 && x < 0.6 + k * 0.6 ? 2 : k === 6 ? 0 : 3; }
  if (r >= 22 && r < 54 && c >= 14 && c < 50) return INK[DEER[(r - 22) >> 1][(c - 14) >> 1]];
  return -1;
};
export const CELLS = [];
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (!isGap(c, r) && motif(c, r) < 0) CELLS.push([c, r]);
const TOTAL = Math.floor((CELLS.length * 3) / 8);
const BLOCK = Math.min(255, Math.floor(TOTAL / BLOCKS));
const DATA = (BLOCK - REPAIR) * BLOCKS;
export const CAPACITY = DATA - 9; // bytes of text a sweater can hold

// Scatter the pattern so it looks like loud knitting, not stripes of zeros.
function* noise() { let s = 0x5eedface; for (;;) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; yield s & 255; } }

/** Text to a list of yarn numbers, one per stitch. */
export function knit(text) {
  const body = new TextEncoder().encode(text);
  if (body.length > CAPACITY) throw new RangeError('too long');
  const data = new Uint8Array(DATA);
  const crc = crc32(body);
  data.set([...MAGIC, body.length >> 8, body.length & 255, crc >>> 24, (crc >>> 16) & 255, (crc >>> 8) & 255, crc & 255]);
  data.set(body, 9);
  const size = DATA / BLOCKS, all = new Uint8Array(BLOCK * BLOCKS);
  for (let b = 0; b < BLOCKS; b++) addRepair(data.subarray(b * size, (b + 1) * size)).forEach((v, i) => { all[i * BLOCKS + b] = v; });
  const rnd = noise();
  for (let i = 0; i < all.length; i++) all[i] ^= rnd.next().value;
  return CELLS.map((_, i) => {
    let v = 0;
    for (let k = 0; k < 3; k++) { const bit = i * 3 + k; v = (v << 1) | (((all[bit >> 3] ?? 0) >> (7 - (bit & 7))) & 1); }
    return v;
  });
}

/** Yarn numbers back to text. Throws if the sweater is too damaged. */
export function unravel(stitches) {
  const all = new Uint8Array(BLOCK * BLOCKS);
  stitches.forEach((v, i) => { for (let k = 0; k < 3; k++) { const bit = i * 3 + k; if (bit >> 3 < all.length) all[bit >> 3] |= ((v >> (2 - k)) & 1) << (7 - (bit & 7)); } });
  const rnd = noise();
  for (let i = 0; i < all.length; i++) all[i] ^= rnd.next().value;
  const size = DATA / BLOCKS, data = new Uint8Array(DATA);
  let repaired = 0;
  for (let b = 0; b < BLOCKS; b++) {
    const r = repair(Uint8Array.from({ length: BLOCK }, (_, i) => all[i * BLOCKS + b]));
    data.set(r.block.subarray(0, size), b * size);
    repaired += r.fixed;
  }
  if (MAGIC.some((m, i) => data[i] !== m)) throw new Error('not a sweater');
  const len = (data[3] << 8) | data[4], body = data.subarray(9, 9 + len);
  const crc = ((data[5] << 24) | (data[6] << 16) | (data[7] << 8) | data[8]) >>> 0;
  if (len > CAPACITY || crc32(body) !== crc) throw new Error('unreadable');
  return { text: new TextDecoder().decode(body), repaired };
}

export const nearestYarn = (r, g, b) => {
  let best = 0, score = Infinity;
  YARN.forEach((y, i) => { const d = (y[0] - r) ** 2 + (y[1] - g) ** 2 + (y[2] - b) ** 2; if (d < score) { score = d; best = i; } });
  return best;
};
