// How a man stands about when nothing is happening: arms folded, hands behind his back, on his hips, or busy with the ball. These are drawn, not captured:
// the hands are placed on his own body and the rest of him goes on breathing as the clip has him. Plain maths, no three.js.
import { clamp, mix, sm, TAU } from '../math.js';
import { CT } from '../game/court.js';
import { curve } from './dunks.js';
import { tossed, catching } from './tosses.js';
export { BEAT, juggling } from './tosses.js';
import { WOMEN } from '../mode.js';
import { jerseyFront } from './cloth.js';
const sign = i => i ? -1 : 1; export const EASE = .55; // seconds to get into one of these and out of it again
/* A stance is made of
   feet: metres between his ankles, how far the leading foot is ahead, and how far each turns out, in radians
   base: the captured clip under it; len: how long he keeps it up in a game, in seconds
   hand(c, i, a): where hand i goes, 0 left and 1 right; a is the hand that leads. c holds places on his body (see places). p: the wrist, f: along the fingers, n: out of the palm,
     pole: where the elbow points [out, up, forward], fold: how far the fingers close, late: how long it waits for the other hand, clear: how far in front of him it swings on the way, in metres. Nothing for a hand that just hangs
   body: what the rest of him does meanwhile, see TRICKS; without one he only moves his weight from leg to leg, see easy
   lean: forward, in radians; round: how far his shoulders are drawn forward, in radians */
/* Crossed arms, as [the arm on top, the one below], written with the left arm on top and mirrored when the right one is. p, f and n go by his chest; at is what p is measured from instead:
   his face, or the other elbow. Drawn from photographs: the forearms lie one above the other across his shirt, the top wrist reaches the other arm, and the lower hand is out of sight behind the top elbow. */
