// Reconstruct a smooth surface on the dressed head. The rest mesh
// supplies connectivity only. Each scan and skull bends differently.
import { sm, clamp } from '../math.js';

function coverage(x, y, z) {
  if (y < 1.745 || y > 1.952 || z < .010) return 0;
  // Do not move the lip seal, teeth, eyelid margins or nostril openings.
  const orbit = Math.hypot((x - .033) / .021, (y - 1.871) / .010);
  const mouth = Math.hypot(x / .034, (y - 1.803) / .015);
  const nose = Math.hypot((x - .010) / .012, (y - 1.830) / .006);
  const edge = sm(.010, .039, z) * sm(1.745, 1.768, y) * sm(1.952, 1.931, y);
  return edge * sm(.92, 1.48, orbit) * sm(.97, 1.44, mouth)
    * sm(.86, 1.64, nose) * (1 - .66 * sm(.023, .009, x) * sm(1.890, 1.852, y));
}

// Build the rings once. The two charts along a texture seam must share
// a ring and receive exactly the same displacement.
export function surfaceFit({ pos, ix, uv }, end) {
  const ids = new Map(), rep = new Int32Array(pos.length / 3), rings = [], by = new Map();
  const triangles = new Uint32Array(end);
  for (let i = 0; i < end; i++) {
    const v = ix[i], j = 3 * v;
    if (!rep[v]) {
      const key = pos[j] + ',' + pos[j+1] + ',' + pos[j+2];
      if (!ids.has(key)) ids.set(key, j);
      const a = ids.get(key);
      rep[v] = a + 1;
      if (a === j) {
        const k = uv[v*2] < .21 ? 0 : coverage(Math.abs(pos[j]), pos[j+1], pos[j+2]);
        if (k > .001) {
          const point = { j, k, adjacent: new Set(), copies: [] };
          by.set(j, point);
          rings.push(point);
        }
      } else by.get(a)?.copies.push(j);
    }
    triangles[i] = rep[v] - 1;
  }
  for (let i = 0; i < end; i += 3) for (let c = 0; c < 3; c++) {
    const p = by.get(triangles[i+c]);
    if (!p) continue;
    for (const d of [1, 2]) {
      const a = triangles[i+(c+d)%3];
      if (a !== p.j) p.adjacent.add(a);
    }
  }
  // Weight by inverse length so a long edge into the hairline does
  // not drag the cheek towards the scalp. Keep the surface boundary fixed.
  const points = rings.filter(p => p.adjacent.size >= 3);
  const neighbours = [], weights = [];
  for (const p of points) {
    p.start = neighbours.length;
    const j = p.j;
    let total = 0;
    for (const a of p.adjacent) {
      const distance = Math.hypot(pos[j]-pos[a], pos[j+1]-pos[a+1], pos[j+2]-pos[a+2]);
      const w = 1 / Math.max(.0006, distance);
      neighbours.push(a);
      weights.push(w);
      total += w;
    }
    p.end = neighbours.length;
    for (let k = p.start; k < p.end; k++) weights[k] /= total;
    p.adjacent = null;
  }
  const adjacent = Uint32Array.from(neighbours), w = Float32Array.from(weights);
  const sum = new Float32Array(pos.length), scratch = new Float32Array(pos.length);
  function average(P, p, result) {
    let x = 0, y = 0, z = 0;
    for (let k = p.start; k < p.end; k++) {
      const a = adjacent[k], weight = w[k];
      x += weight * P[a];
      y += weight * P[a+1];
      z += weight * P[a+2];
    }
    const j = p.j;
    result[j] = x; result[j+1] = y; result[j+2] = z;
  }
  return (P, N, off) => {
    // Relax only along the surface normal. Moving tangentially slides
    // the scan and bunches up the narrow triangles below the eye.
    for (let pass = 0; pass < 7; pass++) {
      for (const p of points) average(P, p, scratch);
      for (const p of points) {
        const i = p.j;
        const height = ((scratch[i]-P[i])*N[i] + (scratch[i+1]-P[i+1])*N[i+1]
          + (scratch[i+2]-P[i+2])*N[i+2]) / 127;
        const step = .58 * p.k * clamp(height, -.00048, .00048) / 127;
        for (let j = i; j < i+3; j++) {
          const delta = N[j] * step;
          P[j] += delta;
          off[j] += delta;
        }
      }
    }
    // Rebuild area-weighted normals from the fitted triangles. Sharing
    // the original head's midpoint normals leaves ridges in a moving light.
    sum.fill(0);
    for (let i = 0; i < end; i += 3) {
      const a = triangles[i], b = triangles[i+1], c = triangles[i+2];
      const x = P[b]-P[a], y = P[b+1]-P[a+1], z = P[b+2]-P[a+2];
      const u = P[c]-P[a], v = P[c+1]-P[a+1], t = P[c+2]-P[a+2];
      const nx = y*t-z*v, ny = z*u-x*t, nz = x*v-y*u;
      for (let j = i; j < i+3; j++) {
        const at = triangles[j];
        sum[at] += nx; sum[at+1] += ny; sum[at+2] += nz;
      }
    }
    scratch.set(N);
    for (const p of points) {
      const j = p.j, l = Math.hypot(sum[j],sum[j+1],sum[j+2]);
      if (l < 1e-10) continue;
      for (let a = j; a < j+3; a++) scratch[a] += p.k * .82 * (sum[a]*127/l - N[a]);
    }
    // Spread the reflection across triangle boundaries before the
    // measured skin relief and the pore-scale normal map are applied.
    for (let pass = 0; pass < 6; pass++) {
      for (const p of points) average(scratch, p, sum);
      for (const p of points) for (let a = p.j; a < p.j+3; a++)
        scratch[a] += .60 * p.k * (sum[a] - scratch[a]);
    }
    for (const p of points) {
      const j = p.j, scale = 127 / (Math.hypot(scratch[j],scratch[j+1],scratch[j+2]) || 1);
      for (let a = j; a < j+3; a++) N[a] = Math.round(scratch[a] * scale);
      for (const i of p.copies) for (let k = 0; k < 3; k++) {
        P[i+k] = P[j+k]; off[i+k] = off[j+k]; N[i+k] = N[j+k];
      }
    }
  };
}
