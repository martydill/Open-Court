// The benches between two frames of the game: an assistant whose model arrives while nothing moves has no pose yet, and must wait for one before he is drawn.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { Reserve } from '../../src/animation/reserve.js';
import { Sitter } from '../../src/animation/sitting.js';
import { DT, game, lib } from '../helpers.js';

// three.js comes from a CDN and assets.js needs a page. Stand-ins with just what the staff use do for both.
const code = s => 'data:text/javascript,' + encodeURIComponent(s), THREE = code(`
  export class Vector3 {
    constructor(x = 0, y = 0, z = 0) { this.set(x, y, z); }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
    distanceTo(v) { return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z); }
    normalize() { const l = Math.hypot(this.x, this.y, this.z) || 1; return this.set(this.x / l, this.y / l, this.z / l); }
    crossVectors(a, b) { return this.set(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
  }
  export class Sphere { constructor(center, radius) { this.center = center; this.radius = radius; } }`), ASSETS = code('export const json = null, tex = null;');
register(code(`export const resolve = (s, c, next) => s === 'three' ? { url: ${JSON.stringify(THREE)}, shortCircuit: true } : s.endsWith('/assets.js') ? { url: ${JSON.stringify(ASSETS)}, shortCircuit: true } : next(s, c);`));
const { Sideline } = await import('../../src/render/sideline.js'), { Vector3, Sphere } = await import('three');

const camera = { position: new Vector3(0, 2, 20) }, frustum = { intersectsSphere: () => true }; // everybody is in the picture
// an arena with a game on and nobody on the benches yet
function bench() {
  const G = game(), seats = Array.from({ length: 22 }, (_, i) => ({ x: 9.9, z: (i < 11 ? 1 : -1) * (3.75 + i % 11 * .735), yaw: -Math.PI / 2, h: .485, e: 1 })), app = { host: 0, mode: 'play', demo: false, squad: { coaches: [], officials: { crew: { men: [] } } }, stage: { inGym: false, arena: { bench: { seats, leave() { } } } } };
  const S = Object.assign(Object.create(Sideline.prototype), { app, zc: 0, max: 0, crew: [], staff: [], free: [new Set(), new Set()], queue: [], towels: { meshes: [], hide() { }, begin() { }, end() { } }, on: false, odd: 0, sphere: new Sphere(new Vector3(), 1.6) }); S.sync(G, DT); return { S, G };
}
// what hire() does once a model has loaded; he has his notes on his knees, the one thing that is placed by his pose
function arrive(S, t = 0, i = 0) {
  const mind = new Reserve(t, true, () => .5), c = { t, i, mind, shown: 0, rig: new Sitter(lib(), 1, null, S.chair(t, i)), suit: { mesh: { visible: false, boundingSphere: new Sphere(new Vector3(), 0) }, show() { c.shown++; } }, held: { visible: false, matrix: { makeBasis() { }, setPosition(...p) { this.at = p; } } } }; mind.sit('notes', .01); S.staff.push(c); return c;
}
const hidden = c => { assert.equal(c.suit.mesh.visible, false); assert.equal(c.held.visible, false); assert.equal(c.shown, 0); };
const drawn = c => { assert.equal(c.suit.mesh.visible, true); assert.equal(c.held.visible, true); assert.equal(c.shown, 1); assert.ok(c.held.matrix.at.every(Number.isFinite)); };

test('a trainer gives his chair up when a club has players enough to need it', () => {
  for (const [n, off] of [[5, false], [8, true]]) { const { S, G } = bench(), t = arrive(S, 0, 8), a = arrive(S, 0, 0); t.mind.coach = 'staff'; Object.assign(S, { max: 8, phone: false, place(c, k, i, pl) { Object.assign(c, { t: k, i, pl }); }, enlist() { const c = { pl: null }; S.crew.push(c); return c; } }); const five = G.bench.pool[0].filter(p => G.bench.on(p)), rest = G.bench.pool[0].filter(p => !G.bench.on(p)), more = Array.from({ length: n }, (_, i) => rest[i] || { ...rest[0] }); G.bench.pool[0] = [...five, ...more]; S.seat(G); assert.equal(t.off, off, `${n} reserves`); assert.equal(a.off, false); const at = [...S.crew.filter(c => c.pl && c.t === 0), ...S.staff.filter(c => !c.off)].map(c => c.i); assert.equal(new Set(at).size, at.length); }
});

