// Smooth the folds in the original shorts once, before fitting them to each build.
// Compression and shear in the cloth rig supply the moving folds.
import { WOMEN } from '../mode.js';
import { clamp, sm } from '../math.js';
import { legAxis, HEM_LIFT } from '../animation/cloth.js';
const TOP = [1.045, 1.005]; // leave the waistband alone
const PASSES = 60, IN = .6, OUT = -.59; // alternate smoothing with expansion to keep the legs wide
const MOST = .010; // limit movement near the gusset
const WIDE = WOMEN ? .002 : .007, FLARE = [.99, .66], INNER = .2; // how much wider the legs are cut than on the model, in metres at the hem, between which heights they widen, and how much of that on the inside, where the two would meet
// The shade that comes with the model is all but black between the legs, and on white shorts it looked like dirt. The game's own lamps throw shadows there, so most of it goes. ao: how open each point is to the light, 0 to 255; [from, to]: the triangles of the shorts
export function lighten(ao, ix, [from, to]) { for (const v of new Set(ix.subarray(from, to))) ao[v] = Math.round(255 * (SHADE + (1 - SHADE) * ao[v] / 255)); }
const SHADE = .55;
// Cut the legs above the kneecaps before smoothing the panels. Keep the
// waistband fixed and preserve the depth of the trim at the lower edge.
export function hem(P, N, ix, shorts) {
  for (const v of new Set(ix.subarray(...shorts))) {
    const o = v * 3, t = clamp((P[o + 1] - .63) / .36, 0, 1);
    if (t === 1) continue;
    P[o + 1] += HEM_LIFT * (1 - t * t * (3 - 2 * t));
    // A vertical compression scales the vertical normal inversely.
    const ny = N[o + 1] / (1 - HEM_LIFT / .36 * 6 * t * (1 - t));
    const k = 127 / Math.hypot(N[o], ny, N[o + 2]);
    N[o] = Math.round(N[o] * k);
    N[o + 1] = Math.round(ny * k);
    N[o + 2] = Math.round(N[o + 2] * k);
  }
}
// The two hems overlap across x = 0 on the resting model. Follow the
// triangles below the gusset, across UV seams, to tell the legs apart.
const JOIN = .85;
function legs(P, near) {
  const leg = new Int8Array(near.length).fill(-1);
  for (let i = 0; i < near.length; i++) {
    if (leg[i] !== -1 || P[3 * i + 1] >= JOIN) continue;
    const panel = new Set([i]);
    let x = 0;
    for (const j of panel) {
      x += P[3 * j];
      for (const k of near[j]) if (P[3 * k + 1] < JOIN) panel.add(k);
    }
    for (const j of panel) leg[j] = x >= 0 ? 0 : 1;
  }
  return leg;
}

