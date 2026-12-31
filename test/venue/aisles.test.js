import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LANES, routes, walk } from '../../src/venue/aisles.js';
import { LINES, STAIR, along, aside } from '../../src/venue/bowl.js';
import { gap, wrap } from '../../src/math.js';

const zc = -5.03, reach = i => 1.5 - .07 * i;
function passengers(pitch, rise, curve) {
  const rows = Array.from({ length: 10 }, (_, i) => ({ d: .55 + pitch * i, y: .12 + rise * i + curve * i * i }));
  const seats = LINES.flatMap((l, i) => rows.slice(0, 3).map((r, j) => {
    const [x, z] = along(l, r.d + .3, i % 3 ? 1.16 : -1.1);
    return [x, r.y - .02, z + zc, Math.atan2(-l.nx, -l.nz), reach(j)];
  }));
  return routes(rows, seats, zc, reach);
}
const at = [], gait = [], feet = [];
function read(trip, t) {
  walk(trip, t - trip.delay, at, gait, feet);
  const i = trip.seat[8] * 4;
  return [at.slice(i, i + 4), gait.slice(i, i + 4), feet.slice(i, i + 4)];
}

test('each flight has its own end seat and the walk returns to it without a jump', () => {
  for (const layout of [[.86, .36, .004], [.88, .34, .004], [.86, .4, .006]]) {
    const trips = passengers(...layout);
    assert.equal(trips.length, LANES);
    assert.equal(new Set(trips.map(t => t.seat)).size, LANES);
    for (const trip of trips) {
      const [start] = read(trip, 0);
      assert.ok(start.every((v, i) => v === trip.seat[i]));
      let prev = start, high = start[1];
      for (let t = 1 / 60; t < 22; t += 1 / 60) {
        const [pos, g, foot] = read(trip, t);
        assert.ok([...pos, ...g, ...foot].every(Number.isFinite));
        assert.ok(gap(prev, pos) < .05 && Math.abs(wrap(prev[3] - pos[3])) < .08);
        if (pos[1] > start[1] + .05) {
          const offset = aside(trip.l, pos[0], pos[2] - zc);
          assert.ok(offset > .28 && offset < STAIR / 2 - .21);
        }
        high = Math.max(high, pos[1]);
        prev = pos;
      }
      assert.ok(high > start[1] + 1.3);
      assert.deepEqual(prev, start);
      assert.equal(read(trip, trip.period - .01)[1][0], 0);
    }
  }
});

test('successive shoes are planted on the two treads per row', () => {
  for (const trip of passengers(.86, .4, .006)) {
    const { steps, l, pace } = trip;
    for (let j = 0; j < steps.length; j++) {
      for (const part of [.1, .4, .75]) {
        const [[x, y, z], , foot] = read(trip, 2 + pace * (j + part));
        const k = j % 2 ? 0 : 2;
        const depth = (x - l.x) * l.nx + (z - zc - l.z) * l.nz;
        assert.ok(Math.abs(depth + foot[k] - steps[j].d) < .001);
        assert.ok(Math.abs(y + foot[k + 1] - steps[j].y - .008) < .001);
      }
    }
  }
});
