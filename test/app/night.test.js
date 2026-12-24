// What a league game on the floor hands to the books.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Night } from '../../src/app/night.js';
import { empty, DT } from '../helpers.js';

test('every quarter and every overtime is counted once', () => {
  const G = empty(), night = new Night({ host: 0 }, G, []), end = (a, b) => { G.score[0] += a; G.score[1] += b; G.phase = 'live'; G.next = null; G.clock = G.after + DT / 2; night.watch(G); G.ball.st = 'free'; G.step(DT); night.watch(G); G.ev.length = 0; };
  end(5, 2); end(1, 4); end(3, 3); end(2, 2); assert.equal(G.over, false); end(1, 1); end(4, 0); assert.equal(G.over, true);
  const r = night.report(G, 1); assert.deepEqual(r.quarters, [[5, 2], [1, 4], [3, 3], [2, 2], [1, 1], [4, 0]]); assert.equal(r.ot, 2); assert.deepEqual(r.score, [16, 12]);
});
