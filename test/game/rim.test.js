// Follow the rim, the shooter and the ball independently through the grip.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DT, HOOP, empty, events, put, until } from '../helpers.js';
import { GRAVITY } from '../../src/game/court.js';

function finish(distance = 3.4, pounds = 215, dunk = 'two') {
  const G = empty({ user: true, dunk });
  const p = put(G.p[0], 0, HOOP - distance);
  p.pl = { ...p.pl, lb: pounds };
  G.poss = 0;
  G.give(p, 'hold');
  G.shooting.onTarget = () => true;
  G.dunks.start(p, false);
  const a = p.act;
  a.rim = null;
  G.controls.held = true;
  return { G, p, a };
}

test('the first frame of a dunk can be posed before the ball advances', () => {
  const { G, p } = finish(3.4, 215, 'double');
  G.poseAll(DT);
  for (const hand of ['L Hand', 'R Hand']) {
    assert.ok(p.rig.bone(hand, [0, 0, 0]).every(Number.isFinite));
  }
});

test('a fast approach drives the ball harder and carries the hips farther under the rim', () => {
  function watch(d) {
    const { G, a } = finish(d);
    until(G, () => a.done, 3);
    const speed = -G.ball.vy;
    until(G, () => a.hg > .32, 2);
    return { speed, angle: a.th };
  }
  const fast = watch(3.4), slow = watch(1.6);
  assert.ok(fast.speed > slow.speed && slow.speed > 0);
  assert.ok(fast.angle > slow.angle && slow.angle > 0);
});

test('forward motion continues from release into the swing without a second push', () => {
  for (const style of ['one', 'two', 'reverse']) {
    const { G, p, a } = finish(3.4, 215, style);
    const hips = () => p.rig.bone('Pelvis', [0, 0, 0])[2];
    until(G, () => a.t > a.rel - .04, 3);
    let z = hips(), speed;
    const approach = G.dunks.speed(a);
    until(G, () => a.hg > .06, 1, () => {
      const next = hips(), v = (next - z) / DT;
      if (speed != null) {
        assert.ok(v <= speed + .05, `${style} regains speed at ${a.t}`);
        assert.ok(v > speed * .72, `${style} brakes abruptly at ${a.t}`);
      }
      if (!a.hg) assert.ok(v > .20 * approach, `${style} stalls before the arms extend`);
      speed = v; z = next;
    });
    assert.ok(speed > 0);
  }
});

test('releasing the button before full reach keeps the remaining speed', () => {
  const { G, p, a } = finish();
  until(G, () => a.rt > .16, 3);
  const z = p.z, speed = a.gripSpeed;
  G.controls.held = false;
  G.step(DT);
  assert.ok(Math.abs((p.z - z) / DT - speed) < .02);
  until(G, () => !p.act, 2);
  assert.equal(events(G, 'hang').length, 0);
  assert.equal(events(G, 'land').length, 1);
});

test('a grab on either of the last two frames carries the free descent into the swing', () => {
  // At 60 Hz the two-foot takeoff can still catch at +17 frames.
  // The reverse reaches the same limit two frames sooner.
  for (const [style, last] of [['plant-two', 17], ['reverse', 15]]) {
    for (const press of [last - 1, last, last + 1]) {
      const { G, p, a } = finish(3.4, 215, style);
      G.controls.held = false;
      until(G, () => a.done, 3);
      const hips = () => p.rig.bone('Pelvis', [0, 0, 0]);
      let prev = hips(), speed;
      for (let frame = 1; frame < press; frame++) {
        G.step(DT);
        const next = hips();
        speed = (next[2] - prev[2]) / DT;
        prev = next;
      }
      G.controls.held = true;
      const head = () => p.rig.bone('Head', [0, 0, 0])[2];
      let lastHead = head();
      if (press <= last) {
        until(G, () => a.hg > .05, .3, () => {
          const next = hips(), v = (next[2] - prev[2]) / DT;
          assert.ok(v > speed * .75 && v <= speed + .05, style + ' changed speed on the catch');
          assert.ok(next[1] - prev[1] < .035, style + ' popped up to the rim');
          const z = head();
          assert.ok(Math.abs(z - lastHead) < .10, style + ' snapped the torso back');
          lastHead = z;
          speed = v;
          prev = next;
        });
        G.controls.held = false;
      }
      until(G, () => !p.act, 2);
      const caught = press <= last ? 1 : 0;
      assert.equal(events(G, 'hang').length, caught);
      assert.equal(events(G, 'drop').length, caught);
      assert.equal(events(G, 'land').length, 1);
    }
  }
});

test('a standing reverse eases into the grip before the elbows straighten', () => {
  const { G, p, a } = finish(1.5, 215, 'standrev');
  G.controls.held = false;
  until(G, () => a.done, 3);
  for (let frame = 1; frame < 10; frame++) G.step(DT);
  G.controls.held = true;
  let height = p.rig.py;
  until(G, () => a.hg > .06, .4, () => {
    assert.ok(p.rig.py - height < .035, 'jumped up to the hanging pose');
    height = p.rig.py;
  });
});

test('the hinge carries body weight and dynamic tension without a second strike', () => {
  function watch(lb) {
    const { G, a } = finish(3.4, lb);
    until(G, () => a.hg > .6, 3);
    const angle = G.hoops.rim[0].a;
    assert.equal(G.hoops.rim[1].a, 0);
    assert.equal(events(G, 'hang').length, 1);
    assert.equal(events(G, 'rim').length, 1);
    return angle;
  }
  const heavy = watch(270), light = watch(175);
  assert.ok(heavy > light && light > 0 && heavy < .4);
});

for (const [time, direction] of [[.12, 1], [.7, -1]]) {
  test('letting go on the ' + (direction > 0 ? 'forward swing' : 'backswing') + ' carries momentum to the floor', () => {
    const { G, p, a } = finish();
    until(G, () => a.hg >= time, 3);
    const z = p.z, speed = a.swing.speed;
    assert.ok(speed * direction > .3);
    G.controls.held = false;
    G.step(DT);
    const { duration } = a.fall;
    assert.ok(duration > .2 && duration < .5);
    assert.ok(Math.abs(p.z - z - speed * DT) < 1e-6);
    until(G, () => a.ld, 1);
    assert.ok(Math.abs(a.dt - duration) < DT + 1e-6);
    assert.ok(Math.abs(p.z - z - speed * duration) <= Math.abs(speed) * DT);
    assert.equal(events(G, 'drop').length, 1);
    assert.equal(events(G, 'land').length, 1);
    assert.equal(events(G, 'dunk').length, 1);
    until(G, () => !p.act, 1);
    assert.ok(Math.abs(p.vz) < .01);
  });
}

test('the swing loses energy and the hinge settles consistently at different frame rates', () => {
  function simulate(hz) {
    const { G, a } = finish();
    const rim = G.hoops.rim[0];
    const length = 1.2;
    a.swing = { length, omega: 1.8 };
    const energy = () => .5 * a.swing.omega ** 2 + GRAVITY / (.68 * length) * (1 - Math.cos(a.th));
    const first = energy();
    rim.v = 3.5;
    for (let i = 0; i < hz; i++) {
      a.hg += 1 / hz;
      G.dunks.swing(a, 1 / hz);
      if (i < hz / 2) rim.load = 1.1;
      G.hoops.step(1 / hz);
    }
    assert.ok(energy() < first * .2);
    return [a.th, a.swing.speed, rim.a, rim.v];
  }
  const reference = simulate(120);
  for (const rate of [30, 60]) simulate(rate).forEach((x, i) => assert.ok(Math.abs(x - reference[i]) < 1e-6));
});
