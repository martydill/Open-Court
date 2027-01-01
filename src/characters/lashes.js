// Eyelashes: a curved ribbon along each lid, drawn as separate hairs. They take the shape of the man's own head and move with his blinks.
// Behind them lies the shade that each lid throws on the eye, and the wet line where the lower one meets it. Without those an eye looks like a marble in a hole.
import { WOMEN } from '../mode.js';
import * as THREE from 'three';
import { patchLash } from '../shaders.js';
// vertices along the edge of the left eye's lids, from the nose outwards
const UPPER = [2959, 2021, 4127, 2041, 2911, 2043, 2912, 2952, 2973, 2954, 4976, 2024], LOWER = [2958, 2957, 2956, 4868, 3858, 4259, 2955, 4095, 3857, 4510, 3791, 2891];
const UPPER_LENGTH = WOMEN ? .0084 : .0078;
const ROWS = 5, FINE = 3; // points along a hair or across the shade, and columns between two vertices
// where everybody's lashes grow. P: the shared head's points, nh: how many of them belong to the head
export function lashRoots(P, nh) {
  const mirror = v => { let best = -1, m = 1e9; for (let i = 0; i < nh; i++) { const d = (P[i * 3] + P[v * 3]) ** 2 + (P[i * 3 + 1] - P[v * 3 + 1]) ** 2 + (P[i * 3 + 2] - P[v * 3 + 2]) ** 2; if (d < m) { m = d; best = i; } } return best; };
  return [[UPPER, 1, 1], [LOWER, 0, 1], [UPPER.map(mirror), 1, -1], [LOWER.map(mirror), 0, -1]].map(([v, up, side]) => ({ v, up, side }));
}
// the two eyeballs of the shared head, his left first: the points of each, its middle and its radius in metres. S: where their triangles are in ix
export function eyeballs(P, ix, S) {
  const all = [...new Set(ix.subarray(...S))]; return [1, -1].map(side => { const on = all.filter(v => P[v * 3] * side > 0); return { on, side, r: .01749, c: [side * .03264, 1.8716, .0970], was: middle(P, on) }; });
}
const middle = (P, l) => [0, 1, 2].map(q => l.reduce((t, v) => t + P[v * 3 + q], 0) / l.length);
// roots: from lashRoots. balls: from eyeballs. expr: the expression shapes, weights: how strongly each shows (kept up to date by whoever owns it)
export function buildLashes(lids, expr, weights, balls, closure, uContour) {
  const roots = [...lids.map(l => ({ ...l, shade: 1 })), ...lids.map(l => ({ ...l, shade: 0 }))], cols = (UPPER.length - 1) * FINE + 1, n = roots.length * cols * ROWS, ball = [0, 1].map(() => new THREE.Vector4()), pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3), at = new Float32Array(n * 4), pair = new Float32Array(n * 3), ix = [];
  roots.forEach(({ v, up, shade }, r) => { for (let c = 0; c < cols; c++) for (let k = 0; k < ROWS; k++) { const i = (r * cols + c) * ROWS + k, a = Math.min(v.length - 2, Math.floor(c / FINE)); pair.set([v[a], v[a + 1], c / FINE - a], i * 3); at.set([c / (cols - 1), k / (ROWS - 1), up, shade], i * 4); if (c && k) ix.push(i, i - 1, i - ROWS, i - 1, i - ROWS - 1, i - ROWS); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', pos); g.setAttribute('aAt', new THREE.BufferAttribute(at, 4)); g.setAttribute('aPair', new THREE.BufferAttribute(pair, 3)); g.setIndex(ix);
  const color = new THREE.Color(), mesh = new THREE.Mesh(g, patchLash(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, color }), { uContour, uClosure: closure, tEx: { value: expr }, uW: { value: weights }, uBall: { value: ball } })); mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = false; mesh.visible = false;
  // P: this man's head. col: the colour of his hair
  mesh.fit = (P, col) => {
    // Longer at the outer corner. Fan the tips away from the moving
    // lid while keeping the root and the shadow fixed on its rim.
    const contour = uContour.value, upper = UPPER_LENGTH + .0022 * contour;
    const A = pos.array; balls.forEach((b, i) => { const m = middle(P, b.on); ball[i].set(...b.c.map((x, q) => x + m[q] - b.was[q]), b.r); }); roots.forEach(({ v, up, side, shade }, r) => { for (let c = 0; c < cols; c++) { const a = Math.min(v.length - 2, Math.floor(c / FINE)), f = c / FINE - a, u = c / (cols - 1), out = (u - (WOMEN && up ? .27 : .38)) * 1.1 * side, len = shade ? 0 : (up ? upper * (1 + (.33 * u - .11) * contour) : .0033) * (.55 + .45 * Math.sin(Math.PI * Math.min(1, .12 + u * .85))); for (let k = 0; k < ROWS; k++) {
      const t = k / (ROWS - 1), i = ((r * cols + c) * ROWS + k) * 3, rise = up ? -.10 * t + (WOMEN ? .94 + .18 * contour : .62) * t * t : -.55 * t + .12 * t * t; // upper lashes dip, then curl up
      for (let q = 0; q < 3; q++) A[i + q] = P[v[a] * 3 + q] * (1 - f) + P[v[a + 1] * 3 + q] * f; A[i] += out * len * t; A[i + 1] += rise * len; A[i + 2] += (t - .18 * t * t) * len * .9 + (shade ? 0 : .0002); } } }); pos.needsUpdate = true; mesh.material.color.setRGB(...col.map(x => Math.min(.05, x * .35)));
  };
  return mesh;
}
