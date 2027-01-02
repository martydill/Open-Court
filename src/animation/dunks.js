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

// Off one foot, let the takeoff leg trail. The driving knee drops first,
// then both feet swing underneath as the arms finish at the rim.
const stride = [[.60, 0, 0, 0, 0], [.72, -.16, .38, .62, .68], [.82, -.23, .68, .68, .92], [.94, -.05, .54, .40, .68], [1.08, .24, .32, .28, .35], [1.28, 0, 0, 0, 0]];
// A deeper backswing draws the heels up later, just before the downswing.
const windup = [[.60, 0, 0, 0, 0], [.71, -.19, .34, .54, .56], [.81, -.34, .80, .49, .95], [.89, -.29, .94, .22, .93], [1.03, .24, .54, .43, .58], [1.13, .29, .30, .31, .33], [1.29, 0, 0, 0, 0]];
// Reach for the incoming ball with one hand. Leave the other out for balance.
const lobArm = [[.55, .28, -.04, .40], [.70, .48, .13, .41], [.82, .67, -.03, .24], [.95, .62, -.32, -.14], [1.06, .45, -.51, -.21], [1.23, .34, -.47, .14]];

// Pull the heels under the hips to turn, then open the stride as the spin slows.
const rotate = [[.60, 0, 0, 0, 0], [.72, -.04, .51, .58, .74], [.82, .18, .88, .48, 1.05], [.95, -.09, .62, .32, .63], [1.11, .17, .29, .24, .38], [1.29, 0, 0, 0, 0]];
// A pump brings the knees up with the dip of the ball. Unfold on the second reach.
const pumpLegs = [[.60, 0, 0, 0, 0], [.71, .07, .50, .68, .73], [.80, .56, 1.17, 1.23, 1.48], [.91, .12, .88, .74, 1.05], [1.02, -.06, .44, .30, .58], [1.15, .18, .24, .24, .31], [1.30, 0, 0, 0, 0]];
// Hold the thigh high to protect the ball. The trailing foot swings through after contact.
const highKnee = [[.60, 0, 0, 0, 0], [.73, -.20, .35, 1.04, 1.04], [.83, -.24, .61, 1.44, 1.49], [.96, -.09, .54, 1.17, 1.23], [1.10, .22, .33, .58, .79], [1.30, 0, 0, 0, 0]];
// The free hand comes forward while the ball circles behind, then sweeps down and back.
const millArm = [[.40, .23, -.20, .34], [.57, .38, -.01, .47], [.70, .49, .14, .46], [.82, .64, -.02, .26], [.95, .60, -.38, -.18], [1.09, .43, -.46, -.12], [1.25, .33, -.40, .17]];

