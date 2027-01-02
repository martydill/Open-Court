// Give the shirt room over the trunk without creasing the resting fabric.
// Keep less clearance in front for folded arms.
import { WOMEN } from '../mode.js';
import { sm } from '../math.js';
const Z0 = .02, LOW = [1.158, 1.24], HIGH = [1.29, 1.465];
const ROOM = WOMEN ? .013 : .019, FRONT = .76;
export class Slack {
  // pos, ix: the mesh; [from, to]: the triangles of the shirt
  constructor(pos, ix, [from, to]) {
    const key = new Map(), one = new Map(), at = this.at = []; this.all = [...new Set(ix.subarray(from, to))].map(v => { const k = [0, 1, 2].map(q => Math.round(pos[v * 3 + q] * 2e4)).join(); if (!key.has(k)) { key.set(k, at.length); at.push(v); } one.set(v, key.get(k)); return [v, key.get(k)]; });
    this.tris = Array.from(ix.subarray(from, to), v => one.get(v)); this.pos = Float64Array.from(at.flatMap(v => [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]])); this.N0 = this.normals(this.pos);
    this.where = at.map((_, i) => { const [x, y, z] = this.pos.subarray(i * 3, i * 3 + 3), l = Math.hypot(x, z - Z0) || 1, c = (z - Z0) / l; return { x: x / l, z: c, k: sm(...LOW, y) * (1 - sm(...HIGH, y)), room: 1 - (1 - FRONT) * sm(.2, .8, c) }; });
  }
  normals(P) {
    const N = new Float64Array(P.length), { tris } = this; for (let i = 0; i < tris.length; i += 3) { const a = tris[i] * 3, b = tris[i + 1] * 3, c = tris[i + 2] * 3, x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], u = P[c] - P[a], v = P[c + 1] - P[a + 1], w = P[c + 2] - P[a + 2]; for (const o of [a, b, c]) { N[o] += y * w - z * v; N[o + 1] += z * u - x * w; N[o + 2] += x * v - y * u; } }
    for (let o = 0; o < N.length; o += 3) { const l = 1 / Math.max(1e-12, Math.hypot(N[o], N[o + 1], N[o + 2])); N[o] *= l; N[o + 1] *= l; N[o + 2] *= l; } return N;
  }
  apply(P, N) {
    const { pos, N0 } = this, Q = pos.slice();
    this.where.forEach(({ x, z, k, room }, i) => {
      const d = k * room * ROOM;
      Q[i * 3] += x * d;
      Q[i * 3 + 2] += z * d;
    });
    const M = this.normals(Q); for (const [v, i] of this.all) { if (!this.where[i].k && !(pos[i * 3 + 1] < HIGH[1] + .02)) continue; const n = [0, 1, 2].map(q => N[v * 3 + q] / 127 + M[i * 3 + q] - N0[i * 3 + q]), l = 127 / Math.max(1e-6, Math.hypot(...n)); for (let q = 0; q < 3; q++) { P[v * 3 + q] += Q[i * 3 + q] - pos[i * 3 + q]; N[v * 3 + q] = Math.round(n[q] * l); } }
  }
}
