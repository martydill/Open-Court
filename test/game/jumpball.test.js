// The jump ball that starts a game, and any overtime.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { events, game, run, until } from '../helpers.js';
import { WAIT } from '../../src/game/jumpball.js';

const toss = (o = {}) => { const G = game({ tip: true, ...o }); G.ev.length = 0; return G; };
// the user's man jumps `late` seconds after the best moment
const timed = (late, o = {}) => { const G = toss({ user: true, ...o }), J = G.jumpBall, best = J.time(J.height(G.ctrl)) - .41 / 1.12; until(G, () => J.cur.t >= best + late, 3); G.controls.press('shoot'); until(G, G => G.phase !== 'tip', 4); return G; };

describe('a jump ball', () => {
  test('starts a game only when asked for, and never a practice', () => { assert.equal(toss().phase, 'tip'); assert.equal(game().phase, 'live'); assert.equal(toss({ solo: true, user: true }).phase, 'live'); });
  test('the two who reach highest jump, facing each other over the middle', () => {
    const G = toss(), J = G.jumpBall, [a, b] = J.cur.men; for (const m of [a, b]) for (const p of G.team(m.team)) assert.ok(J.height(p) <= J.height(m)); assert.ok(a.z < 0 && b.z > 0 && a.x === 0); assert.ok(Math.cos(a.yaw) > .99 && Math.cos(b.yaw) < -.99);
  });
  test('everybody else is outside the circle, and nobody stands on anybody', () => { const G = toss(), out = G.p.filter(p => !G.jumpBall.cur.men.includes(p)); assert.equal(out.length, 8); for (const p of out) { assert.ok(Math.hypot(p.x, p.z) > 1.9); for (const q of out) if (p !== q) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 1.2); } });
  test('the clock and the shot clock wait for a hand on the ball', () => { const G = toss(); until(G, G => G.phase !== 'tip', 4); assert.equal(G.clock, G.o.len); assert.equal(G.sc, 24); run(G, .5); assert.ok(G.clock < G.o.len); });
  test('the ball goes to a teammate of whoever wins it, and that team has it first', () => {
    for (let seed = 1; seed < 12; seed++) { const G = toss({ seed }), men = G.jumpBall.cur.men; until(G, G => G.phase !== 'tip', 4); const by = G.p[events(G, 'tip')[0].by], to = G.ball.pass.to; assert.ok(men.includes(by)); assert.equal(to.team, by.team); assert.notEqual(to, by); assert.equal(G.first, by.team); assert.equal(G.poss, by.team); until(G, G => G.ball.own, 2); assert.equal(G.ball.own, to); assert.equal(G.passing.last, null); }
  });
  test('it is not touched on its way up', () => { const G = toss(), J = G.jumpBall; J.cur.at = [.1, .1]; until(G, G => G.jumpBall.cur.t > 0 && G.ball.vy < 0, 3, G => assert.equal(G.phase, 'tip')); });
  test('either team can win it, and height helps', () => { const wins = tall => { let n = 0; for (let seed = 1; seed <= 30; seed++) { const G = toss({ seed }), m = G.jumpBall.cur.men; m[0].s = 1.05 + tall; m[1].s = 1.05; until(G, G => G.phase !== 'tip', 4); n += G.poss === 0; } return n; }; const even = wins(0), tall = wins(.05); assert.ok(even > 5 && even < 25, `${even} of 30`); assert.ok(tall > even, `${tall} against ${even}`); });
  test('missed by both, it is anybody\'s', () => { const G = toss(); G.jumpBall.cur.at = [null, null]; let own = false; until(G, G => G.phase === 'live', 4, G => { own ||= G.phase === 'tip' && !!G.ball.own; }); assert.ok(!own); until(G, G => G.ball.own, 6); assert.equal(events(G, 'tip').length, 0); });
});

describe('a jump ball for the user', () => {
  test('he plays the man who jumps', () => { const G = toss({ user: true }); assert.equal(G.ctrl, G.jumpBall.cur.men[0]); });
  test('Shoot jumps, once', () => { const G = toss({ user: true }), c = G.ctrl; G.controls.press('shoot'); assert.equal(c.act, null); run(G, WAIT + .2); G.controls.press('shoot'); assert.equal(c.act.name, 'block'); until(G, () => !c.act, 2); G.controls.press('shoot'); assert.equal(c.act, null); });
  test('other buttons do nothing yet', () => { const G = toss({ user: true }), c = G.ctrl; for (const b of ['pass', 'move', 'screen']) G.controls.press(b); run(G, .1); assert.equal(G.ctrl, c); assert.equal(c.act, null); assert.equal(G.phase, 'tip'); });
  test('good timing beats a man of the same height, and bad timing loses to him', () => { const won = late => { let n = 0; for (let seed = 1; seed <= 20; seed++) n += timed(late, { seed }).poss === 0; return n; }; assert.ok(won(0) >= 14, `${won(0)}`); assert.ok(won(-.3) <= 2, `${won(-.3)}`); });
  test('left alone, his man still jumps', () => { const G = toss({ user: true }), c = G.ctrl; until(G, () => c.act, 3); });
  test('he goes on as whoever gets the ball, or as the man guarding him', () => { const seen = new Set(); for (let seed = 1; seed < 20; seed++) { const G = timed(.02, { seed }), to = G.ball.pass.to; seen.add(G.poss); assert.equal(G.ctrl, G.poss ? G.guard(to) : to); } const G = timed(-.4), to = G.ball.pass.to; assert.equal(G.poss, 1); assert.equal(G.ctrl, G.guard(to)); });
});

describe('overtime', () => {
  const level = o => { const G = game({ len: 60, ...o }); G.phase = 'live'; G.per = 2; G.score = [10, 10]; G.clock = 0; G.ev.length = 0; G.finish(); return G; };
  test('starts with a jump ball too', () => { const G = level({ tip: true }); assert.equal(G.phase, 'dead'); assert.match(G.msg.txt, /Overtime/); until(G, G => G.phase !== 'dead', 4); assert.equal(G.phase, 'tip'); const first = G.first; until(G, G => G.phase === 'live', 4); assert.equal(G.first, first); assert.equal(G.per, 3); });
  test('or with a throw-in, without them', () => { const G = level({}); until(G, G => G.phase !== 'dead', 4); assert.equal(G.phase, 'inb'); });
  test('asking for a timeout before the jump preserves both the timeout and the jump', () => {
    const G = level({ tip: true }), left = G.coaching.left[0];
    assert.ok(left > 0); assert.equal(G.coaching.timeout(0), false); assert.equal(G.coaching.left[0], left);
    until(G, G => G.phase !== 'dead', 4); assert.equal(G.phase, 'tip');
  });
});