export const DUNKS = {
  one: { rel: .93, say: n => tr('{name} throws it down', { name: n }), ball: [[.58, .08, .1, .36, -40], [.71, .22, .7, .19, -15], [.83, .2, .7, -.16, 0]], lean: [[.55, 0], [.80, -.24], [.95, .20], [1.3, 0]],
    // Open the guide elbow as the ball rises. Let the wrist trail the
    // shoulder through the finish and settle beside the hip on the drop.
    free: [[.53, .17, .01, .36], [.66, .34, .03, .39], [.79, .52, -.17, .18], [.95, .48, -.39, -.14], [1.10, .40, -.47, -.16], [1.27, .35, -.49, 0]],
    legs: stride },
  two: { rel: .93, two: 1, say: n => tr('{name} with two hands', { name: n }), ball: [[.58, 0, .12, .36, -30], [.72, 0, .66, .22, -20], [.83, 0, .7, -.09, -10]], lean: [[.55, 0], [.82, -.28], [.95, .30], [1.3, 0]],
    legs: stride },
  tomahawk: { roll: .43, rel: .96, say: n => tr('Tomahawk by {name}', { name: n }), ball: [[.54, .14, .02, .36, 0], [.67, .17, .67, .27, 0], [.78, .15, .6, -.23, 0], [.86, .16, .61, -.24, -5]], lean: [[.5, 0], [.68, -.20], [.84, -.44], [.97, .38], [1.16, .16], [1.34, 0]],
    legs: windup,
    free: [[.53, .21, .01, .36], [.66, .42, .08, .40], [.78, .61, .03, .31], [.90, .68, -.22, -.14], [1.01, .47, -.49, -.24], [1.20, .35, -.46, .15]],
    turn: [[.52, 0], [.73, -.23], [.82, -.13], [.92, .32], [1.08, .32], [1.36, 0]] },
  // A straight arm sweeps up from the hip, with the other arm trailing and the near knee tucked high.
  scoop: { rel: .96, say: n => tr('{name} swings it over', { name: n }),
    ball: [[.52, .18, -.30, .40, 35], [.64, .40, -.15, .63, 45], [.73, .45, .25, .65, 22], [.81, .32, .63, .37, -5], [.87, .22, .75, .04, -10]],
    free: [[.54, .26, -.10, .41], [.70, .63, -.12, .16], [.84, .62, -.27, -.31], [.98, .49, -.45, -.29], [1.17, .34, -.42, .19]],
    lean: [[.50, .10], [.74, -.14], [.88, -.04], [.97, .28], [1.3, 0]],
    legs: [[.60, 0, 0, 0, 0], [.72, -.18, .39, .78, .77], [.82, -.31, .74, 1.10, 1.28], [.94, -.14, .67, .75, 1.00], [1.10, .20, .31, .34, .51], [1.28, 0, 0, 0, 0]] },
  // Pull it down outside the shoulder before punching it back up with one hand.
  clutch1: { rel: 1.0, say: n => tr('Double clutch by {name}', { name: n }),
    ball: [[.54, .12, .12, .41, -25], [.65, .27, .59, .34, -10], [.78, .52, -.12, .42, -45], [.85, .49, .35, .42, -25], [.91, .27, .73, .10, -10]],
    lean: [[.48, 0], [.65, -.15], [.78, .20], [.91, -.10], [1.01, .29], [1.32, 0]],
    legs: pumpLegs,
    free: [[.53, .20, .02, .39], [.67, .43, .12, .40], [.79, .37, .03, .41], [.92, .62, -.16, .20], [1.02, .52, -.43, -.16], [1.19, .34, -.45, .14]] },
  // Gather with both hands, dip beside the hip and turn the palm under the ball before extending.
  windmill: { rel: .98, gather: .40, roll: .475, say: n => tr('Windmill by {name}', { name: n }), hang: .4,
    turn: [[.38, .04], [.54, -.09], [.68, -.47], [.75, -.50], [.86, -.10], [.98, .32], [1.12, .32], [1.36, 0]],
    ball: [[.44, .04, -.16, .48, 10], [.47, .08, -.18, .48, 22], [.54, .195, -.27, .45, 45], [.60, .41, -.45, .28, 55], [.65, .56, -.49, .02, 55],
      [.70, .72, -.245, -.221, 65], [.745, .79, .063, -.191, 60], [.79, .715, .317, -.19, 45], [.835, .56, .56, -.14, 25], [.88, .32, .74, .02, -7]],
    lean: [[.40, .16], [.59, .05], [.75, -.17], [.835, -.19], [.98, .27], [1.34, 0]],
    legs: windup,
    free: [[.55, .15, -.20, .42], [.63, .33, .03, .47], [.735, .46, .18, .44], [.83, .55, .01, .28], [.97, .51, -.35, -.15], [1.13, .35, -.46, -.10], [1.26, .31, -.38, .18]] },
  reverse: { rel: .95, two: 1, stand: .62, spin: [.56, .90, 1], hang: .5, say: n => tr('Reverse dunk by {name}', { name: n }), ball: [[.58, 0, .08, .36, -20], [.74, 0, .61, .32, -50], [.86, 0, .7, .02, -90]], lean: [[.55, 0], [.80, -.12], [.96, -.42], [1.12, -.20], [1.34, 0]],
    legs: rotate },
  double: { rel: 1.0, two: 1, say: n => tr('Double clutch by {name}', { name: n }), ball: [[.56, 0, .42, .54, -20], [.67, 0, .62, .32, -10], [.78, 0, -.16, .4, -40], [.89, 0, .7, .07, -20]], lean: [[.55, 0], [.67, -.18], [.80, .34], [.91, -.04], [1.01, .26], [1.34, 0]],
    legs: pumpLegs },
  // he gathers it in close, turns all the way round and puts it down as he comes to face the rim
  spin360: { rel: 1.0, spin: [.52, .97, 2], hang: .4, say: n => tr('{name} with the 360', { name: n }), ball: [[.52, .06, -.06, .34, -65], [.66, .12, -.1, .34, -75], [.79, .23, .39, .37, -40], [.9, .2, .75, .05, -10]], lean: [[.5, 0], [.70, .10], [.88, -.14], [1.0, .28], [1.34, 0]],
    legs: rotate,
    free: [[.58, .22, -.10, .38], [.73, .31, .05, .36], [.84, .45, -.04, .30], [.97, .66, -.27, -.10], [1.14, .40, -.47, .03]] },
  // the ball swings low across him, lying in his palm, then out and up on the dunking side
  cradle: { rel: 1.0, hang: .6, say: n => tr('{name} rocks the cradle', { name: n }),
    turn: [[.50, .10], [.66, .16], [.80, -.38], [.88, -.24], [.98, .28], [1.12, .30], [1.36, 0]], ball: [[.48, .01, -.19, .39, 108], [.63, -.24, -.37, .37, 79], [.72, .04, -.52, .28, 96], [.8, .74, -.18, .26, 64], [.86, .84, .28, .15, -10], [.93, .43, .73, .05, -8]], lean: [[.42, .08], [.70, .20], [.88, -.22], [1.0, .30], [1.34, 0]],
    legs: stride,
    free: [[.56, .36, -.17, .42], [.70, .54, .02, .34], [.81, .73, -.05, .15], [.94, .65, -.28, -.19], [1.08, .41, -.51, -.04], [1.22, .32, -.41, .16]] },
  // up past his ear with one hand and back over his head
  reverse1: { rel: .97, stand: .60, spin: [.56, .92, 1], hang: .4, say: n => tr('One-handed reverse by {name}', { name: n }), ball: [[.56, .38, .05, .61, 50], [.7, .3, .37, .61, 63], [.8, .19, .66, .36, 167], [.89, .15, .74, .11, 189]], lean: [[.55, 0], [.80, -.10], [.97, -.38], [1.12, -.20], [1.34, 0]],
    legs: rotate,
    free: [[.49, .24, -.03, .42], [.68, .49, .04, .38], [.81, .68, -.09, .16], [.96, .55, -.42, .04], [1.16, .40, -.46, .17]] },
  // under the raised thigh from one hand to the other, then up on the far side
  between: { rel: 1.02, swap: .78, hang: .4, say: n => tr('{name} goes between the legs', { name: n }), ball: [[.52, -.11, -.14, .37, 23], [.64, -.32, -.38, .22, 55], [.71, -.2, -.52, .05, 75], [.78, .24, -.55, -.12, 81], [.84, .6, -.36, .23, 81], [.9, .79, .22, .13, 50], [.965, .46, .72, .13, 1]], lean: [[.45, .06], [.76, .95], [.93, -.10], [1.02, .28], [1.34, 0]],
    // Retract below the knee before opening the arm out to the side.
    free: [[.78, -.10, -.50, .02], [.87, .17, -.54, .15], [.98, .50, -.36, .18], [1.09, .54, -.43, .02], [1.26, .36, -.47, .12]],
    legs: [[.50, 0, 0, 0, 0], [.70, -.10, .60, 1.9, .70], [.82, 0, .70, 1.80, .90], [.96, -.16, .75, .84, 1.01], [1.10, .21, .42, .36, .53], [1.29, 0, 0, 0, 0]] },
  // he throws it off the backboard, goes up after it and puts it back down. toss: when it leaves his hands; meet: when he has it again
  glass: { rel: 1.02, t0: .06, toss: .14, meet: .92, hang: .6, sure: .95, say: n => tr('{name} off the backboard', { name: n }), ball: [[.92, .37, .73, .05, -10], [.96, .3, .74, 0, -10]], lean: [[.55, 0], [.84, -.16], [1.02, .28], [1.34, 0]],
    legs: stride,
    free: lobArm },
  // a teammate's lob, met in the air (see game/lobs.js)
  alley: { rel: 1.0, lob: 1, t0: .16, meet: .86, hang: .7, sure: .92, say: (n, from) => from ? tr('Alley-oop! {from} to {name}', { name: n, from }) : tr('Alley-oop to {name}', { name: n }), ball: [[.86, .23, .71, .21, -20], [.91, .2, .75, .02, -10]], lean: [[.55, 0], [.82, -.20], [1.0, .28], [1.34, 0]],
    legs: stride,
    free: lobArm },
  alley2: { rel: 1.0, lob: 1, t0: .16, meet: .86, two: 1, hang: .7, sure: .94, say: (n, from) => from ? tr('Alley-oop! {from} to {name}', { name: n, from }) : tr('Alley-oop to {name}', { name: n }), ball: [[.86, 0, .66, .22, -20], [.91, 0, .7, -.02, -10]], lean: [[.55, 0], [.82, -.24], [1.0, .30], [1.34, 0]],
    legs: stride },
  // a miss, met over the rim (see game/putbacks.js)
  putback: { rel: 1.0, lob: 1, t0: .3, meet: .86, hang: .7, sure: .94, say: n => tr('Putback dunk by {name}', { name: n }), ball: [[.86, .23, .71, .21, -20], [.91, .2, .75, .02, -10]], lean: [[.55, 0], [.82, -.20], [1.0, .28], [1.34, 0]],
    legs: stride,
    free: lobArm },
  putback2: { rel: 1.0, lob: 1, t0: .3, meet: .86, two: 1, hang: .7, sure: .96, say: n => tr('{name} slams home the miss', { name: n }), ball: [[.86, 0, .66, .22, -20], [.91, 0, .7, -.02, -10]], lean: [[.55, 0], [.82, -.24], [1.0, .30], [1.34, 0]],
    legs: stride },
  // taken back behind his head first, or with both hands and a knee up over whoever is there
  putback3: { rel: 1.04, lob: 1, t0: .3, meet: .84, hang: .7, sure: .93, say: n => tr('Putback tomahawk by {name}', { name: n }), ball: [[.84, .25, .7, .25, -20], [.89, .2, .74, .03, -10], [.95, .17, .64, -.18, -5]], lean: [[.55, 0], [.84, -.18], [.95, -.38], [1.04, .34], [1.36, 0]],
    legs: windup,
    free: lobArm },
  putback4: { rel: 1.0, lob: 1, t0: .3, meet: .86, two: 1, hang: .7, sure: .96, say: n => tr('{name} goes over the top for the miss', { name: n }), ball: [[.86, 0, .67, .22, -20], [.91, 0, .71, -.02, -10]], lean: [[.55, 0], [.82, -.18], [1.0, .26], [1.34, 0]],
    legs: highKnee },
  // arm straight up behind his head and held there
  statue: { rel: 1.02, hang: .7, say: n => tr('{name}, Statue of Liberty', { name: n }), ball: [[.52, .1, .04, .36, -10], [.66, .33, .69, .19, -10], [.76, .24, .72, -.15, -10], [.9, .22, .75, -.13, -10]], lean: [[.5, 0], [.70, -.12], [.90, -.26], [1.02, .32], [1.34, 0]],
    legs: windup, roll: .43,
    free: [[.53, .23, .02, .36], [.70, .60, .04, .26], [.84, .72, -.23, -.18], [.98, .54, -.45, -.30], [1.20, .34, -.48, .12]],
    turn: [[.5, 0], [.75, -.18], [.89, -.10], [1.02, .34], [1.12, .32], [1.36, 0]] },
  // all the way round with the arm going the other way
  mill360: { rel: 1.02, spin: [.50, .97, 2], hang: .3, say: n => tr('{name} with a 360 windmill', { name: n }), ball: [[.46, .2, -.29, .3, -79], [.58, .4, -.56, -.03, -205], [.69, .35, -.32, -.5, -175], [.8, .40, .27, -.53, -246], [.92, .16, .77, -.09, -382]], lean: [[.42, .08], [.70, 0], [.88, -.20], [1.02, .28], [1.34, 0]],
    // The turn starts early here. Keep the plant foot under the knee as the hips come round.
    legs: [[.60, 0, 0, 0, 0], [.72, .14, .30, .58, .74], [.83, .21, .84, .50, 1.05], [.96, -.09, .62, .32, .63], [1.11, .17, .29, .24, .38], [1.29, 0, 0, 0, 0]],
    free: millArm },
  // up, down again as he turns, and back over his head
  pump: { rel: 1.02, two: 1, stand: .62, spin: [.56, .94, 1], hang: .4, say: n => tr('{name} double-clutches it in reverse', { name: n }), ball: [[.54, 0, .27, .62, -20], [.66, 0, .6, .34, -20], [.78, 0, -.14, .42, -40], [.87, 0, .4, .56, -60], [.95, 0, .7, .12, -90]], lean: [[.55, 0], [.68, -.10], [.80, .26], [.97, -.40], [1.14, -.20], [1.34, 0]],
    legs: pumpLegs },
  // one knee driven up at whoever is in the way, and both hands over the top of him
  knee: { rel: .95, two: 1, say: n => tr('{name} goes over the top', { name: n }), ball: [[.56, 0, .12, .36, -30], [.7, 0, .64, .27, -20], [.84, 0, .71, .02, -10]], lean: [[.55, 0], [.80, -.16], [.96, .22], [1.3, 0]],
    legs: highKnee },
  // bent back like a bow, the ball behind his head and his heels behind him
  arch: { rel: 1.0, two: 1, say: n => tr('{name} brings it from way back', { name: n }), ball: [[.56, 0, .08, .36, -20], [.69, 0, .65, .24, -10], [.81, 0, .6, -.22, 0], [.89, 0, .61, -.23, 0]], lean: [[.5, 0], [.68, -.16], [.86, -.46], [1.0, .38], [1.18, .14], [1.36, 0]],
    legs: windup },
  // held out wide, away from everybody, and swung over
  side: { roll: .43, rel: .98, say: n => tr('{name} swings it over', { name: n }),
    turn: [[.52, .10], [.78, -.42], [.98, .30], [1.12, .30], [1.36, 0]], ball: [[.54, .1, .02, .36, -20], [.68, .75, .11, .44, 10], [.78, .91, .2, .08, 20], [.86, .77, .5, 0, 5], [.92, .44, .72, 0, -5]],
    free: [[.57, .21, .18, .40], [.72, .24, .42, .42], [.83, .29, .48, .40], [.98, .51, .04, .45], [1.17, .42, -.36, .20]], lean: [[.52, 0], [.78, -.10], [.98, .26], [1.3, 0]],
    legs: stride },
  // Stretch out on the long jump, draw the ball back by the ear as the legs fold, then reach over the rim.
  fly: { rel: 1.02, hang: .7, say: n => tr('{name} takes flight', { name: n }), ball: [[.52, .08, .04, .37, -30], [.66, .22, .62, .34, -20], [.78, .31, .72, .12, -10], [.87, .32, .56, -.09, 0], [.93, .26, .68, -.05, -5]],
    free: [[.55, .25, .03, .37], [.68, .51, .05, .36], [.79, .76, -.16, -.06], [.93, .65, -.30, -.42], [1.03, .52, -.40, -.38], [1.19, .36, -.45, .13]],
    lean: [[.5, 0], [.76, .12], [.92, .06], [1.03, .30], [1.34, 0]],
    legs: [[.60, 0, 0, 0, 0], [.73, -.37, .38, .96, .56], [.81, -.46, .74, .88, .82], [.93, -.33, 1.02, .39, 1.08], [1.03, .04, .78, .25, .82], [1.15, .31, .32, .33, .38], [1.30, 0, 0, 0, 0]],
    turn: [[.5, 0], [.71, -.12], [.85, -.26], [1.02, .34], [1.12, .32], [1.36, 0]] },
  // both hands on it all the way round: down, out to the side and over
  mill2: { rel: 1.02, two: 1, hang: .4, gather: .40, say: n => tr('Two-handed windmill by {name}', { name: n }),
    turn: [[.46, 0], [.70, -.62], [.80, -.60], [.92, -.15], [1.02, 0], [1.36, 0]], ball: [[.46, 0, -.26, .37, -30], [.58, .14, -.42, .33, -40], [.7, .34, -.22, .36, -60], [.79, .38, .24, .36, -80], [.87, .27, .61, .25, -60], [.94, .07, .71, .04, -10]], lean: [[.42, .10], [.62, .20], [.84, -.20], [1.02, .30], [1.34, 0]],
    legs: windup },
  // a lob met and taken back behind his head, or put down behind him
  alley3: { rel: 1.02, lob: 1, t0: .16, meet: .80, hang: .7, sure: .92, say: (n, from) => from ? tr('Alley-oop tomahawk! {from} to {name}', { name: n, from }) : tr('Alley-oop tomahawk by {name}', { name: n }), ball: [[.8, .25, .7, .27, -20], [.86, .2, .74, .03, -10], [.92, .17, .64, -.18, -5]], lean: [[.55, 0], [.82, -.18], [.92, -.38], [1.02, .34], [1.34, 0]],
    legs: windup,
    free: lobArm },
  alleyrev: { rel: 1.02, lob: 1, t0: .16, meet: .80, two: 1, stand: .62, spin: [.70, .98, 1], hang: .4, sure: .92, say: (n, from) => from ? tr('Reverse alley-oop! {from} to {name}', { name: n, from }) : tr('Reverse alley-oop by {name}', { name: n }), ball: [[.8, 0, .58, .27, -30], [.92, 0, .7, .07, -90]], lean: [[.55, 0], [.82, -.10], [1.02, -.40], [1.16, -.20], [1.34, 0]],
    legs: [[.60, 0, 0, 0, 0], [.74, -.16, .44, .68, .81], [.86, .18, .90, .54, 1.14], [.99, -.08, .60, .35, .63], [1.14, .15, .29, .21, .31], [1.30, 0, 0, 0, 0]] },
  stand1: { roll: .10, base: 'shot', rel: .70, t0: .04, air: .66, off: .41, land: .965, end: 1.2, arc: [.40, .99], say: n => tr('{name} puts it down with one hand', { name: n }), ball: [[.06, .06, -.26, .36, -65], [.3, .08, -.18, .38, -65], [.45, .17, .57, .45, -30], [.58, .21, .75, .02, -10]],
    free: [[.34, .30, .04, .40], [.51, .60, .10, .37], [.63, .73, -.08, .11], [.74, .62, -.32, -.12], [.95, .42, -.39, .11]], lean: [[0, 0], [.25, .16], [.56, -.14], [.71, .26], [.95, 0]],
    legs: [[.40, 0, 0, 0, 0], [.51, -.07, .28, .34, .54], [.62, -.14, .63, .63, .99], [.76, .15, .39, .38, .52], [.94, 0, 0, 0, 0]] },
  standrev: { base: 'shot', rel: .72, two: 1, t0: .04, air: .66, off: .41, land: .965, end: 1.2, arc: [.40, .99], stand: .58, spin: [.30, .64, 1], say: n => tr('{name}, in reverse', { name: n }), ball: [[.06, 0, -.28, .36, 0], [.28, 0, -.2, .38, 0], [.44, 0, .5, .47, -30], [.6, 0, .7, .07, -90]], lean: [[0, 0], [.22, .14], [.52, -.10], [.72, -.38], [.86, -.18], [1.0, 0]],
    legs: [[.40, 0, 0, 0, 0], [.54, .09, .49, .34, .73], [.64, .16, .75, .41, .94], [.77, .02, .46, .24, .55], [.94, 0, 0, 0, 0]] },
  stand: { base: 'shot', rel: .70, two: 1, t0: .04, air: .66, off: .41, land: .965, end: 1.2, arc: [.40, .99], say: n => tr('{name} with the power dunk', { name: n }), ball: [[.06, 0, -.28, .36, 0], [.3, 0, -.2, .38, 0], [.45, 0, .54, .43, -10], [.58, 0, .7, -.02, -10]], lean: [[0, 0], [.25, .16], [.56, -.20], [.71, .28], [.95, 0]],
    legs: [[.40, 0, 0, 0, 0], [.52, -.10, .34, .01, .46], [.63, -.09, .65, .14, .68], [.76, .21, .40, .31, .49], [.94, 0, 0, 0, 0]] }
};
// Running two-foot finishes share the hand paths, release and calls with
// their one-foot counterparts. Both feet push before the airborne pose
// starts. Bring them back underneath him together for the landing.
const power = [[.62, 0, 0, 0, 0], [.74, -.09, .29, .04, .38], [.85, -.18, .63, .09, .74], [.99, .07, .49, .27, .52], [1.13, .28, .30, .32, .34], [1.29, 0, 0, 0, 0]];
const bow = [[.62, 0, 0, 0, 0], [.75, -.22, .46, -.05, .56], [.86, -.35, .93, -.09, 1.07], [.99, .08, .66, .32, .76], [1.13, .30, .31, .35, .37], [1.29, 0, 0, 0, 0]];
const tuck = [[.62, 0, 0, 0, 0], [.72, .22, .56, .38, .61], [.81, .64, 1.17, .91, 1.39], [.95, .13, .72, .37, .85], [1.10, .11, .31, .24, .42], [1.28, 0, 0, 0, 0]];
const turn = [[.62, 0, 0, 0, 0], [.76, .02, .52, .32, .73], [.85, .14, .80, .43, .99], [1.0, -.08, .52, .23, .62], [1.14, .14, .27, .22, .31], [1.29, 0, 0, 0, 0]];
const sweep = [[.62, 0, 0, 0, 0], [.75, -.10, .32, .28, .56], [.86, -.19, .72, .55, 1.01], [1.0, .06, .48, .41, .65], [1.14, .22, .26, .26, .34], [1.29, 0, 0, 0, 0]];
// Off two feet, wait for the block foot to roll off its toe before
// lifting the thigh over the ball. On a turn the shin folds closer.
const transfer = [[.60, 0, 0, 0, 0], [.75, -.12, .52, 1.94, .72], [.82, 0, .70, 1.98, .90], [.97, -.08, .68, .72, .86], [1.11, .22, .38, .31, .48], [1.29, 0, 0, 0, 0]];
const folded = (rise, peak, knee = 1.10, bend = 1.20) => [transfer[0], [.66, -.02, .10, .28, .14], [.76, -.12, .52, rise, knee], [.82, 0, .70, peak, bend], ...transfer.slice(3)];
const plants = {
  one: { legs: power }, two: { legs: power }, tomahawk: { legs: bow }, arch: { legs: bow },
  windmill: { legs: sweep }, mill2: { legs: power },
  spin360: { legs: turn, spin: [.57, .97, 2] }, mill360: { legs: turn, spin: [.56, .97, 2] },
  between: { legs: folded(1.94, 1.98, .72, .90) },
  double: { legs: tuck }, clutch1: { legs: tuck },
  reverse: { legs: turn }, reverse1: { legs: turn }, pump: { legs: tuck },
  scoop: { legs: sweep }, side: { legs: sweep }, cradle: { legs: sweep }, statue: { legs: bow }
};

