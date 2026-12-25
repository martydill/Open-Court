// Men on the bench who walk to the scorer's table and back, and the towels they wave.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { Errand, FLOOR, front, spot } from '../src/animation/errand.js';
import { BREADTH, COLS, LENGTH, ROWS, Towel } from '../src/animation/towel.js';
import { Sitter } from '../src/animation/sitting.js';
import { ROW } from '../src/game/court.js';
import { CT, DT, game, lib } from './helpers.js';
const chairs = [1, -1].flatMap(e => Array.from({ length: 11 }, (_, i) => ({ x: ROW.x + .63, z: e * (3.75 + i * .735), yaw: -Math.PI / 2, h: .485 }))), away = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const walk = (E, others = [], see = () => { }) => { let t = 0; for (; t < 20 && !E.done; t += DT) { E.step(DT, others); see(E); } return t; };

describe('the way to the table and back', () => {
  test('ends in the right place, before long', () => { for (const c of chairs) for (const k of [0, 1]) for (const [from, to] of [[c, spot(Math.sign(c.z), k)], [spot(Math.sign(c.z), k), c]]) { const E = new Errand({ from, to }), t = walk(E), [x, z] = front(to); assert.ok(t < 12, `${t}`); assert.ok(Math.hypot(E.me.x - x, E.me.z - z) < .08); assert.ok(Math.abs(E.me.yaw - to.yaw) < .05); assert.equal(E.stand, 0); } });
  test('is off the floor and in front of everybody\u2019s feet', () => { for (const c of chairs) walk(new Errand({ from: c, to: spot(Math.sign(c.z), 0) }), [], ({ me, afoot }) => { if (!afoot || Math.abs(me.z - c.z) < .6) return; assert.ok(me.x > CT.X + .2 && me.x < ROW.x - .3, `${me.x}`); }); });
  test('goes round the coach', () => { for (const c of chairs.filter(c => Math.abs(c.z) > 6)) { const coach = { x: ROW.x - .4, z: Math.sign(c.z) * 4.5 }; let near = 9; walk(new Errand({ from: c, to: spot(Math.sign(c.z), 1) }), [coach], ({ me }) => { near = Math.min(near, away(me, coach)); }); assert.ok(near > .5, `${near}`); } });
  test('there is room for two at the table, clear of the line and of each other', () => { for (const e of [1, -1]) { const [a, b] = [0, 1].map(k => spot(e, k)); assert.ok(away(a, b) > .8); assert.ok(FLOOR.x - .6 > CT.X); } assert.ok(away(spot(1, 0), spot(-1, 0)) > 1); });
  test('on the floor he sits with his hands and feet where they belong', () => { const s = spot(1, 0), r = new Sitter(lib(), 1, null, s); r.settle('floor', 0, .01); for (let i = 0; i < 60; i++) r.pose({ look: [0, 1, 0] }, DT); const at = n => r.bone(n, [0, 0, 0]); assert.ok([...r.G, ...r.P].every(Number.isFinite)); assert.ok(at('Pelvis')[1] < .25); assert.ok(at('Head')[1] > .6); for (const n of ['L Foot', 'R Foot']) assert.ok(at(n)[1] > .02 && at(n)[1] < .16); for (const n of ['L Hand', 'R Hand']) assert.ok(at(n)[1] > .2); });
});

describe('a towel', () => {
  const swing = (sec, see) => { const T = new Towel(); for (let t = 0; t < sec; t += DT) { const a = t * 11; T.step(DT, [Math.cos(a) * .18, 2.1, Math.sin(a) * .18], [-Math.sin(a), 0, Math.cos(a)]); see(T, t); } return T; };
  test('keeps its size while it is swung, and flies out', () => { let far = 0; swing(4, ({ p }, t) => { assert.ok(p.every(Number.isFinite)); if (t < 1) return; for (let c = 0; c < COLS; c++) { let l = 0; for (let r = 1; r < ROWS; r++) { const i = (r * COLS + c) * 3, j = i - COLS * 3; l += Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1], p[i + 2] - p[j + 2]); } assert.ok(l < LENGTH * 1.25 && l > LENGTH * .7, `${l}`); } const i = (COLS * ROWS - 1) * 3; far = Math.max(far, Math.hypot(p[i], p[i + 2])); }); assert.ok(far > .3, `${far}`); });
  test('hangs straight down from a still hand, and starts afresh after a cut', () => { const T = new Towel(); for (let i = 0; i < 200; i++) T.step(DT, [1, 2, 3], [1, 0, 0]); for (const at of [[1, 2, 3], [5, 2, -4]]) { T.step(DT, at, [1, 0, 0]); const i = (COLS * ROWS - 1) * 3; assert.ok(Math.abs(T.p[i + 1] - (2 - LENGTH)) < .08, `${T.p[i + 1]}`); assert.ok(Math.abs(T.p[i] - at[0]) < BREADTH); } });
});

describe('who is due to come on', () => {
  const tire = (o, i) => { const G = game({ seed: 2, len: 180, fat: true, auto: true, ...o }); G.p[i].en = .2; return G; };
  test('is the man the coach then brings on', () => { for (const i of [0, 3, 6, 9]) { const G = tire({}, i), t = i < 5 ? 0 : 1, [pl] = G.bench.due(t); assert.ok(pl && !G.bench.on(pl)); G.dead('Out of bounds', 0); for (let k = 0; k < 60 * 3 && G.phase === 'dead'; k++) { G.p[i].en = Math.min(G.p[i].en, .2); G.step(DT); } assert.equal(G.p[i].key, pl.key); } });
  test('looking changes nothing', () => { const a = tire({}, 0), b = tire({}, 0); for (let k = 0; k < 600; k++) { a.step(DT); b.step(DT); a.bench.due(0); a.bench.due(1); } assert.deepEqual([a.ball.x, a.ball.z, a.rnd()], [b.ball.x, b.ball.z, b.rnd()]); });
  test('is nobody while the user makes his own changes, or everybody is fresh', () => { assert.deepEqual(tire({ user: true, auto: false }, 0).bench.due(0), []); assert.equal(tire({ user: true, auto: false }, 6).bench.due(1).length, 1); const G = game({ seed: 2 }); assert.deepEqual([...G.bench.due(0), ...G.bench.due(1)], []); });
  test('somebody who fouls out has to be replaced', () => { const G = game({ seed: 2, user: true, auto: false }); G.bench.out.add(G.p[2].key); const l = G.bench.due(0); assert.equal(l.length, 1); assert.ok(!G.bench.on(l[0])); });
});
