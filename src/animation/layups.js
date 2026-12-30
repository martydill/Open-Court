// Ways to finish at the rim. The run-up and the jump are captured, and what makes one finish different from another is drawn here from photographs of
// real ones: where the ball goes, how the hand lies under or behind it, what the other arm does, which way he turns, how he leans and what his legs do.
// Their timing, and when they are open to a player, are in moves.js under the same names.
// Times are seconds in the clip, the same as in moves.js. The side of the hand that shoots is out, and lengths are metres for a man of scale 1.
// ball: [time, out, up and forward from the middle of his shoulders, which way the palm looks in degrees (0 forward, 90 up, 180 back), how far it looks
//   in toward him]. It goes on after the ball has left, as the path of the hand that let it go. Fingers follow the arm. Keep the ball where the arm can
//   take it: test/layups.test.js checks that no joint is forced and that the hand stays on the ball.
// off: when the other hand leaves the ball. free: where that hand goes: [time, out to its own side, up, forward, palm].
// turn: [time, radians he faces away from the shooting hand], so that shoulder leads. lean: [time, radians forward]. bend: [time, radians toward the shooting hand].
// legs: [time, thigh and knee on the shooting side, then the other], in radians, added to the captured ones.
// aim: metres to the side of the hoop and in front of it that the ball leaves from; across: it leaves on the far side of the hoop. go: [time, how much of the way he has gone], if not evenly
export const LAYUPS = {
  // underhand, up off the fingertips with the arm nearly straight, the other out for balance
  roll: {
    ball: [[.44, -.20, -.28, .42, 50, 1.6], [.56, -.02, -.16, .50, 62, 1], [.70, .10, .06, .60, 80, .4], [.84, .14, .43, .67, 105, .1], [.97, .14, .72, .52, 132, 0], [1.08, .13, .74, .32, 160, 0], [1.24, .20, .40, .46, 120, .2]],
    off: .58, free: [[.58, .20, -.16, .46, -30], [.84, .46, -.20, .24, -70], [1.0, .54, -.10, .10, -80], [1.24, .48, -.28, .12, -80]],
    turn: [[.6, .60], [.97, .95], [1.3, .7]], lean: [[.5, .05], [.8, 0], [1.0, -.08], [1.34, .05]], bend: [[.6, 0], [.95, -.08], [1.3, 0]],
    legs: [[.62, 0, 0, 0, 0], [.84, 1.0, 1.0, -.10, .10], [1.0, .75, .80, -.10, .10], [1.32, 0, 0, 0, 0]], aim: [.34, .44]
  },
  // stretched out from further away: the hand behind the ball, as high and as far in front as the arm goes, with the other arm low and both legs trailing
  stretch: {
    ball: [[.44, -.20, -.22, .42, 30, 1.8], [.56, -.02, .06, .54, 25, 1.7], [.70, .08, .36, .46, 20, .8], [.84, .15, .62, .38, 25, .1], [.99, .17, .74, .34, 35, 0], [1.10, .15, .62, .50, -25, 0], [1.26, .20, .30, .50, -50, .2]],
    off: .62, free: [[.72, .22, .10, .38, 0], [.86, .40, -.22, .24, -60], [1.0, .44, -.46, .02, -80], [1.26, .44, -.36, .08, -80]],
    turn: [[.6, .60], [.98, 1.15], [1.3, .8]], lean: [[.5, .04], [.8, .02], [1.0, .12], [1.34, .05]], bend: [[.6, 0], [.98, .10], [1.3, 0]],
    legs: [[.62, 0, 0, 0, 0], [.80, .75, 1.0, -.10, .20], [1.0, .15, .35, -.25, .35], [1.32, 0, 0, 0, 0]], aim: [.30, .60]
  },
  // out wide of a man who is up to block it and in underneath his arm, with the other forearm between them
  scoop: {
    ball: [[.44, -.20, -.30, .42, 50, 1.6], [.56, .04, -.24, .50, 65, .8], [.70, .34, -.12, .46, 85, .3], [.82, .56, .14, .40, 90, .35], [.95, .46, .60, .52, 105, .25], [1.07, .30, .69, .35, 140, .1], [1.24, .28, .30, .46, 110, .2]],
    off: .48, free: [[.48, .10, -.12, .42, -75], [.66, .08, -.02, .40, -60], [.78, .05, .06, .40, -20], [.95, .06, .08, .38, 5], [1.24, .32, -.24, .28, -50]],
    turn: [[.6, .55], [.82, .30], [1.0, .55], [1.3, .5]], lean: [[.5, .10], [.82, .10], [1.0, -.04], [1.34, .05]], bend: [[.6, 0], [.82, .16], [1.0, -.06], [1.3, 0]],
    legs: [[.62, 0, 0, 0, 0], [.82, .60, 1.15, -.05, .10], [.98, .45, 1.0, 0, .15], [1.32, 0, 0, 0, 0]], aim: [.46, .48]
  },
  // past the hoop, then up and back over his shoulder with the rim between him and whoever followed him
  reverse: {
    ball: [[.44, -.20, -.28, .42, 50, 1.6], [.60, -.02, -.12, .50, 65, 1], [.78, .10, .20, .54, 95, .3], [.92, .17, .61, .36, 132, .1], [1.05, .20, .77, .12, 162, .05], [1.17, .19, .68, .12, 165, .1], [1.30, .24, .38, .36, 120, .2]],
    off: .64, free: [[.78, .16, -.02, .42, 0], [.92, .26, -.08, .40, -10], [1.05, .30, -.10, .36, -20], [1.30, .36, -.28, .24, -60]],
    turn: [[.6, .60], [.84, .55], [1.05, .45], [1.3, .5]], lean: [[.5, .08], [.80, .06], [1.05, -.20], [1.34, .05]],
    legs: [[.62, 0, 0, 0, 0], [.84, .75, 1.20, -.05, .20], [1.05, .50, .95, .05, .30], [1.32, 0, 0, 0, 0]], aim: [.44, .34], across: 1
  },
  // shown to the blocker, pulled down out of his reach and put up again on the way down
  clutch: {
    ball: [[.44, -.20, -.24, .42, 35, 1.8], [.56, -.02, .08, .53, 30, 1.8], [.67, .03, .30, .50, 25, 1.8], [.80, .02, -.12, .46, 45, 1.6], [.91, .10, .04, .54, 80, .6], [1.01, .16, .36, .59, 108, .15], [1.10, .16, .68, .52, 134, .05], [1.20, .15, .73, .33, 158, 0], [1.32, .20, .38, .46, 120, .2]],
    off: .87, free: [[.87, .16, .02, .46, 10], [1.0, .30, .06, .40, 10], [1.12, .40, -.06, .28, -30], [1.32, .42, -.28, .18, -60]],
    turn: [[.6, .45], [.80, .35], [1.1, .75], [1.3, .6]], lean: [[.5, .04], [.67, -.06], [.82, .24], [1.02, .02], [1.12, -.06], [1.34, .05]],
    legs: [[.62, 0, 0, 0, 0], [.80, .95, 1.35, .40, .75], [.94, .80, 1.20, .30, .60], [1.10, .30, .50, 0, .15], [1.34, 0, 0, 0, 0]], aim: [.36, .42]
  },
  // One way and then the other. The ball is out at his hip with the first step, comes across low with the second, away from whoever is there to slap at it, and goes up at full stretch
  euro: {
    ball: [[.12, .10, -.30, .42, 45, 1.4], [.40, .22, -.32, .38, 50, 1.2], [.58, .06, -.12, .48, 40, 1.7], [.76, -.18, -.24, .42, 45, 1.7], [.92, -.02, -.02, .52, 45, 1.2], [1.06, .10, .30, .52, 75, .5], [1.20, .14, .62, .42, 104, .1], [1.31, .14, .74, .34, 122, 0], [1.42, .13, .72, .36, 135, 0], [1.60, .20, .36, .48, 105, .2]],
    off: 1.0, free: [[1.0, .16, -.06, .44, -30], [1.20, .42, -.12, .30, -60], [1.34, .50, -.16, .14, -75], [1.60, .44, -.32, .14, -80]],
    turn: [[.9, 0], [1.31, .35], [1.6, .2]], lean: [[.1, .06], [.40, .10], [.76, .10], [1.04, 0], [1.31, -.04], [1.7, .05]], bend: [[.08, 0], [.40, .10], [.56, 0], [.78, -.12], [1.02, 0], [1.31, .05], [1.6, 0]],
    legs: [[.98, 0, 0, 0, 0], [1.09, .31, .38, -.05, .05], [1.20, .86, 1.07, -.15, .20], [1.31, .78, 1.04, -.16, .25], [1.47, .42, .67, -.08, .20], [1.66, 0, 0, 0, 0]], aim: [.34, .44], go: [[.06, 0], [.30, .19], [.52, .38], [.74, .55], [1.02, .77], [1.31, 1]]
  },
  // He has shown it to the blocker, who is on his way up. Down across him it goes as he steps past, low; and in underneath, with his arm out wide of the man coming down
  under: {
    ball: [[0, .01, .23, .48, 28, 1.7], [.08, -.04, .02, .5, 35, 1.7], [.22, -.18, -.28, .42, 50, 1.6], [.4, -.02, -.32, .46, 62, 1.1], [.56, .28, -.18, .46, 80, .4], [.68, .44, .08, .42, 95, .3], [.8, .36, .44, .44, 112, .2], [.9, .24, .73, .37, 138, .1], [1.02, .22, .64, .40, 130, .1], [1.2, .26, .28, .46, 105, .2]],
    off: .42, free: [[.42, .12, -.14, .42, -75], [.6, .1, 0, .42, -50], [.72, .06, .08, .4, -15], [.9, .08, .06, .38, 0], [1.17, .32, -.24, .28, -50]],
    turn: [[.42, 0], [.67, .15], [.9, .45], [1.22, .3]], lean: [[0, -.02], [.18, .12], [.44, .14], [.66, .06], [.9, -.04], [1.28, .05]], bend: [[.02, 0], [.24, -.12], [.5, .04], [.7, .16], [.9, -.02], [1.22, 0]],
    legs: [[.57, 0, 0, 0, 0], [.68, .29, .42, -.04, .06], [.79, .75, 1.08, -.12, .17], [.9, .65, .97, -.14, .22], [1.05, .35, .64, -.07, .16], [1.26, 0, 0, 0, 0]], aim: [.38, .36], go: [[0, 0], [.12, .08], [.32, .36], [.61, .72], [.89, 1]]
  },
  // off both feet, close in: the ball held at the chin with two hands, then up the side away from trouble with the other arm still raised
  power: {
    ball: [[.08, 0, -.26, .40, 20, 1.8], [.24, .02, -.02, .46, 15, 1.6], [.38, .06, .26, .46, 15, .9], [.52, .14, .59, .36, 25, .2], [.66, .17, .77, .30, 38, 0], [.76, .16, .66, .42, -20, 0], [.90, .20, .30, .48, -50, .2]],
    off: .46, free: [[.46, .16, .34, .36, 10], [.58, .26, .34, .36, 10], [.68, .30, .26, .36, 0], [.90, .36, -.20, .28, -60]],
    turn: [[.3, .20], [.66, .38], [.95, .3]], lean: [[0, .10], [.24, .22], [.44, .04], [.66, -.02], [.95, .10]],
    legs: [[.38, 0, 0, 0, 0], [.54, .45, .65, .35, .60], [.68, .30, .50, .25, .50], [.92, 0, 0, 0, 0]], aim: [.30, .40], go: [[.04, 0], [.16, .28], [.36, .36], [.66, 1]]
  }
};
