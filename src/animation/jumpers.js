// Jump shots that are more than the captured one. Each is that shot with its trunk, legs and arms redrawn from photographs of real ones, and the
// same release, so the timing never changes. Two tables: the kinds of shot, which go by what is happening, and what is a player's own.
import { sm } from '../math.js';
import { curve } from './dunks.js';
/* Times are seconds into the shot: he leaves the floor at .40, lets go at .636 and lands at .97. Each of these is a list of keys.
   lean: [time, radians forward]
   bend: [time, radians to his shooting side]
   tip:  [time, radians his whole body is tipped forward, legs and all, while he is in the air]
   turn: [time, radians his body is turned with the shooting shoulder ahead]
   legs: [time, thigh forward and knee bent on the shooting side, then the same for the other]
   set:  [time, metres the ball is moved to the shooting side, up and forward]
   point: how much his knees point at the hoop in the air, if not all the way. A bent leg goes back behind him then, and otherwise partly out to the side
   carry: how much of his run is left once he is in the air. hop: metres added to the jump
   end: how he follows through, below, if this shot has its own way
   sway: drawn for a drift to his free hand's side. The other way, the legs change places and he bends the other way */
export const JUMPERS = {
  // Off the dribble: he sits back to stop himself, and the heel on the shooting side comes up a little with what is left of the run
  pullup: { lean: [[0, .05], [.20, -.14], [.40, -.17], [.62, -.09], [.94, .06], [1.18, 0]], turn: [[.10, 0], [.34, .14], [.70, .12], [.98, 0]], legs: [[.40, 0, 0, 0, 0], [.58, -.04, .20, .06, .04], [.76, -.05, .23, .07, .05], [.92, -.01, .06, .03, .03], [1.04, 0, 0, 0, 0]], carry: .20 },
  // Still moving across the floor when he goes up: he falls that way, and his legs come apart to balance him
  drift: { sway: true, bend: [[.16, 0], [.40, -.16], [.62, -.26], [.76, -.26], [.94, -.09], [1.12, 0]], turn: [[.10, 0], [.36, .30], [.70, .34], [.98, 0]], legs: [[.40, 0, 0, 0, 0], [.60, -.12, .10, .20, .12], [.76, -.14, .14, .30, .14], [.93, -.05, .07, .11, .09], [1.05, 0, 0, 0, 0]], point: .5, carry: .32, end: 'wide' },
  // Into the man in front of him, chest first, with both legs left behind
  leaner: { tip: [[.40, 0], [.60, .17], [.76, .17], [.96, 0]], lean: [[0, .06], [.30, .10], [.50, .27], [.68, .30], [.92, .10], [1.15, 0]], turn: [[.12, 0], [.40, .16], [.72, .12], [.98, 0]], legs: [[.40, 0, 0, 0, 0], [.58, -.17, .34, -.04, .12], [.74, -.22, .47, .06, .13], [.90, -.06, .22, .14, .08], [1.04, 0, 0, 0, 0]], set: [[.30, 0, 0, 0], [.48, .02, .03, -.03], [.636, 0, .02, 0]] },
  // Off one foot and away from the hoop, with the other knee up between him and his man
  onefoot: { tip: [[.38, 0], [.58, -.13], [.76, -.14], [.96, 0]], lean: [[0, 0], [.18, .05], [.42, -.24], [.68, -.30], [.94, -.06], [1.18, 0]], turn: [[.12, 0], [.40, .10], [.72, .08], [.98, 0]], legs: [[.28, 0, 0, 0, 0], [.42, .62, .85, 0, 0], [.56, 1.08, 1.30, .02, .04], [.72, 1.02, 1.22, .04, .08], [.87, .54, .54, -.06, .18], [.95, .19, .22, .02, .13], [1.0, .03, .08, 0, 0], [1.1, 0, 0, 0, 0]] },
  // Over a hand in his face: straight up, and the ball goes back over the crown of his head before he lets it go
  over: { lean: [[0, .02], [.30, -.03], [.50, -.13], [.70, -.12], [.96, 0], [1.15, 0]], legs: [[.42, 0, 0, 0, 0], [.60, .12, -.06, -.06, -.03], [.76, .16, .01, -.06, .03], [.88, .12, .06, -.03, .10], [.95, 0, 0, 0, 0]], set: [[.24, 0, 0, 0], [.44, .02, .05, -.13], [.52, .02, .06, -.13], [.60, .01, .04, -.03], [.636, 0, .03, 0]], end: 'high' },
  // Caught and gone: hardly off the floor, legs together, and both hands stay up after it
  quick: { lean: [[0, .06], [.30, .02], [.60, .04], [.96, .05], [1.15, 0]], legs: [[.42, 0, 0, 0, 0], [.56, .04, -.04, -.06, .02], [.76, .06, .04, -.04, .06], [.95, 0, 0, 0, 0]], hop: -.17, end: 'high' }
};
// What a player's legs do in the air on a plain jump shot: thigh and knee on the shooting side, then the other
export const KICKS = {
  still: [.03, 0, .03, 0], tuck: [-.05, .28, -.05, .28], sweep: [.23, .08, .23, .08], split: [-.09, .24, .18, .10],
  heels: [-.06, .46, -.05, .38], back: [0, .02, -.10, .44], knee: [.32, .48, .02, .04], long: [.10, -.12, .06, -.12]
};
// How he follows through. guide: the free hand stays by the other and comes down slowly. wide: it opens out to the side at once. high: both arms stay
// up until he lands. snap: the shooting hand comes straight down again
export const ENDS = ['guide', 'wide', 'high', 'snap'];
/* The shooting arm, from where he has the ball up in front of his face. The captured man pushed it out ahead of him and off to his right, at half the height of a real shot. In photographs of good shooters
   the ball waits over the forehead with the elbow under it, and then the arm goes up beside the head, steeply, and stays there with the wrist bent over.
   [time, where his wrist is from that shoulder: metres to the shooting side, up and forward, then which way his fingers point: degrees round from straight ahead, 90 for up and more for back over his head] */
