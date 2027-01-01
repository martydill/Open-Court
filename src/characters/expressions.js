// Puts right, once at loading, what is overdone in the expression shapes that all players share. As they came, a smile was crooked, went up and hardly out and left the eyes cold, a frown was a clown's,
// a hard look shut the eyes, effort was a snarl, and closed lips pushed the lower one up into a pout.
import { len3, sm } from '../math.js';
import { WOMEN } from '../mode.js';
export const MOUTH = { y: 1.8035, z: .131, x: .0245 }; // where the lips meet on every head: height, how far forward, and how far out the corners are, in metres
const EYE = 1.8716; // how high the middle of the eyes is

// The upper lid of the shared head peaks outside the pupil and hangs
// low on the inside. Round the arch over the iris, leaving both corners
// in place. Only the moving lid has vertical travel in the blink track.
// Transfer the lift to every neutral scan and pay it back on closing.
export function archLids(scans, blink, at, P) {
  for (let i = 0; i < at.length; i++) {
    const j = 3 * i + 1, v = 3 * at[i], travel = -blink[j];
    if (travel < .0001) continue;
    const x = Math.abs(P[v]), y = P[v + 1];
    const arch = Math.exp(-(((x - .031) / .0108) ** 2));
    // The two layers at the outer corner sit a fraction of a
    // millimetre apart. Lift the upper one in proportion to its travel.
    const spread = sm(.038, .044, x);
    const lift = .00205 * arch * sm(.0001, .0015 + .0022 * spread, travel) * sm(1.891, 1.875, y);
    for (const d of scans) d[j] += lift;
    blink[j] -= lift;
  }
}
// Pairs on the inner rim, from the tear duct to the outside of the iris.
// The eyelashes attach farther apart and cannot serve as contact points.
// The neutral blink was fitted before each player's resting expression.
// Measure the remaining travel separately for each eye once per fitting.
const CONTACT = [
  [[2910, 3818], [4157, 4520], [3806, 2915]],
  [[2506, 2514], [4223, 4814], [2507, 2512]]
];
export function blinkFit(P, blink, nth) {
  return CONTACT.map(eye => {
    let extra = 0;
    for (const [upper, lower] of eye) {
      const drop = blink[3 * nth.get(lower) + 1] - blink[3 * nth.get(upper) + 1];
      const gap = P[3 * upper + 1] - P[3 * lower + 1];
      // Allow a small overlap between samples on the curved margins.
      if (drop > .001) extra = Math.max(extra, (gap + .00036) / drop - 1);
    }
    return Math.min(.16, extra);
  });
}

