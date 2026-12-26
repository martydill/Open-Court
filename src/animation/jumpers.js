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
  // Off the dribble: he sits back to stop himself, and the heel on the shooting side kicks up behind him with what is left of the run
  pullup: { lean: [[0, .05], [.20, -.12], [.40, -.12], [.62, 0], [.94, .07], [1.18, 0]], turn: [[.10, 0], [.34, .14], [.70, .12], [.98, 0]], legs: [[.40, 0, 0, 0, 0], [.58, -.05, .22, .04, .06], [.76, -.06, .26, .05, .08], [.92, -.02, .08, .03, .05], [1.04, 0, 0, 0, 0]], carry: .20 },
  // Still moving across the floor when he goes up: he falls that way, and his legs come apart to balance him
  drift: { sway: true, bend: [[.16, 0], [.40, -.16], [.62, -.26], [.76, -.26], [.94, -.09], [1.12, 0]], turn: [[.10, 0], [.36, .30], [.70, .34], [.98, 0]], legs: [[.40, 0, 0, 0, 0], [.60, -.26, .34, .32, .36], [.76, -.29, .40, .34, .36], [.93, -.07, .10, .10, .12], [1.05, 0, 0, 0, 0]], point: .5, carry: .32, end: 'wide' },
  // Into the man in front of him, chest first, with both legs left behind
  leaner: { tip: [[.40, 0], [.60, .17], [.76, .17], [.96, 0]], lean: [[0, .06], [.30, .10], [.50, .27], [.68, .30], [.92, .10], [1.15, 0]], turn: [[.12, 0], [.40, .16], [.72, .12], [.98, 0]], legs: [[.40, 0, 0, 0, 0], [.58, -.24, .46, -.16, .22], [.74, -.28, .56, -.20, .28], [.92, -.05, .12, -.03, .06], [1.04, 0, 0, 0, 0]], set: [[.30, 0, 0, 0], [.48, .02, .03, -.03], [.636, 0, .02, 0]] },
  // Off one foot and away from the hoop, with the other knee up between him and his man
  onefoot: { tip: [[.38, 0], [.58, -.13], [.76, -.14], [.96, 0]], lean: [[0, 0], [.18, .05], [.42, -.24], [.68, -.30], [.94, -.06], [1.18, 0]], turn: [[.12, 0], [.40, .10], [.72, .08], [.98, 0]], legs: [[.28, 0, 0, 0, 0], [.42, .62, .85, 0, 0], [.56, 1.08, 1.30, .02, .04], [.72, 1.02, 1.22, .04, .08], [.90, .30, .42, .04, .08], [1.0, .03, .08, 0, 0], [1.1, 0, 0, 0, 0]] },
  // Over a hand in his face: straight up, and the ball goes back over the crown of his head before he lets it go
  over: { lean: [[0, .02], [.30, -.03], [.50, -.13], [.70, -.12], [.96, 0], [1.15, 0]], legs: [[.42, 0, 0, 0, 0], [.60, .02, -.10, -.06, -.06], [.80, .02, -.10, -.06, -.06], [.95, 0, 0, 0, 0]], set: [[.24, 0, 0, 0], [.44, .02, .05, -.13], [.52, .02, .06, -.13], [.60, .01, .04, -.03], [.636, 0, .03, 0]], end: 'high' },
  // Caught and gone: hardly off the floor, legs together, and both hands stay up after it
  quick: { lean: [[0, .06], [.30, .02], [.60, .04], [.96, .05], [1.15, 0]], legs: [[.42, 0, 0, 0, 0], [.58, -.04, -.04, -.04, -.04], [.80, -.04, -.04, -.04, -.04], [.95, 0, 0, 0, 0]], hop: -.17, end: 'high' }
};
// What a player's legs do in the air on a plain jump shot: thigh and knee on the shooting side, then the other
export const KICKS = {
  still: [.05, .04, .05, .04], tuck: [-.10, .42, -.10, .42], sweep: [.22, .12, .22, .12], split: [-.10, .32, .24, .16],
  heels: [-.12, .74, -.10, .62], back: [-.02, .04, -.16, .68], knee: [.36, .55, .02, .06], long: [-.05, -.10, -.09, -.08]
};
// How he follows through. guide: the free hand stays by the other and comes down slowly. wide: it opens out to the side at once. high: both arms stay
// up until he lands. snap: the shooting hand comes straight down again
export const ENDS = ['guide', 'wide', 'high', 'snap'];
// how this shot is drawn, if it is one of those above
export const jumperOf = a => a.name === 'shot' && !a.ft && JUMPERS[a.kind] || null;
export const endOf = a => (jumperOf(a) || a.f).end || a.f.end || 'guide';
// how far his body is turned, in radians to his left: what he always does, unless this shot has its own
export function turnOf(a) { const J = jumperOf(a), t = a.t - a.ph, g = a.hand ? 1 : -1; if (J && J.turn) return curve(J.turn, t, 1) * g * (J.sway && a.sway < 0 ? -.45 : 1); return (a.f.turn || 0) * sm(.06, .30, t) * (1 - sm(.74, 1.0, t)) * g; }
/* The captured man swings his hips round to his free hand's side as he goes up, and lands almost side on. Real shooters stay close to square, so most of that is
   taken out of his body again: [time, radians], against the way he turned. The ball isn't moved by it, so nothing about the shot changes, only how he stands behind it */
const SQUARE = [[0, 0], [.14, -.10], [.26, -.02], [.38, .02], [.50, .07], [.60, .17], [.70, .28], [.80, .39], [.90, .46], [1.0, .54], [1.2, .66]], AHEAD = .6; // AHEAD: how much of his own turn shows
export function stanceOf(a, t) { return turnOf(a) * AHEAD - curve(SQUARE, t, 1) * (a.hand ? 1 : -1); }
/* The captured man also stays bent at the knees all the way up, and gets low before and after. In photographs the legs hang nearly straight.
   HANG: [time, thigh and knee added to both legs in the air, how far the toes drop, all in radians]. TALL: [time, metres his hips ride above the captured ones while his feet are down] */
export const HANG = [[.42, 0, 0, 0], [.52, -.05, -.32, .22], [.66, -.09, -.34, .50], [.80, -.08, -.38, .46], [.94, -.03, -.22, .06], [1.02, 0, 0, 0]];
const TALL = [[0, 0], [.10, .03], [.20, .062], [.28, .062], [.38, 0], [.94, 0], [1.03, .055], [1.14, .05], [1.28, 0]];
export const tallOf = t => curve(TALL, t, 1);
// how far he bends to his left, in radians
export function bendOf(a) { const J = jumperOf(a); return J && J.bend ? curve(J.bend, a.t - a.ph, 1) * (a.hand ? -1 : 1) * (J.sway && a.sway < 0 ? -1 : 1) : 0; }
// how far his whole body is tipped forward
export function tipOf(a) { const J = jumperOf(a); return J && J.tip ? curve(J.tip, a.t - a.ph, 1) : 0; }
// Where the ball is moved to: [to the shooting side, up, forward]. back: how far he likes to take it over his head, which wants it high and clear of
// his face however close he holds it otherwise. A shot in one motion never stops up there
export function setOf(a, t) { const J = jumperOf(a), k = J && J.set ? 0 : (a.f.back || 0) * (1 - a.f.one) * sm(.26, .42, t) * (1 - sm(.52, .636, t)); return J && J.set ? [1, 2, 3].map(i => curve(J.set, t, i)) : [0, (.06 + Math.max(0, -a.f.hi) * .8) * k, (Math.max(0, .02 - a.f.out) - .13) * k]; }
