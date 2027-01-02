// Animation viewer takes for individual players and pairs.
// The poses come out of the game itself: a take is a real game of one with a script for its player, so what it shows is what a game shows.
// Plain maths, no page and no three.js.
import { TEAMS } from '../game/league.js';
import { sm } from '../math.js';
import { tr } from '../i18n.js';
import { Game } from '../game/game.js';
import { CT, GRAVITY } from '../game/court.js';
import { clearBall } from '../animation/trunk.js';
import { DUNKS, HANGS } from '../animation/dunks.js';
import { ENDS, KICKS } from '../animation/jumpers.js';
import { COMBOS } from '../animation/handles.js';
import { MOVES } from '../animation/moves.js';
import { PASSES, CATCHES } from '../animation/passes.js';
import { CONTESTS, HANDS_UP } from '../animation/contests.js';
import { BOARDS, WAITING } from '../animation/boards.js';
import { REACHES } from '../animation/steals.js';
import { DIVES, FALLS } from '../animation/dives.js';
import { HOLDS } from '../animation/holds.js';
import { CELEBRATIONS, ON_RIM } from '../animation/celebrations.js';
import { STANDS, TRICKS, LONG } from '../animation/idles.js';
export const STEP = 1 / 60; // seconds between two frames of a take
const LONGEST = 12; // seconds: a take that is not over by then is stopped
const FAR = 90; // where the others are put, out of everybody's way
/* A take is made of
   id, group, name: name is what the list says
   ball: he has one, or there is one about
   loop: it goes round and round: [the fewest seconds of it, the most]. The rest run once, from start to finish
   lead: seconds played before the first frame, so that a run is under way or a stance taken up
   play(S): sets the stage S (see Take, below) and says what happens when */
const take = (group, id, name, more, play) => ({ group, id, name, ball: false, loop: null, lead: .5, ...more, play });
const title = s => s.replace(/([a-z])(\d)/g, '$1 $2').replace(/^./, c => c.toUpperCase());
const all = (table, names) => Object.keys(table).map(k => [k, names[k] || title(k)]); // what has no name here goes by its key, so nothing new is ever left out
// --------------------------------------------------------------- on the move
const gait = (id, name, speed, way = [0, 1], more = {}) => take('Moving', id, name, { loop: [1, more.most || 3.2], lead: 1 }, S => { S.sty(more.sty || {}); S.context(more.context || 'wait'); S.run(way, typeof speed === 'function' ? speed(S.p) : speed, [way[0] * -4.5, more.from ?? -3.5], more.face); });
// running at so many metres a second, and then another way
const turning = (id, name, speed, to, { way = [0, 1], from = [0, -3], face = null } = {}) => take('Moving', id, name, { lead: 1 }, S => { const g = S.left ? -1 : 1; S.context('wait'); S.run([way[0] * g, way[1]], speed, [from[0] * g, from[1]], face); if (!speed) S.halt(); S.after(.5, () => { S.want.x = to[0] * g; S.want.z = to[1]; S.speed = Math.max(speed, 4.4); }); S.after(1.5, () => S.over()); });
// A stationary passer on the wing. Let the normal movement code find the
// plant, turn and stop from the runner's successive changes of direction.
const route = (id, name, start, changes) => take('Moving', id, name, { lead: .45 }, S => {
  const g = S.left ? -1 : 1;
  S.context('offReady');
  S.run([g * start[0], start[1]], 4.6, [-2 * g, -3]);
  S.away(5 * g, 1.45, 6);
  for (const [t, x, z] of changes) S.after(t, () => Object.assign(S.want, { x: g * x, z }));
  S.after(1.05, () => S.halt());
  S.after(1.88, () => S.over());
});
const MOVING = [
  gait('stroll', 'Stroll', 1.1, [0, 1], { context: 'dead' }), gait('walk', 'Walk', 1.4), gait('walk2', 'Walk, second style', 1.4, [0, 1], { sty: { walk2: 1 } }),
  gait('jog', 'Jog', 3.1), gait('jog2', 'Jog, second style', 3.1, [0, 1], { sty: { jog2: 1 } }), gait('sprint', 'Sprint', p => p.a.spd, [0, 1], { from: -11, most: 1.9 }),
  route('cut-backdoor', () => tr('Backdoor cut'), [.8, -.6], [[.33, -.28, .96]]),
  route('cut-v', () => tr('V-cut to the wing'), [0, 1], [[.38, .8, -.6]]),
  route('cut-curl', () => tr('Curl around a screen'), [1, 0], [[.22, .6, .8], [.45, 0, 1], [.67, -.8, .6]]),
  route('relocate', () => tr('Relocate for the return pass'), [0, 1], [[.22, 1, 0], [.82, .8, .6]]),
  gait('back', 'Backpedal', 2.8, [0, -1], { from: 6, face: [0, FAR] }), gait('left', 'Shuffle to his left', 2.8, [1, 0], { face: [0, FAR] }), gait('right', 'Shuffle to his right', 2.8, [-1, 0], { face: [0, FAR] }),
  take('Moving', 'turn', 'Turn round on the spot', {}, S => { S.context('wait'); S.after(.2, () => { S.want.face = [S.p.x, S.p.z - 5]; }); S.after(1.6, () => S.over()); }),
  take('Moving', 'stop', 'Sprint and stop', { lead: 1 }, S => { S.context('wait'); S.run([0, 1], S.p.a.spd, [0, -9]); S.after(.5, () => S.halt()); S.after(1.7, () => S.over()); }),
  turning('start', 'Set off', 0, [0, 1], { from: [0, -4] }), turning('cut', 'Cut to the side', 4.6, [1, 0]), turning('cut-sharp', 'Cut back at an angle', 4.2, [.8, -.6]), turning('about', 'Turn and run back', 3.4, [0, -1]), turning('slide-back', 'Shuffle one way, then the other', 3, [-1, 0], { way: [1, 0], from: [-1, 0], face: [0, FAR] })
];
// --------------------------------------------------------------- with a live dribble
const dribble = (id, name, speed, more = {}) => take('Dribbling', id, name, { ball: true, loop: [1, more.most || 3.2], lead: 1.2 }, S => { S.drib(); if (more.guarded) S.foe(0, 1.7); if (speed) S.run([0, 1], typeof speed === 'function' ? speed(S.p) : speed, [0, more.from ?? -3.5]); });
// a move from the table, on the run at so many metres a second, with somebody in front of him if it is meant to beat a man
const beat = (id, name, speed, go, more = {}) => take('Dribbling', id, name, { ball: true, lead: 1 }, S => { S.drib(); if (more.guarded) S.foe(0, 1.6); if (speed) S.run([0, 1], speed, [0, 0]); S.after(.45, () => go(S)); S.after(.45 + (more.last || 1.2), () => S.over()); });
const change = (S, k) => S.G.moves.cross(S.p, k);
// Give the late push the same direction as the stick. The normal movement
// and dribble clocks decide when he can make the next move.
const crossDrive = (id, name, pause) => take('Dribbling', id, name, { ball: true, lead: 1 }, S => {
  S.drib(); S.run([0, 1], pause ? 3.6 : 2.5, [0, -6]);
  const drive = () => {
    Object.assign(S.want, { x: S.left ? -.6 : .6, z: .8 });
    S.G.controls.stick = { ...S.want };
    change(S, 'cross');
    S.after(MOVES.cross.late, () => { S.speed = 5.4; });
    S.after(1.32, () => S.over());
  };
  S.after(.4, () => {
    if (!pause) return drive();
    S.G.moves.hesitate(S.p, 'hesitate');
    S.when(() => !S.p.hs, drive);
  });
});
const DRIBBLING = [
  dribble('drib', 'Dribble', 0), dribble('drib-guarded', 'Dribble, guarded', 0, { guarded: true }), dribble('drib-walk', 'Dribble at a walk', 1.5), dribble('drib-jog', 'Dribble at a jog', 3.4), dribble('drib-sprint', 'Dribble at a sprint', p => p.a.spd * .9, { from: -11, most: 2 }),
  crossDrive('cross-drive', () => tr('Crossover into a drive'), false),
  crossDrive('hesitate-cross', () => tr('Hesitation into a crossover and drive'), true),
  beat('cross', 'Crossover', 0, S => change(S, 'cross'), { guarded: true }), beat('cross-run', 'Crossover on the run', 3.4, S => change(S, 'cross')), beat('behind', 'Behind the back', 3, S => change(S, 'behind')),
  beat('switch', 'Change of hands', 0, S => { const { p } = S; p.cr = { t: 0, d: MOVES.switch.d, a: p.sd, b: -p.sd, k: 'switch' }; }), beat('spin', 'Spin move', 3.6, S => S.G.moves.spin(S.p)),
  beat('legs', 'Between the legs', 0, S => change(S, 'legs'), { guarded: true }), beat('inout', 'In and out', 3.4, S => change(S, 'inout')), beat('double', 'Double crossover', 0, S => change(S, 'double'), { guarded: true }), beat('double-run', 'Double crossover on the run', 3, S => change(S, 'double')),
  ...Object.entries(COMBOS).map(([k, { name, d, speed }]) => {
    const m = MOVES[k], pause = m.slot === 'pause';
    return beat(k, name, pause ? 3.5 : m.plant ? 0 : Math.min(speed, 2.5),
      S => pause ? S.G.moves.hesitate(S.p, k) : change(S, k), { last: d + .42 });
  }),
  beat('push', 'Push and pull', 3, S => change(S, 'push')), beat('hesitate', 'Hesitation', 4.6, S => S.G.moves.hesitate(S.p, 'hesitate')), beat('hang', 'Hesitation, ball hung high', 4.6, S => S.G.moves.hesitate(S.p, 'hang')), beat('stepback', 'Stepback', 2.4, S => { S.G.moves.stepback(S.p); S.halt(); })
];
// --------------------------------------------------------------- jump shots
const shot = (id, name, d, go, more = {}) => take('Shots', id, name, { ball: true, ...more }, S => { S.at(0, CT.HZ - d); S.scores(); go(S); });
// one kind of jump shot, or the one that fits. form: a way of shooting that isn't his own
const shoots = (S, kind, form) => { const { G, p } = S; if (kind) G.shooting.pick = () => kind; if (form) p.pl = { ...p.pl, form: { ...p.pl.form, ...form } }; G.shooting.shoot(p); };
const contested = (S, c = .5) => { S.G.defense.contest = () => ({ c, who: null }); };
const SHOTS = [
  shot('jumper', 'Jump shot', 5.6, S => { S.after(.4, () => shoots(S, 'jumper')); S.lands(.8); }), shot('three', 'Three-pointer', 7.6, S => { S.after(.4, () => shoots(S, 'jumper')); S.lands(1); }),
  shot('runner', () => tr('Running one-leg heave'), 13, S => {
    S.drive(4.6, 13);
    S.after(.5, () => { shoots(S, 'runner'); S.halt(); }); S.lands(.8);
  }, { lead: .4 }),
  shot('heave', () => tr('Two-handed heave'), 14, S => { S.after(.4, () => shoots(S, 'heave')); S.lands(.8); }),
  shot('overhand', () => tr('Long overhand toss'), 16.4, S => { S.after(.4, () => shoots(S, 'overhand')); S.lands(.8); }),
  shot('pullup', 'Pull-up off the dribble', 7.4, S => { S.drib(); S.run([0, 1], 3.2, [0, CT.HZ - 10]); S.after(.5, () => { shoots(S, 'pullup'); S.halt(); }); S.lands(.8); }, { lead: .8 }), shot('fade', 'Fadeaway', 4.6, S => { S.after(.4, () => shoots(S, 'fade')); S.lands(.8); }),
  shot('drift', 'Drifting to the side', 5.6, S => { S.drib(); S.run([1, 0], 2.8, [-1.6, CT.HZ - 5.6], [0, CT.HZ]); S.after(.5, () => { shoots(S, 'drift'); S.halt(); }); S.lands(.8); }, { lead: .8 }), shot('leaner', 'Leaning in on his man', 4.4, S => { contested(S); S.after(.4, () => shoots(S, 'leaner')); S.lands(.8); }),
  shot('onefoot', 'Fadeaway off one foot', 4.8, S => { S.after(.4, () => shoots(S, 'onefoot')); S.lands(.8); }), shot('over', 'Over a hand in his face', 5.6, S => { contested(S); S.after(.4, () => shoots(S, 'over')); S.lands(.8); }), shot('quick', 'Quick shot, hardly off the floor', 7.6, S => { S.after(.4, () => shoots(S, 'quick')); S.lands(1); }),
  shot('hook', 'Hook shot', 3, S => { S.drib(); S.G.post.start(S.p); S.want.z = .4; contested(S); S.after(.9, () => shoots(S, 'hook')); S.lands(.8); }, { lead: .8 }),
  shot('hesitate-pullup', () => tr('Hesitation into a pull-up'), 6, S => {
    S.drib(); S.run([0, 1], 3.6, [0, CT.HZ - 11]);
    S.after(.35, () => S.G.moves.hesitate(S.p, 'hesitate'));
    S.after(.35 + MOVES.hesitate.d + .08, () => { shoots(S, 'pullup'); S.halt(); });
    S.lands(.8);
  }, { lead: .8 }),
  shot('stepback-shot', 'Stepback jump shot', 6, S => { S.drib(); S.run([0, 1], 2.4, [0, CT.HZ - 8]); S.after(.4, () => { S.G.moves.stepback(S.p); S.halt(); }); S.after(.4 + MOVES.stepback.d, () => shoots(S)); S.lands(.8); }, { lead: .8 }),
  shot('pump', 'Pump fake', 5.6, S => { S.after(.4, () => { shoots(S); S.G.fakes.start(S.p); }); S.lands(.7); }),
  shot('free', 'Free throw', 4.5, S => { const { G, p } = S; G.freeThrows.cur = { p, n: 1, i: 0, t: 0, gone: 0 }; G.phase = 'ft'; S.after(.5, () => { G.rnd = () => .01; G.freeThrows.shoot(p); }); S.lands(1.5); })
];
// --------------------------------------------------------------- what is a player's own in a jump shot
const form = (id, name, f) => ({ ...shot(id, name, 5.6, S => { S.after(.4, () => shoots(S, 'jumper', f)); S.lands(.8); }), group: 'Shooting form' });
const IN_AIR = { still: 'nearly still', long: 'straight, toes down', tuck: 'tucked behind', heels: 'heels kicked up', back: 'one foot back', sweep: 'swept forward', split: 'one ahead, one behind', knee: 'one knee up' }, AFTER = { guide: 'free hand close by', wide: 'free hand out wide', high: 'both arms stay up', snap: 'hand comes straight down' };
const FORM = [...all(KICKS, IN_AIR).map(([k, name]) => form('legs-' + k, `Legs: ${name}`, { kick: k, amt: 1 })), ...ENDS.map(k => form('end-' + k, `Follow-through: ${AFTER[k]}`, { end: k })), form('set-back', 'Ball taken back over his head', { back: 1, one: .1 }), form('turned', 'Shooting shoulder ahead', { turn: .40 })];
// --------------------------------------------------------------- layups
const layup = (id, name, d, go, more = {}) => take('Layups', id, name, { ball: true, lead: 1, ...more }, S => { S.scores(); S.drive(more.speed || 4.6, d, more.x || 0); S.near(d, () => { S.G.shooting.layup(S.p, go(S)); S.halt(); }); S.lands(1); });
// Stage the help defender's angle and closing speed. Use the same
// contact, release, loose ball and fall as a live possession.
const driveMiss = (id, name, kind, d, angle, pressure, close = 0) =>
  take('Layups', id, name, { ball: true, lead: .7, paired: !!pressure }, S => {
    const { G, p } = S, sign = S.left ? -1 : 1;
    S.drive(kind === 'power' ? 2 : 5.4, d, angle);
    S.clear = true;
    const e = pressure && opponent(S, 0, 0);
    let a, hit;
    S.near(d, () => {
      G.shooting.layup(p, { k: kind });
      a = p.act;
      a.make = false;
      S.halt();
    });
    if (e) {
      const move = G.movement.step.bind(G.movement);
      G.arms.pick = { kind: 'tall' };
      e.a = { ...e.a, def: 95 };
      const x = sign * pressure, z = Math.sqrt(1 - x * x);
      G.movement.step = (q, dt) => {
        if (q !== e) return move(q, dt);
        if (!a) {
          e.x = .55 * x; e.z = CT.HZ - .6;
        } else if (!hit) {
          const left = (a.rel - a.t) / a.rate;
          const stand = .56 + close * Math.min(.25, left - .065);
          const set = sm(0, .20, (a.t - a.t0) / a.rate);
          e.x = .55 * x + set * (a.ex + x * (stand - .55));
          e.z = CT.HZ - .6 + set * (a.ez + z * stand - .065 * (a.ez - a.z) * a.rate / (a.rel - a.t0) - CT.HZ + .6);
          e.vx = left < .315 ? -close * x : 0;
          e.vz = left < .315 ? -close * z : 0;
          const dx = e.x - p.x, dz = e.z - p.z, gap = Math.hypot(dx, dz);
          if (gap < .60) {
            G.contact.meet(p, e, dx / gap, dz / gap);
            if (a.body) hit = { x: e.x, z: e.z, t: S.t };
          }
        } else {
          const t = Math.min(1, (S.t - hit.t) / .38);
          const step = t * (2 - t), px = e.x, pz = e.z;
          e.x = hit.x + Math.sign(x) * step * .58;
          e.z = hit.z + .62 * step;
          e.vx = (e.x - px) / dt; e.vz = (e.z - pz) / dt;
        }
        e.yaw = Math.atan2(p.x - e.x, p.z - e.z);
      };
    }
    S.after(2.9, () => S.over());
  });
