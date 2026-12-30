// Three seconds in the lane, at both ends.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { empty, put, run, until, events, HOOP, DT } from '../helpers.js';

const stay = () => ({ x: 0, z: 0 });
// team 0 has the ball out front, and nobody moves
const held = (o = {}) => { const G = empty(o), p = put(G.p[0], 0, HOOP - 8); G.offense.handler = G.offense.offBall = G.defense.think = stay; G.poss = 0; G.give(p, 'hold'); G.halfcourt.team = 0; G.halfcourt.front = true; G.ev.length = 0; return [G, p]; };

describe('three seconds on offense', () => {
  test('is the other team’s ball, and nobody’s foul', () => { const [G] = held(), c = put(G.p[4], 1, HOOP - 2); run(G, 2.9); assert.equal(G.phase, 'live'); run(G, .3); assert.equal(G.msg.txt, `3 seconds on ${c.name}`); assert.equal(G.next.t, 1); assert.equal(G.next.sc, 24); assert.equal(G.next.ft, undefined); assert.equal(c.st.pf, 0); assert.equal(c.lane, 0); });
  test('one foot out of the lane starts the count again', () => { const [G] = held(), c = put(G.p[4], 1, HOOP - 2); run(G, 2.5); c.x = 2.6; G.step(DT); c.x = 1; run(G, 2.8); assert.equal(G.phase, 'live'); });
  test('the lane ends at the free-throw line, and at the lines beside it', () => { for (const [x, o] of [[2.6, 2], [0, 4.4], [-2.6, 1]]) { const [G] = held(); put(G.p[4], x, HOOP - o); run(G, 4); assert.equal(G.phase, 'live', `${x} ${o}`); } });
  test('there is no count until the ball is over half-way', () => { const [G, p] = held(); p.z = -3; G.halfcourt.front = false; put(G.p[4], 1, HOOP - 2); run(G, 4); assert.equal(G.phase, 'live'); });
  test('a shot starts it again, and while he is shooting it waits', () => {
    const [G, p] = held(), c = put(G.p[4], 1, HOOP - 2); run(G, 2.5); G.ball.st = 'act'; const was = c.lane; G.lane.step(1); assert.equal(c.lane, was); Object.assign(G.ball, { st: 'free', own: null }); G.lane.step(DT); assert.equal(c.lane, 0); assert.equal(p.lane, 0);
  });
  test('the man with the ball may drive or back in, but not stand there', () => {
    const [G, p] = held(); put(p, 0, HOOP - 3, { vz: 2 }); G.lane.step(1); assert.equal(p.lane, 0); p.vz = 0; G.lane.step(1); assert.equal(p.lane, 1);
  });
  test('it works the other way for team 1', () => { const G = empty(); G.p.forEach(p => { p.z = 12; }); G.offense.handler = G.offense.offBall = G.defense.think = stay; const p = put(G.p[5], 0, -4.7), c = put(G.p[9], 1, -HOOP + 2); G.poss = 1; G.give(p, 'hold'); G.halfcourt.team = 1; G.halfcourt.front = true; run(G, 3.2); assert.equal(G.msg.txt, `3 seconds on ${c.name}`); assert.equal(G.next.t, 0); });
  test('not in practice', () => { const G = empty({ user: true, solo: true }); put(G.practice.man, 0, HOOP - 2); run(G, 5); assert.equal(G.phase, 'live'); });
});

describe('three seconds on defense', () => {
  const camp = (o = {}) => { const [G, p] = held(o), e = put(G.p[9], 0, HOOP - 1.5); return [G, p, e]; };
  test('is a technical: one shot for their best shooter, and they keep the ball', () => {
    const [G, , e] = camp(); G.sc = 9; G.p[2].a = { ...G.p[2].a, ft: 99 }; run(G, 3.1); assert.equal(G.msg.txt, `Defensive 3 seconds on ${e.name}. One shot`); const { ft } = G.next; assert.equal(ft.p, G.p[2]); assert.equal(ft.n, 1); assert.equal(ft.then.t, 0); assert.equal(ft.then.sc, 14);
    assert.equal(e.st.pf, 0); assert.deepEqual(G.fouls.team, [0, 0]); assert.deepEqual(G.misconduct.techs, {}, 'it does not count towards sending him off');
  });
  test('the shot clock keeps what it has if that is more than fourteen', () => { const [G] = camp(); G.sc = 23; run(G, 3.1); assert.ok(G.next.ft.then.sc > 19); });
  test('guarding somebody is allowed, and so is being there while the ball is', () => { for (const set of [G => put(G.p[4], 1.2, HOOP - 1.5), (G, p) => { put(p, 0, HOOP - 4); p.vz = .5; }]) { const [G, p, e] = camp(); set(G, p); G.lane.step(2); assert.equal(e.lane, 0); } });
});

describe('the count', () => {
  test('warns the user, and gives him a moment when he takes over a man', () => {
    const [G] = held({ user: true }), e = put(G.p[9], 0, HOOP - 1.5); void e; const m = put(G.p[3], 1, HOOP - 2); run(G, 2.5); assert.equal(G.lane.warns(m), true); assert.equal(G.lane.warns(G.p[1]), false); G.ctrl = m; G.step(DT); assert.ok(m.lane < 1.1); assert.equal(G.lane.warns(m), false);
  });
  test('computer players step out in time', () => { for (const [i, x, o] of [[4, 1, 2], [4, 0, 1], [9, -.5, 1.5], [9, .3, 3.8]]) { const [G] = held(), q = put(G.p[i], x, HOOP - o); G.lane.forgets = () => 0; G.offense.offBall = G.defense.think = p => G.lane.leave(p) || stay(); run(G, 3.4); assert.equal(G.phase, 'live'); assert.equal(q.lane, 0, `${i} ${x} ${o}`); } });
  test('a defender loses count no more often than the other side', () => { const [G] = held(), a = { iq: 77 }, f = team => G.lane.forgets({ team, a }); assert.equal(f(1 - G.poss), f(G.poss)); });
  test('unless they lose track of it, which clever ones seldom do', () => {
    const [G] = held(), c = put(G.p[4], 1, HOOP - 2); G.lane.forgets = () => 1; G.offense.offBall = p => G.lane.leave(p) || stay(); run(G, 3.2); assert.equal(G.phase, 'dead');
    const [H] = held(), f = iq => H.lane.forgets({ team: 1 - H.poss, a: { iq } }), man = f(75); assert.ok(f(90) < f(60)); assert.ok(f(99) > 0); H.coaching.call(1 - H.poss, { guard: 'zone' }); assert.ok(f(75) < man, 'in a zone they count'); void c;
  });
  test('they make up their minds once', () => { const [G] = held(), c = put(G.p[4], 1, HOOP - 2); let n = 0; G.rnd = () => { n++; return .5; }; c.lane = 1.3; for (let i = 0; i < 5; i++) G.lane.leave(c); assert.equal(n, 1); });
  test('and a whistle wipes it', () => { const [G] = held(), c = put(G.p[4], 1, HOOP - 2); run(G, 2); G.dead('Out of bounds', 0); G.step(DT); assert.equal(c.lane, 0); });
});

test('nobody is called in a game played by men who can count', () => {
  const G = empty({ seed: 6, len: 60 }); G.unseen = true; G.lane.forgets = () => 0; G.setup(0, 'top'); let n = 0; const { dead } = G; G.dead = (t, ...a) => { if (/^3 seconds/.test(t)) n++; dead.call(G, t, ...a); }; until(G, () => G.over || n, 400, () => { n += events(G, 'technical').filter(e => !e.own).length; G.ev.length = 0; }); assert.equal(n, 0);
});
