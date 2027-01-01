import { WOMEN } from '../mode.js';
import { refinement, usesContour } from './likeness.js';
// The shape of one man's skull: how long, wide and deep his head is, how it tapers to the jaw, and how its crown and back are rounded. This is what tells men apart from a distance, where nobody sees an eyebrow.
// It bends the space the head is in, after everything else has been done to it, instead of moving points of the mesh. So whatever sits on the head, such as hair or a headband, can go through the same bend and still fits. Whatever goes by the height of a place on the head (the hairline, say) should go by where it was before.
import { clamp, sm } from '../math.js';
// How high the neck reaches, and how far below the jaw a head's own shape has faded out: the neck has to fit everybody.
export const free = (y, z) => { const low = 1.730 + .045 * sm(.075, .020, z); return sm(low, low + .040, y); };
export const EYE = [.0326, 1.8716, .0970]; // the middle of his left eye
// Shapes of face: how usual, and how far each measure is from the average, in the units below: above the eyes, below them, across the skull, the cheekbones and the jaw, and from front to back
export const SHAPES = { oval: [2.4, 0, .1, 0, 0, -.2, 0], long: [1.5, .9, 1.2, -.7, -.9, -.6, .5], round: [1.5, -.7, -1.1, .5, 1.0, .5, -.4], square: [1.7, -.2, .1, .3, .3, 1.5, 0], heart: [1.1, .4, 0, .8, .5, -1.0, -.1], diamond: [1.1, .3, .3, -.8, 1.1, -.7, .2] };
const UNIT = { up: .048, low: .048, cran: .024, cheek: .028, jaw: .030, deep: .030 }, ALL = Object.values(SHAPES).reduce((s, l) => s + l[0], 0); // each as a share of the measure
// The scans are all of broad heads with features of the usual size, which makes a face look small and lost in the middle of a box. So everybody's is brought in: only what lies outside the eyes and the mouth (from CORE metres out), as a share of how far out it is. The other two are shares of the measure, like UNIT.
const CORE = .028, SLIM = { cran: .10, cheek: .12, jaw: .17 }, LESS = { up: .045, deep: .035 }, ALL_IN = .03, // ALL_IN: the same share off the whole width, features and all, so that the sides stay round
  past = m => m > CORE ? (m - CORE) ** 2 / (m - CORE + .012) : 0;
