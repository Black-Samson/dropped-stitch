// Moths eat holes in the finished picture. The holes are real damage: the
// reader only ever sees the picture, so it has to repair what is missing.
import { W, H } from './sweater.js';

export const HOLES = 6; // eaten on each visit
const BODY = { x: 330, y: 130, w: 740, h: 770 };

export function pickHoles(random = Math.random) {
  return Array.from({ length: HOLES }, () => ({
    x: BODY.x + random() * BODY.w, y: BODY.y + random() * BODY.h, r: 13 + random() * 14, turn: random() * 6,
  }));
}

export function bite(canvas, { x, y, r, turn }) {
  const g = canvas.getContext('2d');
  g.beginPath();
  for (let i = 0; i < 12; i++) { // a ragged edge
    const a = turn + (i / 12) * Math.PI * 2, d = r * (i % 2 ? 0.78 : 1.08);
    g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  g.closePath();
  g.fillStyle = '#ffc917'; g.fill();
}

function moth(g, x, y, flap) {
  g.save(); g.translate(x, y); g.scale(1.5, 1.5);
  for (const side of [-1, 1]) {
    g.save(); g.scale(side * (0.45 + 0.55 * Math.abs(Math.sin(flap))), 1);
    g.fillStyle = '#6d5637'; g.beginPath(); g.moveTo(0, -6); g.quadraticCurveTo(26, -30, 32, -8); g.quadraticCurveTo(28, 8, 0, 6); g.fill();
    g.fillStyle = '#92754c'; g.beginPath(); g.moveTo(0, 2); g.quadraticCurveTo(22, 6, 18, 20); g.quadraticCurveTo(8, 26, 0, 10); g.fill();
    g.fillStyle = '#fff8e6'; g.beginPath(); g.arc(20, -10, 4, 0, 7); g.fill();
    g.restore();
  }
  g.fillStyle = '#3a2a18'; g.beginPath(); g.ellipse(0, 2, 4.5, 14, 0, 0, 7); g.fill();
  g.strokeStyle = '#3a2a18'; g.lineWidth = 2; g.beginPath(); g.moveTo(-1, -11); g.lineTo(-8, -22); g.moveTo(1, -11); g.lineTo(8, -22); g.stroke();
  g.restore();
}

/** Flies a moth to every hole on the visible canvas, eating as it lands. */
export function eat(picture, view, holes, calm) {
  if (calm) { holes.forEach((h) => bite(picture, h)); view.drawImage(picture, 0, 0); return Promise.resolve(); }
  const start = performance.now(), eaten = new Set();
  return new Promise((done) => requestAnimationFrame(function frame(now) {
    const t = Math.min(1, (now - start) / 1900);
    holes.forEach((h, i) => { if (t > 0.45 && !eaten.has(i)) { bite(picture, h); eaten.add(i); } });
    view.drawImage(picture, 0, 0);
    if (t >= 1) { done(); return; }
    holes.forEach((h, i) => {
      const from = i % 2 ? W + 60 : -60, away = i % 2 ? -60 : W + 60;
      const p = t < 0.4 ? t / 0.4 : t < 0.6 ? 1 : 1 + (t - 0.6) / 0.4;
      const x = p <= 1 ? from + (h.x - from) * p : h.x + (away - h.x) * (p - 1);
      const lift = p === 1 ? 0 : Math.sin(p * 9 + i) * 46;
      moth(view, x, Math.min(H - 30, h.y + lift), now / 55 + i);
    });
    requestAnimationFrame(frame);
  }));
}
