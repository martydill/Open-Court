import { test } from 'node:test';
import assert from 'node:assert/strict';
import { passage } from '../../src/venue/tunnel.js';
import { TUNNEL } from '../../src/venue/bowl.js';

function entrance(roof) {
  const points = [], carpet = [];
  const add = ([d, w, y, tint, uv], color, glow = 0) => {
    const rgb = tint || color;
    assert.ok([d, w, y, ...rgb, glow].every(Number.isFinite));
    assert.ok(glow >= 0 && glow <= 1);
    points.push({ d, w, y, rgb, glow });
    if (uv) carpet.push({ d, w, light: rgb[1] });
  };
  const quad = (a, b, c, d, color, glow) => [a, b, c, d].forEach(p => add(p, color, glow));
  const bar = (a, b, width, color) => [a, b].forEach(p => add(p, color));
  passage((...args) => args, quad, bar, .05, roof, [.01, .14, .18], [1, .96, .89]);
  return { points, carpet };
}

test('the lamps light three patches on the runner and leave the skirting dark', () => {
  const roof = 6.47, { carpet } = entrance(roof);
  function nearest(d, w) {
    const distance = p => Math.abs(p.d - roof - d) + Math.abs(p.w - w);
    return carpet.reduce((a, b) => distance(a) < distance(b) ? a : b).light;
  }
  for (const d of [.95, 2.45, 3.95]) {
    assert.ok(nearest(d, 0) > nearest(d + .75, 0) * 1.35);
    assert.ok(nearest(d, 0) > nearest(d, TUNNEL.w / 2) * 3);
  }
});

test('the walk stays clear to the recessed doors under different bowls', () => {
  for (const roof of [5.61, 6.47, 6.61]) {
    const { points } = entrance(roof);
    const middle = points.filter(p => Math.abs(p.w) < 1.15 && p.y > .05 && p.y < 2.3);
    assert.ok(middle.length && middle.every(p => p.d >= roof + TUNNEL.deep - .3));
    assert.equal(points.filter(p => p.glow === 1 && p.y > 2.4).length, 12);
  }
});
