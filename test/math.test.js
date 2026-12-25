// The small maths everything else is built on.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { TAU, clamp, dice, mix, sm, wrap } from '../src/math.js';
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

test('clamp keeps to its limits, mix goes from one to the other and past them', () => { assert.deepEqual([-1, 0, 2, 5, 6].map(x => clamp(x, 0, 5)), [0, 0, 2, 5, 5]); assert.deepEqual([0, .5, 1, 2].map(t => mix(10, 20, t)), [10, 15, 20, 30]); });
test('smoothstep is 0 before, 1 after, and never turns back in between', () => { assert.deepEqual([1, 2, 3, 4, 5].map(x => sm(2, 4, x)), [0, 0, .5, 1, 1]); let was = 0; for (let x = 2; x <= 4; x += .01) { const v = sm(2, 4, x); assert.ok(v >= was); was = v; } assert.ok(sm(2, 4, 2.1) < .05 && sm(2, 4, 3.9) > .95, 'gently at both ends'); near(sm(4, 2, 2.5), sm(2, 4, 3.5)); });
test('wrap gives the same direction, within half a turn', () => { for (const a of [0, 1, -3, 4, -4, 10, 100, -100]) { const w = wrap(a); assert.ok(Math.abs(w) <= Math.PI + 1e-9); near(Math.cos(w), Math.cos(a)); near(Math.sin(w), Math.sin(a)); } near(wrap(TAU + .5), .5); near(wrap(Math.PI + .1), .1 - Math.PI); });
describe('dice', () => {
  test('roll the same from the same seed, and spread evenly', () => { const a = dice(5), b = dice(5), c = dice(6), l = Array.from({ length: 5000 }, () => a()); assert.deepEqual(l.slice(0, 20), Array.from({ length: 20 }, () => b())); assert.notEqual(l[0], c()); const bins = Array(10).fill(0); for (const v of l) { assert.ok(v > 0 && v < 1); bins[Math.floor(v * 10)]++; } for (const n of bins) assert.ok(n > 400 && n < 600, `${bins}`); });
});
