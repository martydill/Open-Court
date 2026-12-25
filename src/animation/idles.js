// How a man stands about when nothing is happening: arms folded, hands behind his back, on his hips, or busy with the ball. These are drawn, not captured:
// the hands are placed on his own body and the rest of him goes on breathing as the clip has him. Plain maths, no three.js.
import { clamp, mix, sm, TAU } from '../math.js';
const sign = i => i ? -1 : 1; export const EASE = .55; // seconds to get into one of these and out of it again
/* A stance is made of
   feet: metres between his ankles, how far the leading foot is ahead, and how far each turns out, in radians
   base: the captured clip under it; len: how long he keeps it up in a game, in seconds
   hand(c, i, a): where hand i goes, 0 left and 1 right; a is the hand that leads. c holds places on his body (see places). p: the wrist, f: along the fingers, n: out of the palm,
     pole: where the elbow points [out, up, forward], fold: how far the fingers close, late: how long it waits for the other hand, clear: how far in front of him it swings on the way, in metres. Nothing for a hand that just hangs
   lean: forward, in radians; round: how far his shoulders are drawn forward, in radians */
/* Crossed arms, as [the arm on top, the one below], written with the left arm on top and mirrored when the right one is. p, f and n go by his chest; at is what p is measured from instead:
   his face, or the other elbow. They were fitted to the mesh, so that the hands and forearms lie on the arms and the shirt instead of over or inside them. */
const FOLDED = [{ p: [-.061, 1.388, .240], f: [-.81, .37, -.46], n: [.16, -.15, -.98], pole: [.80, -.86, .21], fold: .18 }, { p: [.080, 1.423, .199], f: [.87, .35, -.35], n: [-.49, .17, -.86], pole: [.70, -.52, .11], fold: .22 }];
const TIGHT = [{ p: [-.080, 1.389, .244], f: [-.77, .50, -.40], n: [-.28, -.03, -.96], pole: [.91, -.86, .16], fold: .53 }, { p: [.100, 1.454, .188], f: [.97, .05, -.25], n: [.28, -.12, -.95], pole: [.30, -.80, .49], fold: .80 }];
const LOW = [{ p: [-.026, 1.275, .253], f: [-.82, -.46, -.33], n: [-.29, -.10, -.95], pole: [.73, -.55, 0], fold: .23 }, { p: [.022, 1.214, .192], f: [1, -.03, -.05], n: [.03, .10, -.99], pole: [1.50, -.10, .16], fold: .28 }];
const CHIN = [{ at: 'elbow', p: [.138, -.080, .018], f: [-.95, .19, -.24], n: [-.35, .39, -.85], pole: [.63, -.72, -.05], fold: .43 }, { at: 'face', p: [-.042, -.188, .141], f: [.20, .97, -.12], n: [.36, .10, -.93], pole: [-.11, -.72, .84], fold: .66 }];
export const STANDS = {
  // arms crossed: the hand on top lies against the other arm and the one below is tucked in beside the ribs
  folded: { feet: [.34, .02, .16], base: 'idle', len: 6, lean: -.03, round: .18, hand: crossed(FOLDED) },
  // the same, higher and tighter, on a wider stance, with both hands closed
  tight: { feet: [.42, 0, .20], base: 'idle', len: 6, lean: -.05, round: .20, hand: crossed(TIGHT) },
  // loosely over his belly, one hand holding the other forearm
  low: { feet: [.32, .05, .19], base: 'idle2', len: 6, lean: 0, round: .08, hand: crossed(LOW) },
  // one arm across him, holding up the elbow of the other, and his fist at his chin
  chin: { feet: [.33, .04, .18], base: 'idle', len: 5.5, lean: 0, round: .10, hand: crossed(CHIN) },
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
// the lower arm goes in first and comes out last
function crossed(two) { return (c, i, a) => { const h = two[i === a ? 0 : 1], g = sign(a), [l, u, f] = h.p, face = h.at === 'face', way = face ? c.turnHead : c.turn; return { p: face ? c.face(g * l, u, f) : h.at === 'elbow' ? c.elbow(1 - i, g * l, u, f) : c.chest(g * l, u, f), f: way(g * h.f[0], h.f[1], h.f[2]), n: way(g * h.n[0], h.n[1], h.n[2]), pole: h.pole, fold: h.fold, late: i === a ? .14 : 0, clear: .30 }; }; }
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
// Places on his body, in world space: at and dir go by the way he faces, chest and hips by his own trunk, whatever it is doing and however thick it is, face by his head and elbow by one of his elbows, as they were a frame ago.
// They are measured on a player; a figure with a skeleton of its own (see characters/bench.js) has them in the same places on him, unless raw is set.
export function places(rig, { x, z, yaw }, raw) {
  const { P, G, s: S, L: { C, H }, broad: b } = rig, like = raw ? null : rig.L.like, k = like ? rig.L.size : 1, R = like ? like.H : H, c = Math.cos(yaw), s = Math.sin(yaw), to = (m, v) => [0, 1, 2].map(k => G[m + k * 3] * v[0] + G[m + k * 3 + 1] * v[1] + G[m + k * 3 + 2] * v[2]);
  const from = (n, v) => { const i = C[n] * 3; return [P[i] + v[0] * S * k, P[i + 1] + v[1] * S * k, P[i + 2] + v[2] * S * k]; }, on = (n, w, d) => (l, u, f) => { const h = R[n]; return from(n, to(C[n] * 9, [(l - h[0]) * w, u - h[1], (f - h[2]) * d])); }, turn = (l, u, f) => to(C.Spine2 * 9, [l, u, f]), turnHead = (l, u, f) => to(C.Head * 9, [l, u, f]);
  return { at: (l, u, f) => [x + (c * l * b.hips + s * f) * k, u * S * k, z + (c * f - s * l * b.hips) * k], dir: (l, u, f) => [c * l + s * f, u, -s * l + c * f], turn, turnHead, chest: on('Spine2', b.chest, b.deep), hips: on('Pelvis', b.hips, b.belly),
    face: (l, u, f) => from('Head', turnHead(l, u + .095, f + .035)), elbow: (i, l, u, f) => from(i ? 'R Forearm' : 'L Forearm', turn(l, u, f)) };
}
