import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Take, catalogue, record } from '../../src/debug/takes.js';
import { TEAMS } from '../../src/game/league.js';
import { traffic, lateral } from '../../src/game/rim-contact.js';
import { DT, HOOP, empty, events, lib, put, until } from '../helpers.js';

const L = lib(), items = catalogue(L);
function watch(id, mirror) {
  const take = new Take(L, TEAMS[0].roster[0], items.find(i => i.id === id), mirror);
  const { p, partner } = take;
  let a, high = 0, span = 0, last, released, landed, catchY, freeY, protectedFrames = 0;
  const foot = i => p.rig.bone(i ? 'R Foot' : 'L Foot', [0, 0, 0]);
  record(take, () => {
    if (!p.act?.dunk) return;
    a = p.act;
    if (a.vault > .75) {
      high = Math.max(high, a.vault);
      span = Math.max(span, Math.abs(foot(0)[0] - foot(1)[0]));
    }
    if (a.protect && a.hg) protectedFrames++;
    if (a.snag) {
      const y = foot(a.snag.i)[1];
      catchY ??= y;
      if (a.snag.t < .30) freeY = Math.max(freeY || 0, y);
    }
    if (a.done && last && !a.ld) assert.ok(Math.hypot(p.x - last.x, p.z - last.z) < .10, id);
    if (a.dropped && !released) released = last;
    if (a.ld && !landed) landed = { x: p.x, z: p.z };
    last = { x: p.x, z: p.z };
  });
  assert.ok(a.done && landed);
  return { a, partner, high, span, released, landed, catchY, freeY, protectedFrames };
}

for (const mirror of [false, true]) {
  test('a planted screen opens both hips while a brush lets him run through, mirror ' + mirror, () => {
    const screen = watch('over-screen', mirror), brush = watch('rim-brush', mirror);
    assert.ok(screen.high > .9 && screen.span > .85);
    assert.ok(screen.a.screen === screen.partner);
    assert.ok(brush.a.body.v > 1.5 && brush.a.body.v < 3.2);
    assert.equal(brush.a.hg, 0);
    assert.equal(brush.protectedFrames, 0);
  });

  test('a passing runner clears the landing without a sideways push, mirror ' + mirror, () => {
    const { a, protectedFrames } = watch('rim-traffic', mirror);
    assert.ok(protectedFrames >= 10 && a.dropped && a.hg < .5);
    assert.ok(a.clearFor >= .13);
    assert.ok(!a.exit && !a.snag);
  });

  test('a fallen player draws a longer hold and a sideways landing, mirror ' + mirror, () => {
    for (const id of ['rim-collision', 'rim-seated', 'rim-tangle']) {
      const { a, partner, released, landed, catchY, freeY } = watch(id, mirror);
      assert.ok(a.dropped && a.hg > .58 && a.hg < 1.4);
      assert.ok(a.under === partner);
      const across = (landed.x - released.x) * a.uz - (landed.z - released.z) * a.ux;
      assert.ok(across * Math.sign(a.exit.speed) > .38);
      if (id === 'rim-collision') assert.ok(a.body.v > 3.2);
      if (id === 'rim-tangle') {
        assert.ok(a.snag && a.snag.gap < .24);
        assert.ok(freeY > catchY + .13);
      } else if (id === 'rim-seated') assert.ok(!a.snag);
    }
  });
}

test('the landing decision needs no pose and avoids the occupied side at either basket', () => {
  for (const dir of [-1, 1]) {
    const G = empty();
    for (const player of G.p) player.z = 0;
    const p = put(G.p[0], 0, dir * (HOOP - .25));
    const q = put(G.p[5], 0, p.z);
    put(G.p[6], .78, p.z);
    const a = { done: true, t: 1, off0: .6, hg: .5, swing: { speed: 0 }, ux: 0, uz: dir };
    traffic(G, p, a, DT);
    assert.ok(a.protect && a.under === q && a.exit.speed * dir < 0);
    assert.equal(Math.abs(lateral(a)), 0);
    a.hg += .19;
    traffic(G, p, a, DT);
    assert.ok(!a.protect && lateral(a) * dir < -.14);
    for (const flag of ['miss', 'lost', 'late', 'dropped']) {
      const b = { ...a, [flag]: true, exit: null };
      traffic(G, p, b, DT);
      assert.ok(!b.protect && !b.exit);
    }
  }
});

test('a made dunk in live play can protect a fallen player without a button hold', () => {
  for (const dunk of ['one', 'two', 'reverse']) {
    const G = empty({ user: true, dunk });
    const p = put(G.p[0], 0, HOOP - 3.5, { vz: 5.5 });
    G.poss = 0;
    G.give(p, 'hold');
    G.shooting.onTarget = () => true;
    G.dunks.start(p, false);
    const a = p.act;
    assert.ok(a.user && !G.controls.held);
    until(G, () => a.t > a.rel - .19, 2);
    const q = put(G.p[5], .05, HOOP - .3, { vx: 0, vz: 0 });
    G.falls.start(q, .18, 1, 'flat');
    until(G, () => a.ld, 3);
    assert.ok(a.under === q && a.hg >= .58 && a.dropped, dunk);
    assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > .75, dunk);
    assert.equal(events(G, 'technical').length, 0);
  }
});
