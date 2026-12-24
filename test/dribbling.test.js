// How a man looks while he dribbles: his feet under him, his knees over his toes and his elbow in.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { DT, empty, put } from './helpers.js';

const DEG = 180 / Math.PI, mean = l => l.reduce((a, b) => a + b, 0) / l.length;
// two seconds to settle, then four to watch. side: 1 is the left hand. near: how far off a defender stands. Lengths are in metres for a man of the model's size
function watch({ side = -1, speed = 0, near = 0 } = {}) {
  const G = empty({ solo: !near }), p = put(G.p[0], 0, -8), r = p.rig, o = { wide: [], knees: [], out: [], fold: [], elbow: [], steps: 0 }, on = [true, true]; G.poss = 0; G.give(p, 'drib');
  for (let i = 0; i < 6 / DT; i++) {
    G.t += DT; Object.assign(p, { x: 0, z: -8 + i * DT * speed, vx: 0, vz: speed, yaw: 0, sd: side, cr: null, act: null }); if (near) put(G.p[5], side * .8, p.z + near); G.flight.step(DT); G.poseAll(DT); if (i < 2 / DT) continue;
    const at = n => r.bone(n, [0, 0, 0]), gap = n => (at('L ' + n)[0] - at('R ' + n)[0]) / r.s; o.wide.push(gap('Foot')); o.knees.push(gap('Calf')); r.ft.forEach((f, k) => { if (on[k] && !f.on) o.steps++; on[k] = f.on; });
    for (const [q, g] of [['L', 1], ['R', -1]]) { const a = at(q + ' Foot'), b = at(q + ' Toe0'), h = at(q + ' Thigh'), k = at(q + ' Calf'), u = k.map((v, j) => v - h[j]), w = a.map((v, j) => v - k[j]); o.out.push(Math.atan2((b[0] - a[0]) * g, b[2] - a[2]) * DEG); o.fold.push(Math.acos(u.reduce((s, v, j) => s + v * w[j], 0) / Math.hypot(...u) / Math.hypot(...w)) * DEG); }
    const q = side > 0 ? 'L' : 'R', s = at(q + ' UpperArm'), e = at(q + ' Forearm'); o.elbow.push((e[0] - s[0]) * side / r.s);
  }
  return o;
}

describe('dribbling', () => {
  for (const [name, o, wide] of [['in the open, right hand', {}, .35], ['in the open, left hand', { side: 1 }, .35], ['guarded', { near: 1.6 }, .42]]) test(`he stands on a proper base: ${name}`, () => {
    const s = watch(o); assert.ok(Math.min(...s.wide) > wide, `feet ${Math.min(...s.wide).toFixed(2)} apart`); assert.ok(Math.abs(mean(s.knees) - mean(s.wide)) < .08, `knees ${mean(s.knees).toFixed(2)} apart over feet ${mean(s.wide).toFixed(2)} apart`);
    assert.ok(Math.max(...s.out) < 20, `a foot turned out ${Math.max(...s.out).toFixed(0)} degrees`); assert.ok(mean(s.fold) < 75, `knees bent ${mean(s.fold).toFixed(0)} degrees`); assert.ok(s.steps <= 4, `${s.steps} steps in four seconds: he should sway over his feet, not shuffle`);
  });
  for (const [name, o] of [['standing', {}], ['with the left hand', { side: 1 }], ['guarded', { near: 1.6 }], ['walking', { speed: 1.6 }], ['running', { speed: 5.5 }]]) test(`his elbow stays in: ${name}`, () => {
    const { elbow } = watch(o); assert.ok(mean(elbow) < .12 && Math.max(...elbow) < .20, `elbow ${mean(elbow).toFixed(2)} outside his shoulder, ${Math.max(...elbow).toFixed(2)} at most`); assert.ok(Math.min(...elbow) > -.08, 'and not in his ribs');
  });
});
