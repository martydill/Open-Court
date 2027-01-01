// Room in the shirt. On the player model it lies on the trunk like a coat of paint; here it hangs from the chest and shoulders, stands off his sides and back, and gathers above
// the waistband it is tucked into, in soft folds of his own, worked out from his name. Plain maths, no three.js.
import { WOMEN } from '../mode.js';
import { sm, TAU } from '../math.js';
import { dice } from './complexion.js';
const Z0 = .02, LOW = [1.158, 1.199], HIGH = [1.29, 1.465]; // the middle of the trunk; the slack begins just above the waistband, is widest between these and gone at the chest
const ROOM = WOMEN ? .013 : .019, FRONT = .76, FOLD = WOMEN ? .0046 : .0056; // how far it stands off, in metres, how much of that in front, where arms are crossed, and how deep the folds are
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
  apply(P, N, folds, ao) {
    const { pos, N0 } = this, Q = pos.slice(), shade = new Float32Array(this.at.length);
    this.where.forEach((p, i) => {
      if (!p.k) return;
      const { a, y, k, room } = p, h = y - 1.20;
      const seam = p.x * p.x, bias = Math.sin(3 * a + folds[0].at);
      // Tension fans from the sides, leaving the centre of the chest
      // flatter. The darts change direction as they meet the waist.
      let darts = 0;
      for (const { n, at, lean, deep } of folds) {
        const phase = a * n + at + h * (lean + 6 * bias) + .65 * Math.sin(3 * a + h * 17);
        darts += deep * Math.sin(phase);
      }
      // A rolled fold has a broad crest and a narrower hollow below.
      // Vary their slopes independently so the folds break and cross.
      const ridge = (d, w) => Math.exp(-((d / w) ** 2)) - .85 * Math.exp(-((d / w + 1.2) ** 2) * 2);
      const curl = Math.sin(5 * a + folds[1].at);
      const low = ridge(h - .016 * seam - .012 * bias, .019);
      const middle = ridge(h - .064 - .045 * seam + .027 * bias - .007 * curl, .023);
      const high = ridge(h - .136 - .040 * seam - .032 * Math.sin(2 * a + folds[2].at), .022);
      const rolls = low + (.77 + .31 * curl) * middle + (.33 + .57 * seam) * high;
      const pleat = FOLD * darts * (.52 + .48 * seam) + (WOMEN ? .0064 : .0098) * rolls;
      // Ease into the clearance limit instead of flattening every peak.
      const d = k * room * (ROOM + .0108 * Math.tanh(pleat / .0108));
      Q[i * 3] += p.x * d;
      Q[i * 3 + 1] -= k * (.016 + .004 * bias + .004 * rolls) * sm(1.38, 1.21, y);
      Q[i * 3 + 2] += p.z * d;
      shade[i] = k * (WOMEN ? .55 : 1) * (.31 * sm(.001, -.010, pleat) + .22 * sm(1.226, 1.180, y));
    });
    if (ao) for (const [v, i] of this.all) ao[v] = Math.round(ao[v] * (1 - shade[i]));
    const M = this.normals(Q); for (const [v, i] of this.all) { if (!this.where[i].k && !(pos[i * 3 + 1] < HIGH[1] + .02)) continue; const n = [0, 1, 2].map(q => N[v * 3 + q] / 127 + M[i * 3 + q] - N0[i * 3 + q]), l = 127 / Math.max(1e-6, Math.hypot(...n)); for (let q = 0; q < 3; q++) { P[v * 3 + q] += Q[i * 3 + q] - pos[i * 3 + q]; N[v * 3 + q] = Math.round(n[q] * l); } }
  }
}
