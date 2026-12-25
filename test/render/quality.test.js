import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, drawSize, shutter, steadied } from '../../src/render/quality.js';
const million = ([w, h]) => w * h / 1e6, near = (a, b) => assert.ok(Math.abs(a - b) < .01, `${a} is not ${b}`), ultra = { ultra: true };
describe('picture size', () => {
  test('usually no more than 2.4 million pixels, however big the window', () => { assert.deepEqual(drawSize(1920, 1080, 1, LEVELS[0]), [1920, 1080]); near(million(drawSize(2560, 1440, 1, LEVELS[0])), 2.4); near(million(drawSize(3840, 2160, 1, LEVELS[0])), 2.4); });
  test('Ultra draws every pixel of a 1440p or 4K screen, and stops there', () => { assert.deepEqual(drawSize(2560, 1440, 1, LEVELS[0], ultra), [2560, 1440]); near(drawSize(3840, 2160, 1, LEVELS[0], ultra)[1] / 2160, 1); near(drawSize(1920, 1080, 2, LEVELS[0], ultra)[1] / 2160, 1); near(million(drawSize(5120, 2880, 1, LEVELS[0], ultra)), 8.3); });
  test('phones draw less, and Ultra makes no difference to them', () => { near(million(drawSize(844, 390, 3, LEVELS[0], { phone: true })), 844 * 390 * 4 / 1e6); near(million(drawSize(1200, 900, 2, LEVELS[0], { phone: true })), 1.5); assert.deepEqual(drawSize(1200, 900, 2, LEVELS[0], { phone: true, ultra: true }), drawSize(1200, 900, 2, LEVELS[0], { phone: true })); });
  test('every step down draws no more than the one before, and both settings end at the same size', () => {
    for (const [w, h, r] of [[1280, 720, 1], [1920, 1080, 1], [2560, 1440, 1], [3840, 2160, 1], [1512, 982, 2]]) { for (const o of [{}, ultra]) LEVELS.reduce((was, l) => { const n = million(drawSize(w, h, r, l, o)); assert.ok(n <= was); return n; }, Infinity); assert.deepEqual(drawSize(w, h, r, LEVELS.at(-1), ultra), drawSize(w, h, r, LEVELS.at(-1))); }
  });
});
describe('what a slower machine goes without', () => {
  test('men who stand close shade each other at the better levels, and once that is dropped it stays dropped', () => { const on = LEVELS.map(l => l.shade); assert.equal(on[0], 1); assert.equal(on.at(-1), 0); assert.deepEqual(on, [...on].sort((a, b) => b - a)); });
});
describe('steadying the picture', () => {
  const steps = o => LEVELS.map(l => steadied(l, o));
  test('is on without Ultra, and once a slower machine drops it, it stays dropped', () => { const on = steps({ steady: true }); assert.equal(on[0], true); assert.equal(on.at(-1), false); assert.deepEqual(on, [...on].sort((a, b) => b - a)); });
  test('never happens where it is not allowed, as on a phone', () => { assert.ok(steps({}).every(v => v === false)); });
  test('always happens with Ultra, which blurs motion by it', () => { assert.ok(steps({ steady: true, ultra: true }).every(v => v === true)); });
});
describe('motion blur', () => {
  const trail = fps => 7 / fps * shutter(1 / fps); // metres a sprinter moves while the shutter is open
  test('is as long at any frame rate', () => { for (const fps of [30, 60, 120, 144]) near(trail(fps), .07); });
  test('never reaches further than two frames back', () => { assert.equal(shutter(1 / 1000), 2); });
  test('is left out when the clock stands still, goes back or jumps', () => { for (const dt of [0, -1, 1, 1000]) assert.equal(shutter(dt), 0); });
});
