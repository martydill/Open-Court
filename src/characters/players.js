import { WOMEN } from '../mode.js';
import { registerHead } from './anatomy.js';
// Everybody in uniform shares one skinned mesh; each man gets his own skeleton, face, skin tone and uniform.
import * as THREE from 'three';
import { patchSurface, patchDepth, patchBand } from '../shaders.js';
import { perspiration } from './perspiration.js';
import { shoes } from '../game/shoes.js';
import { tied } from './tied.js';
import { CUTS, growHair, layer, patchHair } from './hair.js';
import { buildStrands, grain, lots, patchStrands, strandCount, strands } from './strands.js';
import { unpack } from '../animation/anim.js';
import { clamp, sm } from '../math.js';
import { shirt, shorts } from '../art/kit.js';
import { lin, lum } from '../game/league.js';
import { ClothRig, EXTRA } from '../animation/cloth.js';
import { eyeballs, lashRoots, buildLashes } from './lashes.js';
import { likeness, refinement, usesContour } from './likeness.js';
import { buildStubble, grooming, stubble } from './stubble.js';
import { support } from './support.js';
import { refinePlayer, fitHead } from './detail.js';
import { refineHands } from './hands.js';
import { LIMBS, FINE, finest } from './finer.js';
import { Flesh } from './flesh.js';
import { carve, shoulders } from './neck.js';
import { evenArmholes, freeArmholes, holdArmpits, fillGaps, knit, triangulateCheeks, cheekJoins, steadyNeck, settle, openShade, neckline, match, ROUND, around, ringed, tuck, agree, joined, beneath, meet, fromSRGB } from './fit.js';
import { ring } from './headband.js';
import { coarsen } from './coarse.js';
import { bearing, rest } from './bearing.js';
import { archLids, blinkFit, firm, level, soften, teeth } from './expressions.js';
import { lips, seal } from './lips.js';
import { tension } from './tension.js';
import { alike, bones, kin, mould } from './bones.js';
import { drape, hem, lighten, Shorts } from './drape.js';
import { billow, Slack } from './slack.js';
import { brawn } from '../animation/effort.js';
import { bend, eased, fairing, skull } from './skull.js';
import { age, deepest, iris, undertone } from './complexion.js';
import { barber, bleached, edgeAt, lengthAt } from './barber.js';
import { tattoos } from './tattoos.js';
import { ink } from '../art/ink.js';
import { Warmups } from './warmups.js';
import { fitWaist } from './waist.js';
import { early, kind } from '../render/order.js';
import { poseTexture } from '../render/pose.js';
import { reuse } from '../render/reuse.js';
const lum3 = c => c[0] * .3 + c[1] * .5 + c[2] * .2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function weave() { const s = 64, n = 2.2, d = new Uint8Array(s * s * 4), h = (x, y) => { let v = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = (Math.floor(x / 16) + i) * 16 + 8 + ((Math.floor(y / 16) + j) & 1 ? 8 : 0), cy = (Math.floor(y / 16) + j) * 16 + 8; v = Math.max(v, 1 - Math.min(1, Math.hypot(x - cx, y - cy) / 6)); } return -v; }; for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const dx = h((x + 1) % s, y) - h((x + 63) % s, y), dy = h(x, (y + 1) % s) - h(x, (y + 63) % s), l = 1 / Math.hypot(dx * n, dy * n, 1), k = (y * s + x) * 4; d[k] = (-dx * n * l * .5 + .5) * 255; d[k + 1] = (-dy * n * l * .5 + .5) * 255; d[k + 2] = (l * .5 + .5) * 255; d[k + 3] = 255; } const t = new THREE.DataTexture(d, s, s); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.repeat.set(215, 169); t.needsUpdate = true; return t; }
// Towelling: small round loops, each leaning its own way, as a normal map
function loops() {
  const w = 512, h = 128, H = new Float32Array(w * h), d = new Uint8Array(w * h * 4), r = (x, y, k) => { const n = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return n - Math.floor(n); }, C = 7, nx = Math.floor(w / C), ny = Math.floor(h / C);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x / w * nx, v = y / h * ny, i = Math.floor(u), j = Math.floor(v); let m = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const p = (i + a + nx) % nx, q = (j + b + ny) % ny, ex = u - i - a - .5 - (r(p, q, 1) - .5) * .7, ey = v - j - b - .5 - (r(p, q, 2) - .5) * .7, t = r(p, q, 3) * 3.14, c = Math.cos(t), s = Math.sin(t), l = Math.hypot((ex * c + ey * s) / .85, (ey * c - ex * s) / .55); m = Math.max(m, (1 - Math.min(1, l) ** 2) * (.6 + .4 * r(p, q, 4))); } H[y * w + x] = m; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const g = (X, Y) => H[(Y + h) % h * w + (X + w) % w], a = (g(x - 1, y) - g(x + 1, y)) * 1.3, b = (g(x, y - 1) - g(x, y + 1)) * 1.3, l = 1 / Math.hypot(a, b, 1), k = (y * w + x) * 4; d[k] = (a * l * .5 + .5) * 255; d[k + 1] = (b * l * .5 + .5) * 255; d[k + 2] = (l * .5 + .5) * 255; d[k + 3] = 255; }
  const t = new THREE.DataTexture(d, w, h); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t;
}
const strip = (w, h, draw, srgb) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
const DARK_EYES = new Set(['b02', 'a10', 'p05', 'a09']); // light skin, but never light eyes
// Fabric creases: ridged noise turned into a normal map
function creases() {
  const s = 256, d = new Uint8Array(s * s * 4), H = new Float32Array(s * s), h = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
  const vn = (x, y, p) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const m = (a, b) => h((a % p + p) % p, (b % p + p) % p); return (m(i, j) * (1 - f) + m(i + 1, j) * f) * (1 - g) + (m(i, j + 1) * (1 - f) + m(i + 1, j + 1) * f) * g; };
  const vm = (x, y, p, q) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const m = (a, b) => h((a % p + p) % p + 5, (b % q + q) % q + 9); return (m(i, j) * (1 - f) + m(i + 1, j) * f) * (1 - g) + (m(i, j + 1) * (1 - f) + m(i + 1, j + 1) * f) * g; };
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const u = x / s, v = y / s, w = (vn(u * 3, v * 3, 3) - .5) * 2.6 + (vn(u * 6, v * 6, 6) - .5) * .8; let a = 0, k = 1; for (const [ou, ov] of [[4, 2], [9, 3], [17, 7]]) { const r = 1 - Math.abs(vm(u * ou + w, v * ov + w * .5, ou, ov) * 2 - 1); a += Math.pow(r, 1.6) * k; k *= .30; } H[y * s + x] = a; }
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const g = (X, Y) => H[(Y + s) % s * s + (X + s) % s], dx = (g(x + 1, y) - g(x - 1, y)) * 6, dy = (g(x, y + 1) - g(x, y - 1)) * 6, l = 1 / Math.hypot(dx, dy, 1), k = (y * s + x) * 4; d[k] = (-dx * l * .5 + .5) * 255; d[k + 1] = (-dy * l * .5 + .5) * 255; d[k + 2] = (l * .5 + .5) * 255; d[k + 3] = 255; }
  const t = new THREE.DataTexture(d, s, s); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
