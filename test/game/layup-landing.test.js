import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coast, missedFinish, offBalance, releaseStride } from '../../src/game/layup-landing.js';
import { catalogue, record, Take } from '../../src/debug/takes.js';
import { TEAMS } from '../../src/game/league.js';
import { DT, lib } from '../helpers.js';

const L = lib(), list = catalogue(L);
const drive = (body, kind = 'roll') => ({
  kind, t: 1, rel: 1, land: 1.41, rate: 1.1, ea: 0, lx: 2, lz: 4, hand: 1, body
});
const near = (v, expected) => assert.ok(Math.abs(v - expected) < 1e-7, v + ' vs ' + expected);

test('a release between frames carries through the descent and brakes only after the plant', () => {
  function travel(kind, dt) {
    const a = drive(null, kind), p = { x: 0, z: 0 }, r = releaseStride(a);
    const end = r.air + .2;
    let t = 0;
    for (let next = .003; t < end; next += dt) {
      const last = t;
      t = Math.min(end, next);
      a.t = a.rel + t * a.rate;
      coast(p, a, last ? t - last : dt);
      if (t < r.air) { near(p.x, 2 * t); near(p.z, 4 * t); }
    }
    return p.z;
  }
  for (const kind of ['roll', 'power']) near(travel(kind, 1 / 30), travel(kind, 1 / 120));
  assert.ok(travel('roll', DT) > travel('power', DT) + .15);
});

test('a side hit takes out normal speed while the shooter keeps travelling along the defender', () => {
  const a = drive({ x: 1, z: 0, v: 3, k: .5, turn: .8 });
  const r = releaseStride(a);
  assert.ok(r.vx > 0 && r.vx < a.lx);
  near(r.vz, a.lz);
  const make = { make: true, x: .01, z: .02 };
  assert.equal(missedFinish(a, make), make);
  offBalance(a, { shot: make });
  assert.ok(!a.down && !r.failed);
});

test('a clean block leaves the ball velocity alone and cannot knock down the shooter', () => {
  const a = drive(null), b = { vx: -5, vy: .4, vz: 2 };
  a.blocked = true;
  releaseStride(a);
  offBalance(a, b);
  assert.ok(a.stride.failed && !a.down);
  assert.deepEqual(b, { vx: -5, vy: .4, vz: 2 });
});

for (const mirror of [false, true]) {
  for (const [id, miss, down] of [
    ['glance', 'wide'], ['jammed', 'short'], ['off-hip', 'slip', 'seat'], ['off-back', 'slip', 'flat']
  ]) test(id + (mirror ? ' mirrored' : ''), () => {
    const take = new Take(L, TEAMS[0].roster[0], list.find(q => q.id === id), mirror);
    const { G, p } = take;
    let a, released, skid, last, start, distance = 0;
    record(take, () => {
      if (p.act?.name === 'layup') a = p.act;
      if (a?.stride && !released) {
        released = true;
        assert.ok(a.body && G.ball.shot && !G.ball.own);
        assert.equal(a.stride.miss, miss);
        assert.equal(a.down?.kind, down);
        assert.equal(G.ball.shot.make, false);
        if (down) assert.ok(G.ball.vy <= 1.12);
      }
      if (p.act?.name === 'fall') {
        if (!skid) {
          skid = p.act;
          start = [p.x, p.z];
          near(skid.speed, Math.hypot(p.vx, p.vz));
          assert.ok(skid.speed > .4);
        }
        if (last != null) assert.ok(Math.hypot(p.vx, p.vz) <= last + .001);
        last = Math.hypot(p.vx, p.vz);
        distance = Math.hypot(p.x - start[0], p.z - start[1]);
      }
    });
    assert.ok(released);
    assert.equal(!!skid, !!down);
    if (down) assert.ok(distance > .18 && last < .01);
  });
}
