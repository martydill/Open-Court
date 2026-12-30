// Flagrant and technical fouls, what follows them, and being sent off.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { game, empty, put, run, until, events, rolls, HOOP, DT, CT } from '../helpers.js';
import { HANG } from '../../src/game/misconduct.js';

const stay = () => ({ x: 0, z: 0 });
const still = G => { G.offense.handler = G.offense.offBall = G.defense.think = stay; return G; };
const held = (o = {}) => { const G = still(empty(o)), p = put(G.p[0], 0, HOOP - 8); G.poss = 0; G.give(p, 'hold'); G.ev.length = 0; return [G, p]; };

describe('how bad a foul was', () => {
  const hit = (v, roll, act = { name: 'layup' }) => { const G = empty(), p = put(G.p[0], 0, HOOP - 1), e = put(G.p[5], 0, HOOP - 1.6, { vz: v }); p.act = act; let n = 0; G.rnd = () => { n++; return roll; }; return [G.misconduct.grade(e, p), n]; };
  test('only a hard hit on a man going to the basket can be flagrant', () => { assert.equal(hit(6, 0)[0], 2); assert.deepEqual(hit(1, 0), [0, 0], 'too slow'); assert.deepEqual(hit(-6, 0), [0, 0], 'going away'); assert.deepEqual(hit(6, 0, { name: 'shot' }), [0, 0], 'a jump shot'); assert.equal(hit(6, .999)[0], 0); });
  test('it is seldom the worst kind, and harder is worse', () => { const odds = (v, g) => { let n = 0; for (let i = 0; i < 1000; i++) if (hit(v, i / 1000)[0] >= g) n++; return n / 1000; }; assert.ok(odds(7, 1) > odds(2, 1)); assert.ok(odds(7, 2) < odds(7, 1) / 2); assert.ok(odds(7, 1) < .5); });
});

describe('a flagrant foul', () => {
  const foul = (grade, shot, more = () => { }) => { const G = empty(), p = G.p[0], e = G.p[5]; p.st.fga = 1; G.dt = DT; const s = { pts: 2, x: 1, z: 11, ...shot }; G.ball.shot = s; G.fouls.pending = { p, e, shot: s, t: 0, grade, sc: 5 }; more(G, e); G.fouls.settle(); return [G, p, e]; };
  test('on a miss: two shots and the ball', () => { const [G, p, e] = foul(1, { done: true }); assert.equal(G.msg.txt, `Flagrant foul on ${e.name}. Two shots and the ball`); const { ft } = G.next; assert.equal(ft.p, p); assert.equal(ft.n, 2); assert.equal(ft.then.t, 0); assert.equal(ft.then.sc, 14); assert.equal(ft.then.s.k, 'side'); assert.ok(ft.then.s.x > CT.X && Math.abs(ft.then.s.z - (HOOP - 4.19)) < 1e-9); assert.equal(G.bench.out.size, 0); });
  test('on a make: one shot and the ball', () => { const [G] = foul(1, { scored: true, done: true }); assert.equal(G.next.ft.n, 1); assert.ok(G.next.ft.then); });
  test('the worst kind, or a second one, and he is sent off', () => { for (const [grade, more] of [[2], [1, (G, e) => { G.misconduct.flagrants[e.key] = 1; }]]) { const [G, , e] = foul(grade, { done: true }, more); assert.ok(G.bench.out.has(e.key)); assert.match(G.msg.txt, /is ejected/); assert.deepEqual(events(G, 'eject'), [{ n: 'eject', i: 5, name: e.name }]); } });
  test('an ordinary one is as it was', () => { const [G] = foul(0, { done: true }); assert.equal(G.next.ft.then, undefined); assert.deepEqual(G.misconduct.flagrants, {}); });
});