const UNDER = { p: [.064, 1.288, .170], f: [.80, .24, -.55], n: [-.45, 0, -.89], pole: [.90, -.70, .10], fold: .05 };
const FOLDED = [{ p: [-.108, 1.386, .197], f: [-.76, 0, -.65], n: [.60, -.10, -.79], pole: [1, -.62, .20], fold: .05 }, UNDER];
const HELD = [{ p: [-.143, 1.392, .187], f: [-.84, .34, -.43], n: [.10, -.10, -.98], pole: [1, -.65, .20], fold: .03 }, UNDER];
const LOW = [{ p: [-.090, 1.265, .250], f: [-.86, .12, -.50], n: [0, -.25, -.96], pole: [.80, -.40, 0], fold: .12 }, { p: [.078, 1.227, .172], f: [.78, .24, -.58], n: [-.50, 0, -.86], pole: [.80, -.40, 0], fold: .10 }];
const CHIN = [{ at: 'elbow', p: [.100, -.072, 0], f: [-.94, .10, -.32], n: [-.10, .80, -.59], pole: [.63, -.72, -.05], fold: .30 }, { at: 'face', p: [-.042, -.188, .141], f: [.20, .97, -.12], n: [.36, .10, -.93], pole: [-.11, -.72, .84], fold: .66 }];
export const STANDS = {
  // arms crossed, with both hands tucked in between the other arm and his ribs
  folded: { feet: [.34, .02, .16], base: 'idle', len: 6, lean: -.03, round: .22, hand: crossed(FOLDED) },
  // the same on a wider stance, with the hand on top open against the outside of the other arm
  held: { feet: [.42, 0, .20], base: 'idle', len: 6, lean: -.05, round: .20, hand: crossed(HELD) },
  // loosely over his belly, one hand over the other elbow
  low: { feet: [.32, .05, .19], base: 'idle2', len: 6, lean: 0, round: .10, body: quiet, hand: crossed(LOW) },
  // one arm across him, with the elbow of the other in his palm and that fist at his chin
  chin: { feet: [.33, .04, .18], base: 'idle', len: 5.5, lean: 0, round: .10, hand: crossed(CHIN) },
  // one hand holds the other wrist in the small of his back
  behind: { feet: [.31, 0, .15], base: 'idle', len: 5.5, lean: -.04, hand: (c, i, a) => { const g = sign(i), on = i === a; return { p: c.hips(g * (on ? .085 : .070), on ? 1.085 : 1.050, on ? -.188 : -.158), f: c.dir(-g * .88, on ? -.42 : -.46, on ? -.10 : -.04), n: c.dir(-g * .10, -.10, on ? .98 : -.98), pole: [.75, 0, -.65], fold: on ? .55 : .35, late: on ? .15 : 0, arc: true }; } },
  // one hand over the other below his belt
  front: { feet: [.30, 0, .13], base: 'idle', len: 5, lean: 0, body: quiet, hand: (c, i, a) => { const g = sign(i), on = i === a; return { p: c.hips(g * .080, on ? 1.035 : 1.020, on ? .205 : .180), f: c.dir(-g * .66, -.74, on ? .02 : .06), n: c.dir(-g * .22, -.12, -.97), pole: [.80, -.10, -.55], fold: on ? .30 : .18, late: on ? .10 : 0, clear: .30 }; } },
  // both hands on his hips
  hips: { feet: [.36, .03, .18], base: 'idle', len: 4.4, lean: 0, hand: (c, i) => onHip(c, i) },
  // one hand on his hip and the other arm hanging
  one: { feet: [.33, .06, .20], base: 'idle2', len: 5, lean: 0, hand: (c, i, a) => i === a ? onHip(c, i) : null },
  // working the stiffness out of his neck
  neck: { feet: [.33, 0, .15], base: 'idle', len: 4.2, lean: 0, hand: () => null, body: loosening },
  // nodding along to a song only he can hear
  bob: { feet: [.33, .03, .17], base: 'idle2', len: 6, lean: 0, hand: () => null, body: grooving, head: beat }
};
/* The same with a ball. ball(t, g): where it is, as [to his left, up, forward], once he has it there; g is 1 when the left hand leads. hold(c, i, a, t): as hand above, but p is
   measured from the ball if at is left out. up: he spins it about an upright axis
   body(t, q, loose, seed): what the rest of him does meanwhile, so that he isn't a statue with one busy arm: [chest turned to the side of the leading hand, leaning forward, leaning to that side, hips lowered in metres, bent from the hips,
     shoulders raised from 0 to 1, hips moved over his feet to that side in metres, then his head: forward, over to that side, turned to it], in radians. q: seconds since he last gave the ball a push, less than nothing if he is about to.
     loose: how far the spin has run down since, from 0 to 1. seed: from 0 to 1, his own, so that no two men keep time. ball gets all of these too, then his size */