const ARM = [[.28, -.04, .08, .32, 100], [.36, -.06, .22, .29, 125], [.44, -.07, .32, .21, 143], [.54, -.07, .35, .175, 148], [.59, -.065, .44, .175, 128], [.636, -.055, .585, .215, 88], [.68, -.05, .605, .215, 25], [.73, -.05, .605, .215, -12], [.95, -.05, .60, .22, -16], [1.3, -.05, .58, .24, -20]];
// The same as { k, at, h, n }: how much of it there is, over the captured arm, where his wrist is, along his fingers and out of his palm
// Once the ball is clear, reach toward the basket so the wrist can fold over a straight forearm.
export function armOf(t) { const [x, y, z, d] = [1, 2, 3, 4].map(i => curve(ARM, t, i)), a = d * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return { k: sm(.38, .505, t), at: [x, y, z + .09 * sm(.636, .75, t)], h: [0, s, c], n: [0, -c, s] }; }
// how this shot is drawn, if it is one of those above
export const jumperOf = a => a.name === 'shot' && !a.ft && (JUMPERS[a.kind] || a.heave) || null;
export const endOf = a => (jumperOf(a) || a.f).end || a.f.end || 'guide';
// how far his body is turned, in radians to his left: what he always does, unless this shot has its own
export function turnOf(a) { const J = jumperOf(a), t = a.t - a.ph, g = a.hand ? 1 : -1; if (J && J.turn) return curve(J.turn, t, 1) * g * (J.sway && a.sway < 0 ? -.45 : 1); return (a.f.turn || 0) * sm(.06, .30, t) * (1 - sm(.74, 1.0, t)) * g; }
const AHEAD = .7; // how much of that shows: the ball goes by all of it
export function stanceOf(a) { return turnOf(a) * AHEAD; }
// how far he bends to his left, in radians
export function bendOf(a) { const J = jumperOf(a); return J && J.bend ? curve(J.bend, a.t - a.ph, 1) * (a.hand ? -1 : 1) * (J.sway && a.sway < 0 ? -1 : 1) : 0; }
// how far his whole body is tipped forward
export function tipOf(a) { const J = jumperOf(a); return J && J.tip ? curve(J.tip, a.t - a.ph, 1) : 0; }
// Where the ball is moved to: [to the shooting side, up, forward]. back: how far he likes to take it over his head, which wants it high and clear of
// his face however close he holds it otherwise. A shot in one motion never stops up there
export function setOf(a, t) { const J = jumperOf(a), k = J && J.set ? 0 : (a.f.back || 0) * (1 - a.f.one) * sm(.26, .42, t) * (1 - sm(.52, .636, t)); return J && J.set ? [1, 2, 3].map(i => curve(J.set, t, i)) : [0, (.06 + Math.max(0, -a.f.hi) * .8) * k, (Math.max(0, .02 - a.f.out) - .13) * k]; }
