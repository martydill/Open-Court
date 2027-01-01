import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tension } from '../src/characters/tension.js';
import { lib } from './helpers.js';

const names = lib().bones.map(b => b.n), read = tension(names);
function rest() {
  const m = new Float32Array(16 * names.length);
  for (let i = 0; i < m.length; i += 16) m[i] = m[i + 5] = m[i + 10] = m[i + 15] = 1;
  return m;
}
function rotate(m, name, a) {
  const j = names.indexOf(name) * 16;
  m[j + 5] = m[j + 10] = Math.cos(a);
  m[j + 6] = Math.sin(a);
  m[j + 9] = -Math.sin(a);
}

test('the two ankles gather on opposite sides when one foot points down and the other up', () => {
  const m = rest(), out = new Float32Array(4);
  read(m, out);
  assert.equal(out[2], 0);
  assert.equal(out[3], 0);
  rotate(m, 'L Foot', -.42);
  rotate(m, 'R Foot', .42);
  const copy = m.slice();
  read(m, out);
  assert.ok(out[2] > .7 && out[2] < 1);
  assert.equal(out[3], -out[2]);
  assert.deepEqual(m, copy);
});

test('turning the whole player leaves the folds alone, bending one elbow only tightens its sleeve', () => {
  const m = rest(), out = new Float32Array(4);
  for (const name of names) rotate(m, name, .54);
  read(m, out);
  assert.ok(out.every(n => Math.abs(n) < .001));
  rotate(m, 'R Forearm', -1.28);
  read(m, out);
  assert.ok(out[1] > .6 && out[0] < .001);
  const prior = out.slice();
  for (let i = 0; i < names.length; i++) {
    for (let j = 0; j < 12; j++) m[i * 16 + j] *= 1 + i * .005;
    m[i * 16 + 12] = 10;
  }
  read(m, out);
  assert.ok(out.every((n, i) => Math.abs(n - prior[i]) < .0001));
});
