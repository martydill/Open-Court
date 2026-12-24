// Game clock, shot clock, periods, overtime and the final buzzer.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { game, empty, run, until, events, names, HOOP, DT } from '../helpers.js';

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
  test('runs only while somebody has the ball', () => { const G = held(); G.step(DT); assert.ok(G.sc < 24); const H = empty(); H.step(DT); assert.equal(H.sc, 24); });
  test('ticks once with five seconds left', () => { const G = held(); G.sc = 5 + DT / 2; G.step(DT); G.step(DT); assert.equal(events(G, 'tick').length, 1); });
  test('running out hands the ball to the other team', () => {
    const G = held(); G.sc = DT / 2; G.step(DT); assert.equal(G.phase, 'dead'); assert.equal(G.msg.txt, 'Shot clock violation'); assert.ok(names(G).includes('whistle'));
    until(G, G => G.phase === 'inb', 3); assert.equal(G.poss, 1); assert.equal(G.sc, 24);
  });
  test('a shot already going up beats it', () => { const G = held(); G.ball.st = 'act'; G.p[0].act = { name: 'shot', ...G.shooting.formOf(G.p[0]), t: .1, rate: 1, rel: .636, yaw: 0, x: 0, z: 0, mv: [0, 0], sp: 0, let: .576 }; G.sc = DT / 2; G.step(DT); assert.equal(G.phase, 'live'); });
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

describe('periods', () => {
  const at = (G, clock) => { G.clock = clock; G.phase = 'made'; G.pt = .5; G.poss = 1; G.breaks(); return G; };
  test('a full game has four quarters', () => {
    const G = empty(); at(G, 134); assert.equal(G.per, 2); assert.equal(G.msg.txt, 'End of the 1st quarter'); at(G, 89); assert.equal(G.msg.txt, 'Halftime'); at(G, 44); assert.equal(G.msg.txt, 'End of the 3rd quarter'); assert.equal(G.per, 4);
    assert.equal(G.phase, 'dead'); assert.equal(G.next.t, 1);
  });
  test('a one-minute game has two halves', () => { const G = empty({ len: 60 }); at(G, 31); assert.equal(G.per, 1); at(G, 29); assert.equal(G.per, 2); assert.equal(G.msg.txt, 'Halftime'); });
  test('no break before its time, twice, or while the ball is live', () => {
    const G = empty(); at(G, 136); assert.equal(G.phase, 'made'); G.phase = 'live'; G.clock = 100; G.breaks(); assert.equal(G.per, 1); at(G, 100); assert.equal(G.per, 2); G.phase = 'made'; G.breaks(); assert.equal(G.phase, 'made');
  });
  test('waits for free throws', () => { const G = empty(); G.fouls.pending = {}; at(G, 100); assert.equal(G.per, 1); G.fouls.pending = null; G.next = { ft: {} }; at(G, 100); assert.equal(G.per, 1); });
  test('there is no quarter break in overtime', { todo: 'when the last quarter had no stoppage, per is still 3 and breaks() announces it during overtime' }, () => {
    const G = empty(); G.per = 3; G.finish(); assert.equal(G.msg.txt, 'Overtime'); G.next = null; at(G, 40); assert.equal(G.msg.txt, 'Overtime');
  });
  test('never happens in an endless game', () => { const G = empty({ len: 1e9 }); at(G, 5e8); assert.equal(G.per, 1); });
  test('everyone gets his breath back, most of all at half-time', () => {
    const gain = clock => { const G = empty(); if (clock < 90) G.per = 2; G.p.forEach(p => { p.en = .3; p.cap = .8; }); G.bench.fuel['0-7'] = { en: .2, cap: .6 }; at(G, clock); assert.ok(G.bench.fuel['0-7'].en > .2); return G.p[0].en - .3; }; assert.ok(gain(130) > .1); assert.ok(gain(80) > gain(130));
  });
});

describe('the end', () => {
  test('the team in front wins and nothing moves the score afterwards', () => {
    for (const [score, win] of [[[2, 0], 0], [[4, 9], 1]]) { const G = held(); G.score = [...score]; G.clock = DT / 2; G.step(DT); assert.equal(G.over, true); assert.equal(G.phase, 'end'); assert.equal(events(G, 'buzzer').length, 1); assert.deepEqual(events(G, 'end'), [{ n: 'end', win }]); run(G, 2); assert.deepEqual(G.score, score); assert.equal(events(G, 'end').length, 1); }
  });
  test('winners cheer, losers do not', () => { const G = held(); G.score = [2, 0]; G.finish(); for (const p of G.p) assert.equal(/cheer|arms|pump|clap/.test(p.emo), p.team === 0, p.emo); });
  test('a tie goes to a one-minute overtime, with either side starting', () => {
    for (const [r, t] of [[.4, 0], [.6, 1]]) { const G = held(); G.per = 4; G.rnd = () => r; G.finish(); assert.equal(G.over, false); assert.equal(G.clock, 60); assert.equal(G.msg.txt, 'Overtime'); assert.equal(G.next.t, t); until(G, G => G.phase === 'inb', 3); assert.equal(G.poss, t); }
  });
  test('a shot in the air at the buzzer counts', () => { const G = empty(); G.score = [0, 1]; G.clock = DT / 2; inAir(G); until(G, G => G.over, 2); assert.deepEqual(G.score, [2, 1]); assert.equal(events(G, 'end')[0].win, 0); assert.equal(events(G, 'buzzer').length, 1); });
  test('a miss at the buzzer ends it', () => { const G = empty(); G.score = [0, 1]; G.clock = DT / 2; inAir(G, { x: 2 }); until(G, G => G.over, 2); assert.deepEqual(G.score, [0, 1]); });
  test('free throws are still taken after time runs out', () => {
    const G = empty(); G.clock = 0; G.score = [0, 1]; G.fouls.pending = { p: G.p[0], e: G.p[5], t: 0, shot: {} }; G.finish(); assert.equal(G.over, false); G.fouls.pending = null; G.fouls.toLine(G.p[0], 2, 'x'); G.finish(); assert.equal(G.over, false);
    until(G, G => G.phase === 'ft', 4); G.rnd = () => .3; until(G, G => G.over, 15); assert.deepEqual(G.score, [2, 1]);
  });
});
