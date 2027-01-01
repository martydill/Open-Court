import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CRT_BEND, tubeScale } from '../../src/render/crt.js';

test('CRT projection keeps taps and the meter within a pixel of the image at 4K', () => {
  assert.equal(tubeScale(0, 0), 1);
  assert.ok(tubeScale(1, 1) < tubeScale(1, 0));
  for (let i = -10; i <= 10; i++) for (let j = -10; j <= 10; j++) {
    const x = i / 10, y = j / 10, scale = tubeScale(x, y);
    const u = x * scale, v = y * scale;
    const sample = 1 + CRT_BEND * (u * u + v * v);
    assert.ok(Math.abs(u * sample - x) * 1920 < 1);
    assert.ok(Math.abs(v * sample - y) * 1080 < 1);
  }
});
