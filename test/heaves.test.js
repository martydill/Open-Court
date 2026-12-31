// Long shots use the same clock, scoring and controls as jumpers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Take, catalogue, record } from '../src/debug/takes.js';
import { TEAMS } from '../src/game/league.js';
import { empty, fly, HOOP, lib, put, until } from './helpers.js';

function setup(d, { user = true, team = 0, three = 70, run = 0, roll = .5 } = {}) {
  const G = empty({ user }), dir = G.dir(team);
  const p = put(G.p[team * 5], 0, dir * (HOOP - d), { yaw: team ? Math.PI : 0, vz: dir * run });
  p.a = { ...p.a, three };
  p.has = { ...p.has, deadeye: false };
  G.poss = team;
  G.give(p, run ? 'drib' : 'hold');
  G.rnd = () => roll;
  return { G, p };
}

test('range depends on the shooter and the basket being attacked', () => {
  const kind = (d, options) => {
    const { G, p } = setup(d, options);
    G.shooting.shoot(p);
    return p.act.kind;
  };
  for (const team of [0, 1]) {
    const player = { team, user: !team };
    assert.equal(kind(8, { ...player, run: 4 }), 'pullup');
    assert.equal(kind(HOOP - 1, player), 'heave');
    assert.equal(kind(HOOP, { ...player, run: 4 }), 'runner');
    assert.equal(kind(HOOP, { ...player, roll: .96 }), 'overhand');
    assert.equal(kind(24, { ...player, run: 5, three: 99 }), 'overhand');
    const elite = kind(HOOP, { ...player, three: 97 });
    assert.ok(!elite || elite === 'quick');
  }
});

test('a perfectly timed full-court toss is still a long shot and counts for three', () => {
  const { G, p } = setup(24);
  G.controls.press('shoot');
  const a = p.act;
  assert.equal(a.kind, 'overhand');
  assert.equal(G.controls.hold, a);
  until(G, () => a.t >= .57, 1);
  G.controls.release('shoot');
  const chance = G.shooting.chance(p, a, 0, true);
  assert.ok(chance > 0 && chance < .1);
  G.rnd = () => .001;
  until(G, () => G.ball.shot, 1);
  assert.equal(G.controls.meter.good, 2);
  assert.equal(G.ball.shot.kind, 'overhand');
  assert.equal(G.ball.shot.pts, 3);
  assert.ok(G.ball.vz > 10);
  fly(G, () => G.score[0] > 0);
  assert.equal(G.score[0], 3);
});

test('a tap still fakes a heave', () => {
  const { G, p } = setup(14);
  G.controls.press('shoot');
  G.controls.release('shoot');
  assert.ok(p.act.fake);
  until(G, () => !p.act, 1);
  assert.equal(G.ball.own, p);
  assert.equal(G.ball.shot, null);
});

const L = lib(), list = catalogue(L);
for (const kind of ['runner', 'heave', 'overhand']) test(kind + ' follows the ball through release on either side', () => {
  for (const mirror of [false, true]) {
    const take = new Take(L, TEAMS[0].roster[0], list.find(item => item.id === kind), mirror);
    const { p, G } = take, b = G.ball, side = take.left ? 'L ' : 'R ', other = take.left ? 'R ' : 'L ';
    const at = bone => p.rig.bone(bone, [0, 0, 0]);
    const reach = hand => Math.hypot(...at(hand + 'Hand').map((v, j) => v - (b.drawn || [b.x, b.y, b.z])[j]));
    let windup = false, release = false, finish = false;
    record(take, () => {
      const a = p.act;
      if (!a) return;
      assert.equal(a.kind, kind);
      if (a.t > .22 && !a.done) {
        assert.ok(reach(side) < .21);
        if (kind === 'heave') assert.ok(reach(other) < .21);
      }
      if (kind === 'runner') {
        if (at(side + 'Toe0')[1] > .10 && at(other + 'Toe0')[1] < .04 && a.t < a.arc[0]) windup = true;
        if (!a.done && at(side + 'Calf')[1] > at(other + 'Calf')[1] + .23 && p.z > a.z + .55) release = true;
        if (a.done && p.z > a.z + 1.3) finish = true;
      } else if (kind === 'heave') {
        if (!a.done && b.y < 1.08 * p.s) windup = true;
        if (!a.done && a.t > .60 && b.y > 2 * p.s && Math.abs(b.x - p.x) < .03) release = true;
        if (a.done && ['L ', 'R '].every(s => at(s + 'Hand')[2] > p.z + .55 * p.s)) finish = true;
      } else {
        if (!a.done && b.z < p.z - .08 && at(other + 'Hand')[2] > p.z + .32) windup = true;
        if (!a.done && a.t > .60 && b.y > at('Head')[1] + .3 && b.z > p.z) release = true;
        if (a.done && (at(side + 'Hand')[0] - p.x) * (take.left ? -1 : 1) > .04) finish = true;
      }
    });
    assert.ok(windup, 'gather and windup');
    assert.ok(release, 'drive into release');
    assert.ok(finish, 'follow-through');
  }
});
