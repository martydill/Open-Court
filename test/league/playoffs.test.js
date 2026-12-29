// The play-in and the playoffs, game by game: who meets whom, where, and how far everybody got.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { TEAMS } from '../../src/game/league.js';
import { PLAYIN, PLAYOFFS } from '../../src/league/rules.js';
import { started, user } from './helpers.js';
import { told } from '../../src/i18n.js';

// A season that is over, in which the clubs of each conference finished in the order of their numbers. seed(c, n): the one that came n-th
function april(who = 4) { const L = started(4, who), { s } = L; for (const c of [0, 1]) TEAMS.filter(t => t.conf === c).forEach((t, i) => Object.assign(s.teams[t.id], { w: 70 - 3 * i - c, l: 12 + 3 * i + c })); s.phase = 'post'; s.games = []; s.news.length = 0; L.reindex(); L.playoffs.start(); return { L, s, P: L.playoffs, po: s.playoffs, seed: (c, n) => TEAMS.filter(t => t.conf === c)[n - 1].id }; }
// play what is on the calendar. wins(series): who takes the next game of it. Stops after `rounds`
function play({ s, P }, wins = x => x.hi, rounds = 9) { for (let day = PLAYIN; day < PLAYIN + 200; day++) { for (const g of s.games.filter(q => q.d === day)) { const x = P.series(g.po), t = wins(x, x.w[0] + x.w[1]); assert.ok(x.won == null, 'a game too many'); Object.assign(g, g.h === t ? { hs: 100, as: 90 } : { hs: 90, as: 100 }); P.result(g); } if (P.next(day)) return true; if (P.po.round >= rounds) return false; } throw new Error('the playoffs never end'); }
const pairs = (po, r, c) => po.series.filter(x => x.r === r && (c == null || x.conf === c)).map(x => [x.hi, x.lo]);

describe('the play-in', () => {
  test('7 meets 8 and 9 meets 10; the loser of the first has one more chance', () => { const a = april(), { po, seed } = a; for (const c of [0, 1]) assert.deepEqual(pairs(po, 0, c), [[seed(c, 7), seed(c, 8)], [seed(c, 9), seed(c, 10)]]); play(a, x => x.lo, 1); for (const c of [0, 1]) { assert.deepEqual(pairs(po, 0, c)[2], [seed(c, 7), seed(c, 10)]); assert.deepEqual(po.seeds[c].slice(6), [seed(c, 8), seed(c, 10)]); } for (const x of po.series.filter(q => q.r === 0)) assert.equal(x.w[0] + x.w[1], 1); });
  test('when the better clubs win nothing changes', () => { const a = april(); play(a, x => x.hi, 1); for (const c of [0, 1]) assert.deepEqual(a.po.seeds[c], [1, 2, 3, 4, 5, 6, 7, 8].map(n => a.seed(c, n))); });
  test('the user is told where he stands', () => { for (const [n, says] of [[1, /finish first/], [6, /finish sixth/], [7, /play-in/], [10, /play-in/], [11, /missed the playoffs/]]) for (const c of [0, 1]) { const { s } = april(TEAMS.filter(t => t.conf === c)[n - 1].id); assert.match(told(s.news[0].text), says); } });
});

