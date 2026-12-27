// The cinematic angle: where it turns, and when it gives way so that you can still play.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { Film } from '../../src/camera/film.js';
import { game, DT, HOOP } from '../helpers.js';
const AWAY = { x: 40, z: 40 };
// your man at x, z with the ball (or somebody else with it), everybody else far off, and the camera settled at once
function look({ x = 0, z = 4, ball = null, yaw = 0, calm = false, others = [], tall = false, vx = 0 } = {}) {
  const G = game({ user: true }), p = G.ctrl; for (const q of G.p) Object.assign(q, AWAY); Object.assign(p, { x, z, vx, vz: 0 }); G.phase = 'live'; let o = p; if (ball) { o = G.p[5]; Object.assign(o, ball); } G.give(o, 'drib'); G.ctrl = p; others.forEach((at, i) => Object.assign(G.p[6 + i], at));
  const film = new Film(calm); film.step(G, p, { yaw, cam: { x, z: z - 5 }, tall, cut: true }, DT); return { G, p, film, ...film.now };
}
describe('cinematic angle', () => {
  test('turns towards the hoop he attacks, but never far', () => { assert.ok(Math.abs(look().swing) < 1e-9); assert.ok(look({ x: 5 }).swing < -.1); assert.ok(look({ x: -5 }).swing > .1); for (const x of [-7.6, 7.6]) for (const z of [-14, 0, 12, 14]) assert.ok(Math.abs(look({ x, z }).swing) <= .55 + 1e-9); });
  test('on defence it turns towards the ball', () => { const z = -8; assert.ok(look({ z, ball: { x: 4, z: -4 } }).swing > .1); assert.ok(look({ z, ball: { x: -4, z: -4 } }).swing < -.1); });
  test('leaves the direction alone once the user has turned it round', () => { assert.ok(Math.abs(look({ x: 5, yaw: Math.PI }).swing) < 1e-9); });
  test('backs away when the ball is behind him, and lets more of the picture be sharp', () => { const a = look({ ball: { x: 0, z: 8 } }), b = look({ ball: { x: 0, z: -2 } }), c = look({ z: 13, ball: { x: 0, z: -13 } }); assert.equal(a.back, 0); assert.ok(b.back > 3 && b.back < 4); assert.equal(c.back, 5, 'no farther, or he would be too small to play'); assert.equal(look({ ball: { x: 0, z: 2 } }).back, 0, 'a ball just behind him is still in the picture'); assert.ok(b.blur < a.blur); assert.equal(look().back, 0); });
  test('rises over somebody in the way, not over a man to the side or in front of him', () => { const z = 4; assert.ok(look({ z, others: [{ x: 0, z: 2 }] }).rise > .2); assert.equal(look({ z, others: [{ x: 3, z: 2 }] }).rise, 0); assert.equal(look({ z, others: [{ x: 0, z: 5 }] }).rise, 0); });
  test('keeps closer to the middle on an upright phone', () => { assert.ok(Math.abs(look({ x: 5, tall: true }).shoulder) < Math.abs(look({ x: 5 }).shoulder)); });
  test('leans into a run and sways, unless less movement was asked for', () => { const a = look({ vx: 6 }), b = look({ vx: 6, calm: true }); assert.ok(a.roll > 0 && a.sway > 0); assert.equal(b.roll, 0); assert.equal(b.sway, 0); assert.deepEqual(b.film.hand(3).map(Math.abs), [0, 0]); });
  test('films either shooter at the line from behind', () => { for (const t of [0, 1]) { const { G, film } = look(), p = G.team(t)[0]; G.freeThrows.setup({ p, n: 2 }); const F = G.freeThrows.cur; assert.equal(film.man(G, F), p); film.step(G, p, { yaw: 0, cam: { x: 0, z: 0 }, F, cut: true }, DT); assert.equal(film.now.swing, t ? Math.PI : 0); assert.equal(Math.sign(HOOP * G.dir(t)), t ? -1 : 1); } });
  test('eases in and out, and leaves nothing behind for the other angles', () => { const { G, p } = look({ x: 5 }), film = new Film(false); film.step(G, p, { yaw: 0, cam: { x: 5, z: -1 } }, DT); assert.ok(film.now.swing < 0 && film.now.swing > -.05); for (let i = 0; i < 600; i++) film.rest(DT, false); for (const v of Object.values(film.now)) assert.ok(Math.abs(v) < 1e-3); film.step(G, p, { yaw: 0, cam: { x: 5, z: -1 }, cut: true }, DT); film.rest(DT, true); for (const v of Object.values(film.now)) assert.ok(Math.abs(v) < 1e-12); });
});
