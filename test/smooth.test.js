// He moves from one thing to the next without a jump: hands, hips and feet carry on from where they are.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Rig } from '../src/animation/anim.js';
import { DT, lib } from './helpers.js';

const L = lib(), at = (r, n) => r.bone(n, [0, 0, 0]), far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])), DEG = 180 / Math.PI;
const rig = () => { const r = new Rig(L); r.phase = 0; r.idleT = 1; return r; };
const still = { x: 0, z: 0, yaw: 0, vf: 0, vl: 0, mode: 'idle' };
const hand = (p, more = {}) => ({ p, f: [0, 0, 1], n: [1, 0, 0], w: 1, pole: [.5, -.5, 0], rate: 20, ...more });
// the furthest a bone gets from where it was heading, in metres a frame, over n frames of s(i)
function jerk(r, bone, n, s) { let a = null, b = null, most = 0; for (let i = 0; i < n; i++) { const o = s(i); r.update(o, DT); const c = at(r, bone).map((v, k) => v - [o.x, 0, o.z][k]); if (b) most = Math.max(most, Math.hypot(...c.map((v, k) => v - 2 * a[k] + b[k]))); b = a; a = c; } return most; }
// the turn of a bone from the way he faces, in degrees to his left
const turned = (r, bone, yaw = 0) => { const i = L.C[bone] * 9, y = Math.atan2(r.G[i + 2], r.G[i + 8]) - yaw; return Math.atan2(Math.sin(y), Math.cos(y)) * DEG; };

describe('a hand sent somewhere else', () => {
  const HIGH = [-.2, 2.1, .3], LOW = [-.15, 1.2, .4], settle = (r, h) => { for (let i = 0; i < 40; i++) r.update({ ...still, hands: [null, h] }, DT); };
  test('goes there from where it is', () => { const r = rig(); settle(r, hand(HIGH)); assert.ok(far(at(r, 'R Hand'), HIGH) < .05, 'he never got there'); const was = at(r, 'R Hand'); r.update({ ...still, hands: [null, hand(LOW)] }, DT); assert.ok(far(at(r, 'R Hand'), was) < .12, `${far(at(r, 'R Hand'), was)} m in one frame`); });
  test('and is there in a third of a second', () => { const r = rig(); settle(r, hand(HIGH)); for (let i = 0; i < 20; i++) r.update({ ...still, hands: [null, hand(LOW)] }, DT); assert.ok(far(at(r, 'R Hand'), LOW) < .06, `${far(at(r, 'R Hand'), LOW)} m off`); });
  test('unless the way there has been drawn', () => { const r = rig(); settle(r, hand(HIGH)); r.update({ ...still, hands: [null, hand(LOW, { exact: true })] }, DT); assert.ok(far(at(r, 'R Hand'), LOW) < .06); });
  test('gathers speed first, and does not set off at full tilt', () => { const r = rig(); for (let i = 0; i < 40; i++) r.update(still, DT); let was = at(r, 'R Hand'), v = 0, most = 0; for (let i = 0; i < 20; i++) { r.update({ ...still, hands: [null, hand(HIGH, { rate: 30 })] }, DT); const p = at(r, 'R Hand'), w = far(p, was) / DT; most = Math.max(most, w - v); v = w; was = p; } assert.ok(most < 5, `${most} m/s faster from one frame to the next`); });
  test('goes on for a moment the way it was going', () => { const r = rig(), up = i => hand([-.2, 1.2 + i * 3 * DT, .4], { rate: 20 }); let was; for (let i = 0; i < 20; i++) { was = at(r, 'R Hand'); r.update({ ...still, hands: [null, up(i)] }, DT); } const now = at(r, 'R Hand'), v = now[1] - was[1]; r.update({ ...still, hands: [null, hand([-.2, 1.2, .4])] }, DT); const next = at(r, 'R Hand')[1] - now[1]; assert.ok(v > .015 && next > v * .6, `${v / DT} m/s, and then ${next / DT}`); });
  test('stays with him when it is let go on the run', () => {
    const r = rig(), v = 7, s = i => ({ ...still, z: i * v * DT, vf: v }); for (let i = 0; i < 60; i++) r.update({ ...s(i), hands: [null, hand([-.2, 1.3, i * v * DT + .4])] }, DT);
    for (let i = 60; i < 72; i++) { r.update(s(i), DT); const z = at(r, 'R Hand')[2] - i * v * DT; assert.ok(z > -.45, `${z} m behind him`); }
  });
});