const LAYUPS = [
  driveMiss('runner-long', 'Carry a missed finger roll under the rim', 'roll', 3.7, .74),
  driveMiss('stop-short', 'Land on two feet after a power layup', 'power', 1.85, .2),
  driveMiss('glance', 'Brush a defender and miss wide', 'scoop', 3.6, 0, .82),
  driveMiss('jammed', 'Absorb a bump and come up short', 'clutch', 3.45, 0, .32),
  driveMiss('off-hip', 'Lose the ball and slide on the hip', 'stretch', 3.72, 0, .30, 1.75),
  driveMiss('off-back', 'Lose the finish on a hard collision', 'roll', 3.84, 0, -.22, 2.8),
  layup('layup', 'Layup', 3.2, () => null), layup('layup-side', 'Layup from the side', 3.4, () => null, { x: 1 }), layup('euro', 'Euro step', 3.7, S => ({ k: 'euro', side: S.left ? 1 : -1, fr: null })), layup('float', 'Floater', 4.2, () => ({ k: 'float' })), take('Layups', 'under', 'Up and under', { ball: true }, S => { const { G, p } = S; S.at(0, CT.HZ - 2.7); S.scores(); S.after(.3, () => { shoots(S, 'jumper'); G.fakes.start(p); S.when(() => !p.act, () => { G.shooting.layup(p, { k: 'under' }); S.lands(1); }); }); }),
  layup('roll', 'Finger roll', 3.6, () => ({ k: 'roll' })), layup('stretch', 'Stretched out, one hand high', 3.8, () => ({ k: 'stretch' }), { speed: 5.2 }), layup('scoop', 'Scoop round a blocker', 3.4, () => ({ k: 'scoop' })), layup('reverse', 'Reverse layup', 3, () => ({ k: 'reverse' }), { x: 2.4 }),
  layup('clutch', 'Double clutch layup', 3.8, () => ({ k: 'clutch' })), layup('power', 'Power layup off two feet', 1.8, () => ({ k: 'power' }), { speed: 2 })
];
// --------------------------------------------------------------- dunks: every one in the table
const NAMES = {
  backswing: 'Wide tomahawk, free hand up', hatchet: 'Short tomahawk by the ear', punch: 'Straight punch, knee up', chin: 'Two hands from the chin',
  stretch: 'Two hands, straight out front', highPull: 'Two hands, pull behind the head', spinTwo: '360, two hands by the ear', spinClutch: '360 double clutch',
  spinHawk: '360 tomahawk', spinMillTwo: '360 two-handed windmill', switchHigh: 'Switch hands overhead', switchLow: 'Switch hands on the double clutch',
  spinBetween: '360 between the legs', reverseBetween: 'Reverse between the legs', reverseScoop: 'Reverse scoop', reverseStatue: 'Reverse Statue of Liberty',
  reverseClutch: 'One-handed double clutch reverse', reverseSwing: 'Two-handed reverse from the hip', reverseMill: 'Two-handed reverse windmill',
  sideMill: 'Windmill out to the side', halfMill: 'Half windmill', rockTwo: 'Two-handed cradle', hook: 'Hook over the shoulder', salute: 'Statue of Liberty, free hand up',
  glideTwo: 'Long glide, two hands', pendulum: 'Pendulum scoop', standArch: 'Two-handed tomahawk, standing', standPump: 'Double clutch, standing',
  standHook: 'Hook, standing', standReverseOne: 'One-handed reverse, standing', alleyWide: 'Alley-oop, wide catch', alleyReach: 'Alley-oop, two hands out front',
  alleyArch: 'Alley-oop, two-handed tomahawk', alleyReverseOne: 'One-handed reverse alley-oop', putbackReach: 'Putback, reach out with one hand',
  putbackArch: 'Putback, two-handed tomahawk', glassTwo: 'Off the backboard, two hands', glassHawk: 'Tomahawk off the backboard', glassReverse: 'Reverse off the backboard',
  one: 'One hand', scoop: 'Underhand scoop', clutch1: 'One-handed double clutch', two: 'Two hands', reverse: 'Reverse, two hands', double: 'Double clutch', spin360: '360', cradle: 'Rock the cradle', reverse1: 'Reverse, one hand', between: 'Between the legs', glass: 'Off the backboard', alley: 'Alley-oop, one hand', alley2: 'Alley-oop, two hands', putback: 'Putback, one hand', putback2: 'Putback, two hands', putback3: 'Putback tomahawk', putback4: 'Putback, two hands and a knee up', statue: 'Statue of Liberty', mill360: '360 windmill', pump: 'Double clutch reverse', stand: 'Power dunk, standing', knee: 'Over the top, one knee up', arch: 'Two hands from behind his head', side: 'Swung over from the side', fly: 'Long glide, legs apart', mill2: 'Two-handed windmill', alley3: 'Alley-oop tomahawk', alleyrev: 'Alley-oop in reverse', stand1: 'One hand, standing', standrev: 'Reverse, standing' };
