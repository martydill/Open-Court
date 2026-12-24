// The half-way line, and running a man over.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { empty, put, run, until, events, HOOP, DT } from '../helpers.js';

const held = (z, o = {}) => { const G = empty(o), p = put(G.p[0], 0, z); G.poss = 0; G.give(p, 'hold'); G.offense.handler = G.offense.offBall = G.defense.think = () => ({ x: 0, z: 0 }); G.ev.length = 0; return [G, p]; };

describe('the half-way line', () => {
  test('over it and back again is the other team’s ball', () => { const [G, p] = held(2); G.step(DT); assert.equal(G.halfcourt.front, true); p.z = -1; run(G, .1); assert.equal(G.phase, 'dead'); assert.equal(G.msg.txt, 'Over and back'); assert.equal(G.next.t, 1); assert.equal(G.next.sc, 24); });
  test('so is a pass back over it', () => { const [G, p] = held(2), q = put(G.p[1], 0, -4); G.step(DT); G.passing.pass(p, q); until(G, () => G.phase === 'dead', 2); assert.equal(G.msg.txt, 'Over and back'); });
  test('standing on it is not', () => { const [G, p] = held(1); G.step(DT); p.z = -.05; run(G, .5); assert.equal(G.phase, 'live'); });
  test('nor is fetching it after a shot, or after a defender touched it', () => { for (const more of [{ shot: { by: null, team: 0, pts: 2 }, last: 0 }, { shot: null, last: 1 }]) { const [G, p] = held(2); G.step(DT); Object.assign(G.ball, { own: null, st: 'free', x: 0, y: 1, z: 3, t: 1, ...more }); G.step(DT); G.ball.shot = null; put(p, 0, -2); G.give(p, 'hold'); run(G, .2); assert.equal(G.phase, 'live'); assert.equal(G.halfcourt.front, false); } });
  test('team 1 goes the other way', () => { const G = empty(), p = put(G.p[5], 0, -2); G.offense.handler = G.offense.offBall = G.defense.think = () => ({ x: 0, z: 0 }); G.poss = 1; G.give(p, 'hold'); G.step(DT); assert.equal(G.halfcourt.front, true); p.z = 1; run(G, .1); assert.equal(G.next.t, 0); });
  test('eight seconds to get there', () => { const [G] = held(-8); run(G, 7.8); assert.equal(G.phase, 'live'); run(G, .4); assert.equal(G.phase, 'dead'); assert.equal(G.msg.txt, '8 second violation'); assert.equal(G.next.t, 1); });
  test('and as long as he likes once he has', () => { const [G] = held(5); run(G, 12); assert.equal(G.phase, 'live'); });
  test('not in practice', () => { const G = empty({ user: true, solo: true }); G.practice.man.z = 3; run(G, .1); G.practice.man.z = -3; run(G, 9); assert.equal(G.phase, 'live'); });
  test('without the stick the user is not offered a man behind the line', () => { const [G, p] = held(3, { user: true }); put(G.p[1], 2, -2); const q = put(G.p[2], 6, 11); for (const i of [3, 4]) put(G.p[i], -7, -12); put(G.p[5], 5.5, 10); G.step(DT); assert.equal(G.passing.best(p).id, q.id); });
});

describe('offensive fouls', () => {
  const crash = (set = () => { }, d = 5, roll = 0) => { const [G, p] = held(0), e = put(G.p[8], 0, HOOP - d); G.ball.st = 'drib'; Object.assign(p, { z: e.z - .7, vz: 5 }); e.set = 1; G.rnd = () => roll; set(G, p, e); G.contact.separate(); if (G.phase === 'live') { p.z = e.z - .45; G.contact.separate(); } return [G, p, e]; };
  test('running over a man who stood there: his foul and their ball', () => { const [G, p] = crash(); assert.equal(G.msg.txt, `Offensive foul on ${p.name}`); assert.equal(G.next.t, 1); assert.equal(G.next.ft, undefined); assert.equal(p.st.pf, 1); assert.deepEqual(G.fouls.team, [0, 0], 'no team foul'); assert.deepEqual(events(G, 'charge'), [{ n: 'charge', by: 8 }]); });
  const none = (name, ...a) => test(name, () => { const [G, p] = crash(...a); assert.equal(G.phase, 'live'); assert.equal(p.st.pf, 0); });
  none('not if he had only just got there', (G, p, e) => { e.set = .05; }); none('not if he was in the air', (G, p, e) => { e.act = { name: 'block', t: .3 }; }); none('not at a walk', (G, p) => { p.vz = 1.5; }); none('not under the basket', () => { }, 1); none('nor every time', () => { }, 5, .999);
  test('a team-mate or a man without the ball does not count', () => { for (const f of [(G, p, e) => { e.team = 0; }, G => { G.ball.own = G.p[1]; }]) { const [G] = crash(f); assert.equal(events(G, 'charge').length, 0); } });
  test('the basket does not count if it was still in his hands', () => { const [G, p] = crash((G, p) => { p.act = { name: 'layup', t: .8, done: false, lx: 0, lz: 5 }; G.ball.st = 'act'; }, 2); assert.equal(G.phase, 'dead'); assert.equal(p.act, null); assert.deepEqual(G.score, [0, 0]); });
  test('six of them and he is out, like any other', () => { const [G, p] = crash(G => { G.o.dq = 1; }); assert.ok(G.bench.out.has(p.key)); });
  test('standing your ground takes a moment', () => { const G = empty(), e = G.p[8]; G.defense.think = () => ({ x: 0, z: 0 }); e.set = 0; run(G, .3); assert.ok(e.set > .25); e.vx = 3; e.set = 1; G.contact.sway(e, DT); assert.equal(e.set, 0); });
  test('a helper may plant himself in front of a driver, but makes up his mind only once', () => {
    const f = roll => { const [G, p] = held(HOOP - 6), e = put(G.p[8], 0, HOOP - 4); G.ball.st = 'drib'; p.vz = 5; let n = 0; G.rnd = () => { n++; return roll; }; const go = () => G.defense.takeCharge(e, { h: p, on: false }); const a = go(), b = go(); return [a, b, e.plant > 0, n]; };
    const [a, b, on, n] = f(0); assert.deepEqual([a.x, a.z, on, n], [0, 0, true, 1]); assert.ok(b); const no = f(.99); assert.equal(no[0], null); assert.equal(no[3], 1);
  });
});
