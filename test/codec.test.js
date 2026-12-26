import test from 'node:test';
import assert from 'node:assert/strict';
import { knit, unravel, CAPACITY } from '../public/codec.js';

const samples = ['', 'My name is Ada.', 'I love jollof, ramen & tacos 🍜', 'Ọ̀dẹ̀fúnṣọ́', '日本語も大丈夫', 'x'.repeat(CAPACITY)];

test('every sample comes back exactly', () => {
  for (const s of samples) assert.equal(unravel(knit(s)).text, s);
});
test('60 wrong stitches are repaired', () => {
  const st = knit(samples[2]);
  for (let i = 0; i < 60; i++) { const p = (i * 73) % st.length; st[p] = (st[p] + 3) % 8; }
  const r = unravel(st);
  assert.equal(r.text, samples[2]);
  assert.ok(r.repaired > 0);
});
test('a ruined sweater is refused, never misread', () => {
  const st = knit(samples[1]).map((v, i) => (i % 2 ? (v + 1) % 8 : v));
  assert.throws(() => unravel(st));
});
test('text over the limit is refused', () => {
  assert.throws(() => knit('x'.repeat(CAPACITY + 1)), RangeError);
});