// Worked out from his name, like bones.js. look.who: the name he had before the user gave him another.
export function proportions(p) {
  let s = 89; for (const c of (p.look?.who || [p.first, p.name]).join(' ')) s = (s * 31 + c.charCodeAt(0)) % 2147483647; const r = () => (s = s * 48271 % 2147483647) / 2147483647, n = () => clamp((r() + r() + r() + r() - 2) * 1.73, -2, 2); r(); r();
  let k = r() * ALL; const [face, [, ...way]] = Object.entries(SHAPES).find(([, l]) => (k -= l[0]) < 0) || Object.entries(SHAPES)[0], fat = clamp(((p.look?.b?.fat || 0) + .1) * 1.2, -.6, 1), size = n() * .35, out = { face };
  Object.keys(UNIT).forEach((m, i) => { out[m] = UNIT[m] * clamp(way[i] + n() * .72 + size + (m === 'cheek' || m === 'jaw' ? fat * .4 : 0), -2.3, 2.3); });
  for (const m in LESS) out[m] -= LESS[m];
  out.cheek = Math.min(out.cheek, out.cran + .040); // hold back the cheekbones on a narrow skull
  return { ...out, dome: n() * .0026, rise: n() * .0026, back: n() * .0036 };
}
// The turn just below the ear and the arc below the mouth are independent.
// Distances in metres. A fuller jaw can end in a small, rounded chin.
// Each row sets the angle width, lower cheek, chin width, chin lift and temple inset.
const OUTLINE = {
  oval:    [.0028, .0044, .0027, .0031, .0019],
  long:    [.0028, .0039, .0029, .0014, .0024],
  round:   [.0032, .0058, .0036, .0039, .0017],
  square:  [.0040, .0049, .0041, .0017, .0012],
  heart:   [.0017, .0039, .0017, .0024, .0007],
  diamond: [.0020, .0028, .0021, .0023, .0030]
};
// From the front, the widest part of the cheek can sit well above the
// fullness beside the mouth. Fit the two independently of the jaw angle.
// Lower cheek width, cheek projection, chin taper and rise at the sides (m).
const CONTOUR = {
  oval:    [.0019, .0027, .0028, .0023],
  long:    [.0014, .0020, .0020, .0017],
  round:   [.0024, .0034, .0017, .0021],
  square:  [.0031, .0029, .0014, .0015],
  heart:   [.0008, .0026, .0043, .0036],
  diamond: [.0004, .0032, .0036, .0029]
};
// Fit the proportions to the shared scan only after bones.js has used
// the relative measurements to choose the individual features.
export function skull(p) {
  const out = proportions(p);
  if (WOMEN) {
    // The scans already supply the jaw angle and some of the height
    // difference below the eyes. Leave room for the individual profile.
    out.outline = OUTLINE[out.face];
    if (usesContour(p)) out.contour = CONTOUR[out.face];
    // Leave the distance below the lower lip in the scan. A second
    // shortening here used to crowd the mouth against the chin.
    out.low = .66 * out.low - .017;
    out.jaw = .62 * out.jaw - .062;
    out.cheek = .80 * out.cheek + .022;
    out.cran *= .78;
    out.up += .033;
    Object.assign(out, refinement(p)?.frame);
  }
  return out;
}
// Where a face is measured (the lowest and highest y, and the furthest back), the width in metres from which it is held back, and the most it can come to
const WIDEST = { cheek: [1.840, 1.860, .03, .147, .157], jaw: [1.785, 1.810, -.02, .126, .139] };
// The same skull, but with cheeks and jaw no wider than looks right. Some scans are broad already, and a broad shape on top of that looks swollen. P: his head before it is bent, rest: the shared one, which says where on the face a point is, at: which points to go by
export function eased(k, P, rest, at, headCount = P.length / 3) {
  const out = { ...k }; for (const m in WIDEST) { const [low, high, back, from, most] = WIDEST[m]; let a = 9, b = -9; for (const v of at) { const x = P[v * 3], y = rest[v * 3 + 1]; if (y > low && y < high && rest[v * 3 + 2] > back) { a = Math.min(a, x); b = Math.max(b, x); } } const w = b - a, slim = SLIM[m] * 2 * past(w / 2), want = w * (1 + k[m]) - slim, room = most - from; if (want > from) out[m] = (from + room * (1 - Math.exp((from - want) / room)) + slim) / w - 1; }
  if (WOMEN) balanceHeight(out, P, rest, at, headCount);
  return out;
}

// Measure after the scan, the individual features and the skull bend.
// A compressed scan can otherwise put the lower lip right above the
// tip of the chin. Use the central lid margins and the underside of the
// chin pad so the measurements ignore both the eyeballs and the neck.
function balanceHeight(k, P, rest, at, headCount) {
  const place = bend(k);
  let span = 0, level = 0, samples = 0, base = Infinity;
  for (const v of at) {
    if (v >= headCount) continue; // Skip the separate eyeballs and lashes.
    const j = v * 3, m = Math.abs(rest[j]), y = rest[j+1], z = rest[j+2];
    const rim = Math.abs(m-.033) < .003 && Math.abs(y-1.872) < .006 && z > .112;
    const pad = m < .010 && y > 1.740 && y < 1.772 && z > .103;
    if (!rim && !pad) continue;
    const [x, h] = place([P[j], P[j+1], P[j+2]]);
    if (pad) base = Math.min(base, h);
    else { span += 2 * Math.abs(x); level += h; samples++; }
  }
  if (!samples || !Number.isFinite(base)) return;
  // Allow wide-set eyes on a short face and vice versa. Correct only
  // part of the difference, retaining the scan's individual proportions.
  const spacing = .65 * span / samples + .35 * .063;
  const height = level / samples - base;
  const target = spacing * (1.89 + k.low);
  k.low += clamp(.66 * (target - height), -.005, .007) / .111;
}
const soft = t => t > 0 ? t * t / (t + .010) : 0, bell = (d, r) => Math.exp(-(d / r) * (d / r)); // soft: grows from 0 without a corner

