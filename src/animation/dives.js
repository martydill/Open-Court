// Going to the floor for a loose ball, drawn as key poses like the dunks: how far his whole body is tipped forward, how his back and legs bend and how high he is.
// The rig then lays him on the floor by whatever part of him is lowest, so nobody sinks into it or hangs above it whatever his build.
import { mix, sm } from '../math.js';
import { curve } from './dunks.js';
// Seconds after he leaves his feet: his chest comes down, his hands are where the ball is, he has stopped sliding (and stays like that for as long as he has the ball), and he is on his feet again
export const DOWN = .42, MEET = .48, LIE = .95, UP = 1.85;
/* name: what the animation viewer calls it. reach: how far in front of his hips his hands get, in metres. one: he goes for it with one hand, and lands on the other.
   body: [t, tipped forward and back arched in degrees, metres of air under him, head lifted, in radians]
   legs: [t, front thigh, front knee, back thigh, back knee], in radians, the front one being the one he doesn't push off with
   when: d is how far away the ball is */
// Push the chest clear, draw the lead knee under the ribs, then stand
// on that foot while the other leg is still straightening behind.
const RISE = [[1.06, 77, 8, 0, .49], [1.20, 61, -6, 0, .39], [1.38, 52, -14, 0, .30], [1.60, 28, -10, 0, .16], [UP, 0, 0, 0, 0]];
const KNEES = [[1.06, .72, 1.24, .24, .79], [1.20, 1.61, 1.88, .68, 1.40], [1.38, 1.85, 1.77, .44, 1.57], [1.60, 1.15, 1.35, .14, .69], [UP, 0, 0, 0, 0]];
export const DIVES = {
  flat: {
    name: 'Dive, both hands', reach: .98, when: { d: [1.1, 9] }, odds: () => 1, body: [[0, 14, 4, 0, .05], [.06, 26, 2, .04, .14], [.13, 49, 4, .16, .26], [.21, 71, 8, .20, .38], [.30, 84, 13, .18, .48], [DOWN, 89, 18, .02, .55], [.54, 88, 20, 0, .60], [LIE, 87, 18, 0, .55], ...RISE],
    legs: [[0, .50, .80, -.10, .40], [.08, .55, .92, -.28, .18], [.22, .20, .70, -.25, .10], [DOWN, -.10, .50, -.15, .60], [.56, 0, .30, 0, .45], [LIE, .15, .35, 0, .20], ...KNEES]
  },
  stretch: {
    name: 'Dive, one hand', reach: 1.08, one: true, when: { d: [1.7, 9] }, odds: c => 1.2 + (c.d - 1.7), body: [[0, 22, 3, 0, .05], [.05, 34, 1, .03, .14], [.09, 45, 1, .14, .19], [.14, 59, 2, .23, .26], [.21, 77, 5, .24, .35], [.30, 86, 9, .17, .42], [DOWN, 90, 12, .02, .45], [.54, 90, 14, 0, .50], [LIE, 88, 14, 0, .45], ...RISE],
    legs: [[0, .55, .85, -.10, .35], [.08, .60, .95, -.30, .16], [.22, .55, 1.10, -.28, .08], [DOWN, .30, .95, -.10, .20], [.56, .35, .80, 0, .20], [LIE, .30, .60, 0, .20], ...KNEES]
  },
  low: {
    name: 'Falls on it', reach: .74, when: { d: [0, 1.6] }, odds: () => 1.6, body: [[0, 18, -8, 0, 0], [.14, 46, -12, 0, .15], [.30, 64, -4, 0, .28], [DOWN, 74, 2, 0, .38], [.56, 79, 7, 0, .45], [LIE, 80, 8, 0, .45], ...RISE],
    legs: [[0, .50, .80, .30, .70], [.14, 1.05, 1.50, .30, .90], [.30, 1.05, 1.60, .50, 1.30], [DOWN, .85, 1.45, .50, 1.25], [.56, .66, 1.20, .36, .95], [LIE, .60, 1.05, .30, .80], ...KNEES]
  }
};
const fits = (D, c) => c.d >= D.when.d[0] && c.d <= D.when.d[1];
export function chooseDive(c, r) { const l = Object.keys(DIVES).filter(k => fits(DIVES[k], c)), w = l.map(k => DIVES[k].odds(c)); let x = r() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < l.length; i++) if ((x -= w[i]) <= 0) return l[i]; return l[0]; }
// What the rig needs t seconds in. side: 1 if he pushes off with his right foot, so that the left one leads, and -1 the other way round. has: 0 to 1, how much he has propped himself up to look for somebody to give the ball to
export function lying({ kind, t }, side = 1, has = 0) {
  const { body: B, legs: K } = DIVES[kind], R = Math.PI / 180, on = sm(-.04, .17, t), L = [1, 2, 3, 4].map(i => curve(K, t, i) * on); // on: he goes into it from whatever stride he was in
  // The trailing heel flicks up as his chest hits the floor, then settles.
  L[3] += .34 * sm(DOWN - .12, DOWN + .04, t) * (1 - sm(DOWN + .06, DOWN + .36, t));
  return { tip: curve(B, t, 1) * on * R, arch: (curve(B, t, 2) * on + 14 * has) * R, air: Math.max(0, curve(B, t, 3)), nod: -curve(B, t, 4) * on - .12 * has, legs: side > 0 ? L : [L[2], L[3], L[0], L[1]] };
}
/* The hand on side g, 1 for his left, when it isn't on the ball: [to his left, height, in front of his hips], and how much of that he does. Out in front as he flies, flat on the floor when he is down,
   then under his shoulders to push himself up */
