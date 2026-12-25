// How a man stands about when nothing is happening: arms folded, hands behind his back, on his hips, or busy with the ball. These are drawn, not captured:
// the hands are placed on his own body and the rest of him goes on breathing as the clip has him. Plain maths, no three.js.
import { clamp, mix, sm, TAU } from '../math.js';
const sign = i => i ? -1 : 1; export const EASE = .55; // seconds to get into one of these and out of it again
/* A stance is made of
   feet: metres between his ankles, how far the leading foot is ahead, and how far each turns out, in radians
   base: the captured clip under it; len: how long he keeps it up in a game, in seconds
   hand(c, i, a): where hand i goes, 0 left and 1 right; a is the hand that leads. c holds places on his body (see places). p: the wrist, f: along the fingers, n: out of the palm,
     pole: where the elbow points [out, up, forward], fold: how far the fingers close, late: how long it waits for the other hand, clear: how far in front of him it swings on the way, in metres. Nothing for a hand that just hangs
   lean: forward, in radians */
export const STANDS = {
  // arms crossed, one hand on the other arm and one tucked in
  folded: { feet: [.34, .02, .16], base: 'idle', len: 6, lean: -.03, hand: (c, i, a) => { const g = sign(a); return i === a ? { p: c.chest(-g * .035, 1.330, .245), f: c.turn(-g * .90, .30, -.30), n: c.turn(g * .18, .10, -.98), pole: [.60, -.75, .20], fold: .22, late: .12, clear: .55 } : { p: c.chest(g * .050, 1.385, .195), f: c.turn(g * .90, .16, -.34), n: c.turn(-g * .22, .05, -.97), pole: [.62, -.75, .15], fold: .15, late: 0, clear: .55 }; } },
  // one hand holds the other wrist in the small of his back
  behind: { feet: [.31, 0, .15], base: 'idle', len: 5.5, lean: -.04, hand: (c, i, a) => { const g = sign(i), on = i === a; return { p: c.hips(g * (on ? .085 : .070), on ? 1.085 : 1.050, on ? -.188 : -.158), f: c.dir(-g * .88, on ? -.42 : -.46, on ? -.10 : -.04), n: c.dir(-g * .10, -.10, on ? .98 : -.98), pole: [.75, 0, -.65], fold: on ? .55 : .35, late: on ? .15 : 0, arc: true }; } },
  // one hand over the other below his belt
  front: { feet: [.30, 0, .13], base: 'idle', len: 5, lean: 0, hand: (c, i, a) => { const g = sign(i), on = i === a; return { p: c.hips(g * .080, on ? 1.035 : 1.020, on ? .205 : .180), f: c.dir(-g * .66, -.74, on ? .02 : .06), n: c.dir(-g * .22, -.12, -.97), pole: [.80, -.10, -.55], fold: on ? .30 : .18, late: on ? .10 : 0, clear: .30 }; } },
  // both hands on his hips
  hips: { feet: [.36, .03, .18], base: 'idle', len: 4.4, lean: 0, hand: (c, i) => onHip(c, i) },
  // one hand on his hip and the other arm hanging
  one: { feet: [.33, .06, .20], base: 'idle2', len: 5, lean: 0, hand: (c, i, a) => i === a ? onHip(c, i) : null },
  // working the stiffness out of his neck
  neck: { feet: [.33, 0, .15], base: 'idle', len: 4.2, lean: 0, hand: () => null, head: t => { const u = clamp((t - .3) / 3.4, 0, 1), a = u * TAU, k = sm(0, .15, u) * (1 - sm(.85, 1, u)); return [.16 * k + .24 * k * Math.cos(a), .34 * k * Math.sin(a), 0]; } },
  // nodding along to a song only he can hear
  bob: { feet: [.33, .03, .17], base: 'idle2', len: 6, lean: 0, hand: () => null, head: beat }
};
/* The same with a ball. ball(t, g): where it is, as [to his left, up, forward], once he has it there; g is 1 when the left hand leads. hold(c, i, a, t): as hand above, but p is
   measured from the ball if at is left out. turn: how fast he spins it, in radians a second, and up: about an upright axis */