// Work on the dressed head, where the cheek and jaw already carry
// the scan's depth. Fade behind the ear and below the collar seam.
function outline(k, x, y, z, g, o) {
  const [angle, cheek, width, lift, inset] = k.outline;
  const m = Math.abs(x), side = Math.sign(x);
  if (y < 1.885) {
    // Run a curved border from just in front of the ear down to
    // the chin. Drop the back corner and carry it around the jaw.
    const rim = 1.800 - .29 * (z - .035), fade = sm(0, .32, g);
    const jaw = fade * sm(.003, .035, z) * sm(.088, .032, z)
      * sm(.021, .053, m) * bell(y - rim, .029);
    const mass = fade * sm(.024, .049, m) * sm(.023, .069, z)
      * sm(.112, .060, z) * bell(y - 1.812, .032);
    const pad = fade * bell(m - .026, .020) * sm(.050, .095, z)
      * bell(y - 1.778, .021) * sm(.004, .018, m);
    // In front of the masseter the jaw turns towards the chin. Carry
    // the underside forward in a continuous arc. The previous separate
    // bulges under the ear and at the chin left a notch between them.
    const border = fade * bell(m - .036, .023) * bell(z - .092, .035)
      * bell(y - 1.778 - .38 * (m - .034), .023);
    o[0] += side * ((angle - .0027) * jaw + (cheek - .0024) * mass
      + .86 * width * pad + .0023 * border * sm(.006, .024, m));
    o[1] -= (.0012 + .34 * angle) * jaw + .0016 * mass + .0026 * border;
    // Fill the plane in front of the masseter as it turns into the
    // side of the mouth, without widening the lip seam.
    const curve = fade * sm(.017, .042, m) * sm(.049, .085, z)
      * bell(y - 1.813, .024);
    o[2] += .0013 * mass + .0011 * pad + .58 * cheek * curve + .0026 * border;
    // Give the chin a broad front below the labiomental fold. Its
    // height varies separately from the position of the lips.
    const front = fade * sm(.052, .098, z) * sm(.056, .016, m);
    const chin = front * sm(1.798, 1.764, y);
    o[1] += (lift - .002) * chin - .0013 * chin * bell(m, .019);
    o[2] += front * (.0023 * bell(y - 1.766, .015) - .0011 * bell(y - 1.788, .007));
    // Bring the underside of the jaw up to meet the throat.
    const under = fade * sm(1.787, 1.756, y)
      * sm(.012, .057, z) * sm(.052, .019, m);
    o[1] += .003 * under * sm(.113, .069, z);
    o[2] -= .0038 * under * sm(.093, .060, z);
    if (k.contour) {
      const [full, depth, taper, rise] = k.contour;
      // Carry the high cheek forward below the socket, then around to
      // the ear. Leave the lip corners free to move with the expression.
      const high = sm(.061, .102, z) * sm(.011, .030, m) * bell(m - .039, .023)
        * bell(y - 1.837 - .24 * (m - .038), .021) * sm(1.870, 1.850, y);
      const sidewall = sm(.016, .056, z) * sm(.031, .057, m) * bell(y - 1.819, .026);
      o[0] += side * (full * sidewall + .0019 * sm(-.036, -.082, k.jaw) * mass);
      o[1] += .0014 * high;
      o[2] += depth * high + .0013 * curve;
      // Round the underside around a projecting centre. Narrowing the
      // whole jaw instead would hollow the cheek just below the mouth.
      const arc = fade * sm(.043, .083, z) * sm(.008, .028, m) * sm(.060, .035, m)
        * bell(y - 1.769 - .39 * (m - .030), .021);
      const tip = front * bell(m, .019) * bell(y - 1.770, .015);
      // A narrow lower jaw already turns in towards the centre. Keep
      // the soft tissue over the outside of the chin and round the
      // underside into that arc instead of projecting a second point.
      const narrow = sm(-.040, -.096, k.jaw);
      o[0] -= side * (taper - .58 * narrow * (taper - .0014)) * arc;
      o[1] += (rise - .0008 * narrow) * arc + .0009 * chin * bell(m, .028);
      o[2] += .00038 * tip - .0014 * arc;
    }
  }
  // Round the forehead above the lateral brow. The eye and lashes
  // pass through the rigid socket guard in bend().
  const temple = sm(.036, .067, m) * sm(.008, .049, z) * bell(y - 1.910, .035);
  o[0] += side * (.0018 - inset) * temple;
  o[2] += .0034 * bell(y - 1.919, .032) * sm(.033, .117, z);
}
function push(k, x, y, z, o) {
  const g = free(y, z); if (!g) { o[0] = o[1] = o[2] = 0; return; }
  const a = sm(WOMEN ? 1.779 : 1.795, 1.852, y), b = sm(1.872, 1.922, y), front = sm(-.045, .030, z), blend = l => (1 - a) * l.jaw * front + a * ((1 - b) * l.cheek + b * l.cran);
  o[0] = (x * blend(k) - Math.sign(x) * past(Math.abs(x)) * blend(SLIM) - x * ALL_IN) * g;
  // Start shortening the lower face below the socket. Otherwise the
  // fixed eyelid crowds the cheek into a thin ridge. Match at the chin.
  const below = EYE[1] - y, drop = WOMEN ? 1.22 * soft(below - .018) : soft(below);
  o[1] = (k.up * soft(y - EYE[1]) - k.low * drop * front + sm(1.935, 1.995, y) * (k.dome * bell(Math.hypot(x, z + .01), .050) + k.rise * clamp(-(z + .005) / .06, -1, 1))) * g;
  o[2] = (-k.deep * soft(.035 - z) - k.back * bell(x, .055) * bell(y - 1.885, .040) * sm(-.02, -.08, z)) * g * sm(1.775, 1.835, y);
  if (WOMEN) {
    // Set the lower face back from the eye plane, most at the chin.
    // Move the lips, teeth and jaw together. The eye guard in bend()
    // keeps the socket and both lids on the same sphere.
    const lower = sm(1.857, 1.807, y), chin = sm(1.807, 1.765, y);
    o[2] -= g * sm(.018, .095, z) * (.002 * lower + .0047 * chin);
    o[1] -= g * sm(.015, .060, z) * sm(.012, .057, Math.abs(x)) * .0012 * lower;
    if (k.outline) outline(k, x, y, z, g, o);
  }
}
// Bends one place. An eye moves as one piece with its lids, because it has to stay round to turn. Returns a function that adds to a point, a list of three numbers.
export function bend(k) {
  const o = [0, 0, 0], e = [0, 0, 0], eye = [0, 0, 0]; push(k, EYE[0], EYE[1], EYE[2], eye);
  return ([x, y, z]) => {
    if (y < 1.72 || Math.abs(x) > .16) return [x, y, z]; push(k, x, y, z, o); const m = Math.abs(x), w = sm(1.9, 1.0, Math.hypot((m - EYE[0]) / .0215, (y - EYE[1]) / .0185)) * sm(.045, .075, z) * sm(.003, .013, m);
    e[0] = eye[0] * Math.sign(x); e[1] = eye[1]; e[2] = eye[2]; return [x + o[0] + (e[0] - o[0]) * w, y + o[1] + (e[1] - o[1]) * w, z + o[2] + (e[2] - o[2]) * w];
  };
}

