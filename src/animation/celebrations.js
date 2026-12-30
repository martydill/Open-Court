// What a man does after a big play: a finger wagged at whoever he blocked, both arms flexed, three fingers in the air. All of it is drawn, from photographs and film of how players do it:
// where each hand goes and when, and what his trunk, head and feet do meanwhile. game/antics.js says when somebody does one, and puts it on him. Plain maths, no three.js.
import { clamp, mix, sm, TAU } from '../math.js';
import { curve } from './dunks.js';
export const IN = .42, OUT = .56; // seconds to raise his hands into one, and to let them down again
/* A celebration is made of
   name: what the animation viewer calls it; len: how long it takes, in seconds, with the way in and out
   on: how often it is chosen after each kind of big play: block, dunk, three, or two for any other shot that matters
   run: he can do it at a run too, because it takes one arm; the others need him to be walking or jogging
   lead, off: what the hand does that leads, and the other one. Nothing for a hand that just hangs. both: the same for both of them
     at: what the places are measured from. arm: that arm's own shoulder, in lengths of a man of scale 1, so that every build holds it alike; chest: the front of his shirt; face: his face, which turns with his head;
       other: a place along the other forearm, 0 at the elbow and 1 at the wrist, up from it and out in front of it
     path: [seconds, out to that side, up, forward, then the way the fingers point and the way the palm looks, each as out, up and forward], a smooth way through all of them
     more(t): added to the first six of those, for what goes to and fro
     tip: the place is for something this far along his fingers and not for his wrist; ring: it is for the ring of his thumb and finger
     pole: where the elbow points [out, up, forward]; low: the same while the hand is still below his shoulder, if it is raised; shape: what his fingers do: point, three, fist or open; late: how long it waits for the other hand
     tight: how hard he tenses that arm to show it off, from 0 to 1: see `tensed` in characters/flesh.js
   body: [seconds, chest turned to the side of the leading hand, leaning forward, leaning to that side, hips lowered in metres, bent from the hips, shoulders raised from 0 to 1], in radians. sway(t): added to those
   head(t): [forward, over to the side of the leading hand, turned to it], in radians
   feet: metres between his ankles, and how far the foot on the leading side is ahead, if he is standing
   face: how he looks meanwhile: roar, grin, cool, stern or asleep. shout: from when to when he yells
   look: where his eyes go: ahead, foe (the man he did it to), crowd, up, arm (his own) or down */
const again = (from, every, times, path) => Array.from({ length: times }, (_, k) => path.map(([t, ...v]) => [from + k * every + t, ...v])).flat(); // the same thing several times over
const swing = (t, from, to, hz) => Math.sin((t - from) * hz * TAU) * sm(from, from + .18, t) * (1 - sm(to - .22, to, t)); // to and fro, so many times a second, from one time to another
const hold = (...v) => [[0, ...v]];
const FIST = { at: 'arm', shape: 'fist', pole: [.75, -.35, -.55], path: hold(.13, -.50, .13, -.10, -.80, .58, -.96, .10, -.10) }; // a clenched fist at his side
const FLEXED = [.215, .215, .080, -.86, .50, -.05, -.42, -.90, -.10], WIDE = [.52, .05, .15, .93, .25, .25, -.25, .93, -.05], DOWN = [.27, -.47, .14, .50, -.80, .35, -.75, -.35, .30], LOWER = [.25, -.60, -.75]; // both arms out to the side on the way up, and past his hips on the way in and out, with the elbows low until the hands are up, or he looks like a scarecrow
const LOW = [.16, -.44, .20, -.05, -.55, .83, -.80, -.30, -.25];

