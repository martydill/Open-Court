import assert from 'node:assert/strict';
import { test } from 'node:test';
import '../page.js';
const { drawWear } = await import('../../src/art/wear.js');

// Record the strokes in court metres, before a canvas rasterizes them.
function marks(size) {
  const strokes = [];
  let centre, angle, path;
  drawWear({
    fillRect() {}, save() {}, restore() {}, beginPath() {},
    scale(x, y) { assert.equal(x, size / 6); assert.equal(y, x); },
    translate(x, y) { centre = [x, y]; },
    rotate(a) { angle = a; },
    moveTo(...point) { path = point; },
    quadraticCurveTo(...points) { path.push(...points); },
    arc(x, y, radius, start, end) { path = [x, y, radius, start, end]; },
    stroke() {
      strokes.push({ centre, angle, path, channel: this.strokeStyle, width: this.lineWidth, opacity: this.globalAlpha });
    }
  }, size);
  return strokes;
}

test('a lower resolution changes neither the placement nor the size of shoe marks', () => {
  const strokes = marks(2048);
  assert.deepEqual(marks(1024), strokes);
  assert.deepEqual(new Set(strokes.map(s => s.channel)), new Set(['#f00', '#0f0', '#00f']));
  for (const { path: [, , radius, start, end] } of strokes.filter(s => s.channel === '#00f')) {
    assert.ok(radius > .06 && radius < .24);
    assert.ok(start < end && end < Math.PI / 2);
  }
});

test('the same tread continues across both edges of a wear tile', () => {
  const strokes = marks(1024), byPath = new Map();
  for (const { centre, ...stroke } of strokes) {
    const key = JSON.stringify(stroke);
    if (!byPath.has(key)) byPath.set(key, []);
    byPath.get(key).push(centre);
  }
  const edges = new Set();
  for (const group of byPath.values()) {
    const [x, y] = group[0];
    for (const [u, v] of group.slice(1)) {
      const dx = Math.abs(u - x), dy = Math.abs(v - y);
      assert.ok(dx === 0 || Math.abs(dx - 6) < 1e-9);
      assert.ok(dy === 0 || Math.abs(dy - 6) < 1e-9);
      edges.add(dx && dy ? 'corner' : dx ? 'x' : 'y');
    }
  }
  assert.deepEqual(edges, new Set(['x', 'y', 'corner']));
});
