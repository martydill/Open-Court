// What the buttons and the stick do, and practice mode.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { game, empty, put, run, until, events, names, HOOP, DT, CT, dist } from '../helpers.js';

const mine = (z = 6) => { const G = empty({ user: true }), p = put(G.p[0], 0, z); G.poss = 0; G.give(p, 'drib'); G.ev.length = 0; return [G, p]; };
const theirs = () => { const G = empty({ user: true }); put(G.p[0], 0, -4); put(G.p[5], 0, -3); G.poss = 1; G.give(G.p[5], 'drib'); G.ctrl = G.p[0]; G.ev.length = 0; return G; };

describe('with the ball', () => {
  test('shoot: hold to rise, let go to release', () => { const [G, p] = mine(); G.controls.press('shoot'); assert.equal(p.act.name, 'shot'); assert.equal(G.controls.hold, p.act); assert.equal(p.act.let, null); run(G, .3); assert.ok(G.controls.meter.v > 0); G.controls.release('shoot'); assert.equal(G.controls.hold, null); const l = p.act.let; assert.ok(l > .2 && l < .4); run(G, .1); assert.equal(p.act.let, l); until(G, () => G.ball.shot, 1); assert.equal(events(G, 'shot').length, 1); });
  test('the meter fades after a moment', () => { const [G] = mine(); G.controls.press('shoot'); run(G, .3); G.controls.release('shoot'); until(G, () => G.controls.meter && G.controls.meter.res, 1); until(G, () => !G.controls.meter, 2); });
  test('pass goes where the stick points', () => { const f = inp => { const [G, p] = mine(); put(G.p[1], 5, 6); put(G.p[2], -5, 6); G.controls.stick = inp; G.controls.press('pass'); return p.act.to.id; }; assert.equal(f({ x: 1, z: 0 }), 1); assert.equal(f({ x: -1, z: 0 }), 2); });
  describe('aiming a pass', () => {
    const five = (set = () => { }) => { const [G, p] = mine(); put(G.p[1], 5, 10); put(G.p[2], -5, 10); put(G.p[3], 6, 2); put(G.p[4], -6, 2); set(G); return [G, p]; }, stick = (x, z) => ({ x, z, sprint: false });
    const to = (x, z, set) => { const [G, p] = five(set); G.controls.stick = stick(x, z); G.controls.press('pass'); return p.act.to.id; };
    test('it goes to the man nearest the way the stick points', () => { for (const [x, z, id] of [[.8, .5, 1], [-.5, .7, 2], [.9, -.4, 3], [-.3, -.4, 4]]) assert.equal(to(x, z), id); });
    test('even if he is covered and the others are open', () => { assert.equal(to(.7, .6, G => put(G.p[6], 4.6, 9.6)), 1); });
    test('of two men in much the same direction, the open one', () => { for (const [open, id] of [[5, 2], [3, 1]]) assert.equal(to(.7, .7, G => { put(G.p[1], 5, 10.5); put(G.p[2], 3, 9.3); put(G.p[6], open, open === 5 ? 11.2 : 9.9); }), id); });
  });
  test('without the stick it goes to an open man, not a covered one', () => { const [G, p] = mine(); put(G.p[1], 5, 8); put(G.p[2], -5, 8); put(G.p[6], 5, 8.7); G.controls.press('pass'); assert.equal(p.act.to.id, 2); });
  test('tapping a team-mate at the free-throw line, or one who isn’t playing, does nothing', () => {
    const G = empty({ user: true }); G.freeThrows.setup({ p: G.p[0], n: 2 }); G.controls.tapPass(G.p[3]); assert.equal(G.p[0].act, null); run(G, 2); assert.equal(G.ball.own, G.p[0]); assert.equal(G.phase, 'ft');
    const H = game({ user: true, solo: true }); H.controls.tapPass(H.p[3]); assert.equal(H.p[0].act, null);
  });
  test('tapping a team-mate passes to him; tapping an opponent does nothing', () => { let [G, p] = mine(); G.controls.tapPass(G.p[3]); assert.equal(p.act.to.id, 3);[G, p] = mine(); G.controls.tapPass(G.p[7]); G.controls.tapPass(p); assert.equal(p.act, null); });
  test('move is a dribble move', () => { const [G, p] = mine(); G.controls.press('move'); assert.ok(p.cr); });
  test('screen calls a pick, and again waves it off', () => { const [G] = mine(); G.controls.press('screen'); assert.ok(G.picks.cur); G.controls.press('screen'); assert.equal(G.picks.cur, null); });
  test('nothing works while stunned or at a stoppage', () => { for (const f of [(G, p) => { p.stun = 1; }, G => { G.phase = 'dead'; }]) for (const b of ['shoot', 'pass', 'move', 'screen']) { const [G, p] = mine(); f(G, p); G.controls.press(b); assert.ok(!p.act && !p.cr && !G.picks.cur, b); } });
});

