// Where the computer takes its shots, and how the others stand around the man with the ball.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { game, empty, put, DT, HOOP } from '../helpers.js';
import { beyond, behind, SPOTS, ALT } from '../../src/game/court.js';
import { areaOf } from '../../src/game/areas.js';
describe('places on the floor', () => {
  test('behind the line means both feet, and still on the court', () => { for (const [x, o] of [[6.75, .5], [-6.7, 2], [0, 7.3], [-5.5, 4.8], [7.6, 1]]) { const [a, b] = behind(x, o); assert.ok(beyond(a, b)); assert.ok(beyond(a - Math.sign(a) * .25, b), `${a} ${b}`); assert.ok(Math.abs(a) < 7.4); } });
  test('the game and the places agree on what is a three', () => { const G = empty(); for (let x = -7.5; x < 7.6; x += .5) for (let o = -1; o < 10; o += .5) { assert.equal(G.is3(x, HOOP - o, 0), beyond(x, o)); assert.equal(G.is3(-x, o - HOOP, 1), beyond(x, o)); } });
  test('a man waiting in the corner keeps off the line however long he waits', () => { const G = empty(), p = G.p[2], places = []; G.ai.go = (q, x, z) => { places.push([x, HOOP - z]); return {}; }; for (let i = 0; i < 400; i++) { G.t = i * .1; for (const s of [SPOTS[1], SPOTS[2], ALT[2], ALT[1]]) G.offense.standAt(p, s); } assert.ok(places.every(([x, o]) => beyond(x, o) && Math.abs(x) < 7.4)); });
  test('a team lines up either way round, and the other way round is the mirror image', () => { const G = empty(), seen = new Set(); for (let i = 0; i < 40; i++) { G.offense.turn(0); const [x, o] = G.offense.place(G.p[2]); seen.add(Math.sign(x)); assert.deepEqual([Math.abs(x), o], SPOTS[2]); } assert.equal(seen.size, 2); });
  test('when the ball is driven the man on the wing slips down to the corner', () => { const G = empty(), h = put(G.p[0], 0, HOOP - 8), p = G.p[1]; G.give(h, 'drib'); G.offense.way[0] = 1; G.offense.low[0] = false; assert.deepEqual(G.offense.spotFor(p, h), SPOTS[1]); h.drv = 1; const [x, o] = G.offense.spotFor(p, h); assert.ok(beyond(x, o) && o < 2 && x < 0); });
});
describe('with the ball', () => {
  test('he keeps his dribble on the side where he got it, in front of the arc', () => { for (const [x, o] of [[6, 5], [-6, 5], [7, .5], [0, 8]]) { const G = empty(), p = put(G.p[1], x, HOOP - o); G.give(p, 'drib'); assert.equal(p.pr, null); const [a, b] = G.offense.side(p); assert.ok(beyond(a, b) && Math.abs(a) < 7.4); assert.ok(x ? a * x > 0 && Math.abs(a) > 4 : Math.abs(a) < .1); } });
  test('he thinks less of a guarded three off the dribble than of the same one from a pass, and the same of an open one', () => { const G = empty(), p = put(G.p[1], 0, HOOP - 7.6), plan = G.tactics.plan(0), at = (st, op) => { G.give(p, st); p.mis = 0; return G.offense.worth(p, op, plan); }; assert.ok(at('drib', 1) < at('hold', 1) * .8); assert.equal(at('drib', 2.5), at('hold', 2.5)); });
  test('a pass that has a small chance of being cut off is still worth making', () => { const G = empty(), p = put(G.p[0], 0, HOOP - 8), q = put(G.p[2], 7.05, HOOP - .5); for (const i of [1, 3, 4]) put(G.p[i], 0, -10); G.give(p, 'drib'); const risk = G.spacing.laneRisk; G.spacing.laneRisk = () => 0; const [, safe] = G.offense.bestMate(p); G.spacing.laneRisk = () => .3; const [m, some] = G.offense.bestMate(p); G.spacing.laneRisk = () => .9; const [, bad] = G.offense.bestMate(p); G.spacing.laneRisk = risk; assert.equal(m.id, q.id); assert.ok(some > safe * .85); assert.ok(bad < safe * .35); });
});
// Four games, because two are too few: a millimetre's difference in how somebody dribbles deals new ones, and the share at the rim, about 26% over many games, then swings by several points
test('shots come from all over the floor', () => {
  const n = Array(10).fill(0); for (const seed of [1, 2, 3, 4]) { const G = game({ seed, len: 900, home: seed, away: seed + 9 }); G.unseen = true; for (let i = 0; i < 60 * 3000 && !G.over; i++) { G.step(DT); G.ev.length = 0; } for (const s of G.chart.list) n[areaOf(s.x, s.o, s.pts === 3)]++; }
  const all = n.reduce((a, b) => a + b), part = (...l) => l.reduce((a, i) => a + n[i], 0) / all, said = n.join(' '); assert.ok(part(0) > .20 && part(0) < .46, said); assert.ok(part(2, 3, 4) > .04, said); assert.ok(part(5, 9) > .03, said); assert.ok(part(7) < .24, said); assert.ok(part(5, 6, 7, 8, 9) < .58, said);
});
