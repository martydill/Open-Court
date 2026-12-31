import { WOMEN } from '../mode.js';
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
// Fit the proportions to the shared scan only after bones.js has used
// the relative measurements to choose the individual features.
export function skull(p) {
  const out = proportions(p);
  if (WOMEN) {
    out.low = .62 * out.low - .104;
    out.jaw = .80 * out.jaw - .052;
    out.cheek = .70 * out.cheek - .012;
    out.cran += .018;
  }
  return out;
}
// Where a face is measured (the lowest and highest y, and the furthest back), the width in metres from which it is held back, and the most it can come to
const WIDEST = { cheek: [1.840, 1.860, .03, .147, .157], jaw: [1.785, 1.810, -.02, .126, .139] };
// The same skull, but with cheeks and jaw no wider than looks right. Some scans are broad already, and a broad shape on top of that looks swollen. P: his head before it is bent, rest: the shared one, which says where on the face a point is, at: which points to go by
export function eased(k, P, rest, at) {
  const out = { ...k }; for (const m in WIDEST) { const [low, high, back, from, most] = WIDEST[m]; let a = 9, b = -9; for (const v of at) { const x = P[v * 3], y = rest[v * 3 + 1]; if (y > low && y < high && rest[v * 3 + 2] > back) { a = Math.min(a, x); b = Math.max(b, x); } } const w = b - a, slim = SLIM[m] * 2 * past(w / 2), want = w * (1 + k[m]) - slim, room = most - from; if (want > from) out[m] = (from + room * (1 - Math.exp((from - want) / room)) + slim) / w - 1; } return out;
}
const soft = t => t > 0 ? t * t / (t + .010) : 0, bell = (d, r) => Math.exp(-(d / r) * (d / r)); // soft: grows from 0 without a corner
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
    o[2] -= g * sm(.018, .095, z) * (.005 * lower + .004 * chin);
    o[1] += g * sm(.015, .060, z) * sm(.012, .057, Math.abs(x)) * .003 * lower;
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
