// Makes the uniform sit on the body, once, on the shared mesh: the shoulder straps lie on the skin, and the skin beside an edge isn't darkened by the cloth.
// Also matches the neck to the head, which has a picture of its own. Plain maths, no three.js.
import { clamp, sm } from '../math.js';
import { WOMEN } from '../mode.js';
const all = (ix, [a, b]) => [...new Set(ix.subarray(a, b))];

// The point of triangle a b c nearest to p, as how much of each corner it is
export function nearest(p, a, b, c) {
  const sub = (x, y) => [x[0] - y[0], x[1] - y[1], x[2] - y[2]], dot = (x, y) => x[0] * y[0] + x[1] * y[1] + x[2] * y[2], ab = sub(b, a), ac = sub(c, a), ap = sub(p, a), d1 = dot(ab, ap), d2 = dot(ac, ap); if (d1 <= 0 && d2 <= 0) return [1, 0, 0];
  const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return [0, 1, 0]; const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return [1 - v, v, 0]; }
  const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return [0, 0, 1]; const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return [1 - w, 0, w]; }
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + d5 - d6); return [0, 1 - w, w]; }
  const s = va + vb + vc || 1; return [va / s, vb / s, vc / s];
}

// The head's mesh has a few triangles missing on either side of the neck, and cracks before the ears and along the jaw where two rows of points don't quite meet. Returns the triangles that close every gap of up to `most` points between two heights, but for the eyes.
export function fillGaps(P, N, ix, [from, to], low = 1.6, high = 1.76, most = 8) {
  const id = new Map(), of = v => { const k = [0, 1, 2].map(q => Math.round(P[v * 3 + q] * 2e4)).join(); if (!id.has(k)) id.set(k, id.size); return id.get(k); }, E = new Map(), next = new Map(), out = [], done = new Set(), eye = v => P[v * 3 + 2] > .085 && P[v * 3 + 1] > 1.88;
  for (let i = from; i < to; i += 3) { const t = [ix[i], ix[i + 1], ix[i + 2]]; if (t.some(v => P[v * 3 + 1] < low || P[v * 3 + 1] > high)) { if (t.every(v => P[v * 3 + 1] < low - .05 || P[v * 3 + 1] > high + .05)) continue; } for (let q = 0; q < 3; q++) { const a = t[q], b = t[(q + 1) % 3]; E.set(of(a) + '_' + of(b), [a, b]); } }
  for (const [k, [a, b]] of E) { const [x, y] = k.split('_'); if (E.has(y + '_' + x) || eye(a) || [a, b].some(v => P[v * 3 + 1] < low || P[v * 3 + 1] > high)) continue; if (!next.has(+y)) next.set(+y, []); next.get(+y).push([+x, a]); } // the way round a gap is against the triangles beside it
  for (const start of next.keys()) {
    if (done.has(start)) continue; let paths = [[[start]]], ring = null; for (let n = 0; n < most && !ring; n++) { const more = []; for (const p of paths) for (const [y, v] of next.get(p[p.length - 1][0]) || []) { if (y === start) { if (p.length > 2) ring = [...p.slice(1).map(q => q[1]), v]; } else if (!p.some(q => q[0] === y)) more.push([...p, [y, v]]); } paths = more; }
    if (!ring) continue; const w = ring.map(of); if (w.some(x => done.has(x) && (next.get(x) || []).length < 2)) continue; w.forEach(x => done.add(x)); // a fan from whichever corner folds the least
    const fan = s => { const r = [...ring.slice(s), ...ring.slice(0, s)], t = []; let worst = 1; for (let i = 1; i < r.length - 1; i++) { t.push(r[0], r[i], r[i + 1]); const [a, b, c] = [r[0], r[i], r[i + 1]].map(v => v * 3), e = [0, 1, 2].map(k => P[b + k] - P[a + k]), f = [0, 1, 2].map(k => P[c + k] - P[a + k]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n) || 1; worst = Math.min(worst, n.reduce((s, x, k) => s + x / l * N[a + k] / 127, 0)); } return { t, worst }; };
    out.push(...ring.map((_, i) => fan(i)).sort((a, b) => b.worst - a.worst)[0].t);
  }
  return out;
}

// Across the forehead, above the eyebrows, the head's mesh is torn: two rows of points lie up to a millimetre apart, and light falls differently on either side. Puts each pair in one place, with one normal. Returns the pairs.
// The seams in front of the ears have uneven spacing along the jaw.
// Only join the two open edges, leaving the ear and the collar alone.
const cheekSeam = (P, i) => Math.abs(P[i]) > .045 && P[i + 1] > 1.76 && P[i + 1] < 1.92
  && P[i + 2] > .046 && P[i + 2] < .062;
