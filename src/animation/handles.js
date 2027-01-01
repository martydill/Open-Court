// Dribble moves that no clip has, drawn from photographs and film of players. Their timing and effect, and when they are open to a player, are in
// moves.js under the same names. His legs go on running, or he sets his feet for it.
// Times are seconds into the move. Out is toward the side the ball starts on, and lengths are metres for a man of scale 1, measured from the floor under him.
// touch: each spell of a hand on the ball, in order: which hand (0 the one it starts in, 1 the other), then [time, ball out, up and forward, which way the palm
//   looks: out, up and forward]. Between one spell and the next the ball is on its own, off the floor and up again. Keep it where the arm can take it, and
//   clear of his legs: test/handles.test.js checks both.
// floor: how far through each of those flights it meets the floor. low: [time, metres his hips drop, radians he bends from them]. bend: [time, radians he leans
// to the side the ball starts on]. feet: { from and to in seconds, wide, stag: metres the foot across from the ball goes ahead, fore: metres both do }
// phase: where in the ordinary bounce it ends up
import { tr } from '../i18n.js';

export const CATCH_PHASE = .66;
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
    touch: [[0, [.12, .28, .76, .42, 0, -.98, .15], [.22, .22, .66, .58, 0, -.80, .60]], [1, [.46, .04, .60, .74, .16, -.62, -.30], [.54, -.12, .56, .64, -.46, -.58, -.15]], [1, [.74, -.38, .62, .42, .10, -.99, 0], [.82, -.38, .76, .40, 0, -1, 0]]], floor: [.5, .48],
    low: [[0, 0, 0], [.14, .08, .45], [.30, .14, .80], [.44, .14, .72], [.62, .08, .24], [.90, 0, 0]], bend: [[0, 0], [.20, .08], [.46, .10], [.64, -.14], [.90, 0]]
  },
  // All but a stop, up on his toes with his head up and the ball floating under his hand; then he drops his shoulder and is gone
  hesitate: { touch: [[0, [.10, .36, .84, .34, -.10, -.99, 0], [.22, .37, .97, .34, -.18, -.98, .06], [.38, .37, .95, .34, -.14, -.99, .04], [.47, .36, .84, .40, 0, -1, 0]]], floor: [], low: [[0, 0, 0], [.18, 0, -.10], [.38, 0, -.08], [.56, .08, .30]], bend: [[0, 0], [.20, -.06], [.38, -.05], [.56, .06]], phase: [0, .12] },
  // Up tall with the ball hung beside him, as if he had stopped to shoot or look for a pass
  hang: { touch: [[0, [.12, .36, .88, .30, -.30, -.95, 0], [.22, .42, 1.00, .28, -.62, -.72, .30], [.44, .42, .99, .28, -.55, -.80, .25]]], floor: [], low: [[0, 0, 0], [.16, 0, -.10], [.44, 0, -.08], [.60, .02, .04]], bend: [[0, 0], [.18, .05], [.60, 0]], phase: [.92, 1.02] }
};

