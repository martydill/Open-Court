// A hand on a shot that is on its way down to the basket.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { CT, HOOP, empty, events, put, run, until } from '../helpers.js';

// A shot by team 0 just above the ring and coming down on it, with p.who in the air beside it. shot, ball: anything different about them
const above = ({ who = 9, o = {}, shot = {}, ball = {}, late = true } = {}) => {
  const G = empty(o), p = put(G.p[who], .3, HOOP - .3, { s: 1.09 }); G.phase = 'live'; G.poss = 0; G.sc = 9; G.rnd = () => .99; if (o.user) G.ctrl = p; G.defense.jump(p); p.act.t = .45;
  Object.assign(G.ball, { x: 0, y: 3.2, z: HOOP - .1, vx: 0, vy: -1, vz: .2, t: 1, st: 'free', shot: { by: G.p[1], pts: 3, team: 0, d: 7.5, make: true, ...shot }, ...ball }); G.p[1].st.fga = 1; p.act.lift = .22;
  if (late) { G.goaltending.seen = G.ball.shot; G.goaltending.late = { q: p, s: G.ball.shot, at: 9, a: p.act }; } return [G, p];
};
const called = G => events(G, 'goaltend').length > 0;

describe('goaltending', () => {
  test('by a defender: the basket counts, and his team throws in from under it', () => {
    const [G, p] = above(); run(G, .1); assert.deepEqual(events(G, 'goaltend')[0], { n: 'goaltend', by: p.id, off: false }); assert.equal(events(G, 'score')[0].given, true); assert.deepEqual(G.score, [3, 0]); assert.equal(G.p[1].st.pts, 3); assert.equal(G.p[1].st.fgm, 1); assert.equal(G.p[1].st.tpm, 1); assert.match(G.msg.txt, new RegExp(`Goaltending on ${p.name}`)); assert.equal(G.phase, 'dead');
    until(G, G => G.phase === 'inb', 3); assert.equal(G.inbounds.cur.p.team, 1); assert.ok(G.inbounds.cur.z > CT.Z); assert.deepEqual(G.score, [3, 0]);
  });
  test('by a teammate of the shooter: no basket, and the other team\'s ball', () => { const [G, p] = above({ who: 4 }); run(G, .1); assert.ok(events(G, 'goaltend')[0].off); assert.match(G.msg.txt, new RegExp(`Offensive goaltending on ${p.name}`)); run(G, 1); assert.deepEqual(G.score, [0, 0]); assert.equal(G.p[1].st.fgm, 0); until(G, G => G.phase === 'inb', 3); assert.equal(G.inbounds.cur.p.team, 1); });
  test('the pass before it is still an assist', () => { const [G] = above(); G.passing.last = { from: G.p[0], to: G.p[1], t: G.t }; run(G, .1); assert.equal(G.p[0].st.ast, 1); });
  test('with a foul on the shot he goes to the line for one more', () => { const [G] = above(); G.fouls.pending = { p: G.p[1], e: G.p[6], shot: G.ball.shot, t: 0 }; run(G, .1); assert.ok(called(G)); until(G, G => G.phase === 'ft', 4); assert.equal(G.freeThrows.cur.n, 1); assert.equal(G.freeThrows.cur.p, G.p[1]); assert.deepEqual(G.score, [3, 0]); });
  test('with no time left it counts, and then the game is over', () => { const [G] = above({ o: { len: 60 } }); G.per = 2; G.clock = 0; run(G, .1); assert.deepEqual(G.score, [3, 0]); until(G, G => G.over, 4); assert.deepEqual(G.score, [3, 0]); });
  test('a ball knocked away after the whistle can\'t score', () => { const [G] = above({ who: 4 }); run(G, .1); Object.assign(G.ball, { x: 0, y: 3.4, z: HOOP, vx: 0, vy: -2, vz: 0 }); run(G, .4); assert.deepEqual(G.score, [0, 0]); });
  test('no interference outside the cylinder after rim contact, on the way up, below the ring, wide or on a dunk', () => {
    const no = (what, o) => { const [G] = above(o); assert.equal(G.goaltending.falling(), false, what); G.goaltending.step(); assert.ok(!called(G), what); }; no('hit', { shot: { hit: true }, ball: { x: .5 } }); no('up', { ball: { vy: 1 } }); no('below', { ball: { y: 3 } }); no('wide', { ball: { vx: 14 } }); no('free throw', { shot: { ft: true }, ball: { x: 1 } }); no('dunk', { shot: { dunk: true } }); no('practice', { o: { solo: true, user: true } });
  });
  test('the user touches whatever he jumps into, the others keep their hands away', () => { const [U] = above({ o: { user: true }, who: 4, late: false }); run(U, .1); assert.ok(called(U)); const [G] = above({ late: false }); run(G, .1); assert.ok(!called(G)); });
});

describe('a computer player who goes for one too late', () => {
  // a shot from in front of the basket, with a big man waiting underneath
  const shot = (roll, o = {}) => { const G = empty(), q = put(G.p[9], .5, HOOP - .6, { s: 1.08 }), T = 1.0, h = HOOP; G.phase = 'live'; G.poss = 0; const b = G.ball; Object.assign(b, { x: 0, y: 2.3, z: h - 5, vx: 0, vz: 5 / T, vy: (CT.RIM - 2.3) / T + .5 * 9.81 * T, t: 0, st: 'free', shot: { by: G.p[1], pts: 2, team: 0, d: 5, make: true, ...o } }); const rnd = G.rnd; G.rnd = () => roll; G.goaltending.think(); G.rnd = rnd; return [G, q]; };
  test('times it to meet the ball above the ring, with his hand near it', () => { const [G, q] = shot(0); assert.equal(G.goaltending.late.q, q); let gap = 9; until(G, called, 2, () => { const b = G.ball; if (!called(G)) gap = Math.min(...['L Hand', 'R Hand'].map(n => Math.hypot(...q.rig.bone(n, [0, 0, 0]).map((v, i) => v - [b.x, b.y, b.z][i])))); }); assert.ok(gap < .6, `${gap.toFixed(2)} m`); assert.equal(events(G, 'goaltend')[0].by, q.id); assert.deepEqual(G.score, [2, 0]); });
  test('hardly ever happens', () => { const [G] = shot(.99); assert.equal(G.goaltending.late, null); until(G, G => G.phase === 'made', 3); assert.ok(!called(G)); });
  test('is more of a shot blocker, less of a clever player and seldom the shooter\'s own man', () => { const G = empty(), g = G.goaltending, s = { team: 0 }, at = (i, blk, iq) => { G.p[i].a = { ...G.p[i].a, blk, iq }; return g.tempted(G.p[i], s); }; assert.ok(at(9, 85, 70) > at(9, 60, 70)); assert.ok(at(9, 70, 60) > at(9, 70, 90)); assert.ok(at(4, 70, 70) < at(9, 70, 70) / 3); assert.ok(at(9, 99, 40) <= .1); });
  test('is never the user\'s man', () => { const [G] = above({ late: false }); G.o.user = true; G.ctrl = G.p[9]; G.p[9].act = null; G.rnd = () => 0; G.goaltending.seen = null; G.goaltending.think(); assert.equal(G.goaltending.late, null); });
});