describe('an assistant who arrives late', () => {
  test('is not drawn while the game is paused, nor are his notes', () => { const { S } = bench(), c = arrive(S); for (let i = 0; i < 3; i++) S.view(camera, 45, 0, frustum); hidden(c); });
  test('is not drawn in a replay that began without him', () => { const { S } = bench(); S.remember(0); S.remember(1); const c = arrive(S); S.recall(0, 1, .5); S.view(camera, 45, DT, frustum); hidden(c); });
  test('is drawn with his notes once he has a pose, even if no time has passed', () => { for (const dt of [0, DT]) { const { S, G } = bench(), c = arrive(S); S.view(camera, 45, 0, frustum); S.sync(G, dt); S.view(camera, 45, dt, frustum); drawn(c); } });
  test('does not hide the one who was there before him', () => { const { S, G } = bench(), a = arrive(S); S.sync(G, DT); const b = arrive(S, 1); S.view(camera, 45, 0, frustum); drawn(a); hidden(b); });
});

describe('a change', () => {
  // a game with one reserve of team 0 on the bench, whom the coach wants to bring on
  const change = () => {
    const { S, G } = bench(), pl = G.bench.pool[0].find(p => !G.bench.on(p)), chair = S.chair(0, 3), c = { S: { warmups: { wear() { } }, wet: { value: 0 } }, pl, t: 0, i: 3, ready: true, wear: { top: true, cloth: true }, mind: new Reserve(0, false, () => .4), rig: new Sitter(lib(), pl.s, pl.look.b, chair), man: { A: {} }, face: { update() { } } }; S.app.teams = G.T; S.crew.push(c); S.who = S.stamp(G); G.phase = 'live'; let want = true; G.bench.due = t => t === 0 && want ? [pl] : []; const at = () => c.rig.bone('Pelvis', [0, 0, 0]), run = (sec, see = () => { }) => { for (let t = 0; t < sec; t += DT) { S.sync(G, DT); see(at()); } };
    return { S, G, c, chair, at, run, off: () => { want = false; } };
  };
  test('he walks to the table without a jump, sits on the floor, and gets up when the ball is dead', () => {
    const { G, c, at, run } = change(); run(.4); let was = at(), far = 0; run(12, p => { far = Math.max(far, Math.hypot(...p.map((v, k) => v - was[k]))); was = p; }); assert.ok(far < .06, `${far}`); assert.ok(c.trip.done && at()[1] < .4 && Math.abs(at()[2]) < 2, at().join()); assert.equal(c.wear.top, false); G.phase = 'dead'; run(1.3); assert.ok(at()[1] > .8 && c.rig.up === 1);
  });
  test('he goes back to his chair if the coach thinks better of it', () => { const { c, chair, at, run, off } = change(); run(12); off(); run(16); assert.equal(c.trip, null); const [x, , z] = at(); assert.ok(Math.hypot(x - chair.x, z - chair.z) < .3); });
  test('a cut finds him in his place', () => { const { S, G, c, run } = change(); run(2); assert.ok(c.trip.afoot); S.event('cut', { n: 'cut' }); assert.ok(c.trip.done); S.sync(G, DT); assert.ok(Math.abs(c.trip.me.z) < 2); });
  test('nobody goes anywhere behind the menu', () => { const { S, c, run } = change(); S.app.demo = true; run(3); assert.ok(!c.trip); });
});