for (const [key, { finish }] of Object.entries(DUNKS)) {
  if (!finish) continue;
  const name = finish === 'arch' ? 'Two-handed tomahawk' : NAMES[finish] || title(finish);
  NAMES[key] = 'Off two feet · ' + name;
}
const dunk = (id, name, style, hang, miss) => take('Dunks', id, name, { ball: true, lead: 1 }, S => {
  const { G, p } = S, D = DUNKS[style];
  S.clear = true;
  G.shooting.onTarget = () => {
    if (!miss) return true;
    // Start the fixed rolls at the downswing, after the dribble and gather.
    const rolls = [miss.side, miss.depth, .6, miss.landing];
    G.rnd = () => rolls.shift() ?? .5;
    return false;
  };
  G.o.dunk = style; if (hang) { G.controls.held = true; S.when(() => p.act && p.act.dunk, () => { p.act.hung = hang; if (!G.antics.rim) p.act.rim = null; }); } S.lands(.9);
  if (D.base === 'shot') { S.at(0, CT.HZ - 1.5); S.after(.4, () => G.dunks.start(p, true)); return; }
  if (!D.lob) { S.drive(5.2, 3.5); S.near(3.5, () => { G.dunks.start(p, false); S.halt(); }); return; }
  S.drive(4.6, 3.3, 0, false); S.lose(); S.near(3.3, () => { if (style.startsWith('putback')) S.miss(style); else S.lob(style); S.halt(); });
});
const DUNKING = [
  dunk('miss-feet', 'Missed dunk, stays on his feet', 'one', null, { side: .87, depth: .18, landing: .8 }),
  dunk('miss-seat', 'Missed dunk, slides into a sitting position', 'two', null, { side: .08, depth: .66, landing: .2 }),
  dunk('miss-flat', 'Missed dunk, falls on his back', 'tomahawk', null, { side: .54, depth: .86, landing: .05 }),
  ...all(DUNKS, NAMES).map(([k, n]) => dunk('dunk-' + k, n, k)), dunk('hang-one', 'One-handed dunk, two-handed hang', 'one', 'still'), dunk('hang-two', 'Two hands, hanging on the rim', 'two', 'still'),
  ...all(HANGS, { tuck: 'Hanging, heels tucked up', swing: 'Hanging, legs swung up in front', kick: 'Hanging, one leg thrown up', bow: 'Hanging, feet out behind him' }).filter(([k]) => k !== 'still').map(([k, n]) => dunk('hang-' + k, n, k === 'kick' ? 'one' : 'two', k)),
  ...Object.keys(ON_RIM).map(k => { const t = dunk('rim-' + k, ON_RIM[k].name, ON_RIM[k].two ? 'two' : 'one', 'still'); return { ...t, play: S => { S.G.antics.rim = k; t.play(S); } }; })];
