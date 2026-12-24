// What a man's joints allow. The clips keep to it by themselves; poses that are drawn, reached for or blended have to be held to it.
// Angles are in radians and vectors are in world space.
import { clamp, sm } from '../math.js';
const R = Math.PI / 180, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(a[0], a[1], a[2]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, asin = x => Math.asin(clamp(x, -1, 1));
// v turned by t about the unit vector k
export const turned = (v, k, t) => { const c = Math.cos(t), s = Math.sin(t), x = cross(k, v), d = dot(k, v) * (1 - c); return [v[0] * c + x[0] * s + k[0] * d, v[1] * c + x[1] * s + k[1] * d, v[2] * c + x[2] * s + k[2] * d]; };
// the part of v square to the unit vector k, made a unit long
export const square = (v, k) => { const d = dot(v, k); return unit([v[0] - k[0] * d, v[1] - k[1] * d, v[2] - k[2] * d]); };
export const FOLD = 143 * R, KNEE = [3 * R, 128 * R]; // the most an elbow closes; how far a drawn knee opens and closes
// flex: the wrist bent toward the palm or the back of the hand. side: toward the thumb or the little finger.
// twist: how far the forearm turns the palm either way from the middle of its range, mid. in, out: the upper arm turned about its own length
const WRIST = { flex: 72 * R, side: 32 * R }, FOREARM = { mid: 15 * R, twist: 88 * R }, SHOULDER = { in: -80 * R, out: 105 * R }, OVERHEAD = 95 * R;
// How hard a place is for the shoulder. x, y and z are the chest's own axes: to his left, up and forward; g is 1 for the left arm and -1 for the right.
// u: along the upper arm, f: along the forearm. 0 is easy, and it climbs steeply beyond what he can do.
export function strain(x, y, z, u, f, g) {
  const X = dot(u, x) * g, Y = dot(u, y), Z = dot(u, z); let e = 0; const over = v => { if (v > 0) e += v * v * 14; };
  over(-asin(Z) - (52 - 24 * sm(0, .8, Y)) * R); // behind him, and less so with the arm up
  over(-asin(X) - (15 + 25 * sm(-.5, .1, Z)) * R); // across the chest, or into his own back
  const bend = Math.sqrt(Math.max(0, 1 - dot(f, u) ** 2)); if (bend < .15) return e; const b = square(f, u), w = sm(.15, .5, bend), up = sm(.3, .8, Y);
  if (up < 1) { const k = cross([-y[0], -y[1], -y[2]], u), s = len(k), at = s > 1e-5 ? turned(z, unit(k), Math.atan2(s, -Y)) : z, r = Math.atan2(dot(cross(at, b), u), dot(at, b)) * g; over((r - SHOULDER.out) * w * (1 - up)); over((SHOULDER.in - r) * w * (1 - up)); } // turned about its own length: 0 is a hanging arm with the forearm folded forward, swung straight to where this one is
  if (up > 0) over((Math.acos(clamp(dot(b, square([-z[0] - x[0] * g * .8, -z[1] - x[1] * g * .8, -z[2] - x[2] * g * .8], u)), -1, 1)) - OVERHEAD) * w * up); // overhead, the forearm folds back and in over his head, never out or forward
  return e;
}
// The hand a wrist can really make. fore: along the forearm, zero: where the palm looks with the forearm untwisted, f and n: the fingers and palm that
// are asked for. Returns the nearest he can do as [fingers, palm].
export function wristed(fore, zero, f, n, g) {
  let k = cross(fore, f), s = len(k), a = Math.atan2(s, dot(fore, f)); k = s > 1e-6 ? unit(k) : unit(cross(fore, zero)); const flat = turned(n, k, -a), z0 = square(zero, fore), z1 = cross(fore, z0);
  let t = Math.atan2(dot(flat, z1), dot(flat, z0)) * g - FOREARM.mid; t = Math.atan2(Math.sin(t), Math.cos(t)); const m = Math.abs(t), T = FOREARM.twist; if (m > T) t = Math.sign(t) * T * (1 - sm(140 * R, 180 * R, m)); // half a turn out, either way round is as good: ease over from one to the other
  t = (t + FOREARM.mid) * g; const palm = turned(z0, fore, t), side = cross(fore, palm), dir = cross(k, fore), fl = a * dot(dir, palm), dv = a * dot(dir, side), o = Math.hypot(fl / WRIST.flex, dv / WRIST.side), q = o > 1 ? 1 / o : 1, b = Math.hypot(fl, dv) * q; if (b < 1e-6) return [fore, palm];
  const ax = unit(cross(fore, [0, 1, 2].map(i => palm[i] * fl + side[i] * dv))); return [turned(fore, ax, b), turned(palm, ax, b)];
}
