// Eyelashes: a curved ribbon along each lid, drawn as separate hairs. They take the shape of the man's own head and move with his blinks.
import * as THREE from 'three';
import { patchLash } from '../shaders.js';
// vertices along the edge of the left eye's lids, from the nose outwards
const UPPER = [2959, 2021, 4127, 2041, 2911, 2043, 2912, 2952, 2973, 2954, 4976, 2024], LOWER = [2958, 2957, 2956, 4868, 3858, 4259, 2955, 4095, 3857, 4510, 3791, 2891];
const ROWS = 5, FINE = 3; // points along a hair, and columns between two vertices
// where everybody's lashes grow. P: the shared head's points, nh: how many of them belong to the head
export function lashRoots(P, nh) {
  const mirror = v => { let best = -1, m = 1e9; for (let i = 0; i < nh; i++) { const d = (P[i * 3] + P[v * 3]) ** 2 + (P[i * 3 + 1] - P[v * 3 + 1]) ** 2 + (P[i * 3 + 2] - P[v * 3 + 2]) ** 2; if (d < m) { m = d; best = i; } } return best; };
  return [[UPPER, 1, 1], [LOWER, 0, 1], [UPPER.map(mirror), 1, -1], [LOWER.map(mirror), 0, -1]].map(([v, up, side]) => ({ v, up, side }));
}
// roots: from lashRoots. expr: the expression shapes, weights: how strongly each shows (kept up to date by whoever owns it)
export function buildLashes(roots, expr, weights) {
  const cols = (UPPER.length - 1) * FINE + 1, n = roots.length * cols * ROWS, pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3), at = new Float32Array(n * 4), pair = new Float32Array(n * 3), ix = [];
  roots.forEach(({ v, up }, r) => { for (let c = 0; c < cols; c++) for (let k = 0; k < ROWS; k++) { const i = (r * cols + c) * ROWS + k, a = Math.min(v.length - 2, Math.floor(c / FINE)); pair.set([v[a], v[a + 1], c / FINE - a], i * 3); at.set([c / (cols - 1), k / (ROWS - 1), up, 0], i * 4); if (c && k) ix.push(i, i - 1, i - ROWS, i - 1, i - ROWS - 1, i - ROWS); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', pos); g.setAttribute('aAt', new THREE.BufferAttribute(at, 4)); g.setAttribute('aPair', new THREE.BufferAttribute(pair, 3)); g.setIndex(ix);
  const color = new THREE.Color(), mesh = new THREE.Mesh(g, patchLash(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, color }), { tEx: { value: expr }, uW: { value: weights } })); mesh.frustumCulled = false; mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = false; mesh.visible = false;
  // P: this man's head. col: the colour of his hair
  mesh.fit = (P, col) => {
    const A = pos.array; roots.forEach(({ v, up, side }, r) => { for (let c = 0; c < cols; c++) { const a = Math.min(v.length - 2, Math.floor(c / FINE)), f = c / FINE - a, u = c / (cols - 1), out = (u - .38) * 1.1 * side, len = (up ? .0076 : .0040) * (.55 + .45 * Math.sin(Math.PI * Math.min(1, .12 + u * .85))); for (let k = 0; k < ROWS; k++) {
      const t = k / (ROWS - 1), i = ((r * cols + c) * ROWS + k) * 3, rise = up ? -.10 * t + .62 * t * t : -.55 * t + .12 * t * t; // upper lashes dip, then curl up
      for (let q = 0; q < 3; q++) A[i + q] = P[v[a] * 3 + q] * (1 - f) + P[v[a + 1] * 3 + q] * f; A[i] += out * len * t; A[i + 1] += rise * len; A[i + 2] += (t - .18 * t * t) * len * .9 + .0002; } } }); pos.needsUpdate = true; mesh.material.color.setRGB(...col.map(x => Math.min(.02, x * .25)));
  };
  return mesh;
}