describe('a technical foul', () => {
  test('stops play for one shot, then the same team goes on from there', () => {
    const [G, p] = held(); G.sc = 20; put(p, -7, 5); Object.assign(G.ball, { x: -7, z: 5 }); G.misconduct.technical(G.p[5], 'Technical'); const { then } = G.next.ft; assert.equal(G.next.ft.n, 1); assert.deepEqual([then.t, then.sc, then.s.k], [0, 20, 'side']); G.rnd = () => .3;
    until(G, () => G.phase === 'ft', 4); const c = G.freeThrows.cur, seen = new Set(); for (const q of G.p) { seen.add(`${q.x},${q.z}`); assert.ok(Math.abs(q.x) < CT.X); if (q !== c.p) assert.ok(G.out(q, 0) > 6, 'nobody lines up along the lane'); } assert.equal(seen.size, 10);
    until(G, () => G.phase === 'inb', 10); assert.equal(G.poss, 0); assert.ok(G.sc > 19 && G.sc <= 20); assert.deepEqual(G.score, [1, 0]); assert.equal(c.p.st.fta, 1); assert.equal(G.freeThrows.cur, null);
  });
  test('against the team with the ball: the other side shoots, and the ball goes back', () => { const [G] = held(); G.misconduct.technical(G.p[1], 'Technical'); assert.equal(G.next.ft.p.team, 1); assert.equal(G.next.ft.then.t, 0); G.rnd = () => .99; until(G, () => G.phase === 'inb', 14); assert.equal(G.poss, 0); assert.deepEqual(G.score, [0, 0]); });
  test('during a stoppage it comes before whatever was next, free throws too', () => { const [G, p] = held(); G.fouls.toLine(p, 2, 'Two shots'); G.misconduct.technical(G.p[5], 'Technical'); assert.deepEqual(G.next.ft.then, { ft: { p, n: 2 } }); G.rnd = () => .3; until(G, () => G.freeThrows.cur && G.freeThrows.cur.n === 2, 12); assert.equal(G.freeThrows.cur.p, p); until(G, () => G.phase === 'made', 14); assert.deepEqual(G.score, [3, 0]); });
  test('after a basket the other team still throws it in', () => { const [G] = held(); G.made(0); G.misconduct.technical(G.p[0], 'Technical'); const { then } = G.next.ft; assert.equal(then.t, 1); assert.equal(then.s.k, 'base'); assert.ok(then.s.z > CT.Z); });
  test('the user takes it if his team does', () => { const [G] = held({ user: true }); G.p[3].a = { ...G.p[3].a, ft: 99 }; G.misconduct.technical(G.p[5], 'Technical'); until(G, () => G.phase === 'ft', 4); assert.equal(G.ctrl, G.p[3]); until(G, () => !G.freeThrows.cur.due, 3); run(G, 10.2); assert.equal(G.phase, 'inb', 'ten seconds, and play goes on'); assert.equal(G.poss, 0); });
  test('a second one sends him off, and he is gone before the shot', () => { const [G] = held(), e = G.p[5], { key } = e; G.misconduct.technical(e, 'Technical'); assert.equal(G.bench.out.size, 0); G.misconduct.technical(e, 'Technical'); assert.ok(G.bench.out.has(key)); until(G, () => G.phase === 'ft', 4); assert.notEqual(e.key, key); assert.equal(G.bench.bring(e, G.bench.box[key].pl), false, 'he can’t come back'); });
  test('at the end of the game the shot is taken, and then it is over', () => { const [G] = held(); G.score = [5, 3]; G.per = G.quarters; G.clock = 0; G.stop('', 1); G.next = { t: 0, s: G.inbounds.spot(0, 0), sc: 24 }; G.misconduct.technical(G.p[5], 'Technical'); G.rnd = () => .3; until(G, () => G.over, 10); assert.deepEqual(G.score, [6, 3]); });
});

describe('what earns one', () => {
  const swing = (o = {}, set = () => { }) => { const [G, p] = held(o); G.made(0); Object.assign(G.ball, { own: null, st: 'free' }); p.act = { name: 'layup', dunk: true, hg: HANG + .1 }; put(p, 0, HOOP); set(G, p); G.misconduct.hanging(p); return [G, p]; };
  test('hanging on the rim', () => { const [G, p] = swing(); assert.equal(G.msg.txt, `Technical foul on ${p.name} for hanging on the rim`); assert.equal(G.misconduct.techs[p.key], 1); G.misconduct.hanging(p); assert.equal(G.misconduct.techs[p.key], 1, 'once'); });
  test('but not for a moment, nor with somebody underneath', () => { for (const set of [(G, p) => { p.act.hg = .8; }, G => put(G.p[5], .3, HOOP - .3)]) { const [G] = swing({}, set); assert.equal(events(G, 'technical').length, 0); } });
  test('a user who holds on too long gets it in a real dunk; one who lets go doesn’t', () => {
    for (const [hold, n] of [[true, 1], [false, 0]]) { const G = still(empty({ user: true, seed: 3 })), p = put(G.p[0], 0, HOOP - 2.6, { vz: 5 }); p.a = { ...p.a, dunk: true, jmp: 95 }; G.poss = 0; G.give(p, 'hold'); G.controls.stick = { x: 0, z: 1, sprint: true }; G.dunks.start(p); assert.ok(p.act.dunk); G.controls.held = true; let k = 0; for (let i = 0; i < 260; i++) { if (!hold && p.act && p.act.hg > .5) G.controls.held = false; G.step(DT); k += events(G, 'technical').length; G.ev.length = 0; } assert.equal(k, n); }
  });
  test('arguing, a moment after the whistle', () => { const [G, p] = held(), e = G.p[5]; G.rnd = rolls([0], .5); G.fouls.reachIn(e, p); assert.ok(G.misconduct.gripe); assert.equal(G.next.ft, undefined); run(G, .9); assert.equal(G.msg.txt, `Technical foul on ${e.name} for arguing`); assert.equal(G.next.ft.p.team, 0); assert.equal(G.next.ft.then.t, 0); });
  test('the user’s man keeps quiet, and so does everybody in a timeout', () => { let [G] = held({ user: true }); G.rnd = () => 0; G.dead('Foul', 1); G.misconduct.argue(G.ctrl); assert.equal(G.misconduct.gripe, null); let p; [G, p] = held(); G.rnd = rolls([0], .5); G.fouls.reachIn(G.p[5], p); G.coaching.timeout(0); run(G, 1); assert.equal(events(G, 'technical').length, 0); assert.equal(G.misconduct.gripe, null); });
});

test('a game with a temper on it still ends, and the box score adds up', () => {
  let n = 0; for (const seed of [12, 13, 14]) { // a game this short may have no foul in it at all
    const G = game({ seed, len: 60, dq: 6 }), M = G.misconduct; G.unseen = true; M.argue = function (e) { if (this.G.phase === 'dead' && !this.gripe) this.gripe = { e, key: e.key, at: this.G.t + .5 }; }; M.grade = () => 1;
    until(G, () => G.over, 1200, () => { n += events(G, 'technical').length + events(G, 'flagrant').length; G.ev.length = 0; }); const sum = [0, 0]; for (const l of Object.values(G.bench.box)) sum[G.bench.pool[0].includes(l.pl) ? 0 : 1] += l.pts; assert.deepEqual(sum, G.score);
  } assert.ok(n > 0);
});
