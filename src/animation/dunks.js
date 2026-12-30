// Dunk choreography. The legs and take-off are captured; the ball path, palm, body lean, leg shape, spin and hang are drawn here.
// All of them end in the same throw-down, from the last key of the ball to rel: see throwDown in game/dunking.js. The last key is where he has it cocked, so it is high, and at least .05 before rel.
// Times are seconds in the base clip. Ball keys are measured from the middle of the shoulders, in metres:
// [time, out toward the dunking hand, up, forward, palm angle (0 forward, -90 down, -180 back, -270 up).
// The palm must never point along the arm, or the hand flips over. Keep the ball where an arm can take it (test/joints.test.js): the hand is held to
// what the wrist can do, so a path that asks for more leaves it sliding round the ball.
// roll: start the finishing hand on the side of the ball, then roll the palm behind it from this time.
// turn is [time, radians away from the dunking hand]: which way he faces, when it isn't the usual slight turn of the free shoulder to the rim.
// free is where the free hand goes, from when it leaves the ball: [time, out to its own side, up, forward], from the middle of the shoulders.
// lean is [time, radians forward]; legs is [time, thigh, knee], for both legs, or the free side's and then the dunking side's. spin: when he turns in the air, and how many half turns; an odd number
// leaves his back to the rim. stand: metres short of the rim he finishes. hang: how much less often he hangs on it
import { tr } from '../i18n.js';
export const DUNKS = {
  one: { rel: .93, say: n => tr('{name} throws it down', { name: n }), ball: [[.58, .08, .1, .36, -40], [.71, .22, .7, .19, -15], [.83, .2, .7, -.16, 0]], lean: [[.55, 0], [.80, -.24], [.95, .20], [1.3, 0]],
    // The free arm sweeps out as the ball goes back. Keep the driving knee ahead until the downswing.
    free: [[.56, .22, .02, .35], [.72, .50, .08, .32], [.85, .64, -.19, .13], [.97, .52, -.40, -.04], [1.18, .36, -.42, .18]],
    legs: [[.60, 0, 0, 0, 0], [.72, -.14, .38, .61, .70], [.82, -.23, .65, .69, .97], [.94, .02, .46, .45, .69], [1.08, .21, .32, .22, .34], [1.28, 0, 0, 0, 0]] },
  two: { rel: .93, two: 1, say: n => tr('{name} with two hands', { name: n }), ball: [[.58, 0, .12, .36, -30], [.72, 0, .66, .22, -20], [.83, 0, .7, -.09, -10]], lean: [[.55, 0], [.82, -.28], [.95, .30], [1.3, 0]], legs: [[.6, 0, 0], [.82, -.15, .95], [.97, .45, .55], [1.28, 0, 0]] },
  tomahawk: { roll: .43, rel: .96, say: n => tr('Tomahawk by {name}', { name: n }), ball: [[.54, .14, .02, .36, 0], [.67, .17, .67, .27, 0], [.78, .15, .6, -.23, 0], [.86, .16, .61, -.24, -5]], lean: [[.5, 0], [.68, -.20], [.84, -.44], [.97, .38], [1.16, .16], [1.34, 0]], legs: [[.6, 0, 0], [.82, -.35, 1.25], [.98, .55, .60], [1.28, 0, 0]] },
  // A straight arm sweeps up from the hip, with the other arm trailing and the near knee tucked high.
  scoop: { rel: .96, say: n => tr('{name} swings it over', { name: n }),
    ball: [[.52, .18, -.30, .40, 35], [.64, .40, -.15, .63, 45], [.73, .45, .25, .65, 22], [.81, .32, .63, .37, -5], [.87, .22, .75, .04, -10]],
    free: [[.56, .27, -.12, .37], [.73, .67, -.28, .02], [.88, .61, -.34, -.18], [1.1, .44, -.38, .18]],
    lean: [[.50, .10], [.74, -.14], [.88, -.04], [.97, .28], [1.3, 0]],
    legs: [[.58, 0, 0, 0, 0], [.78, -.22, .55, 1.10, 1.25], [.96, .12, .48, .72, .85], [1.28, 0, 0, 0, 0]] },
  // Pull it down outside the shoulder before punching it back up with one hand.
  clutch1: { rel: 1.0, say: n => tr('Double clutch by {name}', { name: n }),
    ball: [[.54, .12, .12, .41, -25], [.65, .27, .59, .34, -10], [.78, .52, -.12, .42, -45], [.85, .49, .35, .42, -25], [.91, .27, .73, .10, -10]],
    lean: [[.48, 0], [.65, -.15], [.78, .20], [.91, -.10], [1.01, .29], [1.32, 0]],
    legs: [[.58, 0, 0, 0, 0], [.78, .45, 1.12, 1.1, 1.42], [.94, -.14, .65, .26, .78], [1.1, .22, .35, .24, .42], [1.3, 0, 0, 0, 0]] },
  windmill: { rel: .98, gather: .40, say: n => tr('Windmill by {name}', { name: n }), hang: .4, turn: [[.48, .02], [.66, -.71], [.80, -.12], [.98, .31], [1.12, .32], [1.36, 0]], ball: [[.42, .19, -.3, .34, -62], [.54, .32, -.62, .03, -166], [.65, .39, -.32, -.45, -259], [.76, .41, .33, -.6, -278], [.87, .21, .76, -.12, -362]], lean: [[.42, .08], [.65, -.12], [.82, -.28], [.98, .30], [1.34, 0]], legs: [[.6, 0, 0], [.80, .20, 1.0], [.99, .40, .50], [1.28, 0, 0]] },
  reverse: { rel: .95, two: 1, stand: .62, spin: [.56, .90, 1], hang: .5, say: n => tr('Reverse dunk by {name}', { name: n }), ball: [[.58, 0, .08, .36, -20], [.74, 0, .61, .32, -50], [.86, 0, .7, .02, -90]], lean: [[.55, 0], [.80, -.12], [.96, -.42], [1.12, -.20], [1.34, 0]], legs: [[.6, 0, 0], [.80, .35, 1.05], [.98, .10, .60], [1.28, 0, 0]] },
  double: { rel: 1.0, two: 1, say: n => tr('Double clutch by {name}', { name: n }), ball: [[.56, 0, .42, .54, -20], [.67, 0, .62, .32, -10], [.78, 0, -.16, .4, -40], [.89, 0, .7, .07, -20]], lean: [[.55, 0], [.67, -.18], [.80, .34], [.91, -.04], [1.01, .26], [1.34, 0]], legs: [[.6, 0, 0], [.80, 1.05, 1.55], [.95, .30, .85], [1.05, .30, .45], [1.30, 0, 0]] },
  // he gathers it in close, turns all the way round and puts it down as he comes to face the rim
  spin360: { rel: 1.0, spin: [.52, .97, 2], hang: .4, say: n => tr('{name} with the 360', { name: n }), ball: [[.52, .06, -.06, .34, -65], [.66, .12, -.1, .34, -75], [.79, .23, .39, .37, -40], [.9, .2, .75, .05, -10]], lean: [[.5, 0], [.70, .10], [.88, -.14], [1.0, .28], [1.34, 0]], legs: [[.6, 0, 0], [.80, .30, 1.05], [1.0, .30, .55], [1.28, 0, 0]] },
  // the ball swings low across him, lying in his palm, then out and up on the dunking side
  cradle: { rel: 1.0, hang: .6, say: n => tr('{name} rocks the cradle', { name: n }), turn: [[.50, .10], [.66, .16], [.80, -.38], [.88, -.24], [.98, .28], [1.12, .30], [1.36, 0]], ball: [[.48, .01, -.19, .39, 108], [.63, -.24, -.37, .37, 79], [.72, .04, -.52, .28, 96], [.8, .74, -.18, .26, 64], [.86, .84, .28, .15, -10], [.93, .43, .73, .05, -8]], lean: [[.42, .08], [.70, .20], [.88, -.22], [1.0, .30], [1.34, 0]], legs: [[.6, 0, 0], [.82, .30, 1.0], [1.01, .35, .50], [1.28, 0, 0]] },
  // up past his ear with one hand and back over his head
  reverse1: { rel: .97, stand: .60, spin: [.56, .92, 1], hang: .4, say: n => tr('One-handed reverse by {name}', { name: n }), ball: [[.56, .38, .05, .61, 50], [.7, .3, .37, .61, 63], [.8, .19, .66, .36, 167], [.89, .15, .74, .11, 189]], lean: [[.55, 0], [.80, -.10], [.97, -.38], [1.12, -.20], [1.34, 0]], legs: [[.6, 0, 0], [.80, .30, 1.15], [.98, .10, .70], [1.28, 0, 0]] },
  // under the raised thigh from one hand to the other, then up on the far side
  between: { rel: 1.02, swap: .78, hang: .4, say: n => tr('{name} goes between the legs', { name: n }), ball: [[.52, -.11, -.14, .37, 23], [.64, -.32, -.38, .22, 55], [.71, -.2, -.52, .05, 75], [.78, .24, -.55, -.12, 81], [.84, .6, -.36, .23, 81], [.9, .79, .22, .13, 50], [.965, .46, .72, .13, 1]], lean: [[.45, .06], [.76, .95], [.93, -.10], [1.02, .28], [1.34, 0]], legs: [[.50, 0, 0, 0, 0], [.70, -.1, .6, 1.9, .7], [.82, 0, .7, 1.8, .9], [1.02, .3, .5, .4, .5], [1.28, 0, 0, 0, 0]] },
  // he throws it off the backboard, goes up after it and puts it back down. toss: when it leaves his hands; meet: when he has it again
  glass: { rel: 1.02, t0: .06, toss: .14, meet: .92, hang: .6, sure: .95, say: n => tr('{name} off the backboard', { name: n }), ball: [[.92, .37, .73, .05, -10], [.96, .3, .74, 0, -10]], lean: [[.55, 0], [.84, -.16], [1.02, .28], [1.34, 0]], legs: [[.6, 0, 0], [.84, -.1, 1.0], [1.03, .35, .5], [1.28, 0, 0]] },
  // a teammate's lob, met in the air (see game/lobs.js)
  alley: { rel: 1.0, lob: 1, t0: .16, meet: .86, hang: .7, sure: .92, say: (n, from) => from ? tr('Alley-oop! {from} to {name}', { name: n, from }) : tr('Alley-oop to {name}', { name: n }), ball: [[.86, .23, .71, .21, -20], [.91, .2, .75, .02, -10]], lean: [[.55, 0], [.82, -.20], [1.0, .28], [1.34, 0]], legs: [[.6, 0, 0], [.82, -.2, 1.1], [1.0, .4, .55], [1.28, 0, 0]] },
  alley2: { rel: 1.0, lob: 1, t0: .16, meet: .86, two: 1, hang: .7, sure: .94, say: (n, from) => from ? tr('Alley-oop! {from} to {name}', { name: n, from }) : tr('Alley-oop to {name}', { name: n }), ball: [[.86, 0, .66, .22, -20], [.91, 0, .7, -.02, -10]], lean: [[.55, 0], [.82, -.24], [1.0, .30], [1.34, 0]], legs: [[.6, 0, 0], [.82, -.15, 1.0], [1.0, .45, .55], [1.28, 0, 0]] },
  // a miss, met over the rim (see game/putbacks.js)
  putback: { rel: 1.0, lob: 1, t0: .3, meet: .86, hang: .7, sure: .94, say: n => tr('Putback dunk by {name}', { name: n }), ball: [[.86, .23, .71, .21, -20], [.91, .2, .75, .02, -10]], lean: [[.55, 0], [.82, -.20], [1.0, .28], [1.34, 0]], legs: [[.6, 0, 0], [.82, -.2, 1.1], [1.0, .4, .55], [1.28, 0, 0]] },
  putback2: { rel: 1.0, lob: 1, t0: .3, meet: .86, two: 1, hang: .7, sure: .96, say: n => tr('{name} slams home the miss', { name: n }), ball: [[.86, 0, .66, .22, -20], [.91, 0, .7, -.02, -10]], lean: [[.55, 0], [.82, -.24], [1.0, .30], [1.34, 0]], legs: [[.6, 0, 0], [.82, -.15, 1.0], [1.0, .45, .55], [1.28, 0, 0]] },
  // taken back behind his head first, or with both hands and a knee up over whoever is there
  putback3: { rel: 1.04, lob: 1, t0: .3, meet: .84, hang: .7, sure: .93, say: n => tr('Putback tomahawk by {name}', { name: n }), ball: [[.84, .25, .7, .25, -20], [.89, .2, .74, .03, -10], [.95, .17, .64, -.18, -5]], lean: [[.55, 0], [.84, -.18], [.95, -.38], [1.04, .34], [1.36, 0]], legs: [[.6, 0, 0], [.86, -.30, 1.25], [1.04, .50, .55], [1.29, 0, 0]] },
  putback4: { rel: 1.0, lob: 1, t0: .3, meet: .86, two: 1, hang: .7, sure: .96, say: n => tr('{name} goes over the top for the miss', { name: n }), ball: [[.86, 0, .67, .22, -20], [.91, 0, .71, -.02, -10]], lean: [[.55, 0], [.82, -.18], [1.0, .26], [1.34, 0]], legs: [[.56, 0, 0, 0, 0], [.78, -.12, .40, 1.30, 1.40], [.98, -.02, .35, 1.20, 1.30], [1.14, .10, .25, .55, .70], [1.30, 0, 0, 0, 0]] },
  // arm straight up behind his head and held there
  statue: { rel: 1.02, hang: .7, say: n => tr('{name}, Statue of Liberty', { name: n }), ball: [[.52, .1, .04, .36, -10], [.66, .33, .69, .19, -10], [.76, .24, .72, -.15, -10], [.9, .22, .75, -.13, -10]], lean: [[.5, 0], [.70, -.12], [.90, -.26], [1.02, .32], [1.34, 0]], legs: [[.6, 0, 0], [.82, -.25, 1.15], [1.03, .45, .55], [1.28, 0, 0]] },
  // all the way round with the arm going the other way
  mill360: { rel: 1.02, spin: [.50, .97, 2], hang: .3, say: n => tr('{name} with a 360 windmill', { name: n }), ball: [[.46, .2, -.29, .3, -79], [.58, .4, -.56, -.03, -205], [.69, .35, -.32, -.5, -175], [.8, .40, .27, -.53, -246], [.92, .16, .77, -.09, -382]], lean: [[.42, .08], [.70, 0], [.88, -.20], [1.02, .28], [1.34, 0]], legs: [[.6, 0, 0], [.82, .25, 1.05], [1.03, .35, .50], [1.28, 0, 0]] },
  // up, down again as he turns, and back over his head
  pump: { rel: 1.02, two: 1, stand: .62, spin: [.56, .94, 1], hang: .4, say: n => tr('{name} double-clutches it in reverse', { name: n }), ball: [[.54, 0, .27, .62, -20], [.66, 0, .6, .34, -20], [.78, 0, -.14, .42, -40], [.87, 0, .4, .56, -60], [.95, 0, .7, .12, -90]], lean: [[.55, 0], [.68, -.10], [.80, .26], [.97, -.40], [1.14, -.20], [1.34, 0]], legs: [[.6, 0, 0], [.80, .90, 1.45], [.98, .15, .70], [1.28, 0, 0]] },
  // one knee driven up at whoever is in the way, and both hands over the top of him
  knee: { rel: .95, two: 1, say: n => tr('{name} goes over the top', { name: n }), ball: [[.56, 0, .12, .36, -30], [.7, 0, .64, .27, -20], [.84, 0, .71, .02, -10]], lean: [[.55, 0], [.80, -.16], [.96, .22], [1.3, 0]], legs: [[.56, 0, 0, 0, 0], [.76, -.12, .35, 1.35, 1.45], [.94, -.02, .35, 1.25, 1.35], [1.12, .10, .25, .55, .70], [1.30, 0, 0, 0, 0]] },
  // bent back like a bow, the ball behind his head and his heels behind him
  arch: { rel: 1.0, two: 1, say: n => tr('{name} brings it from way back', { name: n }), ball: [[.56, 0, .08, .36, -20], [.69, 0, .65, .24, -10], [.81, 0, .6, -.22, 0], [.89, 0, .61, -.23, 0]], lean: [[.5, 0], [.68, -.16], [.86, -.46], [1.0, .38], [1.18, .14], [1.36, 0]], legs: [[.58, 0, 0], [.84, -.38, 1.45], [1.0, .55, .60], [1.28, 0, 0]] },
  // held out wide, away from everybody, and swung over
  side: { roll: .43, rel: .98, say: n => tr('{name} swings it over', { name: n }), turn: [[.52, .10], [.78, -.42], [.98, .30], [1.12, .30], [1.36, 0]], ball: [[.54, .1, .02, .36, -20], [.68, .75, .11, .44, 10], [.78, .91, .2, .08, 20], [.86, .77, .5, 0, 5], [.92, .44, .72, 0, -5]], free: [[.60, .20, .30, .40], [.78, .22, .56, .30], [.98, .40, .20, .35], [1.2, .40, -.30, .20]], lean: [[.52, 0], [.78, -.10], [.98, .26], [1.3, 0]], legs: [[.58, 0, 0, 0, 0], [.80, -.05, .30, .75, 1.05], [.98, .20, .40, .45, .60], [1.28, 0, 0, 0, 0]] },
  // from a long way out, one leg reaching ahead and the other trailing, the ball up there all the way
  fly: { rel: 1.02, hang: .7, say: n => tr('{name} takes flight', { name: n }), ball: [[.52, .08, .04, .37, -30], [.66, .22, .67, .32, -20], [.78, .25, .76, .11, -10], [.93, .24, .76, .06, -10]], free: [[.58, .34, .02, .32], [.76, .86, -.10, .02], [.94, .92, -.20, .04], [1.1, .66, -.40, .12]], lean: [[.5, 0], [.76, .12], [.92, .06], [1.03, .30], [1.34, 0]], legs: [[.56, 0, 0, 0, 0], [.76, -.42, .45, 1.05, .40], [.92, -.42, .50, 1.05, .35], [1.08, .10, .45, .55, .45], [1.30, 0, 0, 0, 0]] },
  // both hands on it all the way round: down, out to the side and over
  mill2: { rel: 1.02, two: 1, hang: .4, gather: .40, say: n => tr('Two-handed windmill by {name}', { name: n }), turn: [[.46, 0], [.70, -.62], [.80, -.60], [.92, -.15], [1.02, 0], [1.36, 0]], ball: [[.46, 0, -.26, .37, -30], [.58, .14, -.42, .33, -40], [.7, .34, -.22, .36, -60], [.79, .38, .24, .36, -80], [.87, .27, .61, .25, -60], [.94, .07, .71, .04, -10]], lean: [[.42, .10], [.62, .20], [.84, -.20], [1.02, .30], [1.34, 0]], legs: [[.6, 0, 0], [.82, .15, 1.10], [1.02, .40, .50], [1.28, 0, 0]] },
  // a lob met and taken back behind his head, or put down behind him
  alley3: { rel: 1.02, lob: 1, t0: .16, meet: .80, hang: .7, sure: .92, say: (n, from) => from ? tr('Alley-oop tomahawk! {from} to {name}', { name: n, from }) : tr('Alley-oop tomahawk by {name}', { name: n }), ball: [[.8, .25, .7, .27, -20], [.86, .2, .74, .03, -10], [.92, .17, .64, -.18, -5]], lean: [[.55, 0], [.82, -.18], [.92, -.38], [1.02, .34], [1.34, 0]], legs: [[.6, 0, 0], [.84, -.30, 1.25], [1.02, .50, .55], [1.28, 0, 0]] },
  alleyrev: { rel: 1.02, lob: 1, t0: .16, meet: .80, two: 1, stand: .62, spin: [.70, .98, 1], hang: .4, sure: .92, say: (n, from) => from ? tr('Reverse alley-oop! {from} to {name}', { name: n, from }) : tr('Reverse alley-oop by {name}', { name: n }), ball: [[.8, 0, .58, .27, -30], [.92, 0, .7, .07, -90]], lean: [[.55, 0], [.82, -.10], [1.02, -.40], [1.16, -.20], [1.34, 0]], legs: [[.6, 0, 0], [.84, .35, 1.05], [1.02, .10, .60], [1.28, 0, 0]] },
  stand1: { roll: .10, base: 'shot', rel: .70, t0: .04, air: .66, off: .41, land: .965, end: 1.2, arc: [.40, .99], say: n => tr('{name} puts it down with one hand', { name: n }), ball: [[.06, .06, -.26, .36, -65], [.3, .08, -.18, .38, -65], [.45, .17, .57, .45, -30], [.58, .21, .75, .02, -10]], free: [[.34, .30, .04, .40], [.50, .66, .06, .30], [.70, .70, -.14, .22], [.95, .50, -.38, .08]], lean: [[0, 0], [.25, .16], [.56, -.14], [.71, .26], [.95, 0]], legs: [[.4, 0, 0, 0, 0], [.58, -.05, .55, .45, .95], [.74, .20, .40, .40, .50], [.93, 0, 0, 0, 0]] },
  standrev: { base: 'shot', rel: .72, two: 1, t0: .04, air: .66, off: .41, land: .965, end: 1.2, arc: [.40, .99], stand: .58, spin: [.30, .64, 1], say: n => tr('{name}, in reverse', { name: n }), ball: [[.06, 0, -.28, .36, 0], [.28, 0, -.2, .38, 0], [.44, 0, .5, .47, -30], [.6, 0, .7, .07, -90]], lean: [[0, 0], [.22, .14], [.52, -.10], [.72, -.38], [.86, -.18], [1.0, 0]], legs: [[.38, 0, 0], [.56, .30, .90], [.74, .10, .55], [.93, 0, 0]] },
  stand: { base: 'shot', rel: .70, two: 1, t0: .04, air: .66, off: .41, land: .965, end: 1.2, arc: [.40, .99], say: n => tr('{name} with the power dunk', { name: n }), ball: [[.06, 0, -.28, .36, 0], [.3, 0, -.2, .38, 0], [.45, 0, .54, .43, -10], [.58, 0, .7, -.02, -10]], lean: [[0, 0], [.25, .16], [.56, -.20], [.71, .28], [.95, 0]], legs: [[.4, 0, 0], [.58, -.05, .80], [.74, .35, .45], [.93, 0, 0]] }
};
// Running two-foot finishes share the hand paths, release and calls with
// their one-foot counterparts. Both feet push before the airborne pose
// starts. Bring them back underneath him together for the landing.
const power = [[.62, 0, 0], [.78, -.14, .72], [.94, .24, .58], [1.10, .28, .35], [1.28, 0, 0]];
const bow = [[.62, 0, 0], [.82, -.32, 1.15], [.99, .40, .72], [1.14, .24, .32], [1.28, 0, 0]];
const tuck = [[.62, 0, 0], [.79, .84, 1.35], [.96, .28, .74], [1.10, .18, .40], [1.28, 0, 0]];
const turn = [[.62, 0, 0], [.80, .32, .92], [.98, .06, .55], [1.18, .16, .24], [1.28, 0, 0]];
const sweep = [[.62, 0, 0, 0, 0], [.81, -.10, .72, .39, 1.06], [.99, .29, .53, .43, .59], [1.28, 0, 0, 0, 0]];
const plants = {
  one: { legs: power }, two: { legs: power }, tomahawk: { legs: bow }, arch: { legs: bow },
  windmill: { legs: sweep }, mill2: { legs: power },
  spin360: { legs: turn, spin: [.57, .97, 2] }, mill360: { legs: turn, spin: [.56, .97, 2] },
  // Fold around the ball only after the block foot has pushed off.
  between: { legs: [[.60, 0, 0, 0, 0], [.75, -.12, .52, 1.94, .72], [.82, 0, .70, 1.98, .90], [1.02, .3, .5, .4, .5], [1.28, 0, 0, 0, 0]] },
  double: { legs: tuck }, clutch1: { legs: tuck },
  reverse: { legs: turn }, reverse1: { legs: turn }, pump: { legs: tuck },
  scoop: { legs: sweep }, side: { legs: sweep }, cradle: { legs: sweep }, statue: { legs: bow }
};
for (const [finish, pose] of Object.entries(plants)) {
  DUNKS['plant-' + finish] = { ...DUNKS[finish], ...pose, base: 'twoFoot', finish };
}
// What his legs do while he hangs on the rim: thigh and knee, the free side's and then the dunking side's.
// still: as he came. tuck: heels up under him. swing: both legs up in front. kick: one leg thrown up. bow: arched, with his feet behind him
export const HANGS = { still: [.15, .30, .15, .30], tuck: [.35, 1.55, .25, 1.45], swing: [1.25, .75, 1.15, .65], kick: [.10, .55, 1.65, .60], bow: [-.38, .95, -.30, .70] };
// smooth curve through keys, component i
export function curve(K, t, i) { const n = K.length; if (t <= K[0][0]) return K[0][i]; if (t >= K[n - 1][0]) return K[n - 1][i]; let k = 0; while (t > K[k + 1][0]) k++; const a = K[k], b = K[k + 1], h = b[0] - a[0], u = (t - a[0]) / h, tan = j => j <= 0 || j >= n - 1 ? 0 : (K[j + 1][i] - K[j - 1][i]) / (K[j + 1][0] - K[j - 1][0]), m0 = tan(k) * h, m1 = tan(k + 1) * h, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * a[i] + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * b[i] + (u3 - u2) * m1; }
// which dunk fits: free = metres to the nearest defender, d = distance out, big = post player, jmp = how well he jumps, side = radians
// off straight on. Lobs are chosen by chooseLob.
const LONG = ['windmill', 'cradle', 'spin360', 'between', 'mill360', 'statue', 'fly', 'mill2'], BACK = ['reverse', 'reverse1', 'pump'], LEAP = { spin360: 75, between: 78, mill360: 84, fly: 72, stand1: 70, standrev: 74 };
const draw = (r, w) => { let t = 0; for (const k in w) t += w[k]; let x = r() * t; for (const k in w) if ((x -= w[k]) <= 0) return k; };
export function chooseDunk(r, { free, d, big, stand, last, jmp = 99, side = 0 }) {
  const w = stand ? { stand: free < 1.35 ? 5 : 2.6, stand1: free < 1.35 ? 1 : 2, standrev: free < 1.35 || d < .8 ? 0 : 1.2 }
    : free < 1.35 ? { two: 3.4, one: 2.8, knee: 2.6, double: 2, side: 1.2 } : free < 2.1 ? { one: 2.6, two: 2.4, tomahawk: 2.4, double: 2, knee: 1.8, side: 1.8, arch: 1.8, reverse: .6, reverse1: .6, pump: .5 }
    : { tomahawk: 1.6, scoop: 1, windmill: 2.6, fly: 2.4, cradle: 2, arch: 2, statue: 1.8, mill2: 1.8, reverse: 1.7, reverse1: 1.7, spin360: 1.7, between: 1.6, pump: 1.5, double: .8, clutch1: .6, side: 1.2, two: 1.1, mill360: 1.1, one: .7 };
  const cut = (l, k) => { for (const n of l) if (w[n]) w[n] *= k; }; for (const n in LEAP) if (jmp < LEAP[n]) delete w[n]; if (d < 2.7) for (const n of LONG) delete w[n]; if (d < 2.2) for (const n of [...BACK, 'double', 'clutch1']) delete w[n];
  if (free > 3.5 && d > 3.2 && d < 4.4 && side < .9) w.glass = 1.6; // nobody near him: time to throw it off the backboard
  if (big) { cut(['two'], 1.8); cut([...LONG, 'glass'], .5); cut(BACK, .6); } cut([DUNKS[last]?.finish || last], .08);
  // Split each eligible finish's weight in place. This keeps the same
  // single roll, difficulty gates and odds for each kind of finish.
  if (!stand && d >= 2.7 && d <= 4.2) {
    const choices = {}, share = big ? .60 : .40;
    for (const [name, weight] of Object.entries(w)) {
      if (!plants[name]) choices[name] = weight;
      else {
        choices[name] = weight * (1 - share);
        choices['plant-' + name] = weight * share;
      }
    }
    return draw(r, choices);
  }
  return draw(r, w) || (stand ? 'stand' : 'two');
}
// what he does with a teammate's lob. free: metres to the nearest defender
export const chooseLob = (r, { big, free, jmp = 99 }) => draw(r, { alley: big ? 1.6 : 3, alley2: big ? 4 : 1.4, alley3: free > 1.2 && jmp > 72 ? 1.6 : 0, alleyrev: free > 1.6 && jmp > 74 ? 1.1 : 0 });
// and with a miss he meets over the rim
export const choosePutback = (r, { big, free, jmp = 99 }) => draw(r, { putback: big ? 1.4 : 3, putback2: big ? 3.4 : 1, putback3: free > .9 && jmp > 70 ? 1.6 : 0, putback4: big ? 2 : 1.2 });
