// Muscle, fat and figure on the player model. The model is one well-built man; mus and fat, added in the amounts his weight and height call for,
// give him rounder or flatter muscles and a softer or tighter middle. The others are the way he happens to be made, from frame() in
// game/physique.js, and each works both ways. They move skin and uniform together. Plain maths, no three.js.
import { clamp, sm } from '../math.js';
/* slope: shoulders that fall away from a thick neck, or square ones. taper: a broad back over a narrow waist, or straight up and down.
   calf: calves that sit high under the knee, or long low ones. top: muscle above the hips rather than below, or the other way round.
   barrel: ribs that are deep and round, or a flat chest. seat: broad hips and a full seat, or narrow ones. */
export const SHAPES = ['mus', 'fat', 'slope', 'taper', 'calf', 'top', 'barrel', 'seat'];
const bump = (x, c, w) => Math.exp(-(((x - c) / w) ** 2)), SIDES = ['L', 'R'];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// surface normals of the whole mesh; points in the same place share one
function normals(P, ix, weld) {
  const N = new Float32Array(P.length); for (let i = 0; i < ix.length; i += 3) { const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3, x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], u = P[c] - P[a], v = P[c + 1] - P[a + 1], w = P[c + 2] - P[a + 2], X = y * w - z * v, Y = z * u - x * w, Z = x * v - y * u; for (let q = 0; q < 3; q++) { const o = weld[ix[i + q]] * 3; N[o] += X; N[o + 1] += Y; N[o + 2] += Z; } }
  for (let i = 0; i < weld.length; i++) { const o = i * 3, w = weld[i] * 3; if (w === o) { const l = 1 / Math.max(1e-12, Math.hypot(N[o], N[o + 1], N[o + 2])); for (let k = 0; k < 3; k++) N[o + k] *= l; } else for (let k = 0; k < 3; k++) N[o + k] = N[w + k]; } return N;
}
// pos, si, sw, ix: the mesh and its skinning; groups: [from, to] of the triangles for head, skin and the rest; bones: names; H: where each bone is at rest
// pump: how far a muscle at work swells, and how the skin turns with it. animation/effort.js says how hard each works; the shader adds it
export class Flesh {
  constructor(pos, si, sw, ix, groups, bones, H) {
    const n = pos.length / 3, pump = new Float32Array(n * 3), [mus, fat, slope, taper, calf, top, barrel, seat] = SHAPES.map(() => new Float32Array(n * 3)), part = bones.map(b => /^. (UpperArm|ArmRoot)/.test(b) ? 1 : /^. Fore/.test(b) ? 2 : /Thigh$/.test(b) ? 3 : /Calf$/.test(b) ? 4 : /^(Pelvis|Spine|Neck)|Clavicle$/.test(b) ? 5 : 0), W = new Float32Array(6);
    const skull = new Set(ix.subarray(...groups[0])), hard = new Set([...ix.subarray(...groups[2]), ...ix.subarray(...groups[3])]); // hard: shoes and eyes keep their shape
    const limb = (s, a, b) => { const A = H[`${s} ${a}`], d = H[`${s} ${b}`].map((v, k) => v - A[k]), l = Math.hypot(...d); return { A, l, d: d.map(v => v / l) }; }, L = SIDES.map(s => [null, limb(s, 'UpperArm', 'Forearm'), limb(s, 'Forearm', 'Hand'), limb(s, 'Thigh', 'Calf'), limb(s, 'Calf', 'Foot')]);
    for (const l of L) { const u = l[1].d, f = l[2].d, k = dot(f, u), r = f.map((v, i) => v - u[i] * k), m = Math.hypot(...r); l.front = r.map(v => v / m); }
    for (let v = 0; v < n; v++) {
      if (hard.has(v)) continue; const o = v * 3, x = pos[o], y = pos[o + 1], z = pos[o + 2], ax = Math.abs(x), sg = x < 0 ? -1 : 1; W.fill(0); for (let k = 0; k < 4; k++) W[part[si[v * 4 + k]]] += sw[v * 4 + k] / 255;
      if (skull.has(v) && y > 1.74) { fat[o] = sg * .0045 * bump(y, 1.805, .035) * sm(.02, .06, ax) * sm(-.03, .03, z); fat[o + 1] = -.004 * bump(y, 1.765, .02) * sm(.02, .07, z) * bump(x, 0, .05); continue; } // cheeks and under the chin
      for (let k = 1; k < 5; k++) { if (W[k] < .01) continue; const { A, l, d } = L[sg > 0 ? 0 : 1][k], p = [x - A[0], y - A[1], z - A[2]], t0 = p[0] * d[0] + p[1] * d[1] + p[2] * d[2], t = t0 / l, r = p.map((q, i) => q - d[i] * t0), len = Math.max(.02, Math.hypot(...r)), c = r.map(q => q / len); let a = 0, b = 0, h = 0, u = 0; // h: high calves, u: muscle above the hips
        if (k === 1) { a = .013 * bump(t, .16, .20) * sm(-.5, .6, c[0] * sg + c[1] * .6) + .006 * bump(t, .55, .20); b = .003 * bump(t, .45, .30); u = a * .4; } // shoulder cap, then biceps and triceps
        else if (k === 2) { a = .007 * bump(t, .22, .20); b = .002 * bump(t, .2, .3); u = a * .4; } else if (k === 3) { a = .010 * bump(t, .55, .28); b = .008 * bump(t, .25, .35); u = -a * .65; } else { a = .010 * bump(t, .25, .17) * (.45 + .55 * sm(.5, -.6, c[2])); b = .002 * bump(t, .25, .25); u = -a * .4; h = (.012 * bump(t, .17, .11) - .013 * bump(t, .44, .14)) * (.35 + .65 * sm(.5, -.6, c[2])); }
        // a muscle at work: the biceps, on the side the elbow bends to, and the two heads of the calf
        const p1 = k === 1 ? .017 * bump(t, .54, .17) * sm(.05, .85, dot(c, L[sg > 0 ? 0 : 1].front)) : k === 4 ? .008 * bump(t, .22, .13) * sm(.2, -.7, c[2]) * (.75 + .25 * Math.abs(c[0])) : 0;
        for (let i = 0; i < 3; i++) { pump[o + i] += c[i] * p1 * W[k]; mus[o + i] += c[i] * a * W[k]; fat[o + i] += c[i] * b * W[k]; calf[o + i] += c[i] * h * W[k]; top[o + i] += c[i] * u * W[k]; } }
      const up = 1 - sm(1.66, 1.745, y); // the neck stretches evenly to the head, which stays put, or it tears
      // the shoulder line: the muscle beside the neck goes one way and the point of the shoulder the other
      slope[o + 1] = (.026 * bump(ax, .095, .045) - .020 * bump(ax, .23, .065)) * sm(1.50, 1.61, y) * up; taper[o] = sg * .022 * sm(.10, .20, ax) * sm(1.40, 1.54, y);
      const w = W[5], front = sm(-.01, .08, z), back = sm(0, -.07, z), side = sm(.05, .16, ax), hip = Math.min(1, w + W[3]); // the outside of the hips goes with the thighs
      seat[o] += hip * sg * .018 * bump(y, 1.00, .09) * side; seat[o + 2] -= hip * .020 * bump(y, 1.00, .09) * bump(ax, .08, .09) * back; if (w < .01 || y < .85) continue;
      mus[o] += w * sg * .010 * bump(y, 1.40, .12) * side; mus[o + 1] += w * .013 * bump(ax, .11, .055) * sm(1.57, 1.64, y) * up; mus[o + 2] += w * (.013 * bump(y, 1.47, .075) * bump(ax, .085, .075) * front - .009 * bump(y, 1.50, .11) * back); // lats, the slope to the neck, chest and upper back
      fat[o] += w * sg * .009 * bump(y, 1.13, .13) * side; fat[o + 2] += w * ((.038 * bump(y, 1.16, .14) * bump(x, 0, .15) + .007 * bump(y, 1.44, .08) * bump(ax, .08, .08)) * front - .010 * bump(y, 1.05, .12) * back); // flanks, belly, chest and seat
      taper[o] += w * sg * (.020 * bump(y, 1.40, .11) - .032 * bump(y, 1.12, .12)) * side; taper[o + 2] = w * (.006 * bump(y, 1.44, .11) - .014 * bump(y, 1.12, .12)) * (front - back);
      top[o] += w * sg * .006 * bump(y, 1.42, .12) * side; top[o + 2] += w * (.008 * bump(y, 1.47, .075) * bump(ax, .085, .075) * front + .010 * bump(y, 1.02, .08) * bump(ax, .08, .07) * back); // chest and back against the seat
      barrel[o] += w * sg * .008 * bump(y, 1.36, .12) * side; barrel[o + 2] += w * (.021 * bump(y, 1.40, .13) * bump(x, 0, .19) * front - .010 * bump(y, 1.42, .13) * back);
    }
    const key = new Map(), weld = new Int32Array(n); for (let i = 0; i < n; i++) { const k = [0, 1, 2].map(q => Math.round(pos[i * 3 + q] * 2e4)).join(); if (!key.has(k)) key.set(k, i); weld[i] = key.get(k); }
    const N0 = normals(pos, ix, weld), turned = d => normals(pos.map((v, i) => v + d[i]), ix, weld).map((v, i) => v - N0[i]); this.pump = { d: pump, turn: turned(pump) }; this.shapes = [mus, fat, slope, taper, calf, top, barrel, seat].map((d, i) => ({ k: SHAPES[i], d, turn: turned(d) }));
  }
  // shape one man's copy of the mesh: P positions, N normals as signed bytes, b: how much of each shape
  apply(P, N, b) {
    const n = new Float32Array(N.length); for (let i = 0; i < n.length; i++) n[i] = N[i] / 127;
    for (const { k, d, turn } of this.shapes) { const a = b[k]; if (!a) continue; for (let i = 0; i < P.length; i++) { P[i] += d[i] * a; n[i] += turn[i] * a; } }
    for (let o = 0; o < n.length; o += 3) { const l = 127 / Math.max(1e-6, Math.hypot(n[o], n[o + 1], n[o + 2])); for (let q = o; q < o + 3; q++) N[q] = Math.round(clamp(n[q] * l, -127, 127)); }
  }
}
