// Measure the shoes in court coordinates through the end of a jump and
// the blend back to a stance. The action can end before the second plant.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Take, catalogue, record } from '../src/debug/takes.js';
import { TEAMS } from '../src/game/league.js';
import { lib } from './helpers.js';

const L = lib(), list = catalogue(L);
const players = [TEAMS[0].roster[0], TEAMS[3].roster[4]];

function watch(id, man, mirror) {
  const take = new Take(L, man, list.find(item => item.id === id), mirror);
  const frames = [];
  let jump, approach;
  record(take, () => {
    const { p } = take, { rig, s } = p;
    if (p.act?.land) jump = p.act;
    if (!jump) return;
    if (jump.t < jump.land - .1) approach = [p.x, p.z];
    if (jump.t < jump.land) return;
    const feet = ['L', 'R'].map(q => {
      const [x, , z] = rig.bone(q + ' Toe0', [0, 0, 0]);
      return { x, z, h: rig.sole(q) / s };
    });
    frames.push({ feet, x: p.x, z: p.z, hips: rig.bone('Pelvis', [0, 0, 0])[1] / s });
  });
  const first = frames.findIndex(f => f.feet.some(toe => toe.h < .013));
  assert.ok(first >= 0 && first <= 5, 'first shoe meets the floor');
  const contact = frames[first], free = contact.feet[0].h > contact.feet[1].h ? 0 : 1;
  const both = frames.findIndex((f, i) => i >= first && f.feet.every(toe => toe.h < .016));
  assert.ok(both > first && both <= first + 12, 'other shoe follows within a fifth of a second');
  for (const f of frames.slice(first, both + 1)) {
    assert.ok(Math.abs(f.feet[1 - free].h) < .025, 'the support foot carries the step');
  }
  const low = Math.min(...frames.slice(first, first + 14).map(f => f.hips));
  assert.ok(contact.hips - low > .075, 'hips keep dropping after contact');
  return { frames, contact, free, both, first, approach };
}

for (const id of ['jumper', 'hang-two', 'rebound-two', 'contest-chase', 'layup', 'runner-long', 'reverse', 'dunk-one', 'dunk-plant-two', 'dunk-reverse', 'fade', 'drift']) {
  test(id + ' lands in balance on either side', () => {
    for (const man of players) for (const mirror of [false, true]) {
      const { frames, contact, free, first, both, approach } = watch(id, man, mirror);
      if (['jumper', 'hang-two', 'rebound-two'].includes(id)) {
        assert.ok(both - first <= 4, 'short stagger after a vertical drop');
        continue;
      }
      // Project the step along actual travel, including on a reverse.
      const dx = contact.x - approach[0], dz = contact.z - approach[1];
      const along = f => ((f.feet[free].x - f.x) * dx + (f.feet[free].z - f.z) * dz) / Math.hypot(dx, dz);
      assert.ok(contact.feet[free].h > .05, 'second shoe clears the court');
      assert.ok(along(frames[both]) - along(contact) > .035 * man.s, 'steps into the direction of travel');
      if (id === 'contest-chase') continue; // already turning to run
      const toe = frames[both].feet[free];
      for (const f of frames.slice(both + 1, both + 6)) {
        const next = f.feet[free];
        assert.ok(Math.hypot(next.x - toe.x, next.z - toe.z) < .025 * man.s, 'planted toe stays put');
      }
    }
  });
}

test('no landing step on a fake, free throw or while hanging from the rim', () => {
  for (const id of ['pump', 'free', 'hang-two']) {
    const take = new Take(L, players[0], list.find(item => item.id === id), false);
    let seen = 0;
    record(take, () => {
      const { act, rig } = take.p;
      if (!act || id === 'hang-two' && (!act.hg || act.dropped)) return;
      assert.ok(!rig.act?.landing, id);
      seen++;
    });
    assert.ok(seen > 0, id);
  }
});

test('the next jump interrupts recovery and the catch keeps the new landing clock', () => {
  const take = new Take(L, players[0], list.find(item => item.id === 'again-pair'), false);
  const jumps = new Set();
  let caught = false;
  record(take, () => {
    const { act, board, rig } = take.p;
    if (act?.name === 'block' && !jumps.has(act)) {
      assert.ok(!rig.act?.landing, 'old step cleared at takeoff');
      jumps.add(act);
    }
    if (board && !act && rig.act?.landing?.t >= 0) caught = true;
  });
  assert.equal(jumps.size, 2);
  assert.ok(caught);
});

test('weight and descent speed change compression while the first plant stays on time', () => {
  function load(id, lb) {
    const take = new Take(L, { ...players[0], lb }, list.find(item => item.id === id), false);
    const frames = record(take, () => {
      const { rig } = take.p, d = rig.act?.landing;
      if (!(d?.t >= 0 && d.t < .25)) return null;
      return { sink: d.sink, hips: rig.bone('Pelvis', [0, 0, 0])[1], t: take.t };
    }).filter(Boolean);
    return { sink: Math.max(...frames.map(f => f.sink)), low: Math.min(...frames.map(f => f.hips)), at: frames[0].t };
  }
  for (const id of ['jumper', 'rebound-two', 'layup', 'hang-two']) {
    const light = load(id, 165), heavy = load(id, 275);
    assert.equal(heavy.at, light.at, id);
    assert.ok(heavy.sink > light.sink && heavy.low < light.low, id);
    assert.ok(heavy.sink <= .042, 'bounded extra leg compression');
  }
  assert.ok(load('dunk-plant-two', 215).sink > load('jumper', 215).sink);
});