// Both halves of a face do the same: the shared smile was a third higher on his left. What is uneven about a man is his own, and comes from bearing.js. Eyelids are left alone, because they were fitted to the eyeballs
function even(E, names, at, P) {
  const C = .003, rows = new Map(), row = y => Math.floor(y / C), seen = []; at.forEach((v, i) => { if (P[v * 3 + 1] < 1.72 || P[v * 3 + 2] < 0) return; const k = row(P[v * 3 + 1]); seen.push(i); if (!rows.has(k)) rows.set(k, []); rows.get(k).push(i); });
  const pairs = []; for (const i of seen) { const v = at[i] * 3, x = -P[v], y = P[v + 1], z = P[v + 2]; let best = -1, m = C; for (let k = row(y) - 1; k <= row(y) + 1; k++) for (const j of rows.get(k) || []) { const w = at[j] * 3, d = len3(P[w] - x, P[w + 1] - y, P[w + 2] - z); if (d < m) { m = d; best = j; } } if (best >= 0) pairs.push([i, best, .5 * sm(.0028, .0012, m)]); }
  names.forEach((n, e) => { if (n === 'blink' || n === 'down') return; const d = E[e], o = d.slice(); for (const [i, j, k] of pairs) for (let q = 0; q < 3; q++) d[i * 3 + q] += ((q ? o[j * 3 + q] : -o[j * 3]) - o[i * 3 + q]) * k; });
}
// The upper lip clears the incisors while the lower lip follows their
// curve. The sides of the mouth turn back into the cheek as they rise.
// Work on the shared expression before firm() fixes the teeth in place.
function liftSmile(smile, i, x, y, z, jaw) {
  const a = Math.abs(x), h = y - MOUTH.y;
  if (a > .074 || h < -.032 || y >= 1.865 || z < .065) return;
  const front = sm(.065, .111, z) * sm(1.865, 1.846, y);
  const side = sm(.009, .029, a);
  const spread = sm(.054, .029, a);
  const band = front * spread * Math.exp(-((h / (.016 + .008 * side)) ** 2));
  const middle = Math.exp(-((a / .009) ** 2));
  const wing = Math.exp(-(((a - .016) / .008) ** 2));
  // The jaw track distinguishes the upper and lower lip where the
  // two rims turn into the mouth at the same height.
  const lower = sm(-.002, -.009, jaw);
  const arch = .00155 + .00028 * middle + .00342 * side - .00092 * sm(.021, .029, a);
  // Thin the lower lip from below as it stretches over the teeth.
  const roll = Math.exp(-(((h + .013) / .008) ** 2)) * sm(.022, .007, a) * sm(.114, .128, z);
  smile[i + 1] += band * (arch + .00046 * wing + lower * (.00063 * middle - .00176 * wing))
    + .00165 * roll;
  // Stretch the lip across the arch, keeping the centre over the
  // incisors. Roll the inner margin upward more than the outer edge.
  const edge = Math.exp(-((h / .0075) ** 2));
  smile[i + 1] += band * (.00125 * edge * (1 - lower) - .00065 * lower * middle);
  smile[i] += Math.sign(x) * band * (.00142 * side - .00185 * lower * wing);
  smile[i + 2] -= band * (.00045 + .00365 * side) + .00062 * roll;

  // The lifted cheek bunches on the outside of the nasolabial fold.
  // Follow the curve from the ala down towards the mouth corner.
  const line = a - .032 + h * (.17 + 11 * h);
  const pad = front * Math.exp(-(((h - .018) / .017) ** 2));
  const crease = pad * Math.exp(-((line / .005) ** 2));
  const mound = pad * Math.exp(-(((line - .011) / .011) ** 2));
  // The shared smile already raises the outer cheek by about 7 mm.
  // Preserve space between adjacent rows as they reach the lower lid.
  const cheek = front * Math.exp(-(((a - .041) / .024) ** 2) - ((h - .034) / .021) ** 2);
  const ala = front * Math.exp(-(((a - .014) / .008) ** 2) - ((h - .028) / .009) ** 2);
  smile[i] += Math.sign(x) * (.00175 * ala + .0025 * cheek);
  smile[i + 1] *= 1 - .26 * cheek;
  smile[i + 1] += .0016 * mound + .0006 * ala;
  smile[i + 2] += .0026 * cheek + .0018 * mound - .00165 * crease;
}

