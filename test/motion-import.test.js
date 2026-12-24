// Turning motion capture into clips. The performance here is made up: a T-pose, then a man who glides forward swinging his right arm.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { about, flip, mul, pose, readBvh, turn } from '../scripts/motion/bvh.js';
import { between, mapJoints, places, quat, retarget } from '../scripts/motion/retarget.js';
import { complaints, cut } from '../scripts/motion/clip.js';
import { MoveLib } from '../src/animation/anim.js';
import { motionJson } from './helpers.js';

const rig = motionJson(), near = (a, b, e = 1e-6) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < e, `${a} vs ${b}`));
// [name, parent, offset] in inches or so, with the arms straight out
const CMU = [['Hips', null, [0, 0, 0]],
  ...['Left', 'Right'].flatMap((s, i) => { const g = i ? -1 : 1; return [[`${s}UpLeg`, 'Hips', [g * 3.5, 0, 0]], [`${s}Leg`, `${s}UpLeg`, [0, -16, 0]], [`${s}Foot`, `${s}Leg`, [0, -16, 0]], [`${s}ToeBase`, `${s}Foot`, [0, -2, 5]]]; }),
  ['LowerBack', 'Hips', [0, 2, 0]], ['Spine', 'LowerBack', [0, 4, 0]], ['Spine1', 'Spine', [0, 4, 0]], ['Neck', 'Spine1', [0, 5, 0]], ['Neck1', 'Neck', [0, 3, 0]],
  ...['Left', 'Right'].flatMap((s, i) => { const g = i ? -1 : 1; return [[`${s}Shoulder`, 'Spine1', [g * 1, 3, 0]], [`${s}Arm`, `${s}Shoulder`, [g * 6, 0, 0]], [`${s}ForeArm`, `${s}Arm`, [g * 10, 0, 0]], [`${s}Hand`, `${s}ForeArm`, [g * 9, 0, 0]]]; })];
// each(t) gives [x, y, z] for the hips and { joint: [z, y, x] in degrees }
function bvh(each, { n = 121, fps = 120, names = s => s } = {}) {
  const order = [], block = (name, pad) => { const [, up, o] = CMU.find(j => j[0] === name); order.push(name); const kids = CMU.filter(j => j[1] === name); return `${pad}${up ? 'JOINT' : 'ROOT'} ${names(name)}\n${pad}{\n${pad} OFFSET ${o.join(' ')}\n${pad} CHANNELS ${up ? '3' : '6 Xposition Yposition Zposition'} Zrotation Yrotation Xrotation\n${kids.map(k => block(k[0], pad + ' ')).join('') || `${pad} End Site\n${pad} {\n${pad}  OFFSET 0 0 0\n${pad} }\n`}${pad}}\n`; }, head = block('Hips', '');
  const rows = [[0, 34, 0, ...order.flatMap(() => [0, 0, 0])]]; for (let i = 1; i < n; i++) { const [hips, r = {}] = each((i - 1) / fps); rows.push([...hips, ...order.flatMap(j => r[j] || [0, 0, 0])]); }
  return `HIERARCHY\n${head}MOTION\nFrames: ${n}\nFrame Time: ${1 / fps}\n${rows.map(r => r.join(' ')).join('\n')}\n`;
}
const glide = t => [[0, 34, 40 * t], { RightArm: [60, 0, 30 * Math.sin(t * 6)] }], recipe = { from: .1, to: .8 };

describe('reading BVH', () => {
  test('joints, frames and channels', () => { const b = readBvh(bvh(glide)); assert.equal(b.joints.length, CMU.length); assert.equal(b.count, 121); assert.ok(Math.abs(b.dt - 1 / 120) < 1e-9); assert.equal(b.frames(0).length, CMU.length * 3 + 3); });
  test('a turned joint carries everything below it', () => { const b = readBvh(bvh(() => [[0, 34, 0], { LeftArm: [90, 0, 0] }])), T = pose(b, 0), P = pose(b, 1); near(T.LeftHand.P, [26, 47, 0]); near(P.LeftHand.P, [7, 66, 0]); near(P.RightHand.P, T.RightHand.P); });
  test('a file that is cut short, or is not BVH, says so', () => { assert.throws(() => readBvh(bvh(glide).slice(0, -3000)), /ends early/); assert.throws(() => readBvh('hello'), /not a BVH file/); });
});

