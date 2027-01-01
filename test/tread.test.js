// Track a point that stayed on the floor, including when the shoe rolls.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rig } from '../src/animation/anim.js';
import { Take, catalogue, record } from '../src/debug/takes.js';
import { TEAMS } from '../src/game/league.js';
import { DT, lib } from './helpers.js';
import { points } from './soles.js';

const L = lib(), step = catalogue(L).find(item => item.id === 'guard-left');

for (const man of [TEAMS[0].roster[0], TEAMS[3].roster[4]]) {
  for (const mirror of [false, true]) test(`${man.name} carries weight through a ${mirror ? 'right' : 'left'} slide`, () => {
    let previous, planted = 0, slipping = 0;
    record(new Take(L, man, step, mirror), ({ p }) => {
      const now = ['L', 'R'].map(side => points(p.rig, side));
      if (previous) now.forEach((sole, i) => {
        const last = previous[i];
        let j = -1;
        for (let k = 0; k < sole.length; k++) {
          if (Math.max(sole[k][1], last[k][1]) < .015 && (j < 0 || sole[k][1] < sole[j][1])) j = k;
        }
        if (j < 0) return;
        planted++;
        if (Math.hypot(sole[j][0] - last[j][0], sole[j][2] - last[j][2]) > .5 * DT) slipping++;
      });
      previous = now;
    });
    assert.ok(planted > 120, 'the shoes still support the body');
    assert.ok(slipping < .06 * planted, `${slipping} of ${planted} contact samples slip`);
  });
}

test('a swing eases through a sharp reversal and a new pose starts without that momentum', () => {
  // Translate a level foot above the court. The ankle and toe have
  // identical rotations so only their common horizontal motion matters.
  const I = [1, 0, 0, 0, 1, 0, 0, 0, 1], P = [0, .2, 0, 0, .2, .15], foot = {};
  const rig = {
    s: 1, P, G: [...I, ...I],
    L: { C: { 'L Foot': 0, 'L Toe0': 1 }, H: { 'L Foot': [0, .08, 0], 'L Toe0': [0, .08, .15] } },
    leg2(q, dx, dy, dz) { P[0] += dx; P[2] += dz; }
  };
  const pose = (x, dt = DT) => {
    P[0] = P[3] = x;
    Rig.prototype.tread.call(rig, 'L', foot, 1, dt);
    return P[0];
  };
  assert.equal(pose(0), 0);
  assert.equal(pose(.055), .055);
  const next = pose(.01);
  assert.ok(next > .01 && next <= .0441);
  assert.equal(pose(.4, 0), .4);
  assert.equal(pose(.42), .42);
});
