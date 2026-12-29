// More points where a mesh is too coarse for what it has to show: a biceps drawn up into a ball has barely ten round it on the shared model. Every edge whose two ends are wanted gets a point in the middle, a little
// outside the straight line, so that the outline turns rounder and not only finer. Nothing opens up at the edge of the stretch, because a triangle there is only split where its neighbour is. Plain maths, no three.js.
const WAYS = [ // the triangles that take one's place, for each set of edges that have a point: 0 to 2 are its corners, 3 to 5 the points on the edges after them
  [[0, 1, 2]], [[0, 3, 2], [3, 1, 2]], [[0, 1, 4], [0, 4, 2]], [[3, 1, 4], [0, 3, 4], [0, 4, 2]], [[0, 1, 5], [5, 1, 2]], [[0, 3, 5], [3, 1, 2], [3, 2, 5]], [[5, 4, 2], [0, 1, 4], [0, 4, 5]], [[0, 3, 5], [3, 1, 4], [5, 4, 2], [3, 4, 5]]];
// pos: places; nor: normals as signed bytes; uv; si, sw: bones and how much of each, which add up to 255; more: whatever else each point has one number of. from, to: the stretch of ix to look at; want: whether a point is in it
// Returns the same with the new points at the end, and the triangles in place of the old ones: { pos, nor, uv, si, sw, more, ix, added: how many more numbers that stretch of ix has }
export function finer({ pos, nor, uv, si, sw, more = [] }, ix, from, to, want) {
  const n = pos.length / 3, mids = new Map(), P = [], N = [], T = [], I = [], W = [], X = more.map(() => []), out = [], at = (a, v) => [a[v * 3], a[v * 3 + 1], a[v * 3 + 2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
  const middle = (a, b) => {
    if (!want(a) || !want(b)) return -1; if (a > b) [a, b] = [b, a]; const key = a * n + b; if (mids.has(key)) return mids.get(key); const p = at(pos, a), q = at(pos, b), u = unit(at(nor, a)), v = unit(at(nor, b)), e = q.map((x, k) => x - p[k]), s = dot(e, u) / 8, t = dot(e, v) / 8;
    P.push(...p.map((x, k) => (x + q[k]) / 2 - u[k] * s + v[k] * t)); N.push(...unit(u.map((x, k) => x + v[k])).map(x => Math.round(x * 127))); T.push((uv[a * 2] + uv[b * 2]) / 2, (uv[a * 2 + 1] + uv[b * 2 + 1]) / 2); more.forEach((m, k) => X[k].push((m[a] + m[b]) / 2));
    const w = new Map(); for (const c of [a, b]) for (let k = 0; k < 4; k++) if (sw[c * 4 + k]) w.set(si[c * 4 + k], (w.get(si[c * 4 + k]) || 0) + sw[c * 4 + k]); const l = [...w].sort((x, y) => y[1] - x[1] || x[0] - y[0]).slice(0, 4), sum = l.reduce((z, x) => z + x[1], 0), r = l.map(x => Math.round(x[1] / sum * 255)); r[0] += 255 - r.reduce((x, y) => x + y, 0); for (let k = 0; k < 4; k++) { I.push(l[k] ? l[k][0] : 0); W.push(r[k] || 0); }
    const id = n + mids.size; mids.set(key, id); return id;
  };
  for (let i = from; i < to; i += 3) { const [a, b, c] = ix.subarray(i, i + 3), v = [a, b, c, middle(a, b), middle(b, c), middle(c, a)]; for (const t of WAYS[(v[3] >= 0) + (v[4] >= 0) * 2 + (v[5] >= 0) * 4]) out.push(...t.map(k => v[k])); }
  const join = (a, b) => { const r = new a.constructor(a.length + b.length); r.set(a); r.set(b, a.length); return r; }, tri = new ix.constructor(ix.length - (to - from) + out.length); tri.set(ix.subarray(0, from)); tri.set(out, from); tri.set(ix.subarray(to), from + out.length);
  return { pos: join(pos, P), nor: join(nor, N), uv: join(uv, T), si: join(si, I), sw: join(sw, W), more: more.map((m, k) => join(m, X[k])), ix: tri, added: out.length - (to - from) };
}
// The arms, from the shoulder to the middle of the forearm, on the model at rest
export const ARMS = pos => v => { const x = Math.abs(pos[v * 3]), y = pos[v * 3 + 1], z = pos[v * 3 + 2], t = (x - .2335) * .694 - (y - 1.598) * .704 + (z + .027) * .153; return x > .20 && y > 1.05 && t > -.05 && t < .48; };
