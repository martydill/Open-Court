// Integrate the tangent-space normals into the fitted head. The close-up
// crop (CLOSE in shaders.js) has about four samples per millimetre.
// Average the slopes within each millimetre before solving for depth.
// Smaller features stay in the normal map.
import { sm } from '../math.js';

const W = 304, H = 256, scans = new WeakMap();

export function scanDepth(rgba) {
  const rhs = new Float32Array(W * H);
  // -Laplacian(height) = div(normal.xy). Texture v goes up the picture.
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x, j = i * 4;
    rhs[i] = (rgba[j+4] - rgba[j-4] + rgba[j-4*W+1] - rgba[j+4*W+1]) / 255;
  }
  // Stop the diffusion at a radius of about 7 mm. This keeps the
  // measured ridges and hollows without tilting the underlying skull.
  // The first four iterations represent the finest band, already shaded.
  let h = new Float32Array(W * H), next = h.slice(), fine;
  for (let pass = 0; pass < 100; pass++) {
    for (let y = 1; y < H - 1; y++) {
      const end = (y + 1) * W - 1;
      for (let i = y * W + 1; i < end; i++)
        next[i] = .25 * (h[i-1] + h[i+1] + h[i-W] + h[i+W] + rhs[i]);
    }
    [next, h] = [h, next];
    if (pass === 3) fine = h.slice();
  }
  for (let i = 0; i < h.length; i++) h[i] -= fine[i];
  return h;
}

export function relief(image) {
  if (!scans.has(image)) {
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const g = canvas.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(image, 0, 0, W, H);
    scans.set(image, scanDepth(g.getImageData(0, 0, W, H).data));
  }
  return scans.get(image);
}

function height(field, u, v) {
  const x = u * 512 - 108.5, y = 487.5 - v * 512;
  if (x < 10 || x >= W-10 || y < 10 || y >= H-10) return 0;
  const i = Math.floor(y) * W + Math.floor(x);
  const a = x % 1, b = y % 1;
  return (1-b)*((1-a)*field[i] + a*field[i+1]) + b*((1-a)*field[i+W] + a*field[i+W+1]);
}

// Apply the same field to both generations of midpoints and to the
// original vertices. Work in neutral coordinates so jaw motion, blinks
// and the two edges of the mouth retain their original fit.
export function contour({ mesh, surface, groups, seams }, pos, nor, field) {
  const tilt = new Float32Array(pos.length), depth = new Float32Array(pos.length / 3);
  for (const v of surface) {
    const i = v * 3, x = Math.abs(mesh.pos[i]), y = mesh.pos[i+1], z = mesh.pos[i+2];
    const socket = Math.hypot((x-.032)/.023, (y-1.872)/.010);
    const lip = Math.hypot(x/.036, (y-1.803)/.017);
    const mask = sm(.063,.092,z) * sm(.078,.059,x) * sm(1.753,1.769,y) * sm(1.945,1.918,y)
      * sm(.94,1.56,socket) * sm(.95,1.45,lip) * sm(0,66,mesh.nor[i+2]);
    const h = height(field, mesh.uv[v*2], mesh.uv[v*2+1]);
    depth[v] = mask * .00145 * Math.tanh(1.4*h);
  }
  // Fit the change in slope along the edges around each point. Using
  // differences preserves the artist's smoothed normals at rest.
  const weight = new Float32Array(depth.length);
  for (let i = 0; i < groups[0]; i += 3) for (let k = 0; k < 3; k++) {
    const a = mesh.ix[i+k], b = mesh.ix[i+(k+1)%3];
    const d = depth[a] - depth[b];
    if (!d) continue;
    const u = 3*a, v = 3*b;
    const x = pos[v]-pos[u], y = pos[v+1]-pos[u+1], z = pos[v+2]-pos[u+2];
    const w = x*x + y*y + z*z;
    if (w < 1e-8 || w > .000225) continue;
    for (const j of [a,b]) {
      tilt[3*j] += x*d; tilt[3*j+1] += y*d; tilt[3*j+2] += z*d;
      weight[j] += w;
    }
  }
  for (const v of surface) {
    const i = v * 3;
    if (!depth[v]) continue;
    for (let k = i; k < i+3; k++) pos[k] += nor[k]*depth[v]/127;
    // Leave some of the slope to the full-resolution normal map.
    const scale = 127 * 1.25 / Math.max(1e-7, weight[v]);
    const x = nor[i]+tilt[i]*scale, y = nor[i+1]+tilt[i+1]*scale, z = nor[i+2]+tilt[i+2]*scale;
    const r = 127 / Math.max(1, Math.hypot(x,y,z));
    nor[i] = Math.round(r*x); nor[i+1] = Math.round(r*y); nor[i+2] = Math.round(r*z);
  }
  for (const [a,b] of seams) {
    if (!depth[a] && !depth[b]) continue;
    for (let k = 0; k < 3; k++) {
      pos[3*b+k] = pos[3*a+k];
      nor[3*b+k] = nor[3*a+k];
    }
  }
}