// --------------------------------------------------------------- with his back to the basket
const POSTING = [
  { ...shot('post-fade', () => tr('Turnaround fadeaway'), 4.6, S => {
    S.drib(); S.G.post.start(S.p); S.want.z = .35;
    S.after(.55, () => { shoots(S, 'fade'); S.halt(); });
    S.lands(.8);
  }, { lead: 1 }), group: 'Post' },
  take('Post', 'post', 'Backing him down', { ball: true, loop: [1.2, 3], lead: 1 }, S => { const { G, p } = S; S.at(0, CT.HZ - 6.2); S.drib(); S.foe(0, 1); G.post.start(p); S.want.z = 1; }),
  ...[['drop-in', 'Drop step across', 1], ['drop-out', 'Drop step the other way', -1]].map(([id, name, g]) => take('Post', id, name, { ball: true, lead: 1 }, S => { const { G, p } = S; S.at(0, CT.HZ - 4.6); S.drib(); G.post.start(p); S.want.z = .35; S.after(.5, () => G.post.drop(p, S.left ? -g : g)); S.after(1.9, () => S.over()); }))
];
// --------------------------------------------------------------- the ball in his hands
const hold = (id, name, pose, more = {}) => take('Handling the ball', id, name, { ball: true, loop: [1.5, 3.5], lead: 1.5 }, S => { S.context(more.context || 'openHold'); S.pose(more.base || 'ready', pose); });
const plays = (group, id, name, n, more = {}) => take(group, id, name, { ball: !!more.ball, lead: 1 }, S => { const { G, p } = S; S.free(); if (more.at) S.foe(S.left ? more.at[0] : -more.at[0], more.at[1]); S.context(more.context || (more.ball ? 'openHold' : 'offIdle')); S.pose(more.ball ? 'ready' : 'idle', more.pose || 'low'); let len = 0; S.after(.25, () => { G.acting.begin(p, n + (more.sided && S.left ? '~' : ''), more.len); if (p.A.g) p.A.g.side = S.left ? 0 : 1; len = p.A.g ? p.A.g.len : 0; }); S.after(.3, () => S.after(len + .4, () => S.over())); });
const HANDLING = [
  hold('hold', 'Hold it low', 'low'), hold('hold-chest', 'Hold it at the chest', 'chest'), take('Handling the ball', 'hold-hip', 'Hold it on one hip', { ball: true, loop: [1.5, 3.5], lead: 1.5 }, S => { S.context('openHold'); S.pose('ready', S.left ? 'hip' : 'hip~'); }), take('Handling the ball', 'threat', 'Triple threat', { ball: true, loop: [1.5, 3.5], lead: 1.5 }, S => { S.foe(0, 1.6); S.pose('ready', S.left ? 'triple' : 'triple~'); }),
  ...[['fake', 'Ball fake'], ['fake2', 'Ball fake, second style'], ['jab', 'Jab step']].map(([n, name]) => plays('Handling the ball', n, name, n, { ball: true, sided: true, context: 'guardHold', pose: 'triple' })), plays('Handling the ball', 'sweep', 'Rip through', 'sweep', { ball: true, context: 'guardHold', pose: 'triple' }), plays('Handling the ball', 'pivot', 'Pivot', 'pivot', { ball: true, sided: true, context: 'guardHold', pose: 'triple' }),
  plays('Handling the ball', 'twirl', 'Turn it over in his hands', 'twirl', { ball: true }), plays('Handling the ball', 'toss', 'Toss it to himself', 'toss', { ball: true })
];
// --------------------------------------------------------------- passes and catches: every one in the tables
// where his man is, to one side and in front of him, how fast he comes with a dribble, and where the man in his way stands
const TO = { chest: [0, 7], bounce: [0, 5.5], over: [0, 8.5], push: [0, 7, 3], wrap: [0, 4.5, 0, [.35, .85]], baseball: [0, 17], behind: [4.4, 2.2, 3], blind: [4, 4], hook: [5, 2.6, 0, [.8, .45]], dump: [.4, 2.6, 2] };
const throwing = k => take('Passes and catches', 'pass-' + k, PASSES[k].name, { ball: true, lead: 1 }, S => {
  const { G, p } = S, [l, f, v, e] = TO[k] || TO.chest, g = S.left ? -1 : 1; G.passing.pick = k; if (k === 'baseball') S.at(0, -8); if (v) { S.drib(); S.run([0, 1], v, [0, -v * 1.4]); } if (e) S.foe(e[0] * g, e[1]);
  S.after(.4, () => { p.sd = S.left ? 1 : -1; G.passing.pass(p, S.mate(l * g, f)); }); S.after(1.6, () => S.over());
});
// how far to his left it comes, and how much higher than his chest
const AT = { chest: [0, 0], low: [0, 0], high: [0, .58], wide: [.31, 0], one: [.38, .2], ready: [0, .05] };
const receive = (S, k, then) => {
  const { G, p } = S, [l, u] = AT[k] || AT.chest, q = S.mate(0, 7.5);
  S.context('offReady'); p.A.seed = k === 'one' ? .6 : .3; S.lose();
  S.after(.3, () => {
    delete G.flight.step; S.hidden = false;
    S.loose({ x: q.x, y: 1.35, z: q.z - .5 });
    G.passing.wild = () => [S.left ? l : -l, u];
    G.passing.ready = () => k === 'ready';
    G.passing.toHands(q, p, { d: 7, kind: k === 'low' ? 'bounce' : 'chest' });
  });
  S.when(() => G.ball.own === p, then);
};
const taking = k => take('Passes and catches', 'catch-' + k, CATCHES[k].name, { ball: true, lead: 1 }, S => {
  receive(S, k, () => S.after(.9, () => S.over()));
});
// Receive on the move, put the ball down and gather off the first bounce.
const inStride = (id, name, pullUp) => take('Passes and catches', id, name, { ball: true, lead: .55 }, S => {
  const { G, p } = S;
  S.run([0, 1], 2.25, [0, CT.HZ - 11]);
  S.scores();
  receive(S, 'chest', () => {
    S.after(.08, () => {
      G.moves.putDown(p);
      S.speed = 4.3;
      S.context('openDrib');
      if (!pullUp) Object.assign(S.want, { x: S.left ? .6 : -.6, z: .8 });
    });
    if (pullUp) S.after(.74, () => { shoots(S, 'pullup'); S.halt(); });
    else S.after(1.35, () => S.over());
  });
  if (pullUp) S.lands(.55);
});
const PASSING = [
  inStride('catch-drive', () => tr('Catch in stride and drive'), false),
  inStride('catch-pullup', () => tr('Catch, one bounce and pull up'), true),
  ...Object.keys(PASSES).map(throwing), ...Object.keys(CATCHES).map(taking),
  take('Passes and catches', 'catch-shoot', () => tr('Catch and shoot'), { ball: true, lead: 1 }, S => {
    S.at(0, CT.HZ - 7.6); S.scores();
    receive(S, 'ready', () => S.after(.10, () => shoots(S, 'jumper')));
    S.lands(.6);
  })
];
// --------------------------------------------------------------- defense and rebounds
const guards = (id, name, way, speed) => take('Defense and rebounds', id, name, { loop: [1, 3], lead: 1 }, S => { S.context('onBall'); S.pose('stance'); if (speed) S.run(way, speed, [way[0] * -3, way[1] * -3], [0, FAR]); S.holder(way[0] < 0 ? -.35 : .35, 1.5); }); // the ball is plainly to one side of him: that hand is the low one, and right in front of him he would keep changing his mind
const showing = (S, kind) => { S.G.arms.pick = { kind, side: S.left ? 1 : -1 }; };
const jumping = k => take('Defense and rebounds', 'contest-' + k, `Contest: ${CONTESTS[k].name.toLowerCase()}`, { lead: 1 }, S => { showing(S, k); S.context('onBall'); S.pose('stance'); if (k === 'chase') S.run([0, 1], 5, [0, -3]); S.holder(k === 'across' ? S.left ? -.4 : .4 : 0, k === 'chase' ? 1 : 1.2); S.after(.3, () => { S.G.defense.jump(S.p); S.halt(); }); S.lands(.6); });
// a shot he gets a hand on: it goes up from the shooter's hands to where his will be
const swatting = () => take('Defense and rebounds', 'contest-swat', 'Block: swat it away', { ball: true, lead: 1 }, S => {
  const { G, p } = S, g = S.left ? 1 : -1, T = .18; showing(S, 'high'); S.context('onBall'); S.pose('stance'); S.hidden = true; S.clear = true; S.holder(0, 1.2); S.after(.3, () => { G.defense.jump(p); S.halt(); });
  S.when(() => p.act && p.act.t > .20, () => {
    const b = S.loose({ x: p.x, y: 2.24 * p.s, z: p.z + .95 }), shot = { name: 'shot', t: 0, rel: T, rate: 1 }, who = { act: shot, vx: g * .2 * p.s / T, vz: -.45 / T }; S.hidden = false; Object.assign(b, { vx: who.vx, vz: who.vz, vy: .48 * p.s / T + GRAVITY * T / 2 }); p.act.goes = { p: who, a: shot, an: -g * .4, due: t => [b.x + b.vx * t, b.y + b.vy * t - GRAVITY * t * t / 2, b.z + b.vz * t] }; const on = () => { shot.t += STEP; if (shot.t < T) S.after(STEP, on); }; S.after(STEP, on);
    S.after(T, () => { S.context('loose'); Object.assign(b, { vx: -g * 2.8, vy: .2, vz: 6.4 }); G.arms.hit(p, b); });
  }); S.lands(.6);
});
const NEAR = { face: 1.1, tall: .85, late: 1.9 }; // metres to the man who shoots
const raising = k => take('Defense and rebounds', 'hand-' + k, `On his feet: ${HANDS_UP[k].name.toLowerCase()}`, { lead: 1 }, S => { showing(S, k); S.context('onBall'); S.pose('stance'); const e = S.holder(0, NEAR[k] || 1.2); S.after(.3, () => { e.act = { name: 'shot', t: 0, rel: 9, rate: 1 }; }); S.after(1.3, () => { e.act = null; }); S.after(1.9, () => S.over()); });
// where the man with the ball is, and which way he faces
const BY = { poke: [.15, 1.15], slap: [.1, 1.1], across: [-.05, 1], behind: [.1, .56, 0], dig: [0, .9] };
const grabbing = k => take('Defense and rebounds', 'steal-' + k, `Steal: ${REACHES[k].name.toLowerCase()}`, { lead: 1 }, S => { const [l, f, yaw] = BY[k] || BY.poke; showing(S, k); S.context('onBall'); S.pose('stance'); S.holder(S.left ? l : -l, f, yaw); if (!REACHES[k].when || !REACHES[k].when.held) S.G.ball.st = 'drib'; S.G.defense.steal = p => { p.rhit = true; }; S.after(.35, () => S.G.defense.reach(S.p)); S.after(1.3, () => S.over()); });
const lane = () => take('Defense and rebounds', 'steal-pass', 'Steal: pick off a pass', { ball: true, lead: 1 }, S => { const { G, p } = S, g = S.left ? 1 : -1, [q, r] = [G.p[5], G.p[6]]; G.o.solo = false; S.context('offReady'); S.pose('stance'); S.lose(); for (const [e, l] of [[q, -4.5], [r, 4.5]]) Object.assign(e, { x: p.x + l * g, z: p.z + .5, off: false }); S.after(.3, () => { delete G.flight.step; S.hidden = false; S.loose({ x: q.x, y: 1.3, z: q.z }); G.passing.wild = () => [0, 0]; G.passing.toHands(q, r, { d: 9, kind: 'chest' }); G.poss = 1; G.rnd = () => 0; }); S.when(() => G.ball.own === p, () => { G.o.solo = true; S.after(.9, () => S.over()); }); });
// where the ball comes down, to one side of him and in front of him
const COMES = { two: [0, .12], back: [0, -.14], side: [.30, .12], one: [.14, .14] };
const boarding = k => take('Defense and rebounds', 'rebound-' + k, `Rebound: ${BOARDS[k].name.toLowerCase()}`, { ball: true }, S => { const [l, f] = COMES[k] || COMES.two; showing(S, k); S.at(0, CT.HZ - 1.6); S.context('loose'); S.drop(S.left ? l : -l, f, .82); S.after(.4, () => S.G.defense.jump(S.p)); S.lands(1); });
const waiting = k => take('Defense and rebounds', 'wait-' + k, WAITING[k].name, { loop: [1, 2], lead: 1 }, S => { const { G } = S; S.at(0, CT.HZ - 2.6); S.context('loose'); if (k === 'box') { const e = S.foe(0, -.62); e.yaw = 0; G.o.solo = false; } S.want.face = [0, CT.HZ]; S.loose({ x: 0, y: 4, z: CT.HZ - .3, t: 1, shot: { by: G.p[1], pts: 2, team: 0 } }); });
// Dress the same defender whose height and arms the simulation uses.
export function opponents(item, man) {
  const roster = TEAMS[1].roster.filter(q => q.key !== man.key);
  if (item.blocker) roster.sort((a, b) => b.s - a.s);
  return roster.slice(0, 5);
}
// The take chooses the angle, the jump and the probability roll. The
// regular reach test must still succeed at the point of contact.
const denial = (id, name, style, pose, x, z, drive = 3.5, hold = 0) => take('Defense and rebounds', 'deny-' + id, name,
  { paired: true, ball: true, blocker: true, lead: .6 }, S => {
    const { p, G } = S, g = S.left ? -1 : 1;
    S.drive(5.6, drive);
    const e = opponent(S, 0, 0);
    e.x = g * x; e.z = CT.HZ + z;
    e.a = { ...e.a, blk: 99, jmp: 99 };
    G.o.dunk = style;
    const move = G.movement.step.bind(G.movement);
    G.movement.step = (q, dt) => {
      if (q !== e || q.act || q.jc > 0) return move(q, dt);
      q.yaw = Math.atan2(p.x - q.x, p.z - q.z);
    };
    let a;
    S.near(drive, () => {
      if (style === 'stretch') G.shooting.layup(p, { k: style });
      else G.dunks.start(p, false);
      a = p.act;
      S.halt();
    });
    if (hold) {
      G.controls.held = true;
      S.when(() => a?.hg >= hold, () => { G.controls.held = false; });
    }
    S.when(() => a && G.defense.left(a) < .38, () => {
      G.arms.pick = { kind: pose };
      G.defense.jump(e);
    });
    const stop = G.defense.stopper.bind(G.defense);
    G.defense.stopper = (...args) => {
      const roll = G.rnd;
      G.rnd = () => 0;
      try { return stop(...args); } finally { G.rnd = roll; }
    };
    S.after(2.85, () => S.over());
  });

