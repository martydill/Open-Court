// How he carries himself: stopping, giving ground, resting, pointing and following through, as seen in the animation viewer's takes and in a game.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { TEAMS } from '../src/game/league.js';
import { STEP, Take, catalogue, record } from '../src/debug/takes.js';
import { DT, game, lib } from './helpers.js';

const L = lib(), LIST = catalogue(L), MEN = [[TEAMS[0].roster[0], false], [TEAMS[3].roster[4], true]];
const bone = (p, n) => p.rig.bone(n, [0, 0, 0]), far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])), DEG = 180 / Math.PI;
// forward lean from hips to neck, and how far a knee is bent, in degrees
const lean = p => { const n = bone(p, 'Neck'), h = bone(p, 'Pelvis'); return Math.atan2(Math.sin(p.yaw) * (n[0] - h[0]) + Math.cos(p.yaw) * (n[2] - h[2]), n[1] - h[1]) * DEG; };
const bend = (p, q) => { const [a, b, c] = ['Thigh', 'Calf', 'Foot'].map(n => bone(p, `${q} ${n}`)), u = a.map((v, i) => v - b[i]), w = c.map((v, i) => v - b[i]); return 180 - Math.acos(u.reduce((s, v, i) => s + v * w[i], 0) / Math.hypot(...u) / Math.hypot(...w)) * DEG; };
const local = (p, v) => { const c = Math.cos(p.yaw), s = Math.sin(p.yaw), x = v[0] - p.x, z = v[2] - p.z; return [c * x - s * z, v[1], s * x + c * z]; };
// plays a take and notes something down at every frame
const watch = (id, see, [man, mirror] = MEN[0]) => { const t = new Take(L, man, LIST.find(i => i.id === id), mirror); return record(t, () => see(t.p, t.G, t)); };

describe('pulling up', () => {
  for (const m of MEN) test(`he plants a foot ahead of him and sits back over it (${m[0].name})`, () => {
    const f = watch('stop', p => ({ v: Math.hypot(p.vx, p.vz), feet: ['L', 'R'].map(q => bone(p, `${q} Foot`)), ahead: ['L', 'R'].map(q => local(p, bone(p, `${q} Foot`))[2] / p.s), knee: Math.max(bend(p, 'L'), bend(p, 'R')), hips: bone(p, 'Pelvis')[1] / p.s }), m);
    const i = f.findIndex((q, k) => k > 20 && q.v < .05), s = f[i + 8], end = f.at(-1); assert.ok(i > 0, 'he never stops'); assert.ok(Math.max(...s.ahead) > .25, `foot ${s.ahead}`); assert.ok(Math.max(...s.ahead) - Math.min(...s.ahead) > .3, 'his feet are side by side'); assert.ok(s.knee > 35, `knee ${s.knee}`); assert.ok(end.hips > s.hips + .06, 'he never stands up again'); assert.ok(end.knee < 25, `knee ${end.knee} at the end`);
    const foot = s.ahead[0] > s.ahead[1] ? 0 : 1; for (let k = i + 2; k < i + 10; k++) assert.ok(far(f[k].feet[foot], f[i + 2].feet[foot]) < .02, 'the planted foot slides');
  });
});

describe('low when he has to be', () => {
  for (const m of MEN) test(`giving ground, he leans as he does on guard (${m[0].name})`, () => { for (const q of watch('guard-back', p => ({ a: lean(p), k: Math.max(bend(p, 'L'), bend(p, 'R')) }), m)) { assert.ok(q.a > 16, `leans ${q.a}`); assert.ok(q.k > 30, `knee ${q.k}`); } });
  for (const m of MEN) test(`hands on his knees, not on his thighs (${m[0].name})`, () => {
    for (const q of watch('knees', p => ({ a: lean(p), d: ['L', 'R'].map(i => far(bone(p, `${i} Hand`), bone(p, `${i} Calf`)) / p.s) }), m)) { assert.ok(q.a > 42, `leans ${q.a}`); for (const d of q.d) assert.ok(d < .24, `hand ${d} m from the knee`); }
  });
  test('a jog back up the floor is still upright', () => { for (const a of watch('back', p => lean(p))) assert.ok(a < 16, `leans ${a}`); });
});

describe('hands', () => {
  test('nobody points behind his back', () => {
    let n = 0; for (const seed of [1, 2]) { const G = game({ seed, len: 720 }); for (let i = 0; i < 100 / DT; i++) { G.step(DT); G.ev.length = 0; for (const p of G.p) { const g = p.A.g; if (!g || g.n !== 'point' || !g.at || Math.abs(g.t - g.len / 2) > .2) continue; n++; const h = local(p, bone(p, g.hand ? 'R Hand' : 'L Hand')), s = local(p, bone(p, g.hand ? 'R UpperArm' : 'L UpperArm')); assert.ok(Math.abs(Math.atan2(h[0] - s[0], h[2] - s[2])) * DEG < 105, `${Math.atan2(h[0] - s[0], h[2] - s[2]) * DEG} degrees round`); } } }
    assert.ok(n > 20, `${n} frames of pointing`);
  });
  test('he points at his man if he can see him', () => { const f = watch('point', (p, G) => { const g = p.A.g; return g && g.at === G.man(p) && Math.abs(g.t - .75) < .1 ? { h: local(p, bone(p, 'R Hand')), s: local(p, bone(p, 'R UpperArm')), m: local(p, [G.man(p).x, 1, G.man(p).z]) } : null; }).filter(Boolean); assert.ok(f.length > 5); for (const { h, s, m } of f) assert.ok(Math.abs(Math.atan2(h[0] - s[0], h[2] - s[2]) - Math.atan2(m[0], m[2])) < .25); });
  test('the guide hand stays up with the shooting hand for a moment', () => { let rel = null; const f = watch('jumper', (p, G, t) => { if (rel == null && G.ball.st === 'free') rel = t.t; return [t.t, Math.min(...['L', 'R'].map(q => bone(p, `${q} Hand`)[1])) - bone(p, 'Head')[1]]; }), at = f.find(([t]) => t >= rel + .25); assert.ok(at[1] > .05, `${at[1]} m from his eyes`); });
});

describe('dribbling on the move in the viewer', () => {
  for (const id of ['drib-walk', 'drib-jog', 'drib-sprint', 'cross-run', 'behind']) test(id, () => { const y = watch(id, (p, G) => G.ball.st === 'drib' ? G.ball.y : 9); assert.ok(Math.max(...y) < 9, 'he carries it'); assert.ok(Math.min(...y) < .25 && y.length * STEP > .9, `never lower than ${Math.min(...y)}`); });
});
