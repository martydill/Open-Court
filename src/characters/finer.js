// More points where a mesh is too coarse for what it has to show: a biceps drawn up into a ball has barely ten round it on the shared model. Every edge whose two ends are wanted gets a point in the middle, a little
// outside the straight line, so that the outline turns rounder and not only finer. Nothing opens up at the edge of the stretch, because a triangle there is only split where its neighbour is. Plain maths, no three.js.
import { clamp } from '../math.js';
const WAYS = [ // the triangles that take one's place, for each set of edges that have a point: 0 to 2 are its corners, 3 to 5 the points on the edges after them
  [[0, 1, 2]], [[0, 3, 2], [3, 1, 2]], [[0, 1, 4], [0, 4, 2]], [[3, 1, 4], [0, 3, 4], [0, 4, 2]], [[0, 1, 5], [5, 1, 2]], [[0, 3, 5], [3, 1, 2], [3, 2, 5]], [[5, 4, 2], [0, 1, 4], [0, 4, 5]], [[0, 3, 5], [3, 1, 4], [5, 4, 2], [3, 4, 5]]];
// pos: places; nor: normals as signed bytes; uv; si, sw: bones and how much of each, which add up to 255; more: whatever else each point has one number of. from, to: the stretch of ix to look at; want: whether a point is in it; longest: how long an edge may stay, in metres
// Returns the same with the new points at the end, and the triangles in place of the old ones: { pos, nor, uv, si, sw, more, ix, added: how many more numbers that stretch of ix has }
export function finer({ pos, nor, uv, si, sw, more = [] }, ix, from, to, want, longest = 0) {
  const n = pos.length / 3, mids = new Map(); let made = 0; const P = [], N = [], T = [], I = [], W = [], X = more.map(() => []), out = [], at = (a, v) => [a[v * 3], a[v * 3 + 1], a[v * 3 + 2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
  const middle = (a, b) => {
    if (!want(a) || !want(b)) return -1; if (a > b) [a, b] = [b, a]; const key = a * n + b; if (mids.has(key)) return mids.get(key); const p = at(pos, a), q = at(pos, b), u = unit(at(nor, a)), v = unit(at(nor, b)), e = q.map((x, k) => x - p[k]), l2 = dot(e, e); if (l2 <= longest * longest) { mids.set(key, -1); return -1; } const id = n + made++, most = Math.sqrt(l2) * .035, s = clamp(dot(e, u) / 8, -most, most), t = clamp(dot(e, v) / 8, -most, most), b2 = u.map((x, k) => x + v[k]), g = 2 * dot(e, b2) / Math.max(l2, 1e-12), tip = unit(b2.map((x, k) => x - g * e[k])); // tip: which way the skin looks half way, on a curve from one point to the other
    P.push(...p.map((x, k) => (x + q[k]) / 2 - u[k] * s + v[k] * t)); N.push(...unit(b2.map((x, k) => x + 2 * tip[k])).map(x => Math.round(x * 127))); T.push((uv[a * 2] + uv[b * 2]) / 2, (uv[a * 2 + 1] + uv[b * 2 + 1]) / 2); more.forEach((m, k) => X[k].push((m[a] + m[b]) / 2));
    const w = new Map(); for (const c of [a, b]) for (let k = 0; k < 4; k++) if (sw[c * 4 + k]) w.set(si[c * 4 + k], (w.get(si[c * 4 + k]) || 0) + sw[c * 4 + k]); const l = [...w].sort((x, y) => y[1] - x[1] || x[0] - y[0]).slice(0, 4), sum = l.reduce((z, x) => z + x[1], 0), r = l.map(x => Math.round(x[1] / sum * 255)); r[0] += 255 - r.reduce((x, y) => x + y, 0); for (let k = 0; k < 4; k++) { I.push(l[k] ? l[k][0] : 0); W.push(r[k] || 0); }
    mids.set(key, id); return id;
  };
  for (let i = from; i < to; i += 3) { const [a, b, c] = ix.subarray(i, i + 3), v = [a, b, c, middle(a, b), middle(b, c), middle(c, a)]; for (const t of WAYS[(v[3] >= 0) + (v[4] >= 0) * 2 + (v[5] >= 0) * 4]) out.push(...t.map(k => v[k])); }
  const join = (a, b) => { const r = new a.constructor(a.length + b.length); r.set(a); r.set(b, a.length); return r; }, tri = new ix.constructor(ix.length - (to - from) + out.length); tri.set(ix.subarray(0, from)); tri.set(out, from); tri.set(ix.subarray(to), from + out.length);
  return { pos: join(pos, P), nor: join(nor, N), uv: join(uv, T), si: join(si, I), sw: join(sw, W), more: more.map((m, k) => join(m, X[k])), ix: tri, added: out.length - (to - from) };
}
// Splits again and again until nothing in that stretch is longer than `longest`, and then evens out what each point carries: which bones move it, which way it looks and how much shade it has. All of that came from the few points of the old mesh and would still show its triangles.
// f: as for finer; want: gets the places and returns the test for a point; even: how many of the lists in `more` to even out, from the first
export function finest(f, ix, from, to, want, longest, even = 0, rounds = 10) {
  let added = 0; for (let k = 0; k < 7; k++) { const g = finer(f, ix, from, to + added, want(f.pos), longest); f = g; ix = g.ix; if (!g.added) break; added += g.added; }
  const { pos, nor, si, sw, more } = f, n = pos.length / 3, end = to + added, inside = want(pos), key = new Map(), weld = new Map(), by = new Map(), sides = new Map();
  for (let i = from; i < end; i++) { const v = ix[i]; if (weld.has(v)) continue; const k = [0, 1, 2].map(q => Math.round(pos[v * 3 + q] * 2e4)).join(); if (!key.has(k)) key.set(k, v); weld.set(v, key.get(k)); by.set(key.get(k), by.get(key.get(k)) || new Set()); }
  for (let i = from; i < end; i += 3) for (let q = 0; q < 3; q++) { const a = weld.get(ix[i + q]), b = weld.get(ix[i + (q + 1) % 3]), e = Math.min(a, b) * n + Math.max(a, b); if (a === b) continue; by.get(a).add(b); by.get(b).add(a); sides.set(e, (sides.get(e) || 0) + 1); }
  const rim = new Set(); for (const [e, c] of sides) if (c === 1) { rim.add(e % n); rim.add(Math.floor(e / n)); }
  const list = [...by.keys()].filter(v => inside(v) && !rim.has(v)), wide = si.reduce((a, b) => Math.max(a, b), 0) + 1, size = wide + 3 + even, now = new Map([...by.keys()].map(v => { const x = new Float32Array(size); for (let k = 0; k < 4; k++) x[si[v * 4 + k]] += sw[v * 4 + k]; for (let k = 0; k < 3; k++) x[wide + k] = nor[v * 3 + k]; for (let k = 0; k < even; k++) x[wide + 3 + k] = more[k][v]; return [v, x]; }));
  for (let r = 0; r < rounds; r++) { const next = list.map(v => { const x = new Float32Array(size), l = by.get(v); for (const w of l) { const y = now.get(w); for (let k = 0; k < size; k++) x[k] += y[k]; } const y = now.get(v); for (let k = 0; k < size; k++) x[k] = (x[k] / l.size + y[k]) / 2; return x; }); list.forEach((v, i) => now.set(v, next[i])); }
  // the places too: one step in and one out again, over and over, takes out dents and corners and leaves the arm as thick as it was
  const spot = new Map([...by.keys()].map(v => [v, [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]]])); for (let r = 0; r < rounds; r++) { const next = list.map(v => { const l = by.get(v), p = spot.get(v), m = [0, 0, 0]; for (const w of l) { const q = spot.get(w); for (let k = 0; k < 3; k++) m[k] += q[k] / l.size; } return p.map((x, k) => x + (m[k] - x) * (r % 2 ? -.53 : .5)); }); list.forEach((v, i) => spot.set(v, next[i])); }
  const done = new Set(list); for (const [v, w] of weld) { if (!done.has(w)) continue; pos.set(spot.get(w), v * 3); const x = now.get(w), l = [...x.subarray(0, wide)].map((y, k) => [k, y]).filter(y => y[1] > 0).sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 4), sum = l.reduce((a, y) => a + y[1], 0), b = l.map(y => Math.round(y[1] / sum * 255)), h = 127 / (Math.hypot(x[wide], x[wide + 1], x[wide + 2]) || 1); b[0] += 255 - b.reduce((a, y) => a + y, 0);
    for (let k = 0; k < 4; k++) { si[v * 4 + k] = l[k] ? l[k][0] : 0; sw[v * 4 + k] = b[k] || 0; } for (let k = 0; k < 3; k++) nor[v * 3 + k] = Math.round(x[wide + k] * h); for (let k = 0; k < even; k++) more[k][v] = Math.round(x[wide + 3 + k]); }
  return { ...f, ix, added };
}
// The arms, from under the straps of the shirt to the wrist, on the model at rest, and how fine they are
export const ARMS = pos => v => { const x = Math.abs(pos[v * 3]), y = pos[v * 3 + 1], z = pos[v * 3 + 2], t = (x - .2335) * .694 - (y - 1.598) * .704 + (z + .027) * .153; return x > .15 && y > 1.05 && t > -.09 && t < .62; }, FINE = .020;

// Refine the exposed calf and knee, leaving the ankle and foot alone.
export const LIMBS = pos => {
  const arm = ARMS(pos);
  return v => arm(v) || (pos[v * 3 + 1] > .265 && pos[v * 3 + 1] < .625);
};