export function knit(P, N, ix, [from, to]) {
  const id = new Map(), of = v => { const k = [0, 1, 2].map(q => Math.round(P[v * 3 + q] * 2e4)).join(); if (!id.has(k)) id.set(k, []); const l = id.get(k); if (!l.includes(v)) l.push(v); return k; }, here = v =>
    (P[v * 3 + 2] > .085 && P[v * 3 + 1] > 1.89 && P[v * 3 + 1] < 1.91)
    || (WOMEN && cheekSeam(P, v * 3)), E = new Map();
  for (let i = from; i < to; i += 3) for (let q = 0; q < 3; q++) { const a = ix[i + q], b = ix[i + (q + 1) % 3]; if (here(a) && here(b)) { const k = [of(a), of(b)]; if (k[0] !== k[1]) { k.sort(); const j = k.join('|'); E.set(j, [(E.get(j)?.[0] || 0) + 1, k]); } } }
  const rim = [...new Set([...E.values()].filter(e => e[0] === 1).flatMap(e => e[1]))], out = [], done = new Set(), far = (a, b) => Math.hypot(...[0, 1, 2].map(q => P[a * 3 + q] - P[b * 3 + q]));
  for (const a of rim) { if (done.has(a)) continue; let best = null, m = WOMEN && P[id.get(a)[0] * 3 + 1] < 1.80 ? .003 : .0011; for (const b of rim) { const l = b === a || done.has(b) ? 1 : far(id.get(a)[0], id.get(b)[0]); if (l < m) { m = l; best = b; } } if (!best) continue; done.add(a).add(best); const all = [...id.get(a), ...id.get(best)]; for (const F of [P, N]) for (let q = 0; q < 3; q++) { const v = (F[all[0] * 3 + q] + F[id.get(best)[0] * 3 + q]) / 2; for (const w of all) F[w * 3 + q] = v; } out.push(all); }
  return out;
}

// The point between two short edges needs the same motion as the
// opposite long edge. Its neutral position belongs to the scan.
export function cheekJoins(P, gaps) {
  const joins = [];
  for (let i = 0; i < gaps.length; i += 3) {
    const tri = [gaps[i], gaps[i + 1], gaps[i + 2]];
    if (!tri.every(v => cheekSeam(P, v * 3))) continue;
    const [a, mid, b] = tri.sort((a, b) => P[a * 3 + 1] - P[b * 3 + 1]);
    const diff = v => [0, 1, 2].map(q => P[v * 3 + q] - P[a * 3 + q]);
    const edge = diff(b), offset = diff(mid);
    if (edge[1] < .012) continue;
    const dot = x => x.reduce((s, v, q) => s + v * edge[q], 0);
    const t = dot(offset) / dot(edge);
    if (t > .1 && t < .9 && Math.hypot(...offset.map((x, q) => x - t * edge[q])) < .0004)
      joins.push({ a, mid, b, t });
  }
  return joins;
}

// Replace each narrow filler and the triangle across its long edge
// with a pair sharing the other diagonal. Otherwise the subdivision
// bows the long side away from the cheek when the jaw turns.
export function triangulateCheeks(P, ix, end, gaps) {
  const same = (a, b) => a === b || (P[3*a] === P[3*b] &&
    P[3*a+1] === P[3*b+1] && P[3*a+2] === P[3*b+2]);
  const start = end - gaps.length;
  for (const { a, mid, b } of cheekJoins(P, gaps)) {
    const slot = start + 3 * Math.floor(gaps.indexOf(mid) / 3);
    for (let i = 0; i < start; i += 3) {
      const tri = ix.subarray(i, i + 3);
      const j = tri.findIndex(v => same(v, a));
      if (j < 0) continue;
      const next = (j + 1) % 3, prev = (j + 2) % 3;
      if (!same(tri[next], b) && !same(tri[prev], b)) continue;
      const side = same(tri[next], b) ? next : prev;
      ix.set(tri, slot);
      ix[slot + j] = mid;
      ix[i + side] = mid;
      break;
    }
  }
}

