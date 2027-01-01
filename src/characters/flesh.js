import { WOMEN } from '../mode.js';
// Muscle, fat and figure on the player model. The model is one well-built man; mus and fat, added in the amounts his weight and height call for,
// give him rounder or flatter muscles and a softer or tighter middle. The others are the way he happens to be made, from frame() in
// game/physique.js, and each works both ways. They move skin and uniform together. Plain maths, no three.js.
import { clamp, sm } from '../math.js';
import { FULL } from '../animation/effort.js';
import { jerseyFront, jerseySide } from '../animation/cloth.js';
/* slope: shoulders that fall away from a thick neck, or square ones. taper: a broad back over a narrow waist, or straight up and down.
   calf: calves that sit high under the knee, or long low ones. top: muscle above the hips rather than below, or the other way round.
   barrel: ribs that are deep and round, or a flat chest. seat: broad hips and a full seat, or narrow ones. cut: resting muscle relief. */
export const SHAPES = ['mus', 'fat', 'slope', 'taper', 'calf', 'top', 'barrel', 'seat', 'cut'];
const bump = (x, c, w) => Math.exp(-(((x - c) / w) ** 2)), SIDES = ['L', 'R'];
// The bones of the arm don't run through the middle of it but along its outer edge. How far off that middle is, part of the way along: toward the side the elbow bends to, and toward the outside, in metres
export const MIDDLE = { upper: t => [.009, -.039 + .022 * clamp((t - .3) / .7, 0, 1)], fore: t => [.008 - .012 * clamp(t * 2, 0, 1), -.017 + .016 * clamp(t, 0, 1)] };
// An arm tensed for show, bent at the elbow, in metres out from its middle. t: how far along it a point is; th: where round it, 0 on the side the elbow bends to, 1.57 on the outside and -1.57 on the inside
const round = (a, c, w) => bump(Math.atan2(Math.sin(a - c), Math.cos(a - c)), 0, w), lop = (t, c, a, b) => bump(t, c, t < c ? a : b);
export const tensed = {
  // drawn from photographs: the biceps in one long smooth dome, highest in the middle of what shows of the upper arm; the triceps in a long full curve below it; and the cap of the shoulder. The mesh is too coarse for the valley between them: TENSE in shaders.js draws that
  upper: (t, th) => .052 * lop(t, .37, .14, .155) * round(th, 0, 1) - .007 * bump(t, .70, .10) * round(th, 0, 1) + .015 * lop(t, .46, .22, .24) * round(th, Math.PI, 1.1) + .014 * lop(t, .06, .12, .13) * round(th, .7, 1.1),
  // the muscle that runs from the elbow to the thumb, and the ones that close the fist
  fore: (t, th) => .007 * lop(t, .20, .12, .20) * round(th, .9, .8) + .006 * lop(t, .27, .14, .20) * round(th, -1.3, .9)
};
// Relief at rest, in metres. Subtract the angular mean of each ridge so
// that the muscle takes its fullness from its sides. The widths here are
// narrow enough that the tails at +/- pi are negligible.
const ridge = (angle, centre, width) => round(angle, centre, width) - width / (2 * Math.sqrt(Math.PI));
function upper(t, a) {
  // The deltoid wraps over the top of the humerus and tapers to a point
  // on the outside. The biceps and triceps run down opposite sides.
  // Bring the lateral head over the shoulder joint. Fade before the
  // biceps so the cap still has a distinct lower edge with the arm bent.
  const cap = .0092 * lop(t, .095, .16, .185) * ridge(a, 1.49, 1.10);
  const edge = .0016 * bump(t, .345, .085) * ridge(a, 1.18, .74);
  const front = .006 * lop(t, .51, .20, .18) * ridge(a, 0, .84);
  const back = .0065 * lop(t, .42, .23, .26) * ridge(a, 2.87, .93);
  const outer = .004 * bump(t, .68, .16) * ridge(a, 1.50, .58);
  // Even with the same mean radius a ridged cross section measures
  // longer around. Take that excess off where the two bellies overlap.
  const excess = .00032 * bump(t, .53, .19);
  // Split the triceps above the elbow. The long head sits further
  // inside than the lateral one, meeting it at a shallow tendon.
  const tendon = .0026 * bump(t, .58, .18) * ridge(a, 2.95 + .54 * (t - .5), .31);
  return sm(-.18, -.035, t) * sm(.94, .79, t) * (cap - edge + front + back + outer - tendon - excess);
}
function forearm(t, a) {
  // The long muscle on the thumb side runs obliquely towards the wrist.
  const outer = .006 * lop(t, .21, .16, .30) * ridge(a, 1.18 - .86 * t, .68);
  const inner = .0045 * bump(t, .29, .22) * ridge(a, -1.18, .82);
  // Carry the extensor bundle down the back of the forearm, with
  // a narrow groove where it meets the ridge on the thumb side.
  const extensor = .0033 * lop(t, .34, .20, .30) * ridge(a, 2.05 - .56 * t, .53);
  const groove = .0018 * bump(t, .35, .24) * ridge(a, 1.58 - .71 * t, .25);
  return sm(-.04, .09, t) * sm(.85, .65, t) * (outer + inner + extensor - groove);
}
function lower(t, a) {
  // Zero faces back. The inner head of the calf descends farther, with a
  // flatter plane on the shin and a narrow ridge just outside the tibia.
  const inner = .008 * lop(t, .31, .14, .18) * ridge(a, -.62, .65);
  const outer = .006 * lop(t, .245, .13, .15) * ridge(a, .71, .65);
  const shin = .0035 * bump(t, .32, .24) * ridge(a, 2.53, .46);
  return sm(.035, .12, t) * sm(.72, .48, t) * (inner + outer + shin);
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// the part of v square to the unit vector k, made a unit long
const square = (v, k) => { const d = dot(v, k), r = v.map((x, i) => x - k[i] * d), l = Math.hypot(...r); return r.map(x => x / l); };
// surface normals of the whole mesh; points in the same place share one. Each triangle counts by its angle at the point and not by its size, or skin made of uneven triangles looks scratched where light runs along it
function normals(P, ix, weld) {
  const N = new Float32Array(P.length), e = new Float64Array(9), l = new Float64Array(3); for (let i = 0; i < ix.length; i += 3) { for (let q = 0; q < 3; q++) { const a = ix[i + q] * 3, b = ix[i + (q + 1) % 3] * 3; for (let k = 0; k < 3; k++) e[q * 3 + k] = P[b + k] - P[a + k]; l[q] = Math.sqrt(e[q * 3] ** 2 + e[q * 3 + 1] ** 2 + e[q * 3 + 2] ** 2); }
    const X = e[2] * e[7] - e[1] * e[8], Y = e[0] * e[8] - e[2] * e[6], Z = e[1] * e[6] - e[0] * e[7], m = Math.sqrt(X * X + Y * Y + Z * Z); if (m < 1e-14) continue; for (let q = 0; q < 3; q++) { const r = (q + 2) % 3, c = -(e[q * 3] * e[r * 3] + e[q * 3 + 1] * e[r * 3 + 1] + e[q * 3 + 2] * e[r * 3 + 2]) / (l[q] * l[r]), w = Math.acos(clamp(c, -1, 1)) / m, o = weld[ix[i + q]] * 3; N[o] += X * w; N[o + 1] += Y * w; N[o + 2] += Z * w; } }
  for (let i = 0; i < weld.length; i++) { const o = i * 3, w = weld[i] * 3; if (w === o) { const l = 1 / Math.max(1e-12, Math.hypot(N[o], N[o + 1], N[o + 2])); for (let k = 0; k < 3; k++) N[o + k] *= l; } else for (let k = 0; k < 3; k++) N[o + k] = N[w + k]; } return N;
}
// pos, si, sw, ix: the mesh and its skinning; groups: [from, to] of the triangles for head, skin and the rest; bones: names; H: where each bone is at rest
// pump: how far a muscle at work swells, and how the skin turns with it. animation/effort.js says how hard each works; the shader adds it
// flex: what an arm that is tensed for show has on top of that
export class Flesh {
  constructor(pos, si, sw, ix, groups, bones, H) {
    const n = pos.length / 3, pump = new Float32Array(n * 3), flex = new Float32Array(n * 3), [mus, fat, slope, taper, calf, top, barrel, seat, cut] = SHAPES.map(() => new Float32Array(n * 3)), part = bones.map(b => /^. (UpperArm|ArmRoot)/.test(b) ? 1 : /^. Fore/.test(b) ? 2 : /Thigh$/.test(b) ? 3 : /Calf$/.test(b) ? 4 : /^(Pelvis|Spine|Neck)|Clavicle$/.test(b) ? 5 : 0), W = new Float32Array(6);
    const contour = WOMEN ? new Float32Array(n * 3) : null;
    const skin = WOMEN ? new Set(ix.subarray(...groups[1])) : null;
    const skull = new Set(ix.subarray(...groups[0])), hard = new Set([...ix.subarray(...groups[2]), ...ix.subarray(...groups[3])]); // hard: shoes and eyes keep their shape
    const limb = (s, a, b) => { const A = H[`${s} ${a}`], d = H[`${s} ${b}`].map((v, k) => v - A[k]), l = Math.hypot(...d); return { A, l, d: d.map(v => v / l) }; }, L = SIDES.map(s => [null, limb(s, 'UpperArm', 'Forearm'), limb(s, 'Forearm', 'Hand'), limb(s, 'Thigh', 'Calf'), limb(s, 'Calf', 'Foot')]);
    for (const l of L) { const u = l[1].d, f = l[2].d, k = dot(f, u), r = f.map((v, i) => v - u[i] * k), m = Math.hypot(...r); l.front = r.map(v => v / m); const o = [u[1] * l.front[2] - u[2] * l.front[1], u[2] * l.front[0] - u[0] * l.front[2], u[0] * l.front[1] - u[1] * l.front[0]], g = Math.sign(o[0] * (l === L[0] ? 1 : -1) + o[1]) || 1; l.out = o.map(v => v * g); }
    for (let v = 0; v < n; v++) {
      if (hard.has(v)) continue; const o = v * 3, x = pos[o], y = pos[o + 1], z = pos[o + 2], ax = Math.abs(x), sg = x < 0 ? -1 : 1; W.fill(0); for (let k = 0; k < 4; k++) W[part[si[v * 4 + k]]] += sw[v * 4 + k] / 255;
      if (skull.has(v) && y > 1.74) { fat[o] = sg * .0045 * bump(y, 1.805, .035) * sm(.02, .06, ax) * sm(-.03, .03, z); fat[o + 1] = -.004 * bump(y, 1.765, .02) * sm(.02, .07, z) * bump(x, 0, .05); continue; } // cheeks and under the chin
      for (let k = 1; k < 5; k++) { if (W[k] < .01) continue; const { A, l, d } = L[sg > 0 ? 0 : 1][k], p = [x - A[0], y - A[1], z - A[2]], t0 = p[0] * d[0] + p[1] * d[1] + p[2] * d[2], t = t0 / l, r = p.map((q, i) => q - d[i] * t0), len = Math.max(.02, Math.hypot(...r)), c = r.map(q => q / len); let a = 0, b = 0, h = 0, u = 0; // h: high calves, u: muscle above the hips
        if (k === 1) { a = .009 * bump(t, .16, .20) * sm(-.5, .6, c[0] * sg + c[1] * .6) + .005 * bump(t, .55, .20); b = .003 * bump(t, .45, .30); u = a * .4; } // shoulder cap, then biceps and triceps
        else if (k === 2) { a = .007 * bump(t, .22, .20); b = .002 * bump(t, .2, .3); u = a * .4; } else if (k === 3) { a = .010 * bump(t, .55, .28); b = .008 * bump(t, .25, .35); u = -a * .65; } else { a = .010 * bump(t, .25, .17) * (.45 + .55 * sm(.5, -.6, c[2])); b = .002 * bump(t, .25, .25); u = -a * .4; h = (.012 * bump(t, .17, .11) - .013 * bump(t, .44, .14)) * (.35 + .65 * sm(.5, -.6, c[2])); }
        // a muscle at work: the biceps, on the side the elbow bends to, and the two heads of the calf
        const arm = L[sg > 0 ? 0 : 1]; let m = c, p1 = 0, p2 = 0, relief = 0; // m: out from the middle of the arm
        if (k < 3) { const s = k === 1 ? 'upper' : 'fore', q = square(arm.front, d), w = square(arm.out, d), [e, f] = MIDDLE[s](t); m = r.map((v, i) => v - q[i] * e - w[i] * f); const l = 1 / Math.max(.02, Math.hypot(...m)); m = m.map(v => v * l);
          // A bent elbow draws the biceps towards the shoulder. The long
          // muscle on the thumb side of the forearm also lifts under load.
          const angle = Math.atan2(dot(m, w), dot(m, q));
          relief = (k === 1 ? upper(t, angle) : forearm(t, angle)) * sm(.155, .215, ax);
          // The tip of the ulna sits between two softer hollows.
          const elbow = bump(k === 1 ? t - 1 : t, 0, .093);
          relief += .0042 * elbow * ridge(angle, Math.PI, .65);
          if (k === 1) {
            p1 = .018 * lop(t, .47, .20, .155) * round(angle, 0, .98)
              + .004 * bump(t, .62, .17) * round(angle, 1.32, .55)
              - .0025 * bump(t, .78, .11) * round(angle, 0, .76);
          } else p1 = .62 * tensed.fore(t, angle);
          p2 = tensed[s](t, angle) - FULL * p1; // replace the shape from bending the elbow
          // A deliberate flex draws the distal tendons. Bending the
          // elbow alone leaves them slack. Stop before the grip.
          if (k === 2) p2 += .0028 * bump(t, .77, .17)
            * (ridge(angle, .42, .21) + ridge(angle, -.35, .19)) * sm(.85, .74, t);
        }
        else if (k === 4) {
          relief = lower(t, Math.atan2(sg * c[0], -c[2]));
          const back = sm(.2, -.7, c[2]);
          // The inner head finishes lower and the Achilles stays narrow.
          p1 = back * sm(.20, .25, y) * sm(.60, .56, y) * (.012 * bump(t, .24 - .05 * sg * c[0], .145)
            * (.78 + .22 * Math.abs(c[0])) + .0035 * bump(t, .68, .17) * bump(c[0], 0, .29));
        }
        if (k === 3) {
          // The outer quad peaks higher than the inner one. The latter
          // turns in just above the patella on the planted leg.
          const a = Math.atan2(sg * c[0], c[2]);
          const quad = .010 * bump(t, .60, .25) * ridge(a, .95, .80)
            + .009 * bump(t, .82, .13) * ridge(a, -.65, .58)
            + .006 * bump(t, .52, .26) * ridge(a, 0, .63);
          // The men's base mesh already has a fuller thigh. Taper
          // the relief into the hem and the moving patellar tendon.
          relief += WOMEN ? quad : .64 * quad * sm(.40, .63, t) * sm(.99, .89, t);
        }
        if (k >= 3) {
          // Carry the kneecap across both thigh and calf weights. Narrow
          // the ridge below it into the tendon above the shin.
          const dy = y - arm[4].A[1], angle = Math.atan2(c[0], c[2]);
          // Push the two sides of the quadriceps above the kneecap.
          // Compress the hollow behind the bent knee and show the tendon.
          const side = sg * angle;
          p2 = .013 * bump(dy, .14, .10) * ridge(side, .57, .64)
            + .010 * bump(dy, .085, .061) * ridge(side, -.65, .49)
            + .004 * bump(dy, -.035, .052) * ridge(side, 0, .44)
            - .006 * bump(dy, .01, .056) * sm(.1, -.72, c[2]);
          relief += .0055 * bump(dy, .006, .037) * ridge(angle, 0, .56)
            + .0024 * bump(dy, -.042, .032) * ridge(angle, 0, .32);
        }
        // The bony landmarks and muscle insertions still show on a
        // less defined limb. Restore relief without inflating the girth.
        if (contour) {
          const definition = k === 1 ? .61 : k === 3 ? .64 : .47;
          for (let i = 0; i < 3; i++) contour[o + i] += m[i] * definition * relief * W[k];
        }
        for (let i = 0; i < 3; i++) { cut[o + i] += m[i] * relief * W[k]; flex[o + i] += m[i] * p2 * W[k]; pump[o + i] += m[i] * p1 * W[k]; mus[o + i] += c[i] * a * W[k]; fat[o + i] += c[i] * b * W[k]; calf[o + i] += c[i] * h * W[k]; top[o + i] += c[i] * u * W[k]; } }
      const up = 1 - sm(1.66, 1.745, y); // the neck stretches evenly to the head, which stays put, or it tears
      // The fade into the neck leaves about half the lift at the strap.
      slope[o + 1] = (.020 * bump(ax, .095, .055) - .012 * bump(ax, .23, .080)) * sm(1.50, 1.61, y) * up; taper[o] = sg * .009 * sm(.10, .20, ax) * sm(1.40, 1.54, y);
      const w = W[5], front = sm(-.01, .08, z), back = sm(0, -.07, z), side = sm(.05, .16, ax), hip = Math.min(1, w + W[3]); // the outside of the hips goes with the thighs
      if (contour) {
        // Round out the thigh above the patella and take the abrupt
        // swell out of the lower calf. The sock follows the same curve.
        const shin = W[4] * sm(.135, .24, y) * sm(.610, .506, y);
        const leg = W[3] * sm(.52, .68, y) * sm(.860, .735, y);
        const l = L[sg > 0 ? 0 : 1];
        for (const [bone, weight, change] of [
          [l[4], shin, .048 * bump(y, .490, .083) - .083 * bump(y, .365, .093)],
          [l[3], leg, .093 * bump(y, .686, .103)]
        ]) {
          if (!weight) continue;
          const t = (y - bone.A[1]) / bone.d[1];
          contour[o] += weight * change * (x - bone.A[0] - t * bone.d[0]);
          contour[o+2] += weight * change * (z - bone.A[2] - t * bone.d[2]);
        }
        // Keep the open top edge of the skin inside the shorter shorts
        // when a bent knee lifts one corner of the hem.
        if (skin.has(v) && y < .86) {
          const rise = .079 * sm(.612, .742, y);
          contour[o+1] += rise;
          contour[o] += rise * l[3].d[0] / l[3].d[1];
          contour[o+2] += rise * l[3].d[2] / l[3].d[1];
        }
        // The waist, seat and thigh reach their widest points at
        // different levels. Fit both garments before adding the folds.
        const waist = bump(y, 1.167, .135) * sm(1.39, 1.31, y);
        contour[o] += sg * hip * side * jerseySide(y);
        contour[o+1] += .026 * hip * sm(.89, 1.083, y) * sm(1.408, 1.205, y);
        contour[o+2] += hip * (-.015 * front * waist + .008 * back * waist
          - .009 * back * sm(1.28, 1.13, y) * bump(y, .982, .105) * bump(ax, .092, .10));
      }
      seat[o] += hip * sg * .018 * bump(y, 1.00, .09) * side; seat[o + 2] -= hip * .020 * bump(y, 1.00, .09) * bump(ax, .08, .09) * back; if (w < .01 || y < .85) continue;
      // Carry the same contours through skin and shirt. Broad pectoral
      // planes meet at a shallow sternum, with the lower edge rising
      // towards the armpit. Keep the collar, armholes and tuck fixed.
      const trunk = w * sm(1.18, 1.32, y) * sm(1.615, 1.54, y) * sm(.21, .155, ax);
      if (contour) {
        // The fabric bridges the chest and rolls around the ribs.
        // Blend out at the armhole and lay it flat at the waistband.
        const wrap = 1 - sm(.076, .175, ax);
        contour[o + 2] += w * front * jerseyFront(y) * wrap * (.92 + .08 * bump(ax, .065, .038));
      }
      const chest = bump(ax, .082, .075) * bump(y, 1.463 + .18 * ax, .063);
      const sternum = bump(ax, 0, .021) * bump(y, 1.492, .083);
      const rib = bump(y, 1.402 + .22 * ax, .024) * bump(ax, .082, .09);
      const blade = bump(ax, .105, .054) * bump(y, 1.49, .086);
      // A raised shoulder pulls the blade up and round the ribs,
      // carrying the jersey with it. Fade before the collar and sleeve.
      const draw = trunk * back * blade * sm(.185, .14, ax);
      flex[o] += sg * .008 * draw;
      flex[o + 1] += .010 * draw;
      flex[o + 2] -= .012 * draw;
      const spine = bump(ax, 0, .033) * bump(y, 1.44, .16);
      cut[o + 2] += trunk * (front * (.004 * chest - .0013 * sternum - .0014 * rib)
        - back * (.0045 * blade - .0018 * spine));
      cut[o] += sg * trunk * side * .003 * bump(y, 1.265, .11);
      mus[o] += w * sg * .006 * bump(y, 1.40, .12) * side; mus[o + 1] += w * .009 * bump(ax, .11, .055) * sm(1.57, 1.64, y) * up; mus[o + 2] += w * (.008 * bump(y, 1.47, .075) * bump(ax, .085, .075) * front - .009 * bump(y, 1.50, .11) * back); // lats, the slope to the neck, chest and upper back
      fat[o] += w * sg * .009 * bump(y, 1.13, .13) * side; fat[o + 2] += w * ((.038 * bump(y, 1.16, .14) * bump(x, 0, .15) + .007 * bump(y, 1.44, .08) * bump(ax, .08, .08)) * front - .010 * bump(y, 1.05, .12) * back); // flanks, belly, chest and seat
      // Spread the taper over the lower ribs and flanks so the waist flows into the shorts.
      taper[o] += w * sg * (.007 * bump(y, 1.42, .11) - .013 * bump(y, 1.15, .14)) * side; taper[o + 2] = w * (.006 * bump(y, 1.44, .11) - .014 * bump(y, 1.12, .12)) * (front - back);
      top[o] += w * sg * .006 * bump(y, 1.42, .12) * side; top[o + 2] += w * (.008 * bump(y, 1.47, .075) * bump(ax, .085, .075) * front + .010 * bump(y, 1.02, .08) * bump(ax, .08, .07) * back); // chest and back against the seat
      barrel[o] += w * sg * .008 * bump(y, 1.36, .12) * side; barrel[o + 2] += w * (.021 * bump(y, 1.40, .13) * bump(x, 0, .19) * front - .010 * bump(y, 1.42, .13) * back);
    }
    const key = new Map(), weld = new Int32Array(n); for (let i = 0; i < n; i++) { const k = [0, 1, 2].map(q => Math.round(pos[i * 3 + q] * 2e4)).join(); if (!key.has(k)) key.set(k, i); weld[i] = key.get(k); }
    const N0 = normals(pos, ix, weld), turned = d => normals(pos.map((v, i) => v + d[i]), ix, weld).map((v, i) => v - N0[i]); this.pump = { d: pump, turn: turned(pump) }; this.flex = { d: flex, turn: turned(flex) }; this.shapes = [mus, fat, slope, taper, calf, top, barrel, seat, cut].map((d, i) => ({ k: SHAPES[i], d, turn: turned(d) }));
    if (contour) this.shapes.push({ k: 'contour', d: contour, turn: turned(contour) });
  }
  // shape one man's copy of the mesh: P positions, N normals as signed bytes, b: how much of each shape
  apply(P, N, b) {
    const n = new Float32Array(N.length); for (let i = 0; i < n.length; i++) n[i] = N[i] / 127;
    for (const { k, d, turn } of this.shapes) { const a = k === 'contour' ? 1 : b[k]; if (!a) continue; for (let i = 0; i < P.length; i++) { P[i] += d[i] * a; n[i] += turn[i] * a; } }
    for (let o = 0; o < n.length; o += 3) { const l = 127 / Math.max(1e-6, Math.hypot(n[o], n[o + 1], n[o + 2])); for (let q = o; q < o + 3; q++) N[q] = Math.round(clamp(n[q] * l, -127, 127)); }
  }
}