const DEFENDING = [
  denial('stands', 'Chase down to the front row', 'one', 'chase', -.84, -1.51),
  denial('reach', 'Empty hand over the rim', 'one', 'high', -.74, -.95),
  denial('catch', 'Catch the rim after a strip', 'one', 'high', -.74, -.95, 3.5, .36),
  denial('swing', 'Two-hand hang after a block', 'two', 'high', -.79, -1.56, 4.04, .62),
  denial('flat', 'Meet a power dunk head on', 'two', 'straight', -.18, -.65, 4.04),
  denial('seat', 'Turn the dunker onto his hip', 'tomahawk', 'across', -.236, -.713, 3.8),
  denial('layup', 'Swat a layup off the glass side', 'stretch', 'high', -.67, -1.09, 3.8),
  take('Defense and rebounds', 'closeout', () => tr('Close out and contest'), { lead: .45 }, S => {
    showing(S, 'late'); S.context('onBall'); S.pose('stance');
    S.run([0, 1], 5.8, [0, -8]);
    const e = S.holder(S.left ? .24 : -.24, 1.9);
    S.after(.38, () => {
      S.halt();
      e.act = { name: 'shot', t: 0, rel: 9, rate: 1 };
    });
    S.after(1.02, () => { e.act = null; });
    S.after(1.65, () => S.over());
  }),
  guards('guard', 'Guarding the ball', [0, 0], 0), guards('guard-left', 'Slide to his left', [1, 0], 2.6), guards('guard-right', 'Slide to his right', [-1, 0], 2.6), guards('guard-back', 'Give ground', [0, -1], 2.4),
  ...Object.keys(CONTESTS).map(jumping), swatting(), ...Object.keys(HANDS_UP).map(raising), ...Object.keys(REACHES).map(grabbing), lane(),
  ...Object.keys(BOARDS).map(boarding), ...Object.keys(WAITING).map(waiting),
  take('Defense and rebounds', 'outlet', () => tr('Rebound and outlet pass'), { ball: true }, S => {
    const { G, p } = S;
    showing(S, 'two'); S.at(0, CT.HZ - 1.6); S.context('loose'); S.drop(0, .12, .82);
    S.after(.4, () => G.defense.jump(p));
    S.when(() => p.board && p.board.a.t >= p.board.a.land, () => {
      const target = S.mate(S.left ? 5 : -5, -2);
      S.want.face = [target.x, target.z];
      G.passing.pick = 'over';
      S.after(.32, () => G.passing.pass(p, target));
      S.after(1.16, () => S.over());
    });
  }),
  take('Defense and rebounds', 'tip', 'Tip-in', { ball: true }, S => { S.at(0, CT.HZ - 1.1); S.context('loose'); S.scores(); S.clear = false; S.when(() => S.p.act && S.p.act.tipped, () => { S.clear = true; }); S.open(); S.drop(.1, .38, .72); S.after(.4, () => { S.G.defense.jump(S.p); S.G.controls.held = true; }); S.lands(.9); })
];
// --------------------------------------------------------------- on the floor for a loose ball
// how far ahead of him the ball is when he goes for it. luck: what the dice say when he gets there, so that he holds it or only gets a hand on it
const AWAY = { low: 1.4, flat: 2.3, stretch: 2.9 };
const sprawls = (id, name, k, luck, then) => take('Loose balls', id, name, { ball: true, lead: .8 }, S => { const { G, p } = S; S.context('loose'); S.lose(); S.run([0, 1], 3.6, [0, -4]); S.after(.3, () => { delete G.flight.step; S.hidden = false; S.open(); S.away(0, CT.B, AWAY[k]); G.scramble.dive(p, k); G.rnd = () => luck; S.halt(); }); (then || (() => S.lands(.7)))(S); });
const tugs = (id, name, low) => take('Loose balls', id, name, { ball: true, lead: .8 }, S => { const { G, p } = S; S.context('loose'); S.at(0, 0); S.lose(); S.after(.2, () => { delete G.flight.step; S.hidden = false; S.away(0, low ? CT.B : 1.1, .4); const e = S.foe(0, low ? 1.4 : .8); S.open(); if (low) { G.scramble.dive(e, 'flat'); Object.assign(e.act, { t: .6, touched: true }); } G.scramble.grab(p, e); }); S.after(1.4, () => S.over()); });
const SCRAMBLING = [
  take('Loose balls', 'save-line', 'Dive and hook it back inbounds', { ball: true, lead: .45 }, S => {
    const { G, p } = S, g = S.left ? -1 : 1;
    S.lose();
    S.run([g, 0], 4.4, [g * (CT.X - 6.58), CT.HZ - 3.3]);
    S.after(.35, () => {
      S.open();
      delete G.flight.step;
      S.hidden = false;
      S.loose({ x: g * (CT.X - .43), y: CT.B, z: p.z + .15, vx: g * 3.6 });
      G.scramble.dive(p, 'stretch');
      S.halt();
    });
    S.after(2.42, () => S.over());
  }),
  ...Object.keys(DIVES).map(k => sprawls('dive-' + k, DIVES[k].name, k, .97)), sprawls('dive-pass', 'Pass from the floor', 'flat', .1, S => { S.when(() => S.G.scramble.down(S.p) && S.p.act.t > .9, () => S.after(.7, () => { const q = S.mate(1, 5); q.off = false; S.G.scramble.shovel(S.p, q); q.off = true; })); S.lands(.7); }),
  tugs('held', 'Held ball', false), tugs('held-low', 'Held ball, the other man on the floor', true)
];
// --------------------------------------------------------------- up against somebody, whom nobody sees
// where the other man is, to one side and in front of him, which way that one faces, and what he does himself meanwhile: how fast he goes and where to
const AGAINST = {
  ride: { at: [.22, .62], yaw: Math.PI, way: [0, -1], speed: 2.6 }, shield: { at: [.44, .48], yaw: Math.PI, way: [0, 1], speed: 2.8, ball: true }, bar: { at: [.10, .64], yaw: 0 }, back: { at: [0, .65], yaw: Math.PI, ball: true, post: true }, feel: { at: [.30, .58], yaw: Math.PI / 2 }, fend: { at: [.44, .48], yaw: Math.PI, way: [0, 1], speed: 2.4 },
  crash: { at: [.12, .64], yaw: 0 }, over: { at: [.42, .50], yaw: Math.PI, way: [0, 1], speed: 2 }
};
const leaning = k => { const { at: [l, f], yaw, way, speed, ball, post } = AGAINST[k] || AGAINST.feel; return take('Contact', 'hold-' + k, HOLDS[k].name, { ball: !!ball, loop: [1, 3], lead: 1 }, S => { const { G } = S, g = S.left ? -1 : 1; G.holds.pick = k; S.context(ball ? 'guardDrib' : 'onBall'); if (!ball) S.pose('stance'); if (post) S.at(0, CT.HZ - 4); if (ball) S.drib(); if (way) S.run(way, speed, way.map(v => v * -3), ball ? null : [0, FAR]); if (post) S.G.post.start(S.p); S.beside(l * g, f, yaw); }); };
const falling = k => take('Contact', 'fall-' + k, FALLS[k].name, { lead: 1 }, S => { S.context('onBall'); S.pose('stance'); S.after(.3, () => { S.halt(); S.G.falls.start(S.p, 0, -1, k); }); S.lands(.6); });
const reeling = () => take('Contact', 'reel', 'Bumped off balance', { lead: 1 }, S => { S.context('wait'); S.after(.3, () => { S.p.reel = { t: 0, k: 1 }; S.G.contact.jolt(S.p, 0, -1, 3); }); S.after(1.4, () => S.over()); });
// Script the paths, leaving the poses, contact and release to the game.
// Two players under the regular movement and action clocks. Keep practice
// controls, but let both men see each other during the pose pass.
function opponent(S, x, z) {
  const { G, p } = S, e = S.partner = S.foe(x, z);
  e.A.seed = .5; e.rig.phase = 0; e.rig.idleT = 1;
  p.A.next = e.A.next = 1e9;
  const pose = G.poseAll.bind(G);
  G.poseAll = dt => {
    const solo = G.o.solo;
    G.o.solo = false;
    try { pose(dt); } finally { G.o.solo = solo; }
  };
  return e;
}

const fake = (id, name, bite) => take('Defense and rebounds', id, name, { paired: true, ball: true }, S => {
  const { G, p } = S;
  S.at(0, CT.HZ - 5.6);
  opponent(S, S.left ? -.32 : .32, 1.55);
  // Only the viewer chooses the result of the IQ check.
  const sell = G.fakes.sell.bind(G.fakes);
  G.fakes.sell = q => {
    const rnd = G.rnd;
    G.rnd = () => bite ? 0 : .99;
    try { sell(q); } finally { G.rnd = rnd; }
  };
  S.after(.20, () => { shoots(S); G.fakes.start(p); });
  S.after(1.65, () => S.over());
});

const rebound = (id, name, tip, again = false) => take('Defense and rebounds', id, name, { paired: true, ball: true }, S => {
  const { G, p } = S, g = S.left ? -1 : 1;
  S.at(-g * .24, CT.HZ - 1.36);
  const e = opponent(S, g * (again ? 1 : .89), again ? .27 : .04);
  e.yaw = -.65 * g;
  const delay = again ? .62 : 0;
  S.open(); S.drop(g * .30, .31, .79 + delay);
  if (again) S.after(.06, () => G.defense.jump(p));
  S.after(.33 + delay, () => G.defense.jump(e));
  S.after(.40 + delay, () => { G.defense.jump(p); G.controls.held = tip; });
  S.when(() => p.act?.tipped, () => { S.clear = true; });
  S.after(1.67 + delay, () => S.over());
});

// A driver gets a step, a runner catches an outlet, or a guard takes
// possession of a loose ball. Give the trailing defender a lane to run in.
const race = (id, name, kind) => take('Moving', id, name, { paired: true, ball: true }, S => {
  const { G, p } = S, g = S.left ? -1 : 1, beat = kind === 'drive', outlet = kind === 'pass';
  if (outlet) S.run([0, 1], 5.4, [0, -3.8]);
  else S.at(0, beat ? CT.HZ - 9 : -3);
  const e = opponent(S, g * 1.08, beat ? 1.65 : -1.35);
  if (!beat) e.yaw = 0;
  const wish = G.movement.wish;
  G.movement.wish = q => q !== e ? wish(q) : {
    x: 0, z: outlet || S.t > (beat ? .52 : .42) ? 1 : 0, sprint: true,
    face: beat && S.t < .50 ? [p.x, p.z] : null
  };
  const go = () => {
    G.moves.putDown(p);
    S.speed = beat ? 5.4 : 6.5; S.want.z = 1;
  };
  if (beat) S.after(.16, go);
  else {
    S.lose();
    S.after(.12, () => {
      delete G.flight.step; S.hidden = false;
      if (outlet) {
        const q = S.mate(-g * 4, -1.5);
        S.loose({ x: q.x, y: 1.46, z: q.z });
        G.passing.wild = () => [-g * .36, .08];
        G.passing.toHands(q, p, { d: 5, kind: 'chest' });
      } else {
        G.poss = e.team;
        S.loose({ x: p.x, y: .88, z: p.z + .46, steal: p });
      }
    });
    S.when(() => G.ball.own === p, () => S.after(outlet ? .15 : .09, go));
  }
  S.after(1.65, () => S.over());
});
const PURSUIT = [
  take('Defense and rebounds', 'tip-out', 'Tap a contested miss out of the lane', { paired: true, ball: true }, S => {
    const { G, p } = S, g = S.left ? -1 : 1;
    S.at(-g * .32, CT.HZ - 1.45);
    const e = opponent(S, g * 1.04, .02);
    S.open();
    S.drop(g * .45, .30, .79);
    S.after(.36, () => G.defense.jump(e));
    S.after(.40, () => G.defense.jump(p));
    S.after(1.72, () => S.over());
  }),
  take('Defense and rebounds', 'board-bump', 'Take contact and land with the rebound', { paired: true, ball: true }, S => {
    const { G, p } = S, g = S.left ? -1 : 1;
    S.at(-g * .26, CT.HZ - 1.45);
    const e = opponent(S, g * 1.91, 0);
    S.open();
    S.drop(g * .16, .24, .83);
    G.movement.wish = q => q === e && S.t > .05 && S.t < .42 ?
      { x: -g, z: 0, sprint: true, face: [0, CT.HZ] } : S.want;
    S.after(.40, () => G.defense.jump(e));
    S.after(.43, () => G.defense.jump(p));
    S.after(1.8, () => S.over());
  }),
  take('Defense and rebounds', 'crash-dunk', 'Catch the miss and power it back', { ball: true }, S => {
    const { G, p } = S;
    S.lose();
    S.at(0, CT.HZ - 2.3);
    S.after(.20, () => {
      S.open();
      S.hidden = false;
      delete G.flight.step;
      S.loose({ x: 0, y: 3.2, z: CT.HZ - .3, vy: 2.6, vz: -1.1,
        rimT: G.t, shot: { by: G.p[1], pts: 2, team: p.team, d: 5, hit: true } });
      G.putbacks.dunk(p);
    });
    S.after(2.1, () => S.over());
  }),
  fake('fake-stay', () => tr('Stay down on a pump fake'), false),
  fake('fake-jump', () => tr('Bite on a pump fake and recover'), true),
  rebound('board-pair', () => tr('Secure a contested rebound'), false),
  rebound('again-pair', () => tr('Jump again for the rebound'), false, true),
  rebound('tip-pair', () => tr('Tip it over a defender'), true),
  race('beat-pair', () => tr('Turn and recover on a drive'), 'drive'),
  race('break-pair', () => tr('Take a loose ball upcourt'), 'steal'),
  race('outlet-pair', () => tr('Catch an outlet at a sprint'), 'pass')
];