// Inherit the finish's timing and call unless the new motion needs its own.
// Jump is the minimum rating and room is defender distance in metres.
// A second plant changes the legs and may delay the start of a turn.
const variants = {};
function variation(parent, name, jump, room, motion, plant) {
  DUNKS[name] = { ...DUNKS[parent], ...motion, family: parent };
  (variants[parent] ??= []).push({ name, jump, room });
  if (plant) plants[name] = plant;
}

// Lead with the empty hand, then let it fall as the cocked arm comes through.
// The heels lag the shoulders, then split as the ball starts down.
const point = [[.52, .22, .04, .38], [.67, .32, .34, .49], [.76, .35, .58, .36], [.85, .52, .30, .39], [.96, .65, -.20, -.08], [1.13, .39, -.52, -.18], [1.28, .30, -.43, .15]];
const scissors = [[.60, 0, 0, 0, 0], [.72, -.17, .42, .67, .70], [.83, -.28, .92, .24, .97], [.93, .49, .55, -.15, .81], [1.07, .59, .43, .09, .50], [1.27, 0, 0, 0, 0]];
variation('tomahawk', 'backswing', 72, 1.7, {
  say: n => tr('{name} pulls it way back for the tomahawk', { name: n }),
  ball: [[.54, .12, .02, .40, -20], [.65, .23, .55, .38, -10], [.74, .41, .60, -.09, 0], [.81, .55, .41, -.41, 15], [.86, .51, .59, -.26, 0]],
  turn: [[.51, 0], [.74, -.32], [.83, -.39], [.97, .33], [1.18, .29], [1.36, 0]],
  lean: [[.52, 0], [.68, -.12], [.82, -.35], [.97, .32], [1.28, 0]], free: point, legs: scissors
}, { legs: bow });
variation('tomahawk', 'hatchet', 66, 1.35, {
  ball: [[.51, .09, -.12, .39, -25], [.64, .32, .24, .39, -10], [.74, .43, .40, .10, 0], [.81, .43, .43, .03, 0], [.86, .32, .67, -.05, -5]],
  legs: highKnee, free: DUNKS.scoop.free, lean: DUNKS.knee.lean
}, { legs: sweep });
variation('one', 'punch', 60, 0, {
  ball: [[.53, .10, -.18, .38, -40], [.65, .21, .03, .44, -35], [.74, .32, .34, .53, -20], [.83, .26, .72, .07, -10]],
  legs: highKnee, free: DUNKS.fly.free, lean: [[.5, .1], [.70, .12], [.81, -.13], [.93, .22], [1.25, 0]]
}, { legs: sweep });
variation('two', 'chin', 60, 0, {
  ball: [[.52, 0, -.24, .34, -40], [.63, 0, .06, .37, -30], [.73, 0, .13, .38, -30], [.83, 0, .70, .01, -10]],
  legs: pumpLegs, lean: [[.51, .16], [.70, .23], [.82, -.20], [.95, .23], [1.3, 0]]
}, { legs: tuck });
variation('two', 'stretch', 67, 1.35, {
  ball: [[.52, 0, -.13, .43, -30], [.63, 0, .06, .69, -25], [.73, 0, .44, .56, -30], [.83, 0, .71, .06, -12]],
  legs: DUNKS.fly.legs, lean: DUNKS.two.lean
}, { legs: bow });
variation('arch', 'highPull', 72, 1.65, {
  ball: [[.49, 0, -.06, .42, -20], [.62, 0, .53, .43, -10], [.72, 0, .74, .04, -5], [.83, 0, .49, -.14, 0], [.89, 0, .61, -.11, 0]],
  legs: scissors, lean: [[.5, 0], [.74, -.05], [.86, -.30], [1.0, .33], [1.32, 0]]
}, { legs: tuck });

