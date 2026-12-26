// Going for the ball in somebody else's hands, or for a pass on its way. Drawn from photographs of real ones. Plain tables: game/arms.js puts them on a man.
import { oneOf } from './moves.js';
/* A reach lasts .38 of a second and gets there at .12 (see Defense.reach); the arm takes a little longer to come back. Places as in contests.js.
   two     both hands go for it
   from    out, up, forward: where the hand starts; thru: how far it goes on past the ball, in metres, the same way round
   off     the other hand
   palm    out, up, forward
   under   how far below the ball his hand is, in metres; less than nothing is above it
   twist, lean, bend, sink, feet   as in passes.js, all at their most as he gets there
   when, odds   what there is to go by is in Arms.near */
export const REACHES = {
  poke: { name: 'Poke at it', from: [.30, -.34, .22], thru: [-.10, .12, .08], off: [.50, -.10, .16], palm: [-.30, .90, .30], under: .08, twist: .34, lean: .22, bend: -.06, sink: .12, feet: [.60, .26], odds: () => 1.2 },
  slap: { name: 'Slap down at it', from: [.26, .16, .34], thru: [-.06, -.26, .04], off: [.48, -.16, .10], palm: [-.10, -.95, .25], under: -.12, twist: .30, lean: .20, bend: -.04, sink: .06, feet: [.54, .22], when: { held: 1 }, odds: () => 1.2 },
  across: { name: 'Reach across him', from: [.16, -.22, .36], thru: [-.28, .04, .02], off: [.38, -.30, -.16], palm: [-.70, .40, .50], under: .02, twist: .62, lean: .26, bend: -.12, sink: .10, feet: [.62, .34], when: { cross: .10 }, odds: () => 2 },
  behind: { name: 'Reach round from behind', from: [.34, -.26, .24], thru: [.12, .14, .02], off: [.36, -.16, .22], palm: [-.55, .45, .65], under: .02, twist: .46, lean: .32, bend: .10, sink: .08, feet: [.44, .50], when: { behind: 1 }, odds: () => 8 },
  dig: { name: 'Dig at it with both hands', two: true, from: [.22, -.20, .32], thru: [-.04, -.12, .02], palm: [-.65, .05, .70], under: .02, twist: 0, lean: .34, bend: 0, sink: .12, feet: [.60, .14], when: { held: 1, d: [0, .95] }, odds: () => .9 }
};
export const chooseReach = (c, r) => oneOf(REACHES, c, r);
// in the lane as a pass goes by: a long arm out to where it will be
export const LANE = { palm: [-.35, .10, .92], off: [.42, -.24, .06], twist: .5, lean: .12, bend: .14, sink: .06, feet: [.66, .20] };
