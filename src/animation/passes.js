// Passes and catches, drawn from photographs of real ones. Plain tables: game/throws.js puts them on a man, game/passing.js chooses between them.
import { sm } from '../math.js';
import { suits } from './moves.js';
/* Every place is measured from the middle of his shoulders, for a man of the size the clips were captured from: metres out to the side the pass goes (or, with
   one hand, the side of the hand that throws it), up, and forward.
   name    what the viewer and the notes call it
   two     both hands throw it; the rest go out of one hand, with the other one on the ball until `off` seconds
   rel     when it leaves him, and end when he is done
   ball    [seconds, out, up, forward]: the ball, and after it has gone, where the hand that threw it goes on to
   palm    [seconds, out, up, forward]: where that palm looks. With both hands, "out" is away from the ball instead, so -1 is pressed against the side of it
   free    the other hand once it is off the ball, out to its own side
   freeSoft  how quickly the guide hand leaves its previous grip to follow the free hand path, per second
   elbow   [seconds, out, up, forward]: which way the elbow of the hand that throws it points, if not the usual way
   twist   how far his chest turns from where his feet point, toward the side the pass goes, in radians; lean and bend: forward, and to that side
   sink    how far he goes down for it, in metres
   feet    how he stands, if he isn't on the move: [metres apart, foot on that side ahead of the other]
   aim     how far to the side of him his man may be, in radians. Without it he turns to face him
   way     which hand: `strong`, `dribble` (the one he has it in), `clear` (away from the man in his way), `far` or `near` (from the man he throws to)
   pace    how fast it goes, against a plain chest pass; floor: it bounces once; loop: it may go up over somebody
   safe    how easily it is picked off by a man it passes, against a chest pass
   when, odds: as in moves.js. What there is to go by is in Passing.situation */
