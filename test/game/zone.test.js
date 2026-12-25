// The 2-3 zone, playing against it, and when the computer's coach goes to it.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { game, empty, put, DT, HOOP, dist } from '../helpers.js';
import { places } from '../../src/game/zone.js';

const rate = (p, a) => { p.a = { ...p.a, ...a }; };
// team 0 attacks the zone of team 1, with the ball at (x, o) and the rest spread out
const zone = (x = 0, o = 8, opts = {}) => { const G = empty(opts); G.poss = 0; G.phase = 'live'; [[0, 8], [-6, 5], [6.6, .8], [0, 4.9], [3, .8]].forEach(([a, b], i) => put(G.p[i], a, HOOP - b)); G.give(put(G.p[0], x, HOOP - o), 'drib'); G.coaching.call(1, { guard: 'zone' }); G.dt = DT; places(x, o).forEach(([a, b], i) => put(G.p[5 + i], a, HOOP - b)); G.zone.step(); return G; };

describe('the shape', () => {
  test('two in front and three behind, with the center in the middle', () => { const l = places(0, 8); assert.ok(l[0][1] > 5 && l[1][1] > 5); for (const i of [2, 3, 4]) assert.ok(l[i][1] < 3.5); assert.ok(l[0][0] < 0 && l[1][0] > 0 && l[2][0] < 0 && l[3][0] > 0); assert.equal(l[4][0], 0); });
  test('left is right turned round', () => { for (const [a, o] of [[3, 7], [6, 5], [6.7, .6]]) { const r = places(a, o), l = places(-a, o); [1, 0, 3, 2, 4].forEach((k, i) => { assert.ok(Math.abs(l[i][0] + r[k][0]) < 1e-9 && Math.abs(l[i][1] - r[k][1]) < 1e-9, `${i} at ${a}, ${o}`); }); } });
  test('it slides with the ball without a jump', () => { let was = places(-6.8, .5); for (let i = 1; i <= 400; i++) { const k = i / 400, now = places(-6.8 + 13.6 * k, .5 + Math.sin(k * Math.PI) * 8); now.forEach((p, j) => assert.ok(Math.hypot(p[0] - was[j][0], p[1] - was[j][1]) < .35, `man ${j} at ${k}`)); was = now; } });
  test('the ball belongs to a guard out front, a wing in the corner and the center inside', () => { const at = (x, o) => zone(x, o).zone.ball[1]; assert.equal(at(-3, 7.5), 0); assert.equal(at(3, 7.5), 1); assert.equal(at(-6.7, .8), 2); assert.equal(at(6.7, .8), 3); assert.equal(at(.3, 1.8), 4); });
  test('on the edge between two areas nobody changes his mind', () => { const G = zone(3, 7.5); let n = 0, was = G.zone.ball[1]; for (let i = 0; i < 60; i++) { G.p[0].x = i % 2 ? .3 : -.3; G.zone.step(); if (G.zone.ball[1] !== was) n++; was = G.zone.ball[1]; } assert.ok(n <= 1); });
});

describe('who has whom', () => {
  test('whoever’s area the ball is in has him, and each of the others one man', () => { for (const [x, o] of [[0, 8], [5, 6], [-6.7, 1], [0, 2]]) { const G = zone(x, o); assert.equal(G.guard(G.p[0]), G.p[5 + G.zone.ball[1]]); assert.deepEqual([...G.mm[1]].sort(), [0, 1, 2, 3, 4]); assert.deepEqual(G.mm[0], [0, 1, 2, 3, 4], 'the other team is left alone'); } });
  test('he stands between the ball and the basket, and the rest are near the men in their areas', () => { const G = zone(4, 6), on = G.guard(G.p[0]), w = G.zone.at[on.id]; assert.ok(G.dh(w, 0) < G.dh(G.p[0])); assert.ok(dist(w, G.p[0]) < 1.6); const [c, out] = places(4, 6)[4], e = G.zone.at[9], q = G.man(G.p[9]); assert.equal(q, G.p[4]); assert.ok(dist(e, q) < Math.hypot(c - q.x, HOOP - out - q.z) - .2, 'the center leans to the man in his area'); });
  test('nobody chases a man across the floor', () => { const G = zone(0, 8), e = G.guard(G.p[1]); for (let i = 0; i <= 60; i++) { G.p[1].x = -6 + i * .2; G.zone.step(); } assert.notEqual(G.guard(G.p[1]), e); });
  test('leaving it, everybody has his own man again, and his orders', () => { const G = zone(5, 6); G.matchups.assign(1, G.p[0], G.p[7]); G.coaching.call(1, { guard: '' }); assert.equal(G.guard(G.p[0]), G.p[7]); assert.deepEqual(G.mm[1], G.matchups.order(1)); });
  test('orders about one man mean nothing in it, and screens change nothing', () => { const G = zone(0, 8); G.matchups.play(1, G.p[0], 'tight'); assert.equal(G.matchups.on(G.p[0]), 0); G.matchups.screen[1] = 'switch'; const was = [...G.mm[1]]; G.picks.call(G.p[0]); G.picks.cover(G.picks.cur); assert.equal(G.picks.cur.cov, 'zone'); assert.deepEqual(G.mm[1], was); });
  test('while the ball is far away they get back to their places', () => { const G = zone(0, 8); G.p[0].z = HOOP - 22; G.zone.step(); for (const p of G.team(1)) assert.ok(G.dh(G.zone.at[p.id], 0) < 8); });
});