describe('receiving a pass', () => {
  const incoming = () => {
    const [G, p] = mine(), q = put(G.p[1], 4, 6);
    G.passing.pass(p, q); until(G, () => G.ball.st === 'pass', 1);
    assert.equal(G.ctrl, q); return [G, q];
  };
  test('hold Shoot to rise on the catch, then time the release', () => {
    const [G, q] = incoming(); G.controls.press('shoot'); assert.equal(q.act, null);
    until(G, () => G.ball.own === q, 2);
    assert.equal(q.act.name, 'shot'); assert.equal(G.controls.hold, q.act);
    run(G, .3); G.controls.release('shoot'); assert.ok(q.act.let > .2 && q.act.let < .4);
    until(G, () => G.ball.shot, 1); assert.equal(events(G, 'shot').length, 1);
  });
  test('letting go before the catch or pausing cancels the shot', () => {
    for (const cancel of [C => C.release('shoot'), C => C.ease()]) {
      const [G, q] = incoming(); G.controls.press('shoot'); cancel(G.controls);
      until(G, () => G.ball.own === q, 2); assert.equal(q.act, null); assert.equal(G.controls.hold, null);
    }
  });
  test('pass and move cannot switch away or reach for a steal', () => {
    const [G, q] = incoming(); G.controls.press('move'); assert.ok(!q.rt);
    G.controls.press('pass'); assert.equal(G.ctrl, q); assert.equal(events(G, 'switch').length, 0);
  });
  test('an interception clears the request even if Shoot stays down until the next catch', () => {
    const [G, q] = incoming(), b = G.ball, d = put(G.p[5], b.x, b.z);
    G.controls.press('shoot'); b.pass.t = .1; G.rnd = () => 0;
    assert.ok(G.flight.intercepted(b, b.pass)); assert.equal(b.own, d);
    put(d, 6, -8); const p = put(G.p[2], 1, 5); G.give(p); G.passing.pass(p, q);
    until(G, () => b.own === q, 2); assert.equal(q.act, null); assert.equal(G.controls.hold, null);
  });
});

describe('without the ball', () => {
  test('shoot jumps, move reaches', () => { let G = theirs(); G.controls.press('shoot'); assert.equal(G.p[0].act.name, 'block'); G = theirs(); G.controls.press('move'); assert.ok(G.p[0].rt > 0); });
  test('pass switches to the man nearest the ball', () => { const G = theirs(); put(G.p[0], 0, 8); put(G.p[3], 1, -3); G.controls.press('pass'); assert.equal(G.ctrl, G.p[3]); assert.deepEqual(names(G), ['switch']); G.controls.press('pass'); assert.notEqual(G.ctrl, G.p[3], 'and on to someone else'); });
  test('you cannot switch away while your own team has it', () => { const [G] = mine(); G.ctrl = G.p[1]; G.controls.swap(); assert.equal(G.ctrl, G.p[1]); });
});

