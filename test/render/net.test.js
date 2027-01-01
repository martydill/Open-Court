// Play the shipped net clip against known shot paths, without a WebGL context.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import '../page.js';
import { CT } from '../../src/game/court.js';
import { unpack } from '../../src/animation/anim.js';
import { netPose, HOOKS, POINTS, SIZE } from '../../src/render/net.js';
const { netLayout } = await import('../../src/venue/net.js');
const { net } = JSON.parse(readFileSync(new URL('../../assets/data/game.json', import.meta.url)));
const frames = unpack(net.net, net.shape.net), edges = unpack(net.netE, net.shape.netE), rimZ = net.rim[2];
const near = (x, y) => assert.ok(Math.abs(x - y) < 2e-6, `${x} vs ${y}`);
function pose(f, entry, ball, tilt = 0) {
  const out = new Float32Array(SIZE);
  netPose(out, frames, f, rimZ, 1, tilt, entry, ball);
  return out;
}

test('the wide net keeps the recorded cords and the close view splits only the hem', () => {
  const { wide, hem, knots, count, pairs } = netLayout(edges);
  assert.equal(wide, 204);
  assert.deepEqual(pairs.slice(0, 2 * wide), edges);
  assert.equal(knots - hem, 4 * HOOKS);
  for (let i = hem; i < knots; i++) {
    const j = hem + (i - hem) % HOOKS;
    assert.ok(edges[2 * j] >= POINTS - HOOKS);
    assert.equal(pairs[2 * i], edges[2 * j]);
    assert.equal(pairs[2 * i + 1], edges[2 * j + 1]);
  }
  assert.equal(count - knots, POINTS - HOOKS);
  for (let i = knots; i < count; i++) assert.equal(pairs[2 * i], i - knots + HOOKS);
});

test('slow motion interpolates between frames, then settles exactly at rest', () => {
  const half = pose(10.5);
  for (let i = 0; i < SIZE; i++) near(half[i], .5 * (frames[10 * SIZE + i] + frames[11 * SIZE + i]));
  assert.deepEqual(pose(frames.length / SIZE - 1), frames.slice(0, SIZE));
});

test('opposite shots pull the hem opposite ways with all twelve hooks still on the tilted rim', () => {
  const ball = { x: 0, y: 2, z: rimZ }, resting = pose(0, null, null, .17);
  for (const sign of [-1, 1]) {
    const entry = { x: 0, z: 0, vx: sign * 3, vy: -6, vz: 0 };
    const p = pose(14, entry, ball, .17);
    assert.deepEqual(p.slice(0, 3 * HOOKS), resting.slice(0, 3 * HOOKS));
    let x = 0;
    for (let i = SIZE - 3 * HOOKS; i < SIZE; i += 3) x += p[i];
    assert.ok(sign * x / HOOKS > .10);
  }
});

function closestCord(points, ball) {
  let best = Infinity;
  for (let i = 0; i < edges.length; i += 2) {
    const p = edges[i] * 3, q = edges[i + 1] * 3;
    const x = points[p] - ball.x, y = points[p + 1] - ball.y, z = points[p + 2] - ball.z;
    const dx = points[q] - points[p], dy = points[q + 1] - points[p + 1], dz = points[q + 2] - points[p + 2];
    const t = Math.max(0, Math.min(1, -(x * dx + y * dy + z * dz) / (dx * dx + dy * dy + dz * dz)));
    best = Math.min(best, Math.hypot(x + t * dx, y + t * dy, z + t * dz));
  }
  return best;
}

test('the ball clears the cords on a central make, a wing shot and a dunk at either basket', () => {
  const far = frames.map((v, i) => i % 3 === 1 ? v : -v);
  for (const [x, z, vx, vz, vy, tilt] of [[0, 0, 0, 0, -5, 0], [-.064, .02, -1.6, 1.24, -6.1, 0], [.08, 0, .1, 0, -2.5, .18]]) {
    const entry = { x, z, vx, vz, vy }, opposite = { x: -x, z: -z, vx: -vx, vz: -vz, vy };
    for (let i = 0; i <= 48; i++) {
      const t = i / 240, f = net.hit + t / net.dt, travel = (1 - Math.exp(-9 * t)) / 9;
      const ball = { x: x + vx * travel, y: 2.97 + vy * t, z: rimZ + z + vz * travel };
      const p = pose(f, entry, ball, tilt), q = new Float32Array(SIZE);
      assert.ok(closestCord(p, ball) >= CT.B + .0036, `shot at x=${x}, t=${t}`);
      netPose(q, far, f, -rimZ, -1, tilt, opposite, { x: -ball.x, y: ball.y, z: -ball.z });
      for (let j = 0; j < SIZE; j++) near(q[j], j % 3 === 1 ? p[j] : -p[j]);
    }
  }
});

test('the recoil changes smoothly across the midpoint between hooks', () => {
  const shot = angle => pose(14, { x: 0, z: 0, vx: 3 * Math.sin(angle), vz: 3 * Math.cos(angle), vy: -6 }, { x: 0, y: 1, z: rimZ });
  const left = shot(Math.PI / HOOKS - .0001), right = shot(Math.PI / HOOKS + .0001);
  for (let i = 0; i < SIZE; i++) assert.ok(Math.abs(left[i] - right[i]) < .0002);
});

test('a fast straight swish stretches the hem, then releases it without shifting the hooks', () => {
  const shot = (vy, f) => pose(f, { x: 0, z: 0, vx: 0, vz: 0, vy }, { x: 0, y: 2.36, z: rimZ });
  const hard = shot(-8, 14), soft = shot(-3, 14);
  assert.deepEqual(hard.slice(0, 3 * HOOKS), soft.slice(0, 3 * HOOKS));
  assert.ok(hard[SIZE - 2] < soft[SIZE - 2] - .03);
  assert.deepEqual(shot(-8, 65), pose(0));
});
