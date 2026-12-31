// Where shots are taken from: the areas of the floor, and what a game remembers of every shot.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { AREAS, areaOf, tally, none } from '../../src/game/areas.js';
import { game, empty, put, until, DT, HOOP } from '../helpers.js';
const name = (x, o, three = false) => AREAS[areaOf(x, o, three)];
describe('the areas', () => {
  test('are told apart by place', () => { for (const [x, o, three, want] of [[0, .5, 0, 'At the rim'], [-1, -.6, 0, 'At the rim'], [1.8, 1, 0, 'In the paint'], [0, 4, 0, 'In the paint'], [0, 5, 0, 'Middle mid-range'], [-4, 1, 0, 'Left mid-range'], [5, 3, 0, 'Right mid-range'], [-7, 0, 1, 'Left corner three'], [7, -1, 1, 'Right corner three'], [-6, 5, 1, 'Left wing three'], [6, 5, 1, 'Right wing three'], [0, 8, 1, 'Top three'], [1, 20, 1, 'Top three']]) assert.equal(name(x, o, !!three), want, `${x} ${o}`); });
  test('a three is never in an area for twos, nor the other way round, wherever it was', () => { for (let x = -7.5; x < 7.6; x += .3) for (let o = -1.5; o < 14; o += .3) { assert.ok(areaOf(x, o, true) >= 5); assert.ok(areaOf(x, o, false) < 5); } });
  test('left and right mirror each other', () => { const other = [0, 1, 4, 3, 2, 9, 8, 7, 6, 5]; for (let x = .1; x < 7.6; x += .3) for (let o = -1.5; o < 9; o += .3) for (const three of [true, false]) assert.equal(areaOf(-x, o, three), other[areaOf(x, o, three)]); });
  test('add up to made and taken', () => { const z = tally([{ x: 0, o: .5, pts: 2, made: true }, { x: 0, o: .5, pts: 2, made: false }, { x: 7, o: 0, pts: 3, made: true }]); assert.deepEqual(z.slice(0, 2), [1, 2]); assert.deepEqual(z.slice(18), [1, 1]); assert.equal(z.length, none().length); });
});
describe('a game', () => {
  test('remembers every shot in the box score, and no others', () => {
    for (const seed of [3, 9]) { const G = game({ seed, len: 200 }); G.unseen = true; for (let i = 0; i < 60 * 600 && !G.over; i++) { G.step(DT); G.ev.length = 0; } assert.ok(G.over && G.chart.list.length > 10); for (const key in G.bench.box) { const b = G.bench.box[key], l = G.chart.list.filter(s => s.pl.key === key), n = f => l.filter(f).length; assert.deepEqual([l.length, n(s => s.made), n(s => s.pts === 3), n(s => s.pts === 3 && s.made)], [b.fga, b.fgm, b.tpa, b.tpm], b.pl.name); } }
  });
  test('has the same place for the same shot at either end', () => { const G = empty(), out = [0, 5].map(i => { const p = G.p[i], d = G.dir(p.team); return G.chart.take(p, -6 * d, d * (HOOP - 5), 3); }); for (const s of out) { assert.equal(s.x, 6); assert.ok(Math.abs(s.o - 5) < 1e-9); } assert.deepEqual(out.map(s => s.team), [0, 1]); });
  test('a layup counts from where the ball leaves his hand, not from where he took off', () => { const G = empty(), p = put(G.p[0], 0, HOOP - 3.5, { vz: 4 }); G.give(p, 'drib'); p.a.dunk = 25; G.shooting.layup(p); until(G, () => G.chart.list.length); const [s] = G.chart.list; assert.ok(Math.hypot(s.x, s.o) < 1.6, `${s.x} ${s.o}`); });
  test('a miss on which he was fouled is taken off again', () => { const G = empty(), p = G.p[0], s = G.chart.take(p, 0, 5, 3); assert.deepEqual([p.st.fga, p.st.tpa, G.chart.list.length], [1, 1, 1]); G.chart.undo(p, { pts: 3, mark: s }); assert.deepEqual([p.st.fga, p.st.tpa, G.chart.list.length], [0, 0, 0]); });
  test('a shot stays with the man who took it when somebody comes on for him before it lands', () => {
    for (const make of [true, false]) { const G = empty(), p = G.p[0], { pl, st } = p, shot = { by: p, line: st, mark: G.chart.take(p, 0, 5, 3), team: 0, pts: 3, x: 0, z: 5, d: 8 }; assert.ok(G.bench.bring(p, G.bench.pool[0][5])); if (make) G.scoring.fieldGoal(0, shot); else G.chart.undo(p, shot); assert.deepEqual(G.chart.list.map(s => [s.pl.key, s.made]), make ? [[pl.key, true]] : []); assert.deepEqual([st.fga, st.fgm, p.st.fga, p.st.fgm], [+make, +make, 0, 0]); }
  });
  test('practice keeps no list, however long it goes on', () => { const G = game({ solo: true, user: true }); G.chart.take(G.p[0], 0, 5, 2); assert.equal(G.chart.list.length, 0); });
});