export const CELEBRATIONS = {
  // ------------------------------------------------------------- for a block
  wag: {
    name: 'Wag a finger', len: 2.7, run: true, on: { block: 5 }, face: 'cool', look: 'foe', feet: [.36, .05],
    lead: { at: 'arm', shape: 'point', pole: [.45, -.88, -.05], path: hold(.075, .115, .335, .02, 1, .10, .02, -.10, 1), more: t => { const k = swing(t, .42, 2.35, 2.1); return [.040 * k, 0, 0, .40 * k, 0, 0]; } },
    body: hold(-.06, -.05, 0, 0, 0, .06), head: t => [.02, 0, -.13 * swing(t, .50, 2.35, 1.05)]
  },
  nope: {
    name: 'Wave it off', len: 2.3, on: { block: 3 }, face: 'stern', look: 'foe', feet: [.44, 0],
    lead: { at: 'arm', shape: 'open', pole: [.80, -.55, -.10], path: [[.16, -.13, -.17, .37, -.80, .02, .60, 0, -1, .05], ...again(.34, .74, 2, [[0, -.13, -.17, .37, -.80, .02, .60, 0, -1, .05], [.28, .36, -.15, .32, .62, .02, .78, .05, -1, .05], [.40, .37, -.16, .31, .64, .02, .77, .05, -1, .05]])] },
    off: { at: 'arm', shape: 'open', pole: [.80, -.55, -.10], path: [[.16, -.13, -.25, .31, -.80, -.02, .60, 0, -1, .05], ...again(.34, .74, 2, [[0, -.13, -.25, .31, -.80, -.02, .60, 0, -1, .05], [.28, .36, -.17, .32, .62, .02, .78, .05, -1, .05], [.40, .37, -.18, .31, .64, .02, .77, .05, -1, .05]])] },
    body: [[0, 0, .10, 0, .02, .04, .10], [.34, 0, .13, 0, .04, .06, .15], [.62, 0, .04, 0, .02, .03, .05], [1.08, 0, .13, 0, .04, .06, .15], [1.36, 0, .04, 0, .02, .03, .05]], head: t => [.03, 0, .14 * swing(t, .45, 1.95, 1.35)]
  },
  // ------------------------------------------------------------- strength: for a block or a dunk
  flex: {
    name: 'Flex both arms', len: 2.6, on: { block: 3, dunk: 3 }, face: 'roar', shout: [.45, 1.5], look: 'ahead', feet: [.46, 0],
    both: { at: 'arm', shape: 'fist', tight: 1, low: LOWER, pole: [1, -.45, .12], path: [[0, ...DOWN], [.30, ...WIDE], [.70, ...FLEXED], [2.10, ...FLEXED], [2.38, ...WIDE], [2.6, ...DOWN]], more: t => { const k = Math.max(0, swing(t, .95, 2.15, 1.1)); return [-.018 * k, -.012 * k, 0, 0, 0, 0]; } },
    body: [[0, 0, .10, 0, .04, .03, .05], [.50, 0, -.07, 0, .01, 0, .20], [1.1, 0, -.05, 0, .03, 0, .28], [2.6, 0, -.05, 0, .01, 0, .20]], sway: t => [.10 * swing(t, .8, 2.2, .75), 0, 0, 0, 0, 0], head: t => [-.04, 0, .16 * swing(t, .8, 2.2, .75)]
  },
  arm: {
    name: 'Flex one arm and point at it', len: 2.6, on: { block: 1.5, dunk: 2 }, face: 'grin', look: 'arm', feet: [.38, .05],
    lead: { at: 'arm', shape: 'fist', tight: 1, low: LOWER, pole: [1, -.45, .20], path: [[0, ...DOWN], [.30, ...WIDE], [.70, ...FLEXED], [2.10, ...FLEXED], [2.38, ...WIDE], [2.6, ...DOWN]], more: t => { const k = Math.max(0, swing(t, .9, 2.2, 1.4)); return [-.020 * k, -.014 * k, 0, 0, 0, 0]; } },
    off: { at: 'arm', shape: 'point', late: .12, pole: [.70, -.70, .10], path: hold(-.165, -.085, .325, -.96, .22, -.16, .02, -.52, -.85), more: t => [-.018 * Math.max(0, swing(t, .7, 2.1, 1.9)), 0, 0, 0, 0, 0] },
    body: hold(-.10, -.03, -.03, .01, 0, .12), head: t => [.04 * sm(.2, .5, t), 0, 0]
  },
  muscle: {
    name: 'Fists together, every muscle tight', len: 2.4, on: { block: 2, dunk: 3, two: 2 }, face: 'roar', shout: [.40, 1.75], look: 'ahead', feet: [.52, .04],
    both: { at: 'arm', shape: 'fist', tight: 1, pole: [1, .10, .05], path: [[0, .34, -.28, .24, .40, -.10, .90, -.75, -.60, .20], [.17, .36, -.10, .24, .20, .50, .84, -.90, -.10, .20], [.42, -.085, -.375, .300, -.78, -.42, .46, -.30, -.42, -.85], [2.4, -.085, -.365, .305, -.78, -.42, .46, -.30, -.42, -.85]], more: t => { const k = swing(t, .5, 1.8, 6.5); return [.004 * k, .005 * k, 0, 0, 0, 0]; } },
    body: [[0, 0, -.05, 0, 0, 0, .10], [.17, 0, -.09, 0, 0, 0, .20], [.46, 0, .24, 0, .07, .08, .50], [1.7, 0, .20, 0, .06, .07, .45], [2.4, 0, .10, 0, .02, .03, .10]], head: t => [-.16 * sm(.3, .6, t), 0, .05 * swing(t, .6, 1.8, 2.6)]
  },
  roar: {
    name: 'Let out a yell', len: 2.4, on: { block: 2, dunk: 4, two: 2 }, face: 'roar', shout: [.42, 1.85], look: 'up', feet: [.48, .06],
    both: { at: 'arm', shape: 'fist', pole: [.80, -.15, -.60], path: [[0, .10, -.40, .26, -.20, -.10, .97, -.90, -.30, -.20], [.20, .05, -.30, .33, -.30, .30, .90, -.94, -.10, -.25], [.50, .235, -.445, .10, .20, -.80, .56, -.90, -.30, -.10], [2.4, .225, -.455, .11, .18, -.80, .57, -.90, -.30, -.10]], more: t => { const k = swing(t, .55, 1.8, 6); return [.005 * k, .003 * k, 0, 0, 0, 0]; } },
    body: [[0, 0, .10, 0, .02, .05, .10], [.20, 0, .20, 0, .07, .10, .20], [.52, 0, -.12, 0, .02, 0, .22], [1.7, 0, -.10, 0, .02, 0, .18], [2.4, 0, .02, 0, .01, 0, .05]], head: t => [.10 * sm(0, .2, t) - .28 * sm(.22, .5, t) + .16 * sm(1.7, 2.2, t), 0, .06 * swing(t, .6, 1.8, 2.2)]
  },
  pound: {
    name: 'Pound his chest', len: 2.3, run: true, on: { block: 1.5, dunk: 2.5, two: 2 }, face: 'roar', shout: [1.35, 2.0], look: 'crowd', feet: [.38, .04],
    lead: { at: 'chest', shape: 'fist', pole: [1, -.45, .15], path: [[0, .10, 1.30, .36, -.60, .30, .20, -.20, 0, -.98], ...again(.30, .36, 3, [[0, .055, 1.375, .335, -.84, .42, -.12, -.12, .05, -.98], [.13, -.010, 1.395, .222, -.88, .32, -.22, -.24, .06, -.97], [.19, -.008, 1.394, .224, -.88, .32, -.22, -.24, .06, -.97]]), [1.45, .06, 1.35, .34, -.80, .40, .10, -.20, 0, -.98]] },
    off: FIST,
    body: [[0, 0, 0, 0, 0, 0, .05], ...again(.30, .36, 3, [[0, .05, -.05, 0, 0, 0, .10], [.13, -.03, .035, 0, .015, 0, .05]]), [1.5, 0, -.06, 0, 0, 0, .10]], head: t => [-.05 * sm(1.1, 1.5, t), 0, 0]
  },
  small: {
    name: 'Too small', len: 2.3, on: { dunk: 2, two: 2 }, face: 'cool', look: 'down', feet: [.42, .10],
    lead: { at: 'arm', shape: 'open', pole: [.55, .05, -.85], path: [[0, .15, -.40, .30, .05, -.30, .95, 0, -.95, -.30], ...again(.40, .52, 3, [[0, .13, -.485, .275, .02, .02, 1, .05, -1, .02], [.24, .13, -.435, .315, .02, -.10, 1, .05, -1, -.10]]), [2.3, .13, -.46, .30, .02, 0, 1, .05, -1, 0]] },
    body: [[0, 0, .06, 0, .02, .05, 0], [.42, .08, .16, .10, .08, .26, 0], [1.7, .08, .16, .10, .08, .26, 0], [2.3, 0, .04, 0, 0, .04, 0]], head: t => [.05 * swing(t, .5, 1.8, 1.9), 0, 0]
  },
  hype: {
    name: 'Get the crowd up', len: 3.0, on: { block: 2, dunk: 2.5, three: 1.5, two: 2 }, face: 'grin', look: 'crowd', feet: [.52, .06],
    both: { at: 'arm', shape: 'open', pole: [.70, -.65, -.30], path: [...again(.30, .78, 3, [[0, .20, -.30, .30, .38, -.05, .92, .10, 1, .02], [.36, .25, .33, .27, .42, .46, .78, -.16, .84, -.50], [.44, .25, .34, .27, .42, .48, .77, -.16, .84, -.50]]), [2.7, .20, -.26, .30, .38, 0, .92, .10, 1, 0]] },
    body: again(.30, .78, 3, [[0, 0, .10, 0, .10, .065, 0], [.34, 0, -.08, 0, 0, 0, .42]]), head: t => [-.05 - .06 * swing(t, .30, 2.6, 1 / .78), 0, 0]
  },
  // ------------------------------------------------------------- for a big shot
  pump: {
    name: 'Pump his fist', len: 1.9, run: true, on: { block: 2, dunk: 2, three: 2.5, two: 4 }, face: 'roar', shout: [.40, 1.2], look: 'ahead', feet: [.40, .10],
    lead: { at: 'arm', shape: 'fist', pole: [.25, -.60, -.75], path: [[0, .06, -.16, .38, -.05, .40, .90, -1, 0, 0], [.36, .07, .32, .32, -.08, .86, .50, -1, 0, .05], [.56, .08, -.29, .20, -.05, .22, .97, -1, 0, -.05], [.64, .08, -.28, .21, -.05, .24, .97, -1, 0, -.05], [.88, .06, .22, .34, -.08, .75, .66, -1, 0, .03], [1.10, .09, -.32, .18, -.05, .18, .98, -1, 0, -.05], [1.9, .09, -.31, .19, -.05, .18, .98, -1, 0, -.05]] },
    off: FIST,
    body: [[0, .05, 0, 0, 0, 0, 0], [.34, -.10, -.04, 0, 0, 0, .15], [.56, .14, .12, .04, .06, .05, 0], [.86, -.05, 0, 0, .01, 0, .10], [1.10, .18, .15, .05, .08, .06, 0], [1.5, .10, .06, .02, .02, .02, 0]], head: t => [-.05 * sm(.2, .6, t), 0, 0]
  },
  three: {
    name: 'Three fingers up', len: 2.4, run: true, on: { three: 6 }, face: 'grin', look: 'crowd', feet: [.34, .05],
    lead: { at: 'arm', shape: 'three', pole: [.75, -.35, .25], path: [[0, .14, .10, .36, .05, .92, .38, -.05, -.38, .92], [.36, .115, .43, .215, .02, 1, .10, -.12, -.10, .99], [1.8, .115, .43, .215, .02, 1, .10, -.12, -.10, .99], [2.4, .14, .02, .36, .05, .88, .45, -.10, -.42, .88]], more: t => { const k = swing(t, .7, 2.0, 1.5); return [.012 * k, .010 * Math.abs(k), 0, .09 * k, 0, 0]; } },
    body: [[0, 0, 0, 0, 0, 0, 0], [.4, .05, -.05, -.05, 0, 0, .10], [2.4, .05, -.05, -.05, 0, 0, .10]], head: t => [-.05 * sm(.2, .5, t), 0, 0]
  },
  threes: {
    name: 'Three fingers up on both hands', len: 2.4, on: { three: 3 }, face: 'grin', look: 'crowd', feet: [.38, 0],
    both: { at: 'arm', shape: 'three', pole: [.90, -.45, .15], path: [[0, .24, -.06, .34, .20, .60, .77, -.05, -.78, .62], [.38, .215, .29, .22, .16, 1, .10, -.10, -.09, .99], [2.4, .215, .29, .22, .16, 1, .10, -.10, -.09, .99]], more: t => { const k = Math.abs(swing(t, .6, 2.1, 1.1)); return [.012 * k, .030 * k, 0, .05 * k, 0, 0]; } },
    body: [[0, 0, .04, 0, .02, 0, 0], [.4, 0, -.06, 0, 0, 0, .10], [2.4, 0, -.05, 0, 0, 0, .10]], head: t => [-.04 * sm(.2, .5, t), 0, .10 * swing(t, .5, 2.1, .6)]
  },
  goggles: {
    name: 'Three-point goggles', len: 2.3, on: { three: 3 }, face: 'cool', look: 'ahead', feet: [.34, .03],
    both: { at: 'face', shape: 'three', ring: true, pole: [1, -.50, .05], path: [[0, .060, -.170, .260, .05, .97, .10, -.50, -.20, .80], [.48, .035, 0, .119, -.02, .97, -.23, -.32, -.17, .93], [1.8, .035, 0, .119, -.02, .97, -.23, -.32, -.17, .93], [2.3, .060, -.170, .260, .05, .97, .10, -.50, -.20, .80]] },
    body: hold(0, -.02, 0, 0, 0, .06), head: t => [.02, 0, .07 * swing(t, .5, 1.95, .7)]
  },
  temple: {
    name: 'Three fingers to his temple', len: 2.1, run: true, on: { three: 4 }, face: 'cool', look: 'ahead', feet: [.33, .05],
    lead: { at: 'face', shape: 'three', tip: .185, pole: [.95, -.45, .15], path: [[0, .13, .03, .09, -.60, .72, -.34, -.25, -.55, -.80], [.38, .088, .030, .026, -.60, .74, -.30, -.30, -.56, -.77], [.62, .140, .045, .072, -.54, .78, -.31, -.30, -.55, -.78], [.84, .088, .030, .026, -.60, .74, -.30, -.30, -.56, -.77], [1.08, .140, .045, .072, -.54, .78, -.31, -.30, -.55, -.78], [1.30, .088, .030, .026, -.60, .74, -.30, -.30, -.56, -.77], [2.1, .088, .030, .026, -.60, .74, -.30, -.30, -.56, -.77]] },
    body: hold(.04, -.02, 0, 0, 0, .06), head: t => [.05 * sm(.2, .5, t), .05 * sm(.2, .5, t), 0]
  },
  ice: {
    name: 'Ice in his veins', len: 2.6, on: { three: 2, two: 3 }, face: 'cool', look: 'ahead', feet: [.34, .04],
    off: { at: 'arm', shape: 'open', pole: [.55, -.80, -.25], path: hold(-.02, -.165, .385, -.22, .16, .96, .50, .85, -.03) },
    lead: { at: 'other', shape: 'point', tip: .185, late: .06, pole: [1, .05, .05], path: [[0, .50, .24, .04, -.66, -.74, .10, .72, -.66, -.10], ...again(.46, .38, 4, [[0, .50, .105, 0, -.70, -.70, .10, .70, -.70, -.10], [.15, .50, .042, 0, -.64, -.76, .10, .75, -.64, -.10], [.20, .50, .042, 0, -.64, -.76, .10, .75, -.64, -.10]]), [2.1, .50, .10, 0, -.66, -.74, .10, .72, -.66, -.10]] },
    body: hold(-.06, .02, 0, 0, 0, .04), head: t => [.05 * sm(.2, .5, t), 0, 0]
  },
  sleep: {
    name: 'Good night', len: 2.6, on: { three: 1.5, two: 1.5 }, face: 'asleep', look: 'ahead', feet: [.32, .02],
    lead: { at: 'face', shape: 'open', pole: [.85, -.65, .05], path: [[0, .150, -.260, .300, -.30, .88, .10, -.90, -.35, -.10], [.46, .156, -.095, .089, -.36, .83, -.43, -.85, -.53, -.08], [2.12, .156, -.095, .089, -.36, .83, -.43, -.85, -.53, -.08], [2.6, .150, -.260, .300, -.30, .88, .10, -.90, -.35, -.10]] },
    off: { at: 'face', shape: 'open', late: .06, pole: [.45, -.85, .45], path: [[0, .010, -.290, .290, -.10, .90, .30, -.95, 0, -.20], [.50, -.122, -.113, .039, .32, .89, -.33, -.85, .52, .05], [2.08, -.122, -.113, .039, .32, .89, -.33, -.85, .52, .05], [2.6, .010, -.290, .290, -.10, .90, .30, -.95, 0, -.20]] },
    body: hold(.02, 0, .06, 0, 0, .05), head: t => { const k = sm(.12, .55, t) * (1 - sm(2.1, 2.5, t)); return [.06 * k, .40 * k, .04 * k]; }
  },
  shimmy: {
    name: 'Shimmy', len: 2.2, on: { three: 3 }, face: 'grin', look: 'ahead', feet: [.40, .03],
    both: { at: 'arm', shape: 'open', pole: [.75, -.62, -.25], path: hold(.10, -.27, .29, .05, .10, .99, -.35, -.93, .10) },
    body: hold(0, -.02, 0, .035, .03, .16), sway: t => { const k = swing(t, .30, 1.95, 2.6), q = swing(t + .06, .30, 1.95, 2.6); return [.30 * k, 0, .07 * q, .012 * Math.abs(k), 0, 0]; }, head: t => [.02, .04 * swing(t, .30, 1.95, 1.3), -.10 * swing(t, .30, 1.95, 2.6)]
  },
  shrug: {
    name: 'Shrug', len: 2.1, on: { three: 4, two: 1 }, face: 'grin', look: 'crowd', feet: [.34, .03],
    both: { at: 'arm', shape: 'open', pole: [.35, -.80, -.45], path: [[0, .20, -.36, .24, .55, -.30, .78, .20, .92, .28], [.40, .245, -.235, .255, .72, .16, .68, .06, .97, -.24], [1.4, .245, -.235, .255, .72, .16, .68, .06, .97, -.24], [2.1, .20, -.36, .24, .55, -.30, .78, .20, .92, .28]] },
    body: [[0, 0, 0, 0, 0, 0, 0], [.42, 0, -.04, 0, 0, 0, .85], [1.35, 0, -.04, 0, 0, 0, .80], [1.8, 0, 0, 0, 0, 0, 0]], head: t => { const k = sm(.15, .45, t) * (1 - sm(1.4, 1.8, t)); return [.03 * k, .16 * k, .08 * swing(t, .4, 1.6, .9)]; }
  },
  hear: {
    name: 'Hand to his ear', len: 2.6, run: true, on: { three: 1.5, dunk: 1.5, two: 1.5 }, face: 'cool', look: 'crowd', feet: [.38, .08],
    lead: { at: 'face', shape: 'open', pole: [.95, -.40, -.15], path: [[0, .230, -.300, .300, .05, .85, .50, -.70, .10, .60], [.50, .162, -.082, .022, -.15, .95, -.27, -.37, .23, .90], [2.05, .162, -.082, .022, -.15, .95, -.27, -.37, .23, .90], [2.6, .230, -.300, .300, .05, .85, .50, -.70, .10, .60]] },
    body: [[0, 0, 0, 0, 0, 0, 0], [.55, .10, .08, .12, .02, .06, .05], [2.1, .10, .10, .14, .02, .07, .05], [2.6, 0, 0, 0, 0, 0, 0]], head: t => { const k = sm(.2, .6, t) * (1 - sm(2, 2.5, t)); return [0, .10 * k, -.10 * k]; }
  },
  calm: {
    name: 'Calm down, everybody', len: 2.5, on: { three: 1.5, two: 2.5 }, face: 'cool', look: 'crowd', feet: [.36, .04],
    both: { at: 'arm', shape: 'open', pole: [.70, -.60, -.35], path: [[0, .13, -.24, .34, 0, .15, .98, -.05, -.98, .15], ...again(.36, .62, 3, [[0, .13, -.17, .37, 0, .14, .99, -.05, -.99, .14], [.34, .15, -.335, .335, 0, .30, .95, -.05, -.95, .30]]), [2.3, .14, -.25, .35, 0, .2, .98, -.05, -.98, .2]] },
    body: again(.36, .62, 3, [[0, 0, -.02, 0, 0, 0, .10], [.34, 0, .05, 0, .015, .02, 0]]), head: t => [.04 * swing(t, .4, 2.1, 1.6), 0, 0]
  },
  shush: {
    name: 'Quiet, please', len: 2.2, run: true, on: { three: 1.5, two: 2, block: 1 }, face: 'stern', look: 'crowd', feet: [.33, .05],
    lead: { at: 'face', shape: 'point', tip: .150, pole: [.75, -.80, .10], path: hold(0, -.062, .126, -.20, .97, -.02, -.94, -.20, -.25) },
    body: hold(0, .02, 0, 0, 0, .03), head: t => [.05 * sm(.2, .5, t), 0, .16 * swing(t, .5, 1.9, .65)]
  },
  stir: {
    name: 'Stir the pot', len: 2.6, on: { three: 2 }, face: 'grin', look: 'ahead', feet: [.36, .03],
    off: { at: 'arm', shape: 'open', pole: [.80, -.55, .05], path: hold(-.10, -.345, .285, -.92, .02, .38, .30, .55, -.78) },
    lead: { at: 'arm', shape: 'fist', late: .06, pole: [.85, -.35, .05], path: hold(-.150, -.150, .350, -.72, -.45, .52, -.20, -.80, -.56), more: t => { const k = sm(.35, .6, t) * (1 - sm(2.0, 2.3, t)), a = t * TAU * 1.55; return [.050 * k * Math.cos(a), .006 * k * Math.sin(a), .042 * k * Math.sin(a), 0, 0, 0]; } },
    body: hold(-.04, .06, 0, .02, .04, .06), sway: t => [.035 * swing(t, .4, 2.2, 1.55), 0, .02 * swing(t, .4, 2.2, 1.55), 0, 0, 0], head: t => [.06 * sm(.2, .5, t), .05 * swing(t, .4, 2.2, .78), 0]
  },
  sky: {
    name: 'Point to the sky', len: 2.2, run: true, on: { three: 1.5, two: 1.5, dunk: 1 }, face: 'cool', look: 'up', feet: [.31, .03],
    lead: { at: 'arm', shape: 'point', pole: [.80, -.20, .35], path: [[0, .10, .05, .40, 0, .85, .52, -.30, -.50, .80], [.45, .075, .545, .160, -.03, .98, .18, -.35, -.18, .92], [1.62, .075, .545, .160, -.03, .98, .18, -.35, -.18, .92], [2.2, .12, .02, .38, 0, .80, .58, -.35, -.55, .72]] },
    body: [[0, 0, 0, 0, 0, 0, 0], [.5, 0, -.06, -.03, 0, 0, .22], [2.2, 0, -.05, -.03, 0, 0, .20]], head: t => [-.10 * sm(.2, .6, t) * (1 - sm(1.7, 2.1, t)), 0, 0]
  },
  time: {
    name: 'Tap his wrist: it is his time', len: 2.4, on: { three: 2, two: 4 }, face: 'cool', look: 'ahead', feet: [.34, .04],
    off: { at: 'arm', shape: 'fist', pole: [.90, -.42, .05], path: hold(-.105, -.130, .335, -.90, .34, .20, .10, -.75, -.60) },
    lead: { at: 'other', shape: 'point', tip: .185, late: .06, pole: [1, .05, .05], path: [[0, .94, .24, .05, -.55, -.80, -.20, .80, -.58, .05], ...again(.46, .34, 4, [[0, .94, .105, .02, -.60, -.76, -.20, .78, -.62, .05], [.13, .94, .037, .01, -.52, -.82, -.20, .83, -.55, .05], [.18, .94, .037, .01, -.52, -.82, -.20, .83, -.55, .05]]), [2.0, .94, .11, .02, -.55, -.80, -.20, .80, -.58, .05]] },
    body: hold(-.04, .01, 0, 0, 0, .05), head: t => [.06 * sm(.2, .5, t), 0, 0]
  }
};
export const NAMES = Object.keys(CELEBRATIONS);
// how far into it he is, from 0 to 1; late: a hand that waits for the other
export const within = ({ t, len }, late = 0) => sm(0, IN, t - late) * sm(late * .5, OUT + late * .5, len - t);
// What hand i does t seconds in, or nothing. lead: the hand that leads, 0 left and 1 right
export const handOf = (D, i, lead) => D.both || (i === lead ? D.lead : D.off) || null;
// that hand's numbers at that moment, in the order of `path`
export function along(h, t) { const v = Array.from({ length: 9 }, (_, k) => curve(h.path, t, k + 1)); if (h.more) h.more(t).forEach((x, k) => { v[k] += x; }); return v; }
// and those of his trunk
export function trunk(D, t) { const v = Array.from({ length: 6 }, (_, k) => D.body ? curve(D.body, t, k + 1) : 0); if (D.sway) D.sway(t).forEach((x, k) => { v[k] += x; }); return v; }

