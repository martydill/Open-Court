// Game clock, shot clock, periods, overtime and the final buzzer.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { game, empty, put, run, until, events, names, HOOP, DT } from '../helpers.js';

const held = (o = {}) => { const G = empty(o); G.poss = 0; G.give(G.p[0], 'hold'); G.sc = 24; return G; };
const inAir = (G, o = {}) => { // a shot by p[0] on its way down over the rim, dead centre
  Object.assign(G.ball, { own: null, st: 'free', x: 0, y: 3.6, z: HOOP, vx: 0, vy: -1, vz: 0, t: .8, shot: { by: G.p[0], pts: 2, team: 0, make: true, d: 5, x: 0, z: HOOP - 5 }, ...o }); };

describe('game clock', () => {
  test('runs while the ball is live', () => { const G = held(); G.step(DT); assert.ok(Math.abs(G.clock - (180 - DT)) < 1e-9); });
  for (const ph of ['made', 'dead', 'ft']) test(`stops when the phase is ${ph}`, () => { const G = empty(); G.phase = ph; G.pt = 0; if (ph === 'dead') G.pt = 5; if (ph === 'ft') G.freeThrows.setup({ p: G.p[0], n: 2 }); G.step(DT); assert.equal(G.clock, 180); });
  test('stops on a throw-in until somebody catches it', () => { const G = game(); G.inbounds.setup(0, G.inbounds.spot(8, 0)); const c = G.clock; run(G, .3); assert.equal(G.phase, 'inb'); assert.equal(G.clock, c); until(G, G => G.phase === 'live', 6); G.step(DT); assert.ok(G.clock < c); });
  test('stops while the last free throw is in the air', () => { const G = empty(); inAir(G); G.ball.shot.ft = true; G.step(DT); assert.equal(G.clock, 180); });
});

