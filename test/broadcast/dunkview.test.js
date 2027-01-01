import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DT, game } from '../helpers.js';
import { TEAMS } from '../../src/game/league.js';
import { chooseView, dunkView } from '../../src/broadcast/dunkview.js';
import { Highlights } from '../../src/broadcast/highlights.js';
import '../page.js';
const { Recorder } = await import('../../src/broadcast/recorder.js');

// An open windmill from either side. The low camera sees the dunker's
// back in one direction and the ball in the other.
function windmill(x, left, zc) {
  const G = game({ teams: [TEAMS[0], TEAMS[TEAMS.length / 2]], seed: 1234, len: 180, dunk: 'windmill' });
  const players = G.p.map(p => ({ bm: new Float32Array(p.rig.L.bones.length * 16) }));
  const ball = { position: {}, quaternion: { x: 0, y: 0, z: 0, w: 1 } };
  const recorder = new Recorder(players, ball, { tilt: [0, 0] }, []);
  const p = G.p[1];
  G.p.forEach((q, i) => Object.assign(q, { x: (i % 5 - 2) * 2.4, z: i < 5 ? 2.8 : 6.2, yaw: 0 }));
  Object.assign(p, { x, z: G.hoop(0) - 3.4, yaw: Math.atan2(-x, 3.4) });
  G.phase = 'live'; G.poss = 0; G.give(p, 'hold'); G.poseAll(DT); G.flight.step(DT);
  G.shooting.handed = () => left; G.acting.r = () => .99; G.rnd = () => .5;
  p.vz = 4; G.dunks.start(p, false);
  for (let i = 1; i < 65; i++) {
    G.ev.length = 0; G.step(DT);
    const b = G.ball, [x, y, z] = b.drawn || [b.x, b.y, b.z];
    Object.assign(ball.position, { x, y, z: z + zc });
    G.p.forEach((q, j) => q.rig.write(players[j].bm));
    recorder.add(G);
    const score = G.ev.find(e => e.n === 'score');
    if (score) {
      const c = new Highlights().basket(G, score, false).clips.at(-1);
      return { G, recorder, c: { ...c, score: c.t } };
    }
  }
  assert.fail('No score recorded');
}

test('both hands keep the ball visible without changing the recorded pose or game', () => {
  for (const left of [false, true]) {
    const zc = left ? -.18 : .35;
    const { G, recorder, c } = windmill(left ? -.35 : .35, left, zc);
    const before = recorder.players.map(p => p.bm.slice()), pos = { ...recorder.ball.position };
    const dice = G.rnd; G.rnd = () => assert.fail('rolled the game dice');
    for (const aspect of [16 / 9, 9 / 16]) for (const roll of [0, .36, .72, .99]) {
      const v = chooseView(recorder, G.p, c, aspect, aspect < .85, zc, roll);
      assert.ok(v === 1 || v === 4, 'blocked windmill angle ' + v);
    }
    G.rnd = dice;
    assert.deepEqual(recorder.ball.position, pos);
    assert.deepEqual(recorder.players.map(p => p.bm), before);
    recorder.clear();
    assert.equal(recorder.sample(c.t, zc), null);
    assert.equal(chooseView(recorder, G.p, c, 1, false, zc, .36), 2);
  }
});

test('the low angle remains available for the opposite approach', () => {
  const { G, recorder, c } = windmill(-.35, false, 0);
  assert.equal(chooseView(recorder, G.p, c, 16 / 9, false, 0, 0), 2);
  assert.equal(recorder.sample(c.t - 2, 0), null);
});

test('the four paths mirror across the court and keep their phone lenses', () => {
  for (const v of [1, 2, 3, 4]) {
    const at = (team, z, tall) => dunkView(v, 1, team, .55, { x: .25, y: 2, z }, tall);
    const home = at(0, 12, false), away = at(1, -12, false);
    assert.equal(home.z, -away.z); assert.equal(home.tz, -away.tz);
    assert.ok(at(0, 12, true).fov > home.fov);
  }
});

test('a defender in front of the clear side camera changes the cut', () => {
  const { G, recorder, c } = windmill(.35, false, 0);
  const pick = () => chooseView(recorder, G.p, c, 16 / 9, false, 0, 0);
  assert.equal(pick(), 1);
  // Move the recorded defender to the near side of the lane.
  for (let i = 0; i < recorder.n; i++) {
    const m = recorder.bones[i], k = (i * G.p.length + 5) * 2;
    for (let j = 5 * recorder.size; j < 6 * recorder.size; j += 16) {
      m[j + 12] += -1.9 - recorder.feet[k];
      m[j + 14] += G.hoop(0) - 2.3 - recorder.feet[k + 1];
    }
  }
  assert.notEqual(pick(), 1);
});
