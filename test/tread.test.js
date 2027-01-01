// Track a point that stayed on the floor, including when the shoe rolls.
import { test } from 'node:test';
import assert from 'node:assert/strict';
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