describe('a game with it', () => {
  test('keeps to the rules, and hardly anybody is called for three seconds', () => { const G = game({ seed: 3, len: 180 }); for (const t of [0, 1]) G.coaching.call(t, { guard: 'zone' }); G.coaching.adjust = () => { }; let camped = 0; for (let i = 0; !G.over && i < 60 * 700; i++) { G.step(DT); for (const m of G.mm) assert.equal(new Set(m).size, 5); camped += G.ev.filter(e => e.n === 'technical' && !e.own).length; G.ev.length = 0; } assert.ok(G.over); assert.ok(camped < 4, `${camped} times`); });
  test('the user hears that the other team is in one, once for each time', () => { const G = zone(0, 8, { user: true }); assert.equal(G.msg.txt, `${G.T[1].nick} are in a zone`); G.msg = null; G.zone.step(); assert.equal(G.msg, null); const H = zone(0, 8); assert.equal(H.msg, null, 'nobody is playing'); });
  test('not in practice', () => { const G = game({ user: true, solo: true }); G.coaching.calls[1].guard = 'zone'; assert.equal(G.zone.on(1), false); });
  test('the screen button says why it does nothing', () => { const G = empty({ user: true }); G.coaching.call(0, { guard: 'zone' }); G.phase = 'live'; G.poss = 1; G.give(put(G.p[5], 0, -5), 'drib'); G.controls.press('screen'); assert.equal(G.matchups.screen[0], ''); assert.match(G.msg.txt, /zone/); });
});

describe('against it', () => {
  test('the four without the ball stand in the gaps, not on top of each other or in the lane', () => { for (const [x, o] of [[0, 8], [5.5, 5.5], [-5.5, 5.5], [6.7, 1]]) { const G = zone(x, o), l = [1, 2, 3, 4].map(i => G.offense.spotFor(G.p[i], G.p[0])); l.push([x, o]); l.forEach((a, i) => l.forEach((b, j) => { if (i < j) assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 2.3, `${i} and ${j} with the ball at ${x}, ${o}`); })); for (const [a, b] of l.slice(0, 4)) assert.ok(Math.abs(a) > 2.44 || b > 4.19); } });
  test('one man waits at the free-throw line and the center follows the ball along the baseline', () => { for (const s of [1, -1]) { const G = zone(4 * s, 7); const [a, o] = G.offense.spotFor(G.p[3], G.p[0]); assert.ok(Math.abs(a) < 1.1 && o > 4.19 && o < 5.5); assert.equal(Math.sign(G.offense.spotFor(G.p[4], G.p[0])[0]), s); } });
  test('nobody cuts through it', () => { const G = zone(0, 8); for (const q of G.team(0).slice(1)) { q.cutT = -1; G.offense.offBall(q, DT); assert.ok(!q.cut); } });
});

describe('the computer’s coach', () => {
  const at = (three, more = () => { }, o = {}) => { const G = game({ user: true, ...o }); for (const p of G.team(0)) rate(p, { three }); more(G); G.coaching.adjust(1); return G.coaching.calls[1].guard; };
  test('goes to it against a team that can’t shoot, except on Rookie', () => { assert.equal(at(62), 'zone'); assert.equal(at(80), ''); assert.equal(at(62, () => { }, { diff: 'Rookie' }), ''); });
  test('what has gone in tonight counts too', () => { assert.equal(at(72, G => { Object.assign(G.p[1].st, { tpa: 8, tpm: 0 }); }), 'zone'); assert.equal(at(68, G => { Object.assign(G.p[1].st, { tpa: 8, tpm: 6 }); }), ''); });
  test('not with a shooter hurting them, nor far behind at the end', () => { const hot = three => G => { rate(G.p[1], { three }); G.p[1].st.pts = 14; G.score = [16, 6]; }; assert.equal(at(58, hot(90)), 'star'); assert.equal(at(58, hot(60)), 'zone', 'one who scores inside is a reason for it'); assert.equal(at(62, G => { G.per = G.quarters; G.score = [20, 8]; }), 'press'); });
});