describe('shot clock', () => {
  test('runs on while a pass is in the air', () => { const G = held(); put(G.p[1], 6, 0); G.passing.pass(G.p[0], G.p[1]); until(G, () => G.ball.st === 'pass', 1); const { sc, clock } = G; run(G, .2); assert.equal(G.ball.st, 'pass'); assert.ok(Math.abs(sc - G.sc - .2) < 1e-9); assert.ok(Math.abs(sc - G.sc - (clock - G.clock)) < 1e-9, 'as fast as the game clock'); });
  test('passing the ball round is no way to keep it for longer', () => { const G = held(), p = G.p[0], q = put(G.p[1], 6, 0); G.sc = 3; G.movement.step = a => { if (a.act) G.movement.action(a, DT); }; until(G, () => { if (G.ball.own && !G.ball.own.act) G.passing.pass(G.ball.own, G.ball.own === p ? q : p); return G.phase === 'dead'; }, 3.1); assert.equal(G.msg.txt, 'Shot clock violation'); assert.equal(G.next.t, 1); });
  test('a pass in the air when it runs out is dropped, and nobody picks it off', () => {
    const G = held(); put(G.p[1], 6, 0); put(G.p[5], 3, 0); G.rnd = () => 0; G.passing.pass(G.p[0], G.p[1]); until(G, () => G.ball.st === 'pass', 1); G.sc = DT / 2; G.step(DT); assert.equal(G.msg.txt, 'Shot clock violation');
    run(G, 1); assert.equal(G.phase, 'dead'); assert.equal(G.ball.own, null); assert.equal(G.p[5].st.stl, 0); assert.equal(events(G, 'steal').length, 0); until(G, () => G.phase === 'inb', 2); assert.equal(G.poss, 1);
  });
  test('a shot in the air stops the count, a deflection does not', () => {
    const G = held(); inAir(G); G.step(DT); assert.equal(G.sc, 24);
    const H = held(); H.sc = .2; Object.assign(H.ball, { x: 0, y: 1.6, z: 5 });
    H.scramble.free(H.p[5], Math.PI / 2, 3, 1, H.p[0]); run(H, .5);
    assert.equal(H.phase, 'dead'); assert.equal(H.next.t, 1); assert.ok(names(H).includes('horn'));
  });
  test('a defender tipping it out leaves only the remaining seconds', () => {
    const G = held(); G.sc = 3; Object.assign(G.ball, { x: 7.5, y: .4, z: 5 });
    G.scramble.free(G.p[5], Math.PI / 2, 3, 1, G.p[0]); run(G, .5);
    assert.equal(G.next.t, 0); assert.equal(G.next.sc, G.sc); assert.ok(G.sc < 3 && G.sc > 2);
  });
  test('ticks once with five seconds left', () => { const G = held(); G.sc = 5 + DT / 2; G.step(DT); G.step(DT); assert.equal(events(G, 'tick').length, 1); });
  test('running out hands the ball to the other team', () => {
    const G = held(); G.sc = DT / 2; G.step(DT); assert.equal(G.phase, 'dead'); assert.equal(G.msg.txt, 'Shot clock violation'); assert.ok(names(G).includes('whistle'));
    until(G, G => G.phase === 'inb', 3); assert.equal(G.poss, 1); assert.equal(G.sc, 24);
  });
  // p[0] goes up `d` metres out with this much on the shot clock, and every shot he lets go would drop
  const goUp = (left, d = 5) => { const G = held(), p = put(G.p[0], 0, HOOP - d); p.yaw = 0; G.shooting.aim = () => ({ make: true, x: 0, z: 0 }); G.shooting.shoot(p); G.ev.length = 0; G.sc = left; return G; };
  test('a shot that has left the hand beats it', () => { const G = goUp(.8); until(G, () => G.phase !== 'live', 3); assert.equal(G.phase, 'made'); assert.deepEqual(G.score, [2, 0]); });
  test('one still in the hand doesn’t, though he had gone up: the whistle goes as he lets go', () => {
    for (const [d, name] of [[5, 'shot'], [8, 'shot'], [1.6, 'layup']]) {
      const G = goUp(.2, d), p = G.p[0]; assert.equal(p.act.name, name); until(G, () => G.ball.st === 'free', 2); assert.equal(G.phase, 'dead'); assert.ok(p.act, 'he comes down as usual'); assert.equal(G.msg.txt, 'Shot clock violation'); assert.equal(events(G, 'whistle').length, 1);
      until(G, () => G.phase === 'inb', 4); assert.deepEqual(G.score, [0, 0]); assert.equal(p.st.fga + p.st.pts, 0); assert.equal(G.chart.list.length, 0); assert.equal(G.heat.of(p), 0); assert.equal(G.poss, 1); assert.equal(G.sc, 24); assert.equal(events(G, 'score').length, 0);
    }
  });
  test('when both clocks run out together the horn decides', () => { const G = goUp(.2); G.clock = G.after + .2; until(G, () => G.ball.st === 'free', 2); assert.equal(G.phase, 'live'); assert.equal(G.msg.txt, `Too late, ${G.p[0].name}`); until(G, () => G.per === 2, 6); assert.deepEqual(G.score, [0, 0]); });
  test('the team that keeps the ball after a stoppage has at least 14', () => {
    const G = held(); G.sc = 3; G.dead('Foul', 0); assert.equal(G.next.sc, 14); G.sc = 20; G.dead('Foul', 0); assert.equal(G.next.sc, 20); G.dead('Out of bounds', 1); assert.equal(G.next.sc, 24);
  });
});

describe('a stoppage', () => {
  test('lasts a moment, then the ball comes in from the nearest spot', () => {
    const G = held(); G.ball.x = 7; G.ball.z = 3; G.dead('Out of bounds', 1); assert.deepEqual(G.next.s, G.inbounds.spot(7, 3)); run(G, 1.4); assert.equal(G.phase, 'dead'); run(G, .2); assert.equal(G.phase, 'inb'); assert.equal(G.next, null); assert.ok(names(G).includes('cut'));
  });
  test('cancels whatever the ball handler was doing', () => { const G = held(); G.p[0].act = { name: 'shot' }; G.ball.st = 'act'; G.controls.hold = {}; G.controls.meter = {}; G.dead('x', 1); assert.equal(G.p[0].act, null); assert.equal(G.ball.st, 'hold'); assert.equal(G.controls.hold, null); assert.equal(G.controls.meter, null); });
});