// Turn around a high two-handed grip, pulling the ball to the ear on
// the blind side of the turn. Open the elbows as the rim comes into view.
const full = { legs: turn, spin: [.57, .97, 2] };
variation('spin360', 'spinTwo', 77, 2.1, {
  say: n => tr('Two-handed 360 by {name}', { name: n }),
  two: 1, free: null, ball: [[.51, .13, .05, .44, -30], [.63, .11, .50, .43, -20], [.73, .05, .65, .25, -15], [.81, .24, .46, .29, -30], [.90, .04, .71, .09, -10]],
  lean: [[.51, .04], [.71, -.06], [.82, .09], [.93, -.16], [1.02, .29], [1.34, 0]]
}, full);
variation('spin360', 'spinClutch', 82, 2.1, {
  say: n => tr('{name} with a double clutch 360', { name: n }),
  two: 1, free: null, ball: DUNKS.double.ball, legs: pumpLegs, lean: DUNKS.double.lean
}, { ...full, legs: tuck });
variation('spin360', 'spinHawk', 80, 2.1, {
  say: n => tr('360 tomahawk by {name}', { name: n }),
  ball: [[.53, .12, -.04, .42, -40], [.66, .27, .43, .47, -20], [.76, .30, .71, .10, -10], [.84, .24, .59, -.20, 0], [.90, .24, .66, -.13, 0]],
  lean: DUNKS.arch.lean, free: point, roll: .43
}, full);
variation('mill360', 'spinMillTwo', 86, 2.1, {
  say: n => tr('Two-handed 360 windmill by {name}', { name: n }),
  two: 1, free: null, gather: .40, ball: DUNKS.mill2.ball, lean: DUNKS.mill2.lean
}, plants.mill360);

