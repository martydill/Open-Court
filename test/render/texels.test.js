import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { grid } from '../../src/render/texels.js';
const SIZE = 19 / 2048, dot = (a, b) => a.reduce((s, c, i) => s + c * b[i], 0), minus = (a, b) => a.map((c, i) => c - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = v => v.map(c => c / Math.hypot(...v));
for (const from of [[5, 14, -3.7], [-5, 13.6, 3.7]]) describe(`the shadow map of a lamp at ${from}`, () => {
  const snap = grid(from, SIZE), z = unit(from), x = unit(cross([0, 1, 0], z)), y = cross(z, x), slide = Array.from({ length: 200 }, (_, i) => [i * .0137 - 1.3, .9, 7 - i * .0291]);
  test('moves by whole texels while the camera slides', () => { const a = snap(slide[0]); for (const p of slide) for (const axis of [x, y]) { const n = dot(minus(snap(p), a), axis) / SIZE; assert.ok(Math.abs(n - Math.round(n)) < 1e-6, `${n} texels`); } });
  test('never strays more than half a texel each way', () => { for (const p of slide) for (const axis of [x, y]) assert.ok(Math.abs(dot(minus(snap(p), p), axis)) <= SIZE / 2 + 1e-9); });
  test('is not moved nearer to the lamp or further off', () => { for (const p of slide) assert.ok(Math.abs(dot(minus(snap(p), p), z)) < 1e-9); });
  test('stays where it is once it is on the grid', () => { for (const p of slide) assert.ok(Math.hypot(...minus(snap(snap(p)), snap(p))) < 1e-9); });
});
