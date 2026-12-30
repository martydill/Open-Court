import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkReplay } from './replay-checks.js';
import { checkLog } from './game/check-log.js';

checkReplay('overtime', result => {
  test('the log agrees with the box score and the scoreboard', () => checkLog(result()));
  test('the log says when regulation ends', () => {
    const G = result();
    assert.ok(G.per > 2);
    assert.deepEqual(G.log.list.filter(l => l.end).map(l => l.txt).slice(0, 2), ['End of the 1st half', 'End of regulation']);
  });
});
