// The books: who stands where, and what a man has done in all his years.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { TEAMS } from '../../src/game/league.js';
import { blank } from '../../src/league/quick.js';
import { league } from './helpers.js';

describe('the standings', () => {
  // Two clubs of one conference that are level but for what is given. The one that should be ahead has the higher number, so that it isn't ahead by being first on the list
  const [low, high] = TEAMS.filter(t => t.conf === 0).map(t => t.id), usual = { w: 20, l: 10, cw: 10, cl: 5, pf: 3000, pa: 2900 };
  const top = (better, worse = {}) => { const L = league(4); for (const t of L.s.teams) Object.assign(t, { w: 1, l: 29, cw: 1, cl: 14, pf: 2500, pa: 3000 }); Object.assign(L.s.teams[high], usual, better); Object.assign(L.s.teams[low], usual, worse); return L.books.table(0).slice(0, 2).map(t => t.id); };
  test('the better share of wins is ahead, and then the more wins', () => { assert.deepEqual(top({ w: 21, l: 9 }), [high, low]); assert.deepEqual(top({ w: 9, l: 3 }), [high, low], 'even with fewer wins'); assert.deepEqual(top({}, { w: 10, l: 5 }), [high, low]); });
  test('level clubs are told apart by their record in the conference, and then by points', () => { assert.deepEqual(top({ cw: 11, cl: 4 }), [high, low]); assert.deepEqual(top({ cw: 11, cl: 4, pf: 2800 }), [high, low], 'the conference comes first'); assert.deepEqual(top({ pf: 3001 }), [high, low]); assert.deepEqual(top({ pa: 2899 }), [high, low]); assert.deepEqual(top({}), [low, high]); });
  test('a conference has its own fifteen, and the league all thirty', () => { const L = league(4); for (const c of [0, 1]) { const l = L.books.table(c); assert.equal(l.length, 15); assert.ok(l.every(t => L.clubs[t.id].conf === c)); } assert.equal(L.books.table(null).length, 30); });
  test('games behind', () => { const L = league(4); assert.equal(L.books.behind({ w: 20, l: 10 }, { w: 17, l: 12 }), 2.5); assert.equal(L.books.behind({ w: 20, l: 10 }, { w: 20, l: 10 }), 0); });
});
test('a career is every year so far and this one too, with the playoffs apart', () => {
  const L = league(4), p = L.roster(4)[0], q = o => ({ ...blank(), gp: 1, gs: 0, ...o }); p.hist = [{ y: 2024, ...q({ gp: 80, pts: 1600 }) }, { y: 2024, po: 1, ...q({ gp: 5, pts: 90 }) }, { y: 2025, ...q({ gp: 70, pts: 1500 }) }]; p.st = p.po = null;
  const of = post => { const { gp, pts } = L.books.career(p, post); return [gp, pts]; }; assert.deepEqual(of(), [150, 3100]); assert.deepEqual(of(true), [5, 90]);
  p.st = q({ gp: 10, pts: 250 }); p.po = q({ gp: 4, pts: 110 }); assert.deepEqual(of(), [160, 3350]); assert.deepEqual(of(true), [9, 200]);
});