const pair = (id, name, screen, exit) => take('Contact', id, name, { paired: true }, S => {
  const { G, p } = S, g = S.left ? -1 : 1;
  S.at(0, CT.HZ - (exit ? 6 : 3));
  const e = S.partner = S.foe(0, screen ? 2 : -1.6);
  G.o.solo = false; G.poss = 0; G.phase = 'live';
  e.A.seed = .5; e.rig.phase = 0; e.rig.idleT = 1;
  p.A.next = e.A.next = 1e9;
  if (screen) {
    // Approach on the outside foot so the inside knee can clear the screen.
    e.rig.phase = .48;
    const h = S.mate(-g * 1.65, -1.2);
    G.picks.cur = { by: p, h, st: 'set', t: 0, all: 0, x: p.x, z: p.z, side: g, roll: exit === 'roll', out: exit === 'pop' ? [4 * g, 7] : null };
    if (exit) {
      h.off = false;
      G.give(h, 'drib');
      G.movement.wish = q => q === p ? G.picks.screener(q) : S.want;
    }
  }
  else Object.assign(G.ball, { x: 0, y: 3.8, z: CT.HZ, shot: { team: 0, by: G.p[1] } });
  S.pairStep = () => {
    const t = S.t, x = e.x, z = e.z;
    if (screen) {
      const round = sm(.36, 1.04, t);
      e.x = g * (.21 + .46 * round);
      e.z = p.z + 2 - 2.6 * Math.max(0, t) + .47 * sm(.47, .97, t);
      e.yaw = Math.PI - g * .46 * Math.sin(Math.PI * sm(.34, 1.17, t));
      e.hu = t > .53 && t < 1.04 ? .3 : 0;
    } else {
      G.ball.t = Math.max(0, t);
      e.yaw = 0;
      e.x = g * (.11 + .50 * sm(.72, 1.48, t));
      e.z = p.z - 1.6 + .96 * sm(.04, .68, t) + .35 * sm(.72, 1.45, t);
    }
    if (exit) {
      const P = G.picks.cur;
      P.h.z = P.z - 1.2 + 2.7 * sm(.78, 1.44, t);
      G.picks.step(STEP);
      if (P.st !== 'set') {
        e.z = P.z + 2 - 2.6 * t + .47;
        G.movement.step(p, STEP);
      }
      G.ball.x = P.h.x; G.ball.z = P.h.z; G.ball.y = 1;
    }
    const d = Math.hypot(e.x, e.z - p.z);
    const room = screen ? .69 : .64;
    if (d < room) { e.x *= room / d; e.z = p.z + (e.z - p.z) * room / d; }
    e.vx = (e.x - x) / STEP; e.vz = (e.z - z) / STEP;
    G.t += STEP; G.dt = STEP; G.poseAll(STEP);
  };
  S.after(exit ? 1.87 : 1.7, () => S.over());
});
// Run the usual dribble, shot and fall clocks while staging the opponent's path.
const duel = (kind, name) => take('Contact', kind + '-pair', name, { paired: true, ball: true, lead: .6 }, S => {
  const { G, p } = S, g = S.left ? -1 : 1, post = kind === 'post', drive = kind === 'drive', finish = kind === 'finish';
  S.drib();
  if (post) S.at(0, CT.HZ - 5.7, Math.PI);
  else S.drive(finish ? 4.6 : 4, finish ? 3.6 : 6);
  const e = opponent(S, 0, 2);
  if (post) { G.post.start(p); S.want.z = 1; }
  let impact;
  if (finish) { S.scores(); S.near(3.6, () => { G.shooting.layup(p, null); S.halt(); }); }
  const move = G.movement.step.bind(G.movement);
  G.movement.step = (q, dt) => {
    if (q !== e || G.falls.falling(e)) return move(q, dt);
    const t = S.t, x = e.x, z = e.z;
    if (post) {
      e.x = -g * .11; e.z = p.z + 1.2 - .51 * sm(-.35, .35, t);
    } else if (drive) {
      e.x = g * (1.12 - .48 * sm(0, .52, t) + .5 * sm(.97, 1.45, t));
      e.z = p.z + .58 - .92 * sm(.16, 1.34, t);
    } else if (finish) {
      // The scripted defender must give ground on impact, as he would
      // in live play. Step back and sideways to let the shooter pass.
      const step = impact == null ? 0 : Math.min(1, (t - impact.t) / .18);
      const give = .43 * step * (2 - step);
      e.x = g * .20 + (impact?.side || 0) * give;
      e.z = CT.HZ - 1.72 + give;
    } else {
      e.x = g * .07; e.z = CT.HZ - 5.4;
    }
    e.vx = (e.x - x) / dt; e.vz = (e.z - z) / dt;
    e.yaw = drive ? -g * 1.22 : Math.PI;
    const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz);
    if (finish && p.act?.name === 'layup' && d < .57 && impact == null) {
      G.contact.meet(p, e, dx / d, dz / d);
      if (p.act.body?.e === e) impact = { t, side: Math.sign(dx) };
    }
    if (finish || kind === 'charge') e.set = 1;
    if (kind === 'charge' && d < .64 && !p.chT) {
      // Guarantee the whistle and check the driver’s forward momentum
      // while the defender falls. This only affects the staged take.
      const rnd = G.rnd;
      G.rnd = () => 0;
      try { if (G.contact.charged(p, e)) p.vz *= .18; } finally { G.rnd = rnd; }
      S.halt();
    }
  };
  S.after(finish ? 2 : 1.6, () => S.over());
});
// Stage the approach and the other player's path. The usual collision,
// grip, clearance and landing code decides what the two bodies do.
const traffic = (id, name, style, kind) => take('Contact', id, name, { paired: true, ball: true, lead: .6 }, S => {
  const { G, p } = S, g = S.left ? -1 : 1, screen = kind === 'screen', cross = kind === 'cross';
  const drive = kind === 'hit' ? 4.06 : 3.5;
  S.drive(5.6, drive);
  const e = opponent(S, 0, 0);
  const start = { screen: [.06, -.91], cross: [-1.8, .46], hit: [.07, -.67],
    brush: [.38, -1.32], seat: [-.16, -.49], flat: [.01, -.29] }[kind];
  const facing = { cross: g * 1.37, screen: g * 1.56, brush: g * 2.55, flat: g * 3.26 }[kind] ?? Math.PI;
  e.x = start[0] * g; e.z = CT.HZ + start[1];
  G.o.dunk = style;
  G.shooting.onTarget = () => true;
  if (screen) G.picks.stands = q => q === e;
  if (kind === 'hit') {
    p.a = { ...p.a, fin: 98 };
    e.a = { ...e.a, def: 55 };
  }
  let a, impact;
  S.near(drive, () => {
    G.dunks.start(p, false);
    a = p.act; a.rim = null; a.hung = 'still';
    S.halt();
    if (screen) G.controls.held = true;
  });
  if (screen) S.when(() => a?.hg > .38, () => { G.controls.held = false; });
  if (kind === 'seat' || kind === 'flat') S.when(() => a?.t >= (kind === 'flat' ? .735 : .77), () => G.falls.start(e, g * .18, 1, kind));
  const move = G.movement.step.bind(G.movement);
  G.movement.step = (q, dt) => {
    if (q !== e || e.act) return move(q, dt);
    const x = e.x, z = e.z;
    if (cross) e.x = g * (-1.8 + 4 * sm(.78, 2.36, S.t));
    if (kind === 'brush' && a?.body) {
      impact ??= S.t;
      e.x = g * (.38 + .76 * sm(0, .4, S.t - impact));
      e.z = CT.HZ - 1.32 + .34 * sm(0, .34, S.t - impact);
    }
    e.vx = (e.x - x) / dt; e.vz = (e.z - z) / dt;
    e.yaw = facing;
  };
  const separate = G.contact.separate.bind(G.contact);
  G.contact.separate = () => {
    const solo = G.o.solo;
    G.o.solo = false;
    try { separate(); } finally { G.o.solo = solo; }
  };
  S.lands(.55);
});

