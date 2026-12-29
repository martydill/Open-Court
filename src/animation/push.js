// How a man pushes off, to change his way or to get going: see game/footwork.js, which says when, and Rig.pushing in anim.js, which moves the foot. Metres are for a man of ordinary size.
export const PUSH = {
  least: 2.4, sharp: .64, // it takes a change of speed of so many metres a second, and of direction of 50 degrees (this is the cosine)
  swing: .13, down: .13, half: .15, past: .32, // the least time the foot takes to get there and stays down; how long before he turns it lands, and how far he may go past it meanwhile
  first: .24, again: .10, out: .22, // how long he drives off the foot he stood on; the least time between two of these steps; how long he takes to straighten up
  ease: 10, // how quickly that foot falls in with his stride again
  wide: .34, sink: .085, lean: .13, // how far out from under him the foot goes, how far his hips drop and, in radians, how far his chest leans the way he is going
  start: { lean: .18, out: .55, phase: [.12, .36] }, // the same when he sets off from a stand: he stays bent forward for his first few steps
  fast: 7, // how fast that foot can get there, in metres a second: if it would have to go faster, he turns without this step
  keep: 14, most: 2.6, // how quickly his stride falls in with it, and the most strides a second
  phase: [.12, .42] // where in the running stride his left foot has landed, and is about to leave. The right one comes half a stride later
};
