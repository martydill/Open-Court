// The parts of the motion library the simulation reads: where a clip puts the body and the ball.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { MoveLib, Rig, unpack } from '../src/animation/anim.js';
import { clamp, sm } from '../src/math.js';
import { lib, motionJson, DT } from './helpers.js';

const near = (a, b, e = 1e-6) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < e, `${a} vs ${b}`));

test('clamp and smoothstep', () => {
  assert.equal(clamp(5, 0, 1), 1); assert.equal(clamp(-5, 0, 1), 0); assert.equal(clamp(.3, 0, 1), .3);
  assert.equal(sm(0, 2, -1), 0); assert.equal(sm(0, 2, 1), .5); assert.equal(sm(0, 2, 3), 1);
});
test('unpack reads base64 as the named type', () => {
  const b64 = Buffer.from(new Int16Array([1, -2, 300]).buffer).toString('base64'); const a = unpack(b64, ['int16']);
  assert.ok(a instanceof Int16Array); assert.deepEqual([...a], [1, -2, 300]);
});

describe('clips', () => {
  test('every clip the game plays exists', () => {
    for (const n of ['shot', 'shot~', 'layup', 'layup~', 'block', 'idle', 'idle2', 'cheer1', 'cheer2', 'arms', 'pump', 'clap', 'clap2', 'sad', 'angry', 'deny']) assert.ok(lib().clips[n], n);
  });
  test('sampling before the start or after the end holds the end frame', () => {
    const L = lib(), d = L.clips.layup.dur;
    near(L.root('layup', -1, []), L.root('layup', 0, [])); near(L.root('layup', d + 5, []), L.root('layup', d, []));
    near(L.ballAt('layup', d + 5, []), L.ballAt('layup', d, []));
  });
  test('left-handed clips mirror left and right only', () => {
    const L = lib(); for (const t of [0, .4, .9]) {
      const [x, y, z] = L.root('layup', t, []); near(L.root('layup~', t, []), [-x, y, z]);
      const b = L.ballAt('layup', t, []); near(L.ballAt('layup~', t, []), [-b[0], b[1], b[2]]);
    }
  });
  test('the shot table interpolates between its frames', () => {
    const L = lib(), a = [...L.shotRow(10 / 60, [])], b = [...L.shotRow(11 / 60, [])], m = L.shotRow(10.5 / 60, []);
    near(m, a.map((v, i) => (v + b[i]) / 2), 1e-6); assert.ok(L.shotRow(99, []).every(Number.isFinite));
  });
  test('a hand turns continuously between frames on a behind-the-back dribble', () => {
    const L = lib();
    for (const name of ['behind', 'behind~']) {
      const c = L.clips[name], hand = name === 'behind' ? 1 : 0;
      const sample = i => L.grip(name, i * c.dur / (c.n - 1), hand);
      for (let i = .5; i < c.n - 1; i++) {
        const a = sample(i - .0001), b = sample(i + .0001);
        for (const key of ['f', 'n']) {
          near(a[key], b[key], .001);
          near([Math.hypot(...a[key])], [1], .001);
        }
      }
    }
  });
  test('building the library is repeatable', () => { const a = new MoveLib(motionJson()); assert.deepEqual(a.Q, lib().Q); assert.deepEqual(a.R, lib().R); });
});

describe('rig', () => {
  test('longer legs lift the hips, not the soles', () => {
    const r = new Rig(lib()); r.leg = 1.1; assert.ok(r.lift(1) > 1); assert.ok(Math.abs(r.lift(.105) - .105) < 1e-12);
  });
  test('a man standing still keeps moving', () => {
    const r = new Rig(lib()), at = () => r.bone('R Hand', [0, 0, 0]), pose = n => { for (let i = 0; i < n; i++) r.update({ x: 0, z: 0, yaw: 0, vf: 0, vl: 0, mode: 'idle2' }, DT); return at(); };
    let last = pose(120), way = 0; for (let i = 0; i < 8; i++) { const now = pose(30); way += Math.hypot(...now.map((v, k) => v - last[k])); last = now; } assert.ok(way > .02, `the hand went ${way} m in 4 s`);
  });
  test('bone reads a world position that follows the player', () => {
    const r = new Rig(lib()), pose = x => { r.update({ x, z: 0, yaw: 0, vf: 0, vl: 0, mode: 'idle' }, DT); return r.bone('Pelvis', [0, 0, 0]); };
    const a = pose(0), b = pose(3); assert.ok(a[1] > .7 && a[1] < 1.2, `pelvis at ${a[1]}`); assert.ok(Math.abs(b[0] - a[0] - 3) < .05);
  });
});
