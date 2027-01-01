import { WOMEN } from '../mode.js';
// The face a man has when nothing is happening, and how he shows what he feels. Without it everybody at rest wears the one blank look the heads were scanned with.
// Worked out from his name, so it is always the same for the same man. look.who: the name he had before the user gave him another.
import { clamp, sm } from '../math.js';
import { age } from './complexion.js';
import { MOUTH } from './expressions.js';
import { likeness, refinement, usesContour } from './likeness.js';
const LIFT = .0026; // how far a full closed smile raises the corners
const TIP = .0017; // how far the very ends of the mouth are raised, in metres
// Ways to look at rest: how usual, then how strongly the expressions in animation/face.js show, at least and at most. A minus turns one round. lift: the corners of the mouth and the cheeks over them, 1 for a smile with the lips closed. lid: how far the eyes are closed; open: how far the mouth is.
export const LOOKS = {
  calm: [2, { lift: [0, .3] }],
  easy: [2.2, { lift: [.40, .78], brow: [0, .30] }],
  smirk: [1.4, { lift: [.10, .30], focus: [0, .30] }, .30],
  stern: [2, { focus: [.50, .85], sad: [0, .12], lift: [-.12, .12] }],
  glum: [.8, { sad: [.25, .45], brow: [.20, .50], lift: [-.35, -.10] }],
  doubtful: [1.1, { focus: [.30, .50], lift: [-.15, .15] }, .15, .8],
  sleepy: [1.2, { focus: [0, .30], sad: [0, .12], lift: [0, .3] }, 0, 0, [.24, .38], [0, .45]],
  open: [1.6, { brow: [.05, .45], lift: [0, .45] }, 0, 0, [.04, .14], [.65, 1.2]],
  // The raised brow already opens the eye. Keep some lid over the iris.
  keen: [1.1, { brow: [.34, .55], lift: [.2, .6] }, 0, 0, [.12, .17]],
  tight: [1.3, { blow: [-.45, -.20], focus: [.20, .60], lift: [-.05, .3] }]
};
const AT_REST = Object.entries(LOOKS), ALL = AT_REST.reduce((t, [, l]) => t + l[0], 0);
export const YELLS = ['grin', 'roar', 'cool']; // how he takes a good play
export function bearing(p) {
  let z = 29; for (const c of (p.look?.who || [p.first, p.name]).join(' ')) z = (z * 31 + c.charCodeAt(0)) % 2147483647; const r = () => (z = z * 48271 % 2147483647) / 2147483647, in_ = ([a, b]) => a + (b - a) * r(), n = () => r() + r() - 1; r(); r();
  let k = r() * ALL; const [look, [, ways, lop = 0, cock = 0, lid = [.07, .19], open = [0, 0]]] = AT_REST.find(([, l]) => (k -= l[0]) < 0) || AT_REST[0], side = r() < .5 ? -1 : 1, rest = [{}, {}];
  // nobody's face is quite even: rest[0] is his right, rest[1] his left. lop: how much more one corner of the mouth is raised, cock: the same for an eyebrow
  for (const e in ways) { const v = in_(ways[e]), u = v * .22 * n(); rest[0][e] = v + u; rest[1][e] = v - u; } const more = (e, v) => { const s = rest[side > 0 ? 1 : 0]; s[e] = (s[e] || 0) + v; }; more('lift', lop * (.8 + .5 * r()) + .05 * r()); more('brow', cock * (.7 + .5 * r()) + .10 * r());
  // most men are young: they frown less, and their eyes are wider open and their mouths fuller
  const young = 1 - age(p); for (const s of rest) { for (const e in s) if (e === 'focus' || e === 'sad' || s[e] < 0) s[e] *= 1 - .6 * young; s.lift = (s.lift || 0) + .06 * young; }
  const expression = {
    look, rest, lid: in_(lid) * (1 - .4 * young), open: in_(open),
    // his own mouth: how much wider than on the scan, how much fuller each lip, how far forward and up, and how far its corners turn up (the scans all pout a little, so most are lifted), in metres where it is a distance
    mouth: { wide: .065 * n() + .040, upper: .22 * n() + .09 * young, lower: .20 * n() + .13 * young, out: .0012 * n() + .00035, up: .0013 * n(), corner: .0010 + .0006 * n() },
    yell: YELLS[Math.floor(r() * 3)], keen: (.5 + r()) * (1 - .35 * young), restless: .5 + r() * 1.2 // how he celebrates, how hard he frowns while he plays, and how often his face moves
  };
  // Use the usual blink track for any change in the height of the resting lid.
  if (WOMEN) {
    // The upper lid overlaps the top of the iris in a relaxed gaze.
    expression.lid = .068 + .74 * expression.lid;
    // The fuller lips need less separation at rest. Keep the player's
    // open-mouth habit without holding the teeth exposed on every stride.
    expression.open *= .55;
  }
  const portrait = likeness(p);
  if (portrait) return Object.assign(expression, portrait.bearing);

  // The width at the corners, fullness through the middle and the shape
  // of the upper lip vary independently of a smile or a frown.
  const m = expression.mouth, signed = () => r() * 2 - 1, fullness = signed();
  m.wide = .04 + 1.45 * (m.wide - .04) + .075 * signed();
  m.upper += .16 * fullness;
  m.lower += .19 * fullness;
  m.bow = .0015 * signed();
  m.tilt = .0011 * signed();
  m.shift = .0012 * n();
  if (WOMEN) {
    // Keep the width and fullness independent. The same compensating
    // lift on all mouths used to flatten the corners of narrow lips.
    m.wide = 1.18 * (m.wide - .04) + .018;
    m.up = .79 * m.up - .0021;
    m.out -= .0012;
    m.upper = 1.12 * m.upper - .157;
    m.lower = 1.06 * m.lower - .21;
    m.bow = .57 * m.bow + .00093;
    // Limit the lift where the inside of the cheek meets the lower
    // teeth. Leave room for the smile on top of this resting pose.
    m.corner = .00154 + .81 * (m.corner - .001) + .00048 * signed();
    // A broad horizontal seam can overwhelm the bow. Ease the last
    // part of the stretch and let the corners turn up at rest.
    m.wide -= .41 * Math.max(0, m.wide);
    m.corner += .58 * Math.max(0, .0021 - m.corner);
    if (usesContour(p)) {
      m.roll = 1 + .32 * signed();
      // How far the resting smile carries across the upper lip. Keep
      // this independent of thickness and the width of the mouth.
      m.sweep = .5 + .5 * signed();
      expression.lid *= 1 - .38 * young;
      m.up += .00068 * young;
    }
    // Let a slight resting smile reach the cheek as well as the lip.
    for (const side of rest) side.lift += .30 * Math.max(0, 1 - side.lift);
  }
  const edit = refinement(p);
  if (edit?.lid !== undefined) expression.lid = edit.lid;
  if (edit?.mouth) Object.assign(m, edit.mouth);
  return expression;
}
// Add it to d, the difference between his head and the usual one at the points `at` of the mesh P. E: the shapes of the expressions, names: which is which
export function rest(d, at, P, E, names, { rest: face, mouth: m }) {
  const ways = names.map((n, i) => [E[i], face[0][n] || 0, face[1][n] || 0]).filter(([, a, b]) => a || b);
  for (let i = 0; i < at.length; i++) {
    const o = i * 3, v = at[i] * 3, x = P[v], y = P[v + 1], z = P[v + 2]; if (y < 1.72 || z < 0) continue; const left = sm(-.012, .012, x); for (const [e, a, b] of ways) { const w = a + (b - a) * left; d[o] += e[o] * w; d[o + 1] += e[o + 1] * w; d[o + 2] += e[o + 2] * w; }
    // on the shared head the line between the lips drops in its last few millimetres, which makes any mouth look sour
    const tip = Math.exp(-(((Math.abs(x) - .0268) / .0048) ** 2) - ((y - MOUTH.y) / .0075) ** 2) * sm(.095, .115, z);
    // A smile without teeth: the corners go up, out and back, and take the cheeks with them. Spread wide, so that it doesn't crease.
    const high = m.corner + LIFT * ((face[0].lift || 0) + ((face[1].lift || 0) - (face[0].lift || 0)) * left), far = Math.hypot((Math.abs(x) - MOUTH.x * 1.12) / .0175, (y - MOUTH.y - .004) / .021), k = high * Math.exp(-far * far) * sm(.05, .085, z), c = .0024 * high / .0078 * Math.exp(-(((Math.abs(x) - .042) / .017) ** 2) - ((y - 1.846) / .013) ** 2) * sm(.05, .085, z); d[o] += Math.sign(x) * k * .30; d[o + 1] += k + c + TIP * tip; d[o + 2] += c - k * .22;
    const u = Math.abs(x) / MOUTH.x, h = y - MOUTH.y, near = sm(2.1, .9, Math.hypot(u, h / .013)) * sm(.085, .110, z); if (!(near > 0)) continue; const lip = h > 0 ? m.upper : m.lower, flat = clamp(1 - u * u, 0, 1), mid = sm(.0004, .003, Math.abs(h));
    d[o] += x * m.wide * near; d[o + 1] += (h * lip * flat * mid * .55 + m.up) * near; d[o + 2] += (m.out + .0028 * lip * flat * mid) * near;
    if (m.bow !== undefined) {
      // Tilt both lips together so their contact line still closes. Shape
      // the two peaks of Cupid's bow above it, clear of the teeth.
      const bow = Math.exp(-(((Math.abs(x) - .006) / .005) ** 2)) - .65 * Math.exp(-((x / .004) ** 2));
      const peak = m.bow * bow * sm(.001, .006, h) * sm(.019, .010, h);
      if (WOMEN) {
        // The upper lip rolls forward over the contact line. The
        // lower lip has two broad pads separated by a shallow groove.
        // All distances are on the shared head before closing the jaw.
        const a = Math.abs(x), front = sm(.115, .131, z) * near;
        const upper = Math.exp(-(((h - .008) / .0055) ** 2));
        const lower = Math.exp(-(((h + .007) / .0058) ** 2));
        const centre = Math.exp(-((x / .006) ** 2));
        const pads = Math.exp(-(((a - .007) / .008) ** 2));
        const wing = sm(.024, .010, a);
        d[o + 2] += front * (upper * (.00165 * wing + .00065 * centre)
          + lower * (.00065 * pads - .00030 * centre)
          - .00050 * wing * Math.exp(-((h / .0034) ** 2)));
        // Blend the corners into the cheek. A narrow dark notch here
        // exaggerates even a slight downturn at rest.
        const end = Math.exp(-(((a - .027) / .005) ** 2) - (h / .005) ** 2) * near;
        // As the mouth stretches laterally, roll the last few
        // millimetres up into the cheek on both sides of the seam.
        const stretch = sm(-.060, .018, m.wide);
        const turn = Math.exp(-(((a - .030) / .0048) ** 2) - (h / .007) ** 2) * near;
        d[o + 1] += .00070 * end + stretch * (.0014 * turn - .00052 * wing);
        d[o + 2] -= (.00077 - .00065 * stretch) * end;
        if (m.roll) {
          // Broaden the central tubercle and follow the round lower
          // lip out to a thin edge. Move both sides of the seam together.
          const middle = Math.exp(-((x / .016) ** 2));
          const edge = sm(.009, .023, a) * sm(.033, .025, a);
          const line = Math.exp(-((h / .011) ** 2)) * near;
          // Follow the arc through the outer third instead of lifting
          // just the tip. Keep the cheek attached above the mouth.
          const arc = Math.exp(-(((a - .024) / .011) ** 2));
          d[o + 1] += line * (.00096 * middle - .00024 * edge
            - .00028 * centre + .00030 * pads - .12 * h * edge
            - (.00122 - .00102 * m.sweep) * arc);
          d[o + 2] += front * (m.roll * (.00112 * lower * middle + .00057 * upper * centre)
            - .00088 * upper * wing - .00037 * edge * (upper + lower)) + .00104 * end;
        }
      }
      d[o] += m.shift * near;
      d[o + 1] += (peak + m.tilt * x / MOUTH.x) * near;
      d[o + 2] += (.5 * peak + .0025 * lip * flat * mid) * near;
    }
  } return d;
}
