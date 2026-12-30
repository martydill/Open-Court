import assert from 'node:assert/strict';
import { test } from 'node:test';
import { split } from '../scripts/test-shards.js';

test('long tests run first and shorter ones fill the time on the other runners', () => {
  const files = ['c', 'b', 'd', 'a', 'f', 'e'];
  const shards = split(files, { a: 10, b: 8, c: 6, d: 3, e: 2, f: 1 }, 3);
  assert.deepEqual(shards.map(s => s.files), [['a'], ['b', 'e'], ['c', 'd', 'f']]);
  assert.deepEqual(shards.map(s => s.seconds), [10, 10, 10]);
});

test('every file runs exactly once even with new files, ties or obsolete timings', () => {
  const files = ['d', 'b', 'a', 'c'], times = { a: 5, b: 5, removed: 12 };
  const shards = split(files, times, 3);
  assert.deepEqual(shards, split([...files].reverse(), times, 3));
  assert.deepEqual(shards.flatMap(s => s.files).sort(), [...files].sort());
  assert.throws(() => split(files, times, 0));
});