// write bone shares back as four bytes that add up to 255. W: a Map of bone to share. A fifth bone is let go gradually: were it just dropped, points side by side could drop different ones and part
export function share(si, sw, v, W) { const A = [...W].sort((a, b) => b[1] - a[1]), less = A[4] ? A[4][1] : 0, L = A.slice(0, 4).map(([b, w]) => [b, w - less]).filter((q, i) => !i || q[1] > 0), sum = L.reduce((s, q) => s + q[1], 0) || 1; let left = 255; for (let i = 3; i >= 0; i--) { const w = i ? Math.round((L[i] ? L[i][1] : 0) / sum * 255) : left; si[v * 4 + i] = L[i] ? L[i][0] : L[0][0]; sw[v * 4 + i] = w; left -= w; } }

// Points close together take each other's bones, so they move together. Q: the points; much(v): how far each one goes, 0 to 1; size: how close counts
function even(P, si, sw, Q, much, size) {
  const was = sw.slice(), bone = si.slice(), far = (size * 2.6) ** 2, add = (W, v, k) => { for (let i = 0; i < 4; i++) if (was[v * 4 + i]) W.set(bone[v * 4 + i], (W.get(bone[v * 4 + i]) || 0) + was[v * 4 + i] / 255 * k); };
  for (const v of Q) { const k = much(v), o = v * 3; if (k <= 0) continue; const W = new Map(); let sum = 0; for (const q of Q) { const d = (P[o] - P[q * 3]) ** 2 + (P[o + 1] - P[q * 3 + 1]) ** 2 + (P[o + 2] - P[q * 3 + 2]) ** 2; if (d > far) continue; const w = Math.exp(-d / (2 * size * size)); sum += w; add(W, q, w); } for (const [b, w] of W) W.set(b, w / sum * k); add(W, v, 1 - k); share(si, sw, v, W); }
}

// The head and body meshes meet at the neck without sharing points; tuck the head's edge under the body so no light shows through.
// The head itself is open along a ring round the neck, at 1.72 to 1.75 m: there the lower side goes a little way under the upper one
export function tuck(P, N, ix, end) {
  const key = v => [0, 1, 2].map(q => Math.round(P[v * 3 + q] * 2e4)).join(), id = new Map(), W = new Map(), E = new Map(), S = new Map();
  for (let i = 0; i < end; i++) { const v = ix[i]; if (W.has(v)) continue; const k = key(v); if (!id.has(k)) id.set(k, id.size); W.set(v, id.get(k)); }
  const pt = new Map(); for (const [v, w] of W) if (!pt.has(w)) pt.set(w, v);
  for (let i = 0; i < end; i += 3) { const t = [0, 1, 2].map(q => W.get(ix[i + q])); for (let q = 0; q < 3; q++) { const a = t[q], b = t[(q + 1) % 3], k = Math.min(a, b) + '_' + Math.max(a, b); E.set(k, (E.get(k) || 0) + 1); for (const [x, y] of [[a, b], [b, a]]) { if (!S.has(x)) S.set(x, new Set()); S.get(x).add(y); } } }
  const rim = new Set(); for (const [k, n] of E) if (n === 1) for (const w of k.split('_').map(Number)) if (P[pt.get(w) * 3 + 1] < 1.75) rim.add(w);
  const D = new Map(); for (const w of rim) { const v = pt.get(w) * 3, d = [0, 0, 0]; let n = 0; for (const o of S.get(w)) if (!rim.has(o)) { const q = pt.get(o) * 3; for (let k = 0; k < 3; k++) d[k] += P[v + k] - P[q + k]; n++; } if (!n) continue; const l = Math.hypot(...d) || 1, ring = P[v + 1] > 1.72; if (ring && d[1] <= 0) continue; const [out, down] = ring ? [.003, .0009] : [.006, .0016]; D.set(w, d.map((x, k) => x / l * out - N[v + k] / 127 * down)); }
  const edge = [...rim].filter(w => P[pt.get(w) * 3 + 1] < 1.72).map(w => { const v = pt.get(w) * 3; return [P[v], P[v + 1], P[v + 2]]; });
  for (const [v, w] of W) { const d = D.get(w); if (d) for (let k = 0; k < 3; k++) P[v * 3 + k] += d[k]; } return edge;
}

// The neck is open along a ring, and head and body overlap below it. The points on either side were tied to different bones, so it tore when he turned his head.
export function steadyNeck(P, si, sw, ix, skins) {
  const Q = [...new Set(skins.flatMap(s => all(ix, s)))].filter(v => P[v * 3 + 1] > 1.52 && P[v * 3 + 1] < 1.79 && Math.abs(P[v * 3]) < .16);
  even(P, si, sw, Q, v => { const y = P[v * 3 + 1]; return sm(1.55, 1.60, y) * (1 - sm(1.750, 1.768, y)) * (1 - sm(.11, .15, Math.abs(P[v * 3]))); }, .010);
}