// Contact keys for linked dribbles. Time starts at the catch, x points to
// that hand's side. The last key is the push, never the floor contact.
// In particular a pound comes straight back up, a V goes across the body
// under the same hand, and a pocket dribble comes back beside the hip.
const pound = [[0, .38, .73, .37, -.06, -1, .04], [.08, .39, .81, .37, -.09, -1, .02], [.18, .38, .58, .40, -.06, -1, .08]];
const low = [[0, .39, .55, .54, -.16, -.98, .04], [.06, .40, .60, .50, -.12, -.99, .02], [.12, .39, .50, .51, -.08, -1, .04]];
const pocket = [[0, .44, .68, .32, -.15, -.98, -.05], [.12, .46, .84, .16, -.33, -.94, .02], [.21, .44, .69, .25, -.12, -.96, .25]];
const stretch = [[0, .35, .73, .37, -.14, -.98, .03], [.10, .36, .75, .45, -.06, -.96, .20], [.17, .34, .61, .55, -.05, -.88, .46]];
const pull = [[0, .34, .58, .60, -.08, -.82, -.51], [.09, .39, .69, .51, -.07, -.92, -.38], [.17, .42, .57, .44, -.05, -.86, -.50]];
const toMiddle = [[0, .45, .68, .42, -.23, -.95, .05], [.09, .48, .71, .40, -.48, -.86, .02], [.16, .35, .54, .49, -.59, -.80, .08]];
const backOut = [[0, .06, .57, .50, .38, -.91, .08], [.09, .03, .67, .49, .50, -.86, .03], [.18, .17, .55, .49, .54, -.82, .04]];
const fake = [[0, .31, .70, .42, -.36, -.92, .02], [.11, .04, .72, .48, -.22, -.97, 0], [.17, .02, .67, .50, .30, -.95, .04], [.24, .17, .57, .48, .54, -.84, 0]];
// On the second hand the lead knee is already forward. Take the fake
// in front of it and send the next bounce down outside the shoe.
const counter = [[0, .35, .61, .55, -.38, -.91, .06], [.10, .05, .69, .57, -.22, -.97, 0], [.17, .02, .66, .58, .30, -.95, .04], [.24, .19, .60, .57, .54, -.84, 0]];
const hang = [[0, .35, .80, .34, -.20, -.98, .02], [.11, .42, .94, .36, -.40, -.90, .13], [.22, .44, .90, .37, -.38, -.92, .05], [.30, .41, .71, .37, -.16, -.98, .08]];
// The outside palm turns inward before a transfer. The far hand is
// already outside the knee when the ball comes up through the split.
const whip = [[0, .27, .55, .57, -.35, -.93, .06], [.07, .32, .60, .56, -.51, -.85, .04], [.15, .23, .50, .57, -.63, -.76, .09]];
const wide = [[0, .44, .65, .39, -.22, -.94, .06], [.10, .52, .70, .33, -.34, -.93, .04], [.20, .38, .50, .50, -.64, -.75, .10]];
const snatch = [[0, .31, .61, .61, -.35, -.82, -.34], [.09, .35, .68, .56, -.44, -.83, -.29], [.17, .25, .48, .53, -.64, -.76, -.09]];
const split = [[0, .38, .62, .32, -.14, -.98, .01], [.10, .39, .60, .42, -.43, -.88, -.14], [.18, .34, .52, .46, -.70, -.62, -.35]];
const outside = [[0, .39, .47, .15, -.69, -.72, 0], [.08, .45, .61, .25, -.37, -.92, .14], [.18, .43, .51, .37, -.15, -.98, .14]];
const returnCross = [[0, .40, .47, .17, -.71, -.70, .08], [.11, .47, .63, .35, -.48, -.86, .14], [.22, .33, .48, .54, -.63, -.75, .19]];
const go = [[0, .37, .56, .56, -.49, -.86, .14], [.10, .42, .67, .43, -.18, -.98, .02]];
const hip = [[0, .42, .62, .27, -.30, -.95, .01], [.12, .43, .82, .20, -.22, -.97, .05]];
const through = [[0, .38, .44, .16, -.76, -.65, 0], [.12, .42, .62, .24, -.30, -.95, .06]];
const rise = [[0, .38, .66, .37, -.12, -.99, .08], [.12, .41, .92, .32, -.25, -.96, .05], [.21, .41, .87, .36, -.20, -.98, .05]];

// Each beat names the hand, the contact and the weight shift at its
// peak (bend, sink and bow). Keep one stance across consecutive beats.
// The flight time follows the height of the release and catch. Leave
// more time on the way up because the floor takes energy out of the ball.
export const COMBOS = {};
function combo(key, name, parent, han, speed, beats, stance) {
  const touch = [], floor = [], bend = [[0, 0]], low = [[0, .02, .06]];
  let t = .12;
  for (const [hand, keys, lean, sink, bow] of beats) {
    const side = hand ? -1 : 1;
    if (touch.length) {
      const drop = touch.at(-1).at(-1)[2] - .12, climb = keys[0][2] - .12;
      const flight = .10 + .11 * (drop + climb);
      const down = .83 * drop / (.83 * drop + climb);
      floor.push(down);
      t += flight;
    }
    touch.push([hand, ...keys.map(([dt, x, y, z, nx, ny, nz]) => [t + dt, side * x, y, z, side * nx, ny, nz])]);
    const peak = t + keys[1][0];
    bend.push([peak, side * lean]);
    low.push([peak, sink, bow]);
    t += keys.at(-1)[0];
  }
  const d = t + (parent === 'hesitate' || parent === 'hang' ? .18 : .13), late = touch.at(-1)[1][0] - .045;
  bend.push([d, 0]);
  low.push([d, .02, .05]);
  const feet = stance && { from: 0, to: late + .07, wide: stance[0], stag: stance[1], fore: .05 };
  HANDLES[key] = { touch, floor, low, bend, feet };
  COMBOS[key] = { name, parent, han, speed, d, late, same: touch.at(-1)[0] === 0 };
}

// A drill changes direction without coming upright between bounces.
// Keep the step forward on the side that receives the between-legs pass.
const square = [.64, .12], stagger = [.42, .84], open = [.58, .64];
const hit = [0, pound, .09, .05, .21], tap = [0, low, .14, .12, .42], rock = [0, pocket, .18, .05, .18];
const reach = [0, stretch, .08, .07, .33], sell = [0, fake, -.17, .08, .28], wait = [0, hang, .05, 0, -.08];
const cut = [0, whip, .14, .12, .42], sweep = [0, wide, .24, .11, .39], scissor = [0, split, .12, .13, .43];
const back = [1, whip, .16, .12, .42], catchLow = [1, go, .17, .10, .36], exit = [0, go, .15, .09, .32];
const catchSplit = [1, through, .13, .13, .42], lift = [0, rise, .04, 0, -.07];

