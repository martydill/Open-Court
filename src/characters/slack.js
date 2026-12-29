// Room in the shirt. On the player model it lies on the trunk like a coat of paint; here it hangs from the chest and shoulders, stands off his sides and back, and gathers above
// the waistband it is tucked into, in soft folds of his own, worked out from his name. Plain maths, no three.js.
import { sm, TAU } from '../math.js';
import { dice } from './complexion.js';
const Z0 = .02, LOW = [1.158, 1.205], HIGH = [1.23, 1.44]; // the middle of the trunk; the slack begins just above the waistband, is widest between these and gone at the chest
const ROOM = .018, FRONT = .45, FOLD = .0042; // how far it stands off, in metres, how much of that in front, where arms are crossed, and how deep the folds are
// p: a player. How many folds go round, where they begin, how much they slant and how deep they are, for three sets
export function billow(p) { const r = dice(p, 59); return [5, 8, 11].map((n, i) => ({ n: n + Math.floor(r() * 3), at: r() * TAU, lean: (r() - .5) * 14, deep: (.6 + r() * .8) / (1 + i * .6) })); }
export class Slack {
  // pos, ix: the mesh; [from, to]: the triangles of the shirt
  constructor(pos, ix, [from, to]) {
    const key = new Map(), one = new Map(), at = this.at = []; this.all = [...new Set(ix.subarray(from, to))].map(v => { const k = [0, 1, 2].map(q => Math.round(pos[v * 3 + q] * 2e4)).join(); if (!key.has(k)) { key.set(k, at.length); at.push(v); } one.set(v, key.get(k)); return [v, key.get(k)]; });
    this.tris = Array.from(ix.subarray(from, to), v => one.get(v)); this.pos = Float64Array.from(at.flatMap(v => [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]])); this.N0 = this.normals(this.pos);
    this.where = at.map((_, i) => { const [x, y, z] = this.pos.subarray(i * 3, i * 3 + 3), l = Math.hypot(x, z - Z0) || 1, c = (z - Z0) / l; return { y, a: Math.atan2(z - Z0, x), x: x / l, z: c, k: sm(...LOW, y) * (1 - sm(...HIGH, y)), room: 1 - (1 - FRONT) * sm(.2, .8, c) }; });
  }
  normals(P) {
    const N = new Float64Array(P.length), { tris } = this; for (let i = 0; i < tris.length; i += 3) { const a = tris[i] * 3, b = tris[i + 1] * 3, c = tris[i + 2] * 3, x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], u = P[c] - P[a], v = P[c + 1] - P[a + 1], w = P[c + 2] - P[a + 2]; for (const o of [a, b, c]) { N[o] += y * w - z * v; N[o + 1] += z * u - x * w; N[o + 2] += x * v - y * u; } }
    for (let o = 0; o < N.length; o += 3) { const l = 1 / Math.max(1e-12, Math.hypot(N[o], N[o + 1], N[o + 2])); N[o] *= l; N[o + 1] *= l; N[o + 2] *= l; } return N;
  }
  // give one man's copy of the mesh his slack: P positions, N normals as signed bytes, folds: from billow()
  apply(P, N, folds) {
    const { pos, N0 } = this, Q = pos.slice(); this.where.forEach((p, i) => { if (!p.k) return; let f = 0; for (const { n, at, lean, deep } of folds) f += deep * Math.sin(p.a * n + at + lean * (p.y - 1.2));
      // The loose cloth doubles back above the tuck. The ridges climb
      // towards the sides and break up before they encircle the trunk.
      const rise = p.y - 1.215 - .034 * p.x ** 2 - .012 * Math.sin(3 * p.a + folds[0].at);
      const pull = Math.sin(5 * p.a + folds[1].at + rise * 16);
      const bunch = (.003 + .0015 * pull) * Math.exp(-((rise / .076) ** 2)) *
        Math.cos(94 * rise + pull + folds[2].at);
      const d = p.k * p.room * Math.min(.029, ROOM + FOLD * f / 1.6 + bunch); Q[i * 3] += p.x * d; Q[i * 3 + 2] += p.z * d; });
    const M = this.normals(Q); for (const [v, i] of this.all) { if (!this.where[i].k && !(pos[i * 3 + 1] < HIGH[1] + .02)) continue; const n = [0, 1, 2].map(q => N[v * 3 + q] / 127 + M[i * 3 + q] - N0[i * 3 + q]), l = 127 / Math.max(1e-6, Math.hypot(...n)); for (let q = 0; q < 3; q++) { P[v * 3 + q] += Q[i * 3 + q] - pos[i * 3 + q]; N[v * 3 + q] = Math.round(n[q] * l); } }
  }
}
