import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sections, showCue } from '../../src/venue/sections.js';

test('supporters keep their seats, form visiting groups and carry props in matching poses', () => {
  const plan = sections(), repeat = sections();
  const roles = new Set();
  let visitors = 0, together = 0, signs = 0;
  for (let row = 0; row < 30; row++) {
    let lastSign = -3, previous = 0;
    for (let j = 0; j < 240; j++) {
      if (j % 17 < 2) continue; // stairways
      const [model, role] = plan(row, j, 12);
      assert.deepEqual([model, role], repeat(row, j, 12));
      roles.add(role);
      if (role < 0) {
        visitors++;
        if (previous < 0) together++;
      }
      previous = role;
      if (Math.abs(role) === 1) assert.equal(model, 12);
      else if (Math.abs(role) === 5) assert.ok(model === 1 || model === 7);
      else {
        assert.ok(model === 14 || model === 20);
        assert.ok(j - lastSign > 2);
        lastSign = j;
        signs++;
      }
    }
  }
  assert.equal(roles.size, 10);
  assert.ok(visitors > 300 && visitors < 950 && together > .45 * visitors);
  assert.ok(signs > 180 && signs < 375);
});

test('house lighting follows introductions and home baskets, then clears on cuts or reduced motion', () => {
  const out = { set(x, y) { this.cue = [x, y]; } };
  const cue = (dim, age, strength, calm = false) => {
    showCue(out, dim, age, strength, calm);
    return out.cue;
  };
  assert.deepEqual(cue(.15, -1, 0), [1, 0]);
  assert.deepEqual(cue(.54, .6, 1), [0, 1]);
  assert.ok(cue(.54, 1, .78)[1] > 0 && cue(.54, 1, .78)[1] < 1);
  for (const args of [[.54, -1, 1], [.54, 1, -.9], [.54, .5, .38], [.54, 2.7, 1], [.15, 1, 1, true]])
    assert.deepEqual(cue(...args), [0, 0]);
});