describe('the rounds', () => {
  test('1 meets 8, 4 meets 5, 3 meets 6 and 2 meets 7, and the best two can only meet in the conference final', () => { const a = april(), { po, seed } = a; play(a); for (const c of [0, 1]) { const by = l => l.map(p => p.map(n => seed(c, n))); assert.deepEqual(pairs(po, 1, c), by([[1, 8], [4, 5], [3, 6], [2, 7]])); assert.deepEqual(pairs(po, 2, c), by([[1, 4], [2, 3]])); assert.deepEqual(pairs(po, 3, c), by([[1, 2]])); } assert.deepEqual(pairs(po, 4), [[seed(0, 1), seed(1, 1)]]); assert.equal(po.champion, seed(0, 1)); });
  test('the better seed has the home court, even after upsets, and the better record in the finals', () => { const a = april(); play(a, x => x.r === 0 ? x.hi : x.lo); const { s, po } = a; for (const x of po.series.filter(q => q.r > 0 && q.r < 4)) assert.ok(po.seeds[x.conf].indexOf(x.hi) < po.seeds[x.conf].indexOf(x.lo)); const [f] = po.series.filter(x => x.r === 4); assert.ok(s.teams[f.hi].w >= s.teams[f.lo].w); });
  test('two at home, two away, then one each; it stops with the fourth win', () => { const a = april(); play(a, (x, n) => n % 2 && x.r ? x.lo : x.hi); for (const x of a.po.series.filter(q => q.r > 0)) { assert.deepEqual(x.w, [4, 3]); const l = a.s.games.filter(g => g.po === x.id); assert.deepEqual(l.map(g => g.h === x.hi), [true, true, false, false, true, false, true]); assert.deepEqual(l.map(g => g.n), [1, 2, 3, 4, 5, 6, 7]); } const b = april(); play(b); for (const x of b.po.series.filter(q => q.r > 0)) assert.equal(b.s.games.filter(g => g.po === x.id).length, 4); });
  test('from the first round on nobody plays on two days running, and it begins on its day', () => { const a = april(); play(a, (x, n) => n % 2 && x.r ? x.lo : x.hi); for (const t of TEAMS) { const d = a.s.games.filter(g => (g.h === t.id || g.a === t.id) && a.P.series(g.po).r).map(g => g.d).sort((x, y) => x - y); for (let i = 1; i < d.length; i++) assert.ok(d[i] - d[i - 1] >= 2, `${t.nick} on ${d}`); } assert.equal(Math.min(...a.s.games.filter(g => a.P.series(g.po).r === 1).map(g => g.d)), PLAYOFFS); });
});

describe('how far a club got', () => {
  const a = april(); play(a); const { P, po, seed, L } = a;
  test('from missing out to the title', () => { const at = n => P.reached(seed(0, n)); assert.deepEqual([1, 2, 3, 5, 9, 11].map(at), [5, 3, 2, 1, .5, 0]); assert.equal(P.reached(seed(1, 1)), 4); assert.deepEqual([seed(0, 1), seed(1, 1), seed(0, 2), seed(0, 3), seed(0, 5), seed(0, 9), seed(0, 11)].map(t => P.round(t)), ['Champions', 'Lost the finals', 'Lost the conference finals', 'Lost in the semifinals', 'Lost in the first round', 'Missed the playoffs', 'Missed the playoffs']); });
  test('the champions are remembered by every man who was there', () => { for (const p of L.roster(po.champion)) assert.ok(p.acc.includes(`Champion ${L.s.season + 1}`)); assert.ok(L.s.news.some(n => /and are champions/.test(told(n.text)))); });
  test('the Finals MVP is the champions’ best man in the finals, whatever anybody did before or against them', () => {
    const b = april(), box = (x, pts) => { const l = t => b.L.roster(t).slice(0, 3).map((p, i) => ({ id: p.id, pts: pts(t, i), reb: 0, ast: 0, stl: 0, blk: 0, tov: 0, fga: 0, fgm: 0, fta: 0, ftm: 0 })); return g => { g.box = [l(g.h), l(g.a)]; }; }, best = b.L.roster(b.seed(0, 1))[1];
    play(b, x => { const g = b.s.games.findLast(q => q.po === x.id); box(x, (t, i) => x.r < 4 ? i === 0 ? 50 : 5 : t !== x.hi ? 60 : i === 1 ? 30 : 20)(g); return x.hi; }); assert.equal(b.po.mvp, best.id); assert.ok(best.acc.includes(`Finals MVP ${b.L.s.season + 1}`)); assert.ok(b.s.news.some(n => told(n.text) === `${best.first} ${best.name} is the Finals MVP.`));
  });
  test('a club is alive until it has lost a series', () => { const b = april(); assert.equal(b.P.alive(b.seed(0, 7)), true); assert.equal(b.P.alive(b.seed(0, 11)), false); play(b, x => x.hi, 2); assert.equal(b.P.alive(b.seed(0, 1)), true); assert.equal(b.P.alive(b.seed(0, 8)), false); });
  test('before there are any playoffs nobody has got anywhere', () => { const M = started(4); assert.equal(M.playoffs.reached(user(M)), 0); assert.equal(M.playoffs.alive(user(M)), false); });
});

test('a bye is not elimination, and play-in seeds survive upsets', () => {
  const a = april(), { P, seed, po } = a;
  assert.ok(P.waiting(seed(0, 5))); assert.ok(!P.waiting(seed(0, 11)));
  play(a, x => x.lo, 1);
  for (const x of po.series.filter(x => !x.r)) for (const t of [x.hi, x.lo]) {
    const n = P.seed(x, t); assert.ok(n >= 7 && n <= 10); assert.equal(seed(x.conf, n), t);
  }
  assert.ok(!P.waiting(seed(0, 7)));
});
