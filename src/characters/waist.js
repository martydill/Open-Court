// Where the shirt goes into the shorts. On the model the waistband is a good deal wider than the shirt in front; and the shorts swing a little with the
// thighs right up to the top while the shirt follows the spine, so on some builds and in some poses the two came apart. Here the top of the shorts is
// cut to fit the shirt and made to move with it. Do this before anything is made from the mesh. Plain maths, no three.js.
import { sm, TAU } from '../math.js';
const Z0 = .02, DIRS = 96; // the middle of the trunk; how many directions the height of the waistband is measured in
const LOW = 1.0, HIGH = 1.09; // the shorts go over from moving with the legs to moving with the shirt between these heights,
const HIP = 1.03, WAIST = 1.10; // and from their own shape to the shirt's between these
const SHIRT = 1.155, EASE = .004, INSIDE = .004, RIM = .03; // the waistband is as wide as the shirt at height SHIRT and EASE more; the shirt is INSIDE it by this much, and fitted to it within RIM of its top
// The distance from the middle of the trunk, level and in the direction of (x, z), to the cloth in `tris` (corners, 9 numbers each) at height y; 0 if it isn't there
export function reach(tris, x, y, z) {
  const l = Math.hypot(x, z - Z0) || 1, dx = x / l, dz = (z - Z0) / l; let far = 0;
  for (let i = 0; i < tris.length; i += 9) {
    const h0 = tris[i + 1] - y, h1 = tris[i + 4] - y, h2 = tris[i + 7] - y; if (h0 > 0 && h1 > 0 && h2 > 0 || h0 < 0 && h1 < 0 && h2 < 0) continue;
    const z0 = tris[i + 2] - Z0, z1 = tris[i + 5] - Z0, z2 = tris[i + 8] - Z0, s0 = tris[i] * dz - z0 * dx, s1 = tris[i + 3] * dz - z1 * dx, s2 = tris[i + 6] * dz - z2 * dx, area = (s1 - s0) * (h2 - h0) - (s2 - s0) * (h1 - h0); if (Math.abs(area) < 1e-12) continue; // the triangle as seen along the ray: s sideways, h up
    const a = (s1 * h2 - s2 * h1) / area, b = (s2 * h0 - s0 * h2) / area, c = 1 - a - b; if (a < 0 || b < 0 || c < 0) continue;
    far = Math.max(far, a * (tris[i] * dx + z0 * dz) + b * (tris[i + 3] * dx + z1 * dz) + c * (tris[i + 6] * dx + z2 * dz));
  } return far;
}
// corners of the triangles in a stretch of `ix` that come above `low`
export function above(pos, ix, [from, to], low) { const out = []; for (let i = from; i < to; i += 3) { const t = [ix[i], ix[i + 1], ix[i + 2]]; if (t.some(v => pos[v * 3 + 1] > low)) for (const v of t) out.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); } return Float32Array.from(out); }
// the height of the top of the cloth in `tris`, as a function of the direction
export function rim(tris) {
  const top = Array.from({ length: DIRS }, (_, i) => { const a = i / DIRS * TAU, x = Math.cos(a), z = Z0 + Math.sin(a); let y = 1.16; while (y > 1.06 && !reach(tris, x, y, z)) y -= .001; return y; });
  return (x, z) => { const a = (Math.atan2(z - Z0, x) / TAU + 1) % 1 * DIRS, i = Math.floor(a), f = a - i; return top[i % DIRS] * (1 - f) + top[(i + 1) % DIRS] * f; };
}
// pos, si, sw, ix: the mesh and its skinning, changed in place; shirt, shorts: [from, to] of their triangles
export function fitWaist(pos, si, sw, ix, shirt, shorts) {
  const points = ([a, b], y0, y1) => [...new Set(ix.subarray(a, b))].filter(v => pos[v * 3 + 1] > y0 && pos[v * 3 + 1] < y1), top = points(shorts, LOW, 9), end = points(shirt, 0, 1.2), trunk = above(pos, ix, shirt, 1.12);
  const resize = (o, r, k) => { const s = 1 + (r / Math.hypot(pos[o], pos[o + 2] - Z0) - 1) * k; pos[o] *= s; pos[o + 2] = Z0 + (pos[o + 2] - Z0) * s; };
  for (const v of top) { // move as the shirt beside it does
    const o = v * 3, k = sm(LOW, HIGH, pos[o + 1]), sum = new Map(); let W = 0; const add = (p, w) => { for (let q = 0; q < 4; q++) if (sw[p * 4 + q]) sum.set(si[p * 4 + q], (sum.get(si[p * 4 + q]) || 0) + sw[p * 4 + q] * w); };
    for (const p of end) { const d = (pos[p * 3] - pos[o]) ** 2 + (pos[p * 3 + 1] - pos[o + 1]) ** 2 + (pos[p * 3 + 2] - pos[o + 2]) ** 2; if (d > .01) continue; const w = (d + 1e-4) ** -3; W += w; add(p, w); }
    if (!W) continue; for (const [b, w] of sum) sum.set(b, w / W * k); add(v, 1 - k);
    const best = [...sum].sort((a, b) => b[1] - a[1]).slice(0, 4), t = best.reduce((a, b) => a + b[1], 0); let left = 255; for (let q = 3; q >= 0; q--) { const [b, w] = best[q] || [0, 0], n = q ? Math.round(w / t * 255) : left; si[v * 4 + q] = b; sw[v * 4 + q] = n; left -= n; }
  }
  for (const v of top) { const o = v * 3, r = reach(trunk, pos[o], SHIRT, pos[o + 2]); if (r) resize(o, r + EASE, sm(HIP, WAIST, pos[o + 1])); }
  const band = above(pos, ix, shorts, 1.04), height = rim(band);
  for (const v of end) { const o = v * 3, x = pos[o], y = pos[o + 1], z = pos[o + 2], h = height(x, z), r = reach(band, x, Math.min(y, h - .002), z) - INSIDE; if (r > 0) resize(o, r, y < h && Math.hypot(x, z - Z0) > r ? 1 : sm(RIM, 0, Math.abs(y - h))); }
}
