// Rebounds: going up for the ball, bringing it down, keeping a man off and waiting for it. Drawn from photographs of real ones. Plain tables: game/arms.js puts them on a man.
import { sm } from '../math.js';
import { oneOf } from './moves.js';
/* Measured and timed as in contests.js: he goes up in the captured block. Near the ball his hands go to it, wherever it is.
   two     both hands go for it. If not, the other arm goes to `off`, and joins in once he has the ball
   arm     [time, out, up, forward] of the wrist of the hand on the side the ball is, or of both; far: the other of two, if it isn't the same
   palm    out, up, forward
   legs, twist, lean, bend   as in contests.js
   when, odds   what there is to go by is in Arms.bounce */
const APART = [[.06, 0, 0, 0, 0], [.36, .16, .46, .04, .40], [.62, .20, .50, .08, .44], [.78, 0, 0, 0, 0]];
export const BOARDS = {
  two: {
    name: 'Both hands', two: true, arm: [[.06, .24, -.30, .24], [.20, .28, .10, .30], [.36, .16, .50, .14], [.62, .16, .50, .16], [.82, .22, .0, .34], [.94, .22, -.24, .28]], palm: [-.70, .15, .65], legs: APART, lean: [[.06, .06], [.36, -.04], [.94, .04]], odds: () => 1
  },
  back: {
    name: 'Both hands, behind his head', two: true, arm: [[.06, .24, -.30, .24], [.20, .28, .12, .28], [.36, .16, .52, -.02], [.62, .16, .50, -.02], [.82, .22, .02, .32], [.94, .22, -.24, .28]], palm: [-.70, .20, .60],
    legs: [[.06, 0, 0, 0, 0], [.36, -.18, .55, -.10, .42], [.62, -.18, .55, -.10, .42], [.78, 0, 0, 0, 0]], lean: [[.06, .06], [.36, -.18], [.62, -.16], [.94, .04]], when: { behind: .05 }, odds: () => 2.5
  },
  side: {
    name: 'Both hands, out to one side', two: true, arm: [[.06, .24, -.30, .24], [.20, .32, .12, .28], [.36, .34, .44, .12], [.62, .34, .42, .14], [.82, .26, .0, .32], [.94, .22, -.24, .28]], far: [[.06, .24, -.30, .24], [.20, .18, .14, .34], [.36, .0, .50, .20], [.62, .0, .48, .22], [.82, .16, .0, .36], [.94, .22, -.24, .28]], palm: [-.70, .15, .65],
    legs: [[.06, 0, 0, 0, 0], [.36, -.06, .30, .30, .66], [.62, -.06, .30, .28, .60], [.78, 0, 0, 0, 0]], twist: [[.06, 0], [.36, -.16], [.62, -.14], [.94, 0]], bend: [[.06, 0], [.36, .14], [.62, .13], [.94, 0]], lean: [[.06, .06], [.36, -.02], [.94, .04]], when: { wide: .20 }, odds: () => 2
  },
  one: {
    name: 'One hand, the other holding a man off', arm: [[.06, .24, -.32, .20], [.20, .26, .16, .30], [.36, .12, .54, .12], [.62, .12, .53, .14], [.82, .24, .02, .32], [.94, .24, -.26, .26]], off: [[.06, .30, -.36, .10], [.22, .50, -.20, .16], [.40, .60, -.14, .14], [.64, .58, -.16, .16], [.94, .26, -.30, .22]], palm: [-.35, .20, .85],
    legs: [[.06, 0, 0, 0, 0], [.36, -.10, .36, .30, .72], [.62, -.10, .36, .26, .62], [.78, 0, 0, 0, 0]], twist: [[.06, 0], [.36, .26], [.66, .20], [.94, 0]], bend: [[.06, 0], [.36, -.08], [.94, 0]], lean: [[.06, .06], [.36, 0], [.94, .04]], when: {}, odds: c => .2 + 4 * (c.tip || 0) + 1.3 * sm(1.3, .7, c.near) + 1.4 * sm(.12, .35, c.wide)
  }
};
export const chooseBoard = (c, r) => oneOf(BOARDS, c, r);
/* Down with it, once he has it: the ball [seconds after, to one side, up, forward], from wherever he caught it. High at first, out of everybody's reach, then
   under his chin with both elbows out. A caught ball is his from the first moment; this is only how it looks. */
export const DOWN = { end: .80, ball: [[0, 0, .40, .22], [.12, 0, .34, .24], [.30, 0, .0, .36], [.55, 0, -.13, .35], [.80, 0, -.18, .34]], join: .16, elbows: [1, .10, -.10], twist: .16, lean: .10, sink: [[0, 0], [.24, 0], [.34, .11], [.55, .07], [.80, .02]], feet: [.56, .10] };
/* While a shot is on its way. box: his man is behind him and he holds him there, low, with his backside into him and his arms out to feel where he is.
   ready: nobody to keep off, so both hands wait at his shoulders, palms to the ball. */
export const WAITING = {
  box: { name: 'Box out', hand: [.60, -.26, -.08], palm: [.10, -.25, -.95], pole: [.70, -.10, -.60], lean: .20, bow: .34, sink: .16, feet: [.66, .04] },
  ready: { name: 'Wait for the rebound', hand: [.22, .06, .30], palm: [-.15, .15, 1], pole: [.60, -.70, -.10], lean: .03, bow: .04, sink: .07, feet: [.50, .06] }
};