// The passing hand carries the ball up the outside of the body. The
// finishing hand waits at the crossing point, high or low.
variation('double', 'switchHigh', 75, 1.6, {
  say: n => tr('{name} switches hands overhead', { name: n }),
  free: [[.74, .02, .47, .32], [.84, .31, .33, .43], [.96, .57, -.10, .27], [1.08, .49, -.42, -.04], [1.25, .35, -.45, .14]],
  two: 0, swap: .74, ball: [[.51, -.16, -.08, .42, -25], [.63, -.38, .32, .44, -20], [.74, 0, .55, .42, -10], [.82, .41, .51, .31, -15], [.89, .29, .71, .05, -10]],
  lean: DUNKS.spin360.lean, legs: scissors
}, { legs: sweep });
variation('clutch1', 'switchLow', 73, 2.1, {
  say: n => tr('{name} switches hands on the double clutch', { name: n }),
  free: [[.76, .02, -.07, .44], [.86, .32, -.10, .44], [.98, .57, -.26, .15], [1.10, .47, -.45, -.06], [1.25, .35, -.45, .14]],
  swap: .76, ball: [[.52, -.14, .05, .42, -25], [.64, -.30, .43, .43, -10], [.76, 0, -.17, .48, -40], [.84, .39, .21, .48, -20], [.91, .28, .71, .14, -10]]
}, { legs: tuck });
variation('between', 'spinBetween', 87, 2.1, {
  say: n => tr('{name} with a 360 between the legs', { name: n }),
  spin: [.51, .98, 2], legs: transfer
}, { legs: folded(1.94, 1.98), spin: [.55, 1.01, 2] });
variation('between', 'reverseBetween', 85, 2.1, {
  say: n => tr('{name} goes between the legs in reverse', { name: n }),
  spin: [.52, .90, 1], stand: .60, legs: transfer,
  ball: [...DUNKS.between.ball.slice(0, 4), [.84, .55, -.34, .33, 104], [.89, .50, .31, .45, 99], [.95, .38, .76, .19, 147]],
  lean: [[.45, .06], [.76, .95], [.93, -.12], [1.02, -.38], [1.14, -.18], [1.34, 0]]
}, { legs: folded(2.02, 2.08) });