// The open edges of a garment, each as the points round it in order
export function openings(P, ix, [from, to]) {
  const id = new Map(), at = [], of = v => { const k = [0, 1, 2].map(q => Math.round(P[v * 3 + q] * 2e4)).join(); if (!id.has(k)) { id.set(k, at.length); at.push(v); } return id.get(k); }, E = new Map(), by = new Map(), out = [], done = new Set();
  for (let i = from; i < to; i += 3) { const t = [of(ix[i]), of(ix[i + 1]), of(ix[i + 2])]; for (let q = 0; q < 3; q++) { const a = t[q], b = t[(q + 1) % 3], k = Math.min(a, b) + '_' + Math.max(a, b); if (a !== b) E.set(k, (E.get(k) || 0) + 1); } }
  for (const [k, n] of E) { if (n !== 1) continue; const [a, b] = k.split('_').map(Number); for (const [x, y] of [[a, b], [b, a]]) { if (!by.has(x)) by.set(x, []); by.get(x).push(y); } }
  for (const s of by.keys()) { const l = []; for (let c = s; c !== undefined && !done.has(c); c = by.get(c).find(q => !done.has(q))) { done.add(c); l.push(at[c]); } if (l.length > 2) out.push(l); } return out;
}
// The armholes were cut unevenly, and points side by side on them hung from different bones, so their edges turned ragged once an arm moved. Their line is smoothed, and the cloth along it faces one way and moves as one.
export function evenArmholes(P, N, si, sw, ix, shirt, size = .012) {
  const at = v => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), V = all(ix, shirt);
  for (const l of openings(P, ix, shirt)) {
    const L = l.map(at), n = L.length; if (L[0][1] < 1.2) continue; // leave the tucked hem alone, smooth the collar as well
    const go = L.map((p, i) => { const m = [0, 0, 0]; let s = 0; for (const way of [1, -1]) { let far = 0; for (let j = 0; j < n >> 1; j++) { const a = L[(i + way * j + n * 2) % n]; if (j) far += gap(a, L[(i + way * (j - 1) + n * 2) % n]); if (far > size * 3) break; const w = Math.exp(-((far / size) ** 2) / 2) * (j ? 1 : .5); s += w; for (let k = 0; k < 3; k++) m[k] += a[k] * w; } } return m.map((x, k) => x / s - p[k]); });
    const near = new Map(); for (const v of V) { const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2]; if (Math.abs(x - L[0][0]) > .25) continue; let best = 1, on = 0; for (let i = 0; i < n; i++) { const q = L[i], d = (x - q[0]) ** 2 + (y - q[1]) ** 2 + (z - q[2]) ** 2; if (d < best) { best = d; on = i; } } best = Math.sqrt(best); if (best < .11) near.set(v, [best, on]); }
    for (const [v, [d, on]] of near) { const k = 1 - sm(0, .030, d); if (k > 0) for (let i = 0; i < 3; i++) P[v * 3 + i] += go[on][i] * k; }
    const close = [...near.keys()], face = new Map(); for (const [v, [d]] of near) { const k = 1 - sm(.015, .035, d); if (k <= 0) continue; const o = v * 3, m = [0, 0, 0]; for (const q of close) { const l = (P[o] - P[q * 3]) ** 2 + (P[o + 1] - P[q * 3 + 1]) ** 2 + (P[o + 2] - P[q * 3 + 2]) ** 2; if (l > size * size * 9) continue; const w = Math.exp(-l / (2 * size * size)); for (let i = 0; i < 3; i++) m[i] += N[q * 3 + i] * w; } const l = Math.hypot(...m) || 1, u = m.map((x, i) => N[v * 3 + i] / 127 * (1 - k) + x / l * k), c = 127 / (Math.hypot(...u) || 1); face.set(v, u.map(x => Math.round(x * c))); }
    for (const [v, u] of face) for (let i = 0; i < 3; i++) N[v * 3 + i] = u[i];
    even(P, si, sw, close, v => 1 - sm(.025, .060, near.get(v)[0]), size * 2);
  }
}
// The shirt round the armpits hung from the upper arm and the collarbone as well, and a raised arm pulled the corners of the armholes out like wings. Cloth isn't tied to either, so it keeps only `keep` of that and goes with the chest, but for the straps, which lie on the shoulder.
export function freeArmholes(P, si, sw, ix, shirt, bones, keep = .3) {
  const chest = bones.indexOf('Spine2'); for (const v of all(ix, shirt)) {
    const W = new Map(), up = sm(1.50, 1.62, P[v * 3 + 1]); let loose = 0; for (let i = 0; i < 4; i++) { const w = sw[v * 4 + i] / 255, b = si[v * 4 + i], k = / (UpperArm|ArmRoot2?)$/.test(bones[b]) ? keep + (1 - keep) * (/Root/.test(bones[b]) ? up : 0) : / Clavicle$/.test(bones[b]) ? keep + (1 - keep) * up : 1; if (!w) continue; loose += w * (1 - k); W.set(b, (W.get(b) || 0) + w * k); }
    if (loose) { W.set(chest, (W.get(chest) || 0) + loose); share(si, sw, v, W); }
  }
}
// The skin along the lower half of an armhole went with the arm and slid up and in under the edge, so the shirt gaped and the armpit was a hollow. It takes the bones of the cloth beside it instead, and less and less of that further off: so it stays by the ribs, and is stretched from there to a raised arm, as over the muscles that run that way.
// How far off goes along the skin, from the ribs: the inside of the arm hangs just as near, across the armpit
// In front that ends lower down: the chest muscle does go up with the arm, and held back it stood in front of it as a jagged lip
export function holdArmpits(P, si, sw, ix, skin, shirt, bones, near = .01, far = .08) {
  const key = v => [0, 1, 2].map(q => Math.round(P[v * 3 + q] * 2e4)).join(), at = new Map(), of = new Map(), gap = (a, b) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]);
  for (const v of all(ix, skin)) { if (P[v * 3 + 1] < 1.25 || Math.abs(P[v * 3]) < .06) continue; const k = key(v); if (!at.has(k)) at.set(k, { v, all: [], by: new Set(), d: 9 }); at.get(k).all.push(v); of.set(v, at.get(k)); } // points in the same place are one
  for (let i = skin[0]; i < skin[1]; i += 3) for (let q = 0; q < 3; q++) { const a = of.get(ix[i + q]), b = of.get(ix[i + (q + 1) % 3]); if (a && b && a !== b) { a.by.add(b); b.by.add(a); } }
  const arm = v => { let s = 0; for (let i = 0; i < 4; i++) if (/ (UpperArm|ArmRoot2?)$/.test(bones[si[v * 4 + i]])) s += sw[v * 4 + i] / 255; return s; }, set = [];
  for (const l of openings(P, ix, shirt)) {
    if (Math.abs(l.reduce((s, v) => s + P[v * 3], 0) / l.length) < .1) continue; // the neck or the hem
    const mine = [...at.values()].filter(o => P[o.v * 3] * P[l[0] * 3] > 0), todo = []; for (const q of l) { let best = .05, on = null; for (const o of mine) { const d = gap(o.v, q); if (d < best && arm(o.v) < .3) { best = d; on = o; } } if (on) { on.d = 0; todo.push(on); } }
    while (todo.length) { todo.sort((a, b) => b.d - a.d); const o = todo.pop(); for (const q of o.by) { const d = o.d + gap(o.v, q.v); if (d < q.d && d < far) { q.d = d; todo.push(q); } } }
    for (const o of mine) {
      const k = (1 - sm(near, far, o.d)) * (1 - sm(1.54, 1.61, P[o.v * 3 + 1] + .1 * sm(-.03, .05, P[o.v * 3 + 2]))); if (k <= 0) continue; const W = new Map(), add = (q, w) => { for (let i = 0; i < 4; i++) if (sw[q * 4 + i]) W.set(si[q * 4 + i], (W.get(si[q * 4 + i]) || 0) + sw[q * 4 + i] / 255 * w); }, D = l.map(q => gap(o.v, q)), d = Math.min(...D), u = D.map(x => Math.exp(-(((x - d) / .015) ** 2))), sum = u.reduce((s, x) => s + x, 0);
      add(o.v, 1 - k); l.forEach((q, i) => { if (u[i] > .01) add(q, u[i] / sum * k); }); set.push([o, W]);
    }
  }
  for (const [o, W] of set) for (const v of o.all) share(si, sw, v, W);
}

