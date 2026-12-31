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
    ball: [[.44, -.20, -.28, .42, 50, 1.6], [.56, -.02, -.16, .50, 62, 1], [.70, .10, .06, .60, 80, .4], [.84, .14, .43, .67, 105, .1], [.97, .14, .72, .52, 132, 0], [1.07, .13, .78, .36, 162, 0], [1.24, .20, .40, .46, 120, .2]],
    off: .58, free: [[.58, .20, -.16, .46, -30], [.73, .43, .03, .39, -35], [.87, .63, -.11, .14, -65], [.99, .57, -.32, -.13, -78], [1.13, .40, -.45, -.03, -85], [1.28, .34, -.33, .17, -70]],
    turn: [[.6, .60], [.97, .95], [1.3, .7]], lean: [[.5, .05], [.8, 0], [1.0, -.08], [1.34, .05]], bend: [[.6, 0], [.95, -.08], [1.3, 0]],
    legs: [[.62, 0, 0, 0, 0], [.73, .61, .57, -.12, .23], [.84, 1.10, 1.04, -.23, .47], [.97, .91, 1.12, -.16, .62], [1.10, .48, .77, .10, .45], [1.31, 0, 0, 0, 0]], aim: [.34, .44]
  },
  // stretched out from further away: the hand behind the ball, as high and as far in front as the arm goes, with the other arm low and both legs trailing
  stretch: {
    ball: [[.44, -.20, -.22, .42, 30, 1.8], [.56, -.02, .06, .54, 25, 1.7], [.70, .08, .36, .46, 20, .8], [.84, .15, .62, .38, 25, .1], [.99, .17, .74, .34, 35, 0], [1.10, .15, .62, .50, -25, 0], [1.26, .20, .30, .50, -50, .2]],
    off: .62, free: [[.65, .21, .11, .39, 0], [.77, .44, -.06, .36, -30], [.90, .55, -.31, -.09, -65], [1.01, .45, -.48, -.27, -85], [1.21, .39, -.41, .13, -75]],
    turn: [[.6, .60], [.98, 1.15], [1.3, .8]], lean: [[.5, .04], [.8, .02], [1.0, .12], [1.34, .05]], bend: [[.6, 0], [.98, .10], [1.3, 0]],
    legs: [[.62, 0, 0, 0, 0], [.75, .72, .75, -.16, .34], [.84, .69, .94, -.31, .58], [1.0, .12, .61, -.34, .68], [1.14, .14, .36, .02, .36], [1.32, 0, 0, 0, 0]], aim: [.30, .60]
  },
  // out wide of a man who is up to block it and in underneath his arm, with the other forearm between them
  scoop: {
    ball: [[.44, -.20, -.30, .42, 50, 1.6], [.56, .04, -.24, .50, 65, .8], [.70, .34, -.12, .46, 85, .3], [.82, .56, .14, .40, 90, .35], [.95, .46, .60, .52, 105, .25], [1.07, .30, .69, .35, 140, .1], [1.24, .28, .30, .46, 110, .2]],
    off: .48, free: [[.48, .10, -.12, .42, -75], [.66, .13, .02, .43, -60], [.78, .13, .15, .47, -20], [.92, .26, .17, .47, 5], [1.04, .42, -.04, .30, -30], [1.23, .36, -.33, .15, -65]],
    turn: [[.6, .55], [.82, .30], [1.0, .55], [1.3, .5]], lean: [[.5, .10], [.82, .10], [1.0, -.04], [1.34, .05]], bend: [[.6, 0], [.82, .16], [1.0, -.06], [1.3, 0]],
    legs: [[.62, 0, 0, 0, 0], [.76, .70, .90, -.12, .28], [.86, .86, 1.31, -.19, .51], [.97, .67, 1.20, -.08, .55], [1.12, .33, .59, .12, .34], [1.32, 0, 0, 0, 0]], aim: [.46, .48]
  },
  // past the hoop, then up and back over his shoulder with the rim between him and whoever followed him
  reverse: {
    ball: [[.44, -.20, -.28, .42, 50, 1.6], [.60, -.02, -.12, .50, 65, 1], [.78, .10, .20, .54, 95, .3], [.92, .17, .61, .36, 132, .1], [1.05, .20, .77, .12, 162, .05], [1.15, .19, .72, .05, 173, .1], [1.30, .24, .38, .36, 120, .2]],
    off: .64, free: [[.66, .18, -.08, .41, -10], [.82, .39, .03, .38, -10], [.96, .61, -.14, .24, -45], [1.09, .53, -.32, .02, -72], [1.30, .37, -.31, .17, -65]],
    turn: [[.6, .60], [.84, .55], [1.05, .45], [1.3, .5]], lean: [[.5, .08], [.80, .06], [1.05, -.20], [1.34, .05]],
    legs: [[.62, 0, 0, 0, 0], [.75, .66, .77, -.14, .24], [.87, .97, 1.26, -.26, .51], [1.01, .67, 1.14, -.06, .68], [1.14, .26, .62, .23, .51], [1.32, 0, 0, 0, 0]], aim: [.44, .34], across: 1
  },
  // shown to the blocker, pulled down out of his reach and put up again on the way down
  clutch: {
    ball: [[.44, -.20, -.24, .42, 35, 1.8], [.56, -.02, .08, .53, 30, 1.8], [.67, .03, .30, .50, 25, 1.8], [.80, .02, -.12, .46, 45, 1.6], [.91, .10, .04, .54, 80, .6], [1.01, .16, .36, .59, 108, .15], [1.10, .16, .68, .52, 134, .05], [1.20, .15, .73, .33, 158, 0], [1.32, .20, .38, .46, 120, .2]],
    off: .87, free: [[.87, .16, .02, .46, 10], [.97, .34, .12, .43, 0], [1.06, .54, .03, .28, -35], [1.17, .53, -.24, .01, -65], [1.31, .37, -.38, .14, -75]],
    turn: [[.6, .45], [.80, .35], [1.1, .75], [1.3, .6]], lean: [[.5, .04], [.67, -.06], [.82, .24], [1.02, .02], [1.12, -.06], [1.34, .05]],
    legs: [[.62, 0, 0, 0, 0], [.72, .64, .76, -.08, .28], [.83, 1.18, 1.43, .41, .89], [.91, 1.05, 1.35, .36, .88], [1.03, .55, .99, -.12, .54], [1.12, .23, .51, -.14, .38], [1.33, 0, 0, 0, 0]], aim: [.36, .42]
  },
  // One way and then the other. The ball is out at his hip with the first step, comes across low with the second, away from whoever is there to slap at it, and goes up at full stretch
  euro: {
    ball: [[.12, .10, -.30, .42, 45, 1.4], [.40, .22, -.32, .38, 50, 1.2], [.58, .06, -.12, .48, 40, 1.7], [.76, -.18, -.24, .42, 45, 1.7], [.92, -.02, -.02, .52, 45, 1.2], [1.06, .10, .30, .52, 75, .5], [1.20, .14, .62, .42, 104, .1], [1.31, .14, .74, .34, 122, 0], [1.42, .13, .72, .36, 135, 0], [1.60, .20, .36, .48, 105, .2]],
    off: 1.0, free: [[1.0, .16, -.06, .44, -30], [1.14, .41, .08, .42, -25], [1.24, .62, -.04, .25, -55], [1.36, .58, -.26, -.09, -75], [1.51, .40, -.43, .01, -80], [1.63, .35, -.29, .18, -60]],
    turn: [[.9, 0], [1.31, .35], [1.6, .2]], lean: [[.1, .06], [.40, .10], [.76, .10], [1.04, 0], [1.31, -.04], [1.7, .05]], bend: [[.08, 0], [.40, .10], [.56, 0], [.78, -.12], [1.02, 0], [1.31, .05], [1.6, 0]],
    legs: [[.98, 0, 0, 0, 0], [1.09, .43, .41, -.09, .15], [1.21, 1.03, 1.09, -.24, .39], [1.31, .94, 1.17, -.20, .61], [1.45, .54, .82, .10, .47], [1.65, 0, 0, 0, 0]], aim: [.34, .44], go: [[.06, 0], [.30, .19], [.52, .38], [.74, .55], [1.02, .77], [1.31, 1]]
  },
  // He has shown it to the blocker, who is on his way up. Down across him it goes as he steps past, low; and in underneath, with his arm out wide of the man coming down
  under: {
    ball: [[0, .01, .23, .48, 28, 1.7], [.08, -.04, .02, .5, 35, 1.7], [.22, -.18, -.28, .42, 50, 1.6], [.4, -.02, -.32, .46, 62, 1.1], [.56, .28, -.18, .46, 80, .4], [.68, .44, .08, .42, 95, .3], [.8, .36, .44, .44, 112, .2], [.9, .24, .73, .37, 138, .1], [1.02, .22, .64, .40, 130, .1], [1.2, .26, .28, .46, 105, .2]],
    off: .42, free: [[.42, .12, -.14, .42, -75], [.60, .15, .03, .44, -50], [.74, .24, .17, .46, -10], [.87, .39, .13, .40, -5], [1.01, .47, -.14, .15, -48], [1.19, .34, -.33, .15, -68]],
    turn: [[.42, 0], [.67, .15], [.9, .45], [1.22, .3]], lean: [[0, -.02], [.18, .12], [.44, .14], [.66, .06], [.9, -.04], [1.28, .05]], bend: [[.02, 0], [.21, -.21], [.48, .07], [.7, .19], [.9, -.02], [1.22, 0]],
    legs: [[.57, 0, 0, 0, 0], [.68, .37, .48, -.09, .14], [.79, .97, 1.28, -.16, .43], [.90, .79, 1.13, -.18, .54], [1.04, .42, .72, .09, .39], [1.26, 0, 0, 0, 0]], aim: [.38, .36], go: [[0, 0], [.12, .08], [.32, .36], [.61, .72], [.89, 1]]
  },
  // off both feet, close in: the ball held at the chin with two hands, then up the side away from trouble with the other arm still raised
  power: {
    ball: [[.08, 0, -.26, .40, 20, 1.8], [.24, .02, -.02, .46, 15, 1.6], [.38, .06, .26, .46, 15, .9], [.52, .14, .59, .36, 25, .2], [.66, .17, .77, .30, 38, 0], [.76, .16, .66, .42, -20, 0], [.90, .20, .30, .48, -50, .2]],
    off: .46, free: [[.46, .16, .34, .36, 10], [.57, .28, .39, .38, 15], [.67, .42, .30, .38, 5], [.78, .49, .01, .24, -35], [.93, .37, -.28, .20, -68]],
    turn: [[.3, .20], [.66, .38], [.95, .3]], lean: [[0, .10], [.24, .22], [.44, .04], [.66, -.02], [.95, .10]],
    legs: [[.40, 0, 0, 0, 0], [.49, .12, .31, .02, .20], [.59, .40, .75, .12, .52], [.68, .39, .62, .08, .54], [.78, .25, .38, .16, .31], [.93, 0, 0, 0, 0]], aim: [.30, .40], go: [[.04, 0], [.16, .28], [.36, .36], [.66, 1]]
  }
};
