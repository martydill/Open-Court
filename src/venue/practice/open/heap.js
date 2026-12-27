// A heap of flat pieces, sorted by what they are made of, that ends up as one mesh for each material. Everything outside is put together with it: walls, kerbs, fire escapes, cars.
// Pictures are laid on in metres, so a wall of any size has bricks of one size.
import * as THREE from 'three';
import { lin } from '../../../game/league.js';
const known = new Map(), rgb = c => Array.isArray(c) ? c : known.get(c) || known.set(c, lin(c)).get(c), WHITE = [1, 1, 1];
export class Heap {
  constructor() { this.b = {}; this.stack = []; this.m = [0, 0, 0, 1, 0]; } // m: where we are building, [x, y, z, cos, sin]
  // build with the origin at x, y, z, turned by ry, for as long as fn takes
  at(x, y, z, ry, fn) { const [X, Y, Z, c, s] = this.m, a = Math.atan2(s, c) + ry; this.stack.push(this.m); this.m = [X + c * x + s * z, Y + y, Z - s * x + c * z, Math.cos(a), Math.sin(a)]; fn(this); this.m = this.stack.pop(); return this; }
  bucket(n) { return this.b[n] ||= { p: [], n: [], u: [], c: [], w: [], i: [] }; }
  put(b, x, y, z, nx, ny, nz, u, v, c, k = 1) { const [X, Y, Z, C, S] = this.m; b.p.push(X + C * x + S * z, Y + y, Z - S * x + C * z); b.n.push(C * nx + S * nz, ny, C * nz - S * nx); b.u.push(u, v); b.c.push(c[0] * k, c[1] * k, c[2] * k); return b.p.length / 3 - 1; }
  // a flat piece: o its lower left corner, r and t the ways to the right and up, each as long as the piece is, seen from the side where r goes to the right. uv: where in the picture the corner is, in metres, 'whole' to have the picture once, or [left, bottom, right, top] for part of it. dim: how dark each corner is, from the lower left anticlockwise. win: for panes, see panes.js
  quad(n, o, r, t, { c = WHITE, uv = null, dim = null, win = null } = {}) {
    const b = this.bucket(n), C = rgb(c), w = Math.hypot(...r), h = Math.hypot(...t), N = [r[1] * t[2] - r[2] * t[1], r[2] * t[0] - r[0] * t[2], r[0] * t[1] - r[1] * t[0]].map(v => v / (w * h || 1)), part = uv === 'whole' ? [0, 0, 1, 1] : uv && uv.length === 4 ? uv : null, [u0, v0] = part || uv || [0, 0], W = part ? part[2] - u0 : w, H = part ? part[3] - v0 : h, k = dim || [1, 1, 1, 1];
    const a = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y], j) => { const i = this.put(b, o[0] + r[0] * x + t[0] * y, o[1] + r[1] * x + t[1] * y, o[2] + r[2] * x + t[2] * y, ...N, u0 + x * W, v0 + y * H, C, k[j]); if (win) b.w.push(...win); return i; }); b.i.push(a[0], a[1], a[2], a[0], a[2], a[3]); return this;
  }
  // a box standing on y, with its middle at x, z. skip: the sides nobody sees, some of 'udlrfb' (up, down, left, right, front +z, back)
  box(n, x, y, z, w, h, d, { c = WHITE, skip = 'd', dim = 1, foot = dim } = {}) {
    const X = x - w / 2, Z = z + d / 2, o = { c }, s = [foot, foot, dim, dim], top = [dim, dim, dim, dim]; const has = k => !skip.includes(k);
    if (has('f')) this.quad(n, [X, y, Z], [w, 0, 0], [0, h, 0], { ...o, uv: [X, y], dim: s }); if (has('b')) this.quad(n, [X + w, y, Z - d], [-w, 0, 0], [0, h, 0], { ...o, uv: [X, y], dim: s }); if (has('r')) this.quad(n, [X + w, y, Z], [0, 0, -d], [0, h, 0], { ...o, uv: [-Z, y], dim: s }); if (has('l')) this.quad(n, [X, y, Z - d], [0, 0, d], [0, h, 0], { ...o, uv: [Z, y], dim: s });
    if (has('u')) this.quad(n, [X, y + h, Z], [w, 0, 0], [0, 0, -d], { ...o, uv: [X, -Z], dim: top }); if (has('d')) this.quad(n, [X, y, Z - d], [w, 0, 0], [0, 0, d], { ...o, uv: [X, Z], dim: [foot, foot, foot, foot] }); return this;
  }
  // a rod from a to b, r thick, with n sides
  rod(n, a, b, r, { c = WHITE, sides = 4, end = r } = {}) {
    const B = this.bucket(n), C = rgb(c), d = b.map((v, i) => v - a[i]), l = Math.hypot(...d) || 1, D = d.map(v => v / l), q = Math.abs(D[1]) > .9 ? [1, 0, 0] : [0, 1, 0], U = [D[1] * q[2] - D[2] * q[1], D[2] * q[0] - D[0] * q[2], D[0] * q[1] - D[1] * q[0]], ul = Math.hypot(...U), u = U.map(v => v / ul), w = [D[1] * u[2] - D[2] * u[1], D[2] * u[0] - D[0] * u[2], D[0] * u[1] - D[1] * u[0]]; let first = 0;
    for (let i = 0; i <= sides; i++) { const t = (i + .5) / sides * Math.PI * 2, e = [0, 1, 2].map(k => u[k] * Math.cos(t) + w[k] * Math.sin(t)); for (const [p, R, v] of [[a, r, 0], [b, end, l]]) { const j = this.put(B, p[0] + e[0] * R, p[1] + e[1] * R, p[2] + e[2] * R, ...e, i / sides * R * 6.28, v, C); if (!i && !v) first = j; } }
    for (let i = 0; i < sides; i++) { const j = first + i * 2; B.i.push(j, j + 1, j + 3, j, j + 3, j + 2); } return this;
  }
  // a line of rods through points
  line(n, pts, r, o) { for (let i = 1; i < pts.length; i++) this.rod(n, pts[i - 1], pts[i], r, o); return this; }
  // any shape of three.js's, which is thrown away. Its picture is laid on from the side each corner faces
  shape(n, g, { c = WHITE, own = false, tone = null } = {}) {
    const b = this.bucket(n), C = rgb(c), { position: P, normal: N, uv: U, color: K } = g.attributes, at = b.p.length / 3; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz), [u, v] = own && U ? [U.getX(i), U.getY(i)] : ay > ax && ay > az ? [x, z] : ax > az ? [z, y] : [x, y]; this.put(b, x, y, z, nx, ny, nz, u, v, K ? [K.getX(i) * C[0], K.getY(i) * C[1], K.getZ(i) * C[2]] : C, tone ? tone(x, y, z, nx, ny, nz) : 1); }
    if (g.index) for (const i of g.index.array) b.i.push(at + i); else for (let i = 0; i < P.count; i++) b.i.push(at + i); g.dispose(); return this;
  }
  get size() { return Object.values(this.b).reduce((a, b) => a + b.i.length / 3, 0); }
  geometry(n) { const b = this.b[n], g = new THREE.BufferGeometry(); for (const [k, a, w] of [['position', b.p, 3], ['normal', b.n, 3], ['uv', b.u, 2], ['color', b.c, 3], ['win', b.w, 4]]) if (a.length) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), w)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(b.i), 1)); return g; }
}