// Keep the ball in front throughout the turn on a reverse. A wide
// sweep clears the near shoulder. A tuck protects it between both arms.
variation('reverse1', 'reverseScoop', 72, 1.5, {
  ball: [[.53, .20, -.27, .43, 40], [.64, .50, -.21, .54, 56], [.75, .56, .07, .56, 67], [.83, .22, .63, .39, 159], [.89, .23, .71, .16, 187]],
  free: DUNKS.scoop.free, legs: highKnee
}, { legs: sweep });
variation('reverse1', 'reverseStatue', 76, 2.1, {
  ball: [[.52, .18, .03, .41, 35], [.64, .35, .46, .47, 85], [.73, .25, .74, .15, 170], [.82, .24, .76, .03, 186], [.89, .22, .72, -.09, 189]],
  legs: scissors, free: millArm
}, { legs: bow });
variation('pump', 'reverseClutch', 77, 1.7, {
  two: 0, roll: .46, free: DUNKS.clutch1.free, ball: [[.54, .17, .13, .43, 40], [.66, .30, .59, .35, 60], [.79, .51, -.08, .43, 65], [.88, .45, .40, .44, 124], [.95, .20, .71, .11, 189]]
}, { legs: tuck });
variation('reverse', 'reverseSwing', 70, 1.6, {
  ball: [[.50, 0, -.19, .39, -30], [.61, .18, -.30, .40, -45], [.71, .31, .08, .41, -55], [.79, .21, .48, .38, -70], [.86, .04, .70, .13, -90]],
  legs: windup, lean: [[.52, .1], [.67, .17], [.82, -.13], [.95, -.42], [1.12, -.20], [1.34, 0]]
}, { legs: sweep });
variation('mill2', 'reverseMill', 80, 2.1, {
  say: n => tr('Reverse windmill by {name}', { name: n }),
  spin: [.54, .93, 1], stand: .62, turn: null, lean: DUNKS.pump.lean,
  ball: [...DUNKS.mill2.ball.slice(0, 4), [.87, .26, .56, .30, -84], [.94, .06, .72, .11, -90]]
}, { legs: turn });

