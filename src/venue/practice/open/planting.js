// What grows outside: trees and bushes from assets/outside/trees.json, blades of grass, and fallen leaves.
import * as THREE from 'three';
import { unpack } from '../../../animation/anim.js';
const TAU = Math.PI * 2;
const shapes = new Map();
// the shape of one kind of tree: { bark, leaf, tall }
function grown(J, kind) {
  if (shapes.has(kind)) return shapes.get(kind); const T = J[kind], k = T.size / 32767, part = (q, leaf) => {
    const p = unpack(q.p, ['int16']), n = unpack(q.n, ['int8']), u = unpack(q.u, ['int16']), P = new Float32Array(p.length), N = new Float32Array(p.length), U = new Float32Array(u.length), C = new Float32Array(p.length); for (let i = 0; i < u.length; i++) U[i] = u[i] / 32767 * (leaf ? 1 : T.wrap);
    let lo = 1e9, wide = 0; for (let i = 0; i < p.length; i++) { P[i] = p[i] * k; N[i] = n[i] / 127; } if (leaf) for (let i = 0; i < P.length; i += 3) { lo = Math.min(lo, P[i + 1]); wide = Math.max(wide, Math.hypot(P[i], P[i + 2])); }
    // leaves are lit as if the crown were round, and are darker inside it, where little light gets
    const mid = leaf ? lo + (T.tall - lo) * .42 : 0; for (let i = 0; i < P.length; i += 3) { let c = 1; if (leaf) { const d = [P[i] / wide, (P[i + 1] - mid) / (T.tall - mid), P[i + 2] / wide], l = Math.hypot(...d) || 1; for (let a = 0; a < 3; a++) N[i + a] = d[a] / l * .8 + N[i + a] * .35; N[i + 1] += .18; c = .26 + .74 * Math.min(1, Math.max(0, (l - .18) / .62)) * (.72 + .28 * Math.min(1, Math.max(0, d[1] + .6))); } C[i] = C[i + 1] = C[i + 2] = c; }
    const g = new THREE.BufferGeometry(); for (const [a, v, w] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', C, 3]]) g.setAttribute(a, new THREE.BufferAttribute(v, w)); g.setIndex(new THREE.BufferAttribute(unpack(q.i, ['uint16']), 1)); return g;
  }; const out = { bark: part(T.bark), leaf: part(T.leaf, true), tall: T.tall }; shapes.set(kind, out); return out;
}
/* A stand of trees of one kind. at: [x, z, height, y] for each. leaf: the picture of a sprig, bark: [colour, bumps]. tint: of the leaves, vary: how much they differ from tree to tree */
export function plant(site, light, J, kind, at, R, { leaf, bark, tint = [1, 1, 1], vary = .12, wind = .010, cut = .42 } = {}) {
  if (!at.length) return; const T = grown(J, kind), o = new THREE.Object3D(), c = new THREE.Color(), wood = new THREE.MeshStandardMaterial({ map: bark[0], normalMap: bark[1], roughness: .95 }), green = new THREE.MeshStandardMaterial({ map: leaf, alphaTest: cut, side: THREE.DoubleSide, roughness: .62, vertexColors: true, envMapIntensity: .75 });
  light.dress(wood, { wind: wind * .8, name: 'wood' }); light.dress(green, { wind, leaf: true, name: 'leaf', body: 'diffuseColor.a*=1.+max(0.,log2(max(length(dFdx(vMapUv)),length(dFdy(vMapUv)))*1024.))*.30;' }); // far away, fine leaves would thin out to nothing
  const pair = [new THREE.InstancedMesh(T.bark, wood, at.length), new THREE.InstancedMesh(T.leaf, green, at.length)]; at.forEach(([x, z, h, y = 0], i) => { const k = h / T.tall; o.position.set(x, y - .05, z); o.rotation.set((R() - .5) * .05, R() * TAU, (R() - .5) * .05); o.scale.set(k * (.92 + R() * .2), k, k * (.92 + R() * .2)); o.updateMatrix(); const v = 1 + (R() - .5) * 2 * vary, w = 1 + (R() - .5) * vary; for (const m of pair) m.setMatrixAt(i, o.matrix); pair[1].setColorAt(i, c.setRGB(tint[0] * v * w, tint[1] * v, tint[2] * v / w)); });
  for (const m of pair) { m.frustumCulled = false; m.receiveShadow = false; m.geometry = m.geometry.clone(); site.add(m); } return pair;
}
// Grass that stands up. at(R): a place for a tuft, [x, z], or nothing if none should grow there
export function blades(site, light, n, at, R, { hex = ['#5f7f33', '#86a04a', '#a9a860'], tall = [.05, .13], each = 5 } = {}) {
  const P = [], N = [], C = [], I = []; for (let b = 0; b < each; b++) { const a = R() * TAU, r = R() * .09, x = Math.cos(a) * r, z = Math.sin(a) * r, t = R() * TAU, w = .006 + R() * .005, h = .6 + R() * .4, lx = Math.cos(t + 1.57) * (.2 + R() * .45), lz = Math.sin(t + 1.57) * (.2 + R() * .45), cx = Math.cos(t) * w, cz = Math.sin(t) * w, i = P.length / 3; for (const [k, y, l] of [[1, 0, 0], [.75, .5, .32], [0, 1, 1]]) for (const s of k ? [-1, 1] : [0]) { P.push(x + cx * s * k + lx * l * .16, y * h, z + cz * s * k + lz * l * .16); N.push(lx * .3, 1, lz * .3); const q = .38 + .62 * y; C.push(q, q, q); } I.push(i, i + 1, i + 2, i + 1, i + 3, i + 2, i + 2, i + 3, i + 4); }
  const g = new THREE.BufferGeometry(); for (const [k, v] of [['position', P], ['normal', N], ['color', C]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(v), 3)); g.setIndex(I); const spots = []; for (let i = 0; i < n; i++) { const p = at(R); if (p) spots.push(p); }
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .8, envMapIntensity: .8 }), o = new THREE.Object3D(), c = new THREE.Color(), d = new THREE.Color(), mesh = new THREE.InstancedMesh(g, light.dress(m, { wind: .10, name: 'blade', ground: true, leaf: true }), spots.length);
  spots.forEach(([x, z, y = 0], i) => { const h = tall[0] + R() * (tall[1] - tall[0]); o.position.set(x, y, z); o.rotation.set(0, R() * TAU, 0); o.scale.set(1, h, 1); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); const v = R() * (hex.length - 1), j = Math.floor(v); mesh.setColorAt(i, c.set(hex[j]).lerp(d.set(hex[Math.min(j + 1, hex.length - 1)]), v - j)); }); mesh.frustumCulled = false; mesh.userData.air = true; return site.add(mesh);
}
// Things that lie flat and small on the ground, such as leaves: a square of picture each. at(R): [x, z]
export function litter(site, light, n, at, R, { size = [.035, .08], hex = ['#8a6a32', '#a5813c', '#6f7a35', '#7a4d2a'], y = .012 } = {}) {
  const s = new THREE.Shape(); s.moveTo(0, -.5); s.bezierCurveTo(.45, -.25, .35, .25, 0, .5); s.bezierCurveTo(-.35, .25, -.45, -.25, 0, -.5); const g = new THREE.ShapeGeometry(s, 5).rotateX(-Math.PI / 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, Math.abs(P.getX(i)) * .35 + P.getZ(i) * P.getZ(i) * .3); g.computeVertexNormals();
  const spots = []; for (let i = 0; i < n; i++) { const p = at(R); if (p) spots.push(p); } const m = light.dress(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .8 }), { name: 'litter', ground: true }), mesh = new THREE.InstancedMesh(g, m, spots.length), o = new THREE.Object3D(), c = new THREE.Color(); spots.forEach(([x, z, h = 0], i) => { const k = size[0] + R() * (size[1] - size[0]); o.position.set(x, h + y, z); o.rotation.set((R() - .5) * .3, R() * TAU, (R() - .5) * .3); o.scale.setScalar(k); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, c.set(hex[Math.floor(R() * hex.length)]).multiplyScalar(.7 + R() * .5)); });
  mesh.frustumCulled = false; mesh.userData.air = true; return site.add(mesh);
}
