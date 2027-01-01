import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../page.js';
const { ringSurface, prints } = await import('../../src/venue/enamel.js');

test('rubbed paint follows the inner and upper parts of the ring and leaves most of the finish intact', () => {
  const { pixels, width, height } = ringSurface();
  assert.deepEqual(pixels, ringSurface().pixels);
  let metal = 0, transfer = 0, underneath = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i]) metal++;
    if (pixels[i + 1]) transfer++;
    if (i < width * height && (pixels[i] || pixels[i + 1])) underneath++;
    assert.equal(pixels[i + 3], 255);
  }
  assert.equal(underneath, 0);
  assert.ok(metal > 0 && metal < width * height * .015);
  assert.ok(transfer > metal && transfer < width * height * .12);
});

test('prints leave small groups of partial ridges below the centre of the glass', () => {
  const marks = [];
  const draw = () => prints({
    save() {}, restore() {}, rotate() {}, beginPath() {}, stroke() {},
    translate(x, y) { assert.ok(x > 0 && y > 300 && x < 1024 && y < 600); },
    ellipse(...args) { marks.push(args); }
  }, 1024, 600);
  draw();
  const first = marks.splice(0);
  draw();
  assert.deepEqual(marks, first);
  assert.ok(marks.length > 0);
  for (const [, , w, h, , a, b] of marks) assert.ok(w < h && h <= 8 && b - a < 2 * Math.PI);
});
