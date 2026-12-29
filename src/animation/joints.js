// What a man's joints allow. The clips keep to it by themselves; poses that are drawn, reached for or blended have to be held to it.
// Angles are in radians and vectors are in world space.
import { clamp, len, len2, sm } from '../math.js';
const R = Math.PI / 180, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, asin = x => Math.asin(clamp(x, -1, 1));
// v turned by t about the unit vector k
export const turned = (v, k, t) => { const c = Math.cos(t), s = Math.sin(t), x = cross(k, v), d = dot(k, v) * (1 - c); return [v[0] * c + x[0] * s + k[0] * d, v[1] * c + x[1] * s + k[1] * d, v[2] * c + x[2] * s + k[2] * d]; };
// the part of v square to the unit vector k, made a unit long
export const square = (v, k) => { const d = dot(v, k); return unit([v[0] - k[0] * d, v[1] - k[1] * d, v[2] - k[2] * d]); };
export const FOLD = 143 * R, KNEE = [3 * R, 128 * R]; // the most an elbow closes; how far a drawn knee opens and closes
// flex: the wrist bent toward the palm or the back of the hand. side: toward the thumb or the little finger.
// twist: how far the forearm turns the palm either way from the middle of its range, mid. in, out: the upper arm turned about its own length
// give: how far beyond what is easy a shoulder goes at all, whatever a pose asks for. At most this three times over, back, across and turned, which is just short of what strain() calls forced (1.5)
const GIVE = 10.8 * R, BACK = (Y, more = 0) => (52 - 24 * sm(-.6, .4, Y)) * R + more, ACROSS = (Z, more = 0) => (15 + 25 * sm(-.5, .1, Z)) * R + more; // how far behind him an upper arm goes, a good deal less so once it is level than hanging, and how far across his chest or, less far, into his own back
const WRIST = { flex: 72 * R, side: 32 * R }, FOREARM = { mid: 15 * R, twist: 88 * R }, SHOULDER = { in: -80 * R, out: 105 * R }, OVERHEAD = Y => (95 + 30 * (1 - sm(.6, .95, Y))) * R; // the last is how far a raised arm's forearm turns from folded back over his head: with the elbow only half up, a good deal further, until it points up or ahead
// How hard a place is for the shoulder. x, y and z are the chest's own axes: to his left, up and forward; g is 1 for the left arm and -1 for the right.
// u: along the upper arm, f: along the forearm. 0 is easy, and it climbs steeply beyond what he can do.
export function strain(x, y, z, u, f, g) {
  const X = dot(u, x) * g, Y = dot(u, y), Z = dot(u, z); let e = 0; const over = v => { if (v > 0) e += v * v * 14; };
  over(-asin(Z) - BACK(Y)); // behind him
  over(-asin(X) - ACROSS(Z)); // across the chest, or into his own back
  const bend = Math.sqrt(Math.max(0, 1 - dot(f, u) ** 2)); if (bend < .15) return e; const b = square(f, u), w = sm(.15, .5, bend), up = sm(.3, .8, Y);
  if (up < 1) { const k = cross([-y[0], -y[1], -y[2]], u), s = len(k), at = s > 1e-5 ? turned(z, unit(k), Math.atan2(s, -Y)) : z, r = Math.atan2(dot(cross(at, b), u), dot(at, b)) * g; over((r - SHOULDER.out) * w * (1 - up)); over((SHOULDER.in - r) * w * (1 - up)); } // turned about its own length: 0 is a hanging arm with the forearm folded forward, swung straight to where this one is
  if (up > 0) over((Math.acos(clamp(dot(b, square([-z[0] - x[0] * g * .8, -z[1] - x[1] * g * .8, -z[2] - x[2] * g * .8], u)), -1, 1)) - OVERHEAD(Y)) * w * up); // overhead, the forearm folds back and in over his head, never out or forward
  return e;
}
const wrapped = a => Math.atan2(Math.sin(a), Math.cos(a));
/* The arm a shoulder can really make: strain() says what is hard for it, and this is where it stops. x, y, z, u, f and g are as there. aim: from the shoulder to where the wrist should be, and l1 and l2 how long the upper arm and the forearm are.
   last: what this returned for that arm a frame ago, or nothing; most: how far it may turn since, in radians; loose: only the forearm is held back. Between as far in and as far out as it turns lies half a circle where no arm goes, so an arm that is asked to go from the one to the other takes the long way
   round, through where it can be, and that takes a moment. Returns { u, f, r, q, held }, the arm as it is to be, or null if this one will do */
