// The photographers, the television men and the people with mops at the ends of the floor: where they are, when they work, and that they are in nobody's way.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { CUSHION, filmHands, mopHands, Press, SITS } from '../src/animation/press.js';
import { Rig } from '../src/animation/anim.js';
import { Sitter } from '../src/animation/sitting.js';
import { hands, pose } from '../src/animation/upright.js';
import { BASE } from '../src/animation/referees.js';
import { PRESS, ROW } from '../src/game/court.js';
import { CT, DT, game, lib } from './helpers.js';
import './page.js';
const { places } = await import('../src/venue/courtside.js');
const all = [false, true].map(phone => new Press(phone)), of = (P, kind) => P.men.filter(m => m.kind === kind), KNEES = .72;

describe('where they are', () => {
  test('photographers and a television man at both ends, and mops only where there is power to spare', () => { for (const P of all) for (const e of [1, -1]) { const n = k => of(P, k).filter(m => m.e === e).length; assert.ok(n('photo') >= 2); assert.equal(n('tv'), 1); } assert.equal(of(all[0], 'mop').length, 4); assert.equal(of(all[1], 'mop').length, 0); });
  test('those at one end are the others turned round, in the same order', () => { for (const { men } of all) for (let i = 0; i < men.length / 2; i++) assert.equal(men[i].kind, men[i + men.length / 2].kind); });
  test('behind the referee who runs along the baseline, facing the floor', () => { for (const P of all) for (const m of P.men) { assert.ok(Math.abs(m.z) > BASE + .3); assert.ok(Math.sin(m.yaw) * m.x + Math.cos(m.yaw) * m.z < 0); } for (const m of of(all[0], 'photo')) assert.ok(Math.abs(m.z) - .5 > BASE); });
  test('the photographers sit where a loose ball comes back from, clear of the basket', () => { for (const P of all) for (const m of of(P, 'photo')) { assert.ok(Math.abs(m.x) > PRESS.from + .3 && Math.abs(m.x) < PRESS.to - .3); assert.ok(Math.abs(Math.abs(m.z) - .47 - PRESS.z) < .05); } });
  test('nobody is in the seats, or in another’s way', () => { const seats = places(); for (const { men } of all) men.forEach((a, i) => { for (const s of seats) assert.ok(Math.hypot(a.x - s.x - Math.sin(s.yaw) * KNEES, a.z - s.z - Math.cos(s.yaw) * KNEES) > .3, `${a.kind} ${a.x}, ${a.z}`); men.slice(i + 1).forEach(b => assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > .9)); }); for (const m of of(all[0], 'tv')) assert.ok(m.x > -ROW.x && m.x < -CT.X - .4); });
});

describe('the photographers', () => {
  const G = game({ seed: 3 }), P = new Press(false), up = e => of(P, 'photo').filter(m => m.e === e && m.up).length, wait = s => { for (let i = 0; i < s * 60; i++) P.step(G, DT); };
  test('have their cameras up when the ball is at their end, and down when it is not', () => { G.phase = 'live'; G.ball.z = 9; wait(6); assert.equal(up(1), 4); assert.equal(up(-1), 0); G.ball.z = -9; wait(8); assert.equal(up(1), 0); assert.equal(up(-1), 4); G.phase = 'dead'; wait(8); assert.equal(up(-1), 0); });
  test('sit on the floor with a hand on the camera at the eye and the other under the lens', () => {
    for (const e of [1, -1]) for (const turn of [-1, 0, 1]) for (const n of ['shoot', 'lower']) { const s = new Sitter(lib(), 1, null, { x: 4 * e, z: e * SITS, yaw: e > 0 ? Math.PI : 0, h: CUSHION }); s.settle(n, 0, .01); for (let i = 0; i < 90; i++) s.pose({ look: [0, 1.5, e * 6], talk: turn }, DT); const o = [0, 0, 0], at = b => [...s.bone(b, o)], head = at('Head'), [l, r] = ['L Hand', 'R Hand'].map(at); assert.ok([...s.G, ...s.P].every(Number.isFinite)); assert.ok(head[1] > .6 && head[1] < 1.05, `${head[1]}`); assert.ok(at('Pelvis')[1] < .4); for (const f of ['L Foot', 'R Foot']) { const [, y, z] = at(f); assert.ok(y > .02 && y < .16, `${y}`); assert.ok(Math.abs(z) > PRESS.z - .2); } const d = Math.hypot(r[0] - head[0], r[1] - head[1], r[2] - head[2]); assert.ok(n === 'shoot' ? d < .32 : d > .32, `${n} ${d}`); assert.ok(Math.hypot(l[0] - r[0], l[1] - r[1], l[2] - r[2]) < .32); }
  });
});