// Lay part of a garment on what is under it, and have it move the same way. The points that took hold are evened out with their neighbours, so edges stay clean lines; one that found nothing follows those beside it.
// P, N, si, sw: points, normals and skinning, changed in place; ix: triangles; onto: the stretches of ix it lies on; cloth: its own stretch
// how: { from, to: heights that matter, much(v): how far each point goes, 0 to 1, gap(d): how far off it ends up when it was d away }
const NEAR = .045; // cloth further off than this isn't lying on anything
function lay(P, N, si, sw, ix, onto, cloth, { from, to, much, gap }) {
  const at = v => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], T = []; for (const [a, b] of onto) for (let i = a; i < b; i += 3) { const t = [ix[i], ix[i + 1], ix[i + 2]], q = t.map(at); if (Math.max(...q.map(p => p[1])) < from || Math.min(...q.map(p => p[1])) > to) continue; const m = [0, 1, 2].map(k => (q[0][k] + q[1][k] + q[2][k]) / 3), n = [0, 1, 2].map(k => t.reduce((s, v) => s + N[v * 3 + k], 0) / 381); T.push({ t, q, m, n, r: Math.max(...q.map(a => Math.hypot(a[0] - m[0], a[1] - m[1], a[2] - m[2]))) }); }
  // only the triangles near a point are worth measuring
  const C = .07, grid = new Map(), big = [], cell = p => p.map(x => Math.floor(x / C)); for (const f of T) { if (f.r > C - NEAR + .02) { big.push(f); continue; } const k = cell(f.m).join(); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(f); }
  const round = p => { const [a, b, c] = cell(p), l = [...big]; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) l.push(...(grid.get([a + i, b + j, c + k].join()) || [])); return l; };
  // points in the same place move as one
  const places = new Map(), of = new Map(); for (const v of all(ix, cloth)) { const p = at(v); if (p[1] < from || p[1] > to) continue; const k = p.map(x => Math.round(x * 2e4)).join(); if (!places.has(k)) places.set(k, { v, k: much(v), by: new Set(), d: null, w: null }); of.set(v, places.get(k)); }
  for (let i = cloth[0]; i < cloth[1]; i += 3) for (let j = 0; j < 3; j++) { const a = of.get(ix[i + j]), b = of.get(ix[i + (j + 1) % 3]); if (a && b && a !== b) { a.by.add(b); b.by.add(a); } }
  const O = [...places.values()]; for (const o of O) {
    if (o.k <= 0 && ![...o.by].some(q => q.k > 0)) continue; const p = at(o.v), face = [0, 1, 2].map(i => N[o.v * 3 + i] / 127); let best = NEAR, on = null, by = null;
    for (const f of round(p)) { if (Math.hypot(p[0] - f.m[0], p[1] - f.m[1], p[2] - f.m[2]) - f.r > best || face[0] * f.n[0] + face[1] * f.n[1] + face[2] * f.n[2] < .5) continue; // facing another way: the arm, across the armpit
      const w = nearest(p, ...f.q), c = [0, 1, 2].map(i => f.q[0][i] * w[0] + f.q[1][i] * w[1] + f.q[2][i] * w[2]), d = Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]); if (d < best) { best = d; on = { c, w }; by = f; } }
    if (!on) continue; const n = [0, 1, 2].map(i => by.t.reduce((s, q, j) => s + N[q * 3 + i] / 127 * on.w[j], 0)), l = Math.hypot(...n) || 1; o.d = [0, 1, 2].map(i => on.c[i] + n[i] / l * gap(best) - p[i]);
    o.w = new Map(); by.t.forEach((q, j) => { for (let i = 0; i < 4; i++) if (sw[q * 4 + i]) o.w.set(si[q * 4 + i], (o.w.get(si[q * 4 + i]) || 0) + sw[q * 4 + i] / 255 * on.w[j]); });
  }
  for (let r = 0; r < 10; r++) { const L = O.map(o => { const l = [...o.by, o].filter(q => q.d); if (!l.length) return [null, null]; const w = new Map(); for (const q of l) for (const [b, x] of q.w) w.set(b, (w.get(b) || 0) + x / l.length); return [[0, 1, 2].map(i => l.reduce((s, q) => s + q.d[i], 0) / l.length), w]; }); O.forEach((o, i) => { [o.d, o.w] = L[i]; }); }
  for (const [v, o] of of) { const k = o.k; if (!o.d || k <= 0) continue; for (let i = 0; i < 3; i++) P[v * 3 + i] += o.d[i] * k; const W = new Map([...o.w].map(([b, x]) => [b, x * k])); for (let i = 0; i < 4; i++) if (sw[v * 4 + i]) W.set(si[v * 4 + i], (W.get(si[v * 4 + i]) || 0) + sw[v * 4 + i] / 255 * (1 - k)); share(si, sw, v, W); }
}
// The shirt is modelled standing off the shoulders, so its edges stuck out like wings: towards an edge it comes down to the skin. Cloth more than 2 cm off is hanging free, and mostly stays so.
// skins: head and body, as the chest above the collar is part of the head; edge: how far each point is from the edge of the cloth, 255 being 8 cm
const LOWER = .95; // how much of that the lower half of an armhole does: it stood off by up to 2 cm, and one could see into the shirt
export const settle = (P, N, si, sw, ix, skins, shirt, edge) => lay(P, N, si, sw, ix, skins, shirt, { from: 1.37, to: 1.76, much: v => Math.max(sm(1.47, 1.56, P[v * 3 + 1]), LOWER * sm(1.38, 1.43, P[v * 3 + 1]) * sm(.11, .15, Math.abs(P[v * 3]))) * (1 - sm(.018, .045, edge[v] / 255 * .08)), gap: d => .005 + Math.max(0, d - .020) * .8 });