export function shouldered(x, y, z, u, f, g, aim, l1, l2, last, most, loose) {
  let X = dot(u, x) * g, Y = dot(u, y), Z = dot(u, z), moved = false; const world = (a, b, c) => [0, 1, 2].map(k => x[k] * a * g + y[k] * b + z[k] * c);
  for (let n = loose ? 12 : 0; n < 12; n++) { // the upper arm: no further back, and no further across. Straight back or straight across there is no telling which way it should give, so a little out and down, or ahead
    const b = -Math.sin(BACK(Y, GIVE)), a = -Math.sin(ACROSS(Z, GIVE)); if (Z < b - 1e-6) { const k = b - Z, p = X + k * .2, q = Y - k * .3, m = Math.sqrt(1 - b * b) / (len2(p, q) || 1); X = p * m; Y = q * m; Z = b; moved = true; } if (X < a - 1e-6) { const k = a - X, p = Y - k * .1, q = Z + k * .3, m = Math.sqrt(1 - a * a) / (len2(p, q) || 1); X = a; Y = p * m; Z = q * m; moved = true; }
  }
  let U = u, F = f; if (moved) { U = unit(world(X, Y, Z)); const to = [0, 1, 2].map(k => aim[k] - U[k] * l1); F = len(to) > .05 * l2 ? unit(to) : f; }
  const bent = Math.sqrt(Math.max(0, 1 - dot(F, U) ** 2)); if (bent < .15) return moved ? { u: U, f: F, r: null, held: false } : null;
  // The forearm turns about the upper arm, and strain() has a rule for a low arm and one for a raised one. In between both hold a little, neither as strictly, and it has to be where they agree. r and q: how far it is turned, from where either measures
  const w = sm(.15, .5, bent), up = sm(.3, .8, Y), low = GIVE / Math.max(1e-6, w * (1 - up)), high = OVERHEAD(Y) + GIVE / Math.max(1e-6, w * up), b = square(F, U), angle = v => Math.atan2(dot(cross(v, b), U), dot(v, b)) * g, k = cross([-y[0], -y[1], -y[2]], U), s = len(k), now = angle(s > 1e-5 ? turned(z, unit(k), Math.atan2(s, -Y)) : z);
  let lo = SHOULDER.in - low, hi = SHOULDER.out + low, held = false; const free = hi - lo >= 2 * Math.PI, over = up > 0 && high < Math.PI, off = (a, b) => Math.max(0, Math.abs(wrapped(now - (a + b) / 2)) - (b - a) / 2); if (free && !over) return moved ? { u: U, f: F, r: null, held } : null;
  const at = wrapped(now - angle(square([-z[0] - x[0] * g * .8, -z[1] - x[1] * g * .8, -z[2] - x[2] * g * .8], U)));
  if (over) { const both = free ? [[at - high, at + high]] : [-1, 0, 1].map(n => [Math.max(lo, at + n * 2 * Math.PI - high), Math.min(hi, at + n * 2 * Math.PI + high)]).filter(([a, b]) => a <= b); if (both.length) [lo, hi] = both.reduce((p, q) => off(...q) < off(...p) ? q : p); } // two stretches of a circle can meet at both ends: whichever is nearer
  const mid = (lo + hi) / 2, half = (hi - lo) / 2, from = wrapped(now - mid), was = last && last.held ? clamp(wrapped((up > .5 ? last.q + at : last.r) - mid), -half, half) : null; let to = clamp(from, -half, half); held = to !== from; if (was != null && Math.abs(to - was) > most) { to = was + clamp(to - was, -most, most); held = true; }
  if (to !== from) { F = turned(F, U, (to - from) * g); moved = true; } const r = mid + to;
  return moved || held ? { u: U, f: F, r, q: r - at, held } : null;
}
// The hand a wrist can really make. fore: along the forearm, zero: where the palm looks with the forearm untwisted, f and n: the fingers and palm that
// are asked for. last: how this left him a frame ago, if it is not to turn or bend further than most since. Without that, a palm asked to look the way no forearm turns would flip from one end of its range to the other.
// Returns the nearest he can do as [fingers, palm, how that is turned and bent].
export function wristed(fore, zero, f, n, g, last = null, most = 0) {
  let k = cross(fore, f), s = len(k), a = Math.atan2(s, dot(fore, f)); k = s > 1e-6 ? unit(k) : unit(cross(fore, zero)); const flat = turned(n, k, -a), z0 = square(zero, fore), z1 = cross(fore, z0);
  let t = Math.atan2(dot(flat, z1), dot(flat, z0)) * g - FOREARM.mid; t = Math.atan2(Math.sin(t), Math.cos(t)); const m = Math.abs(t), T = FOREARM.twist; if (m > T) t = Math.sign(t) * T * (1 - sm(140 * R, 180 * R, m)); // half a turn out, either way round is as good: ease over from one to the other
  if (last) t = last[0] + clamp(t - last[0], -most, most); const at = t;
  t = (t + FOREARM.mid) * g; const palm = turned(z0, fore, t), side = cross(fore, palm), dir = cross(k, fore), fl0 = a * dot(dir, palm), dv0 = a * dot(dir, side), o = len2(fl0 / WRIST.flex, dv0 / WRIST.side), q = o > 1 ? 1 / o : 1; let fl = fl0 * q, dv = dv0 * q;
  if (last) { const x = fl - last[1], y = dv - last[2], l = len2(x, y); if (l > most) { fl = last[1] + x * most / l; dv = last[2] + y * most / l; } } const b = len2(fl, dv), now = [at, fl, dv]; if (b < 1e-6) return [fore, palm, now];
  const ax = unit(cross(fore, [0, 1, 2].map(i => palm[i] * fl + side[i] * dv))); return [turned(fore, ax, b), turned(palm, ax, b), now];
}