// Each player's own head shape, and the expression shapes they all share
// torn: points that knit() put in one place, which have to stay there
function heads(F, pos, nor, uv, idx, nh, end, torn, joins, detail) {
  const vid = unpack(F.vid, ['uint16']), n = F.n, dq = (s, k) => { const a = unpack(s, ['int8']); return k.map((q, i) => { const r = new Float32Array(n * 3); for (let j = 0; j < n * 3; j++) r[j] = a[i * n * 3 + j] * q; return r; }); }, bite = teeth(idx, end, uv, vid, pos), mouth = lips(idx, end, uv, vid, pos), E = firm(soften(dq(F.E, F.se), F.names, vid, pos), F.names, bite), D = dq(F.I, F.si), nth = new Map(Array.from(vid, (v, i) => [v, i]));
  for (const l of torn) { const o = l.map(v => nth.get(v)).filter(i => i !== undefined); for (const d of [...E, ...D]) for (let q = 0; q < 3; q++) { const m = o.reduce((t, i) => t + d[i * 3 + q], 0) / o.length; for (const i of o) d[i * 3 + q] = m; } }
  const blink = E[F.names.indexOf('blink')], arch = WOMEN ? new Float32Array(n * 3) : null;
  if (arch) archLids([...D, arch], blink, vid, pos);
  // A smile has to carry the middle of each split edge with it.
  for (const { a, mid, b, t } of joins) for (const d of E) for (let q = 0; q < 3; q++) {
    d[3 * nth.get(mid) + q] = (1 - t) * d[3 * nth.get(a) + q] + t * d[3 * nth.get(b) + q];
  }
  const key = new Map(), weld = new Int32Array(nh); for (let i = 0; i < nh; i++) { const k = [0, 1, 2].map(q => Math.round(pos[i * 3 + q] * 2e4)).join(); if (!key.has(k)) key.set(k, i); weld[i] = key.get(k); } const T = idx.slice(0, end);
  const norms = P => { const N = new Float32Array(nh * 3); for (let i = 0; i < T.length; i += 3) { const a = T[i] * 3, b = T[i + 1] * 3, c = T[i + 2] * 3, x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], u = P[c] - P[a], v = P[c + 1] - P[a + 1], w = P[c + 2] - P[a + 2], X = y * w - z * v, Y = z * u - x * w, Z = x * v - y * u; for (let q = 0; q < 3; q++) { const o = weld[T[i + q]] * 3; N[o] += X; N[o + 1] += Y; N[o + 2] += Z; } }
    for (let i = 0; i < nh; i++) { const o = i * 3, w = weld[i] * 3; if (w === o) { const l = 1 / Math.max(1e-12, Math.hypot(N[o], N[o + 1], N[o + 2])); N[o] *= l; N[o + 1] *= l; N[o + 2] *= l; } else { N[o] = N[w]; N[o + 1] = N[w + 1]; N[o + 2] = N[w + 2]; } } return N; };
  const add = (d, base = pos) => { const P = base.slice(); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) P[vid[i] * 3 + k] += d[i * 3 + k]; return P; }, N0 = norms(pos), W = Math.max(2048, Math.ceil((nh + (detail?.parents.length || 0)) / 3)), rows = E.length * 6, X = new Float32Array(W * rows * 4);
  // Calculate the normal change from the open lid. Applying the longer
  // blink to the old neutral head takes the rim through the lower lid.
  const open = arch ? add(arch) : pos, openNormals = arch ? norms(open) : N0;
  E.forEach((d, e) => { const N = norms(add(d, open)); for (let i = 0; i < n; i++) { const v = vid[i]; if (v >= nh) continue; const o = ((e * 6 + Math.floor(v / W)) * W + v % W) * 4, q = o + 3 * W * 4; for (let k = 0; k < 3; k++) { X[o + k] = d[i * 3 + k]; X[q + k] = N[v * 3 + k] - openNormals[v * 3 + k]; } } });
  // Pack the added points directly after the original head in each
  // expression, skipping the body vertices between them in the mesh.
  const packed = v => !detail || v < detail.first ? v : nh + v - detail.first;
  if (detail) detail.parents.forEach(([left, right], i) => {
    const a = packed(left), b = packed(right);
    for (let row = 0; row < rows; row += 3) {
      const base = row * W * 4;
      for (let k = 0; k < 3; k++) X[base + (nh + i) * 4 + k] =
        .5 * (X[base + a * 4 + k] + X[base + b * 4 + k]);
    }
  });
  // Soften normals at the fold under the jaw and chin. A sharp change
  // here catches the light like a second jawline in profile.
  const fold = new Map();
  for (let v = 0; v < nh; v++) {
    if (weld[v] !== v) continue;
    const x = Math.abs(pos[v * 3]), y = pos[v * 3 + 1], z = pos[v * 3 + 2];
    const jaw = sm(.030, .045, x) * sm(1.738, 1.756, y) * sm(1.822, 1.804, y) * sm(-.045, -.025, z) * sm(.085, .060, z);
    const chin = sm(1.774, 1.754, y) * sm(.035, .063, z) * sm(.114, .093, z);
    // Blend the light across the cheek below the socket, stopping short
    // of the lower lid, nostril and mouth, which need sharp contours.
    const cheek = WOMEN ? .62 * sm(.017, .032, x) * sm(.075, .062, x) *
      sm(1.794, 1.824, y) * sm(1.865, 1.855, y) * sm(.038, .077, z) : 0;
    // Carry a continuous reflection from the lateral brow to the
    // hairline. Keep the fine creases at the outer eye and ear.
    const temple = WOMEN ? .48 * sm(.041, .061, x) * sm(.021, .052, z)
      * sm(1.876, 1.896, y) * sm(1.949, 1.929, y) : 0;
    const k = Math.max(jaw, chin, cheek, temple);
    if (k > 0) fold.set(v, { k, by: new Set() });
  }
  for (let i = 0; i < T.length; i += 3) for (let q = 0; q < 3; q++) { const f = fold.get(weld[T[i + q]]); if (f) for (let o = 1; o < 3; o++) f.by.add(weld[T[i + (q + o) % 3]]); }
  const even = M => { for (let n = 0; n < 10; n++) { const next = []; for (const [v, { k, by }] of fold) { const s = [0, 0, 0]; for (const w of by) for (let q = 0; q < 3; q++) s[q] += M[w * 3 + q]; const l = 127 / Math.max(1e-6, Math.hypot(...s)); next.push([v, s.map((x, q) => M[v * 3 + q] + (x * l - M[v * 3 + q]) * k * .8)]); } for (const [v, s] of next) M.set(s.map(Math.round), v * 3); } for (let v = 0; v < nh; v++) if (weld[v] !== v && fold.has(weld[v])) for (let q = 0; q < 3; q++) M[v * 3 + q] = M[weld[v] * 3 + q]; return M; };
  const tex = new THREE.DataTexture(X, W, rows, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true; const memo = new Map(), at = Object.fromEntries(F.who.map((w, i) => [w, D[i]]));
  const smooth = WOMEN ? fairing(pos, N0, T, weld) : null;
  const conform = WOMEN ? registerHead(pos, nh) : null;
  // one man's head: the shape it was scanned with, then his own bones, then his face at rest, and then the skull all of that sits on. Returns its points and normals, how far the last step moved each point, and that step itself
  const shape = (L, man) => { const k = [L.head, L.h2, L.mix, man.age, ...L.who || [man.first, man.name]].join(); if (memo.has(k)) return memo.get(k); const a = at[L.head], b = at[L.h2], m = b && alike(L.head, L.h2) ? L.mix || 0 : 0, d = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) d[i] = (a ? a[i] * (1 - m) : 0) + (b ? b[i] * m : 0); const was = d.slice(); mould(d, vid, pos, bones(man), id => at[id], nh); const expression = bearing(man);
    rest(d, vid, pos, E, F.names, expression);
    level(d, was, bite);
    seal(d, mouth, vid, pos, E[F.names.indexOf('shut')], WOMEN ? expression.mouth : null);
    const P = add(d), frame = eased(skull(man), P, pos, vid, nh), way = bend(frame), off = new Float32Array(pos.length); for (let v = 0; v < pos.length / 3; v++) { const o = v * 3; if (P[o + 1] < 1.72) continue; const p = [P[o], P[o + 1], P[o + 2]]; way(p).forEach((x, q) => { off[o + q] = x - p[q]; P[o + q] = x; }); }
    conform?.(P, off, frame);
    smooth?.(P, off);
    for (const { a, mid, b, t } of joins) for (let q = 0; q < 3; q++) {
      const shift = v => P[3 * v + q] - pos[3 * v + q];
      const delta = (1 - t) * shift(a) + t * shift(b) - shift(mid);
      P[3 * mid + q] += delta;
      off[3 * mid + q] += delta;
    }
    const N = norms(P), M = new Int8Array(nor); for (let v = 0; v < nh; v++) { if (pos[v * 3 + 1] < 1.72) continue; const o = v * 3, x = nor[o] / 127 + N[o] - N0[o], y = nor[o + 1] / 127 + N[o + 1] - N0[o + 1], z = nor[o + 2] / 127 + N[o + 2] - N0[o + 2], l = 127 / Math.max(1e-6, Math.hypot(x, y, z)); M[o] = Math.round(clamp(x * l, -127, 127)); M[o + 1] = Math.round(clamp(y * l, -127, 127)); M[o + 2] = Math.round(clamp(z * l, -127, 127)); } const r = [P, even(M), off, way, WOMEN ? blinkFit(P, blink, nth) : null]; memo.set(k, r); if (memo.size > 26) memo.delete(memo.keys().next().value); return r; };
  return { tex, shape, tris: T, packed };
}
// The body carries on up inside the neck. What lies well within the head's edge is hidden the same way as skin under the uniform, or it pokes through.
function inNeck(P, ix, [a, b], end, edge, out) {
  const H = [...new Set(ix.subarray(0, end))].filter(v => P[v * 3 + 1] < 1.76), near = (x, y, z, l) => { let m = 1e9; for (const q of l) { const d = (q[0] - x) ** 2 + (q[1] - y) ** 2 + (q[2] - z) ** 2; if (d < m) m = d; } return Math.sqrt(m); }, neck = H.map(v => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]);
  for (const v of new Set(ix.subarray(a, b))) { const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2]; if (y < 1.5 || Math.abs(x) > .13) continue; const on = near(x, y, z, neck), rim = near(x, y, z, edge); out[v] = Math.max(out[v], sm(.007, .015, rim) * (1 - sm(.016, .024, on))); } return out;
}
// How far under the uniform each point of the body is: 0 in the open, 1 well inside. Covered skin is drawn in a little, so it never shows through cloth.
function covered(P, E, ix, gS) {
  const C = .03, grid = new Map(), key = (x, y, z) => x + ',' + y + ',' + z, c = v => [0, 1, 2].map(q => Math.floor(P[v * 3 + q] / C)), out = new Float32Array(P.length / 3); for (const g of [5, 6]) for (const v of new Set(ix.subarray(gS[g][0], gS[g][1]))) { const k = key(...c(v)); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(v); }
  for (const v of new Set(ix.subarray(gS[1][0], gS[1][1]))) {
    // Even the shortest socks cover the ankle through the entire roll.
    const y = P[v * 3 + 1];
    if (y < .18) { out[v] = sm(.18, .14, y); continue; }
    const [a, b, d] = c(v); let m = 1e9, w = -1, sum = 0, all = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) for (const q of grid.get(key(a + i, b + j, d + k)) || []) { const x = P[q * 3] - P[v * 3], y = P[q * 3 + 1] - P[v * 3 + 1], z = P[q * 3 + 2] - P[v * 3 + 2], l = x * x + y * y + z * z, near = 1 / (l + 2e-5) ** 2; sum += near * E[q]; all += near; if (l < m) { m = l; w = q; } } if (w >= 0 && m < .028 * .028) out[v] = P[v * 3 + 1] > 1.05 && Math.abs(P[v * 3]) > .15 ? sm(-.004, .030, sum / all / 255 * .08) * sm(.028, .020, Math.sqrt(m)) /* the skin is much finer than the shirt there, so it goes under gently and by all the points around it, or it would be full of dents */ : sm(.006, .020, E[w] / 255 * .08); } return out;
}
// The colour that takes the body's skin to the head's at the join. Returns a function of the place round the neck (a number from ROUND in fit.js), the man's face picture, whether he is pale, and the two tints
function necks(P, uv, ix, gS, edge, tx) {
  const S = 512, read = im => { const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, S, S); return g.getImageData(0, 0, S, S).data; }, near = v => { let m = 1e9; for (const q of edge) m = Math.min(m, (q[0] - P[v * 3]) ** 2 + (q[1] - P[v * 3 + 1]) ** 2 + (q[2] - P[v * 3 + 2]) ** 2); return m; };
  const pick = ([a, b], far) => { const l = [...new Set(ix.subarray(a, b))].filter(v => P[v * 3 + 1] > 1.5 && P[v * 3 + 1] < 1.78 && near(v) < far * far); return ROUND.map((r, i) => l.filter(v => { const d = around(P[v * 3], P[v * 3 + 2]) - r; return Math.abs(d) < .44 || i === ROUND.length - 1 && d > 0; })); }, H = pick(gS[0], .012), B = pick(gS[1], .016);
  const look = (d, l) => l.map(v => { const w = x => ((x % 1) + 1) % 1, i = (Math.min(S - 1, Math.floor(w(1 - uv[v * 2 + 1]) * S)) * S + Math.min(S - 1, Math.floor(w(uv[v * 2]) * S))) * 4; return [0, 1, 2].map(k => fromSRGB(d[i + k] / 255)); }), body = [tx.body_color, tx.body_light].map(t => { const d = read(t.image); return B.map(l => look(d, l)); }), memo = new WeakMap();
  return (place, im, pale, headTone, bodyTone) => { if (!memo.has(im)) { const d = read(im); memo.set(im, H.map(l => look(d, l))); } const a = memo.get(im)[place], b = body[pale ? 1 : 0][place]; return a.length && b.length ? match(a, b, headTone, bodyTone) : [1, 1, 1]; };
}
// how light the skin of the cheeks is in the picture of a head: 1 is white
const glows = new WeakMap(), glow = im => {
  if (!glows.has(im)) { const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, S, S); let l = 0; for (const u of [.374, .6235]) { const d = g.getImageData(Math.round(u * S) - 2, Math.round((1 - .668) * S) - 2, 5, 5).data; for (let i = 0; i < d.length; i += 4) l += (fromSRGB(d[i] / 255) * .3 + fromSRGB(d[i + 1] / 255) * .5 + fromSRGB(d[i + 2] / 255) * .2) / 50; } glows.set(im, l); }
  return glows.get(im);
};
// which way the hair in the picture of a head lies
const ways = new WeakMap(), lines = im => { if (!ways.has(im)) { const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, S, S); ways.set(im, grain(g.getImageData(0, 0, S, S).data, S)); } return ways.get(im); };
// Returns a function that makes one more model. face(id): a loaded face picture. lend(ids): the close-ups of others whose features he has, or a promise of them. bench: a man who sits, with warm-ups to wear and a lighter mesh for when he is far off
export function playerMaker(scene, pack, tx, U0, zc, press, smallScreen) {
  const HEAD = new THREE.Sphere(V(0, 1.88, 0), .5); // room for anybody's head and hair, where they are on the model at rest
  const G = pack.geo, M = G.meta, D = {}; for (const k in G.data) { D[k] = unpack(G.data[k], G.shape[k]); G.data[k] = null; } const dq = n => { const a = D[n], [o, s] = M[n], r = new Float32Array(a.length); for (let i = 0; i < a.length; i++) r[i] = o + a[i] / 65535 * s; return r; };
  let PO = dq('pos'); const torn = knit(PO, D.nor, D.idx, [0, M.groups[0]]), gaps = fillGaps(PO, D.nor, D.idx, [0, M.groups[0]], 1.6, 1.93), whole = new D.idx.constructor(D.idx.length + gaps.length); whole.set(D.idx.subarray(0, M.groups[0])); whole.set(gaps, M.groups[0]); whole.set(D.idx.subarray(M.groups[0]), M.groups[0] + gaps.length); D.idx = whole; const groups = M.groups.map((n, i) => i ? n : n + gaps.length);
  if (WOMEN) triangulateCheeks(PO, D.idx, groups[0], gaps);
  carve(PO, D.nor);
  shoulders(PO, D.nor);
  const geo = new THREE.BufferGeometry(), at = (n, a, k, nm) => geo.setAttribute(n, new THREE.BufferAttribute(a, k, nm)); at('position', PO, 3); at('normal', D.nor, 3, true); at('uv', dq('uv'), 2); at('skinIndex', D.si, 4); at('skinWeight', D.sw, 4, true); at('aAO', D.ao, 1, true); at('aEdge', D.edge, 1, true); geo.setIndex(new THREE.BufferAttribute(D.idx, 1)); let g0 = 0; groups.forEach((n, i) => { geo.addGroup(g0, n, i); g0 += n; });
  const gS = [], stretches = () => groups.reduce((o, n, i) => { gS[i] = [o, o + n]; return o + n; }, 0); let ix = geo.index.array; stretches();
  hem(PO, D.nor, ix, gS[6]);
  const halves = ringed(PO, ix, gS[0]), joins = joined(PO, ix, gS[0], gS[1]), edge = tuck(PO, D.nor, ix, gS[0][1]); beneath(PO, ix, gS[0], joins); steadyNeck(PO, D.si, D.sw, ix, [gS[0], gS[1]]); settle(PO, D.nor, D.si, D.sw, ix, [gS[0], gS[1]], gS[5], D.edge); evenArmholes(PO, D.nor, D.si, D.sw, ix, gS[5]); freeArmholes(PO, D.si, D.sw, ix, gS[5], pack.bones); holdArmpits(PO, D.si, D.sw, ix, gS[1], gS[5], pack.bones); fitWaist(PO, D.si, D.sw, ix, gS[5], gS[6]); lighten(D.ao, ix, gS[6]);
  D.ao.set(openShade(PO, D.ao, ix, gS[1], covered(PO, D.edge, ix, gS))); // before the arms are made finer, or the black under the shirt is spread out over them
  let detail, regular, firstSplit;
  { const limbs = finest({ pos: PO, nor: D.nor, uv: geo.attributes.uv.array, si: D.si, sw: D.sw, more: [D.ao, D.edge] }, ix, ...gS[1], LIMBS, FINE, 1);
    if (smallScreen) {
      const sizes = groups.slice();
      sizes[1] += limbs.firstIndex.length - ix.length;
      firstSplit = { ix: limbs.firstIndex, groups: sizes };
    }
    const hands = refineHands(limbs, gS[1][0], gS[1][1] + limbs.added, pack);
    groups[1] += limbs.added + hands.added;
    regular = { ix: hands.ix, groups: groups.slice() };
    detail = refinePlayer(hands, groups);
    groups.splice(0, groups.length, ...detail.groups);
    const f = detail.mesh;
    PO = f.pos; ix = f.ix; Object.assign(D, { nor: f.nor, si: f.si, sw: f.sw, ao: f.more[0], edge: f.more[1] }); stretches(); at('position', PO, 3); at('normal', D.nor, 3, true); at('uv', f.uv, 2); at('skinIndex', D.si, 4); at('skinWeight', D.sw, 4, true); at('aAO', D.ao, 1, true); at('aEdge', D.edge, 1, true); geo.setIndex(new THREE.BufferAttribute(ix, 1)); geo.clearGroups(); groups.forEach((n, i) => geo.addGroup(gS[i][0], n, i)); }
  // The stock sock ends inside the mid-top. Extend it below the low
  // collar too, without moving the cuff or the skin of the ankle.
  for (const v of new Set(ix.subarray(...gS[4]))) {
    const y = v * 3 + 1;
    PO[y] -= .034 * sm(.17, .115, PO[y]);
    const tuck = .004 * sm(.115, .085, PO[y]) / 127;
    PO[y - 1] -= D.nor[y - 1] * tuck;
    PO[y + 1] -= D.nor[y + 1] * tuck;
  }
  // A tangent frame from screen derivatives changes abruptly at every
  // triangle, especially on stretched skin and the creases in the kit.
  // Share the rest tangents across players and skin them with the bones.
  geo.computeTangents();
  at('aSupport', support(PO, D.nor, D.si, D.sw, ix, gS[1], pack.bones, pack.H), 3);
  const loose = new Slack(PO, ix, gS[5]), pair = new Shorts(PO, ix, gS[6], pack.H), flesh = new Flesh(PO, D.si, D.sw, ix, gS, pack.bones, pack.H); at('aPump', flesh.pump.d, 3); at('aPumpN', flesh.pump.turn, 3); at('aFlex', flesh.flex.d, 3); at('aFlexN', flesh.flex.turn, 3); const under = covered(PO, D.edge, ix, gS); at('aUn', inNeck(PO, ix, gS[1], gS[0][1], edge, under), 1); at('aJoin', neckline(PO, ix, gS[1], edge), 1, true); const neck = necks(PO, geo.attributes.uv.array, ix, gS, edge, tx);
  const panel = pair.fitLegs(D.si, D.sw, pack.bones);
  const cloth = new ClothRig(PO, D.si, D.sw, ix, gS[5], gS[6], pack.H, panel); at('aCl', cloth.attr, 4); let nh = 0; for (let i = 0; i < regular.groups[0]; i++) nh = Math.max(nh, regular.ix[i] + 1); const HD = heads(pack.faces, PO, D.nor, geo.attributes.uv.array, regular.ix, nh, regular.groups[0], torn, WOMEN ? cheekJoins(PO, gaps) : [], detail), roots = lashRoots(PO, nh), balls = eyeballs(PO, ix, gS[3]), wr = creases(), depth = patchDepth(new THREE.MeshDepthMaterial({ side: THREE.DoubleSide, colorWrite: false }), pack.bones.length * 4 + 4); // only its depths are read
 
  const flat = new THREE.DataTexture(new Uint8Array([78, 78, 78, 255]), 1, 1); flat.needsUpdate = true; const wv = weave(), nb = pack.bones.length, NM = nb + EXTRA + 1; // last matrix holds ball, hands and joint loads
  const terry = loops(); terry.repeat.set(6, 1);
  const rib = strip(256, 4, g => { for (let x = 0; x < 256; x++) { g.fillStyle = `rgb(${128 + Math.sin(x / 256 * Math.PI * 64) * 70},128,235)`; g.fillRect(x, 0, 1, 4); } }); rib.repeat.set(2, 1);
  tx.shoe_color.repeat.set(2048 / 448, 2048 / 768); tx.shoe_color.offset.set(-1216 / 448, 0); tx.shoe_normal.repeat.copy(tx.shoe_color.repeat); tx.shoe_normal.offset.copy(tx.shoe_color.offset);
  const measure = tension(pack.bones);
  const q0 = { value: V(0, 0, 0) }, u = (o = {}) => ({ ...U0.led, uClay: U0.uClay, uAO: U0.uAO, uRim: U0.uRim, uFace: U0.uFace, uWet: { value: 0 }, uSeat: q0, uCut: { value: 0 }, uSpec: { value: flat }, uTone: { value: V(1, 1, 1) }, uFat: { value: 0 }, uHang: { value: new THREE.Vector4() }, uLay: { value: V(0, 0, 0) }, CL0: nb * 4 + 4, tWr: { value: wr }, tEx: { value: HD.tex }, uExGap: { value: detail ? detail.first - nh : 0 }, uEx, uTrW: { value: .0135 }, uTr: { value: V(.0027, .107, .125) }, uPi: { value: V(.85, .107, .0144) }, ...o }), N = (t, s) => ({ normalMap: t, normalScale: new THREE.Vector2(s, s) });
  const uEx = { value: 11 }, v2 = () => new THREE.Vector2(9, 9.01), OFF = [9, 9.01];
  let light = null, warm = null, drawn = null; // drawn: all the triangles, in the order they are drawn in
  const lighter = () => light || (light = [[.014, .013, .02, .02, .022, .02, .022], [.020, .024, .036, .03, .034, .036, .036]].map(c => coarsen(PO, geo.attributes.uv.array, regular.ix, regular.groups, c)));
  // The triangles of a mesh in the order they are drawn in, and which of them each material has. What throws its shadow from the inside, the skin and the eyes, comes first, so that render/casting.js can draw its shadow in one go, and that of the shoes and the cloth in another.
  const ROW = [0, 1, 3, 2, 4, 5, 6], lay = (ix, sizes) => { const out = new ix.constructor(ix.length), from = sizes.map((_, k) => sizes.slice(0, k).reduce((a, b) => a + b, 0)), parts = []; let o = 0; for (const k of ROW) { out.set(ix.subarray(from[k], from[k] + sizes[k]), o); parts.push([o, sizes[k], k]); o += sizes[k]; } return { attr: new THREE.BufferAttribute(reuse(out, ROW.map(k => sizes[k])), 1), parts }; }, fill = (g, { attr, parts }) => { g.setIndex(attr); for (const p of parts) g.addGroup(...p); };
  const close = lay(ix, groups), wide = firstSplit && lay(firstSplit.ix, firstSplit.groups);
  return (getFace, bench, borrow) => {
    const G1 = new THREE.BufferGeometry(); for (const n in geo.attributes) G1.setAttribute(n, geo.attributes[n]); fill(G1, drawn || (drawn = lay(regular.ix, regular.groups))); const aP = new THREE.BufferAttribute(new Float32Array(PO), 3), aN = new THREE.BufferAttribute(new Int8Array(D.nor), 3, true), aO = new THREE.BufferAttribute(new Uint8Array(D.ao), 1, true); G1.setAttribute('position', aP); G1.setAttribute('normal', aN); G1.setAttribute('aAO', aO); const aS = new THREE.BufferAttribute(new Float32Array(PO.length), 3); G1.setAttribute('aSkull', aS);
    // every value that changes with the man or the club
    const q = { arm: { value: [v2(), v2()] }, armC: { value: [V(1, 1, 1), V(1, 1, 1)] }, leg: { value: [v2(), v2()] }, legC: { value: [V(1, 1, 1), V(1, 1, 1)] }, band: { value: 0 }, bandC: { value: V(1, 1, 1) }, hT: { value: V(1, 1, 1) }, bT: { value: V(1, 1, 1) }, join: { value: ROUND.map(() => V(1, 1, 1)) }, s1: { value: V(1, 1, 1) }, s2: { value: V(1, 1, 1) }, s3: { value: V(1, 1, 1) }, s4: { value: V(1, 1, 1) }, make: { value: new THREE.Vector4() }, sock: { value: .382 }, wet: perspiration(), seat: { value: V(0, 0, 0) }, tr: { value: V(0, 0, 0) }, pi: { value: V(1, 1, 1) }, hang: { value: new THREE.Vector4() }, lay: { value: V(0, 0, 0) }, dye: { value: new THREE.Vector4() }, ink: { value: new THREE.Vector4(1, 1, 0, 0) }, gold: { value: .65 }, cut: { value: new THREE.Vector4() }, edge: { value: new THREE.Vector4(1.95, 0, 0, 1) }, wave: { value: V(0, 0, 0) }, bare: { value: V(1, 1, 1) }, bare2: { value: [0, 1, 2, 3, 4].map(() => V(0, 0, 0)) }, tat: { value: flat }, tatK: { value: 0 }, close: { value: 0 }, near: { value: flat }, relief: { value: flat }, iris: { value: V(1, 1, 1) }, ring: { value: V(1, 1, 1) }, eye: { value: new THREE.Vector4(1, .38, 0, 0) }, inset: { value: .30 }, young: { value: 0 }, fine: { value: 0 } }; // fine: 1 for the finer skin, eyes and hairline, which need the close-ups
    const closure = { value: v2() };
    const uComplexion = { value: 0 }, uContour = { value: 0 };
    const uFlexion = { value: new Float32Array(4) };
    const feet = { uMake: q.make, uS1: q.s1, uS2: q.s2, uS3: q.s3, uS4: q.s4 }, skin = (kind, map, nm, ns, t) => { const m = patchSurface(new THREE.MeshPhysicalMaterial({ map, ...N(nm, ns), roughness: .49, specularIntensity: 1, envMapIntensity: 1.3 }), kind, u({ uEx, uClosure: closure, uFlexion, uSock: q.sock, uArm: q.arm, uArmC: q.armC, uLeg: q.leg, uLegC: q.legC, uBand: q.band, uBandC: q.bandC, uWet: q.wet, uHeat: q.wet.response, uSeat: q.seat, uJoin: q.join, uTone: t, uFine: q.fine, uYoung: q.young, uClose: q.close, tNear: q.near, tRelief: q.relief, uDye: q.dye, uInk: q.ink, uGold: q.gold, uTrim: q.cut, uEdge: q.edge, uWave: q.wave, uBare: q.bare, uBare2: q.bare2, tTat: q.tat, uTat: q.tatK, uComplexion, uContour, uGive: U0.uGive, uCourtFill: U0.uCourtFill, uBanks: U0.uBanks, uBoards: U0.uBoards })); m.defines.SKIN = 1; return m; };
    const shoe = new THREE.MeshStandardMaterial({ map: tx.shoe_color, ...N(tx.shoe_normal, .9), roughness: .5, side: THREE.DoubleSide }), cl = cut => patchSurface(early(new THREE.MeshStandardMaterial({ map: flat, normalMap: wv, normalScale: new THREE.Vector2(.38, .38), roughness: .74, side: THREE.DoubleSide, envMapIntensity: .95 })), 'uniform', u({ uCut: { value: cut }, uWet: q.wet, uSeat: q.seat, uTr: q.tr, uPi: q.pi, uHang: q.hang, uLay: q.lay }));
    const mats = [skin('head', flat, tx.head_normal, .75, q.hT), skin('skin', tx.body_color, tx.body_normal, 1.1, q.bT), patchSurface(shoe, 'shoe', u({ ...feet, uFlexion })), patchSurface(new THREE.MeshPhysicalMaterial({ map: flat, roughness: .06, specularIntensity: .5, color: 0xb9b9b9, envMapIntensity: .5, clearcoat: 0 }), 'eye', u({ uIris: q.iris, uRing: q.ring, uEye: q.eye, uInset: q.inset, uFine: q.fine })), patchSurface(new THREE.MeshStandardMaterial({ map: flat, normalMap: rib, normalScale: new THREE.Vector2(.5, .5), roughness: .92, side: THREE.DoubleSide }), 'cloth', u({ uCut: q.sock, uFlexion, ...feet })), cl(-.115), cl(0)]; ['head', 'skin', 'shoe', 'eye', 'sock'].forEach((k, i) => kind(mats[i], k));
    const sk = new THREE.Skeleton(Array.from({ length: NM }, () => new THREE.Bone())); poseTexture(sk, nb); const mesh = new THREE.SkinnedMesh(G1, mats); mesh.bindMode = 'detached'; mesh.bind(sk, new THREE.Matrix4()); mesh.boundingSphere = new THREE.Sphere(); mesh.castShadow = mesh.receiveShadow = true; mesh.customDepthMaterial = depth; mesh.position.z = zc; scene.add(mesh); mesh.updateMatrixWorld();
    const hm = new THREE.Mesh(new THREE.InstancedBufferGeometry(), new THREE.MeshBasicMaterial()); hm.boundingSphere = HEAD; hm.matrixAutoUpdate = hm.matrixWorldAutoUpdate = false; hm.receiveShadow = true; hm.visible = false; scene.add(hm); const hu = new THREE.Mesh(new THREE.InstancedBufferGeometry(), new THREE.MeshBasicMaterial()); hu.boundingSphere = HEAD; hu.matrixAutoUpdate = hu.matrixWorldAutoUpdate = false; hu.matrixWorld = hm.matrixWorld; hu.receiveShadow = true; hm.add(hu); /* the inside of the hair: goes wherever hm does */ const hs = new THREE.Mesh(new THREE.InstancedBufferGeometry(), new THREE.MeshBasicMaterial()); hs.boundingSphere = HEAD; hs.matrixAutoUpdate = hs.matrixWorldAutoUpdate = hs.visible = false; hs.matrixWorld = hm.matrixWorld; hs.receiveShadow = true; hm.add(hs); let grow = null; const count = { value: 0 }, pixel = { value: .001 }, near = { value: 0 }; /* single hairs, in close-ups. grow: makes them, the first time the camera is near */ const G = [G1]; let wu = null; if (bench) { for (const c of lighter()) { const g = new THREE.BufferGeometry(); for (const n in G1.attributes) g.setAttribute(n, G1.attributes[n]); fill(g, c.laid || (c.laid = lay(c.index, c.groups))); G.push(g); } warm = warm || new Warmups(PO, geo.attributes.uv.array, ix, gS, U0, wr); wu = warm.fit(G1, sk, mesh.boundingSphere); wu.group.position.z = zc; scene.add(wu.group); } const lash = buildLashes(roots, HD.tex, sk.boneMatrices.subarray(nb * 16, nb * 16 + 11), balls, closure, uContour); lash.boundingSphere = HEAD; scene.add(lash);
    const band = new THREE.Mesh(new THREE.BufferGeometry(), kind(patchBand(new THREE.MeshStandardMaterial({ normalMap: terry, normalScale: new THREE.Vector2(.55, .55), roughness: .95, envMapIntensity: .9 }), { uClay: U0.uClay, uRim: U0.uRim, uFace: U0.uFace }), 'band')); band.boundingSphere = HEAD; band.matrixAutoUpdate = band.matrixWorldAutoUpdate = band.visible = false; band.receiveShadow = true; scene.add(band);
    const bm = sk.boneMatrices, load = bm.subarray(NM * 16 - 4, NM * 16), hb = pack.bones.indexOf('Head') * 16, hv = V(0, 0, 0), ho = V(0, 0, 0), bend = V(0, 0, 0), bv = V(0, 0, 0), m3 = new THREE.Matrix3(), own = [], regularSheet = smallScreen || bench ? null : press.sheet(); let featuredSheet, full = 0, uh = null, give = 0;
    let beard = null, growBeard = null;
    const set = (v, c) => v.set(c[0], c[1], c[2]), S = { mesh, hair: hm, tail: null, lash, band, mats, sk, bm, cl: cloth.state(), cloth, x0: nb * 16, mood: 1, brawn: 1, key: '',
      // put a man and a uniform on this model; his face texture must already be loaded
      dress(pl, team, kit, scan = null) {
        const phone = smallScreen && !scan, face = scan ? scan.get : getFace, lend = scan ? scan.lend : borrow;
        const id = [pl.key, pl.rev, pl.age, team.id, team.rev, kit, !!scan].join(); if (S.key === id) return; S.key = id;
        if (!scan && featuredSheet) {
          featuredSheet.bumps.dispose();
          featuredSheet.colors.dispose();
          featuredSheet = null;
        }
        const sheet = scan ? (featuredSheet ??= press.sheet()) : regularSheet;
        const L = pl.look, T = pack.faces.tones[L.head], pale = !!T[0], pics = face(L.head), map = pics.map, [P, M, off, way, extra] = HD.shape(L, pl), K = team.kits[kit], light = glow(map.image), t = undertone(pl, pale).map(x => x * L.tint * deepest(light * L.tint)); S.mood = L.mood; S.pl = pl;
        // Meter both skin materials from the same patches of the
        // base scan. Changing to the close map must not change exposure.
        uComplexion.value = sm(.078, .29, light * L.tint);
        uContour.value = usesContour(pl) ? 1 : 0;
        if (extra) closure.value.set(...extra);
        aP.array.set(P); aN.array.set(M); aO.array.set(D.ao); { const d = drape(pl); pair.apply(aP.array, aN.array, aO.array, d); q.hang.value.set(...d.hang); set(q.lay.value, d.lay); } loose.apply(aP.array, aN.array, billow(pl), aO.array); flesh.apply(aP.array, aN.array, L.b); S.brawn = brawn(L.b); agree(aN.array, halves); meet(aN.array, joins); aS.array.set(off); fitHead(detail, aP.array, aN.array, aS.array, !bench && pics.relief?.image); aP.needsUpdate = aN.needsUpdate = aO.needsUpdate = aS.needsUpdate = true; const home = aP.array.map((x, i) => x - aS.array[i]); mats[1].normalScale.setScalar(1.1 * L.b.cut); lash.fit(aP.array, L.hair ? L.hair[2] : [.02, .015, .012]); mats[0].map = mats[3].map = map; q.close.value = pics.near ? 1 : 0; q.fine.value = q.close.value; q.young.value = 1 - age(pl); { const paint = lent => { const his = press.press(sheet, pics, pl, pale, lent); q.near.value = his.near; q.relief.value = his.relief; }; q.near.value = q.relief.value = flat; S.ready = null; if (pics.near) { const l = lend ? lend(kin(pl)) : null; paint(Array.isArray(l) ? l : null); if (l && !Array.isArray(l)) { const wait = S.ready = l.then(m => { if (S.key === id && face(L.head) === pics) paint(m); }, e => { console.warn(e); }).then(() => { if (S.ready === wait) S.ready = null; }); } } } /* until the others' pictures are there he makes do with his own features */ { const e = iris(pl, T[0] && T[1] > .65 && !DARK_EYES.has(L.head)); set(q.iris.value, e.color); set(q.ring.value, e.ring); q.eye.value.set(e.size, e.pupil, e.red, e.seed); q.inset.value = e.inset ?? .30; } mats[1].map = pale ? tx.body_light : tx.body_color; for (const m of [mats[0], mats[1]]) { m.specularIntensity = pale ? .8 : 1; m.envMapIntensity = pale ? 1.05 : 1.3; }
        set(q.hT.value, t); set(q.bT.value, T.slice(1).map((x, i) => x * (pale ? 1 : .74) * t[i])); for (const [a, c, w] of [[q.arm, q.armC, L.arm], [q.leg, q.legC, L.leg]]) for (let i = 0; i < 2; i++) { const e = w && w[i]; a.value[i].set(...(e ? e : OFF)); if (e) set(c.value[i], e[2]); }
        q.join.value.forEach((v, i) => set(v, neck(i, map.image, pale, t, q.bT.value.toArray())));
        q.band.value = L.band ? 1 : 0; if (L.band) { set(q.bandC.value, L.band); const g = ring(home, HD.tris, way); band.geometry.dispose(); band.geometry = new THREE.BufferGeometry(); for (const [n, a, k] of [['position', g.pos, 3], ['normal', g.nor, 3], ['uv', g.uv, 2]]) band.geometry.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); band.geometry.setIndex(g.ix); band.material.color.setRGB(...L.band); } const kicks = shoes(pl), tall = kicks.cut === 2 ? Math.max(L.sock, .27) : L.sock; [q.s1, q.s2, q.s3, q.s4].forEach((c, i) => set(c.value, kicks.colors[i])); q.make.value.set(kicks.cut, kicks.panel, kicks.sole, kicks.finish); q.sock.value = tall; set(q.tr.value, lin(K[1]).map(x => x * .92)); set(q.pi.value, lin(K[2]).map(x => x * .92));
        for (const o of own.splice(0)) o.dispose(); const tex = c => { const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; x.wrapS = x.wrapT = THREE.RepeatWrapping; own.push(x); return x; }; mats[5].map = tex(shirt(team, kit, pl.name, pl.num, bench ? .5 : phone ? 1 : 1.5)); mats[6].map = tex(shorts(team, kit, pl.num)); const sc = document.createElement('canvas'); sc.width = 8; sc.height = 256; { const g = sc.getContext('2d'), wh = kit === 'home' || lum(K[0]) > .25; g.fillStyle = wh ? '#eeeeea' : lum(K[0]) < .02 ? '#15161b' : K[0]; g.fillRect(0, 0, 8, 256); const y = h => 256 - 256 * h; g.fillStyle = wh ? K[3] : K[3]; g.fillRect(0, y(.905), 8, 13); g.fillStyle = K[2]; g.fillRect(0, y(.845), 8, 6); } mats[4].map = tex(sc);
        { const his = tattoos(pl); q.tatK.value = his ? his.ink : 0; q.tat.value = flat; if (his) { const s = ink(his, bench || phone ? .5 : 1), x = q.tat.value = new THREE.DataTexture(s.data, s.w, s.h, THREE.RedFormat); x.generateMipmaps = true; x.minFilter = THREE.LinearMipmapLinearFilter; x.magFilter = THREE.LinearFilter; x.anisotropy = 8; x.unpackAlignment = 1; x.needsUpdate = true; own.push(x); } }
        if (beard) {
          lash.remove(beard);
          beard.geometry.dispose();
          beard.material.dispose();
          beard = null;
        }
        const swept = L.hair?.[0] === 'swept' && !phone && !bench ? likeness(pl)?.swept || { rough: .65, strands: 7200 } : null;
        // Like the scalp strands, only build individual hairs the first time
        // the camera is close enough to see them, even on a shaved head.
        growBeard = phone || bench || !pics.near ? null : () => {
          const hairs = stubble(pl, aP.array, aN.array, geo.attributes.uv.array, ix.subarray(0, groups[0]), grooming(pl));
          // Stubble follows the displaced surface, including the second
          // generation of vertices in the packed expression texture.
          hairs.tri = hairs.tri.map(HD.packed);
          beard = buildStubble(hairs, HD.tex, bm.subarray(S.x0, S.x0 + 11), pale && L.hair ? L.hair[2] : null);
          beard.boundingSphere = HEAD;
          beard.matrixAutoUpdate = beard.matrixWorldAutoUpdate = false;
          beard.matrixWorld = lash.matrixWorld;
          lash.add(beard);
          growBeard = null;
        };
        // hair
        if (WOMEN) {
          S.tail?.dispose();
          S.tail = null;
          bend.set(0, 0, 0); bv.set(0, 0, 0);
        }
        for (const h of [hm, hu, hs]) { h.geometry.dispose(); h.material.dispose(); } hs.visible = false; grow = null; hm.none = !L.hair; q.dye.value.set(0, 0, 0, 0); const trim = barber(pl), comb = L.hair?.[0] === 'crop' ? refinement(pl)?.comb || 0 : 0; q.cut.value.set(...(trim ? [trim.covered ? 2 : 1, trim.low, trim.span, trim.drop] : [0, 0, 1, 0])); if (trim) { q.edge.value.set(trim.line, trim.back, trim.round, trim.crisp); q.wave.value.set(trim.waves, trim.part, 0); } if (L.hair) { const [st, h, col] = L.hair, cut = CUTS[st], long = !trim && cut.core > 0, /* a mass of its own over the photograph: what shows beside it has to match */ hg = growHair(st, L.band && st === 'swept' ? h * .45 : h, home, aN.array, geo.attributes.uv.array, !phone && !bench && detail.scalp ? detail.scalp : HD.tris, map.image, q.fine.value, way, trim, comb, !!uContour.value && (st === 'swept' || st === 'braids')); full = cut.shells; uh = { uNear: near, uClay: U0.uClay, uRim: U0.uRim, uFace: U0.uFace, uCol: { value: V(...col) }, uScalp: { value: V(...hg.brow).multiply(q.hT.value) }, uShells: { value: full }, uCore: { value: cut.core }, uBend: { value: V(0, 0, 0) }, tHead: { value: map }, uSkin: { value: hg.skin }, uFair: { value: hg.fair }, uBleach: { value: lum3(col) > .15 && hg.fair < .5 ? 1 : 0 }, uDark: { value: (long ? 0 : 1 - hg.fair) * sm(2, 5, lum3(col) / hg.paint) }, uBand: q.band, uTone: q.hT, uDye: q.dye, uInk: q.ink, uGold: q.gold, uTrim: q.cut, uEdge: q.edge, uWave: q.wave, uBare: q.bare, uBare2: q.bare2, uClose: q.close, tNear: q.near, tRelief: q.relief }; q.dye.value.set(...col, long ? 1 : sm(.55, 1.5, Math.abs(Math.log(lum3(col) / hg.paint))) * (1 - .5 * hg.fair)); /* only when it isn't much like the photograph */ set(q.bare.value, hg.brow); hg.sides.forEach((c, i) => set(q.bare2.value[i], c)); q.wave.value.z = hg.off; if (!trim && !cut.core && st !== 'braids' && hg.paint > .8 * hg.skin) { hm.none = true; q.dye.value.w = 0; } /* a scalp with no hair in its photograph stays bare under a short cut */ q.gold.value = hg.gold; q.ink.value.set(hg.skin, hg.paint, hg.fair, trim ? +(lum3(col) > .15) : uh.uBleach.value); hm.geometry = hg; hm.cut = cut.type; hu.geometry = new THREE.InstancedBufferGeometry(); for (const n in hg.attributes) hu.geometry.setAttribute(n, hg.attributes[n]); hu.geometry.setIndex(hg.index); for (const h of [hm, hu]) h.material = kind(patchHair(new THREE.MeshStandardMaterial({ roughness: swept?.rough ?? cut.rough, envMapIntensity: .9, alphaToCoverage: true }), uh, cut.type, h === hu), h === hu ? 'inside' : 'hair'); layer(hg, hu.geometry, uh, full, cut.type);
          if (WOMEN) S.tail = tied(pl, hm, hg.root.pts, phone || bench, way);
          if (!phone && !bench && q.fine.value) { // the colour of each hair is that of the photograph where it grows, dyed like the rest
            // Long curls need the backing of a shell. Leave only the fine
            // clipped hair where the temple fades down to bare skin.
            const clipped = cut.type === 'twist' || cut.type === 'coil' ? .58 : .12;
            const grows = trim ? (u, p) => edgeAt(p, trim) > 0 && lengthAt(p, trim) > clipped : (u, p) => p[1] > 1.96 || p[2] < -.02 || lum3(hg.look(...u)) < (.62 + .5 * hg.fair) * hg.skin;
            const dye = q.dye.value, ink = q.ink.value, l0 = hg.paint, tone = (u, p) => { if (trim) return ink.w ? bleached(p, col) : col; const c = hg.look(...u), l = lum3(c), k = clamp(l, l0 * .72, l0 * (1.35 + .4 * hg.fair)) / Math.max(1e-4, l), raw = c.map((x, i) => Math.min(.75, x ** .93 * 1.08 * t[i]) * k), g = lum3(raw), was = raw.map((x, i) => x + (col[i] / lum3(col) * g * .7 + g * .3 - x) * .6 * hg.fair), a = dye.w * (ink.w ? sm(1.905, 1.945, p[1] - .10 * p[2]) : 1), f = .25 + .75 * clamp(l * k / l0, 0, 3.5) ** .6; return was.map((x, i) => x + (col[i] * f - x) * a); };
            hs.material = kind(patchStrands(new THREE.MeshStandardMaterial({ roughness: .6, envMapIntensity: .9 }), cut.type, { uClay: U0.uClay, uRim: U0.uRim, uFace: U0.uFace, uBend: uh.uBend, uPix: pixel, uNear: near, uCount: count }), 'inside'); hs.material.userData.strands = true;
            hs.geometry.dispose(); hs.geometry = buildStrands(cut.type, { a: [], b: [], c: [], up: [], tint: [], bend: [] }); // so that its shader can be made ready
            grow = () => { hs.geometry.dispose(); hs.geometry = buildStrands(cut.type, strands(cut.type, hg.root, lots(pl), { grain: cut.type === 'crop' ? lines(map.image) : null, tone, grows, band: L.band, wisps: swept ? refinement(pl)?.wisps : 0, count: swept ? Math.round(swept.strands * 1.6) : undefined, comb })); grow = null; };
          }
          give = .016 * (st === 'twist' || st === 'fro' ? 1 : .35); }
        S.cl.on = false; }, wet: q.wet, seat: q.seat.value, shells(k) { this.q = k; }, q: 1, warmups: wu, detail(k) { mesh.geometry = G[k]; wu.detail(k); mats[5].visible = !wu.shirt.visible; }, // warmups, detail (0 full, 1 less, 2 least): only for men on the bench
      place(dt, cam, fov, featured = false, pixelsPerMetre = Infinity) {
        if (mesh.visible) measure(bm, uFlexion.value, load);
        if (!bench && mesh.visible) {
          const range = hv.copy(mesh.boundingSphere.center).add(mesh.position).distanceTo(cam) * fov / 45;
          const near = featured || (!smallScreen || WOMEN && featuredSheet) && range < (G1.index === close.attr ? 5.5 : 5);
          // Leave a gap between thresholds so a pan cannot keep switching the limbs.
          const distant = wide && pixelsPerMetre < (G1.index === wide.attr ? 96 : 80);
          const target = near ? close : distant ? wide : drawn;
          if (G1.index !== target.attr) { G1.clearGroups(); fill(G1, target); }
        }
        hm.visible = mesh.visible && !hm.none; lash.visible = false; band.visible = mesh.visible && q.band.value > 0; if (!mesh.visible) return; const e = hm.matrixWorld.elements; for (let i = 0; i < 16; i++) e[i] = bm[hb + i]; e[14] += zc; S.tail?.place(dt); const far = featured ? 0 : Math.hypot(e[12] - cam.x, e[13] + 1.8 - cam.y, e[14] - cam.z) * fov / 45; lash.visible = far < 4;
        if (growBeard && far < 2.3) growBeard();
        if (beard) {
          beard.visible = far < 2.3;
          beard.material.uniforms.uNear.value = sm(2.3, 1.4, far);
        }
        lash.matrixWorld.copy(hm.matrixWorld); band.matrixWorld.copy(hm.matrixWorld); if (!hm.visible) return; const n = Math.max(4, Math.round(full * this.q * (far < 2.5 ? 1 : far < 6 ? .5 : far < 11 ? .34 : .25))), hg = hm.geometry; { const k = hs.material.userData.strands ? sm(2.3, 1.7, far) : 0, bare = k === 1 && hm.cut === 'crop'; if (n !== uh.uShells.value || bare || near.value === 1) { layer(hg, hu.geometry, uh, n, hm.cut); if (bare) hg.instanceCount = hu.geometry.instanceCount = 0; } near.value = k; } for (const g of [hg, hu.geometry]) if (far * .5 < 4) g.setDrawRange(0, hg.fine); else g.setDrawRange(hg.fine, hg.coarse); hs.visible = near.value > 0; if (hs.visible) { if (grow) grow();
          // Keep the same roots across quality changes. Drawing a prefix
          // of the seeded scatter thins the whole cut evenly.
          hs.geometry.instanceCount = count.value = strandCount(hs.geometry.attributes.aA.count, this.q, far);
          pixel.value = Math.tan(fov * Math.PI / 360) / 450; } if (!(dt > 0)) return;
        hv.set(e[4] * 1.95 + e[12], e[5] * 1.95 + e[13], e[6] * 1.95 + e[14]); if (hv.distanceToSquared(ho) > .3) ho.copy(hv); const d = Math.min(dt, .05); for (const k of ['x', 'y', 'z']) { bv[k] = (bv[k] - (hv[k] - ho[k]) * 5 - bend[k] * 260 * d) * Math.exp(-14 * d); } bend.addScaledVector(bv, d).clampLength(0, give); ho.copy(hv); uh.uBend.value.copy(bend).applyMatrix3(m3.setFromMatrix4(hm.matrixWorld).transpose()); } };
    return S;
  };
}