// The shading baked into the skin is black under the uniform, and that blackness used to run out past its edges. Hidden skin takes the shade of the open skin near it.
// hid: 0 in the open to 1 well under cloth
export function openShade(P, ao, ix, skin, hid) {
  const V = all(ix, skin).filter(v => P[v * 3 + 1] > .5), open = V.filter(v => hid[v] < .02), out = ao.slice(); for (const v of V) { if (hid[v] < .02) continue; let s = 0, w = 0; for (const o of open) { const d = (P[v * 3] - P[o * 3]) ** 2 + (P[v * 3 + 1] - P[o * 3 + 1]) ** 2 + (P[v * 3 + 2] - P[o * 3 + 2]) ** 2; if (d > .0144) continue; const k = 1 / (d * d + 1e-8); s += ao[o] * k; w += k; } if (w) out[v] = Math.max(ao[v], Math.round(ao[v] + (s / w - ao[v]) * Math.min(1, hid[v] * 2))); }
  // The narrower shoulder span exposes some of the baked shadow
  // under the arm. Retain a soft contact shadow in the axilla itself.
  if (WOMEN) for (const v of V) {
    const x = Math.abs(P[v * 3]), y = P[v * 3 + 1];
    const arm = sm(.14, .20, x) * sm(.35, .27, x) * sm(1.34, 1.49, y) * sm(1.63, 1.55, y);
    out[v] += Math.max(0, 162 - out[v]) * arm;
  }
  return out;
}

