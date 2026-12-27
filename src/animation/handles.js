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
  // Sold to one side, with the ball out wide of him and his weight over it; then the hand comes round the outside and slams it across, low and hard, as he throws his weight the other way
  cross: {
    touch: [[0, [.10, .52, .74, .30, -.07, -1, .03], [.18, .42, .56, .32, -.17, -.98, -.04], [.25, .40, .50, .51, -.53, -.84, .12]], [1, [.41, -.46, .38, .48, .53, -.81, .24], [.50, -.41, .57, .38, .26, -.97, -.05]]], floor: [.50],
    low: [[0, .02, .06], [.14, .12, .40], [.42, .13, .42], [.58, .03, .06]], bend: [[0, 0], [.16, .24], [.28, .02], [.42, -.22], [.58, 0]], feet: { from: 0, to: .44, wide: .66, stag: .12, fore: .04 }
  },
  // No move at all: standing tall, he lets it drop in front of him from one hand to the other
  switch: {
    touch: [[0, [.12, .27, .84, .38, -.20, -.98, 0], [.22, .17, .74, .42, -.42, -.91, 0]], [1, [.50, -.20, .72, .42, .32, -.95, 0], [.60, -.27, .83, .38, .08, -.99, 0]]], floor: [.48],
    low: [[0, 0, 0], [.30, 0, .05], [.66, 0, 0]], bend: [[0, 0], [.20, .02], [.50, -.02], [.66, 0]]
  },
  // Down in a long stance, the foot across from the ball in front. His hand goes round the outside of the ball and drives it down between his feet, as far as the back knee; the other is already low outside the
  // front leg, and takes it as it comes up there
  legs: {
    touch: [[0, [.14, .38, .61, .29, -.01, -1, 0], [.24, .38, .54, .44, -.51, -.85, -.11], [.31, .29, .45, .42, -.71, -.60, -.38]], [1, [.49, -.37, .42, .16, .80, -.60, 0], [.60, -.40, .58, .21, .35, -.93, 0]]], floor: [.48],
    low: [[0, .02, 0], [.18, .13, .42], [.50, .13, .42], [.72, .02, .04]], bend: [[0, 0], [.24, .12], [.50, -.12], [.72, 0]], feet: { from: 0, to: .58, wide: .38, stag: .86, fore: .06 }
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
  // All but a stop, up on his toes with his head up and the ball floating under his hand; then he drops his shoulder and is gone
  hesitate: { touch: [[0, [.10, .36, .84, .34, -.10, -.99, 0], [.22, .37, .97, .34, -.18, -.98, .06], [.38, .37, .95, .34, -.14, -.99, .04], [.47, .36, .84, .40, 0, -1, 0]]], floor: [], low: [[0, 0, 0], [.18, 0, -.10], [.38, 0, -.08], [.56, .08, .30]], bend: [[0, 0], [.20, -.06], [.38, -.05], [.56, .06]], phase: [0, .12] },
  // Up tall with the ball hung beside him, as if he had stopped to shoot or look for a pass
  hang: { touch: [[0, [.12, .36, .88, .30, -.30, -.95, 0], [.22, .42, 1.00, .28, -.62, -.72, .30], [.44, .42, .99, .28, -.55, -.80, .25]]], floor: [], low: [[0, 0, 0], [.16, 0, -.10], [.44, 0, -.08], [.60, .02, .04]], bend: [[0, 0], [.18, .05], [.60, 0]], phase: [.92, 1.02] }
};
