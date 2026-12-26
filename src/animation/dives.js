// Going to the floor for a loose ball, drawn as key poses like the dunks: how far his whole body is tipped forward, how his back and legs bend and how high he is.
// The rig then lays him on the floor by whatever part of him is lowest, so nobody sinks into it or hangs above it whatever his build.
import { sm } from '../math.js';
import { curve } from './dunks.js';
// Seconds after he leaves his feet: his chest comes down, his hands are where the ball is, he has stopped sliding (and stays like that for as long as he has the ball), and he is on his feet again
export const DOWN = .34, MEET = .42, LIE = .95, UP = 1.85;
/* name: what the animation viewer calls it. reach: how far in front of his hips his hands get, in metres. one: he goes for it with one hand, and lands on the other.
   body: [t, tipped forward and back arched in degrees, metres of air under him, head lifted, in radians]
   legs: [t, front thigh, front knee, back thigh, back knee], in radians, the front one being the one he doesn't push off with
   when: d is how far away the ball is */
const RISE = [[1.16, 66, -6, 0, .30], [1.38, 52, -14, 0, .30], [1.60, 26, -10, 0, .10], [UP, 0, 0, 0, 0]], KNEES = [[1.16, 1.30, 1.75, 1.05, 1.70], [1.38, 1.80, 1.70, .55, 1.70], [1.60, 1.15, 1.35, .20, .80], [UP, 0, 0, 0, 0]];
export const DIVES = {
  flat: {
    name: 'Dive, both hands', reach: .98, when: { d: [1.1, 9] }, odds: () => 1, body: [[0, 12, 6, 0, 0], [.06, 24, 3, .02, .08], [.13, 46, 5, .24, .20], [.17, 58, 8, .32, .30], [.22, 74, 12, .36, .40], [DOWN, 88, 18, .02, .55], [.46, 88, 20, 0, .60], [LIE, 87, 18, 0, .55], ...RISE],
    legs: [[0, .30, .50, .10, .45], [.10, .70, 1.10, -.10, .30], [.22, .10, .60, -.20, .25], [DOWN, -.10, .50, -.15, .70], [.50, 0, .30, 0, .45], [LIE, .15, .35, 0, .20], ...KNEES]
  },
  stretch: {
    name: 'Dive, one hand', reach: 1.08, one: true, when: { d: [1.7, 9] }, odds: c => 1.2 + (c.d - 1.7), body: [[0, 14, 4, 0, 0], [.06, 26, 2, .02, .08], [.13, 50, 3, .24, .20], [.17, 62, 5, .28, .28], [.22, 78, 8, .27, .35], [DOWN, 89, 12, .02, .45], [.46, 90, 14, 0, .50], [LIE, 88, 14, 0, .45], ...RISE],
    legs: [[0, .40, .70, .05, .35], [.10, .90, 1.20, -.15, .20], [.22, .45, 1.05, -.20, .15], [DOWN, .30, .95, -.10, .20], [.50, .35, .80, 0, .20], [LIE, .30, .60, 0, .20], ...KNEES]
  },
  low: {
    name: 'Falls on it', reach: .74, when: { d: [0, 1.6] }, odds: () => 1.6, body: [[0, 18, -8, 0, 0], [.14, 44, -16, 0, .10], [DOWN, 66, -4, 0, .25], [.48, 78, 6, 0, .45], [LIE, 80, 8, 0, .45], ...RISE],
    legs: [[0, .50, .80, .30, .70], [.14, 1.05, 1.50, .55, 1.25], [DOWN, 1.10, 1.70, .75, 1.55], [.48, .70, 1.25, .40, 1.05], [LIE, .60, 1.05, .30, .80], ...KNEES]
  }
};
const fits = (D, c) => c.d >= D.when.d[0] && c.d <= D.when.d[1];
export function chooseDive(c, r) { const l = Object.keys(DIVES).filter(k => fits(DIVES[k], c)), w = l.map(k => DIVES[k].odds(c)); let x = r() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < l.length; i++) if ((x -= w[i]) <= 0) return l[i]; return l[0]; }
// What the rig needs t seconds in. side: 1 if he pushes off with his right foot, so that the left one leads, and -1 the other way round. has: 0 to 1, how much he has propped himself up to look for somebody to give the ball to
export function lying({ kind, t }, side = 1, has = 0) {
  const { body: B, legs: K } = DIVES[kind], R = Math.PI / 180, on = sm(-.02, .12, t), L = [1, 2, 3, 4].map(i => curve(K, t, i) * on); // on: he goes into it from whatever stride he was in
  return { tip: curve(B, t, 1) * on * R, arch: (curve(B, t, 2) * on + 14 * has) * R, air: Math.max(0, curve(B, t, 3)), nod: -curve(B, t, 4) * on - .12 * has, legs: side > 0 ? L : [L[2], L[3], L[0], L[1]] };
}
/* The hand on side g, 1 for his left, when it isn't on the ball: [to his left, height, in front of his hips], and how much of that he does. Out in front as he flies, flat on the floor when he is down,
   then under his shoulders to push himself up */
export function palm({ kind, t }, g) {
  const { reach, one } = DIVES[kind], back = one && g < 0, out = sm(0, .24, t), up = sm(LIE, 1.16, t), l = back ? .30 : .15; return { at: [g * (l + (.24 - l) * up), .62 + (.045 - .62) * sm(.12, DOWN, t), (.35 + ((back ? .62 : reach) - .35) * out) * (1 - up) + .50 * up], w: sm(0, .10, t) * (1 - sm(1.30, 1.52, t)) };
}
// Two men who both have hold of the ball: how each sinks, bends and swings his shoulders t seconds into it. low: it is on the floor, and he is down there after it
export function tug(t, low, g) { const w = Math.sin(t * 13) * sm(.05, .3, t); return { sink: low ? .30 : .10, bow: low ? .88 : .06, lean: low ? .30 : -.03, twist: g * w * .16, bend: 0, turn: 0, shrug: .12, feet: low ? { wide: .58, stag: .22, fore: .06 } : { wide: .56, stag: g * .26, fore: 0 } }; }
