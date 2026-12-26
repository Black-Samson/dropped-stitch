// Draws the sweater picture and reads stitches back out of a picture.
import { YARN, COLS, ROWS, CELLS, isGap, nearestYarn } from './codec.js';
import { styleOf } from './style-of.js';

export const W = 1400, H = 1000;
const X = 316, Y = 120, SW = 12, SH = 11; // where the body starts, and one stitch's size
const PAPER = '#ffc917';
const shade = (c, f) => `rgb(${c.map((v) => Math.round(v * f)).join(',')})`;

function stitch(g, x, y, yarn) {
  const c = YARN[yarn], w = SW, h = SH, m = w / 2;
  g.fillStyle = shade(c, 0.74);
  g.fillRect(x, y, w + 0.6, h + 0.6);
  g.fillStyle = shade(c, 1);
  g.beginPath(); // left leg of the V
  g.moveTo(x + 0.6, y - 2); g.lineTo(x + m - 0.4, y + h * 0.5); g.lineTo(x + m - 0.4, y + h + 1); g.lineTo(x + 0.6, y + h * 0.55); g.fill();
  g.beginPath(); // right leg
  g.moveTo(x + w - 0.6, y - 2); g.lineTo(x + m + 0.4, y + h * 0.5); g.lineTo(x + m + 0.4, y + h + 1); g.lineTo(x + w - 0.6, y + h * 0.55); g.fill();
}

function rib(g, x, y, w, h, a, b) {
  for (let i = 0; i < w; i += 16) {
    g.fillStyle = shade(YARN[(i / 16) % 2 ? a : b], 0.72); g.fillRect(x + i, y, 16, h);
    g.fillStyle = shade(YARN[(i / 16) % 2 ? a : b], 1);
    g.beginPath(); g.roundRect(x + i + 2, y, 11, h, 5); g.fill();
  }
}

function pom(g, x, y, r, yarn) {
  g.fillStyle = 'rgba(40,10,10,.28)'; g.beginPath(); g.arc(x + r * 0.2, y + r * 0.28, r, 0, 7); g.fill();
  for (let i = 0; i < 90; i++) {
    const a = i * 2.4, d = r * Math.sqrt(i / 90);
    g.strokeStyle = shade(YARN[yarn], 0.72 + (i % 5) * 0.09); g.lineWidth = r * 0.12; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x + Math.cos(a) * d * 0.7, y + Math.sin(a) * d * 0.7); g.lineTo(x + Math.cos(a) * d * 1.08, y + Math.sin(a) * d * 1.08); g.stroke();
  }
}

function sleeve(g, side, look) {
  g.save();
  g.translate(side < 0 ? X + 66 : X + COLS * SW - 66, Y + 14);
  g.scale(side, 1); g.rotate(-0.26);
  const n = 15, rows = 66;
  for (let r = 0; r < rows; r++) for (let c = 0; c < n; c++) {
    const k = r % 16;
    const yarn = k < 5 ? look.sleeve : k < 6 ? 3 : k < 12 ? ((c + k) % 4 === 0 ? look.light : look.dark) : k < 13 ? 3 : ((c >> 1) + k) % 2 ? look.band : look.ink;
    stitch(g, c * SW, r * SH, yarn);
  }
  rib(g, 4, rows * SH, n * SW - 8, 48, look.band, look.ink);
  for (let i = 0; i < 4; i++) pom(g, n * SW * 0.5, 30 + i * 176, 17, i % 2 ? look.light : look.dark);
  g.restore();
}

/** Draw a finished sweater. `stitches` is what knit(text) returns. */
export function draw(canvas, stitches, text) {
  const look = styleOf(text);
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
  sleeve(g, -1, look); sleeve(g, 1, look);
  // the inside of the back, seen through the neckline
  g.fillStyle = shade(YARN[0], 0.42); g.beginPath(); g.ellipse(X + 32 * SW, Y + 6, 9.6 * SW, 34, 0, 0, 7); g.fill();
  const yarnAt = new Map(CELLS.map(([c, r], i) => [r * COLS + c, stitches[i]]));
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (!isGap(c, r)) stitch(g, X + c * SW, Y + r * SH, yarnAt.get(r * COLS + c) ?? look.yarnAt(c, r));
  }
  // collar, sitting inside the neckline so it covers no word stitches
  g.lineWidth = 17; g.lineCap = 'butt';
  for (let i = 0; i < 22; i++) {
    g.strokeStyle = shade(YARN[i % 2 ? look.band : look.ink], 1);
    g.beginPath(); g.ellipse(X + 32 * SW, Y - 6, 8.2 * SW, 6.2 * SH, 0, (i / 22) * Math.PI, ((i + 0.86) / 22) * Math.PI); g.stroke();
  }
  rib(g, X + 8, Y + ROWS * SH, COLS * SW - 16, 50, look.band, look.ink);
  if (look.picture === 'reindeer') pom(g, X + 32 * SW, Y + 48.6 * SH, 30, 0); // the nose
  for (let i = 0; i < 8; i++) pom(g, X + (4 + i * 8) * SW, Y + 61.6 * SH, 9, i % 2 ? look.light : look.sleeve);
}

/** Read stitches from any whole sweater picture, even resized or compressed. */
export function readPicture(source) {
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high';
  g.drawImage(source, 0, 0, W, H);
  const px = g.getImageData(0, 0, W, H).data;
  return CELLS.map(([c, r]) => {
    let R = 0, G = 0, B = 0, n = 0;
    for (let y = 4; y < SH - 2; y++) for (let x = 2; x < SW - 2; x++) {
      const i = ((Y + r * SH + y) * W + X + c * SW + x) * 4;
      R += px[i]; G += px[i + 1]; B += px[i + 2]; n++;
    }
    return nearestYarn(R / n / 0.95, G / n / 0.95, B / n / 0.95);
  });
}
