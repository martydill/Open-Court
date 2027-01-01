// Every move with the ball, apart from dunks, which are in dunks.js. A move is an entry here: the clip it plays, its timing, when it is
// open to a player and what it does to the shot, the defender and the ball. Times are seconds in the clip, except d, which is how long
// the move takes. A clip comes from assets/data/game.json, or from scripts/import-motion.js.
//
//   slot   moves in the same slot are alternatives, and the first one is what happens when no other fits
//   when   the situation it needs: a number is the least that will do, a pair is a range. The names are those in the slot's situation, below
//   odds   how likely the computer is to pick it, against the others that fit
//   ask    whether the user is calling for it
//   say    the announcer's line
//
// Situations. jumper: d metres to the hoop, con how well he is contested (0 to 1), mid his rating, back how far the stick points away
// from the hoop (-1 to 1), post 1 if his back is to it, fond how much he likes to
// make his own shot (-1 to 1), run his speed toward the hoop and cross his speed across it, spot 1 if he isn't dribbling, one how much his shot is a
// single motion (0 to 1). finish: d, con, near, speed toward the hoop, side radians round from straight in front of it, fin and jmp his ratings, big 1 for
// a forward or a center. change: near metres to a defender, speed, han his rating, sprint,
// toward how far he is pushing to the side the ball is on already (-1 to 1), still 1 if he isn't pushing anywhere. pause: near, han, speed. ready: the ball is back at the hand.
// room: metres the defender leaves for a setup bounce.
import { CATCH_PHASE, COMBOS, HANDLES } from './handles.js';
import { HEAVES } from './heaves.js';
import { tr } from '../i18n.js';
const far = d => d > 4.2 ? .08 : d > 2.6 ? .30 : .44;
// The euro step: [time, metres to the side], out over the first foot and back off the second, and when he pushes off. His feet are drawn to match, see DRAWN in redraw.js
export const EURO = { side: [[.06, 0], [.28, .28], [.42, .54], [.54, .64], [.64, .58], [.76, .34], [.88, .13], [1.02, 0]], back: .50 };
// A plain jump shot. rel the release, land and end; air is take-off, landing and the height of the jump in the clip.
// tempo scales the player’s shooting speed for the whole move, including the release meter.
// two and one run the arms' clock against the legs' for a two-motion and a one-motion shot
const SHOT = {
  slot: 'jumper', clip: 'shot', rel: .636, land: .97, end: 1.22, air: [.40, .97, .34],
  two: [[0, 0], [.22, .22], [.38, .42], [.54, .55], [.636, .636]], one: [[0, 0], [.20, .17], [.34, .255], [.46, .345], [.55, .47], [.60, .575], [.636, .636]]
};
export const MOVES = {
  // --------------------------------------------------------------- jump shots
  jumper: { ...SHOT, odds: 1 },
  // How this one and the five after the hook look is drawn in jumpers.js; what they do is here, with the same fields as the fadeaway
  onefoot: {
    tempo: .96, ...SHOT, end: 1.30, when: { d: [1.9, 6.4], mid: 78 }, ask: c => c.post && c.back > .5, odds: c => c.post ? .9 : c.con > .3 ? (c.con - .2) * 1.8 * (1 + .7 * (c.fond || 0)) : 0,
    drift: [1.35, .28, 1.0], guard: .76, block: .50, aim: .89, say: n => tr('Off one leg, {name}', { name: n })
  },
  // Falling away from the hoop: the captured shot from the waist up, with the drift, the lean and the legs drawn on.
  // drift: [metres a second, seconds from and to]. lean: [time, radians forward]. legs: [time, thigh and knee on the shooting side, then the
  // other]. guard: how much of the contest counts. block: how easily it is blocked. aim: what it costs in accuracy
  fade: {
    tempo: .94, ...SHOT, end: 1.30, when: { d: [1.9, 6.8], mid: 68 }, ask: c => c.back > .5, odds: c => (c.con > .3 ? (c.con - .15) * 1.6 : c.back > .4 ? .45 : .04) * (c.mid - 50) / 30 * (1 + .7 * (c.fond || 0)),
    drift: [1.55, .30, 1.0], lean: [[0, 0], [.20, .06], [.44, -.34], [.70, -.36], [.98, -.06], [1.2, 0]], legs: [[.36, 0, 0, 0, 0], [.60, .42, .34, .16, .06], [.76, .34, .26, .18, .08], [.94, .08, .10, .02, .06], [1.1, 0, 0, 0, 0]],
    guard: .80, block: .55, aim: .90, say: n => tr('Fadeaway by {name}', { name: n })
  },
  // Out of the post, side on to the hoop and over his head with one hand. touch: it is his finishing that counts, not his jump shot
  hook: {
    tempo: .89, slot: 'jumper', clip: 'shot', rel: .636, land: .97, end: 1.24, air: [.40, .97, .34], when: { post: 1, d: [1.2, 4.6] }, ask: c => c.back < .5, odds: c => c.d < 3.8 ? 4 : 1.4,
    lean: [[0, .10], [.30, .06], [.55, -.04], [1.0, 0]], legs: [[.34, 0, 0, 0, 0], [.56, .85, 1.25, .02, .06], [.72, .70, 1.0, .02, .06], [.94, .08, .12, 0, 0], [1.1, 0, 0, 0, 0]],
    touch: true, guard: .50, block: .40, say: n => tr('Hook shot by {name}', { name: n })
  },
  leaner: { ...SHOT, end: 1.26, when: { d: [1.9, 5.8], con: .25, run: -.5, post: [0, 0] }, ask: c => c.back < -.5, odds: c => (c.con - .1) * 2 + (c.run > 1 ? 1 : 0), drift: [-.85, .32, .95], guard: .84, block: .85, aim: .93, say: n => tr('{name} leans in and scores', { name: n }) },
  pullup: { ...SHOT, tempo: 1.06, when: { run: 1.9, post: [0, 0] }, ask: c => c.run > 1.9 && c.run > c.cross, odds: 5, say: n => tr('Pull-up jumper by {name}', { name: n }), three: n => tr('Pull-up three, {name}', { name: n }) },
  drift: { ...SHOT, end: 1.26, when: { cross: 2.1, post: [0, 0] }, ask: c => c.cross > 2.1, odds: 3 },
  over: { ...SHOT, when: { con: .35, post: [0, 0] }, ask: c => c.con > .5, odds: c => (c.con - .2) * 4, guard: .90, block: .75, aim: .96, say: n => tr('{name}, over the defender', { name: n }) },
  quick: { ...SHOT, tempo: 1.15, when: { d: 6.3, con: [0, .35], run: [-.8, .8], cross: [0, .8], spot: 1 }, ask: c => c.one > .5, odds: c => c.one * 2.4 },
  // Beyond his normal range the approach and distance decide for both the user and computer.
  heave: { ...SHOT, slot: 'heave', angle: 46, heave: HEAVES.heave, tempo: 1.07, drift: [-.62, .33, .97], odds: c => c.d < 16 ? 4 : 1 },
  runner: { ...SHOT, slot: 'heave', angle: 49, heave: HEAVES.runner, tempo: 1.10, when: { run: 1.8, d: [0, 17] }, odds: c => c.run > c.cross ? 10 : 1 },
  overhand: { ...SHOT, slot: 'heave', angle: 43, heave: HEAVES.overhand, drift: [-.94, .31, .96], odds: c => c.d < 14 ? 1 : c.d < 18 ? 4 : 10 },
  // --------------------------------------------------------------- on the way to the basket
  // start is how far into the clip he picks it up from d metres out. guard: how much of the contest counts. block: how easily it is
  // blocked, against others of its kind. knee: how high he drives it
  layup: { slot: 'finish', clip: 'layup', rel: .95, land: 1.36, end: 1.5, air: [.66, 1.36, .62], rate: 1.12, start: d => d > 4.2 ? .08 : d > 2.6 ? .30 : .52, guard: .85, odds: 2.4 },
  // The rest of this slot use the captured run-up and take-off, with everything above the hips and the legs in the air drawn: see layups.js.
  // aim: what it costs in accuracy, against a plain layup
  roll: { slot: 'finish', clip: 'layup', rel: .97, land: 1.36, end: 1.5, air: [.66, 1.36, .62], rate: 1.16, start: far, guard: .82, block: .95, when: { d: [1.9, 6], speed: 1.7, fin: 55 }, odds: c => c.con < .35 ? 2.2 : .8, say: n => tr('Finger roll by {name}', { name: n }) },
  stretch: { slot: 'finish', clip: 'layup', rel: .99, land: 1.36, end: 1.5, air: [.66, 1.36, .62], rate: 1.08, start: far, guard: .80, block: .85, aim: .99, when: { d: [2.5, 6], speed: 2.6, jmp: 55 }, odds: c => (c.jmp - 40) / 22, say: n => tr('{name} stretches out and lays it in', { name: n }) },
  scoop: { slot: 'finish', clip: 'layup', rel: .95, land: 1.36, end: 1.5, air: [.66, 1.36, .62], rate: 1.19, start: far, guard: .70, block: .65, aim: .96, when: { d: [1.9, 5.4], speed: 1.7, con: .22, fin: 60 }, odds: c => 1 + 3 * c.con, say: n => tr('{name} scoops it in', { name: n }) },
  reverse: { slot: 'finish', clip: 'layup', rel: 1.05, land: 1.36, end: 1.5, air: [.66, 1.36, .62], rate: 1.10, start: far, guard: .70, block: .60, aim: .96, when: { d: [1.7, 4.8], speed: 1.7, side: [.8, 1.75], fin: 60 }, odds: c => c.side > 1.1 ? 6 : 3, say: n => tr('Reverse layup by {name}', { name: n }) },
  clutch: { slot: 'finish', clip: 'layup', rel: 1.10, land: 1.36, end: 1.5, air: [.66, 1.36, .62], rate: 1.08, start: far, guard: .62, block: .60, aim: .93, when: { d: [2.3, 5.4], speed: 2, con: .32, fin: 68, jmp: 62 }, odds: c => 4 * c.con, say: n => tr('{name} hangs, and gets it to go', { name: n }) },
  power: { slot: 'finish', clip: 'shot', rel: .66, land: .965, end: 1.2, air: [.40, .97, .34], rate: 1.12, start: () => .04, guard: .78, block: 1, when: { d: [0, 2.1], speed: [-9, 2.4] }, odds: c => c.big ? 6 : 2.4, say: n => tr('{name} goes up strong', { name: n }) },
  euro: { clip: 'euro', rel: 1.31, land: 1.72, end: 1.86, air: [1.02, 1.72, .62], rate: 1.09, start: () => .06, guard: .58, when: { d: [1.7, 5.4] }, say: n => tr('Euro step by {name}', { name: n }) },
  float: { clip: 'layup', rel: .95, land: 1.36, end: 1.5, air: [.66, 1.36, .62], rate: 1.25, start: () => .42, guard: .30, block: .4, knee: .55, when: { d: [2.5, 5.6] }, say: n => tr('Floater by {name}', { name: n }) },
  // past a man who jumped at a fake in the post
  under: { clip: 'under', rel: .89, land: 1.31, end: 1.45, air: [.61, 1.31, .62], rate: 1.17, start: () => 0, guard: .60, block: .7, say: n => tr('Up and under by {name}', { name: n }) },
  // a miss tapped back in, see game/putbacks.js
  tip: { say: n => tr('{name} tips it in', { name: n }) },
  block: { clip: 'block', air: [.21, .73, .40] },
  // --------------------------------------------------------------- off the dribble
  // cost: energy. bite: how near a defender has to be, how likely he is to fall for it, and the least and most seconds it holds him.
  // steal: what the move does to a defender's chance of taking the ball, [times, plus]. kick: metres a second it adds. busy: the part of
  // it, from 0 to 1, when the ball is out of reach for a shot or a pass.
  // A clip here moves him from the hips up; his legs go on running. The others are drawn: see handles.js.
  // same: it ends in the hand it began in. late: seconds before he goes, instead of at once. plant: his feet are set until then
  cross: { slot: 'change', d: .58, cost: .05, bite: [1.9, .46, .32, .66], steal: [1, .16], kick: 2.6, late: .20, odds: 3 },
  legs: { slot: 'change', d: .72, cost: .05, bite: [1.9, .44, .30, .62], steal: [.7, 0], kick: 2.4, late: .50, plant: true, busy: [.25, .68], when: { han: 66, speed: [0, 1.4] }, ask: c => c.still && c.near < 2.6, odds: c => (c.near < 2.6 ? 2.4 : 1.2) * (c.han - 50) / 30 },
  inout: { slot: 'change', d: .74, cost: .05, bite: [2.1, .46, .28, .56], steal: [.9, .06], kick: 2.2, late: .34, same: true, when: { han: 66, speed: 1.2, toward: [-.35, 1] }, ask: c => c.toward > .35, odds: c => (c.near < 2.6 ? 2.4 : 1) * (c.han - 50) / 30 },
  double: { slot: 'change', d: .80, cost: .06, bite: [2.0, .54, .34, .70], steal: [1, .18], kick: 2.6, late: .56, same: true, when: { han: 74, speed: [0, 2.6], near: [0, 2.8], toward: [-.35, 1] }, ask: c => c.toward > .35, odds: c => 2.2 * (c.han - 60) / 30 },
  push: { slot: 'change', d: .90, cost: .06, bite: [2.1, .52, .32, .68], steal: [1, .14], kick: 2.4, late: .46, busy: [.22, .80], when: { han: 80, speed: 1.4, near: [0, 2.8], toward: [-1, .35] }, ask: c => c.sprint && c.toward < -.35, odds: c => 1.6 * (c.han - 65) / 30 },
  behind: { slot: 'change', clip: 'behind', d: .70, cost: .05, bite: [1.9, .42, .30, .62], steal: [.6, 0], kick: 1.7, busy: [.08, .74], when: { han: 70, speed: .8 }, ask: c => c.sprint, odds: c => (c.near < 2.2 ? 2 : .8) * (c.han - 55) / 30 },
  switch: { d: .66, steal: [1, .16] },
  stepback: { d: .36, cost: .06, bite: [2.0, .62, .26, .58], steal: [.5, 0], say: n => tr('Stepback by {name}', { name: n }), three: n => tr('Stepback three, {name}', { name: n }) },
  spin: { d: .56, cost: .07, bite: [1.7, .50, .24, .52], steal: [.55, 0] },
  // half a turn past the man on his back, see game/post.js
  drop: { d: .46, cost: .06, bite: [1.6, .56, .35, .65], steal: [.6, 0], kick: 3.1 },
  hesitate: { slot: 'pause', d: .56, cost: .05, bite: [2.3, .56, .24, .50], odds: 2 },
  hang: { slot: 'pause', d: .60, cost: .05, bite: [2.4, .60, .28, .56], when: { han: 68 }, odds: c => (c.han - 50) / 20 }
};
// A combination borrows the effect of one move. Only the final push
// wrong-foots a defender. There is no extra burst for a setup bounce.
const combinations = {};
for (const [key, { parent, han, speed, d, late, same }] of Object.entries(COMBOS)) {
  const base = MOVES[parent], H = HANDLES[key], split = H.feet?.stag > .5;
  const when = { ...base.when, han, speed: [typeof base.when?.speed === 'number' ? base.when.speed : base.slot === 'pause' ? 1.5 : 0, speed] };
  // The computer needs a defender to sell the double to. A player
  // can also call for one deliberately on an empty practice court.
  if (parent === 'double') delete when.near;
  const plant = split || speed <= 2;
  const move = MOVES[key] = { ...base, when, same, d, late, plant, cost: base.cost + .01 * (H.floor.length - 1) };
  if (split) {
    const i = H.touch.findIndex(t => t[0] === 1);
    move.busy = [(H.touch[i - 1].at(-1)[0] - .09) / d, (H.touch[i][1][0] + .08) / d];
  }
  (combinations[parent] ??= []).push(key);
}
const PLAIN = { shot: 'jumper', layup: 'layup', block: 'block' };
// the entry behind what a player is doing
export const moveOf = a => MOVES[a.kind] || MOVES[PLAIN[a.name]];
export const suits = (m, c) => Object.entries(m.when || {}).every(([k, w]) => Array.isArray(w) ? c[k] >= w[0] && c[k] <= w[1] : c[k] >= w);
// One roll: whatever in a table suits the moment, as often as its odds say, or the first in it if nothing does
export function oneOf(T, c, r) { const l = Object.keys(T).map(k => [k, suits(T[k], c) ? T[k].odds(c) : 0]); let u = r() * l.reduce((n, [, v]) => n + v, 0); for (const [k, v] of l) if (v > 0 && (u -= v) < 0) return k; return l[0][0]; }
const originals = Object.keys(MOVES).filter(k => !COMBOS[k]);
const open = (slot, c) => originals.filter(k => MOVES[k].slot === slot && suits(MOVES[k], c));
// Leave the short move available in traffic. The same fraction of a
// roll chooses among the longer variations, so growing a family does
// not make that family more common.
function variation(key, c, fraction) {
  if (!combinations[key] || (c.room ?? c.near) < (MOVES[key].slot === 'pause' ? 1.1 : 1.45)) return key;
  const options = combinations[key].filter(k => suits(MOVES[k], c));
  return options[Math.floor(fraction * options.length)] || key;
}
// Time Move to a rising dribble. Keep the normal controls on the way
// down and the sprinting behind-the-back change at any phase.
export function offBounce(key, c, phase) {
  if (!(phase >= CATCH_PHASE && phase < 1) || key === 'behind') return key;
  if (MOVES[key].slot === 'change') {
    if (c.near < 1.45) return key;
    if (c.still && c.speed <= 1.4 && c.han >= 70) key = 'legs';
    if (c.toward > .35 && c.speed < 1.2 && c.han >= 74) key = 'double';
  }
  return variation(key, c, (phase - CATCH_PHASE) / (1 - CATCH_PHASE));
}
// the computer's pick from a slot. No roll when there is nothing to choose between
export function chooseMove(slot, c, r) {
  const l = open(slot, c), w = l.map(k => { const o = MOVES[k].odds; return typeof o === 'function' ? o(c) : o; }), t = w.reduce((a, b) => a + b, 0); if (l.length < 2) return l[0];
  let x = r() * t;
  for (let i = 0; i < l.length; i++) {
    if (x <= w[i]) {
      const key = l[i];
      if (combinations[key] && c.ready !== false && x > .55 * w[i]) return variation(key, c, (x / w[i] - .55) / .45);
      return key;
    }
    x -= w[i];
  }
  return l[0];
}
// the user's: what he asks for, if it is open to him
export const askedMove = (slot, c) => open(slot, c).find(k => MOVES[k].ask && MOVES[k].ask(c)) || open(slot, c)[0];