const CONTACT = [
  traffic('over-screen', 'Clear a planted screen', 'two', 'screen'),
  traffic('rim-traffic', 'Wait for a runner under the rim', 'one', 'cross'),
  traffic('rim-collision', 'Finish through a defender', 'tomahawk', 'hit'),
  traffic('rim-brush', 'Brush past a shoulder', 'one', 'brush'),
  traffic('rim-seated', 'Lift a heel past a seated player', 'plant-two', 'seat'),
  traffic('rim-tangle', 'Untangle above a fallen player', 'one', 'flat'),
  pair('roll-pair', () => tr('Screen and roll to the rim'), true, 'roll'),
  pair('pop-pair', () => tr('Screen and pop to the wing'), true, 'pop'),
  duel('post', 'Back down and resist'), duel('drive', 'Shoulder past the defender'), duel('finish', 'Finish through contact'), duel('charge', 'Take a charge'), pair('screen-pair', 'Screen and fight over', true), pair('box-pair', 'Box out and fight for position', false), ...Object.keys(HOLDS).map(leaning), reeling(), ...Object.keys(FALLS).map(falling)];
// --------------------------------------------------------------- waiting about
const strike = (group, id, name, n, ball) => take(group, id, name, { ball, lead: 1 }, S => { const { G, p } = S; S.free(); S.dead(); S.after(.3, () => { G.acting.strike(p, n, 0, S.left ? 0 : 1); p.A.g.len = LONG(n); }); S.after(.3 + LONG(n) + .4, () => S.over()); });
const STANDING = [
  ...all(STANDS, { folded: 'Arms folded', held: 'Arms folded, a hand on his arm', low: 'Arms folded low', chin: 'Hand to his chin', behind: 'Hands behind his back', front: 'Hands in front', hips: 'Hands on his hips', one: 'One hand on his hip', neck: 'Loosen his neck', bob: 'Nod to the music' }).map(([k, n]) => strike('Standing about', 'stand-' + k, n, k, false)),
  take('Standing about', 'knees', 'Hands on his knees', { loop: [1.3, 3], lead: 2.5 }, S => { S.free(); S.dead(); S.G.fatigue.tired = () => 1; }), plays('Standing about', 'call', 'Call for the ball', 'call'), plays('Standing about', 'point', 'Point', 'point', { at: [4, 3] })
];
const PLAYING = all(TRICKS, { juggle: 'Hand to hand', finger: 'Spin the ball on a finger', palm: 'Palm it', tuck: 'Tuck it under an arm' }).map(([k, n]) => strike('Tricks with the ball', 'trick-' + k, n, k, true));
// --------------------------------------------------------------- after a big play
// on the spot, with the man he did it to in front of him, or on the way back up the floor
const cheer = (id, name, k, speed) => take('Celebrations and taunts', id, name, { lead: 1 }, S => { const { G, p } = S, { len } = CELEBRATIONS[k]; S.free(); S.context('offIdle'); S.pose('idle'); if (speed) S.run([0, 1], speed, [0, -2 * speed]); S.after(.3, () => G.antics.strike(p, k, S.left ? 0 : 1, speed ? null : S.foe(S.left ? .8 : -.8, 3.4))); S.after(.3 + len + .5, () => S.over()); });
const reaction = (id, name, gesture) => take('Celebrations and taunts', id, name, { lead: 1 }, S => {
  S.free(); S.context('offIdle'); S.pose('idle');
  S.after(.25, () => {
    if (!gesture) S.p.A.missAt = S.G.t;
    else S.G.acting.react(S.p, gesture, 0, 1.55, gesture === 'clap' ? S.mate(S.left ? -3 : 3, 2) : null);
  });
  S.after(2.25, () => S.over());
});
const CHEERING = [
  reaction('react-miss', () => tr('Miss and get back')), reaction('react-deny', () => tr('Dispute a call'), 'deny'),
  reaction('react-angry', () => tr('Frustration'), 'angry'), reaction('react-clap', () => tr('Applaud a teammate'), 'clap'),
  ...Object.keys(CELEBRATIONS).map(k => cheer('cheer-' + k, CELEBRATIONS[k].name, k, 0)), cheer('cheer-walk', 'Wag a finger at a walk', 'wag', 1.4), cheer('cheer-jog', 'Shimmy at a jog', 'shimmy', 3.2), cheer('cheer-run', 'Three fingers up at a run', 'three', 6), cheer('cheer-flex-run', 'Flex both arms at a run', 'flex', 5), cheer('cheer-arm-run', 'Flex one arm at a run', 'arm', 5)];
// --------------------------------------------------------------- the captured clips, just as they are
const CLIPS = { twoFoot: 'Two-foot gather', left: 'Shuffle left', right: 'Shuffle right', back: 'Backpedal', run: 'Run', walk2: 'Walk 2', jog2: 'Jog 2', idle: 'Stand', idle2: 'Stand, weight on one leg', stance: 'Defensive stance', ready: 'Ready with the ball', holdB: 'Hold the ball', dribA: 'Dribble A', dribB: 'Dribble B', dbA: 'Open dribble A', dbB: 'Open dribble B', dlA: 'Low dribble A', dlB: 'Low dribble B', dbM: 'Dribble on the move', behind: 'Behind the back', cheer1: 'Cheer 1', cheer2: 'Cheer 2', sad: 'Hang his head', fake: 'Fake 1', fake2: 'Fake 2', stretch: 'Stretch', shakearms: 'Shake out his arms', shakeleg: 'Shake out a leg', face: 'Wipe his face', scratch: 'Scratch', dust: 'Dust off his hands', look1: 'Look round 1', look2: 'Look round 2', clap: 'Clap 1', clap2: 'Clap 2', pump: 'Fist pump', arms: 'Raise his arms', wave: 'Wave', deny: 'Shake his head', angry: 'Angry' };
const ALONG = { back: [0, -1], left: [1, 0], right: [-1, 0] };
const clip = (lib, k, name) => { const c = lib.clips[k]; return take('Captured clips', 'clip-' + k, name, { ball: !!lib.ball[k], loop: c.loop ? [Math.min(1, c.dur), c.dur * Math.max(1.1, Math.ceil(1 / c.dur))] : null, lead: .3 }, S => S.raw(k, ALONG[k] || [0, 1])); };
// everything there is, in the order of the list
export function catalogue(lib) { const own = Object.fromEntries(Object.entries(lib.clips).filter(([k]) => !k.endsWith('~'))); return [...MOVING, ...DRIBBLING, ...SHOTS, ...FORM, ...LAYUPS, ...DUNKING, ...POSTING, ...HANDLING, ...PASSING, ...DEFENDING, ...PURSUIT, ...SCRAMBLING, ...CONTACT, ...STANDING, ...PLAYING, ...CHEERING, ...all(own, CLIPS).map(([k, n]) => clip(lib, k, n))]
    .map(item => typeof item.name === 'function' ? { ...item, name: item.name() } : item);
}
export const grouped = l => l.reduce((m, i) => m.set(i.group, [...m.get(i.group) || [], i]), new Map());