export const PASSES = {
  chest: {
    name: 'Chest pass', two: true, rel: .15, end: .44, ball: [[0, 0, -.28, .26], [.06, 0, -.22, .20], [.15, 0, -.14, .58], [.30, 0, -.17, .58], [.44, 0, -.28, .46]], palm: [[0, -.92, .05, .10], [.06, -.85, .02, .35], [.15, -.45, .05, .85]],
    twist: [[0, 0]], lean: [[0, .02], [.15, .12], [.44, .04]], sink: [[0, .04], [.09, .10], [.24, .04], [.44, .02]], feet: [.34, .30], pace: 1, safe: 1, odds: c => c.risk > .55 && c.d > 5 ? .1 : c.drib && c.speed > 2 ? .6 : 1.2
  },
  bounce: {
    name: 'Bounce pass', two: true, rel: .17, end: .46, ball: [[0, 0, -.32, .26], [.07, 0, -.32, .20], [.17, 0, -.52, .56], [.32, 0, -.60, .56], [.46, 0, -.52, .42]], palm: [[0, -.92, .05, .10], [.07, -.80, .10, .45], [.17, -.50, -.30, .75]],
    twist: [[0, 0]], lean: [[0, .06], [.17, .26], [.46, .08]], sink: [[0, .04], [.12, .12], [.46, .03]], feet: [.38, .40], pace: .92, floor: true, safe: .42, when: { d: [1.8, 7.5] }, odds: c => .3 + 1.6 * sm(.2, .6, c.risk) + (c.rim ? .8 : 0) + (c.press ? .4 : 0)
  },
  over: {
    name: 'Overhead pass', two: true, rel: .30, end: .60, ball: [[0, 0, -.24, .30], [.09, 0, .10, .36], [.18, 0, .54, .14], [.30, 0, .56, .40], [.42, 0, .36, .52], [.60, 0, -.10, .44]], palm: [[0, -.92, .05, .10], [.18, -.80, .10, .45], [.30, -.55, -.10, .80]],
    twist: [[0, 0]], lean: [[0, 0], [.18, -.08], [.33, .16], [.60, .04]], sink: [[0, .03], [.14, .08], [.31, 0]], feet: [.34, .42], pace: .95, loop: true, safe: .7, when: { d: [3.5, 14] }, odds: c => (c.risk > .4 && c.d > 5 ? .9 : 0) + (c.big ? .25 : .03) + (c.d > 8 ? .3 : 0) + (c.press ? .4 : 0)
  },
  push: {
    name: 'One-handed push off the dribble', rel: .13, end: .42, off: .06, way: 'dribble', ball: [[0, .24, -.38, .28], [.05, .28, -.26, .22], [.13, .22, -.14, .61], [.26, .18, -.18, .63], [.42, .20, -.40, .46]], palm: [[0, -.10, .30, .95], [.05, -.10, .12, 1], [.13, -.05, -.05, 1]], free: [[0, .20, -.40, .24], [.13, .36, -.38, .22], [.42, .34, -.44, .20]],
    twist: [[0, 0], [.05, -.12], [.15, -.42], [.42, -.10]], lean: [[0, .08], [.13, .18], [.42, .08]], sink: [[0, .03], [.16, .04], [.42, .02]], feet: [.40, -.30], pace: 1.02, safe: 1.05, when: { drib: [1, 1], d: [2, 9.5] }, odds: c => c.risk > .55 ? .1 : c.speed > 1.5 ? 1.8 : .8
  },
  wrap: {
    name: 'Round his man', rel: .24, end: .56, off: .07, way: 'clear', ball: [[0, .10, -.36, .28], [.10, .48, -.42, .22], [.18, .74, -.42, .24], [.24, .72, -.38, .44], [.38, .50, -.36, .58], [.56, .34, -.42, .42]], palm: [[0, -.90, .05, .20], [.10, -.70, .25, .60], [.24, -.45, .15, .90], [.38, -.60, -.10, .80]], free: [[0, .16, -.38, .30], [.16, .34, -.24, .42], [.30, .38, -.24, .38], [.56, .32, -.44, .22]],
    twist: [[0, 0], [.12, .18], [.24, .02], [.56, 0]], lean: [[0, .08], [.18, .16], [.56, .06]], bend: [[0, 0], [.18, .26], [.30, .20], [.56, 0]], sink: [[0, .04], [.18, .13], [.40, .08], [.56, .03]], feet: [.74, .16], pace: .95, safe: .7, when: { press: [1, 1], d: [1.5, 6.5] }, odds: c => 2.4 * c.iq / 80
  },
  baseball: {
    // Ease the guide hand out of the cupped hip grip as the throwing hand takes over.
    freeSoft: 36,
    name: 'Baseball pass', rel: .36, end: .74, off: .02, way: 'strong', ball: [[0, .23, -.3, .3], [.12, .54, -.1, .23], [.25, .61, .32, .03], [.36, .32, .56, .37], [.5, .08, .02, .63], [.74, .03, -.42, .45]], palm: [[0, -.73, .4, .58], [.14, -.23, .47, .99], [.25, -.04, .39, .71], [.36, -.06, .03, .96], [.5, -.19, -.81, .6]], elbow: [[0, .59, -.66, -.35], [.22, .66, -.48, -.38], [.36, .66, -.52, .43], [.5, .73, -.22, -.22]], free: [[0, .14, -.28, .30], [.18, .24, -.02, .56], [.28, .30, -.06, .52], [.42, .38, -.30, .22], [.74, .32, -.42, .16]],
    twist: [[0, 0], [.20, .62], [.36, -.20], [.50, -.45], [.74, -.10]], lean: [[0, 0], [.22, -.08], [.40, .16], [.54, .24], [.74, .06]], bend: [[0, 0], [.34, -.08], [.74, 0]], sink: [[0, .03], [.20, .08], [.38, .02], [.74, .02]], feet: [.40, -.52], pace: 1.28, loop: true, safe: .9, when: { d: 11.5 }, odds: c => c.d > 14 ? 2.5 : .6
  },
  behind: {
    name: 'Behind his back', rel: .24, end: .54, way: 'far', aim: [.8, 1.7], ball: [[0, .30, -.44, .16], [.09, .44, -.52, -.10], [.17, .26, -.53, -.36], [.24, -.02, -.51, -.40], [.34, -.04, -.48, -.38], [.54, .26, -.48, -.06]], palm: [[0, -.75, -.30, .50], [.09, -.80, 0, .55], [.17, -.70, .10, .70], [.24, -.90, .10, .35]], free: [[0, .30, -.40, .22], [.14, .40, -.34, .12], [.54, .34, -.44, .16]], off: 0, elbow: [[0, .55, .10, -.85]],
    twist: [[0, 0], [.10, .20], [.24, .38], [.54, .05]], lean: [[0, .06], [.20, .12], [.54, .06]], sink: [[0, .04], [.20, .07], [.54, .02]], feet: [.46, 0], pace: .92, safe: .95, when: { iq: 86, d: [2, 7.5], turn: [.6, 2], risk: [0, .4], drib: [1, 1] }, odds: 1.2
  },
  blind: {
    name: 'No-look pass', two: true, rel: .15, end: .46, way: 'near', aim: [.55, 1.25], ball: [[0, .02, -.30, .26], [.06, .10, -.26, .22], [.15, .42, -.23, .38], [.28, .44, -.26, .38], [.46, .26, -.36, .34]], palm: [[0, -.92, .05, .10], [.06, -.85, .02, .30], [.15, -.85, .20, .20]],
    twist: [[0, 0], [.06, .10], [.17, .55], [.46, .10]], lean: [[0, .04], [.15, .08], [.46, .04]], sink: [[0, .03], [.12, .06], [.46, .02]], feet: [.42, 0], pace: 1, safe: .75, away: true, when: { iq: 79, d: [2, 8], turn: [.4, 1.5], risk: [0, .55] }, odds: c => 1.1 + (c.iq > 88 ? .8 : 0)
  },
  hook: {
    name: 'Hook pass over his man', rel: .29, end: .62, off: .12, way: 'far', aim: [.7, 1.4], ball: [[0, .22, -.33, .32], [.11, .41, -.21, .33], [.21, .47, .42, .22], [.29, .28, .61, .15], [.4, -.06, .47, .26], [.62, .17, -.17, .34]], palm: [[0, -.91, -.09, .2], [.12, .05, .37, .5], [.21, -.5, .72, .2], [.29, -1.34, -.09, .26], [.4, -.67, -.43, -.52]], elbow: [[0, .11, -.71, -.29], [.2, .36, -.4, .47], [.3, .41, .09, .36], [.62, .56, -.51, .32]], free: [[0, .16, -.28, .28], [.16, .42, -.16, .38], [.32, .60, -.06, .18], [.62, .32, -.42, .18]],
    twist: [[0, 0], [.14, .10], [.29, -.15], [.62, 0]], lean: [[0, .04], [.62, .04]], bend: [[0, 0], [.14, .10], [.30, -.14], [.62, 0]], sink: [[0, .04], [.14, .07], [.29, -.01], [.62, .02]], feet: [.46, 0], pace: .95, loop: true, safe: .6, when: { press: [1, 1], d: [3, 9], iq: 72 }, odds: c => .9 + (c.big ? .5 : 0)
  },
  dump: {
    name: 'Dropped off underhand', rel: .13, end: .42, off: .05, way: 'dribble', ball: [[0, .20, -.46, .26], [.05, .26, -.54, .18], [.13, .20, -.50, .56], [.24, .16, -.36, .62], [.42, .20, -.40, .40]], palm: [[0, -.25, .55, .75], [.05, -.10, .60, .80], [.13, -.10, .75, .62], [.24, -.10, .90, .30]], free: [[0, .18, -.44, .24], [.14, .38, -.36, .20], [.42, .34, -.44, .18]],
    twist: [[0, 0], [.13, -.24], [.42, -.05]], lean: [[0, .10], [.13, .18], [.42, .08]], sink: [[0, .06], [.13, .10], [.42, .03]], feet: [.42, -.25], pace: .82, safe: .9, when: { d: [0, 3.4] }, odds: c => 1.6 + (c.rim ? 1 : 0)
  }
};
// Straight passes and pushes off the dribble can gather the last bounce
// in front. Throws around the body need the full turn from the first frame.
export function gathers(kind) {
  const { way } = PASSES[kind];
  return !way || way === 'dribble';
}