/* On the rim, once the ball is through. t is in seconds since he began, and each is over again after `len`
   up: how far he pulls himself up, in shares of the way his arms let him. knees: thigh and knee added to his legs
   slap: only for the hand that didn't dunk: how far it is on its way to the glass, 0 on the rim or by his side and 1 flat on the backboard
   legs: a hang that starts at the catch, with thigh and knee on the free and dunking sides as in HANGS. turn: radians to his left.
   free: a hand that never catches the rim, [time, out, up, forward] from that shoulder. He turns away from the gripping hand. */
const hang = { two: true, least: .45, len: 1.7, up: () => 0, slap: () => 0, knees: [0, 0] };
// The legs carry him round, then swing back past centre as his weight settles.
const SWING = [[0, 0], [.43, .95], [.92, -.33], [1.36, .16], [1.7, 0]], twist = t => curve(SWING, t, 1);
const side = { ...hang, legs: [.72, 1.02, .54, .92], up: t => .27 * sm(0, .32, t) * (1 - sm(.42, .82, t)) };
export const ON_RIM = {
  chin: { name: 'Hanging, a chin-up', len: .86, least: .85, two: true, up: t => sm(0, .40, t) * (1 - sm(.50, .86, t)), knees: [.55, .95], slap: () => 0 },
  slap: { name: 'Hanging, a slap on the backboard', len: .70, least: .62, two: false, up: t => .72 * sm(0, .30, t) * (1 - sm(.36, .70, t)), knees: [.25, .50], slap: t => { const u = clamp(t / .30, 0, 1); return u * u * (1.7 - .7 * u) * (1 - sm(.34, .68, t)); } },
  low: { ...hang, name: 'Hanging low, arms and legs stretched out', legs: [-.26, -.72, -.24, -.68] },
  high: { ...hang, name: 'Hanging high, elbows bent', legs: [.58, 1.28, .52, 1.18], up: t => .72 * sm(0, .30, t) * (1 - sm(1.18, 1.63, t)) },
  left: { ...side, name: 'Hanging, twisting left', turn: twist },
  right: { ...side, name: 'Hanging, twisting right', turn: t => -twist(t) },
  solo: { ...hang, name: 'Hanging by one hand', two: false, legs: [-.16, .82, .4, .66], turn: t => .45 * twist(t),
    free: [[0, .25, -.43, .14], [.32, .48, -.28, .16], [.83, .16, -.58, .08], [1.32, .26, -.52, .16], [1.7, .18, -.54, .12]] },
  flare: { ...hang, name: 'Hanging by one hand, swinging out', two: false, legs: [.12, 1.12, 1.1, .86], turn: twist,
    up: t => .38 * sm(0, .35, t) * (1 - sm(.53, 1.08, t)),
    free: [[0, .32, -.36, .12], [.40, .61, .02, .06], [.78, .46, -.32, .23], [1.26, .21, -.53, .09], [1.7, .25, -.49, .14]] }
};
// what a man likes to do, worked out from his name: he keeps coming back to the same two or three. flash: how much he shows at all, from .5 to 1.4
export function taste(pl) {
  let z = 53; for (const c of (pl.look?.who || [pl.first, pl.name]).join(' ')) z = (z * 31 + c.charCodeAt(0)) % 2147483647; const r = () => (z = z * 48271 % 2147483647) / 2147483647; r(); r();
  return { flash: .5 + .9 * r(), likes: Object.fromEntries([...NAMES, ...Object.keys(ON_RIM)].map(k => [k, mix(.25, 3, clamp(r(), 0, 1) ** 3)])) };
}
// One roll: one of them that goes with this kind of big play, going by what he likes, and hardly ever the same twice in a row. still: from 0 to 1, how likely he is to have the time for one that can't be done at a run
export function choose(kind, likes, last, r, still = 1) { const l = NAMES.map(k => [k, (CELEBRATIONS[k].on[kind] || 0) * (likes[k] ?? 1) * (k === last ? .15 : 1) * (CELEBRATIONS[k].run ? 1 : still)]); let u = r() * l.reduce((n, [, w]) => n + w, 0); for (const [k, w] of l) if (w > 0 && (u -= w) < 0) return k; return l.find(([, w]) => w > 0)[0]; }
