// Muscles swell with what a man does: the biceps as the elbow bends, the calves as he goes up on his toes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rig } from '../src/animation/anim.js';
import { NE } from '../src/animation/face.js';
import { brawn, EFFORT, effort, FULL, TIGHT } from '../src/animation/effort.js';
import { DT, game, lib } from './helpers.js';

const read = (rig, k = 1) => { const bm = new Float32Array(16).fill(9); effort(rig, k, bm, 0); return bm; };
test('the numbers fit in behind those of the face', () => { assert.equal(EFFORT, NE); const bm = read(stand()); for (let i = 0; i < 16; i++) if (i < EFFORT || i > EFFORT + 3) assert.equal(bm[i], 9); });
function stand() { const r = new Rig(lib()); for (let i = 0; i < 30; i++) r.update({ x: 0, z: 0, yaw: 0, vf: 0, vl: 0, mode: 'idle' }, DT); return r; }
test('a straight arm is at rest and a bent one is not', () => {
  const r = stand(), { P, L: { arm: [A] } } = r, put = (i, v) => { for (let k = 0; k < 3; k++) P[i * 3 + k] = v[k]; }; put(A.U, [0, 1.5, 0]); put(A.F, [0, 1.2, 0]); put(A.Ha, [0, .9, 0]); assert.equal(read(r)[EFFORT], 0); put(A.Ha, [0, 1.45, .12]); assert.ok(read(r)[EFFORT] > .95); assert.ok(read(r, .5)[EFFORT] < .51);
});
test('an arm tensed for show goes well beyond one that is only bent, and a weak one less far', () => {
  const r = stand(), { P, L: { arm: [A] } } = r, put = (i, v) => { for (let k = 0; k < 3; k++) P[i * 3 + k] = v[k]; }; put(A.U, [0, 1.5, 0]); put(A.F, [.3, 1.55, 0]); put(A.Ha, [.1, 1.78, 0]); assert.ok(read(r, FULL)[EFFORT] <= FULL); r.sh[0].tight = 1; assert.ok(Math.abs(read(r, FULL)[EFFORT] - TIGHT) < .01); const weak = read(r, .5)[EFFORT]; assert.ok(weak > FULL && weak < (FULL + TIGHT) / 2, `${weak}`);
  put(A.Ha, [.6, 1.6, 0]); assert.ok(read(r)[EFFORT] < .1, 'not while it is straight');
});
test('standing flat his calves are at rest, and on his toes they work', () => {
  const r = stand(), { P, L: { C } } = r; assert.ok(read(r)[EFFORT + 2] < .15, `${read(r)[EFFORT + 2]}`); const f = C['L Foot'] * 3, t = C['L Toe0'] * 3; P[t] = P[f]; P[t + 1] = P[f + 1] - .16; P[t + 2] = P[f + 2] + .02; assert.ok(read(r)[EFFORT + 2] > .9);
});
test('more muscle swells more, within reason', () => { assert.ok(brawn({ mus: .6 }) > brawn({ mus: 0 })); for (const mus of [-1, 1]) assert.ok(brawn({ mus }) >= .5 && brawn({ mus }) <= 1.25); });
test('it is never out of range and never jumps in a game', () => {
  const G = game(), was = G.p.map(p => read(p.rig)); for (let i = 0; i < 20 / DT; i++) { G.step(DT); G.ev.length = 0; G.p.forEach((p, j) => { const n = read(p.rig); for (let k = EFFORT; k < EFFORT + 4; k++) { assert.ok(n[k] >= 0 && n[k] <= (k < EFFORT + 2 && p.rig.sh[k - EFFORT].tight > 0 ? TIGHT : 1)); if (i > 5 && G.phase === 'play') assert.ok(Math.abs(n[k] - was[j][k]) < .75, `${p.id} ${k}: ${was[j][k]} to ${n[k]}`); } was[j] = n; }); }
});