export function palm({ kind, t, touched, got, tied, reach = DIVES[kind].reach }, g) {
  const back = DIVES[kind].one && g < 0, out = sm(0, .20, t);
  const up = sm(g < 0 ? .84 : LIE, 1.13, t);
  const tip = touched && !got && !tied && g > 0 ? sm(MEET, .66, t) * (1 - sm(.70, LIE, t)) : 0;
  const side = mix(back ? .34 : .15, .29, up) + .18 * tip;
  const height = mix(.62, .045, sm(.12, back ? DOWN - .055 : DOWN, t));
  const forward = mix(mix(.35, back ? .60 : reach, out), .47, up) - .11 * tip;
  const free = g > 0 ? sm(1.20, 1.43, t) : sm(1.35, 1.54, t);
  return { at: [g * side, height, forward], w: sm(0, .10, t) * (1 - free) };
}
// A pass from the floor: he props his chest up and draws the ball in under his chin, then both arms push it away, and stay out after it. go: seconds until it leaves his hands, end: until they are back on the floor
export const SHOVE = { go: .28, end: .72 };
// Where the ball is t seconds into that, and where it would be if his hands had kept it: [to his left, height, in front of his hips]. at: radians to his left it goes, reach: how far in front of him it lay
export function shove(t, at, reach) { const a = sm(0, .14, t), b = sm(.13, SHOVE.go + .03, t), to = [Math.sin(at) * .56, .60, .46 + Math.cos(at) * .56], l = [0, mix(.14, .34, a), mix(reach, .74, a)]; return l.map((v, i) => mix(v, to[i], b)); }
// Two men who both have hold of the ball: how each sinks, bends and swings his shoulders t seconds into it. low: it is on the floor, and he is down there after it
export function tug(t, low, g) { const w = Math.sin(t * 13) * sm(.05, .3, t); return { sink: (low ? .30 : .10) + .027 * g * w, bow: (low ? .88 : .06) + .055 * g * w, lean: low ? .30 : -.03, twist: g * w * .21, bend: -.09 * g * w, shift: .049 * g * w, turn: 0, shrug: .12 + .09 * g * w, feet: low ? { wide: .58, stag: .22, fore: .06 } : { wide: .56, stag: g * .26, fore: 0 } }; }
/* Knocked over backwards, or down on his backside: the same table the other way round, with everything tipped back. slide: how far he goes on the floor, in metres.
   He sits up on his hands and looks at the referee, and gets to his feet if nothing stops play for longer */
