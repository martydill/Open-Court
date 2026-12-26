// Dribble moves that no clip has, drawn from photographs of players in the middle of them. Their timing and effect, and when they are open to a player, are in
// moves.js under the same names. His legs go on running, or he sets his feet for it.
// Times are seconds into the move. Out is toward the side the ball starts on, and lengths are metres for a man of scale 1, measured from the floor under him.
// touch: each spell of a hand on the ball, in order: which hand (0 the one it starts in, 1 the other), then [time, ball out, up and forward, which way the palm
//   looks: out, up and forward]. Between one spell and the next the ball is on its own, off the floor and up again. Keep it where the arm can take it, and
//   clear of his legs: test/handles.test.js checks both.
// floor: how far through each of those flights it meets the floor. low: [time, metres his hips drop, radians he bends from them]. bend: [time, radians he leans
// to the side the ball starts on]. feet: { from and to in seconds, wide, stag: metres the foot across from the ball goes ahead, fore: metres both do }
// phase: where in the ordinary bounce it ends up
export const HANDLES = {
  // The ball goes down beside his back knee, bounces between his feet and comes up outside the front one
  legs: {
    touch: [[0, [.13, .36, .62, .32, -.20, -.98, 0], [.25, .34, .46, .45, -.70, -.68, -.20]], [1, [.49, -.36, .50, .18, .70, -.70, 0], [.58, -.38, .64, .22, .30, -.95, 0]]], floor: [.48],
    low: [[0, .02, 0], [.20, .10, .34], [.46, .10, .34], [.70, .02, .04]], bend: [[0, 0], [.22, .10], [.50, -.10], [.70, 0]], feet: { from: 0, to: .56, wide: .38, stag: .80, fore: .08 }
  },
  // Taken in front of him as if to cross over; then his hand goes over the top and pushes it back out
  inout: {
    touch: [[0, [.12, .26, .80, .42, -.45, -.89, 0], [.22, .00, .74, .46, -.45, -.89, 0], [.29, -.01, .70, .48, .25, -.96, 0], [.37, .18, .62, .46, .50, -.86, 0]], [0, [.58, .42, .66, .40, 0, -1, .05], [.66, .41, .78, .40, 0, -1, .05]]], floor: [.48],
    low: [[0, 0, 0], [.20, .08, .26], [.44, .09, .26], [.72, 0, 0]], bend: [[0, 0], [.22, -.17], [.44, .14], [.72, 0]]
  },
  // Low across to the other hand and straight back again
  double: {
    touch: [[0, [.12, .24, .62, .52, -.40, -.92, 0], [.18, .15, .54, .56, -.62, -.78, 0]], [1, [.35, -.24, .54, .54, .45, -.89, 0], [.40, -.27, .57, .54, .55, -.83, 0], [.46, -.16, .53, .56, .64, -.77, 0]], [0, [.64, .28, .54, .54, -.40, -.92, 0], [.71, .33, .68, .48, -.12, -.99, 0]]], floor: [.48, .48],
    low: [[0, 0, 0], [.14, .05, .38], [.62, .05, .38], [.80, 0, .04]], bend: [[0, 0], [.14, .06], [.40, -.16], [.64, .10], [.80, 0]]
  },
  // Thrown out ahead with one hand, far enough to look lost, and snatched across with the other
  push: {
    touch: [[0, [.12, .28, .76, .42, 0, -.98, .15], [.22, .22, .66, .58, 0, -.80, .60]], [1, [.46, .04, .60, .74, -.72, -.62, -.30], [.54, -.12, .56, .64, -.80, -.58, -.15]], [1, [.74, -.38, .62, .42, .10, -.99, 0], [.82, -.38, .76, .40, 0, -1, 0]]], floor: [.5, .48],
    low: [[0, 0, 0], [.14, .08, .45], [.30, .14, .80], [.44, .14, .72], [.62, .08, .24], [.90, 0, 0]], bend: [[0, 0], [.20, .08], [.46, .10], [.64, -.14], [.90, 0]]
  },
  // Up tall with the ball hung beside him, as if he had stopped to shoot or look for a pass
  hang: { touch: [[0, [.12, .36, .88, .30, -.30, -.95, 0], [.22, .42, 1.00, .28, -.62, -.72, .30], [.34, .42, .99, .28, -.55, -.80, .25]]], floor: [], low: [[0, 0, 0], [.16, 0, -.10], [.34, 0, -.08], [.50, .02, .04]], bend: [[0, 0], [.18, .05], [.50, 0]], phase: [.92, 1.02] }
};
