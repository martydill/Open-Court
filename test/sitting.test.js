// The men on the bench: how a body sits on a chair and gets up from it.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { Sitter, POSES } from '../src/animation/sitting.js';
import { TEAMS } from '../src/game/league.js';
import { lib, DT } from './helpers.js';

const BUILD = TEAMS[0].roster[6].look.b, SEAT = { x: 0, z: 0, yaw: 0, h: .485 };
const run = (r, s, n) => { for (let i = 0; i < n; i++) r.pose({ stand: 0, look: [0, 1, 6], ...s }, DT); return r; };
const sat = (name, scale = 1, s = {}) => { const r = new Sitter(lib(), scale, BUILD, SEAT); r.settle(name, 0, .1); return run(r, s, 60); };
const at = (r, b) => r.bone(b, [0, 0, 0]);
const sound = r => [...r.G, ...r.P].every(Number.isFinite);

for (const scale of [.93, 1, 1.12]) describe(`a man ${scale} times the usual size`, () => {
  for (const name of Object.keys(POSES)) test(`sits "${name}" on the seat with his feet on the floor`, () => {
    const r = sat(name, scale); assert.ok(sound(r));
    const hip = at(r, 'Pelvis')[1]; assert.ok(hip > SEAT.h && hip < SEAT.h + .22, `hips at ${hip}`);
    for (const s of 'LR') {
      const toe = at(r, s + ' Toe0'), knee = at(r, s + ' Calf'); assert.ok(toe[1] > -.01 && toe[1] < .09, `${s} toe at ${toe[1]}`);
      assert.ok(knee[2] > .2, 'knees out in front'); assert.ok(at(r, s + ' Hand')[1] > .2, 'hands off the floor');
    }
    assert.ok(at(r, 'Head')[1] > hip + .3, 'head above the hips');
  });
});
test('every way of sitting looks different', () => {
  const l = Object.keys(POSES).map(n => [n, sat(n)]), J = ['Head', 'L Hand', 'R Hand', 'L Toe0', 'R Toe0', 'Spine2'];
  l.forEach(([a, r], i) => l.slice(i + 1).forEach(([b, q]) => { const d = Math.max(...J.map(j => Math.hypot(...at(r, j).map((v, k) => v - at(q, j)[k])))); assert.ok(d > .08, `${a} and ${b} differ by ${d}`); }));
});
test('the leading hand changes sides', () => {
  const r = new Sitter(lib(), 1, BUILD, SEAT), q = new Sitter(lib(), 1, BUILD, SEAT); r.settle('chin', 0, .1); q.settle('chin', 1, .1); run(r, {}, 60); run(q, {}, 60);
  assert.ok(Math.abs(at(r, 'L Hand')[1] - at(q, 'L Hand')[1]) > .15);
});
test('he gets up and sits down again without a jump', () => {
  const r = sat('back'), y0 = at(r, 'Pelvis')[1]; let last = at(r, 'Head'), top = 0;
  for (let i = 0; i < 240; i++) { const stand = Math.max(0, Math.min(1, i < 120 ? i / 45 : 1 - (i - 120) / 70)); r.pose({ stand, look: [0, 1, 6] }, DT); assert.ok(sound(r)); const h = at(r, 'Head'), d = Math.hypot(...h.map((v, k) => v - last[k])); assert.ok(d < .08, `moved ${d} in frame ${i}`); last = h; top = Math.max(top, at(r, 'Pelvis')[1]); }
  assert.ok(top > .85, `stood ${top}`); assert.ok(Math.abs(at(r, 'Pelvis')[1] - y0) < .03);
});
test('changing pose takes time and ends in the new one', () => {
  const r = sat('back'), before = at(r, 'R Hand'), goal = at(sat('spent'), 'Spine2'); r.settle('spent', 0, 1); r.pose({ stand: 0 }, DT);
  assert.ok(Math.hypot(...at(r, 'R Hand').map((v, k) => v - before[k])) < .05); run(r, {}, 120); assert.ok(Math.hypot(...at(r, 'Spine2').map((v, k) => v - goal[k])) < .03);
});
test('a bottle reaches his mouth', () => {
  const r = sat('back'); let near = 9; for (let t = 0; t < 4.2; t += DT) { r.pose({ stand: 0, look: [0, 1, 6], trick: { n: 'drink', hand: 1, t, len: 4.2 } }, DT); near = Math.min(near, Math.hypot(...at(r, 'R Hand').map((v, k) => v - at(r, 'Head')[k]))); }
  assert.ok(near < .32, `closest ${near}`);
});

test('the follow-through clears the head and both hands rise on a second effort', () => {
  for (const n of ['release', 'lift']) {
    const r = sat('ready'), heights = [];
    for (let i = 0; i < 120; i++) {
      r.pose({ stand: n === 'release' ? Math.min(1, i / 40) : 0, look: [0, 2, 7], trick: { n, hand: 2, t: i * DT, len: 120 * DT } }, DT);
      assert.ok(sound(r));
      heights.push(Math.min(at(r, 'L Hand')[1], at(r, 'R Hand')[1]) - at(r, 'Head')[1]);
    }
    if (n === 'release') assert.ok(Math.max(...heights) > .2);
    else assert.ok(Math.max(...heights) - Math.min(...heights.slice(20, 85)) > .25);
  }
});
