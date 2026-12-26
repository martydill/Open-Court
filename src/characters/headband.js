// A headband: a stretchy ring with a rounded face, pulled round the outside of a man's own head. It spans the hollows, as elastic does.
import { sm } from '../math.js';
export const BAND = [1.919, 1.955]; // its lower and upper edge, along `slope`: it sits a little higher in front
export const slope = (y, z) => y - .126 * (z - .02);
const ROUND = 72, ROWS = 9, THICK = .0062;

// the outline of points round the middle, seen from above, without its hollows
export function hull(pts) {
  const s = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = l => { const h = []; for (const p of l) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  return [...half(s), ...half(s.reverse())];
}
// how far the outline is from (0, mid) in direction (c, s)
function reach(H, mid, c, s) { let far = 0; for (let i = 0; i < H.length; i++) { const [ax, az] = H[i], [bx, bz] = H[(i + 1) % H.length], ex = bx - ax, ez = bz - az, d = c * ez - s * ex; if (Math.abs(d) < 1e-12) continue; const t = (ax * ez - (az - mid) * ex) / d, u = (ax * s - (az - mid) * c) / d; if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6) far = Math.max(far, t); } return far; }

// P: the head's points, tris: its triangles. bend: what gives the head its shape (skull.js), which the band goes through with it. Returns points, normals, texture places and triangles.
export function ring(P, tris, bend = p => p) {
  const at = v => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], R = [], rows = Array.from({ length: ROWS }, (_, r) => BAND[0] + (BAND[1] - BAND[0]) * r / (ROWS - 1)), cuts = rows.map(() => []);
  for (let i = 0; i < tris.length; i += 3) { const q = [0, 1, 2].map(k => at(tris[i + k])), t = q.map(p => slope(p[1], p[2])); if (Math.max(...t) < BAND[0] || Math.min(...t) > BAND[1]) continue; rows.forEach((h, r) => { for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3]; if ((a < h) === (b < h)) continue; const f = (h - a) / (b - a), A = q[k], B = q[(k + 1) % 3]; cuts[r].push([A[0] + (B[0] - A[0]) * f, A[2] + (B[2] - A[2]) * f]); } }); }
  const zs = cuts[ROWS >> 1].map(p => p[1]), mid = (Math.min(...zs) + Math.max(...zs)) / 2;
  cuts.forEach((c, r) => { const H = hull(c); R.push(Array.from({ length: ROUND }, (_, a) => { const th = a / ROUND * Math.PI * 2; return reach(H, mid, Math.cos(th), Math.sin(th)); })); });
  const pos = [], uv = [], ix = [], n = ROUND + 1; // two more rows turn the edges in to the skin
  for (let r = -1; r <= ROWS; r++) { const k = Math.min(ROWS - 1, Math.max(0, r)), s = k / (ROWS - 1) * 2 - 1, out = k === r ? .0016 + THICK * Math.pow(1 - s ** 4, .5) * (1 - .10 * sm(.5, 0, Math.abs(s))) : -.004; for (let a = 0; a <= ROUND; a++) { const th = a / ROUND * Math.PI * 2, d = (R[k][a % ROUND] + R[k][(a + 1) % ROUND] + R[k][(a + ROUND - 1) % ROUND]) / 3 + out, z = mid + Math.sin(th) * d; pos.push(...bend([Math.cos(th) * d, rows[k] + .126 * (z - .02), z])); uv.push(a / ROUND, (r + 1) / (ROWS + 1)); } }
  for (let r = 0; r <= ROWS; r++) for (let a = 0; a < ROUND; a++) { const i = r * n + a; ix.push(i, i + n, i + 1, i + 1, i + n, i + n + 1); }
  const nor = new Float32Array(pos.length); for (let r = 0; r < ROWS + 2; r++) for (let a = 0; a <= ROUND; a++) { const w = q => (q + ROUND) % ROUND, p = (r, a) => (Math.min(ROWS + 1, Math.max(0, r)) * n + w(a)) * 3, [u0, u1, v0, v1] = [p(r, a - 1), p(r, a + 1), p(r - 1, a), p(r + 1, a)], u = [0, 1, 2].map(k => pos[u1 + k] - pos[u0 + k]), v = [0, 1, 2].map(k => pos[v1 + k] - pos[v0 + k]), c = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]], l = Math.hypot(...c) || 1; nor.set(c.map(q => q / l), (r * n + a) * 3); }
  return { pos, nor, uv, ix };
}