describe('flashes', () => {
  test('go off at a dunk, at that end only, and are over quickly', () => { const G = game({ seed: 3 }), P = new Press(false); G.phase = 'live'; G.ball.z = 9; for (let i = 0; i < 360; i++) P.step(G, DT); assert.ok(of(P, 'photo').every(m => m.flash === 0)); P.event('dunk'); const lit = new Set(); let t = 0; for (let i = 0; i < 90; i++) { P.step(G, DT); for (const m of of(P, 'photo')) if (m.flash) { lit.add(m); t = i * DT; } } assert.equal(lit.size, 4); assert.ok([...lit].every(m => m.e === 1)); assert.ok(t < 1.4, `${t}`); });
});

describe('the mops', () => {
  const stop = () => { const G = game({ seed: 4 }); G.phase = 'dead'; G.brk = { q: 1 }; G.p.forEach((p, i) => { p.x = 6; p.z = i < 5 ? 5.6 : -5.6; }); return G; }, step = (P, G, s, see = () => { }) => { for (let i = 0; i < s * 60; i++) { P.step(G, DT); see(); } };
  test('come out in a break, wipe the lane, and are back beside the basket before long', () => { const G = stop(), P = new Press(false), men = of(P, 'mop'), home = men.map(m => [m.x, m.z]); let wet = 0, fast = 0; step(P, G, 4, () => { for (const m of men) { fast = Math.max(fast, Math.hypot(m.vx, m.vz)); if (m.busy > .8) { wet++; assert.ok(Math.abs(m.x) < 2.6 && Math.abs(m.z) < CT.Z); } } }); assert.ok(wet > 200, `${wet}`); assert.ok(fast < 6, `${fast}`); G.brk = null; G.phase = 'live'; step(P, G, 5); men.forEach((m, i) => assert.ok(Math.hypot(m.x - home[i][0], m.z - home[i][1]) < .15, `${m.x}, ${m.z}`)); });
  test('a cut in the broadcast puts them back at once', () => { const G = stop(), P = new Press(false), [m] = of(P, 'mop'); step(P, G, 3); G.brk = null; G.phase = 'inb'; P.event('cut'); P.step(G, DT); assert.ok(Math.abs(m.z) > CT.Z + 2); assert.equal(m.busy, 0); });
  test('they never go through the base of the basket', () => { const G = stop(), P = new Press(false), men = of(P, 'mop'), clear = () => { for (const m of men) if (Math.abs(m.z) > CT.Z + .9) assert.ok(Math.abs(m.x) > .9, `${m.x}, ${m.z}`); }; step(P, G, 5, clear); G.brk = null; G.phase = 'live'; step(P, G, 5, clear); });
});

test('hands reach what they hold', () => { for (const [n, tool] of [['mop carried', mopHands(0)], ['mop pushed', mopHands(1)], ['television camera', filmHands]]) { const rig = new Rig(lib(), 1), me = { i: 4, x: 2, z: 3, yaw: .6, vx: 0, vz: 0, pose: null }; for (let i = 0; i < 90; i++) pose(rig, me, DT, { look: [0, 1.6, 0], tool }); hands(rig, me, { tool }).forEach((t, i) => { if (!t) return; const o = rig.bone(i ? 'R Hand' : 'L Hand', [0, 0, 0]), d = Math.hypot(o[0] - t.p[0], o[1] - t.p[1], o[2] - t.p[2]); assert.ok(d < .06, `${n}, hand ${i}: ${d}`); }); } });
test('the game goes the same with them as without', () => { const play = on => { const G = game({ seed: 6, len: 60 }), P = new Press(false); for (let i = 0; i < 60 * 40; i++) { G.step(DT); if (on) P.step(G, DT); } return [G.score, G.clock, G.ball.x, G.ball.z, G.rnd()]; }; assert.deepEqual(play(true), play(false)); });
test('through a whole game they are out of the way whenever the ball is in play', () => { const G = game({ seed: 2, len: 60 }), P = new Press(false); let t = 9, n = 0; for (let i = 0; i < 60 * 150 && !G.over; i++) { G.step(DT); P.step(G, DT); t = G.phase === 'dead' ? 0 : t + DT; for (const m of P.men) { assert.ok([m.x, m.z, m.yaw].every(Number.isFinite)); if (m.kind === 'mop' && t > 3 && Math.abs(m.z) < CT.Z) n++; } } assert.equal(n, 0); });