export const TRICKS = {
  // from one hand to the other and back
  juggle: { feet: [.36, .03, .16], len: 6, ball: tossed },
  // spinning on the tip of a finger
  finger: { feet: [.34, .04, .17], len: 6.5, up: true, ball: (t, g) => [g * (.25 + .008 * Math.sin(t * 2.3)), 1.79 + .010 * Math.sin(t * 1.7), .37 + .009 * Math.cos(t * 2.9)] },
  // in one big hand, turned over and lifted a little to feel the weight of it
  palm: { feet: [.34, .05, .18], len: 6, ball: (t, g) => { const k = .5 - .5 * Math.cos(t * 1.15); return [g * mix(.31, .24, k), mix(.90, 1.13, k), mix(.20, .44, k)]; } },
  // on one hip, with the other hand on the other
  tuck: { feet: [.35, .04, .19], len: 6, ball: (t, g) => [g * .31, 1.10, .03] }
};
export const LONG = n => (STANDS[n] || TRICKS[n] || {}).len;
function onHip(c, i) { const g = sign(i); return { p: c.at(g * .262, 1.075, -.01), f: c.dir(-g * .45, -.50, .74), n: c.dir(-g * .9, .1, -.45), pole: [.95, .05, -.42], fold: .12, late: i * .06 }; }
// The head goes down on the beat and floats back up, further on every other one. [forward, to his left, turned to his left] in radians
export function beat(t) { const u = t * 1.55, k = u - Math.floor(u), n = Math.floor(u) % 2, down = Math.exp(-k * 3.2) * sm(0, .16, k); return [.05 + (n ? .17 : .25) * down, .035 * Math.sin(u * Math.PI), .03 * Math.sin(u * Math.PI / 2)]; }
// Up and across, then into the other hand, which gives under it and sends it back the way it came. Speed carries over from the air to the hand.
const FLY = .36, HAND = .30, SPAN = .165, G = 9.8; export const BEAT = FLY + HAND;
function tossed(t, g) { const n = Math.floor(t / BEAT), u = t - n * BEAT, s = g * (n % 2 ? -1 : 1); if (u < FLY) return [s * SPAN * (1 - 2 * u / FLY), 1.10 + G * u * (FLY - u) / 2, .37]; const w = (u - FLY) / HAND, k = w * (1 - w) * HAND; return [-s * (SPAN + 2 * SPAN / FLY * k), 1.10 - G * FLY / 2 * k, .37]; }
// Whether a hand has the ball at that moment. The free one waits where it will come down.
export function juggling(i, t, g) { const n = Math.floor(t / BEAT), u = t - n * BEAT, s = g * (n % 2 ? -1 : 1), mine = sign(i) === -s; if (u >= FLY && mine) return null; return [sign(i) * SPAN, 1.10 + (mine ? 0 : .055 * Math.sin(Math.PI * Math.min(1, u / BEAT))), .37]; }
// how far into it he is, from 0 to 1; late: a hand that waits for the other, and lets go first
export const into = (g, late = 0) => sm(0, EASE, g.t - late) * sm(late, EASE + late, g.len - g.t);
// Places on his body, in world space: at and dir go by the way he faces, chest and hips by his own trunk, whatever it is doing and however thick it is.
export function places(rig, { x, z, yaw }) {
  const { P, G, s: S, L: { C, H }, broad: b } = rig, c = Math.cos(yaw), s = Math.sin(yaw), to = (m, v) => [0, 1, 2].map(k => G[m + k * 3] * v[0] + G[m + k * 3 + 1] * v[1] + G[m + k * 3 + 2] * v[2]);
  const on = (n, w, d) => (l, u, f) => { const h = H[n], v = to(C[n] * 9, [(l - h[0]) * w, u - h[1], (f - h[2]) * d]), i = C[n] * 3; return [P[i] + v[0] * S, P[i + 1] + v[1] * S, P[i + 2] + v[2] * S]; };
  return { at: (l, u, f) => [x + c * l * b.hips + s * f, u * S, z - s * l * b.hips + c * f], dir: (l, u, f) => [c * l + s * f, u, -s * l + c * f], turn: (l, u, f) => to(C.Spine2 * 9, [l, u, f]), chest: on('Spine2', b.chest, b.deep), hips: on('Pelvis', b.hips, b.belly) };
}