// which of them he throws. No man in the way, nobody near, not on the move: mostly a plain one
export function choosePass(c, r) { const l = Object.keys(PASSES).filter(k => suits(PASSES[k], c)), w = l.map(k => { const { odds: o } = PASSES[k]; return typeof o === 'function' ? o(c) : o; }); let x = r() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < l.length; i++) if ((x -= w[i]) <= 0) return l[i]; return l[0]; }

/* How a man gets ready for a ball that will reach him at a given place. u: how high, for a man of the same size; l: how far to his left.
   fingers and palm are for his left hand, to his left, up and forward; gap is the way from the ball to each hand's side of it. */
const LOW = .98, HIGH = 1.70, WIDE = .24;
export const CATCHES = {
  chest: { name: 'Catch at the chest', fingers: [-.10, .75, .65], palm: [-.62, -.08, .78], sink: .04, lean: .06, feet: [.40, .10] },
  low: { name: 'Catch at the knees', fingers: [-.06, -.74, .67], palm: [-.50, .42, .76], sink: .17, lean: .30, feet: [.54, .14] },
  high: { name: 'Catch over his head', fingers: [-.04, .97, .24], palm: [-.66, .04, .75], sink: -.01, lean: -.04, feet: [.36, .12], shrug: .5 },
  wide: { name: 'Catch to one side', fingers: [-.05, .62, .78], palm: [-.66, -.05, .75], sink: .08, lean: .08, feet: [.62, 0], reach: true },
  one: { name: 'One-handed catch', fingers: [.12, .70, .70], palm: [-.05, .10, 1], sink: .05, lean: .06, feet: [.50, 0], reach: true, one: true },
  ready: { name: 'Catch, ready to shoot', fingers: [-.08, .86, .50], palm: [-.58, .10, .81], sink: .10, lean: .10, feet: [.44, .14], early: true }
};
// hands: he is one who will stick out a single hand for it
export const chooseCatch = ({ u, l, ready, hands }) => hands && (Math.abs(l) > .355 && u > LOW || u > 1.98) ? 'one' : u < LOW ? 'low' : u > HIGH ? 'high' : Math.abs(l) > WIDE ? 'wide' : ready ? 'ready' : 'chest';
