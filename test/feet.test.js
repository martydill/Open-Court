// A player who stands still has his feet on the floor.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Rig } from '../src/animation/anim.js';
import { DT, game, lib } from './helpers.js';

const L = lib(), H = L.H;
// height in metres of a point under the foot, given where it is on the model at rest
function height(r, bone, p) { const i = L.C[bone], g = i * 9 + 3; return r.P[i * 3 + 1] + [0, 1, 2].reduce((y, k) => y + r.G[g + k] * (p[k] - H[bone][k]) * r.s, 0); }
const sole = (r, q) => { const s = q === 'L' ? 1 : -1; return [height(r, q + ' Foot', [.130 * s, 0, -.08]), height(r, q + ' Toe0', [.165 * s, 0, .12]), height(r, q + ' Toe0', [.175 * s, 0, .19])]; };
const low = (r, q) => Math.min(...sole(r, q)), shaking = r => r.gw > .01 && /^shakeleg/.test(r.gn);

// one stretch of a game, watched by all the tests below. The seed has to be one where somebody shakes a leg
const seen = { feet: 0, off: 0, sunk: 0, shake: 0 };
{ const G = game({ seed: 6, len: 1200 }); for (let i = 0; i < 60 / DT; i++) { G.step(DT); G.ev.length = 0; for (const p of G.p) { const r = p.rig; if (p.off) continue; for (const q of ['L', 'R']) { const y = low(r, q); if (shaking(r)) seen.shake = Math.max(seen.shake, y); else if (!p.act && r.aw < .01 && r.bv < .15 && r.wm < .05) { seen.feet++; if (y > .015) seen.off++; if (y < -.01) seen.sunk++; } } } } }

// Another stretch, for the feet of men on their way: how often a foot that touches the floor slides along it at more than half a metre a second, and how often a man who is walking has neither on it.
const at = (r, bone, p) => { const i = L.C[bone], g = i * 9; return [0, 1, 2].map(a => r.P[i * 3 + a] + [0, 1, 2].reduce((y, k) => y + r.G[g + a * 3 + k] * (p[k] - H[bone][k]) * r.s, 0)); };
const points = (r, q) => { const s = q === 'L' ? 1 : -1; return [at(r, q + ' Foot', [.130 * s, 0, -.08]), at(r, q + ' Toe0', [.165 * s, 0, .12]), at(r, q + ' Toe0', [.175 * s, 0, .19])]; };
const slide = { walk: [0, 0], jog: [0, 0], men: 0, up: 0 };
{ const G = game({ seed: 3, len: 1200 }), last = new Map(); for (let i = 0; i < 60 / DT; i++) { G.step(DT); G.ev.length = 0; for (const p of G.p) {
  const v = Math.hypot(p.vx, p.vz), was = last.get(p); if (p.off || p.act || v < .3 || v > 3.2) { last.delete(p); continue; } const now = [points(p.rig, 'L'), points(p.rig, 'R')], k = v < 1.5 ? 'walk' : 'jog'; last.set(p, now);
  if (k === 'walk') { slide.men++; if (now.every(f => f.every(c => c[1] > .018))) slide.up++; } if (!was) continue;
  now.forEach((f, n) => { let j = -1; f.forEach((c, m) => { if (c[1] < .015 && was[n][m][1] < .015 && (j < 0 || c[1] < f[j][1])) j = m; }); if (j < 0) return; slide[k][1]++; if (Math.hypot(f[j][0] - was[n][j][0], f[j][2] - was[n][j][2]) / DT > .5) slide[k][0]++; }); } } }

describe('feet', () => {
  test('standing players have both feet on the floor', () => { assert.ok(seen.feet > 2000, `${seen.feet} feet watched`); assert.ok(seen.off / seen.feet < .02, `${seen.off} of ${seen.feet} feet in the air`); });
  test('and none through it', () => assert.equal(seen.sunk, 0));
  test('a foot that is down stays where it is while he walks or jogs', () => { for (const k of ['walk', 'jog']) { const [n, of] = slide[k]; assert.ok(of > 2000, `${k}: ${of} feet watched`); assert.ok(n / of < .15, `${k}: ${n} of ${of} slide`); } });
  test('and somebody who walks has one down', () => assert.ok(slide.up / slide.men < .13, `${slide.up} of ${slide.men}`));
  test('a leg can still be shaken loose', () => assert.ok(seen.shake > .04, `${seen.shake}`));
  test('a foot is flat from the first frame, for men of any size', () => {
    for (const s of [.92, 1, 1.09]) for (const mode of ['idle', 'ready', 'holdB']) { const r = new Rig(L, s); r.idleT = 1; r.wm = 0; r.update({ x: 0, z: 0, yaw: 2, vf: 0, vl: 0, mode }, DT); for (const q of ['L', 'R']) assert.ok(Math.abs(low(r, q)) < .015, `${s} ${mode} ${q}: ${low(r, q)}`); }
  });
  test('hips and hands do not move for it', () => {
    const [a, b] = [0, 1].map(() => { const r = new Rig(L); r.phase = 0; r.idleT = 1; return r; }); b.rest = () => { };
    for (let i = 0; i < 60; i++) for (const r of [a, b]) r.update({ x: 0, z: 0, yaw: 0, vf: 0, vl: 0, mode: 'ready' }, DT);
    for (const n of ['Pelvis', 'Head', 'L Hand', 'R Hand', 'L Thigh']) assert.deepEqual(a.bone(n, [0, 0, 0]), b.bone(n, [0, 0, 0]), n);
  });
});
