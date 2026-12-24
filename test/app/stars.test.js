import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { statLine, playerOfTheGame, bestOnFloor } from '../../src/broadcast/stars.js';
import { game } from '../helpers.js';
describe('stars', () => {
  test('a stat line leaves out what he did not do', () => { assert.equal(statLine({ pts: 12, reb: 1, ast: 0 }), '12 points, 1 rebound'); assert.equal(statLine({ pts: 8, reb: 5, ast: 2 }), '8 points, 5 rebounds, 2 assists'); });
  test('the player of the game is on the winning side', () => { const G = game(); G.p[1].st.pts = 10; G.p[7].st.pts = 40; G.score = [50, 40]; assert.equal(playerOfTheGame(G).p, G.p[1]); G.score = [40, 50]; assert.equal(playerOfTheGame(G).p, G.p[7]); assert.equal(playerOfTheGame(G).team, 1); });
  test('somebody who has sat down still wins it, but has no player to show', () => { const G = game(), pl = G.bench.pool[0][8]; G.bench.line(pl).pts = 60; G.score = [70, 40]; const o = playerOfTheGame(G); assert.equal(o.line.pl, pl); assert.equal(o.p, undefined); });
  test('the best on the floor counts more than points', () => { const G = game(); G.p[2].st.pts = 6; G.p[4].st.pts = 5; G.p[4].st.reb = 10; assert.equal(bestOnFloor(G)[1], G.p[4]); });
});
