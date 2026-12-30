// A player who stands still has his feet on the floor.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Rig } from '../src/animation/anim.js';
import { DT, lib } from './helpers.js';
import { low } from './soles.js';

const L = lib();
describe('feet', () => {
  test('a foot is flat from the first frame, for men of any size', () => {
    for (const s of [.92, 1, 1.09]) for (const mode of ['idle', 'ready', 'holdB']) { const r = new Rig(L, s); r.idleT = 1; r.wm = 0; r.update({ x: 0, z: 0, yaw: 2, vf: 0, vl: 0, mode }, DT); for (const q of ['L', 'R']) assert.ok(Math.abs(low(r, q)) < .015, `${s} ${mode} ${q}: ${low(r, q)}`); }
  });
  test('hips and hands do not move for it', () => {
    const [a, b] = [0, 1].map(() => { const r = new Rig(L); r.phase = 0; r.idleT = 1; return r; }); b.rest = () => { };
    for (let i = 0; i < 60; i++) for (const r of [a, b]) r.update({ x: 0, z: 0, yaw: 0, vf: 0, vl: 0, mode: 'ready' }, DT);
    for (const n of ['Pelvis', 'Head', 'L Hand', 'R Hand', 'L Thigh']) assert.deepEqual(a.bone(n, [0, 0, 0]), b.bone(n, [0, 0, 0]), n);
  });
});