export const SEAT = .46, SITS = 1.70, STANDS = 2.60;
export const FALLS = {
  flat: {
    name: 'Knocked over', slide: .85, body: [[0, 0, 0, 0, 0], [.12, -14, -6, 0, .10], [.28, -36, -14, .02, .30], [SEAT, -60, -22, 0, .42], [.64, -80, -16, 0, .42], [.90, -72, -22, 0, .40], [1.25, -48, -28, 0, .20], [SITS, -44, -26, 0, .10], [2.05, -14, -24, 0, .15], [2.32, 20, -16, 0, .10], [STANDS, 0, 0, 0, 0]],
    legs: [[0, 0, .15, 0, .15], [.12, .35, .60, .15, .50], [.28, .95, 1.10, .70, 1.0], [SEAT, 1.20, .90, 1.05, .90], [.64, 1.30, .80, 1.05, 1.00], [.90, 1.05, 1.10, .80, .75], [1.25, 1.36, 1.22, 1.03, .56], [SITS, 1.42, 1.22, 1.09, .56], [2.05, 1.55, 1.80, 1.20, 1.90], [2.32, 1.55, 1.75, .85, 1.55], [STANDS, 0, 0, 0, 0]]
  },
  seat: {
    name: 'Down on his backside', slide: .50, body: [[0, 0, 0, 0, 0], [.12, -10, -8, 0, .05], [.28, -28, -18, .01, .15], [SEAT, -46, -26, 0, .22], [.64, -54, -24, 0, .25], [.90, -46, -26, 0, .18], [1.25, -42, -26, 0, .10], [SITS, -42, -26, 0, .10], [2.05, -14, -24, 0, .15], [2.32, 20, -16, 0, .10], [STANDS, 0, 0, 0, 0]],
    legs: [[0, .10, .40, 0, .30], [.12, .50, .90, .30, .80], [.28, 1.05, 1.40, .85, 1.35], [SEAT, 1.34, 1.12, 1.09, .63], [.64, 1.22, 1.12, .97, .63], [.90, 1.34, 1.12, 1.09, .63], [1.25, 1.42, 1.14, 1.16, .63], [SITS, 1.42, 1.14, 1.16, .63], [2.05, 1.55, 1.80, 1.20, 1.90], [2.32, 1.55, 1.75, .85, 1.55], [STANDS, 0, 0, 0, 0]]
  }
};
export function fallen({ kind, t, side }, lead = 1) {
  const { body: B, legs: K } = FALLS[kind], R = Math.PI / 180, L = [1, 2, 3, 4].map(i => curve(K, t, i));
  // On a rim rejection he loses his footing in midair. Reach out with one
  // heel, fold the other leg and tuck the chin as he rolls onto his back.
  const slip = side ? sm(0, .19, t) * (1 - sm(.24, SEAT, t)) : 0;
  if (slip) {
    L[0] += .05 * slip; L[1] -= .22 * slip;
    L[2] -= .26 * slip; L[3] += .08 * slip;
  }
  return { tip: curve(B, t, 1) * R - .23 * slip, arch: curve(B, t, 2) * R,
    air: Math.max(0, curve(B, t, 3)), nod: curve(B, t, 4) + .14 * sm(.18, SEAT, t) * (1 - sm(.55, .86, t)),
    legs: (side || lead) > 0 ? L : [L[2], L[3], L[0], L[1]] };
}
// The hand on side g on the way down: out for balance, then on the floor beside and behind him, and off it again. As palm() above
export function brace({ kind, t, side }, g) {
  // The low hand is already reaching back as the first heel comes down.
  const reach = side ? (g === side ? .48 : .29) * (1 - sm(.22, SEAT, t)) : 0;
  const down = sm(.10, SEAT, t), flat = kind === 'flat' ? sm(.44, .62, t) * (1 - sm(.80, 1.20, t)) : 0;
  return { at: [g * (.48 - .16 * down + .22 * flat), 1.15 + (.045 + .010 * sm(.80, 1.10, t) - 1.15) * down,
    .28 - .60 * down + .30 * flat - reach], w: sm(0, .12, t) * (1 - sm(1.80, 2.05, t)) };
}