describe('putting it on the game\'s skeleton', () => {
  test('the T-pose stands up straight with its arms out to the sides', () => {
    const b = readBvh(bvh(() => [[0, 34, 0]])), P = places(retarget(b, rig).at(1), rig); for (const [s, g] of [['L', 1], ['R', -1]]) { assert.ok((P[`${s} Hand`][0] - P[`${s} UpperArm`][0]) * g > .4, s); assert.ok(Math.abs(P[`${s} Hand`][1] - P[`${s} UpperArm`][1]) < .02); assert.ok(P[`${s} Toe0`][2] > P[`${s} Foot`][2]); } assert.ok(P.Head[1] > P.Pelvis[1] + .4);
  });
  test('Mixamo\'s joint names work too, and a missing joint is named', () => {
    const mix = { LowerBack: 'Spine', Spine: 'Spine1', Spine1: 'Spine2', Neck1: 'Head' }, b = readBvh(bvh(glide, { names: s => 'mixamorig:' + (mix[s] || s) })), m = mapJoints(b, rig.core); assert.equal(m.Spine, 'mixamorig:Spine'); assert.equal(m.Spine2, 'mixamorig:Spine2'); assert.equal(m.Head, 'mixamorig:Head');
    assert.throws(() => mapJoints(readBvh(bvh(glide, { names: s => s === 'LeftHand' ? 'Hook' : s })), rig.core), /L Hand/);
  });
  test('between takes one direction to another, and quaternions agree with matrices', () => { near(turn(between([0, 2, 0], [0, 0, 3]), [0, 1, 0]), [0, 0, 1]); near(quat(about([0, 1, 0], 1)), [0, Math.sin(.5), 0, Math.cos(.5)]); const m = about([1, 0, 0], .7); near(mul(m, flip(m)), [1, 0, 0, 0, 1, 0, 0, 0, 1]); });
});

describe('cutting a clip', () => {
  const load = (clip) => { const j = motionJson(); j.moves = { mine: clip }; return new MoveLib(j); }, turns = (L, f) => { const k = rig.core.length * 4, o = (L.clips.mine.o + f) * k; return [...L.Q.slice(o, o + k)]; }; // every bone in frame f
  test('starts at the root, heads along +z and keeps its length', () => { const { clip } = cut(readBvh(bvh(glide)), rig, recipe), L = load(clip); assert.equal(clip.n, 43); assert.ok(Math.abs(clip.dur - .7) < 1e-4); const a = L.root('mine', 0, []), b = L.root('mine', .7, []); near([a[0], a[2]], [0, 0]); assert.ok(b[2] > .4 && Math.abs(b[0]) < 1e-4, `${b}`); });
  test('it comes out the same whichever way the performer went', () => {
    const yaw = 70, c = Math.cos(yaw * Math.PI / 180), s = Math.sin(yaw * Math.PI / 180), other = t => { const [h, r] = glide(t); return [[s * h[2] + 9, h[1], c * h[2] - 4], { ...r, Hips: [0, yaw, 0] }]; };
    const A = load(cut(readBvh(bvh(glide)), rig, recipe).clip), B = load(cut(readBvh(bvh(other)), rig, recipe).clip); for (const t of [0, .3, .7]) near(A.root('mine', t, []), B.root('mine', t, []), 1e-3); near(turns(A, 0), turns(B, 0), 2e-3); near(turns(A, 42), turns(B, 42), 2e-3);
  });
  test('follow takes the bend out of a run', () => {
    const bend = t => { const a = t * 1.2; return [[60 * (1 - Math.cos(a)), 34, 60 * Math.sin(a)], { Hips: [0, a * 180 / Math.PI, 0] }]; }, end = face => load(cut(readBvh(bvh(bend)), rig, { ...recipe, face }).clip).root('mine', .7, []); assert.ok(Math.abs(end('start')[0]) > .2); assert.ok(Math.abs(end('follow')[0]) < .03);
  });
  test('the ball lies in the hand that has it, and goes by the floor between two', () => {
    const { clip, report } = cut(readBvh(bvh(glide)), rig, { ...recipe, ball: [['R', 0, .1], ['L', .6, .7]] }), L = load(clip), at = t => L.ballAt('mine', t, []); assert.deepEqual(clip.hold, [['R', 0, .1], ['L', .6, .7]]); assert.ok(at(0)[0] < -.2); assert.ok(at(.7)[0] > .2); assert.ok(at(.35)[1] < .2); assert.ok(at(0)[1] > .6); assert.ok(report.fast > 1);
  });
  test('a loop ends where it began', () => { const { clip } = cut(readBvh(bvh(t => [[0, 34, 40 * t], { RightArm: [60, 0, 60 * t] }])), rig, { from: .3, to: .8, loop: true }), L = load(clip); assert.equal(clip.n, 30); assert.ok(clip.stride > .3); near(turns(L, 0), turns(L, 29), .05); });
  test('a bad recipe is explained', () => { const b = readBvh(bvh(glide)), go = r => () => cut(b, rig, r); assert.throws(go({ from: .5, to: .2 }), /after/); assert.throws(go({ from: .5, to: 9 }), /runs from 0/); assert.throws(go({ from: 0, to: .5, loop: true }), /loop/); assert.throws(go({ ...recipe, face: 'north' }), /north/); assert.throws(() => cut(readBvh(bvh(() => [[0, 34, 0]])), rig, recipe), /hardly moves/); });
  test('it complains about what looks wrong and nothing else', () => { assert.deepEqual(complaints({ slide: .3, sunk: .01, jump: 12, fast: 7 }), []); assert.equal(complaints({ slide: 2, sunk: .1, jump: 90, where: 'L Hand at 1.00 s', fast: 40 }).length, 4); const { report } = cut(readBvh(bvh(glide)), rig, recipe); assert.ok(complaints(report).some(c => /slides/.test(c)), 'he glides'); });
});