// One performance: the stage, the man on it and his script.
export class Take {
  // man: a roster entry. mirror: with his other hand, and to the other side
  constructor(lib, man, item, mirror = false) {
    this.item = item; this.left = !!man.left !== !!mirror; this.t = -item.lead; this.ended = false; this.cues = []; this.want = { x: 0, z: 0, face: null, sprint: true }; this.speed = 5; this.clip = null;
    const pl = { ...man, left: this.left, a: { ...man.a, mid: Math.max(man.a.mid, 75), dunk: 99 } }, five = l => l.filter(q => q.key !== man.key).slice(0, 4); // a man who can't dunk is shown how it would look
    const G = this.G = new Game(lib, { solo: true, who: 0, user: true, ret: false, len: 1e9, seed: 1, line: [[pl, ...five(TEAMS[0].roster)], opponents(item, man)] }), p = this.p = G.p[0];
    // A take uses a solo court, but passes and shots start from a game stance.
    G.posing.practiceHold = () => false;
    G.acting.r = () => .5; p.rig.phase = 0; p.rig.idleT = 0; p.A.seed = .3; p.A.dv = p.A.dvT = .5; p.sty = { walk2: 0, jog2: 0 }; // no dice: a take is the same every time
    G.movement.wish = q => q === p ? { ...this.want } : { x: 0, z: 0, face: [p.x, p.z], sprint: false }; const top = G.movement.topSpeed; G.movement.topSpeed = (q, ...a) => q === p && !q.post ? q.act && q.act.name !== 'pass' ? 0 : this.speed * (q.bk ? 1.4 : q.hs ? a[2] : q.burst > 0 ? 1.16 : 1) : top.call(G.movement, q, ...a);
    if (!item.ball) this.lose(); item.play(this);
  }
  // which clip the animator is in, and where; or which move he is making off the dribble, or the reach, the jump or the rebound he is in
  get note() { const { cr, hs, rig: { act } } = this.p, m = cr || hs, { act: a, got, rq: q, up, board: own } = this.p; return a && (a.name === 'pass' || a.name === 'dive' || a.name === 'fall') ? `${a.kind} ${a.t.toFixed(2)}` : got ? `${got.kind} ${got.t.toFixed(2)}` : q ? `${q.kind} ${q.t.toFixed(2)}` : up ? `${up.kind} ${up.t.toFixed(2)}` : own && own.t < 2 ? `down ${own.t.toFixed(2)}` : a && a.show ? `${a.show.kind} ${a.t.toFixed(2)}` : act ? `${act.name} ${act.t.toFixed(2)}` : m ? `${m.k} ${m.t.toFixed(2)}` : ''; }
  // is there a ball to be seen?
  get seen() { return this.item.ball && !this.hidden && !(this.G.ball.own && this.G.ball.own !== this.p); }
  // the next frame
  step() {
    const { G } = this; this.t += STEP; for (const c of this.cues.splice(0)) if (c.test()) c.go(); else this.cues.push(c); if (this.pairStep) this.pairStep(); else if (this.clip) this.roll(); else G.step(STEP); G.ev.length = 0; if (this.clear) G.flight.nearestHands = () => null;
    if (this.t > LONGEST) this.ended = true;
  }
  // --------------------------------------------------------------- the script
  when(test, go) { this.cues.push({ test, go }); }
  after(s, go) { const t = Math.max(0, this.t) + s; this.when(() => this.t >= t - STEP / 2, go); } // seconds from now, or from the first frame if that is still to come
  over() { this.ended = true; }
  // over once he has done what he set out to do and s seconds more have gone by
  lands(s) { const { p } = this; this.when(() => p.act, () => this.when(() => !p.act, () => this.after(s, () => this.over()))); }
  near(d, go) { this.when(() => this.G.dh(this.p) <= d, go); }
  // --------------------------------------------------------------- the man
  at(x, z, yaw = 0) { const { p, G } = this; Object.assign(p, { x, z, yaw, vx: 0, vz: 0 }); if (G.ball.own !== p) return; const drib = G.ball.st === 'drib'; G.give(p, 'hold'); if (drib) this.drib(); } // a dribble goes on from the new place
  // off he goes, already at speed: way is a direction on the court, from a place on it, facing the way he goes or a point
  run(way, speed, [x, z], face = null) { const { p } = this; this.at(x, z, face ? 0 : Math.atan2(way[0], way[1])); this.speed = speed; Object.assign(this.want, { x: way[0], z: way[1], face }); p.vx = way[0] * speed; p.vz = way[1] * speed; }
  // at the basket, to be d metres from it half a second after the first frame; x: how far to his side he comes from
  drive(speed, d, x = 0, drib = true) { const far = d + speed * (.5 + this.item.lead), a = Math.atan2(x, 1.4) * (this.left ? 1 : -1); if (drib) this.drib(); this.run([-Math.sin(a), Math.cos(a)], speed, [Math.sin(a) * far, CT.HZ - Math.cos(a) * far]); }
  halt() { this.want.x = this.want.z = 0; this.want.face = null; }
  sty(s) { Object.assign(this.p.sty, s); }
  // the situation he thinks he is in, as in acting.js, and how he stands and holds the ball in it
  context(c) { this.G.acting.context = () => c; }
  pose(base, hold) { const { A } = this.p; A.ctx = this.G.acting.context(this.p, 0, 9); A.since = 0; A.base = base + (this.left && base !== 'idle' ? '~' : ''); if (hold) A.pose = hold; A.baseT = 1e9; }
  // the game's little movements are not for the man the user plays, so for those nobody plays him
  free() { this.G.o.user = false; this.G.acting.habits = () => null; this.p.A.next = 1e9; }
  dead() { const { G } = this; G.phase = 'dead'; G.pt = 1e9; G.next = null; }
  // --------------------------------------------------------------- the others, whom nobody sees
  // somebody guarding him, l to his left and f in front of him; he stays with him
  foe(l, f) { const { G, p } = this, e = G.p[5]; e.off = false; Object.assign(e, { x: p.x + l, z: p.z + f, vx: 0, vz: 0, yaw: Math.PI }); return e; }
  // somebody with the ball for him to guard, always the same way off
  holder(l, f, yaw = Math.PI) { const { G, p } = this, e = G.p[5]; G.o.solo = true; G.give(e, 'hold'); G.poss = 1; e.A.bp = [0, 1.05, .36]; const go = G.movement.step; G.movement.step = (q, dt) => { if (q !== e || !e.act) go.call(G.movement, q, dt); Object.assign(e, { x: p.x + l, z: p.z + f, yaw }); }; return e; }
  // somebody who stays with him, always the same way off
  beside(l, f, yaw) { const { G, p } = this, e = this.foe(l, f), go = G.movement.step; G.movement.step = (q, dt) => { if (q !== e) go.call(G.movement, q, dt); Object.assign(e, { x: p.x + l, z: p.z + f, vx: p.vx, vz: p.vz, yaw }); }; return e; }
  mate(l, f) { const { G, p } = this, q = G.p[1]; Object.assign(q, { x: p.x + l, z: p.z + f, yaw: Math.PI }); return q; }
  // --------------------------------------------------------------- the ball
  drib() { this.G.ball.st = 'drib'; this.p.drp = 0; }
  loose(more) { const b = this.G.ball; Object.assign(b, { st: 'free', own: null, pass: null, shot: null, vx: 0, vy: 0, vz: 0, t: 1, w: 0 }, more); return b; }
  // out of the game, somewhere ahead of him where it draws his eyes
  lose() { this.hidden = true; this.loose({ x: 0, y: 1.6, z: FAR }); const { G } = this; G.flight.step = dt => { if (G.ball.own) G.flight.carried(G.ball, G.ball.own, dt); }; }
  away(l, y, f) { const { p } = this; this.loose({ x: p.x + l, y, z: p.z + f }); }
  // whatever goes up goes in, and nobody picks it up after
  scores() { const { G } = this, { aim } = G.shooting; G.shooting.aim = p => aim.call(G.shooting, p, true); G.shooting.chance = () => 1; this.clear = true; }
  // it comes down to him from the rim: over the spot l to his left and f in front of him after T seconds, just in reach of a man who jumps
  drop(l, f, T) { const { G, p } = this, y = 2.75 * p.s, x = p.x + l, z = p.z + f; this.hidden = true; this.loose({ x: 0, y: 5, z: CT.HZ - .5 }); G.flight.step = () => { }; this.after(0, () => { delete G.flight.step; this.hidden = false; this.loose({ x: 0, y: 3.35, z: CT.HZ - .42, t: .2 }); const b = G.ball; Object.assign(b, { vx: (x - b.x) / T, vz: (z - b.z) / T, vy: (y - b.y) / T + .5 * GRAVITY * T }); if (this.missed) b.shot = { by: G.p[1], pts: 2, team: 0, hit: true, x, z }; }); }
  // a real miss, in a game that lets him put it back
  open() { this.G.o.solo = false; this.missed = true; }
  lobbed(a, T, at) { const { G, p } = this, b = this.loose({ x: at[0], y: at[1], z: at[2] }); Object.assign(b, { st: 'pass', t: 0, w: 7, last: 0, pass: { from: G.p[1], to: p, T, t: 0, tried: new Set(), y: 3, lob: a, at } }); p.catchT = T + .4; delete G.flight.step; this.hidden = false; }
  // up for a teammate's lob, thrown from the wing as he takes off
  lob(style) { const { G, p } = this; G.dunks.start(p, false, style); const a = p.act; a.from = G.p[1]; this.lobbed(a, G.dunks.seconds(a, a.D.meet), [this.left ? -4.2 : 4.2, 1.9, CT.HZ - 5]); }
  // up for a miss that has just come off the front of the rim
  miss(style) { const { G, p } = this; G.dunks.start(p, false, style); const a = p.act; G.putbacks.credit = () => { }; a.put = true; this.lobbed(a, G.dunks.seconds(a, a.D.meet), [0, CT.RIM + .2, CT.HZ - .4]); }
  // --------------------------------------------------------------- a clip by itself
  raw(name, way) {
    const { p, G } = this, L = G.L, side = this.left && L.clips[name + '~'] ? name + '~' : name, C = L.clips[side], v = C.stride ? C.stride * p.s * p.rig.leg / C.dur : 0; this.clip = { name: side, C, v, way }; this.at(way[0] * -3, way[1] * -3); if (!v) this.at(0, 0); if (L.ball[side]) this.loose();
  }
  roll() {
    const { p, G, clip: { name, C, v, way } } = this, t = this.t + (C.loop ? this.item.lead : 0); if (!C.loop && this.t >= C.dur - STEP) this.ended = true; G.t += STEP; p.x += way[0] * v * STEP; p.z += way[1] * v * STEP; p.vx = way[0] * v; p.vz = way[1] * v;
    const at = C.loop ? (t + C.dur) % C.dur : Math.min(Math.max(0, t), C.dur); p.rig.update({ x: p.x, z: p.z, yaw: p.yaw, vf: v * way[1], vl: v * way[0], mode: 'idle', act: { name, t: at, fade: .001 }, lift: 0 }, STEP);
    if (G.L.ball[name]) { const b = G.L.ballAt(name, at, [0, 0, 0]), r = C.loop ? [0, 0, 0] : G.L.root(name, at, [0, 0, 0]); Object.assign(G.ball, { x: p.x + (b[0] - r[0]) * p.s, y: b[1] * p.s, z: p.z + (b[2] - r[2]) * p.s }); G.ball.drawn = clearBall(p.rig, p, [G.ball.x, G.ball.y, G.ball.z], CT.B); }
  }
}

// The frames of a take from its first to its last. look(take) is asked for something to keep of each, and is called during the lead too, so that what trails behind him is already moving.
// A loop ends where he is most nearly back in the pose he began in.
export function record(t, look = () => null) {
  while (t.t < -STEP / 2) { t.step(); if (t.t < -STEP / 2) look(t); } const { loop } = t.item, frames = [look(t)], poses = loop && [pose(t)], most = loop && Math.round(loop[1] / STEP) + 1; while (!t.ended && !(loop && frames.length > most)) { t.step(); frames.push(look(t)); if (loop) poses.push(pose(t)); }
  if (!loop) return frames;
  // Keep more than half a second even for a short captured cycle.
  const [start, end] = loopRange(poses, Math.max(Math.floor(.5 / STEP) + 1, Math.round(loop[0] / STEP)));
  return frames.slice(start, end);
}
// where his joints and the ball are, measured from the spot he is on
function pose({ p, seen, G: { ball: b } }) { const { P } = p.rig, l = Float32Array.from(P); for (let i = 0; i < l.length; i += 3) { l[i] -= p.x; l[i + 2] -= p.z; } return seen ? [...l, b.x - p.x, b.y, b.z - p.z] : l; }
// Compare two consecutive poses to match both position and direction.
// The largest joint error matters as much as the overall match. When
// bounce and stride have different periods, allow a little extra lead
// so neither a hand nor a planted shoe jumps at the cut.
function loopRange(poses, least, lead = 90) {
  function error(a, b, budget) {
    let sum = 0, peak = 0;
    for (let i = 0; i < a.length; i += 3) {
      const d = (a[i] - b[i]) ** 2 + ((a[i + 1] || 0) - (b[i + 1] || 0)) ** 2 + ((a[i + 2] || 0) - (b[i + 2] || 0)) ** 2;
      sum += d;
      peak = Math.max(peak, d);
      if (sum + 12 * peak >= budget) return Infinity;
    }
    return sum + 12 * peak;
  }
  let best = [0, poses.length - 1], cost = Infinity;
  for (let start = 0; start <= lead && start + least + 1 < poses.length; start++) {
    for (let end = start + Math.max(1, least); end + 1 < poses.length; end++) {
      const first = error(poses[start], poses[end], cost);
      if (first >= cost) continue;
      const d = first + error(poses[start + 1], poses[end + 1], cost - first);
      if (d < cost - 1e-9) { cost = d; best = [start, end]; }
    }
  }
  return best;
}
export function seam(poses, least) { return loopRange(poses, least, 0)[1]; }

// Match words in any order across the heading and the animation name.
export function searchAnimations(list, query) {
  const words = query.toLowerCase().trim().split(/\s+/);
  return list.filter(({ group, name }) => {
    const label = (group + ' ' + name).toLowerCase();
    return words.every(word => label.includes(word));
  });
}
