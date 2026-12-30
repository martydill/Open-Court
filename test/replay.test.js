// Whole games. Every step has to obey the rules, and the outcome has to match the recording in fixtures/replays.json.
// If the game was meant to change, record again with `npm run test:update-replays`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REPLAYS } from './replay.js';
import { checkReplay, want } from './replay-checks.js';

// The longest recording runs separately in overtime.test.js so it can run in parallel.
for (const name in REPLAYS) if (name !== 'overtime') checkReplay(name);
test('every recording is played', () => assert.deepEqual(Object.keys(want), Object.keys(REPLAYS)));
test('the overtime game goes to overtime', () => assert.ok(want.overtime.per > 2, 'it no longer ends level after two halves: find another seed for it in replay.js and record again'));
