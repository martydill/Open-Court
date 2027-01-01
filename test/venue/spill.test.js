import { test } from 'node:test';
import assert from 'node:assert/strict';
import { illuminate, panelColours, ribbon } from '../../src/venue/spill.js';
import '../page.js';

const { boardLights } = await import('../../src/venue/led.js');
const { Stage } = await import('../../src/render/stage.js');
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-5, `${a} differs from ${b}`);

test('the averages preserve dark panels, isolate bright ones and mix in linear light', () => {
  const w = 64, h = 8, pixels = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (x < 4) pixels[i] = 255;
    if (x >= 8 && x < 16) pixels[i + 1] = 128;
    if (x >= 56) pixels[i + 2] = 255;
  }
  const colours = panelColours(pixels, w, h);
  near(colours[0], .5);
  near(colours[4], .21586);
  assert.deepEqual([...colours.slice(6, 21)], Array(15).fill(0));
  assert.deepEqual([...colours.slice(21)], [0, 0, 1]);
});

test('wipes are staggered, continuous across the wrap, and repeatable after a cut', () => {
  const colours = Float32Array.from({ length: 24 }, (_, i) => Math.floor(i / 3) / 8);
  const at = (time, goal = -1) => {
    const out = new Float32Array(24);
    illuminate(out, colours, [1, 0, 0], time, goal);
    return out;
  };
  assert.deepEqual(at(0), colours);
  near(at(4.5)[0], 1 / 16);
  near(at(4.5)[21], 0);
  assert.ok(at(4.5)[3] > 3 / 16);
  assert.deepEqual(at(5), at(5 - 1e-6));
  assert.deepEqual(at(39.99999), at(0));
  assert.deepEqual(at(-.001), at(0));
  const goal = at(5, 1);
  for (let i = 0; i < 8; i++) {
    near(goal[i * 3 + 1], (i % 4) / 4);
    near(goal[i * 3], (i % 4) / 4 + .16);
  }
  assert.deepEqual(at(5, 2.36), at(5));
  assert.deepEqual(at(4.5), at(44.5));
});

test('the two strips follow their own art, quality, reduced motion and home baskets', () => {
  let reads = 0;
  const map = channel => {
    const data = new Uint8Array(64 * 8 * 4);
    for (let i = channel; i < data.length; i += 4) if (i % 256 < 32) data[i] = 255;
    return { image: { width: 64, height: 8, getContext: () => ({ getImageData() { reads++; return { data }; } }) } };
  };
  const u = { uLower: { value: new Float32Array(24) }, uUpper: { value: new Float32Array(24) },
    uDim: { value: .54 }, uCue: { value: { set() {} } }, uT: {}, uHype: {}, uGoal: {}, uShow: {}, uFl: {}, uBall: { value: { copy() {} } }, uPlay: { value: { set() {} } } };
  const lights = boardLights([map(0), map(1)], [0, 0, 1], u);
  const stage = Object.assign(Object.create(Stage.prototype), {
    arena: { crowdU: u, lightBoards: lights, walk() {} }, court: { uLedOn: {} }, zc: 0, ledSpill: true
  });
  const show = (time, strength = 0, calm = false) => {
    stage.stir(.5, time, {}, { age: 1, score: true, strength, x: 0, z: 10 }, calm);
    return [...u.uLower.value.slice(0, 3), ...u.uUpper.value.slice(0, 3)];
  };
  const opening = show(0);
  assert.deepEqual(opening, [1, 0, 0, 0, 1, 0]);
  assert.deepEqual(show(5, -1), [0, 0, 0, 0, 0, 0]);
  near(show(5, 1)[2], .16);
  assert.deepEqual(show(5, 1, true), opening);
  stage.ledSpill = false;
  assert.deepEqual(show(5), opening);
  assert.equal(stage.court.uLedOn.value, 0);
  stage.ledSpill = true;
  assert.deepEqual(show(5), [0, 0, 0, 0, 0, 0]);
  assert.equal(stage.court.uLedOn.value, 1);
  assert.equal(reads, 2);
});

test('each ribbon follows the correct deck or the last row in a low arena', () => {
  const up = { d: 20, y: 15 }, last = { d: 15, y: 8 };
  for (const [shape, bottom, top] of [['two', 12.44, 14], ['club', 14.5, 15.7], ['steep', 13.48, 14.55], ['low', 9.2, 10.6]]) {
    const band = ribbon(shape, shape === 'low' ? null : up, last);
    near(band.d, shape === 'low' ? 15.74 : 19.44);
    near(band.bottom, bottom);
    near(band.top, top);
  }
});
