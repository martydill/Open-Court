// Two men up against each other: where each of them has his arms and how he leans. Drawn from photographs of real games. Plain tables: game/holds.js finds out who is up against whom and puts these on both of them.
/* name     what the animation viewer calls it
   arm      his arm on the side of the other man, which touches him. y: how high on that man, in metres on a man of the model's size, round: how far round him from the place nearest to this one, in radians and to the side
            of this arm, up and across: which way the fingers point, up and to the side they are on, and pole: where the elbow goes, out to the side, up and forward. tuck: the same when the other man is right beside him
   off      the other arm, from the middle of his own shoulders: out to its side, up and forward, as in passes.js. Without one it goes on with what it was doing. free: the near arm in the same way, if it touches nobody
   lean     how far he puts his weight into him, in radians. twist: his near shoulder forward. sink, bow, feet as in passes.js
   in, out  seconds it takes to get into it and out of it again */
export const HOLDS = {
  ride: { name: 'Ride him, a forearm on his hip', arm: { y: 1.10, round: .30, up: .15, across: -.45, pole: [.62, -.45, -.30] }, off: [.56, -.24, .26], lean: .17, twist: .20, sink: .05, bow: 0, feet: null, in: .10, out: .13 },
  shield: { name: 'Lower a shoulder into him', arm: { y: 1.30, round: .24, up: 1.1, across: -.44, pole: [.72, -.10, -.37] }, lean: .20, twist: .16, sink: .05, bow: 0, feet: null, in: .10, out: .13 },
  bar: { name: 'A forearm in his back', arm: { y: 1.20, round: -.31, up: .45, across: -.89, pole: [.74, -.10, -.52] }, off: [.44, .02, .34], lean: .02, twist: .22, sink: .02, bow: 0, feet: [.50, .34], in: .14, out: .18 },
  back: { name: 'Lean back on him', arm: { y: 1.12, round: .55, up: -.20, across: .30, pole: [.80, -.25, -.45] }, lean: .15, twist: 0, sink: .08, bow: .06, feet: null, in: .14, out: .18 },
  feel: { name: 'A hand on his hip', arm: { y: 1.16, round: .50, up: .05, across: -.60, pole: [.80, -.60, -.15], tuck: [.10, -.60, -.80] }, off: [.54, -.06, .25], lean: .08, twist: .12, sink: .04, bow: 0, feet: [.42, .16], in: .16, out: .18 },
  fend: { name: 'Keep his man off with a forearm', arm: { y: 1.18, round: .63, up: .76, across: -.17, pole: [.85, -.16, -.26] }, off: [.56, -.26, .29], lean: .10, twist: .10, sink: .04, bow: 0, feet: [.44, .16], in: .16, out: .18 },
  crash: { name: 'Push for the rebound from behind', arm: { y: 1.24, round: .10, up: .45, across: -.45, pole: [.70, -.45, -.10] }, off: [.34, .06, .36], lean: .12, twist: .14, sink: .05, bow: 0, feet: [.46, .20], in: .12, out: .15 },
  over: { name: 'Fight over a screen', free: [.16, .02, .44], off: [.40, -.34, -.12], lean: -.06, twist: .62, sink: .06, bow: .04, feet: null, in: .09, out: .16 }
};
// Somebody has gone into him on the way to the basket: his arms fly out while he looks for his feet. [out, up, forward] from the middle of his shoulders, how he bends, and how long it lasts, in seconds
export const REEL = { arms: [.56, .04, .20], lean: -.10, sink: .07, feet: [.46, .34], end: .62 };
// How much of it he does with the middle of the other man d metres away: all of it while they touch, and less as they come apart. The second is where he lets go
export const TOUCHING = .70, APART = .94;