// E: the shapes, changed in place. names: which is which, at: which points of the mesh P they move. Everything goes by where a point is, so that no seam opens
export function soften(E, names, at, P) {
  even(E, names, at, P);
  const S = Object.fromEntries(names.map((n, i) => [n, E[i]])), { smile, effort, sad, focus, shut } = S;
  for (let i = 0; i < at.length; i++) {
    const o = i * 3, v = at[i] * 3, x = P[v], y = P[v + 1], z = P[v + 2], mouth = sm(1.850, 1.835, y), lids = sm(1.888, 1.880, y), below = sm(EYE + .001, EYE - .004, y), front = sm(.085, .110, z), u = (Math.abs(x) - MOUTH.x) / .013, w = (y - MOUTH.y) / .014, corner = Math.exp(-u * u - w * w) * front, middle = Math.exp(-((x / .017) ** 2) - ((y - MOUTH.y) / .013) ** 2) * front;
    // a smile goes out as much as up, and narrows the eyes from below
    const lid = focus[o + 1] * below; smile[o] *= 1 + .40 * mouth; smile[o + 1] = smile[o + 1] * (1 - .44 * mouth * sm(.006, .020, Math.abs(x))) + lid * (WOMEN ? .31 : .38);
    // The cheek rises and rounds under the outer eye, tapering off before the lid seam.
    if (!WOMEN) {
      const cheek = Math.exp(-(((Math.abs(x) - .043) / .022) ** 2) - ((y - 1.839) / .016) ** 2) * front * sm(1.862, 1.850, y);
      smile[o + 1] += .0032 * cheek;
      smile[o + 2] += .0018 * cheek;
    }
    const inner = Math.exp(-(((Math.abs(x) - .016) / .014) ** 2) - ((y - 1.896) / .012) ** 2) * front * sm(1.881, 1.890, y);
    focus[o] -= .0014 * Math.sign(x) * inner * sm(0, .009, Math.abs(x));
    sad[o + 1] += .002 * inner;
    // teeth on edge, but the corners don't hang
    effort[o] *= 1 - .15 * mouth; effort[o + 1] = effort[o + 1] * (1 - .30 * mouth) + .0026 * corner;
    for (let q = 0; q < 3; q++) sad[o + q] *= 1 - .55 * mouth; // disappointed, not in tears
    for (let q = 0; q < 3; q++) focus[o + q] *= 1 - .55 * lids; // a hard look is in the brow. The eyes stay open
    shut[o + 1] -= .0012 * middle; // the lips meet a little lower, halfway between where the two were
    if (WOMEN) {
      liftSmile(smile, o, x, y, z, S.jaw[o + 1]);
      // The lips part at the centre first. Keep the corners attached
      // to the cheek during a breath and ease the pull of the jaw.
      const side = sm(.005, .026, Math.abs(x)) * sm(.035, .026, Math.abs(x));
      const rim = side * sm(.105, .122, z) * sm(.019, .005, Math.abs(y - MOUTH.y));
      S.part[o + 1] *= 1 - .58 * rim;
      shut[o + 1] *= 1 - .39 * rim;
      const hinge = sm(.003, -.004, y - MOUTH.y);
      S.jaw[o + 1] *= 1 - .38 * rim * hinge;
    }
  } return E;
}
// The teeth and the tongue, which are pieces of their own inside the head: [upper, lower], each as [which of `at`, how firmly it is held (less where the gums are sewn to the lips), whether it is in front]. ix: the triangles of the head, up to end
export function teeth(ix, end, uv, at, P) {
  const up = new Map(), top = v => { while (up.get(v) !== v) v = up.get(v); return v; }; for (let i = 0; i < end; i++) if (!up.has(ix[i])) up.set(ix[i], ix[i]); for (let i = 0; i < end; i += 3) { up.set(top(ix[i]), top(ix[i + 1])); up.set(top(ix[i + 2]), top(ix[i + 1])); }
  const pieces = new Map(); at.forEach((v, i) => { if (!up.has(v)) return; const k = top(v); if (!pieces.has(k)) pieces.set(k, []); pieces.get(k).push(i); });
  const inside = l => l.every(i => { const u = uv[at[i] * 2], v = uv[at[i] * 2 + 1]; return u < .15 && v > .07 && v < .31; }), mine = [...pieces.values()].filter(inside), own = new Set(mine.flat()), near = Array.from(at, (_, i) => i).filter(i => { const v = at[i] * 3; return !own.has(i) && Math.abs(P[v]) < .045 && P[v + 1] > 1.785 && P[v + 1] < 1.825 && P[v + 2] > .06; });
  const far = (i, j) => { const a = at[i] * 3, b = at[j] * 3; return len3(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]); }, sewn = [...own].filter(i => near.some(j => far(i, j) < 2e-5)), out = [[], []];
  for (const l of mine) { const high = l.reduce((t, i) => t + P[at[i] * 3 + 1], 0) / l.length > MOUTH.y + .001; for (const i of l) out[high ? 0 : 1].push([i, sm(0, .004, sewn.reduce((m, j) => Math.min(m, far(i, j)), 1)), Math.abs(P[at[i] * 3]) < .012 && P[at[i] * 3 + 2] > .110]); } return out;
}
// No expression bends them: the upper ones stay where they are, and the lower ones only go with the jaw
export function firm(E, names, T) { T.forEach((l, low) => names.forEach((n, e) => { if (low && n === 'jaw') return; for (const [i, k] of l) for (let q = 0; q < 3; q++) E[e][i * 3 + q] *= 1 - k; })); return E; }
// Nor does a man's own mouth: whatever has moved it from `was` to d takes his teeth along in one piece
export function level(d, was, T) {
  for (const l of T) { const front = l.filter(([, , f]) => f), by = [0, 1, 2].map(q => front.reduce((t, [i]) => t + d[i * 3 + q] - was[i * 3 + q], 0) / front.length); for (const [i, k] of l) for (let q = 0; q < 3; q++) { const o = i * 3 + q; d[o] += (was[o] + by[q] - d[o]) * k; } } return d;
}
