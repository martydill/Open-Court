import { test } from 'node:test';
import assert from 'node:assert/strict';
import { perspiration } from '../src/characters/perspiration.js';

test('warming precedes visible beads and the two temples start to run separately', () => {
  const wet = perspiration(), v = wet.response.value;
  wet.value = .1;
  assert.deepEqual([...v], [0, 0, 0, 0]);
  wet.value = .3;
  assert.ok(v[0] > 0 && v[1] === 0);
  wet.value = .5;
  assert.ok(v[0] > v[1] && v[1] > 0 && v[2] === 0 && v[3] === 0);
  wet.value = .64;
  assert.ok(v[2] > 0 && v[3] === 0);
  wet.value = .81;
  assert.ok(v[2] > v[3] && v[3] > 0);
  assert.equal(wet.value, .81, 'the shirt retains its original wetness input');
});

test('the four responses grow continuously and stay bounded over a full stint', () => {
  const wet = perspiration(), v = wet.response.value;
  for (let i = -1; i <= 101; i++) {
    const old = [...v];
    wet.value = i / 100;
    assert.ok(wet.value >= 0 && wet.value <= 1);
    v.forEach((x, j) => assert.ok(x >= old[j] && x <= 1 && x - old[j] < .05));
  }
  assert.deepEqual([...v], [1, 1, 1, 1]);
});

test('returning to an earlier effort reproduces the skin response without affecting a teammate', () => {
  const a = perspiration(), b = perspiration();
  a.value = .73;
  const earlier = [...a.response.value];
  a.value = .99;
  b.value = .25;
  const resting = [...b.response.value];
  a.value = .73;
  assert.deepEqual([...a.response.value], earlier);
  assert.deepEqual([...b.response.value], resting);
});