describe('from one movement to the next', () => {
  for (const bone of ['Pelvis', 'Head']) test(`a crouch does not drop his ${bone.toLowerCase()} at once`, () => { const r = rig(), v = 5, m = jerk(r, bone, 120, i => ({ ...still, z: i * v * DT, vf: v, crouch: i > 80 ? .08 : 0 })); assert.ok(m < .03, `${m} m`); });
  test('one clip takes over from another where that one was', () => { const r = rig(), m = jerk(r, 'R Hand', 90, i => ({ ...still, act: i < 30 ? null : i < 45 ? { name: 'behind', t: (i - 30) * DT } : { name: 'shot', t: (i - 45) * DT } })); assert.ok(m < .15, `${m} m`); });
  test('an arm on its way keeps its speed when another clip takes over', () => { const r = rig(); let a, b; for (let i = 0; i < 16; i++) { r.update({ ...still, act: { name: 'block', t: i * DT } }, DT); a = b; b = at(r, 'R Hand'); } const v = b.map((x, k) => x - a[k]); r.update({ ...still, act: { name: 'shot', t: 0 } }, DT); const c = at(r, 'R Hand').map((x, k) => x - b[k]), l = Math.hypot(...v); assert.ok(l > .03, `${l} m a frame is too slow to tell`); assert.ok(c.reduce((s, x, k) => s + x * v[k], 0) / l > l * .3, `${l} m a frame, and then ${Math.hypot(...c)}`); });
  test('his arms come down one way round after a block', () => { const r = rig(), v = 2, m = jerk(r, 'R Hand', 110, i => ({ ...still, x: i * v * DT, vl: v, act: i >= 40 && i < 70 ? { name: 'block', t: (i - 40) * DT } : null })); assert.ok(m < .12, `${m} m`); });
});

describe('footwork and hands between moves', () => {
  test('the last step of a stop follows a late turn without jumping sideways', () => {
    const r = rig(), f = { ex: -.3, ez: -.5, eh: .04, on: false };
    r.hl = 0;
    for (let i = 0; i < 15; i++) {
      const halt = { x: 0, z: 0, dx: 0, dz: 1, spread: .5, yaw: i < 12 ? 0 : 1.5, t: i * DT };
      const before = [f.x, f.z];
      r.stepping(1, f, { ...still, halt }, 0, 0, 0, DT);
      if (i >= 12) assert.ok(far([f.x, f.z], before) < .08, 'landing spot moved too far');
    }
  });

  test('a rebounder keeps his knees bent as he starts to dribble', () => {
    const r = rig();
    for (let i = 0; i < 30; i++) {
      r.update({ ...still, act: { name: 'block', t: .12 + i * DT }, legs: [-.1, .48, -.2, .62], lift: .15 }, DT);
    }
    const foot = at(r, 'R Foot');
    r.update(still, DT);
    assert.ok(far(foot, at(r, 'R Foot')) < .12, 'lost the bend in the air');
  });

  for (const [name, i] of [['shot', 0], ['shot~', 1]]) test(`the guide hand meets a low bounce on the way up in ${name}`, () => {
    const r = rig(), wrist = i ? 'R Hand' : 'L Hand', side = i ? -1 : 1, hands = [null, null];
    hands[i] = hand([.36 * side, 1.12, .3]);
    for (let j = 0; j < 30; j++) r.update({ ...still, hands }, DT);
    const before = at(r, wrist);
    for (let j = 0; j < 12; j++) {
      const y = Math.min(1.2, .28 + j * .15);
      hands[i] = hand([.18 * side, y, .42], { c: [0, y, .42], exact: true, join: true, rate: 26 });
      r.update({ ...still, yaw: j ? 0 : -side * .16, hands, act: { name, t: j * DT, gather: true } }, DT);
      if (!j) assert.ok(far(at(r, wrist), before) < .10, 'wrist went straight down');
    }
    assert.ok(far(at(r, wrist), hands[i].p) < .09, 'late to the ball');
  });
});