export const TRICKS = {
  // from one hand to the other and back
  juggle: { feet: [.36, .03, .16], len: 6, ball: tossed, body: catching },
  // spinning on the tip of a finger
  finger: { feet: [.34, .04, .17], len: 6.5, up: true, body: balancing, ball: (t, g, q = 9, loose = 0) => { const w = mix(.006, .020, loose), k = shoved(q); return [g * (.25 + w * Math.sin(t * WANDER) + .014 * k), 1.79 + .010 * Math.sin(t * 1.7) - .012 * k, .37 + w * Math.cos(t * 2.9) + .010 * k]; } },
  // in one big hand, turned over and lifted a little to feel the weight of it
  palm: { feet: [.34, .05, .18], len: 6, body: weighing, ball: (t, g, q, loose, seed = 0) => {
    const k = raised(t, seed), reach = raised(t - .09, seed);
    return [g * (.31 - .07 * k + .025 * Math.sin(k * Math.PI)), .90 + .23 * k, .20 + .24 * reach];
  } },
  // The hip scales with the player, the radius of the ball stays the same.
  tuck: { feet: [.35, .04, .19], len: 6, body: easy, ball: (t, g, q, loose, seed = 0, size = 1) => [g * (CT.B + .16 * size + easy(t, q, loose, seed)[6]), 1.10, .03] }
};
// A ball spinning on his finger. Every so often the other hand slaps it to keep it going: he sinks and turns away first, his hips go before his chest and his chest before his hand, and he comes to rest again last of all.
// The slower it spins the more it wanders, and he goes after it with his hips and his trunk.
export const SLAP = .52, WIND = .55; // seconds his hand takes over one, and how long before it he begins to get ready
const WANDER = 2.3, LAG = .22; // how quickly the ball drifts to and fro, and how far he is behind it, in seconds
const HIT = [[-WIND, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [-.20, -.13, .015, -.020, .015, .010, .05, -.026, .02, 0, .05], [.02, -.06, .040, .005, .024, .020, .12, .006, .05, .02, .02], [.20, .20, .050, .035, .010, .020, .16, .022, .03, .04, -.07], [.46, .11, .020, .020, .007, .008, .08, .014, -.03, .02, -.05], [.80, -.02, -.006, -.004, .004, 0, 0, -.004, .012, -.005, .01], [1.20, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]];
// when he gives it the k-th push, in seconds: not quite as regular as a clock, and different from man to man
export const slapAt = (k, seed) => 1 + 2.9 * k + (k ? .28 * Math.sin(k * 2.4 + seed * 6) : 0);
// how far the ball still gives way to the push it has had
const shoved = q => sm(.12, .26, q) * (1 - sm(.30, .95, q));
function balancing(t, q, loose) {
  const w = mix(.35, 1, loose), after = Math.sin((t - LAG) * WANDER), far = Math.cos((t - LAG) * 2.9), slow = Math.sin(t * .83 + .4), v = [.020 * slow, .014 * w * far, .024 * w * after, .006 + .006 * w * Math.sin(t * 1.7 + 1), 0, .05, .016 * w * Math.sin((t - LAG * .5) * WANDER) + .014 * slow, .02 * w * far, .025 * w * Math.sin((t - LAG * 1.7) * WANDER), 0];
  return v.map((x, k) => x + curve(HIT, q, k + 1));
}
// Load the arm, lift, let the wrist settle and lower the ball more slowly.
// A second lift is smaller. Both ends of the cycle are at rest.
const LIFT = [[0, 0], [.42, -.035], [1.42, 1], [1.76, .94], [2.18, .92],
  [3.63, .04], [4.12, 0], [4.75, .22], [5.65, 0]];
function raised(t, seed) {
  const u = Math.max(0, t) * (.93 + .14 * seed);
  return curve(LIFT, u % LIFT.at(-1)[0], 1);
}
function weighing(t, q, loose, seed = 0) {
  const k = raised(t - .10, seed), go = sm(0, .39, raised(t + .22, seed) - k), v = easy(t, q, loose, seed);
  return [.11 * k + v[0] * .5, .035 * go - .045 * k, -.045 * k, .006 + .011 * go, 0, .16 * k,
    -.022 * k + v[6] * .4, .05 - .05 * k, .04 * raised(t - .3, seed), .06 * raised(t - .3, seed)];
}
// Which leg he has his weight on t seconds after he began, from -1 to 1 to the side of the leading hand. Every few seconds he goes over to the other one, never quite as far or as soon as the last time. Which side comes first, when, and how often is his own, or a line of men would sway as one
function weight(t, seed) {
  const own = k => seed * k % 1, first = own(7.3) < .5 ? 1 : -1, every = 3.3 + 1.3 * own(5.1);
  let x = 0;
  for (let k = 0; ; k++) {
    const at = .2 + 1.6 * own(3.7) + every * k + (k ? .6 * Math.sin(k * 2.1 + seed * 9) : 0);
    if (t <= at) return x;
    const phase = k * 1.7 + seed * 20, u = (t - at) / (1.1 + .17 * Math.cos(phase));
    const to = (k % 2 ? -first : first) * (.82 + .18 * Math.sin(phase));
    // The supporting leg takes the weight, then gives a little of it back.
    x = mix(x, to, 1.055 * sm(0, .85, u) - .055 * sm(.85, 1.24, u));
  }
}
// The rib cage rises more quickly than it falls. Keep a little motion
// between weight shifts, even in a short stance.
function easy(t, q, loose, seed = 0) {
  const x = weight(t, seed), y = weight(t - .16, seed), z = weight(t - .34, seed);
  const over = Math.min(1, Math.abs(x - weight(t - .5, seed)));
  const phase = t * (1.38 + .30 * seed) + seed * TAU + .16 * Math.sin(.84 * t + seed);
  const air = Math.sin(phase + .20 * Math.sin(phase)), sway = Math.sin(phase * .73);
  return [.020 * y + .008 * sway, .011 * air, -.030 * y, .004 + .007 * over - .003 * air, 0,
    .018 + .018 * air, .031 * x + .006 * sway, .010 * over - .006 * air, .022 * z, .025 * z - .011 * sway];
}
export const EASY = {}; // for somebody who is in no stance at all
// the same with quiet shoulders, for arms that only just get where they are going
function quiet(...a) { const v = easy(...a); v[0] = v[1] = v[5] = 0; v[2] *= .4; return v; }
// Linger at each stretch. Only the head crosses the full arc, with
// the shoulders yielding after it and settling a little later.
const NECK = [[0, 0, 0, 0], [.57, .28, .05, .02], [1.12, .15, .32, .08],
  [1.49, .11, .34, .10], [2.22, .32, -.02, 0], [2.92, .14, -.30, -.09],
  [3.19, .12, -.31, -.07], [3.74, .21, -.08, -.02], [4.17, 0, 0, 0]];
function loosening(t, q, loose, seed) {
  const v = easy(t, q, loose, seed), tilt = curve(NECK, t - .14, 2);
  v[1] += .09 * curve(NECK, t - .1, 1);
  v[2] += .13 * tilt;
  v[5] += .98 * tilt * tilt;
  v[6] -= .032 * tilt;
  for (let i = 1; i <= 3; i++) v[6 + i] += curve(NECK, t, i);
  return v;
}
// Keep the pulse steady but put more weight on some beats. The knees
// lead the nod, and the chest turns after the hips.
function grooving(t, q, loose, seed = 0) {
  const u = t * 1.55, side = w => Math.sin((u - w) * Math.PI);
  const accent = .85 + .15 * Math.cos(u * Math.PI / 2 + seed * TAU);
  const dip = (.5 + .5 * Math.cos((u - .13) * TAU)) * accent;
  return [.050 * side(.15), .020 * dip, -.020 * side(.11), .004 + .015 * dip, 0,
    .04 + .07 * dip, .024 * side(0) * accent, 0, 0, 0];
}
// What all that comes to for a man who has been in one of these for t seconds, w of the way into it, s being 1 if the left hand leads and -1 if the right one does
export function bearing(D, t, w, s, seed = 0, q = 9, loose = 0) {
  const [twist, lean, bend, sink, bow, shrug, shift, ...head] = (D.body || easy)(t, q, loose, seed).map(v => v * w), own = D.head ? D.head(t, seed).map(v => v * w) : [0, 0, 0];
  return { twist: twist * s, lean, bend: bend * s, sink: Math.max(0, sink), bow, shrug: Math.max(0, shrug), shift: shift * s, head: [head[0] + own[0], head[1] * s + own[1], head[2] * s + own[2]] };
}
// the lower arm goes in first and comes out last
function crossed(two) { return (c, i, a) => { const h = two[i === a ? 0 : 1], g = sign(a), [l, u, f] = h.p, face = h.at === 'face', way = face ? c.turnHead : c.turn; return { p: face ? c.face(g * l, u, f) : h.at === 'elbow' ? c.elbow(1 - i, g * l, u, f) : c.chest(g * l, u, f), f: way(g * h.f[0], h.f[1], h.f[2]), n: way(g * h.n[0], h.n[1], h.n[2]), pole: h.pole, fold: h.fold, late: i === a ? .17 : 0, clear: .30, over: i === a && two !== CHIN ? .32 : 0 }; }; }
export const LONG = n => (STANDS[n] || TRICKS[n] || {}).len;
function onHip(c, i) { const g = sign(i); return { p: c.hips(g * .262, 1.075, -.01), f: c.dir(-g * .45, -.50, .74), n: c.dir(-g * .9, .1, -.45), pole: [.95, .05, -.42], fold: .12, late: i * .06 }; }
// The head goes down on the beat and floats back up, further on every other one. [forward, to his left, turned to his left] in radians
export function beat(t, seed = 0) {
  const u = t * 1.55, n = Math.floor(u), k = u - n;
  const down = sm(0, .22, k) * (1 - sm(.22, .97, k));
  const depth = (n % 2 ? .12 : .19) + .018 * Math.sin(n * 1.77 + seed * TAU);
  return [.042 + depth * down, .035 * Math.sin(u * Math.PI), .03 * Math.sin(u * Math.PI / 2)];
}
// how far into it he is, from 0 to 1; late: a hand that waits for the other, and lets go first
export const into = (g, late = 0) => sm(0, EASE, g.t - late) * sm(late, EASE + late, g.len - g.t);
// How much further out the front of his shirt is at height u than on the man the crossed arms were drawn on: chest and waist, and what he carries over his belt.
export const swell = (b, u) => .045 * (b.deep - .974) + .125 * (b.waist - .953) + .034 * Math.exp(-(((u - 1.17) / .15) ** 2)) * (b.fat + .105) + .020 * Math.exp(-(((u - 1.40) / .13) ** 2)) * b.barrel
  + (WOMEN ? jerseyFront(u) : 0);
// Places on his body, in world space: at and dir go by the way he faces, chest and hips by his own trunk, whatever it is doing and however thick it is, face by his head and elbow by one of his elbows, as they were a frame ago.
// They are measured on a player; a figure with a skeleton of its own (see characters/bench.js) has them in the same places on him, unless raw is set.
export function places(rig, { x, z, yaw }, raw) {
  const { P, G, s: S, L: { C, H }, broad: b } = rig, like = raw ? null : rig.L.like, k = like ? rig.L.size : 1, R = like ? like.H : H, c = Math.cos(yaw), s = Math.sin(yaw), to = (m, v) => [0, 1, 2].map(k => G[m + k * 3] * v[0] + G[m + k * 3 + 1] * v[1] + G[m + k * 3 + 2] * v[2]);
  const from = (n, v) => { const i = C[n] * 3; return [P[i] + v[0] * S * k, P[i + 1] + v[1] * S * k, P[i + 2] + v[2] * S * k]; }, on = (n, w, d, more) => (l, u, f) => { const h = R[n]; return from(n, to(C[n] * 9, [(l - h[0]) * w, u - h[1], (f - h[2]) * d + (more ? swell(b, u) : 0)])); }, turn = (l, u, f) => to(C.Spine2 * 9, [l, u, f]), turnHead = (l, u, f) => to(C.Head * 9, [l, u, f]);
  return { at: (l, u, f) => [x + (c * l * b.hips + s * f) * k, u * S * k, z + (c * f - s * l * b.hips) * k], dir: (l, u, f) => [c * l + s * f, u, -s * l + c * f], turn, turnHead, chest: on('Spine2', b.chest, 1, true), hips: on('Pelvis', b.hips, b.belly),
    face: (l, u, f) => from('Head', turnHead(l, u + .095, f + .035)), elbow: (i, l, u, f) => from(i ? 'R Forearm' : 'L Forearm', turn(l, u, f)) };
}
