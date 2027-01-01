import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handContact } from '../src/characters/contact.js';
import { Grip, REACH, SEGMENTS } from '../src/characters/grip.js';
import { CT } from '../src/game/court.js';
import { motionJson } from './helpers.js';

const pack = motionJson(), j = pack.bones.length * 16, fit = handContact(pack);
function pose() {
  const bm = new Float32Array(j + 16);
  for (let i = 0; i < j; i += 16) bm[i] = bm[i + 5] = bm[i + 10] = bm[i + 15] = 1;
  return bm;
}

test('the leather sees the adjusted fingertips of either hand, independent of court position', () => {
  for (const [side, name] of ['L', 'R'].entries()) {
    const bm = pose(), grip = new Grip(), p = pack.H[name + ' Finger22'];
    bm.set([p[0], p[1] - CT.B + .02, p[2], CT.B], j);
    const alone = bm.slice();
    fit(alone, j);
    fit(bm, j, grip);
    assert.deepEqual(bm, alone);
    const start = j + 4 + side * 4;
    const point = p.map((v, i) => v + bm[start + i] - bm[j + i]);
    assert.ok(grip.count.value > 0 && grip.count.value <= 15);
    const before = grip.ends.value.slice(0, grip.count.value * 8);
    let found = false;
    for (let k = 0; k < before.length; k += 8) {
      if (point.every((v, i) => Math.abs(v - before[k + i]) < .00001)) found = true;
    }
    assert.ok(found, 'the distal joint includes the hand offset');
    // Shift the recorded pose and the displayed ball together.
    for (let i = 0; i < j; i += 16) bm[i + 14] += 8;
    bm[j + 2] += 8;
    grip.clear();
    fit(bm, j, grip);
    assert.equal(grip.count.value * 8, before.length);
    assert.ok(before.every((v, k) => Math.abs(v - grip.ends.value[k]) < .00001));
    for (const radius of [0, CT.B]) {
      grip.clear();
      bm[j + 3] = radius;
      if (radius) bm[j + 1] -= .6;
      fit(bm, j, grip);
      assert.equal(grip.count.value, 0);
    }
  }
});

test('contact follows the segment between joints and drops off at the end of its reach', () => {
  const grip = new Grip();
  const across = gap => grip.add(-.038, CT.B + .01 + gap, 0, .01, .038, CT.B + .01 + gap, 0, .01, CT.B);
  across(REACH + .001);
  assert.equal(grip.count.value, 0);
  across(REACH - .001);
  assert.equal(grip.count.value, 1);
  assert.ok(Math.abs(grip.gaps[0] - REACH + .001) < .00001);
  for (let i = 0; i < SEGMENTS; i++) across(.022);
  across(.002);
  assert.equal(grip.count.value, SEGMENTS);
  assert.ok(Math.min(...grip.gaps) < .003);
  assert.ok(Math.max(...grip.gaps) < .023);
});
