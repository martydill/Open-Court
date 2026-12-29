// The simulated game: box scores that add up and numbers a real league would have.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { simulate } from '../../src/league/live.js';
import { misfit, bestFive, even, ease } from '../../src/league/rotation.js';
import { league, sum } from './helpers.js';

const L = league(5), N = 400, games = Array.from({ length: N }, (_, i) => ({ g: { h: i % 30, a: (i * 7 + 11 + (i % 30 === (i * 7 + 11) % 30 ? 1 : 0)) % 30 } })).filter(x => x.g.h !== x.g.a).map(x => ({ ...x, r: simulate(L, x.g) }));
describe('a simulated game', () => {
  test('every box score adds up', () => {
    for (const { r } of games) { assert.notEqual(r.score[0], r.score[1]); r.box.forEach((b, i) => { assert.equal(sum(b, q => q.pts), r.score[i]); assert.equal(sum(r.quarters, q => q[i]), r.score[i]); assert.ok(Math.abs(sum(b, q => q.min) - 5 * (48 + 5 * r.ot)) < 1e-6); assert.equal(sum(b, q => q.gs), 5); for (const q of b) { assert.equal(q.pts, 2 * q.fgm + q.tpm + q.ftm); assert.ok(q.fgm <= q.fga && q.tpm <= q.tpa && q.ftm <= q.fta && q.tpa <= q.fga && q.orb <= q.reb); } assert.ok(sum(b, q => q.ast) <= sum(b, q => q.fgm)); }); }
  });
  test('men play whole minutes, odd ones about as often as even', () => { const all = games.flatMap(x => x.r.box.flat()), odd = sum(all, q => q.min % 2) / all.length; assert.ok(all.every(q => Number.isInteger(q.min))); assert.ok(odd > .4 && odd < .6, `${odd.toFixed(3)} odd`); });
  test('six fouls and a man is out', () => { const L = league(5), all = [...games.map(x => x.r), ...Array.from({ length: 1500 }, (_, i) => simulate(L, { h: i % 30, a: (i + 11) % 30 }))].flatMap(r => r.box.flat()); assert.ok(all.some(q => q.pf === 6)); assert.equal(Math.max(...all.map(q => q.pf)), 6); });
  test('the averages are those of a real league', () => {
    const b = games.flatMap(x => x.r.box.flat()), n = games.length * 2, per = k => sum(b, q => q[k]) / n, near = (v, lo, hi, what) => assert.ok(v > lo && v < hi, `${what}: ${v.toFixed(3)}`); near(per('pts'), 108, 121, 'points'); near(per('fgm') / per('fga'), .45, .5, 'field goals'); near(per('tpm') / per('tpa'), .33, .39, 'threes'); near(per('ftm') / per('fta'), .72, .84, 'free throws'); near(per('reb'), 40, 48, 'rebounds'); near(per('ast'), 22, 30, 'assists'); near(per('tov'), 11, 16, 'turnovers'); near(sum(games, x => x.r.score[0] > x.r.score[1] ? 1 : 0) / games.length, .5, .68, 'home wins');
  });
  test('the better club usually wins', () => { const p = L.powers(), order = [...p.keys()].sort((a, b) => p[b] - p[a]), g = { h: order[0], a: order[29] }; let w = 0; for (let i = 0; i < 100; i++) { const r = simulate(L, g); if (r.score[0] > r.score[1]) w++; } assert.ok(w > 80, `${w}`); });
});
describe('the rotation', () => {
  test('gives out 240 minutes to men who are fit', () => { for (let t = 0; t < 30; t++) { const p = L.rotation.of(t); assert.equal(new Set(p.five).size, 5); assert.ok(Math.abs(sum(Object.values(p.min), m => m) - 240) < .1); assert.ok(Math.max(...Object.values(p.min)) <= 44.01); } });
  test('puts men where they belong', () => { const men = [0, 1, 2, 3, 4].map(pos => ({ id: 10 + pos, pos, ovr: 80 })); assert.deepEqual(bestFive(men.slice().reverse()), [10, 11, 12, 13, 14]); assert.equal(misfit(2, 2), 0); assert.ok(misfit(0, 4) > misfit(0, 1)); });
  test('a very good man starts out of position rather than sit', () => { const men = [...[0, 1, 2, 3, 4].map(pos => ({ id: pos, pos, ovr: 75 })), { id: 9, pos: 0, ovr: 90 }]; assert.ok(bestFive(men).includes(9)); });
  test('a club the user leaves goes back to its coach’s', () => {
    const l = league(6), t = l.s.user, was = l.rotation.of(t, false).five, men = l.roster(t).slice().sort((a, b) => a.ovr - b.ovr).map(p => p.id); l.mine.plan = { five: men.slice(0, 5), bench: men.slice(5), min: Object.fromEntries(men.map(id => [id, 16])) }; l.rotation.dirty(t); assert.deepEqual(l.rotation.of(t).five, men.slice(0, 5));
    l.takeOver(t ? 0 : 1); assert.equal(l.s.teams[t].plan, null); assert.deepEqual(l.rotation.of(t).five, was);
  });
  test('the user’s plan holds, and an injury is filled in', () => {
    const l = league(6), t = l.s.user, was = l.rotation.of(t), five = [was.bench[0], ...was.five.slice(1)], bench = [was.five[0], ...was.bench.slice(1)], min = { ...was.min }; l.mine.plan = { five, bench, min }; l.rotation.dirty(t); assert.deepEqual(l.rotation.of(t).five, five);
    const p = l.people.get(five[2]); l.medical.hurt(p, { name: 'Broken hand', days: 30, cost: 0 }); const now = l.rotation.of(t); assert.ok(!now.five.includes(p.id) && !now.bench.includes(p.id)); assert.equal(now.five.length, 5); assert.ok(Math.abs(sum(Object.values(now.min), m => m) - 240) < .1); l.medical.pass(40); assert.deepEqual(l.rotation.of(t).five, five);
  });
  test('a tired man plays less tonight and the others make it up, but he still starts', () => {
    const l = league(6), t = 9; l.tidy(); l.open(); l.staff.at(t, 'coach').rest = 1; const was = l.rotation.of(t), id = was.five[0], p = l.people.get(id), total = m => sum(Object.values(m), x => x); p.tir = 5; l.rotation.dirty(t); assert.equal(ease(p), 0); assert.ok(Math.abs(l.rotation.of(t).min[id] - was.min[id]) < .01);
    p.tir = 20; l.s.day++; const now = l.rotation.of(t); assert.deepEqual(now.five, was.five); assert.ok(now.min[id] < was.min[id] - 4, `${was.min[id]} to ${now.min[id]}`); assert.ok(now.min[was.bench[0]] > was.min[was.bench[0]]); assert.ok(Math.abs(total(now.min) - 240) < .1);
    assert.equal(l.rotation.of(t, true).min[id], l.rotation.auto(t, true).min[id], 'nobody is spared in the playoffs'); p.tir = 0; l.s.day++; assert.ok(Math.abs(l.rotation.of(t).min[id] - was.min[id]) < .01, 'and he has his minutes back when he is fresh');
  });
  test('some coaches spare tired men more than others', () => { const l = league(6), t = 9, id = l.rotation.of(t).five[0], c = l.staff.at(t, 'coach'), at = r => { c.rest = r; l.rotation.dirty(t); return l.rotation.of(t).min[id]; }; l.people.get(id).tir = 20; assert.ok(at(.4) > at(1) + 1 && at(1) > at(1.6) + 1); });
  test('the user’s own minutes stay as he set them, however tired the men are', () => { const l = league(6), t = l.s.user, was = l.rotation.of(t), min = { ...was.min }; l.mine.plan = { five: was.five, bench: was.bench, min }; for (const p of l.roster(t)) p.tir = p.id % 2 * 25; l.rotation.dirty(t); const now = l.rotation.of(t); for (const id in min) assert.ok(Math.abs(now.min[id] - min[id]) < .01); });
  test('minutes are evened out even when one man is asked for too many', () => { const m = even({ a: 60, b: 60, c: 40, d: 40, e: 40, f: 10, g: 10 }); assert.ok(Math.max(...Object.values(m)) <= 44.01); assert.ok(Math.abs(sum(Object.values(m), x => x) - 240) < .5); });
});