export class Shorts {
  // pos, ix: the mesh; [from, to]: the triangles of the shorts; H: where each bone is at rest
  constructor(pos, ix, [from, to], H) {
    const key = new Map(), one = new Map(), at = this.at = []; // points in the same place are one: at lists the first of each, all says which each point goes with
    this.all = [...new Set(ix.subarray(from, to))].map(v => { const k = [0, 1, 2].map(q => Math.round(pos[v * 3 + q] * 2e4)).join(); if (!key.has(k)) { key.set(k, at.length); at.push(v); } one.set(v, key.get(k)); return [v, key.get(k)]; });
    const n = at.length, near = at.map(() => new Set()), edges = new Map(), tris = this.tris = Array.from(ix.subarray(from, to), v => one.get(v)), P = this.pos = Float64Array.from(at.flatMap(v => [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]]));
    for (let i = 0; i < tris.length; i += 3) for (const [a, b] of [[tris[i], tris[i + 1]], [tris[i + 1], tris[i + 2]], [tris[i + 2], tris[i]]]) if (a !== b) { near[a].add(b); near[b].add(a); const k = Math.min(a, b) * n + Math.max(a, b); edges.set(k, (edges.get(k) || 0) + 1); }
    const rim = new Uint8Array(n); for (const [k, c] of edges) if (c === 1) rim[Math.floor(k / n)] = rim[k % n] = 1;
    const free = Float64Array.from(at, (_, i) => rim[i] ? 0 : sm(TOP[0], TOP[1], P[i * 3 + 1])); let S = P.slice(); // points only go in and out, never along the cloth, or the number and the trim would be pulled out of shape
    for (let j = 0; j < PASSES * 2; j++) { const Q = S.slice(), U = this.normals(S), k = j % 2 ? OUT : IN; for (let i = 0; i < n; i++) { if (!free[i]) continue; const l = near[i]; let d = 0; for (let q = 0; q < 3; q++) { let s = 0; for (const o of l) s += S[o * 3 + q]; d += (s / l.size - S[i * 3 + q]) * U[i * 3 + q]; } for (let q = 0; q < 3; q++) Q[i * 3 + q] += U[i * 3 + q] * d * k * free[i]; } S = Q; }
    for (let o = 0; o < S.length; o += 3) { const d = [0, 1, 2].map(q => S[o + q] - P[o + q]), l = Math.hypot(...d); if (l > MOST) for (let q = 0; q < 3; q++) S[o + q] = P[o + q] + d[q] * MOST / l; } // the tip of the gusset would be dragged out of its place
    this.near = near.map(l => [...l]);
    const panel = legs(P, near);
    this.where = at.map((_, i) => {
      const x = S[3*i], y = S[3*i+1], z = S[3*i+2];
      const leg = panel[i] < 0 ? (x >= 0 ? 0 : 1) : panel[i];
      const [cx, cz] = legAxis(H, leg ? 'R' : 'L', y);
      const r = Math.hypot(x - cx, z - cz) || 1, side = (x - cx) / r;
      // Flare the outer panel, keeping the two inside hems clear of each other.
      const seam = sm(.012, .06, Math.abs(x));
      const d = WIDE * sm(...FLARE, y) * seam * (INNER + (1 - INNER) * sm(-.7, .4, leg ? -side : side));
      S[3*i] += side * d;
      S[3*i+2] += (z - cz) / r * d;
      return { leg, k: sm(...TOP, y) };
    });
    this.plain = S;
  }
  // Each hem rides its own thigh. Fade back to the model's weights
  // at the gusset and give the springs the same choice of leg.
  fitLegs(si, sw, bones) {
    const thigh = ['L Thigh', 'R Thigh'].map(name => bones.indexOf(name));
    const panel = new Uint8Array(si.length / 4);
    for (const [v, i] of this.all) {
      const { leg } = this.where[i], bone = thigh[leg];
      panel[v] = leg;
      const keep = sm(.74, JOIN, this.pos[3 * i + 1]);
      if (keep === 1) continue;
      const start = 4 * v;
      let slot = start, weight = 255;
      for (let j = start; j < start + 4; j++) {
        if (si[j] === bone) { slot = j; break; }
        if (sw[j] < sw[slot]) slot = j;
      }
      for (let j = start; j < start + 4; j++) if (j !== slot) {
        sw[j] = Math.round(sw[j] * keep);
        weight -= sw[j];
      }
      si[slot] = bone;
      sw[slot] = weight;
    }
    return panel;
  }
  normals(P) {
    const N = new Float64Array(P.length), { tris } = this; for (let i = 0; i < tris.length; i += 3) { const a = tris[i] * 3, b = tris[i + 1] * 3, c = tris[i + 2] * 3, x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], u = P[c] - P[a], v = P[c + 1] - P[a + 1], w = P[c + 2] - P[a + 2]; for (const o of [a, b, c]) { N[o] += y * w - z * v; N[o + 1] += z * u - x * w; N[o + 2] += x * v - y * u; } }
    for (let o = 0; o < N.length; o += 3) { const l = 1 / Math.max(1e-12, Math.hypot(N[o], N[o + 1], N[o + 2])); N[o] *= l; N[o + 1] *= l; N[o + 2] *= l; } return N;
  }
  apply(P, N) {
    // The old normals carry the same creases as the original positions.
    // Rebuild them on the smooth panels, across UV seams but never between legs.
    const M = this.normals(this.plain);
    for (const [v, i] of this.all) {
      const { k } = this.where[i];
      if (!k) continue;
      const ring = this.near[i];
      const n = [0, 1, 2].map(q => {
        const mean = ring.reduce((s, j) => s + M[3*j+q], 0) / ring.length;
        return (1 - k) * N[3*v+q] / 127 + k * (.35 * M[3*i+q] + .65 * mean);
      });
      const scale = 127 / Math.max(1e-6, Math.hypot(...n));
      for (let q = 0; q < 3; q++) {
        P[3*v+q] += this.plain[3*i+q] - this.pos[3*i+q];
        N[3*v+q] = Math.round(n[q] * scale);
      }
    }
  }
}