describe('movement', () => {
  const go = (inp, set = () => { }, sec = 1) => { const [G, p] = mine(0); set(p, G); G.controls.stick = { x: 0, z: 0, sprint: false, ...inp }; run(G, sec); return [p, G]; };
  test('the stick moves him that way, sprinting is faster', () => { const [a] = go({ x: 1 }), [b] = go({ x: 1, sprint: true }); assert.ok(a.vx > 3 && Math.abs(a.vz) < .2); assert.ok(b.vx > a.vx * 1.2); });
  test('half a push is slower than a full one', () => assert.ok(go({ x: .5 })[0].vx < go({ x: 1 })[0].vx * .7));
  test('letting go stops him', () => { const [p, G] = go({ x: 1 }); G.controls.stick = { x: 0, z: 0 }; run(G, .5); assert.ok(Math.abs(p.vx) < .01); const x = p.x; run(G, .5); assert.ok(Math.abs(p.x - x) < .01); });
  test('close to the ball on defence he squares up to it, unless he sprints', () => { const f = sprint => { const G = theirs(); G.offense.handler = () => ({ x: 0, z: 0 }); put(G.p[0], 0, -4.6); G.controls.stick = { x: 1, z: 0, sprint }; run(G, .35); const p = G.p[0], b = G.p[5], to = Math.atan2(b.x - p.x, b.z - p.z); return Math.abs(Math.atan2(Math.sin(to - p.yaw), Math.cos(to - p.yaw))); }; assert.ok(f(false) < .5); assert.ok(f(true) > .8); });
  test('stunned he hardly moves', () => assert.ok(go({ x: 1 }, p => { p.stun = 2; })[0].vx < 1.5));
  test('he turns to face where he runs', () => { const [p] = go({ x: 1 }); assert.ok(Math.abs(p.yaw - Math.PI / 2) < .2); });
  test('moving starts the dribble', () => { const [, G] = go({ x: 1 }, (p, G) => { G.ball.st = 'hold'; }, .1); assert.equal(G.ball.st, 'drib'); });
  test('the dribble bounces between hand and floor', () => { const [G] = mine(0); let lo = 9, hi = 0; run(G, .5); for (let i = 0; i < 120; i++) { G.step(DT); lo = Math.min(lo, G.ball.y); hi = Math.max(hi, G.ball.y); assert.ok(dist(G.ball, G.p[0]) < 1.2); } assert.ok(lo < .25 && lo >= CT.B - 1e-9, `low ${lo}`); assert.ok(hi > .6 && hi < 1.3, `high ${hi}`); assert.ok(events(G, 'bounce').length >= 2); });
});

