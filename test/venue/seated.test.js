// Seated spectators share the same meshes as the moving crowd.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { unpack } from '../../src/animation/anim.js';
import { CREW, castSection, limbWeights, seated } from '../../src/venue/seated.js';

const row = n => Array.from({ length: n }, (_, i) => [.62 * i, .01, 0, 0, 1, 0]);

test('nearby spectators have different faces without drawing extra random numbers', () => {
  const seats = row(18);
  let calls = 0;
  const groups = castSection(seats, seated(seats), 6, () => { calls++; return .25; });
  assert.equal(calls, seats.length);
  const faces = seats.map(q => groups.findIndex(g => g.includes(q)));
  for (let i = 0; i <= faces.length - 4; i++) assert.equal(new Set(faces.slice(i, i + 4)).size, 4);
  const far = castSection(seats, new Map(), 6, () => .25);
  assert.deepEqual(far[1], seats.filter((_, i) => i % 2 === 0));
});

test('neighbours vary their poses but react in groups of two or three', () => {
  const seats = row(32), plan = seated(seats);
  assert.deepEqual([...plan.values()], [...seated(row(32)).values()]);
  const kinds = new Set(), groups = [];
  let last, lag;
  for (const seat of seats) {
    const [pose, delay] = plan.get(seat);
    assert.notEqual(Math.abs(pose), last);
    assert.ok(delay >= .06 && delay <= .28);
    if (Math.abs(pose) === 3) assert.equal(pose, -3, 'turn towards the preceding seat');
    if (delay !== lag) groups.push(0);
    groups[groups.length - 1]++;
    last = Math.abs(pose);
    lag = delay;
    kinds.add(last);
  }
  assert.equal(kinds.size, 4);
  for (const size of groups.slice(0, -1)) assert.ok(size === 2 || size === 3);
});

test('a gap, a new row or a worker ends a group', () => {
  const seats = row(11);
  seats[2][6] = CREW;
  seats[4][7] = true;
  seats[5][8] = 0;
  seats[6][1] = 1.5;
  seats[8][1] = .48;
  seats[10][0] += .65;
  const plan = seated(seats);
  for (const i of [2, 4, 5, 6]) assert.ok(!plan.has(seats[i]));
  for (const i of [0, 3, 7, 8, 9, 10]) assert.notEqual(Math.abs(plan.get(seats[i])[0]), 3);
  assert.notEqual(plan.get(seats[9])[1], plan.get(seats[10])[1]);
});

test('the seated masks keep shoes together, leave crossed legs alone and preserve all captured positions', () => {
  const { people, lo, hi, frames } = JSON.parse(readFileSync(new URL('../../assets/crowd/fans.json', import.meta.url)));
  const size = hi.map((v, i) => v - lo[i]);
  let pairs = 0;
  for (const { n, pos, idx } of people) {
    const xyz = unpack(pos, ['uint8']), edges = unpack(idx, ['uint16']);
    const at = 7, pixels = new Uint8Array(4 * (at + frames * n));
    for (let i = 0; i < frames * n; i++) pixels.set(xyz.subarray(3 * i, 3 * i + 3), 4 * (at + i));
    limbWeights(pixels, at, n, lo, size);
    for (let i = 0; i < xyz.length; i++) assert.equal(pixels[4 * (at + Math.floor(i / 3)) + i % 3], xyz[i]);
    const shin = i => pixels[4 * (at + i) + 3] - 128, hands = i => pixels[4 * (at + n + i) + 3];
    const feet = new Set();
    for (let i = 0; i < n; i++) {
      const y = lo[1] + size[1] * xyz[3 * i + 1] / 255;
      if (y < .12) feet.add(shin(i));
      if (y > .5) assert.equal(shin(i), 0);
      if (y < .32 || y > 1) assert.equal(hands(i), 0);
    }
    if (feet.has(0)) assert.deepEqual(feet, new Set([0]));
    else { assert.deepEqual(feet, new Set([-127, 127])); pairs++; }
    for (let i = 0; i < edges.length; i++) {
      const a = edges[i], b = edges[i % 3 === 2 ? i - 2 : i + 1];
      assert.ok(shin(a) * shin(b) >= 0, 'a triangle must never be pulled by opposite feet');
    }
  }
  assert.ok(pairs > 0 && pairs < people.length);
});