describe('the horn', () => {
  // p[0] goes up `d` metres out with this much time left, and every shot he lets go would drop. more: changes to the game before he does
  const goUp = (left, d = 5, more = () => { }) => { const G = empty({ len: 180 }), p = put(G.p[0], 0, HOOP - d); G.poss = 0; G.give(p, 'hold'); G.per = 1; G.clock = G.after + left; p.yaw = 0; G.shooting.aim = () => ({ make: true, x: 0, z: 0 }); more(G); G.shooting.shoot(p); G.ev.length = 0; return G; };
  const played = G => { until(G, () => G.per === 2, 6); return G; };
  test('a shot still in his hand when it goes doesn’t count, and isn’t in the box score', () => {
    for (const [d, name] of [[5, 'shot'], [1.6, 'layup'], [8, 'shot']]) { const G = goUp(.2, d), p = G.p[0]; assert.equal(p.act.name, name); until(G, () => G.ball.st === 'free', 2); assert.equal(G.toGo, 0); assert.equal(G.msg.txt, `Too late, ${p.name}`); assert.equal(G.per, 1, 'the ball still flies'); played(G); assert.deepEqual(G.score, [0, 0]); assert.equal(p.st.fga + p.st.tpa + p.st.pts, 0); assert.equal(G.chart.list.length, 0); assert.equal(events(G, 'score').length, 0); assert.equal(G.msg.txt, 'End of the 1st quarter'); }
  });
  test('one that has left it does', () => { const G = played(goUp(.8)); assert.deepEqual(G.score, [2, 0]); assert.equal(G.p[0].st.fga, 1); assert.equal(G.msg.txt, `${G.p[0].name} beats the buzzer`); });
  test('a late shot is no basket at the very end either', () => { const G = goUp(.2, 5, G => { G.per = 4; G.clock = .2; G.score = [0, 1]; }); until(G, () => G.over, 6); assert.deepEqual(G.score, [0, 1]); assert.equal(events(G, 'end')[0].win, 1); });
  test('nobody blocks, fouls, goaltends or rebounds after it', () => { const G = goUp(.2, 5, G => { put(G.p[5], 0, HOOP - 4.4); G.defense.blocks = () => assert.fail('blocked'); G.shooting.fouledBy = () => assert.fail('fouled'); }); until(G, () => G.ball.st === 'free', 2); assert.equal(G.goaltending.up(), false); played(G); for (const p of G.p) assert.equal(p.st.reb + p.st.blk, 0); assert.equal(G.heat.of(G.p[0]), 0); });
  test('a free throw is never too late', () => { const G = empty(); G.per = 4; G.clock = 0; G.score = [0, 1]; G.fouls.toLine(G.p[0], 1, 'x'); until(G, () => G.phase === 'ft', 4); G.rnd = () => .3; until(G, () => G.per === 5, 15); assert.deepEqual(G.score, [1, 1]); });
});

