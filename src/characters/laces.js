import { padCollars } from './collar.js';

// The five exposed passes of the flat lace, in pixels of shoe_color.jpg.
// Lay them over the tongue after subdivision so every point gets the
// weights of the surface below, including the hinge at the ball of the foot.
const ROWS = [[192, 567, 244, 574], [188, 582, 249, 588], [185, 598, 254, 604],
  [181, 613, 259, 618], [178, 629, 264, 636]];
const STEPS = 8, WIDTH = 5;
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];

function tongue({ pos, nor, uv, si, sw, ix }, from, to, side) {
  const tris = [];
  for (let i = from; i < to; i += 3) {
    const ids = ix.subarray(i, i + 3);
    if (pos[3 * ids[0]] * side < 0) continue;
    const xy = Array.from(ids, v => [uv[2*v]*2048-1216, 768-uv[2*v+1]*2048]);
    if (xy.every(([x]) => x < 170) || xy.every(([x]) => x > 270) ||
        xy.every(([, y]) => y < 560) || xy.every(([, y]) => y > 645)) continue;
    const [[x, y], [u, v], [s, t]] = xy;
    const det = (u-x)*(t-y) - (v-y)*(s-x);
    if (Math.abs(det) > 1e-6) tris.push({ ids, x, y, u, v, s, t, det });
  }
  return (px, py, height) => {
    for (const { ids, x, y, u, v, s, t, det } of tris) {
      const b = ((px-x)*(t-y) - (py-y)*(s-x)) / det;
      const c = ((py-y)*(u-x) - (px-x)*(v-y)) / det;
      if (Math.min(1-b-c, b, c) < -1e-6) continue;
      const p = [0, 0, 0], weights = new Map();
      [1-b-c, b, c].forEach((w, j) => {
        const id = ids[j];
        for (let k = 3*id; k < 3*id+3; k++) p[k%3] += w * (pos[k] + height * nor[k] / 127);
        for (let k = 4*id; k < 4*id+4; k++) if (sw[k])
          weights.set(si[k], (weights.get(si[k]) || 0) + w * sw[k]);
      });
      const sorted = [...weights].sort((a, b) => b[1] - a[1]).slice(0, 4);
      const bones = [0, 0, 0, 0], amounts = [0, 0, 0, 0];
      sorted.forEach(([bone, amount], k) => { bones[k] = bone; amounts[k] = Math.round(amount); });
      amounts[0] += 255 - amounts.reduce((a, b) => a + b);
      return { p, bones, amounts };
    }
    throw new Error('Lace outside shoe at ' + [px, py]);
  };
}

export function laceShoes(mesh, groups) {
  const from = groups[0] + groups[1], to = from + groups[2], first = mesh.pos.length / 3;
  const pos = [], nor = [], uv = [], si = [], sw = [], ix = [];
  for (const side of [1, -1]) {
    const sample = tongue(mesh, from, to, side);
    for (const [x, y, u, v] of ROWS) {
      const start = pos.length / 3;
      for (let i = 0; i <= STEPS; i++) {
        const t = i / STEPS, arch = 4*t*(1-t);
        for (let j = 0; j < WIDTH; j++) {
          const a = j / (WIDTH - 1), r = 2*a - 1;
          const height = (i === 0 || i === STEPS ? -.0005 : .0018 + .0018*arch) - .0016*r**4;
          const { p, bones, amounts } = sample(x+(u-x)*t, y+(v-y)*t - 4*arch + 3.4*r, height);
          pos.push(...p); si.push(...bones); sw.push(...amounts);
          // Negative U distinguishes the lace from the photographed upper.
          uv.push(t - 2, a);
        }
      }
      const delta = (a, b) => [0, 1, 2].map(k => pos[b*3+k] - pos[a*3+k]);
      for (let i = 0; i <= STEPS; i++) for (let j = 0; j < WIDTH; j++) {
        const n = start + i*WIDTH + j, a = first + n, b = a + WIDTH;
        const along = delta(i ? n-WIDTH : n, i < STEPS ? n+WIDTH : n);
        const across = delta(j ? n-1 : n, j < WIDTH-1 ? n+1 : n);
        const normal = cross(across, along), scale = side * 127 / Math.hypot(...normal);
        nor.push(...normal.map(q => Math.round(q * scale)));
        if (i < STEPS && j < WIDTH-1) {
          if (side > 0) ix.push(a, a+1, b, b, a+1, b+1);
          else ix.push(a, b, a+1, b, b+1, a+1);
        }
      }
    }
  }
  padCollars(mesh, from, to, { pos, nor, uv, si, sw, ix });
  const join = (a, b) => {
    const out = new a.constructor(a.length + b.length);
    out.set(a); out.set(b, a.length);
    return out;
  };
  const indices = new mesh.ix.constructor(mesh.ix.length + ix.length);
  indices.set(mesh.ix.subarray(0, to)); indices.set(ix, to); indices.set(mesh.ix.subarray(to), to + ix.length);
  groups[2] += ix.length;
  return { pos: join(mesh.pos, pos), nor: join(mesh.nor, nor), uv: join(mesh.uv, uv),
    si: join(mesh.si, si), sw: join(mesh.sw, sw), ix: indices,
    more: mesh.more.map(a => join(a, new Uint8Array(pos.length / 3).fill(255))) };
}
