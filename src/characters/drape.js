import { WOMEN } from '../mode.js';
// How a man's shorts hang. Everybody wears the one pair on the player model, so without this the same folds were in the same places on all of them.
// Here the folds that came with the model are taken out of it, once. Each man gets them back in another arrangement, with some of his own on top, all worked out from his name. Plain maths, no three.js.
import { clamp, sm, TAU } from '../math.js';
import { legAxis, HEM_LIFT } from '../animation/cloth.js';
import { dice } from './complexion.js';
const TOP = [1.045, 1.005], ROUND = [.115, .165]; // the waistband is left alone: folds begin between these heights. ROUND: about how far the cloth is from the middle of a thigh, and of the hips
const PASSES = 60, IN = .6, OUT = -.64; // a step that smooths, then one that swells it back, so that the legs keep their width
const AROUND = 48, DOWN = 40, Y = [.58, 1.06]; // the model's folds are kept as a map of each leg: how many places round it and down it, between these heights
const MOST = .010; // no point is smoothed further than this
const HOLLOW = [.0004, .0030]; // how much lower than the cloth round it a place has to lie to be in shadow, at first and altogether, in metres
const WIDE = WOMEN ? .002 : .007, FLARE = [.99, .66], INNER = .2; // how much wider the legs are cut than on the model, in metres at the hem, between which heights they widen, and how much of that on the inside, where the two would meet
// The ways cloth folds on a standing man, all in metres: how many on each leg, or round the hips; height of the middle, half its length, half its width, how high it stands, and how far it leans to the side for each metre down
const KINDS = [
  { hips: false, n: [3, 5], y: [.69, .80], long: [.12, .21], wide: [.020, .034], high: [.0060, .0115], lean: [-.35, .35] }, // falls: down the leg to the hem
  { hips: false, n: [2, 4], y: [.69, .84], long: [.030, .060], wide: [.017, .026], high: [.0025, .0055], lean: [-3.2, 3.2] }, // breaks: short ones that lie nearly level
  { hips: true, n: [6, 9], y: [.89, .955], long: [.055, .095], wide: [.017, .025], high: [.0030, .0070], lean: [.5, 2.2] } // pulls: from the hips down to the crotch, in front and behind
];
// p: a player. folds: his own, { on: 0 the left leg, 1 the right, 2 the hips, at: where round it, 0 to 1, and the measures above }; cast: how each leg wears the folds of the model: from which of its legs, with inside and outside swapped or not (way), turned and lowered by how much, and how deep. The rest is for the shader (RIPPLE and the uniform's creases in shaders.js):
// hang: where the ripples at the hem begin, two sets, and how many of each go round; lay: how far along and up the fine creases are, and how much they slant
export function drape(p) {
  const r = dice(p, 53), in_ = ([a, b]) => a + (b - a) * r(), folds = [], deep = .8 + r() * .4;
  for (const k of KINDS) for (const on of k.hips ? [2] : [0, 1]) {
    const n = k.n[0] + Math.floor(r() * (k.n[1] - k.n[0] + 1)), from = r();
    for (let i = 0; i < n; i++) { const at = (from + (i + .7 * (r() - .5)) / n + 1) % 1, lean = in_(k.lean), way = !k.hips ? 1 : Math.sign(Math.sin(at * TAU * 2)) * (r() < .2 ? -1 : 1); folds.push({ on, at, y: in_(k.y), long: in_(k.long), wide: in_(k.wide), high: in_(k.high) * deep, lean: lean * way }); }
  }
  return { folds, cast: [0, 1].map(() => ({ from: r() < .5 ? 0 : 1, way: r() < .5 ? 1 : -1, turn: (r() - .5) * .24, drop: (r() - .5) * .08, deep: .95 + r() * .5 })), hang: [r() * TAU, r() * TAU, 5 + Math.floor(r() * 3), 3 + Math.floor(r() * 3)], lay: [r(), r(), (r() - .5) * 1.4] };
}
// How far one fold lifts the cloth at a place `a` of the way round and at height y: along it, 0 in the middle and 1 at the ends; across it, a ridge with a shallow valley on either side
const lift = (f, a, y) => { const t = (y - f.y) / f.long; if (t * t >= 1) return 0; let d = a - f.at; d -= Math.round(d); const u = (d * TAU * ROUND[f.on === 2 ? 1 : 0] - f.lean * (f.y - y)) / Math.hypot(1, f.lean) / f.wide; return f.high * (1 - t * t) ** 2 * (1 - .8 * u * u) * Math.exp(-.8 * u * u); };
// The shade that comes with the model is all but black between the legs, and on white shorts it looked like dirt. The game's own lamps throw shadows there, so most of it goes. ao: how open each point is to the light, 0 to 255; [from, to]: the triangles of the shorts
export function lighten(ao, ix, [from, to]) { for (const v of new Set(ix.subarray(from, to))) ao[v] = Math.round(255 * (SHADE + (1 - SHADE) * ao[v] / 255)); }
const SHADE = .55;
// Cut the legs above the kneecaps before fitting the folds. Keep the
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
    // where each point is: how far round which leg and round the hips, and how freely the cloth hangs there. The legs are one piece above the crotch, so their folds fade towards the seam
    const turn = (x, z) => (Math.atan2(z, x) / TAU + 1) % 1; this.near = near.map(l => [...l]);
    const panel = legs(P, near);
    this.where = at.map((_, i) => { const [x, y, z] = S.subarray(i * 3, i * 3 + 3), leg = panel[i] < 0 ? (x >= 0 ? 0 : 1) : panel[i], [cx, cz] = legAxis(H, leg ? 'R' : 'L', y); return { leg, y, a: turn(x - cx, z - cz), b: turn(x, z), k: sm(TOP[0], TOP[1], y), seam: sm(.012, .06, Math.abs(x)) }; });
    const cut = S.slice(); this.where.forEach(({ leg, y, a, seam }, i) => { const x = Math.cos(a * TAU), d = WIDE * sm(...FLARE, y) * seam * (INNER + (1 - INNER) * sm(-.7, .4, leg ? -x : x)); cut[i * 3] += x * d; cut[i * 3 + 2] += Math.sin(a * TAU) * d; });
    // Keep a fixed reach in metres on both meshes. A long edge can
    // span an entire pleat on the coarser pair.
    this.blend = this.near.map((ring, i) => ring.map(j => {
      const a = i * 3, b = j * 3;
      const distance = Math.hypot(S[a] - S[b], S[a + 1] - S[b + 1], S[a + 2] - S[b + 2]);
      return .72 * this.where[i].k * sm(.022, .010, distance) / ring.length;
    }));
    this.plain = cut; this.N0 = this.normals(P); this.out = this.normals(S);
    // the folds of the model, spread over the map: how far each point stood off the smooth cloth
    this.map = [0, 1].map(leg => { const m = new Float32Array(AROUND * DOWN), w = m.map(() => 1e-3); this.where.forEach((p, i) => { if (p.leg !== leg || !p.k) return; let h = 0; for (let q = i * 3; q < i * 3 + 3; q++) h += (P[q] - S[q]) * this.out[q]; const c = p.a * AROUND, d = (p.y - Y[0]) / (Y[1] - Y[0]) * (DOWN - 1);
      for (let v = Math.max(0, Math.ceil(d - 3)); v <= Math.min(DOWN - 1, d + 3); v++) for (let u = Math.ceil(c - 3); u <= c + 3; u++) { const o = v * AROUND + (u + AROUND) % AROUND, g = Math.exp(-((u - c) ** 2 + (v - d) ** 2) / .7); m[o] += h * g; w[o] += g; } }); return m.map((v, i) => v / w[i]); });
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
  // the model's folds at a place on one of its legs
  worn(leg, a, y) { const m = this.map[leg], c = ((a % 1) + 1) % 1 * AROUND, d = clamp((y - Y[0]) / (Y[1] - Y[0]), 0, 1) * (DOWN - 1), i = Math.floor(c), j = Math.min(DOWN - 2, Math.floor(d)), f = c - i, g = d - j, at = (u, v) => m[v * AROUND + u % AROUND]; return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g; }
  normals(P) {
    const N = new Float64Array(P.length), { tris } = this; for (let i = 0; i < tris.length; i += 3) { const a = tris[i] * 3, b = tris[i + 1] * 3, c = tris[i + 2] * 3, x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], u = P[c] - P[a], v = P[c + 1] - P[a + 1], w = P[c + 2] - P[a + 2]; for (const o of [a, b, c]) { N[o] += y * w - z * v; N[o + 1] += z * u - x * w; N[o + 2] += x * v - y * u; } }
    for (let o = 0; o < N.length; o += 3) { const l = 1 / Math.max(1e-12, Math.hypot(N[o], N[o + 1], N[o + 2])); N[o] *= l; N[o + 1] *= l; N[o + 2] *= l; } return N;
  }
  // give one man's copy of the mesh his own folds: P positions, N normals as signed bytes, A how open each point is to the light (0 to 255), d: from drape()
  apply(P, N, A, { folds, cast }) {
    const { plain, pos, out, N0, near } = this, Q = plain.slice(), sets = [0, 1, 2].map(l => folds.filter(f => f.on === l));
    const up = Float64Array.from(this.where, ({ leg, a, b, y, k, seam }) => { const c = cast[leg]; let h = this.worn(c.from, (c.way > 0 ? a : .5 - a) + c.turn, y + c.drop) * c.deep, g = 0; for (const f of sets[leg]) h += lift(f, a, y); for (const f of sets[2]) g += lift(f, b, y); return (h * seam + g * (.2 + .8 * seam)) * k * (WOMEN ? .84 : 1); }), level = h => h.map((_, i) => near[i].reduce((s, o) => s + h[o], 0) / near[i].length), about = level(level(up));
    up.forEach((h, i) => { for (let q = i * 3; q < i * 3 + 3; q++) Q[q] += out[q] * h; });
    // Uneven triangles can alternate bright and dark across a single
    // fold. Average the dressed normals along the fabric, including
    // across texture seams, but never across the gap between the legs.
    const M = this.normals(Q);
    for (let i = 0; i < this.at.length; i++) {
      const v = this.at[i];
      for (let q = 0; q < 3; q++) M[i * 3 + q] += N[v * 3 + q] / 127 - N0[i * 3 + q];
    }
    for (const [v, i] of this.all) {
      const n = [0, 1, 2].map(q => {
        const a = M[i * 3 + q], ring = near[i];
        return ring.reduce((s, j, k) => s + this.blend[i][k] * (M[j * 3 + q] - a), a);
      }), l = 127 / Math.max(1e-6, Math.hypot(...n)); for (let q = 0; q < 3; q++) { P[v * 3 + q] += Q[i * 3 + q] - pos[i * 3 + q]; N[v * 3 + q] = Math.round(n[q] * l); }
      A[v] = Math.round(A[v] * (1 - .20 * sm(...HOLLOW, about[i] - up[i]) * this.where[i].k));
    }
  }
}
