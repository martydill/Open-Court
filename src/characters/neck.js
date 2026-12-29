// The neck of the shared player mesh. It came as a plain pipe, as wide as the jaw above it. Here it gets a waist, the two muscles that run from behind the ears to the notch of the breastbone with a hollow on either side of each, and an Adam's apple.
// It is a bend of the space the neck is in, done once when the mesh is loaded, so the head, the body and the collar go through the same one and still meet. Plain maths, no three.js.
import { sm } from '../math.js';
export const SLIM = { wide: .13, deep: .05 }; // how much narrower and shallower it is at the thinnest
const bell = (x, c, w) => Math.exp(-(((x - c) / w) ** 2)), MID = -.020; // MID: where the middle of the neck is, from front to back
const LOW = 1.585, HIGH = 1.800, ROOM = .122; // what lies outside of this stays as it was
// How much of the bend there is: none at the shoulders, on the jaw or on the skull. Under the chin it ends lower than below the ears
const much = (y, z) => { const jaw = HIGH - .032 * sm(.010, .085, z); return sm(1.610, 1.700, y) * sm(jaw, jaw - .048, y); };
// Where on the neck the edge of the muscle lies at a height, in radians from the front
const band = y => { const t = sm(LOW + .015, 1.785, y); return .16 + 1.62 * t; };
export function shape([x, y, z]) {
  const r = Math.hypot(x, z - MID); if (y < LOW || y > HIGH || r > ROOM) return [x, y, z]; const edge = sm(ROOM, ROOM - .026, r), k = much(y, z) * edge, a = Math.atan2(Math.abs(x), z - MID), b = band(y);
  const cords = sm(LOW, 1.625, y) * sm(HIGH - .032 * sm(.010, .085, z), 1.740, y) * edge; // the muscles reach further down
  const out = cords * (.0034 * bell(a, b, .17) - .0030 * bell(a, b - .42, .20) * sm(.25, .55, b) - .0022 * bell(a, b + .42, .22)) + .0045 * edge * bell(y, 1.708, .013) * bell(x, 0, .011) * sm(.02, .05, z), c = r > 1e-6 ? out / r : 0;
  return [x * (1 - SLIM.wide * k + c), y, MID + (z - MID) * (1 - SLIM.deep * k + c)];
}
// P: points, N: normals as signed bytes. Every point near the neck goes along, whatever it belongs to
export function carve(P, N) {
  const E = 5e-4; for (let o = 0; o < P.length; o += 3) {
    const p = [P[o], P[o + 1], P[o + 2]]; if (p[1] < LOW || p[1] > HIGH || Math.hypot(p[0], p[2] - MID) > ROOM) continue; const q = shape(p); // the way it faces turns with the surface: across two directions that lie in it
    const n = [N[o], N[o + 1], N[o + 2]], side = Math.abs(n[1]) < 100 ? [0, 1, 0] : [1, 0, 0], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
    const u = unit(cross(side, n)), v = unit(cross(n, u)), go = d => { const a = shape(p.map((x, i) => x + d[i] * E)), b = shape(p.map((x, i) => x - d[i] * E)); return a.map((x, i) => x - b[i]); }, m = unit(cross(go(u), go(v)));
    for (let i = 0; i < 3; i++) { P[o + i] = q[i]; N[o + i] = Math.round(m[i] * 127); }
  }
}