describe('practice', () => {
  const solo = (o = {}) => { const G = game({ user: true, solo: true, ...o }); G.ev.length = 0; return G; };
  test('one player with the ball, no clock, nobody else', () => { const G = solo({ who: 3 }); assert.equal(G.practice.man, G.p[3]); assert.equal(G.ctrl, G.practice.man); assert.equal(G.ball.own, G.practice.man); assert.equal(G.p.filter(p => !p.off).length, 1); run(G, 1); assert.equal(G.clock, 180); assert.equal(G.sc, 24); G.practice.man.en = .1; assert.equal(G.fatigue.tired(G.practice.man), 0); });
  test('both hoops are live, whichever end you are at', () => { const G = solo(); G.practice.man.z = -8; G.step(DT); assert.equal(G.hoop(0), -HOOP); G.practice.man.z = 0; G.step(DT); assert.equal(G.hoop(0), HOOP); });
  const shot = (G, ok, pts = 2) => { Object.assign(G.ball, { st: 'free', own: null, x: ok ? 0 : 1.5, y: 3.4, z: HOOP, vx: 0, vy: -1, vz: 0, t: 1, shot: { by: G.practice.man, pts, team: 0, d: 5, x: 0, z: 7 } }); const n = events(G, 'mark').length; until(G, () => events(G, 'mark').length > n, 3); };
  test('keeps makes, threes, streak and best', () => {
    const G = solo({ ret: false }); G.practice.man.x = -6; shot(G, true); shot(G, true, 3); assert.deepEqual([G.practice.stats.a, G.practice.stats.m, G.practice.stats.ta, G.practice.stats.tm, G.practice.stats.streak, G.practice.stats.best], [2, 2, 1, 1, 2, 2]); shot(G, false, 3); assert.deepEqual([G.practice.stats.a, G.practice.stats.m, G.practice.stats.ta, G.practice.stats.tm, G.practice.stats.streak, G.practice.stats.best], [3, 2, 2, 1, 0, 2]); assert.deepEqual(events(G, 'mark').map(e => e.ok), [true, true, false]); assert.deepEqual(G.score, [0, 0]);
  });
  test('changing shooters cancels an unfinished three without spoiling a streak', () => {
    const G = solo(), R = G.practice.stats;
    shot(G, true); G.practice.start(0); G.controls.press('shoot');
    until(G, () => R.cur, 2); assert.equal(R.cur.pts, 3); assert.ok(!R.cur.done);
    G.practice.start(1); run(G, .5);
    assert.deepEqual([R.a, R.m, R.ta, R.streak], [1, 1, 0, 1]); assert.equal(G.ball.own, G.p[1]);
  });
  test('changing spots cancels the shot queued during a behind-the-back dribble', () => {
    const G = solo(), p = G.ctrl;
    G.moves.cross(p, 'behind'); run(G, .2); G.controls.press('shoot'); assert.ok(G.controls.later);
    G.controls.press('pass'); G.controls.release('shoot'); run(G, .2);
    assert.equal(p.act, null); assert.equal(G.controls.later, null); assert.equal(G.ball.own, p);
  });
  test('moving to a new spot starts a fresh dribble sequence', () => {
    const G = solo(); G.controls.press('move'); G.controls.press('pass'); G.controls.press('move');
    assert.ok(G.ctrl.cr); assert.ok(!G.ctrl.sp);
  });
  test('the ball comes back to your hands', () => { const G = solo(); Object.assign(G.ball, { st: 'free', own: null, x: 3, y: .2, z: 11, vx: 0, vy: 0, vz: 0, shot: null }); until(G, () => G.ball.st === 'pass', 3); until(G, () => G.ball.own === G.practice.man, 3); });
  test('unless ball return is off, until you ask for it', () => { const G = solo({ ret: false }); Object.assign(G.ball, { st: 'free', own: null, x: 3, y: .2, z: 11, vx: 0, vy: 0, vz: 0, shot: null }); run(G, 4); assert.equal(G.ball.st, 'free'); G.controls.press('pass'); assert.equal(G.ball.st, 'pass'); });
  test('pass with the ball moves to the next spot and round again', () => { const G = solo(), seen = []; for (let i = 0; i < 7; i++) { G.controls.press('pass'); seen.push(`${G.practice.man.x},${G.practice.man.z.toFixed(2)}`); assert.equal(G.ball.own, G.practice.man); } assert.equal(new Set(seen).size, 6); assert.equal(seen[0], seen[6]); });
  test('you can walk off the court but not through the hall walls', () => { const G = solo(); G.controls.stick = { x: 1, z: 0, sprint: true }; run(G, 6); assert.equal(G.phase, 'live'); assert.ok(G.practice.man.x > CT.X && G.practice.man.x <= CT.X + 2.3); });
  test('he goes round whatever the basket stands on, which is narrow outside and nothing at all in a school', () => {
    const under = (stand, x) => { const G = solo({ stand }), p = G.practice.man; Object.assign(p, { x, z: 16.5 }); G.movement.keepInGym(p); return p.x; }; assert.deepEqual([under(undefined, .3), under(undefined, -.3)], [.95, -.95]); assert.deepEqual([under(.42, .3), under(.42, .6)], [.42, .6]); assert.equal(under(0, .3), .3);
  });
  test('a loose ball stays in the hall', () => { const G = solo({ ret: false }); Object.assign(G.ball, { st: 'free', own: null, x: 10, y: 2, z: 18, vx: 9, vy: 2, vz: 9, shot: null }); run(G, 2); assert.ok(Math.abs(G.ball.x) <= 10.5 && Math.abs(G.ball.z) <= 18.4); assert.equal(G.phase, 'live'); });
  test('no fouls and no fatigue', () => { const G = solo(); G.shooting.shoot(G.practice.man); G.rnd = () => 0; until(G, () => G.ball.shot, 1); assert.equal(G.fouls.pending, null); assert.equal(G.practice.man.en, 1); });
});
