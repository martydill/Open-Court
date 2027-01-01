import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DT, empty, game, put } from '../helpers.js';
import { apart } from '../solid.js';
import { gap } from '../../src/math.js';
import { Face } from '../../src/animation/face.js';
import { TEAMS } from '../../src/game/league.js';
import { react } from '../../src/game/reactions.js';

function matchup() {
  const G = empty(), p = put(G.p[6], 0, 5), h = put(G.p[1], 0, 6.4);
  G.phase = 'live';
  G.give(h, 'drib');
  p.A.ctx = 'onBall';
  Object.assign(G.ball, { x: .45, y: .25, z: h.z });
  return { G, p, h, b: G.ball };
}

test('the head stays on the handler through a bounce and the eyes lead on the crossover', () => {
  const { G, p, h, b } = matchup();
  const face = new Face(p), head = () => G.posing.gaze(G.posing.frame(p));
  face.glance = 1;
  const low = head();
  assert.ok(low[1] > h.s);
  b.y = .92;
  assert.deepEqual(head(), low);
  assert.deepEqual(face.target(G, DT), low);
  h.cr = { t: .09, d: .20 };
  b.y = .32;
  const eyes = face.target(G, DT);
  assert.ok(low[1] > head()[1] && head()[1] > eyes[1]);
  assert.ok(eyes[0] > head()[0] && head()[0] > low[0]);
  h.cr = null;
  h.act = { name: 'layup' };
  Object.assign(b, { st: 'act', y: 2.05 });
  assert.deepEqual(head(), [b.x, b.y, b.z]);
  Object.assign(b, { own: null, st: 'free', shot: { by: h }, y: 2.94 });
  assert.deepEqual(face.target(G, DT), [b.x, b.y, b.z]);
});

test('a defender loads towards the cut and trades hands smoothly across the body', () => {
  const { G, p, h, b } = matchup();
  function stance(x, y) {
    h.vx = 3 * x;
    Object.assign(b, { x, y });
    const f = G.posing.frame(p), pose = { shift: 0, seat: 0, sink: 0, twist: 0, bow: 0, shrug: 0 };
    G.posing.hands.guarding(f);
    react(G, f, pose);
    return { ...pose, hands: f.H.map(hand => hand.p[1]) };
  }
  const left = stance(.53, .3), right = stance(-.53, .3), centre = stance(0, .3);
  assert.ok(left.shift > 0 && right.shift < 0 && left.twist > 0 && right.twist < 0);
  assert.ok(left.hands[0] < centre.hands[0] && centre.hands[0] < right.hands[0]);
  assert.ok(left.hands[1] > centre.hands[1] && centre.hands[1] > right.hands[1]);
  assert.deepEqual(left.hands, stance(.53, .92).hands);
  b.st = 'hold';
  const high = stance(.53, 1.85);
  assert.ok(high.sink < left.sink && high.shrug > left.shrug);
  assert.ok(high.hands.every((y, i) => y > left.hands[i]));
});

test('Soto clears Imani’s thigh through takeoff and release without snapping his wrist', () => {
  const G = game({ teams: [TEAMS[0], TEAMS[TEAMS.length / 2]], seed: 1234, len: 180 });
  const shooter = G.p[1], defender = G.p[6], rig = defender.rig;
  const bone = (rig, name) => rig.bone(name, [0, 0, 0]);
  let last, velocity;
  for (let i = 1; i <= 936; i++) {
    G.step(DT);
    if (i < 929) continue;
    const hip = bone(shooter.rig, 'R Thigh'), knee = bone(shooter.rig, 'R Calf');
    const elbow = bone(rig, 'L Forearm'), wrist = bone(rig, 'L Hand');
    const { Ha, hd } = rig.L.arm[0];
    const palm = wrist.map((v, j) => v + .09 * rig.s * hd.reduce((s, a, k) => s + a * rig.G[9 * Ha + 3 * j + k], 0));
    assert.equal(defender.act.name, 'block');
    assert.equal(shooter.act.name, 'layup');
    assert.ok(apart(elbow, wrist, hip, knee) > .12, 'forearm at ' + i);
    assert.ok(apart(wrist, palm, hip, knee) > .11, 'palm at ' + i);
    const here = [wrist[0] - defender.x, wrist[1], wrist[2] - defender.z];
    const step = last && here.map((v, j) => v - last[j]);
    if (velocity) assert.ok(gap(step, velocity) < .12, 'wrist jump at ' + i);
    last = here;
    velocity = step;
    if (i === 932) {
      const { st, shot, x, y, z } = G.ball;
      assert.equal(st, 'free');
      assert.equal(shot.by, shooter);
      assert.ok(gap([x, y, z], [1.9556, 2.9874, 11.1897]) < .001);
    }
  }
});
