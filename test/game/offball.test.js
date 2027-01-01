import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DT, empty, game, put } from '../helpers.js';
import { react } from '../../src/game/reactions.js';
import { balance } from '../../src/game/balance.js';

function wing(side) {
  const G = empty();
  G.phase = 'live'; G.poss = 0;
  const p = put(G.p[6], 0, 4), man = put(G.man(p), side * 2, 5);
  const passer = put(G.p[0], -side * 4, 9);
  G.give(passer, 'hold');
  Object.assign(G.ball, { x: passer.x, y: 1.25, z: passer.z });
  for (const q of [p, man]) { q.A.next = 20; q.A.ctx = q === p ? 'help' : 'offReady'; }
  return { G, p, man };
}

test('the help defender opens his arms smoothly from the first frame', () => {
  const G = game({ seed: 7 }), p = G.p[1];
  const previous = [];
  for (let i = 0; i < 12; i++) {
    G.step(DT);
    assert.equal(p.A.ctx, 'help');
    for (const [j, side] of ['L', 'R'].entries()) {
      const [x, y, z] = p.rig.bone(side + ' Hand', [0, 0, 0]);
      const wrist = [x - p.x, y, z - p.z], last = previous[j];
      if (last?.before) {
        const jump = Math.hypot(...wrist.map((v, k) => v - 2 * last.at[k] + last.before[k]));
        assert.ok(jump < .12, `${side} wrist at frame ${i} jumped by ${jump} m`);
      }
      previous[j] = { at: wrist, before: last?.at };
    }
  }
});

for (const sign of [-1, 1]) {
  test(`help defender keeps a wide base and checks both threats on side ${sign}`, () => {
    const { G, p, man } = wing(sign);
    const turns = [], shifts = [];
    const at = name => p.rig.bone(name, [0, 0, 0]);
    for (let i = 0; i < 210; i++) {
      G.t += DT; G.posing.step(p, DT);
      if (i < 60) continue;
      assert.equal(p.A.ctx, 'help');
      turns.push(p.rig.look[0] * sign);
      shifts.push(at('Pelvis')[0]);
      assert.ok(Math.abs(p.rig.sole('L')) < .016 && Math.abs(p.rig.sole('R')) < .016);
    }
    assert.ok(Math.max(...turns) - Math.min(...turns) > .28);
    assert.ok(Math.max(...shifts) - Math.min(...shifts) > .02);
    assert.ok(at('L Foot')[0] - at('R Foot')[0] > .5);
    assert.deepEqual([p.x, p.z, man.x, man.z], [0, 4, sign * 2, 5]);
  });

  test(`receiver shows the hand away from pressure on side ${sign}`, () => {
    const { G, man, p } = wing(sign);
    put(man, 0, 5); put(p, sign * 1.6, 5);
    for (let i = 0; i < 60; i++) { G.t += DT; G.posing.step(man, DT); }
    assert.equal(man.A.who, p);
    const f = G.posing.frame(man);
    react(G, f, { grip: f.GR, seat: 0, shift: 0, sink: 0, twist: 0, bow: 0, shrug: 0 });
    const free = sign > 0 ? 1 : 0;
    assert.ok(f.H[free].p[1] > f.H[1 - free].p[1] + .10);
  });
}

test('watchers lead a pass only until its arrival and leave the catch to the receiver', () => {
  const { G, p, man } = wing(1);
  Object.assign(G.ball, { st: 'pass', own: null, vx: 10, vz: -4, pass: { T: .5, t: .48, to: man } });
  const f = G.posing.frame(p), pose = { look: null, grip: f.GR, seat: 0, shift: 0, sink: 0, twist: 0, bow: 0, shrug: 0 };
  react(G, f, pose);
  assert.ok(Math.abs(pose.look[0] - G.ball.x - .20) < 1e-6);
  assert.ok(Math.abs(pose.look[2] - G.ball.z + .08) < 1e-6);
  G.ball.pass.t = .55;
  react(G, f, pose);
  assert.deepEqual(pose.look, [G.ball.x, G.ball.y, G.ball.z]);
  const catchPose = { look: [1, 1, 1] };
  react(G, { ...G.posing.frame(man), take: { had: true } }, catchPose);
  assert.deepEqual(catchPose.look, [1, 1, 1]);
});

test('a cutter absorbs contact before loading the opposite hip', () => {
  const { G, p } = wing(1);
  function contact(t) {
    const f = G.posing.frame(p), pose = { shift: 0, seat: 0, sink: 0, twist: 0 };
    f.hold = { q: { kind: 'feel', t, k: .9, side: 1 } };
    balance(f, pose);
    return pose;
  }
  const first = contact(.11), settled = contact(.48);
  assert.ok(first.shift < 0 && settled.shift > 0);
  assert.ok(first.sink > settled.sink && first.seat > settled.seat);
});

test('a runner leans into acceleration and sits back when slowing down', () => {
  // Compare the same stride at 2 m/s, changing only the previous
  // velocity. The rig receives the lean after balance and gait combine.
  function stride(previous) {
    const { G, p } = wing(1);
    Object.assign(p, { vz: previous, halts: false, tox: 0, toz: 2 });
    G.posing.pullUp(G.posing.frame(p), DT);
    p.vz = 2;
    G.posing.step(p, DT);
    assert.equal(p.vz, 2);
    return p.rig;
  }
  const start = stride(1.8), cruise = stride(2), brake = stride(2.2);
  assert.ok(start.lean > cruise.lean);
  assert.ok(start.seated < cruise.seated && brake.seated > cruise.seated);
  assert.equal(start.free, cruise.free);
  assert.equal(brake.free, cruise.free);
});

test('only an off-ball stop adds a second shoulder movement', () => {
  const { G, man } = wing(1);
  man.hl = { dx: .6, dz: .8, ahead: .8, t: .18 };
  function stop() {
    const f = G.posing.frame(man);
    const pose = { bow: 0, seat: 0, shift: 0, sink: 0, round: 0, twist: 0 };
    f.stop = 1;
    balance(f, pose);
    return pose;
  }
  const runner = stop();
  G.give(man, 'drib');
  const dribbler = stop();
  assert.ok(runner.round > 0 && runner.twist > 0);
  assert.equal(dribbler.round, 0);
  assert.ok(dribbler.sink > 0);
});
