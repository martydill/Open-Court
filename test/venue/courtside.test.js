// The seats on the floor and the scorer's table: that they are clear of the lines, the baskets and the benches, and that a loose ball doesn't go through them.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import '../page.js';
import { empty, game, run, CT, DT } from '../helpers.js';
import { PRESS, ROW } from '../../src/game/court.js';
import { HX, HZ } from '../../src/venue/bowl.js';
const { places, crew } = await import('../../src/venue/courtside.js');
const KNEES = .72; // how far in front of the middle of his seat somebody's feet are

describe('where people sit', () => {
  test('behind the line the ball comes back from, feet and all', () => { for (const { x, z, yaw } of places()) { const fx = x + Math.sin(yaw) * KNEES, fz = z + Math.cos(yaw) * KNEES; assert.ok(Math.abs(fx) > ROW.x - .1 || Math.abs(fz) > ROW.z - .1, `${x}, ${z}`); } });
  test('facing the floor, inside the boards', () => { for (const { x, z, yaw } of [...places(), ...crew()]) { assert.ok(Math.sin(yaw) * x + Math.cos(yaw) * z < 0); assert.ok(Math.abs(x) < HX - .2 && Math.abs(z) < HZ - .3); } });
  test('not behind the baskets', () => { for (const { x, z } of places()) if (Math.abs(z) > CT.Z) assert.ok(Math.abs(x) > ROW.gap + .3); });
  test('nobody in anybody’s lap', () => { const all = [...places(), ...crew()]; all.forEach((a, i) => all.slice(i + 1).forEach(b => assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > .6))); });
  test('the table fits between the benches, which have that side to themselves', () => { for (const { z } of crew()) assert.ok(Math.abs(z) < 3.1); for (const { x, z } of places()) assert.ok(x < 0 || Math.abs(z) > CT.Z); });
});

describe('a loose ball', () => {
  const loose = (x, y, z, vx, vy, vz) => { const G = empty(); G.phase = 'live'; Object.assign(G.ball, { own: null, st: 'free', shot: null, pass: null, t: 1, x, y, z, vx, vy, vz }); return G; };
  test('comes back off the front row and the table, and is out of bounds', () => { for (const s of [[-8.5, 1, 2, -7, 1, 0], [8.5, .8, 0, 7, 1, 0], [5, 1, 15.5, 0, 1, 7], [-5, 1, -15.5, 0, 1, -7]]) { const G = loose(...s), b = G.ball; let far = 0; for (let i = 0; i < 40; i++) { G.step(DT); far = Math.max(far, Math.abs(b.x) - ROW.x, Math.abs(b.z) - ROW.z); } assert.ok(far > 0 && far < .25, String(far)); assert.equal(G.phase, 'dead'); } });
  test('comes back off the photographers, unless it goes over them or between them and the basket', () => { const far = (...s) => { const G = loose(...s); let z = 0; for (let i = 0; i < 30; i++) { G.step(DT); z = Math.max(z, Math.abs(G.ball.z)); } return z; }; for (const e of [1, -1]) { assert.ok(far(4.5, .4, e * 15, 0, 1, e * 6) < PRESS.z + .2); assert.ok(far(4.5, 1.1, e * 15.3, 0, 1, e * 6) > PRESS.z + .5); assert.ok(far(2.1, .4, e * 15, 0, 1, e * 6) > PRESS.z + .5); } });
  test('goes over their heads, and rolls on between the seats behind a basket', () => { const over = loose(-8.8, 2.6, 0, -6, 2, 0), under = loose(0, .3, 15.8, 0, 0, 5); run(over, .25); run(under, .25); assert.ok(over.ball.x < -ROW.x - .3); assert.ok(under.ball.z > ROW.z + .3); });
});

test('nobody runs into the seats', () => { for (let k = 0; k < 2; k++) { const G = game({ seed: k + 1, len: 180 }); let x = 0, z = 0; for (let i = 0; i < 60 * 30 && !G.over; i++) { G.step(DT); for (const p of G.p) { x = Math.max(x, Math.abs(p.x)); z = Math.max(z, Math.abs(p.z)); } } assert.ok(x < ROW.x - .4 && z < ROW.z - .4, `${x}, ${z}`); } });
