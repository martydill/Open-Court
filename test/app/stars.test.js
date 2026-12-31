import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { worth, statLine, playerOfTheGame, bestOnFloor } from '../../src/broadcast/stars.js';
import { game } from '../helpers.js';
describe('stars', () => {
  test('a stat line leaves out what he did not do', () => { assert.equal(statLine({ pts: 12, reb: 1, ast: 0 }), '12 points, 1 rebound'); assert.equal(statLine({ pts: 8, reb: 5, ast: 2 }), '8 points, 5 rebounds, 2 assists'); assert.equal(statLine({ pts: 1, reb: 0, ast: 1 }), '1 point, 1 assist'); });
  test('the player of the game is on the winning side', () => { const G = game(); G.p[1].st.pts = 10; G.p[7].st.pts = 40; G.score = [50, 40]; assert.equal(playerOfTheGame(G).p, G.p[1]); G.score = [40, 50]; assert.equal(playerOfTheGame(G).p, G.p[7]); assert.equal(playerOfTheGame(G).team, 1); });
  test('somebody who has sat down still wins it, but has no player to show', () => { const G = game(), pl = G.bench.pool[0][8]; G.bench.line(pl).pts = 60; G.score = [70, 40]; const o = playerOfTheGame(G); assert.equal(o.line.pl, pl); assert.equal(o.p, undefined); });
  test('the best on the floor counts more than points', () => { const G = game(); G.p[2].st.pts = 6; G.p[4].st.pts = 5; G.p[4].st.reb = 10; assert.equal(bestOnFloor(G)[1], G.p[4]); });
  test('an assist counts as much as a point, a rebound a little less, a steal or a block more', () => { const one = k => worth({ pts: 0, reb: 0, ast: 0, stl: 0, blk: 0, [k]: 1 }), pts = one('pts'); assert.ok(pts > 0); assert.equal(one('ast'), pts); assert.ok(one('reb') > pts / 2 && one('reb') < pts); for (const k of ['stl', 'blk']) assert.ok(one(k) > pts && one(k) < 2 * pts, k); assert.ok(Math.abs(worth({ pts: 9, reb: 8, ast: 7, stl: 6, blk: 5 }) - 9 * pts - 8 * one('reb') - 7 * one('ast') - 6 * one('stl') - 5 * one('blk')) < 1e-9); });
  test('a man who does everything else beats one who only scores', () => { for (const more of [{ ast: 9 }, { reb: 11 }, { stl: 6 }, { blk: 6 }]) { const G = game(); G.score = [50, 40]; G.p[3].st.pts = 20; Object.assign(G.p[1].st, { pts: 13, ...more }); assert.equal(playerOfTheGame(G).p, G.p[1], Object.keys(more)[0]); assert.equal(bestOnFloor(G)[1], G.p[1]); } });
});