// Bring the guide wrist forward below the shoulder before lifting it.
// Reaching up straight from the running swing can fold the elbow shut.
const lowGuide = [[.40, .20, -.15, .36], [.52, .26, -.16, .40]];
const lowPoint = [...lowGuide, ...point.slice(1)];

// The side and half windmills start with a different shoulder turn and grip.
const shortMill = {
  roll: null,
  turn: [[.48, 0], [.67, -.30], [.78, -.22], [.94, .32], [1.11, .32], [1.36, 0]],
  lean: [[.42, .08], [.65, -.12], [.82, -.28], [.98, .30], [1.34, 0]]
};
variation('windmill', 'sideMill', 71, 2.1, {
  ...shortMill,
  ball: [[.44, .14, -.19, .38, 65], [.56, .35, -.65, .04, 87], [.66, .70, -.42, -.09, 63], [.76, .94, .08, -.30, 79], [.82, .57, .48, .01, 14], [.87, .36, .72, -.04, -6]],
  legs: scissors, free: lowPoint
}, { legs: bow });
variation('windmill', 'halfMill', 68, 2.1, {
  ...shortMill,
  say: n => tr('Half windmill by {name}', { name: n }),
  ball: [[.46, .12, -.29, .38, -55], [.58, .39, -.52, .08, -167], [.69, .40, -.24, -.45, -214], [.78, .48, .43, -.33, -300], [.87, .28, .70, -.09, -355]],
  legs: highKnee, free: [[.41, .20, -.18, .35], ...DUNKS.side.free]
}, { legs: power });
variation('cradle', 'rockTwo', 72, 2.1, {
  two: 1, free: null, turn: [[.48, 0], [.61, .34], [.76, -.20], [.84, -.41], [1, 0]],
  ball: [[.48, 0, -.09, .42, -25], [.61, -.31, -.13, .41, -30], [.72, 0, -.35, .46, -55], [.82, .34, .04, .38, -56], [.86, .24, .47, .35, -35], [.91, .04, .71, .03, -10]],
  legs: pumpLegs
}, { legs: tuck });
variation('side', 'hook', 68, 1.35, {
  ball: [[.54, .09, .02, .38, -30], [.67, .37, .24, .43, 0], [.77, .54, .30, .17, 24], [.86, .60, .51, .17, 7], [.92, .38, .71, .10, -8]],
  free: point, legs: highKnee
}, { legs: power });
variation('statue', 'salute', 73, 2.1, {
  ball: [[.50, .15, .05, .38, -20], [.63, .40, .39, .45, -10], [.74, .54, .65, .12, 0], [.84, .51, .68, -.08, -5], [.90, .32, .73, -.12, -10]],
  legs: scissors, free: lowPoint
}, { legs: bow });
variation('fly', 'glideTwo', 76, 2.1, {
  two: 1, free: null, turn: null, ball: [[.53, 0, -.16, .40, -25], [.67, 0, .33, .61, -30], [.79, 0, .59, .42, -15], [.87, 0, .70, .18, -10], [.93, 0, .72, .03, -10]]
});
variation('scoop', 'pendulum', 66, 2.1, {
  ball: [[.49, .15, -.13, .40, 32], [.61, .41, -.49, .32, 53], [.72, .67, -.01, .46, 45], [.81, .54, .48, .41, 15], [.87, .31, .72, .12, -5]],
  legs: scissors, free: [...lowGuide, ...DUNKS.tomahawk.free.slice(1)]
}, { legs: sweep });

// Two feet already down. Keep the start low over the planted shoes.
variation('stand', 'standArch', 70, 1.35, {
  ball: [[.06, 0, -.28, .36, 0], [.28, 0, -.14, .37, -10], [.42, 0, .53, .43, -10], [.51, 0, .68, .02, -5], [.58, 0, .59, -.19, 0]],
  lean: [[0, 0], [.24, .18], [.54, -.38], [.71, .28], [.95, 0]], say: DUNKS.arch.say
});
variation('stand', 'standPump', 76, 1.6, {
  ball: [[.06, 0, -.28, .36, 0], [.25, 0, .05, .45, -15], [.36, 0, .51, .43, -20], [.47, 0, .02, .46, -30], [.58, 0, .70, -.02, -10]],
  lean: [[0, 0], [.24, .14], [.37, -.09], [.47, .18], [.56, -.20], [.71, .28], [.95, 0]], say: DUNKS.double.say
});
variation('stand1', 'standHook', 71, 1.35, {
  roll: .22,
  ball: [[.06, .07, -.28, .39, -45], [.28, .16, -.17, .39, -30], [.42, .52, .08, .43, 5], [.51, .66, .45, .13, 12], [.58, .36, .70, .03, -5]],
  turn: [[.28, 0], [.46, -.32], [.56, -.16], [.7, .30], [.94, 0]]
});
variation('standrev', 'standReverseOne', 76, 1.6, {
  two: 0, free: DUNKS.stand1.free, roll: .10, rel: .71, stand: .56,
  ball: [[.06, .06, -.26, .36, -55], [.28, .13, -.16, .39, 12], [.42, .34, .28, .52, 65], [.51, .29, .57, .37, 140], [.60, .20, .73, .08, 189]],
  say: DUNKS.reverse1.say
});