describe('quarters', () => {
  const last = (per, o = {}) => { const G = held(o), Q = G.quarters; G.per = per; G.clock = G.o.len * (1 - per / Q) + DT / 2; return G; };
  test('the horn goes when the quarter is up, not at the next stoppage', () => {
    const G = last(1); assert.ok(G.toGo > 0 && G.toGo < DT); G.step(DT); assert.equal(G.phase, 'dead'); assert.equal(G.msg.txt, 'End of the 1st quarter'); assert.equal(G.per, 2); assert.equal(G.toGo, 45); assert.equal(G.clock, 135); assert.equal(events(G, 'buzzer').length, 1); assert.equal(G.over, false);
    until(G, G => G.phase === 'live', 12); assert.equal(events(G, 'buzzer').length, 1);
  });
  test('a full game has four, and half-time in the middle', () => { for (const [k, txt] of [[1, 'End of the 1st quarter'], [2, 'Halftime'], [3, 'End of the 3rd quarter']]) { const G = last(k); G.step(DT); assert.equal(G.msg.txt, txt); } });
  test('a one-minute game has two halves', () => { const G = last(1, { len: 60 }); assert.equal(G.quarters, 2); G.step(DT); assert.equal(G.msg.txt, 'Halftime'); assert.equal(G.per, 2); assert.equal(G.toGo, 30); });
  test('no two quarters share a second: they add up to the game', () => { for (const len of [60, 180, 300, 2880]) { const G = empty({ len }); let sum = 0; for (G.per = 1; G.per <= G.quarters; G.per++) { G.clock = len * (1 - (G.per - 1) / G.quarters); sum += G.toGo; } assert.ok(Math.abs(sum - len) < 1e-6); } });
  test('the first team with the ball starts the first and the last; the other starts the second and third', () => {
    for (const first of [0, 1]) for (const [k, t] of [[1, 1 - first], [2, 1 - first], [3, first]]) { const G = last(k); G.first = first; G.step(DT); assert.equal(G.next.t, t); until(G, G => G.phase === 'inb', 4); assert.equal(G.poss, t); assert.equal(G.sc, 24); }
  });
  test('a shot in the air counts, and is remembered', () => { const G = last(1); inAir(G); G.step(DT); assert.equal(G.toGo, 0); assert.equal(G.phase, 'live'); until(G, G => G.phase === 'dead', 2); assert.deepEqual(G.score, [2, 0]); assert.equal(G.per, 2); assert.equal(G.msg.txt, `${G.p[0].name} beats the buzzer`); });
  test('a miss does not, and nobody rebounds it', () => { const G = last(1); inAir(G, { x: 2 }); until(G, G => G.phase === 'dead', 2); assert.deepEqual(G.score, [0, 0]); assert.equal(G.msg.txt, 'End of the 1st quarter'); assert.equal(events(G, 'rebound').length, 0); });
  test('a pass on its way is dropped', () => { const G = held(); put(G.p[1], 6, 0); G.passing.pass(G.p[0], G.p[1]); until(G, G => G.ball.st === 'pass', 1); G.clock = G.after + DT / 2; G.step(DT); assert.equal(G.phase, 'dead'); run(G, 1); assert.equal(G.ball.own, null); });
  test('free throws are taken first', () => {
    const G = last(1); G.fouls.pending = { p: G.p[0], e: G.p[5], t: 0, shot: {} }; G.finish(); assert.equal(G.per, 1); G.fouls.pending = null; G.clock = G.after; G.fouls.toLine(G.p[0], 2, 'x'); G.finish(); assert.equal(G.per, 1); G.rnd = () => .3; until(G, G => G.per === 2, 15); assert.deepEqual(G.score, [2, 0]);
  });
  test('a whistle after the horn does not bring another throw-in', () => { const G = last(1); G.clock = G.after; G.dead('Offensive foul', 1); until(G, G => G.per === 2, 3); assert.equal(G.phase, 'dead'); assert.equal(G.msg.txt, 'End of the 1st quarter'); });
  test('no quarter break in overtime, which counts as a period of its own', () => { const G = empty(); G.per = 4; G.clock = 0; G.finish(); assert.equal(G.msg.txt, 'Overtime'); assert.equal(G.per, 5); assert.equal(G.toGo, 60); G.clock = 0; G.finish(); assert.equal(G.per, 6); assert.equal(G.toGo, 60); });
  test('never happens in an endless game', () => { const G = held({ len: 1e9 }); run(G, 1); assert.equal(G.per, 1); });
  test('everyone gets his breath back, most of all at half-time', () => {
    const gain = k => { const G = last(k); G.p.forEach(p => { p.en = .3; p.cap = .8; }); G.bench.fuel['0-7'] = { en: .2, cap: .6 }; G.finish(); assert.ok(G.bench.fuel['0-7'].en > .2); return G.p[0].en - .3; }; assert.ok(gain(1) > .1); assert.ok(gain(2) > gain(1));
  });
});