// How close each point of the body is to where the head's mesh begins: 255 there, 0 from `reach` metres away. edge: points along the join
export function neckline(P, ix, skin, edge, reach = .12) {
  const out = new Uint8Array(P.length / 3); for (const v of all(ix, skin)) { if (P[v * 3 + 1] < 1.45) continue; let m = 1e9; for (const q of edge) m = Math.min(m, (q[0] - P[v * 3]) ** 2 + (q[1] - P[v * 3 + 1]) ** 2 + (q[2] - P[v * 3 + 2]) ** 2); out[v] = Math.round(255 * (1 - sm(0, reach, Math.sqrt(m)))); } return out;
}

// Where round the neck the tint is worked out, in radians from the nape: the nape, the back corners, the sides and the front. The back alone goes from hair to bare skin, so one tint for all of it showed.
export const ROUND = [0, 40, 80, 130].map(a => a * Math.PI / 180);
export const around = (x, z) => Math.atan2(Math.abs(x), -z);

// The head's mesh is open along a ring round the neck, and the skin on either side of it faced different ways, which showed as a line. Returns the points along it in groups that belong together; call it before anything moves them.
export function ringed(P, ix, head, low = 1.72, high = 1.75, close = .001) {
  const V = [...new Set(openings(P, ix, head).flat())].filter(v => P[v * 3 + 1] > low && P[v * 3 + 1] < high), same = all(ix, head).filter(v => P[v * 3 + 1] > low && P[v * 3 + 1] < high), out = [], done = new Set(), by = (a, b) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]);
  for (const v of V) { if (done.has(v)) continue; const l = same.filter(q => !done.has(q) && by(v, q) < close); l.forEach(q => done.add(q)); if (l.length > 1) out.push(l); } return out;
}
// Have the points of each group face the same way
export function agree(N, groups) { for (const l of groups) { const m = [0, 1, 2].map(k => l.reduce((s, v) => s + N[v * 3 + k], 0)), c = 127 / (Math.hypot(...m) || 1); for (const v of l) for (let k = 0; k < 3; k++) N[v * 3 + k] = Math.round(m[k] * c); } }

