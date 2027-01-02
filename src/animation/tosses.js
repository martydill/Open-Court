// A catch carries on at the incoming speed, then the hand rolls under
// the ball and pushes it back up. Heights are in the rig's units.
import { mix, sm, TAU } from '../math.js';
import { GRAVITY } from '../game/court.js';
import { curve } from './dunks.js';

function carry(a, b, v, w, duration, u) {
  return mix(a, b, u * u * (3 - 2 * u)) + duration * u * (1 - u) * ((1 - u) * v - u * w);
}

// Count from the first release. A small offset on each release varies
// the rhythm without accumulating drift or rolling the game's dice.
export const BEAT = .66;
const release = (n, seed) => n * BEAT + (n ? .048 * Math.sin(n * 1.87 + seed * TAU) : 0);
function beat(t, seed) {
  const n = Math.floor(t / BEAT);
  return t < release(n, seed) ? n - 1 : t >= release(n + 1, seed) ? n + 1 : n;
}

function flight(n, seed, size) {
  const phase = n * 2.43 + seed * TAU, lift = Math.sin(phase), wide = Math.cos(phase * .7);
  const start = release(n, seed), duration = .365 + .032 * lift;
  const out = .144 + .012 * wide, reach = .205 + .021 * wide;
  return { start, end: start + duration, duration, out, reach,
    y: 1.29 + .018 * wide, z: .38 + .016 * lift,
    across: (out + reach) / duration, up: GRAVITY * duration / (2 * size) };
}

// Begin with the ball down in the first palm. Finish in the dip after
// the last complete flight, even when the gesture has an arbitrary length.
function dipAfter(n, seed) {
  return mix(flight(n, seed, 1).end, release(n + 1, seed), .45);
}
export function lastCatch(end, seed) {
  if (end === Infinity) return end;
  const n = beat(end, seed), dip = dipAfter(n, seed);
  return dip <= end ? dip : dipAfter(n - 1, seed);
}

// If play resumes during a throw, catch that one and skip the return.
export function finishToss(t, seed) {
  return Math.max(t, dipAfter(beat(t, seed), seed));
}

export function juggleTime(t, last) {
  // Ease only within the palm so time runs normally throughout flight.
  const ease = x => x < 0 ? 0 : x < .08 ? x * x / .16 : x - .04;
  if (t < -.10) return -.14 + ease(t + .18);
  return t > last - .04 ? last - ease(last - t + .04) : t;
}

export function backspin(t, seed) {
  const n = beat(t, seed), a = flight(n, seed, 1), next = release(n + 1, seed);
  const give = sm(a.end, a.end + .1, t), push = sm(next - .1, next, t);
  return 2.8 * (1 - give + push);
}

export function tossed(t, g, q, loose, seed = 0, size = 1) {
  const n = beat(t, seed), a = flight(n, seed, size), s = n % 2 ? -g : g;
  if (t < a.end) {
    const u = t - a.start;
    return [s * (a.out - a.across * u), a.y + GRAVITY * u * (a.duration - u) / (2 * size), a.z];
  }
  const b = flight(n + 1, seed, size), span = b.start - a.end, u = (t - a.end) / span;
  return [-s * carry(a.reach, b.out, a.across, -b.across, span, u),
    carry(a.y, b.y, -a.up, b.up, span, u),
    carry(a.z, b.z, 0, 0, span, u) - .032 * Math.sin(Math.PI * u) ** 2];
}

// Palm angle from facing up, fingers in, fingers up, spread. The wrist
// finishes its turn after release. The fingers relax until the next reach.
const CUP = [[0, 50, .08, .02, 1], [.42, 17, .07, -.13, 1], [.76, 25, .19, -.04, 1], [1, 47, .39, .16, 1]];
const FREE = [[0, 47, .39, .16, 1], [.10, 73, .72, .22, .90], [.32, 69, .40, -.34, .30],
  [.58, 55, .18, -.28, .26], [.86, 53, .10, .07, .94], [1, 50, .08, .02, 1]];

export function juggling(i, t, g, seed = 0, size = 1) {
  const s = i ? -1 : 1, n = beat(t, seed), throwing = s === (n % 2 ? -g : g);
  const a = flight(throwing ? n : n - 1, seed, size), b = flight(throwing ? n + 1 : n, seed, size);
  const held = t >= b.end;
  const u = held ? (t - b.end) / (release(n + 1, seed) - b.end) : (t - a.start) / (b.end - a.start);
  const k = j => curve(held ? CUP : FREE, u, j);
  // Let the empty hand follow the ball briefly, fall back toward the
  // body, then rise to meet the catch already moving down and out.
  const follow = (t - a.start) * (1 - sm(0, .15, t - a.start));
  const meet = (b.end - t) * (1 - sm(0, .13, b.end - t));
  const rest = sm(.09, .44, u) * (1 - sm(.56, .92, u)), over = sm(.15, .85, u);
  const at = held ? null : [
    s * (mix(a.out, b.reach, over) - a.across * follow - b.across * meet + .062 * rest),
    mix(a.y, b.y, over) + a.up * follow + b.up * meet - .145 * rest,
    mix(a.z, b.z, over) - .09 * rest];
  return { held, at, roll: k(1) * Math.PI / 180, in: k(2), up: k(3), open: k(4) };
}

// The hips lead the transfer toward the receiving side. The knees
// compress after contact and the shoulders rise through the next push.
export function catching(t, q, loose, seed = 0) {
  const n = beat(t, seed), a = flight(n, seed, 1), s = n % 2 ? 1 : -1;
  const side = lag => s * (2 * sm(a.start + .07 + lag, a.end + .10 + lag, t) - 1);
  const dip = sm(a.end - .07, a.end + .105, t) * (1 - sm(a.end + .105, release(n + 1, seed), t));
  const lift = 1 - sm(0, .22, Math.abs(t - release(Math.round(t / BEAT), seed)));
  return [.083 * side(.06), .009 + .023 * dip, .033 * side(.035), .003 + .018 * dip, 0, .085 * lift,
    .026 * side(-.045), .025 * dip - .015 * lift, .018 * side(.085), .052 * side(0)];
}

// Two short vertical tosses, the second a little lower. While the ball
// is free, the hands finish the push and open up underneath it.
export function selfToss(t, size) {
  const first = .29, catch1 = .71, second = .98, catch2 = 1.34;
  const high = 1.31, low = 1.28, v = GRAVITY * (catch1 - first) / (2 * size), w = GRAVITY * (catch2 - second) / (2 * size);
  if (t < first) return { y: carry(1.17, high, 0, v, first, t / first), air: 0 };
  if (t >= catch1 && t < second) return { y: carry(high, low, -v, w, second - catch1, (t - catch1) / (second - catch1)), air: 0 };
  if (t >= catch2) return { y: carry(low, 1.16, -w, 0, .16, Math.min(1, (t - catch2) / .16)), air: 0 };
  const start = t < catch1 ? first : second, end = t < catch1 ? catch1 : catch2;
  const up = t < catch1 ? v : w, height = t < catch1 ? high : low;
  const fly = t - start, left = end - t, u = fly / (end - start);
  const follow = fly * (1 - sm(0, .14, fly)), meet = left * (1 - sm(0, .12, left));
  const open = Math.sin(Math.PI * u) ** 2;
  const y = height + up * (follow + meet) - .055 * open;
  return { y, air: Math.max(0, height + GRAVITY * fly * left / (2 * size) - y), open, flick: follow * 6 };
}