describe('the end', () => {
  test('the team in front wins and nothing moves the score afterwards', () => {
    for (const [score, win] of [[[2, 0], 0], [[4, 9], 1]]) { const G = held(); G.per = 4; G.score = [...score]; G.clock = DT / 2; G.step(DT); assert.equal(G.over, true); assert.equal(G.phase, 'end'); assert.equal(events(G, 'buzzer').length, 1); assert.deepEqual(events(G, 'end'), [{ n: 'end', win }]); run(G, 2); assert.deepEqual(G.score, score); assert.equal(events(G, 'end').length, 1); }
  });
  test('winners cheer, losers do not', () => { const G = held(); G.per = 4; G.score = [2, 0]; G.finish(); for (const p of G.p) assert.equal(/cheer|arms|pump|clap/.test(p.emo), p.team === 0, p.emo); });
  test('a tie goes to a one-minute overtime, with either side starting', () => {
    for (const [r, t] of [[.4, 0], [.6, 1]]) { const G = held(); G.per = 4; G.rnd = () => r; G.finish(); assert.equal(G.over, false); assert.equal(G.clock, 60); assert.equal(G.msg.txt, 'Overtime'); assert.equal(G.next.t, t); until(G, G => G.phase === 'inb', 3); assert.equal(G.poss, t); }
  });
  test('overtime is five minutes in a full game, and in proportion in a shorter one, down to one', () => { for (const [len, ot] of [[60, 60], [180, 60], [720, 75], [1440, 150], [2880, 300]]) { const G = empty({ len }); G.per = G.quarters; G.clock = 0; G.finish(); assert.equal(G.clock, ot, `${len} s`); assert.equal(G.toGo, ot); } });
  test('a shot in the air at the buzzer counts', () => { const G = empty(); G.per = 4; G.score = [0, 1]; G.clock = DT / 2; inAir(G); until(G, G => G.over, 2); assert.deepEqual(G.score, [2, 1]); assert.equal(events(G, 'end')[0].win, 0); assert.equal(events(G, 'buzzer').length, 1); });
  test('a miss at the buzzer ends it', () => { const G = empty(); G.per = 4; G.score = [0, 1]; G.clock = DT / 2; inAir(G, { x: 2 }); until(G, G => G.over, 2); assert.deepEqual(G.score, [0, 1]); });
  test('free throws are still taken after time runs out', () => {
    const G = empty(); G.per = 4; G.clock = 0; G.score = [0, 1]; G.fouls.pending = { p: G.p[0], e: G.p[5], t: 0, shot: {} }; G.finish(); assert.equal(G.over, false); G.fouls.pending = null; G.fouls.toLine(G.p[0], 2, 'x'); G.finish(); assert.equal(G.over, false);
    until(G, G => G.phase === 'ft', 4); G.rnd = () => .3; until(G, G => G.over, 15); assert.deepEqual(G.score, [2, 1]);
  });
});

test('the shooting foul stops the clock before the shot comes down', () => {
  const G = held(); G.per = 4; G.clock = .42; inAir(G);
  G.fouls.onShot(G.p[5], G.p[0], G.ball.shot);
  until(G, () => G.phase === 'ft', 5);
  assert.equal(G.clock, .42); assert.equal(G.score[0], 2); assert.ok(!names(G).includes('buzzer'));
});

test('a late timeout cannot advance a frontcourt inbound', () => {
  const G = held({ user: true }); G.per = 4; G.clock = 10; G.ball.z = 1.5;
  assert.ok(G.coaching.timeout(0)); assert.equal(G.next.s.z, 1.5);
});
