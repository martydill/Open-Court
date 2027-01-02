// More points where a mesh is too coarse for what it has to show: a biceps drawn up into a ball has barely ten round it on the shared model. Every edge whose two ends are wanted gets a point in the middle, a little
// outside the straight line, so that the outline turns rounder and not only finer. Nothing opens up at the edge of the stretch, because a triangle there is only split where its neighbour is. Plain maths, no three.js.
import { clamp } from '../math.js';
const WAYS = [ // the triangles that take one's place, for each set of edges that have a point: 0 to 2 are its corners, 3 to 5 the points on the edges after them
  [[0, 1, 2]], [[0, 3, 2], [3, 1, 2]], [[0, 1, 4], [0, 4, 2]], [[3, 1, 4], [0, 3, 4], [0, 4, 2]], [[0, 1, 5], [5, 1, 2]], [[0, 3, 5], [3, 1, 2], [3, 2, 5]], [[5, 4, 2], [0, 1, 4], [0, 4, 5]], [[0, 3, 5], [3, 1, 4], [5, 4, 2], [3, 4, 5]]];
// pos: places; nor: normals as signed bytes; uv; si, sw: bones and how much of each, which add up to 255; more: whatever else each point has one number of. from, to: the stretch of ix to look at; want: whether a point is in it; longest: how long an edge may stay, in metres or a function of the endpoints
// onSplit(id, a, b) records which two original vertices a new point follows.
// Returns the same with the new points at the end, and the triangles in place of the old ones: { pos, nor, uv, si, sw, more, ix, added: how many more numbers that stretch of ix has }
export function finer({ pos, nor, uv, si, sw, more = [] }, ix, from, to, want, longest = 0, onSplit) {
  const n = pos.length / 3, mids = new Map(); let made = 0; const P = [], N = [], T = [], I = [], W = [], X = more.map(() => []), out = [], at = (a, v) => [a[v * 3], a[v * 3 + 1], a[v * 3 + 2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
  const middle = (a, b) => {
    if (!want(a) || !want(b)) return -1; if (a > b) [a, b] = [b, a]; const key = a * n + b; if (mids.has(key)) return mids.get(key); const p = at(pos, a), q = at(pos, b), u = unit(at(nor, a)), v = unit(at(nor, b)), e = q.map((x, k) => x - p[k]), l2 = dot(e, e); const limit = typeof longest === 'function' ? longest(a, b) : longest; if (l2 <= limit * limit) { mids.set(key, -1); return -1; } const id = n + made++, most = Math.sqrt(l2) * .035, s = clamp(dot(e, u) / 8, -most, most), t = clamp(dot(e, v) / 8, -most, most), b2 = u.map((x, k) => x + v[k]), g = 2 * dot(e, b2) / Math.max(l2, 1e-12), tip = unit(b2.map((x, k) => x - g * e[k])); // tip: which way the skin looks half way, on a curve from one point to the other
    P.push(...p.map((x, k) => (x + q[k]) / 2 - u[k] * s + v[k] * t)); N.push(...unit(b2.map((x, k) => x + 2 * tip[k])).map(x => Math.round(x * 127))); T.push((uv[a * 2] + uv[b * 2]) / 2, (uv[a * 2 + 1] + uv[b * 2 + 1]) / 2); more.forEach((m, k) => X[k].push((m[a] + m[b]) / 2));
    const w = new Map(); for (const c of [a, b]) for (let k = 0; k < 4; k++) if (sw[c * 4 + k]) w.set(si[c * 4 + k], (w.get(si[c * 4 + k]) || 0) + sw[c * 4 + k]); const l = [...w].sort((x, y) => y[1] - x[1] || x[0] - y[0]).slice(0, 4), sum = l.reduce((z, x) => z + x[1], 0), r = l.map(x => Math.round(x[1] / sum * 255)); r[0] += 255 - r.reduce((x, y) => x + y, 0); for (let k = 0; k < 4; k++) { I.push(l[k] ? l[k][0] : 0); W.push(r[k] || 0); }
    if (onSplit) onSplit(id, a, b);
    mids.set(key, id); return id;
  };
  for (let i = from; i < to; i += 3) { const [a, b, c] = ix.subarray(i, i + 3), v = [a, b, c, middle(a, b), middle(b, c), middle(c, a)]; for (const t of WAYS[(v[3] >= 0) + (v[4] >= 0) * 2 + (v[5] >= 0) * 4]) out.push(...t.map(k => v[k])); }
  const join = (a, b) => { const r = new a.constructor(a.length + b.length); r.set(a); r.set(b, a.length); return r; }, tri = new ix.constructor(ix.length - (to - from) + out.length); tri.set(ix.subarray(0, from)); tri.set(out, from); tri.set(ix.subarray(to), from + out.length);
  return { pos: join(pos, P), nor: join(nor, N), uv: join(uv, T), si: join(si, I), sw: join(sw, W), more: more.map((m, k) => join(m, X[k])), ix: tri, added: out.length - (to - from) };
}
// Splits again and again until nothing in that stretch is longer than `longest`, and then evens out what each point carries: which bones move it, which way it looks and how much shade it has. All of that came from the few points of the old mesh and would still show its triangles.
// f: as for finer; want: gets the places and returns the test for a point; even: how many of the lists in `more` to even out, from the first
export function finest(f, ix, from, to, want, longest, even = 0, rounds = 10) {
  // Each split appends vertices. The first pass can still index the finished,
  // smoothed mesh when the finer edges would be smaller than a few pixels.
  let added = 0, firstIndex;
  for (let k = 0; k < 7; k++) {
    f = finer(f, ix, from, to + added, want(f.pos), longest);
    ix = f.ix;
    if (k === 0) firstIndex = ix;
    if (!f.added) break;
    added += f.added;
  }
  const { pos, nor, si, sw, more } = f, n = pos.length / 3, end = to + added, inside = want(pos), key = new Map(), weld = new Map(), by = new Map(), sides = new Map();
  for (let i = from; i < end; i++) { const v = ix[i]; if (weld.has(v)) continue; const k = [0, 1, 2].map(q => Math.round(pos[v * 3 + q] * 2e4)).join(); if (!key.has(k)) key.set(k, v); weld.set(v, key.get(k)); by.set(key.get(k), by.get(key.get(k)) || new Set()); }
  for (let i = from; i < end; i += 3) for (let q = 0; q < 3; q++) { const a = weld.get(ix[i + q]), b = weld.get(ix[i + (q + 1) % 3]), e = Math.min(a, b) * n + Math.max(a, b); if (a === b) continue; by.get(a).add(b); by.get(b).add(a); sides.set(e, (sides.get(e) || 0) + 1); }
  const rim = new Set(); for (const [e, c] of sides) if (c === 1) { rim.add(e % n); rim.add(Math.floor(e / n)); }
  const list = [...by.keys()].filter(v => inside(v) && !rim.has(v));
  // Only these points and their immediate neighbours contribute. Keep the fixed
  // neighbours in both buffers so every round reads the same boundary values.
  const used = new Set(list), bones = new Set();
  for (const v of list) for (const w of by.get(v)) used.add(w);
  for (const v of used) for (let k = v * 4; k < v * 4 + 4; k++) if (sw[k]) bones.add(si[k]);
  const ids = [...bones], wide = ids.length, size = wide + 3 + even, column = new Map(ids.map((id, i) => [id, i]));
  const offset = new Int32Array(n);
  let now = new Float32Array(used.size * size), next = new Float32Array(now.length), at = 0;
  for (const v of used) {
    offset[v] = at;
    for (let k = v * 4; k < v * 4 + 4; k++) if (sw[k]) now[at + column.get(si[k])] += sw[k];
    for (let k = 0; k < 3; k++) now[at + wide + k] = nor[v * 3 + k];
    for (let k = 0; k < even; k++) now[at + wide + 3 + k] = more[k][v];
    at += size;
  }
  next.set(now);
  for (let r = 0; r < rounds; r++) {
    next.fill(0, 0, list.length * size);
    for (const v of list) {
      const a = offset[v], neighbours = by.get(v);
      for (const w of neighbours) {
        const b = offset[w];
        for (let k = 0; k < size; k++) next[a + k] += now[b + k];
      }
      for (let k = a; k < a + size; k++) next[k] = (next[k] / neighbours.size + now[k]) / 2;
    }
    [now, next] = [next, now];
  }
  // the places too: one step in and one out again, over and over, takes out dents and corners and leaves the arm as thick as it was
  let spot = new Float64Array(pos), moved = spot.slice();
  for (let r = 0; r < rounds; r++) {
    const scale = r % 2 ? -.53 : .5;
    for (const v of list) {
      const a = v * 3, neighbours = by.get(v);
      let x = 0, y = 0, z = 0;
      for (const w of neighbours) {
        x += spot[w * 3] / neighbours.size;
        y += spot[w * 3 + 1] / neighbours.size;
        z += spot[w * 3 + 2] / neighbours.size;
      }
      moved[a] = spot[a] + (x - spot[a]) * scale;
      moved[a + 1] = spot[a + 1] + (y - spot[a + 1]) * scale;
      moved[a + 2] = spot[a + 2] + (z - spot[a + 2]) * scale;
    }
    [spot, moved] = [moved, spot];
  }
  const done = new Set(list);
  for (const [v, w] of weld) {
    if (!done.has(w)) continue;
    for (let k = 0; k < 3; k++) pos[v * 3 + k] = spot[w * 3 + k];
    const x = now.subarray(offset[w], offset[w] + size), weights = [];
    for (let k = 0; k < wide; k++) if (x[k] > 0) weights.push([ids[k], x[k]]);
    const l = weights.sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 4), sum = l.reduce((a, y) => a + y[1], 0), b = l.map(y => Math.round(y[1] / sum * 255)), h = 127 / (Math.hypot(x[wide], x[wide + 1], x[wide + 2]) || 1); b[0] += 255 - b.reduce((a, y) => a + y, 0);
    for (let k = 0; k < 4; k++) { si[v * 4 + k] = l[k] ? l[k][0] : 0; sw[v * 4 + k] = b[k] || 0; } for (let k = 0; k < 3; k++) nor[v * 3 + k] = Math.round(x[wide + k] * h); for (let k = 0; k < even; k++) more[k][v] = Math.round(x[wide + 3 + k]); }
  return { ...f, ix, added, firstIndex };
}
// The arms, from under the straps of the shirt to the wrist, on the model at rest, and how fine they are
export const ARMS = pos => v => { const x = Math.abs(pos[v * 3]), y = pos[v * 3 + 1], z = pos[v * 3 + 2], t = (x - .2335) * .694 - (y - 1.598) * .704 + (z + .027) * .153; return x > .15 && y > 1.05 && t > -.09 && t < .62; }, FINE = .020;

// Refine the exposed calf and knee, leaving the ankle and foot alone.
export const LIMBS = pos => {
  const arm = ARMS(pos);
  return v => arm(v) || (pos[v * 3 + 1] > .265 && pos[v * 3 + 1] < .675);
};
