// Motion between poses can look wrong even when both poses pass solid.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Take, catalogue, record } from '../src/debug/takes.js';
import { DT, lib } from './helpers.js';
import { MEN, apart } from './solid.js';
import { points } from './soles.js';

const L = lib(), list = catalogue(L);
function watch(id, build, mirror, see) {
  const take = new Take(L, MEN[build], list.find(item => item.id === id), mirror);
  return record(take, () => see(take.p.rig, take.partner?.rig));
}
const bone = (r, n) => r.bone(n, [0, 0, 0]);
const sub = (a, b) => a.map((v, k) => v - b[k]);
const sides = ['L', 'R'];
const soles = r => sides.map(q => points(r, q));

test('a flat shoe leaves the floor before travelling across a step', () => {
  for (const [id, build] of [['stop', 'guard'], ['inoutHesi', 'thinnest'], ['cut-v', 'tallest']]) {
    const frames = watch(id, build, false, soles);
    for (let j = 6; j < frames.length; j++) for (let i = 0; i < 2; i++) {
      if (!frames.slice(j - 6, j + 1).every(f => f[i].every(p => Math.abs(p[1]) <= .01))) continue;
      const travel = frames[j][i].map((p, k) => {
        const [x, , z] = sub(p, frames[j - 6][i][k]);
        return Math.hypot(x, z);
      });
      assert.ok(Math.min(...travel) < .15, id + ' frame ' + j);
    }
  }
});

test('the toes clear the court even when the instep faces down', () => {
  for (const [id, mirror] of [['dive-pass', false], ['fall-flat', true], ['miss-seat', true]]) {
    const frames = watch(id, 'tallest', mirror, soles);
    assert.ok(frames.every(f => f.flat().every(p => p[1] > -.02)), id);
  }
});

const limbs = r => sides.flatMap(q => ['Forearm', 'Hand', 'Calf', 'Foot'].map(n =>
  sub(bone(r, q + ' ' + n), bone(r, 'Pelvis'))));

test('no single-frame limb reversal in a gather, shot, fall or recovery', () => {
  for (const [id, build, mirror] of [
    ['post-fade', 'tallest', false], ['held-low', 'tallest', true],
    ['dunk-plant-reverseStatue', 'thickest', true], ['dunk-plant-reverseStatue', 'guard', true],
    ['dunk-spinHawk', 'guard', false], ['dunk-plant-spin360', 'guard', true],
    ['hook', 'thickest', false], ['drive-pair', 'guard', false],
    ['fall-seat', 'tallest', false], ['again-pair', 'thinnest', true], ['beat-pair', 'guard', false]
  ]) {
    const frames = watch(id, build, mirror, (r, other) => [...limbs(r), ...(other ? limbs(other) : [])]);
    checkLimbs(id, frames);
  }
});

function checkLimbs(id, frames) {
  for (let j = 2; j < frames.length; j++) frames[j].forEach((p, i) => {
    const prev = frames[j - 1][i], before = frames[j - 2][i];
    const change = Math.hypot(...sub(sub(p, prev), sub(prev, before)));
    assert.ok(change < [.20, .235, .20, .205][i % 4], id + ' frame ' + j + ' joint ' + i);
  });
}

test('rim hangs absorb the descent and keep the free arm moving through release', () => {
  for (const [style, hang, delay, hold] of [
    ['switchHigh', 'solo', .15, .72], ['spinBetween', 'high', 0, .84],
    ['standReverseOne', null, 0, .12], ['between', null, .21, .12]
  ]) {
    const take = new Take(L, MEN.guard, list.find(item => item.id === 'dunk-' + style), false);
    const { p, G } = take;
    let a;
    take.when(() => p.act?.dunk, () => {
      a = p.act;
      a.hung = 'still';
      a.rim = hang && { k: hang, t: 0 };
    });
    G.controls.held = !delay;
    if (delay) take.when(() => a?.rt >= delay, () => { G.controls.held = true; });
    take.when(() => a?.hg >= hold, () => { G.controls.held = false; });
    const frames = record(take, () => a?.done && !a.ld ? {
      joints: limbs(p.rig), y: bone(p.rig, 'Pelvis')[1], hanging: a.hg > 0
    } : null).filter(Boolean);
    assert.ok(a.dropped && a.ld, style);
    checkLimbs(style, frames.map(f => f.joints));
    for (let j = 2; j < frames.length; j++) if (frames[j].hanging) {
      const change = (frames[j].y - 2 * frames[j - 1].y + frames[j - 2].y) / DT;
      assert.ok(Math.abs(change) < 1.2, style + ' vertical speed change at frame ' + j);
    }
  }
});

test('the stride matches the hands at the loop boundary', () => {
  for (const [id, mirror] of [['drib-walk', false], ['guard', true]]) {
    const frames = watch(id, 'tallest', mirror, limbs);
    frames[0].forEach((p, i) => assert.ok(Math.hypot(...sub(p, frames.at(-1)[i])) < .20, id));
  }
});

test('contact keeps opposing limbs on their own sides of the collision', () => {
  const segments = r => sides.flatMap(q => {
    const [a, b, c, h, k, f, t] = ['UpperArm', 'Forearm', 'Hand', 'Thigh', 'Calf', 'Foot', 'Toe0'].map(n => bone(r, q + ' ' + n));
    return [[a, b], [b, c], [h, k], [k, f], [f, t]];
  });
  for (const id of ['charge-pair', 'again-pair', 'screen-pair', 'roll-pair']) {
    const frames = watch(id, 'tallest', true, (a, b) => [segments(a), segments(b)]);
    frames.forEach(([a, b], j) => {
      for (const u of a) for (const v of b) assert.ok(apart(...u, ...v) > .015, id + ' frame ' + j);
    });
  }
});
