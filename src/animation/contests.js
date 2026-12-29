// Getting a hand up: jumping at a shot, or standing in front of one. Drawn from photographs of real ones. Plain tables: game/arms.js puts them on a man.
import { sm } from '../math.js';
import { oneOf } from './moves.js';
/* Places are measured as in passes.js: from the middle of his shoulders, out to the side of the hand in question, up, and forward. He jumps in the captured
   block, whose clock these run by: off the floor at .21, highest at .47 and down again at .73.
   two     both arms go up; otherwise one does, and the other goes to `off`
   arm     [time, out, up, forward]: the wrist of the hand that goes up; off: the other
   palm    out, up, forward: where that palm looks with the hand up. As it comes down it turns to the floor: see palmAt
   legs    [time, thigh and knee on the side of that hand, thigh and knee on the other], added to the clip
   twist, lean, bend   as in passes.js: that shoulder forward, forward, and to that side
   when, odds          as in moves.js. What there is to go by is in Arms.shot */
export const CONTESTS = {
  straight: {
    name: 'Straight up, both arms', two: true, arm: [[.06, .24, -.30, .24], [.15, .27, .12, .32], [.28, .19, .62, .08], [.62, .19, .62, .08], [.82, .27, .05, .42], [.94, .27, -.32, .30]], palm: [-.05, -.05, 1],
    legs: [[.06, 0, 0, 0, 0], [.36, .10, .20, .10, .20], [.66, .06, .12, .06, .12], [.80, 0, 0, 0, 0]], lean: [[.06, .04], [.36, -.06], [.70, -.03], [.94, .02]], when: { d: [0, 1.2], front: [.2, 1] }, odds: c => (c.lay ? 1.1 : .5)
  },
  high: {
    name: 'One arm up', arm: [[.06, .24, -.32, .20], [.15, .24, .16, .34], [.28, .11, .60, .20], [.62, .10, .59, .22], [.82, .24, .04, .44], [.94, .27, -.32, .30]], off: [[.06, .30, -.42, .10], [.36, .56, -.46, .10], [.66, .58, -.52, .12], [.94, .34, -.50, .20]], palm: [-.10, -.05, 1],
    legs: [[.06, 0, 0, 0, 0], [.36, -.08, .30, .16, .62], [.62, -.08, .30, .14, .55], [.78, 0, 0, 0, 0]], twist: [[.06, 0], [.36, .30], [.70, .22], [.94, 0]], bend: [[.06, 0], [.36, -.10], [.70, -.06], [.94, 0]], lean: [[.06, .04], [.36, .05], [.94, .02]], odds: () => 1.2
  },
  across: {
    name: 'Reach across', arm: [[.06, .24, -.32, .20], [.15, .10, .12, .36], [.28, -.20, .44, .32], [.62, -.24, .40, .34], [.82, .10, .0, .36], [.94, .22, -.30, .22]], off: [[.06, .30, -.42, .08], [.36, .52, -.48, -.04], [.62, .55, -.52, .0], [.80, .48, -.52, .12], [.94, .34, -.50, .20]], palm: [-.30, -.10, .95],
    legs: [[.06, 0, 0, 0, 0], [.36, .26, .55, -.12, .42], [.62, .22, .50, -.10, .36], [.78, 0, 0, 0, 0]], twist: [[.06, 0], [.36, .52], [.68, .46], [.94, 0]], bend: [[.06, 0], [.36, -.16], [.68, -.14], [.94, 0]], lean: [[.06, .04], [.36, .10], [.94, .02]], when: { wide: .28 }, odds: () => 1.6
  },
  chase: {
    name: 'Chase it down', arm: [[.06, .22, -.30, .10], [.15, .20, .20, .20], [.28, .08, .46, .32], [.60, .06, .40, .38], [.80, .20, -.05, .38], [.94, .24, -.30, .22]], off: [[.06, .28, -.40, .20], [.36, .46, -.50, -.12], [.62, .50, -.54, -.06], [.94, .34, -.50, .16]], palm: [-.10, -.35, .92],
    legs: [[.06, 0, 0, 0, 0], [.22, -.05, .20, .55, .80], [.40, -.22, .60, .70, 1.05], [.62, -.16, .45, .40, .60], [.78, 0, 0, 0, 0]], twist: [[.06, -.10], [.36, .42], [.62, .50], [.94, 0]], bend: [[.06, 0], [.36, -.08], [.94, 0]], lean: [[.06, .10], [.36, .22], [.62, .24], [.94, .06]], when: { chasing: 1 }, odds: () => 9
  }
};
// Where a palm looks with the hand u above his shoulders. A wrist can't keep the palm to the front while the arm comes down past it: the hand would have to turn right over on the way
const HANGS = [-.50, -.72, .40];
export const palmAt = (palm, u) => { const k = sm(.10, .44, u); return HANGS.map((v, j) => v + (palm[j] - v) * k); };
export const chooseContest = (c, r) => oneOf(CONTESTS, c, r);
/* A shot he gets to. He draws his arm back, swings it through the ball and on down past it.
   back, bent   how far back his arm goes about the shoulder, in radians, and how much of its length is left meanwhile: he hardly bends it
   draw     seconds before he meets the ball: from when he draws back, until when he has, and from when he swings
   by       how much of the swing's speed comes at the end of it
   on       how fast it goes on, in radians a second, and how quickly that runs out, in seconds
   turn, bend, lean, shrug   what his trunk adds to get there, in radians: that shoulder forward, up, his chest forward; and how far his shoulders come up */
export const SLAP = { back: .5, bent: .97, draw: [.17, .085, .075], by: 1.5, on: [15, .11], turn: .42, bend: -.17, lean: .10, shrug: .35 };

/* On the floor, with a hand up in front of a shot. hand: his hand up, far from the shooter or close, against the middle of his shoulders; off: the other.
   lean, twist, sink, feet as in passes.js. d: how far off he is, in metres */
export const HANDS_UP = {
  face: { name: 'A hand in his face', hand: [.12, .42, .38], off: [.50, -.16, .20], palm: [-.10, 0, 1], twist: .30, lean: .06, bend: -.06, sink: .02, feet: [.40, .22], when: { d: [.6, 1.5] }, odds: () => 1.4 },
  tall: { name: 'Both hands up', two: true, hand: [.21, .60, .20], palm: [-.05, -.05, 1], twist: 0, lean: -.04, bend: 0, sink: 0, feet: [.38, .06], when: { d: [0, 1.15] }, odds: c => (c.rim ? 1.6 : .4) },
  late: { name: 'Stretch out at him', hand: [.10, .30, .50], off: [.44, -.26, -.06], palm: [-.10, -.15, 1], twist: .48, lean: .20, bend: -.05, sink: .06, feet: [.40, .52], when: { d: [1.3, 3.5] }, odds: () => 1.4 }
};
export const chooseHandsUp = (c, r) => oneOf(HANDS_UP, c, r);