// The triangle nearest to p: t, how much of each corner (w), and how far (d). own: only triangles with one of these points
function under(P, ix, [from, to], p, own) {
  const at = v => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], out = { d: 9, t: null, w: null };
  for (let i = from; i < to; i += 3) { const t = [ix[i], ix[i + 1], ix[i + 2]]; if (own ? !t.some(v => own.has(v)) : Math.abs(P[t[0] * 3 + 1] - p[1]) > .1) continue; const q = t.map(at), w = nearest(p, ...q), d = Math.hypot(...[0, 1, 2].map(k => q[0][k] * w[0] + q[1][k] * w[1] + q[2][k] * w[2] - p[k])); if (d < out.d) Object.assign(out, { d, t, w }); } return out;
}
// Where the head's edge meets the body, the edge gets pushed a little way under it, and every build bends the two on their own, so light broke at the join.
// The places along it: p, the points of the head (`of`) and of the body (`on`) that lie there, or the body's triangle there and how much of each corner (`side`) where the head has a point and the body only an edge. Call it before anything moves them.
export function joined(P, ix, head, body, low = 1.5, high = 1.72, close = .0015) {
  const by = (a, b) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]), near = part => all(ix, part).filter(v => P[v * 3 + 1] > low - .01 && P[v * 3 + 1] < high + .01), H = near(head), B = near(body), out = [], done = new Set();
  for (const v of openings(P, ix, head).flat()) { if (done.has(v) || P[v * 3 + 1] < low || P[v * 3 + 1] > high) continue; const of = H.filter(q => by(q, v) < 1e-4), on = B.filter(q => by(q, v) < close); of.forEach(q => done.add(q)); const p = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], side = on.length ? null : under(P, ix, body, p); if (on.length || side.d < close) out.push({ p, of, on, side }); } return out;
}
// Once the edge has been pushed under: which triangle of the head lies beneath each place, and how much of each corner
export function beneath(P, ix, head, places) { for (const o of places) Object.assign(o, under(P, ix, head, o.p, new Set(o.of))); return places; }
// Turn the head's edge so that, where it passes under the body, both face the same way
export function meet(N, places) {
  const n = v => [N[v * 3], N[v * 3 + 1], N[v * 3 + 2]], unit = m => { const c = Math.hypot(...m) || 1; return m.map(x => x / c); }, set = (l, m) => { for (const v of l) for (let k = 0; k < 3; k++) N[v * 3 + k] = Math.round(m[k] * 127); }, blend = (t, w) => unit([0, 1, 2].map(k => t.reduce((s, v, j) => s + n(v)[k] * w[j], 0))), goal = places.map(({ of, on }) => blend([...of, ...on], [...of, ...on].map(() => 1)));
  places.forEach(({ of, on }, i) => { if (on.length) set([...of, ...on], goal[i]); }); places.forEach(({ of, side }, i) => { if (side) set(of, goal[i] = blend(side.t, side.w)); });
  for (let r = 0; r < 4; r++) places.forEach(({ of, t, w }, i) => { const share = t.reduce((s, v, j) => s + (of.includes(v) ? w[j] : 0), 0), now = blend(t, w); if (share > .3) set(of, unit(unit(n(of[0])).map((x, k) => x + (goal[i][k] - now[k]) / share))); }); // neighbours pull on one another, so a few rounds
}

// The brightness that a picture's number (0 to 1) stands for. A plain power of 2.2 is far off in dark skin.
export const fromSRGB = x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4;
// What the skin shader makes of a colour from a picture: tone is the man's own tint
export const shown = (c, tone) => { const k = sm(.10, .30, c[1]); return c.map((x, i) => Math.min([.78, .62, .54][i], Math.pow(x, .93) * [1.08, 1.07, 1.07][i] * (tone[i] + (Math.min(tone[i], 1) - tone[i]) * k))); };
// The tint that turns the body's skin into the head's where they meet. head, body: lists of colours from the two pictures; the middle one of each counts, so a stray hair or shadow doesn't
export function match(head, body, headTone, bodyTone) {
  const mid = l => [0, 1, 2].map(k => { const s = l.map(c => c[k]).sort((a, b) => a - b); return s[s.length >> 1]; }), a = mid(head.map(c => shown(c, headTone))), b = mid(body.map(c => shown(c, bodyTone))); return a.map((x, i) => clamp(x / Math.max(.004, b[i]), .5, 1.8));
}
