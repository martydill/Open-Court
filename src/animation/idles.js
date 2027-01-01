// How a man stands about when nothing is happening: arms folded, hands behind his back, on his hips, or busy with the ball. These are drawn, not captured:
// the hands are placed on his own body and the rest of him goes on breathing as the clip has him. Plain maths, no three.js.
import { clamp, mix, sm, TAU } from '../math.js';
import { CT } from '../game/court.js';
import { curve } from './dunks.js';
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
  neck: { feet: [.33, 0, .15], base: 'idle', len: 4.2, lean: 0, hand: () => null, body: loosening, head: t => { const u = clamp((t - .3) / 3.4, 0, 1), a = u * TAU, k = sm(0, .15, u) * (1 - sm(.85, 1, u)); return [.16 * k + .24 * k * Math.cos(a), .34 * k * Math.sin(a), 0]; } },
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
  palm: { feet: [.34, .05, .18], len: 6, body: weighing, ball: (t, g) => { const k = raised(t); return [g * mix(.31, .24, k), mix(.90, 1.13, k), mix(.20, .44, k)]; } },
  // The hip scales with the player, the radius of the ball stays the same.
  tuck: { feet: [.35, .04, .19], len: 6, body: easy, ball: (t, g, q, loose, seed = 0, size = 1) => [g * (CT.B + .16 * size + easy(t, q, loose, seed)[6]), 1.10, .03] }
};
// A ball spinning on his finger. Every so often the other hand slaps it to keep it going: he sinks and turns away first, his hips go before his chest and his chest before his hand, and he comes to rest again last of all.
// The slower it spins the more it wanders, and he goes after it with his hips and his trunk.
export const SLAP = .42, WIND = .55; // seconds his hand takes over one, and how long before it he begins to get ready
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
// From hand to hand: his weight goes over to the side the ball comes down on, his chest and head after it, and his knees give a little under each catch
function catching(t) {
  const at = (u, k = 1) => Math.cos((t - u - FLY - HAND / 2) * Math.PI * k / BEAT); // to and fro, or up and down, u seconds behind the ball
  return [-.085 * at(.07), .012 + .010 * at(.04, 2), -.030 * at(.05), .009 + .007 * at(.02, 2), 0, .05 - .04 * at(.05, 2), -.020 * at(-.03), .025 * at(.10, 2), -.03 * at(.12), -.05 * at(.12)];
}
// how high he has lifted the ball in his palm, from 0 to 1
const raised = t => .5 - .5 * Math.cos(t * 1.15);
// He gets under it before it goes up, and leans back and away from the weight of it at the end of his arm
function weighing(t, q, loose, seed = 0) { const k = raised(t - .10), go = Math.max(0, Math.sin((t + .25) * 1.15)), v = easy(t, q, loose, seed); return [.11 * k + v[0] * .5, .035 * go - .045 * k, -.045 * k, .006 + .011 * go, 0, .16 * k, -.022 * k + v[6] * .4, .05 - .05 * k, .04 * raised(t - .3), .06 * raised(t - .3)]; }
// Which leg he has his weight on t seconds after he began, from -1 to 1 to the side of the leading hand. Every few seconds he goes over to the other one, never quite as far or as soon as the last time. Which side comes first, when, and how often is his own, or a line of men would sway as one
function weight(t, seed) { const own = k => seed * k % 1, first = own(7.3) < .5 ? 1 : -1, every = 3.3 + 1.3 * own(5.1); let x = 0; for (let k = 0; ; k++) { const at = .2 + 1.6 * own(3.7) + every * k + (k ? .6 * Math.sin(k * 2.1 + seed * 9) : 0); if (t <= at) return x; x = mix(x, (k % 2 ? -first : first) * (.78 + .22 * Math.sin(k * 1.7 + seed * 20)), sm(at, at + 1.15, t)); } }
// Standing about: hips first, then his chest, which stays over his feet, then his head; and he breathes
function easy(t, q, loose, seed = 0) {
  const x = weight(t, seed), y = weight(t - .16, seed), z = weight(t - .34, seed), over = Math.min(1, Math.abs(x - weight(t - .5, seed))), air = Math.sin(t * 1.55 + seed * 6);
  return [.020 * y, .009 * air, -.030 * y, .003 + .007 * over, 0, .012 + .012 * air, .031 * x, .010 * over - .005 * air, .022 * z, .025 * z];
}
export const EASY = {}; // for somebody who is in no stance at all
// the same with quiet shoulders, for arms that only just get where they are going
function quiet(...a) { const v = easy(...a); v[0] = v[1] = v[5] = 0; v[2] *= .4; return v; }
// his shoulders give way to his head as it goes round
function loosening(t, q, loose, seed) { const u = clamp((t - .3) / 3.4, 0, 1), a = u * TAU - .35, k = sm(0, .15, u) * (1 - sm(.85, 1, u)), v = easy(t, q, loose, seed); return [v[0], v[1] + .035 * k * Math.cos(a), v[2] + .045 * k * Math.sin(a), v[3], 0, v[5] + .16 * k * (.5 - .5 * Math.cos(a)), v[6] - .012 * k * Math.sin(a), v[7], v[8], v[9]]; }
// the song goes through all of him: his knees give on the beat, and his hips go over to the other side on every one
function grooving(t) { const u = t * 1.55, side = w => Math.sin((u - w) * Math.PI), dip = (.5 + .5 * Math.cos((u - .22) * TAU)); return [.050 * side(.12), .020 * dip, -.020 * side(.10), .004 + .012 * dip, 0, .04 + .07 * dip, .020 * side(0), 0, 0, 0]; }
// What all that comes to for a man who has been in one of these for t seconds, w of the way into it, s being 1 if the left hand leads and -1 if the right one does
export function bearing(D, t, w, s, seed = 0, q = 9, loose = 0) {
  const [twist, lean, bend, sink, bow, shrug, shift, ...head] = (D.body || easy)(t, q, loose, seed).map(v => v * w), own = D.head ? D.head(t).map(v => v * w) : [0, 0, 0];
  return { twist: twist * s, lean, bend: bend * s, sink: Math.max(0, sink), bow, shrug: Math.max(0, shrug), shift: shift * s, head: [head[0] + own[0], head[1] * s + own[1], head[2] * s + own[2]] };
}
// the lower arm goes in first and comes out last
function crossed(two) { return (c, i, a) => { const h = two[i === a ? 0 : 1], g = sign(a), [l, u, f] = h.p, face = h.at === 'face', way = face ? c.turnHead : c.turn; return { p: face ? c.face(g * l, u, f) : h.at === 'elbow' ? c.elbow(1 - i, g * l, u, f) : c.chest(g * l, u, f), f: way(g * h.f[0], h.f[1], h.f[2]), n: way(g * h.n[0], h.n[1], h.n[2]), pole: h.pole, fold: h.fold, late: i === a ? .14 : 0, clear: .30 }; }; }
export const LONG = n => (STANDS[n] || TRICKS[n] || {}).len;
function onHip(c, i) { const g = sign(i); return { p: c.hips(g * .262, 1.075, -.01), f: c.dir(-g * .45, -.50, .74), n: c.dir(-g * .9, .1, -.45), pole: [.95, .05, -.42], fold: .12, late: i * .06 }; }
// The head goes down on the beat and floats back up, further on every other one. [forward, to his left, turned to his left] in radians
export function beat(t) { const u = t * 1.55, k = u - Math.floor(u), n = Math.floor(u) % 2, down = Math.exp(-k * 3.2) * sm(0, .16, k); return [.05 + (n ? .17 : .25) * down, .035 * Math.sin(u * Math.PI), .03 * Math.sin(u * Math.PI / 2)]; }
// Up and across, then into the other hand, which gives under it and sends it back the way it came. Speed carries over from the air to the hand.
const FLY = .36, HAND = .30, SPAN = .165, G = 9.8; export const BEAT = FLY + HAND;
function tossed(t, g) { const n = Math.floor(t / BEAT), u = t - n * BEAT, s = g * (n % 2 ? -1 : 1); if (u < FLY) return [s * SPAN * (1 - 2 * u / FLY), 1.30 + G * u * (FLY - u) / 2, .37]; const w = (u - FLY) / HAND, k = w * (1 - w) * HAND; return [-s * (SPAN + 2 * SPAN / FLY * k), 1.30 - G * FLY / 2 * k, .37]; }
// What each hand does between one catch and its next, two beats later: it meets the ball with the palm turned in to it, gives, and rolls under it; then the wrist flicks it across and the fingers go after it;
// the hand drops with its fingers half closed, and opens again for the next. [seconds since it caught it, metres it is moved in and up while it has nothing in it, degrees the palm is turned in from facing up,
// how far the fingers point in, and up, how open they are]
const TOSS = [[0, 0, 0, 56, .06, .02, 1], [.13, 0, 0, 20, .04, -.12, 1], [.23, 0, 0, 30, .22, .02, 1], [HAND, 0, 0, 52, .46, .24, 1], [HAND + .08, .035, .045, 78, .80, .06, .80], [HAND + .26, .01, -.045, 74, .46, -.36, .20], [HAND + .62, -.01, -.055, 58, .20, -.24, .30], [2 * BEAT - .16, -.005, -.01, 60, .10, .04, .95], [2 * BEAT, 0, 0, 56, .06, .02, 1]];
// Hand i at that moment: whether it has the ball, and if not where the middle of one would be, and the rest of the line above
export function juggling(i, t, g) { const n = Math.floor(t / BEAT), u = t - n * BEAT, mine = sign(i) !== g * (n % 2 ? -1 : 1), since = mine ? u >= FLY ? u - FLY : u - FLY + 2 * BEAT : u + HAND, k = j => curve(TOSS, since, j); return { held: mine && u >= FLY, at: [sign(i) * (SPAN - k(1)), 1.30 + k(2), .37], roll: k(3) * Math.PI / 180, in: k(4), up: k(5), open: k(6) }; }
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