describe('interrupted actions', () => {
  for (const hz of [30, 60, 120]) test(`an interrupted jump keeps its height and momentum at ${hz} fps`, () => {
    const r = rig(), dt = 1 / hz;
    let was;
    for (let i = -Math.round(.35 * hz); i <= 0; i++) {
      was = at(r, 'Pelvis')[1];
      r.update({ ...still, act: { name: 'block', t: .35 + i * dt }, lift: .15 }, dt);
    }
    const high = at(r, 'Pelvis')[1], up = (high - was) / dt;
    r.update(still, dt);
    const next = (at(r, 'Pelvis')[1] - high) / dt;
    assert.ok(up > 1 && next > .5 * up && next < up, `${up} m/s, then ${next}`);
    for (let i = 1; i < hz; i++) r.update(still, dt);
    assert.ok(Math.abs(at(r, 'Pelvis')[1] - L.stand) < .04);
    for (const q of ['L', 'R']) assert.ok(Math.abs(r.sole(q)) < .015);
  });

  test('a new hand target near the wrist does not snap the arm toward the previous target', () => {
    const r = rig();
    for (let i = 0; i < 40; i++) r.update(still, DT);
    const low = at(r, 'R Hand');
    for (let i = 0; i < 15; i++) {
      const reach = hand([-.4, 1.7, .4], { w: .1, rate: 14, soft: 14 });
      r.update({ ...still, hands: [null, reach] }, DT);
    }
    let speed = 0;
    for (let i = 0; i < 6; i++) {
      const was = at(r, 'R Hand'), h = hand(low, { rate: 34, soft: 34 });
      r.update({ ...still, act: { name: 'block', t: .06 + i * DT }, hands: [null, h] }, DT);
      const next = far(at(r, 'R Hand'), was) / DT;
      assert.ok(next - speed < 7, `wrist accelerated from ${speed} to ${next} m/s`);
      speed = next;
    }
  });

  test('joining a block already in motion builds up to its takeoff speed', () => {
    const r = rig(), speed = [];
    for (let i = 0; i < 60; i++) r.update(still, DT);
    for (let i = 0; i < 6; i++) {
      const y = at(r, 'Pelvis')[1];
      r.update({ ...still, act: { name: 'block', t: .22 + i * DT } }, DT);
      speed.push((at(r, 'Pelvis')[1] - y) / DT);
    }
    assert.ok(speed[1] < 1.5 && speed[4] > 2, `takeoff speeds in m/s: ${speed}`);
  });

  test('a block can resume during its fade and blend out again', () => {
    const r = rig(), bones = ['Pelvis', 'L Hand', 'R Hand', 'L Foot', 'R Foot'];
    for (let i = 0; i < 45; i++) {
      const act = i < 21 || i >= 24 && i < 34 ? { name: 'block', t: i * DT } : null;
      const before = bones.map(n => at(r, n));
      r.update({ ...still, act }, DT);
      if (i === 24 || i === 34) bones.forEach((n, k) => {
        const d = far(at(r, n), before[k]);
        assert.ok(d < (k ? .15 : .05), `${n} moved ${d} m at frame ${i}`);
      });
    }
  });

  test('changing the turn of a shot blends from the previous facing', () => {
    for (const side of [-1, 1]) {
      const r = rig(), straight = rig();
      for (let i = -24; i <= 16; i++) {
        const act = i < 0 ? { name: 'block', t: (i + 24) * DT } : { name: 'shot', t: i * DT };
        straight.update({ ...still, act }, DT);
        r.update({ ...still, act, turn: i < 0 ? 0 : side * .7 }, DT);
        const angle = side * (turned(r, 'Pelvis') - turned(straight, 'Pelvis'));
        if (i === 0) assert.ok(Math.abs(angle) < 2, `turned ${angle} degrees at once`);
        if (i === 16) assert.ok(Math.abs(angle - .7 * DEG) < 1);
      }
    }
  });

  test('a behind-the-back dribble leaves the running stride uninterrupted', () => {
    for (const name of ['behind', 'behind~']) {
      const run = rig(), dribble = rig();
      for (let i = -60; i < 60; i++) {
        const s = { ...still, vf: 5, z: 5 * i * DT };
        run.update(s, DT);
        dribble.update({ ...s, act: i >= 0 && i < 30 ? { name, t: i * DT, low: 0, fade: .1 } : null }, DT);
        for (const n of ['Pelvis', 'L Toe0', 'R Toe0']) {
          const d = far(at(run, n), at(dribble, n));
          assert.ok(d < .005, `${name}: ${n} off by ${d} m at frame ${i}`);
        }
      }
    }
  });
});

describe('sideways at a run', () => {
  const go = (v, a, more) => { const r = rig(), vf = Math.cos(a) * v, vl = Math.sin(a) * v; let n = 0, was = 0; for (let i = 0; i < 180; i++) { r.update({ ...still, x: vl * i * DT, z: vf * i * DT, vf, vl, ...more }, DT); if (i > 60) n += (r.phase - was + 1) % 1; was = r.phase; } return { r, pace: n / (119 * DT) }; };
  for (const g of [1, -1]) test(`he turns his hips and runs, and his chest stays with his man (${g > 0 ? 'left' : 'right'})`, () => { const { r, pace } = go(3.9, g * Math.PI / 2); assert.ok(g * turned(r, 'Pelvis') > 55, `hips ${turned(r, 'Pelvis')}`); assert.ok(Math.abs(turned(r, 'Spine2')) < 65, `chest ${turned(r, 'Spine2')}`); assert.ok(pace < 2.4, `${pace} strides a second`); });
  test('but slides when there is time for it', () => assert.ok(Math.abs(go(1.6, Math.PI / 2).r.hips) < .05));
  test('and stays square to the ball when he has it', () => assert.equal(go(3.9, Math.PI / 2, { drib: { w: 1, ph: 0, left: 1, mix: { dbA: 1 } } }).r.hips, 0));
  test('straight back he backpedals', () => assert.ok(Math.abs(go(3.2, Math.PI).r.hips) < .05));
});