// Meet the pass above the head. On a putback the catch has to be close
// to the rebound's trajectory, leaving less room for a backswing.
variation('alley', 'alleyWide', 74, 1.4, {
  ball: [[.86, .55, .56, .24, -10], [.91, .38, .71, .10, -10]], legs: scissors, free: DUNKS.scoop.free
});
variation('alley2', 'alleyReach', 72, 1.35, {
  ball: [[.86, 0, .48, .50, -25], [.91, 0, .68, .25, -15]], legs: highKnee, lean: DUNKS.knee.lean
});
variation('alley3', 'alleyArch', 77, 1.6, {
  two: 1, free: null, ball: [[.80, 0, .59, .35, -20], [.86, 0, .71, .05, -10], [.92, 0, .59, -.20, 0]]
});
variation('alleyrev', 'alleyReverseOne', 78, 1.8, {
  two: 0, ball: [[.80, .38, .53, .35, 115], [.86, .33, .66, .24, 161], [.92, .20, .72, .10, 189]], free: lobArm
});
variation('putback', 'putbackReach', 73, 1.1, {
  ball: [[.86, .39, .58, .38, -15], [.91, .32, .71, .14, -10]], legs: highKnee, free: DUNKS.scoop.free
});
variation('putback3', 'putbackArch', 76, 1.2, {
  two: 1, free: null, ball: [[.84, 0, .65, .25, -20], [.89, 0, .72, .05, -10], [.95, 0, .61, -.18, 0]]
});
variation('glass', 'glassTwo', 74, 3.5, {
  two: 1, free: null, roll: .17, ball: [[.92, 0, .63, .33, -25], [.96, 0, .72, .08, -15]], legs: highKnee
});
variation('glass', 'glassHawk', 78, 3.5, {
  say: n => tr('Tomahawk off the backboard by {name}', { name: n }),
  meet: .80, ball: DUNKS.alley3.ball, lean: DUNKS.alley3.lean, legs: windup
});
variation('glass', 'glassReverse', 82, 3.5, {
  say: n => tr('Reverse off the backboard by {name}', { name: n }),
  two: 1, free: null, roll: .17, meet: .82, spin: [.72, .98, 1], stand: .62,
  ball: [[.82, 0, .62, .26, -30], [.90, 0, .70, .15, -65], [.96, 0, .71, .03, -90]], lean: DUNKS.alleyrev.lean, legs: DUNKS.alleyrev.legs
});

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
const flair = dunk => ((dunk - 25) / 74) ** 3;
// Subdivide the selected interval with the same roll. Adding a windup
// preserves the odds of each approach, plant and catch.
function draw(r, weights, free, jmp, dunk) {
  let x = r() * Object.values(weights).reduce((a, b) => a + b, 0);
  for (const [key, weight] of Object.entries(weights)) {
    if (weight <= 0) continue;
    if (x > weight) { x -= weight; continue; }
    const finish = DUNKS[key].finish;
    const options = variants[finish || key]?.filter(v => jmp >= v.jump && free >= v.room);
    if (!options?.length || dunk <= 25) return key;
    // Each variation weighs flair(dunk). The original takes the last
    // interval with weight 1, so less skilled dunkers favour it.
    const index = Math.floor(x / weight * (options.length + 1 / flair(dunk)));
    if (!options[index]) return key;
    return (finish ? 'plant-' : '') + options[index].name;
  }
}
export function chooseDunk(r, { free, d, big, stand, last, dunk = 99, jmp = 99, side = 0 }) {
  const w = stand ? { stand: free < 1.35 ? 5 : 2.6, stand1: free < 1.35 ? 1 : 2, standrev: free < 1.35 || d < .8 ? 0 : 1.2 }
    : free < 1.35 ? { two: 3.4, one: 2.8, knee: 2.6, double: 2, side: 1.2 } : free < 2.1 ? { one: 2.6, two: 2.4, tomahawk: 2.4, double: 2, knee: 1.8, side: 1.8, arch: 1.8, reverse: .6, reverse1: .6, pump: .5 }
    : { tomahawk: 1.6, scoop: 1, windmill: 2.6, fly: 2.4, cradle: 2, arch: 2, statue: 1.8, mill2: 1.8, reverse: 1.7, reverse1: 1.7, spin360: 1.7, between: 1.6, pump: 1.5, double: .8, clutch1: .6, side: 1.2, two: 1.1, mill360: 1.1, one: .7 };
  const cut = (l, k) => { for (const n of l) if (w[n]) w[n] *= k; }; for (const n in LEAP) if (jmp < LEAP[n]) delete w[n]; if (d < 2.7) for (const n of LONG) delete w[n]; if (d < 2.2) for (const n of [...BACK, 'double', 'clutch1']) delete w[n];
  if (free > 3.5 && d > 3.2 && d < 4.4 && side < .9) w.glass = 1.6; // nobody near him: time to throw it off the backboard
  if (big) { cut(['two'], 1.8); cut([...LONG, 'glass'], .5); cut(BACK, .6); } cut([DUNKS[last]?.family || DUNKS[last]?.finish || last], .08);
  cut([...LONG, ...BACK, 'glass', 'scoop', 'arch', 'tomahawk', 'double', 'clutch1', 'side', 'stand1', 'standrev'], flair(dunk));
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
    return draw(r, choices, free, jmp, dunk);
  }
  return draw(r, w, free, jmp, dunk) || (stand ? 'stand' : 'two');
}
// what he does with a teammate's lob. free: metres to the nearest defender
export const chooseLob = (r, { big, free, dunk = 99, jmp = 99 }) => draw(r, { alley: big ? 1.6 : 3, alley2: big ? 4 : 1.4, alley3: free > 1.2 && jmp > 72 ? 1.6 * flair(dunk) : 0, alleyrev: free > 1.6 && jmp > 74 ? 1.1 * flair(dunk) : 0 }, free, jmp, dunk);
// and with a miss he meets over the rim
export const choosePutback = (r, { big, free, dunk = 99, jmp = 99 }) => draw(r, { putback: big ? 1.4 : 3, putback2: big ? 3.4 : 1, putback3: free > .9 && jmp > 70 ? 1.6 * flair(dunk) : 0, putback4: big ? 2 : 1.2 }, free, jmp, dunk);