// Straight and diagonal attacks.
combo('quickCross', () => tr('Low quick crossover'), 'cross', 67, 4.8, [cut, catchLow], square);
combo('pocketCross', () => tr('Pocket dribble to crossover'), 'cross', 72, 3.6, [rock, sweep, catchLow], square);
combo('poundCross', () => tr('Pound to crossover'), 'cross', 70, 3.8, [hit, cut, catchLow], square);
combo('hangCross', () => tr('Hesitation crossover'), 'cross', 74, 3.2, [wait, cut, catchLow], square);
combo('inoutCross', () => tr('In and out to crossover'), 'cross', 78, 3.5, [sell, sweep, catchLow], square);
combo('pushCross', () => tr('Push ahead and snatch across'), 'push', 81, 4.5, [reach, [0, snatch, .10, .11, .52], catchLow]);
combo('crossPound', () => tr('Crossover and low pound'), 'cross', 72, 2.8, [sweep, [1, low, .17, .11, .40], [1, hip, .08, .04, .16]], square);
combo('crossOut', () => tr('Crossover to in and out'), 'cross', 80, 2.6, [cut, [1, counter, -.14, .09, .31], catchLow], square);
combo('tripleCross', () => tr('Triple crossover'), 'cross', 87, 1.5, [cut, back, cut, catchLow], square);

// Two or three bounces, finishing on the original side.
combo('wideDouble', () => tr('Wide double crossover'), 'double', 76, 2.5, [sweep, [1, wide, .24, .11, .39], exit], square);
combo('poundDouble', () => tr('Pound to double crossover'), 'double', 82, 1.8, [hit, cut, back, exit], square);
combo('doubleLow', () => tr('Low double and pound'), 'double', 83, 1.6, [cut, back, tap, exit], square);
combo('fakeDouble', () => tr('In and out to double crossover'), 'double', 86, 1.6, [sell, cut, back, exit], square);
combo('crossHang', () => tr('Cross, hesitate and go back'), 'double', 84, 2, [cut, [1, hang, .06, 0, -.08], back, exit], square);

// Split stance. After taking it behind the lead knee, bring it back
// outside that knee before throwing it across the front again.
combo('poundLegs', () => tr('Pound between the legs'), 'legs', 70, 1.4, [hit, scissor, catchSplit], stagger);
combo('hangLegs', () => tr('Hesitation between the legs'), 'legs', 76, 1.4, [wait, scissor, catchSplit], stagger);
combo('inoutLegs', () => tr('In and out between the legs'), 'legs', 81, 1.4, [sell, scissor, catchSplit], stagger);
combo('legsPound', () => tr('Between the legs to pocket'), 'legs', 74, 1.4, [scissor, [1, outside, .16, .12, .40], [1, hip, .12, .06, .22]], stagger);
combo('legsCross', () => tr('Between the legs and back across'), 'double', 79, 1.4, [scissor, [1, returnCross, .17, .12, .41], exit], open);
combo('legsDouble', () => tr('Between the legs to double crossover'), 'legs', 86, 1.4, [scissor, [1, returnCross, .17, .12, .41], cut, catchLow], open);

// One hand stays over the ball throughout the fake.
combo('frontV', () => tr('One-hand V across the front'), 'inout', 69, 3.2, [[0, toMiddle, .16, .08, .32], [0, backOut, -.15, .10, .36], exit], square);
combo('sideV', () => tr('One-hand V along the hip'), 'inout', 72, 3.6, [reach, [0, pull, .14, .10, .49], [0, hip, .10, .05, .16]]);
combo('poundOut', () => tr('Pound to in and out'), 'inout', 72, 4.2, [hit, sell, exit]);
combo('fakePocket', () => tr('In and out to pocket'), 'inout', 77, 3.6, [sell, rock, exit]);
combo('hesiOut', () => tr('Hesitation to in and out'), 'inout', 78, 3.4, [wait, sell, exit]);
combo('doubleOut', () => tr('Double in and out'), 'inout', 83, 2.8, [sell, sell, exit]);
combo('stutter', () => tr('Two low pounds and go'), 'double', 74, 2.6, [tap, tap, exit], square);

// The eyes and shoulders come up with the last catch, like a pull-up.
combo('poundHesi', () => tr('Pound and rise'), 'hesitate', 68, 5.6, [hit, lift]);
combo('lowHesi', () => tr('Low pound to hesitation'), 'hesitate', 72, 5.6, [tap, lift]);
combo('pocketHesi', () => tr('Pocket hesitation'), 'hang', 75, 5.6, [rock, lift]);
combo('inoutHesi', () => tr('In and out to hesitation'), 'hang', 80, 5, [sell, lift]);