describe('changing direction', () => {
  test('hips brake into a reversal at the same pace across frame rates', () => {
    const ends = [30, 60, 120].map(hz => {
      const r = rig(); let speed = 0, peak = 0;
      for (let i = 0; i < hz; i++) {
        const vl = i < hz / 2 ? 4 : -4, before = r.hips ?? 0;
        const next = (r.sidle({ vf: 0, vl }, 4, 1 / hz) - before) * hz;
        assert.ok(Math.abs(next) <= 7.001);
        peak = Math.max(peak, Math.abs(next - speed)); speed = next;
        if (i === hz / 2 - 1) assert.ok(r.hips > 1.45);
      }
      assert.ok(peak < 4 && r.hips < -1.4);
      return r.hips;
    });
    assert.ok(Math.max(...ends) - Math.min(...ends) < .01);
  });
  test('a new look and a nod gather speed and still reach the other side', () => {
    const r = rig();
    for (let i = 0; i < 60; i++) {
      const side = i < 30 ? 1 : -1, yaw = r.look[0], nod = r.nod[0];
      r.update({ ...still, look: [10 * side, 1.85, 0], nod: [.2 * side, 0, 0] }, DT);
      if (i === 30) {
        assert.ok(yaw > 1 && nod > .19);
        assert.ok(Math.abs(r.look[0] - yaw) < .08);
        assert.ok(Math.abs(r.nod[0] - nod) < .08);
      }
    }
    assert.ok(r.look[0] < -1 && r.nod[0] < -.19);
  });
  test('a target just behind either shoulder leaves the head facing forward', () => {
    for (const side of [-1, 1]) {
      const r = rig();
      for (let i = 0; i < 45; i++) {
        r.G[L.C.Spine2 * 9 + 8] = 1;
        r.gaze({ ...still, look: [.01 * side, 1.85, -5] }, DT);
      }
      assert.ok(Math.abs(r.look[0]) < .001);
    }
  });
});

describe('carrying a stride into a change of direction', () => {
  // Feed known poses through the same two-sample history as the gait mixer.
  const pose = (y, turn, sign = 1) => {
    const q = new Float32Array(L.n * 4);
    for (let i = 0; i < L.n; i++) q[4 * i + 3] = sign;
    for (const i of [L.C.Spine2, L.C['L Thigh']]) {
      q[4 * i + 1] = sign * Math.sin(turn / 2);
      q[4 * i + 3] = sign * Math.cos(turn / 2);
    }
    return { q, r: [0, y, 0] };
  };
  const push = { ...still, cut: { room: 1 } };
  const moving = (h, sign = 1) => {
    const r = rig();
    r.sx = r.sz = 0;
    r.carry(pose(1 - h, -h, sign), h, false, still);
    r.carry(pose(1, 0), h, false, still);
    return r;
  };
  for (const hz of [30, 60, 120]) test(`continues up into a stop at ${hz} Hz, even after a shorter step`, () => {
    const dt = 1 / hz, r = moving(dt / 2), a = pose(1, 0);
    r.carry(a, dt, false, { ...still, halt: {} });
    assert.ok(a.r[1] > 1 && a.r[1] < 1 + dt);
    assert.ok(a.q[L.C.Spine2 * 4 + 1] > a.q[L.C['L Thigh'] * 4 + 1]);
    for (let t = 0; t < .15; t += dt) r.carry(pose(.95, .3), dt, false, still);
    assert.deepEqual(r.kept.q, pose(.95, .3).q);
  });
  test('equivalent quaternion signs take the same short turn', () => {
    const turn = (old, next) => {
      const a = pose(.95, .4, next);
      moving(DT, old).carry(a, DT, false, push);
      return a.q;
    };
    const q = turn(1, 1);
    assert.ok(q[4 * L.C.Spine2 + 1] > 0 && q[4 * L.C.Spine2 + 1] < Math.sin(.2));
    for (const signs of [[1, -1], [-1, 1], [-1, -1]]) assert.equal(far(q, turn(...signs)), 0);
  });
  test('a reset or a move across the floor discards the old velocity', () => {
    for (const [s, dt] of [[push, 0], [{ ...push, x: 3 }, DT]]) {
      const r = moving(DT);
      r.carry(pose(.7, .5), dt, false, s);
      const a = pose(.8, .3);
      r.carry(a, DT, false, push);
      assert.deepEqual(a, pose(.8, .3));
    }
  });
});