// Smooth the surface itself where the different sculpts meet. Restrict
// motion to the normal so the skin doesn't slide across the features.
// Precompute once on the welded head. All copies across a UV seam must
// receive the same correction, including in the rest-position attribute.
export function fairing(rest, normals, triangles, weld) {
  const points = new Map();
  for (let v = 0; v < weld.length; v++) {
    if (v !== weld[v]) continue;
    const i = v * 3, x = Math.abs(rest[i]), y = rest[i + 1], z = rest[i + 2];
    if (y < 1.736 || y > 1.960 || z < .010) continue;
    // The brow stretches differently on each scan. Fair the forehead
    // before subdividing to avoid carrying a crease up to the hairline.
    const forehead = sm(1.885, 1.902, y) * sm(1.960, 1.937, y) * sm(.020, .068, z);
    // Leave the moving lid margins, nose, mouth and the ear root alone.
    const side = sm(.026, .044, x) * sm(.010, .039, z) * sm(.078, .063, x);
    const chin = sm(1.796, 1.780, y) * sm(.050, .080, z);
    const underEye = sm(.016, .030, x) * sm(.065, .096, z) * sm(1.827, 1.853, y);
    // Blend the temple into the cheekbone outside the lateral canthus.
    const temple = sm(.048, .062, x) * sm(.079, .070, x) * sm(.016, .046, z)
      * sm(1.842, 1.860, y) * sm(1.922, 1.900, y);
    const weight = Math.max(temple, forehead, Math.max(side, chin, underEye)
      * sm(1.736, 1.757, y) * sm(1.863, 1.852, y));
    if (weight > .001) points.set(v, { i, weight, neighbours: new Set(), copies: [] });
  }
  for (let v = 0; v < weld.length; v++) points.get(weld[v])?.copies.push(v * 3);
  for (let t = 0; t < triangles.length; t += 3) {
    for (let k = 0; k < 3; k++) {
      const p = points.get(weld[triangles[t + k]]);
      if (!p) continue;
      for (const j of [1, 2]) p.neighbours.add(3 * weld[triangles[t + (k + j) % 3]]);
    }
  }
  const surface = [...points.values()].filter(p => p.neighbours.size >= 3);
  for (const p of surface) {
    const { i } = p;
    p.edges = [...p.neighbours].map(j => {
      const d = Math.hypot(rest[i] - rest[j], rest[i + 1] - rest[j + 1], rest[i + 2] - rest[j + 2]);
      return { j, w: 1 / Math.max(.001, d) };
    });
    const total = p.edges.reduce((sum, edge) => sum + edge.w, 0);
    for (const edge of p.edges) edge.w /= total;
    p.neighbours = null;
  }
  // Measure the nearly vertical edges across the fold below the lip.
  // A short jaw and a low borrowed mouth can compress this fold to zero.
  const fold = [], pad = [];
  for (const { i, edges } of surface) {
    if (Math.abs(rest[i]) > .012 || rest[i+2] < .125 ||
        rest[i+1] < 1.779 || rest[i+1] > 1.782) continue;
    for (const { j } of edges) {
      const dy = rest[j+1] - rest[i+1];
      if (dy > .0025 && dy < .005 && Math.abs(rest[j]-rest[i]) < .002)
        fold.push({ a: i+1, b: j+1, dy });
    }
  }
  for (let i = 0; i < 3 * weld.length; i += 3) {
    const k = sm(.036, .012, Math.abs(rest[i])) * sm(.063, .113, rest[i+2])
      * sm(1.737, 1.766, rest[i+1]) * sm(1.791, 1.773, rest[i+1]);
    if (k > 0) pad.push({ y: i+1, k });
  }
  return (P, off) => {
    // Restore space below the mouth without changing the moving lip.
    // The falloff over 18 mm has a peak slope of 1 per 12 mm.
    let drop = 0;
    for (const { a, b, dy } of fold) drop = Math.max(drop, .012 * (.24 - (P[b]-P[a])/dy));
    if (drop > 0) for (const { y, k } of pad) {
      const shift = Math.min(.004, drop) * k;
      P[y] -= shift;
      off[y] -= shift;
    }
    for (let pass = 0; pass < 4; pass++) {
      for (const p of surface) {
        const i = p.i;
        let d = 0;
        for (const { j, w } of p.edges) {
          d += w * (normals[i] * (P[j] - P[i]) + normals[i + 1] * (P[j + 1] - P[i + 1])
            + normals[i + 2] * (P[j + 2] - P[i + 2]));
        }
        p.step = .54 * p.weight * clamp(d, -.0014, .0014);
      }
      for (const p of surface) for (const i of p.copies) for (let k = 0; k < 3; k++) {
        const delta = p.step * normals[p.i + k];
        P[i + k] += delta;
        off[i + k] += delta;
      }
    }
  };
}
