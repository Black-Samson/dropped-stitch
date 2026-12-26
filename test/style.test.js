import test from 'node:test';
import assert from 'node:assert/strict';
import { pictures, styleOf } from '../public/style-of.js';

test('every picture is 18 by 16 stitches', () => {
  for (const [name, a] of Object.entries(pictures)) { assert.equal(a.rows.length, 16, name); a.rows.forEach((r, i) => assert.equal(r.length, 18, `${name} row ${i}`)); }
});
test('same words give the same look, and names are spelled when possible', () => {
  assert.equal(styleOf('Call me: Zoë').word, 'ZOE');
  assert.equal(styleOf('Call me: 東京').word, '');
  assert.equal(styleOf('Call me: Ada').picture, styleOf('Call me: Ada').picture);
});
test('looks are spread evenly', () => {
  const seen = {};
  for (let i = 0; i < 400; i++) { const p = styleOf(`Call me: Ada${i}`).picture; seen[p] = (seen[p] || 0) + 1; }
  assert.equal(Object.keys(seen).length, 4);
  assert.ok(Math.min(...Object.values(seen)) > 60);
});
