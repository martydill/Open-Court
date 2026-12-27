// Timeouts, the calls a coach makes, and what the computer's coach does with them.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { game, empty, put, run, until, names, HOOP, DT, dist } from '../helpers.js';

// the user's team, or the computer's, with the ball out front and everybody in his place
const start = (o = {}) => { const G = game(o); G.plays.choose = () => { }; run(G, .5); // no set plays: they have tests of their own
  G.ev.length = 0; return G; };
const mine = (o = {}) => { const G = game({ user: true, ...o }); run(G, .5); G.ev.length = 0; return G; };

describe('timeouts', () => {
  test('a longer game has more of them, practice none', () => { for (const [len, n] of [[60, 1], [180, 2], [300, 3], [2880, 7], [1e9, 0]]) assert.deepEqual(game({ len }).coaching.left, [n, n], `${len} s`); assert.deepEqual(game({ solo: true, user: true, len: 1e9 }).coaching.left, [0, 0]); });
  test('the clocks stop, and the same team throws in with the shot clock it had', () => {
    const G = mine(), C = G.coaching; G.sc = 11; const { clock } = G; assert.equal(C.timeout(0), true); assert.equal(G.phase, 'dead'); assert.equal(C.now, 0); assert.ok(names(G).includes('timeout')); assert.match(G.msg.txt, /timeout/);
    run(G, 2); assert.equal(G.clock, clock); assert.equal(G.phase, 'dead'); until(G, G => G.phase === 'inb', 4); assert.equal(C.now, null); assert.equal(G.poss, 0); assert.equal(G.sc, 11); assert.equal(C.left[0], 1);
  });
  test('only with the ball, or when play has stopped', () => {
    const G = mine(), C = G.coaching; assert.equal(C.refusal(0), ''); assert.notEqual(C.refusal(1), ''); assert.equal(C.timeout(1), false); assert.equal(C.left[1], 2); G.dead('Out of bounds', 0); assert.equal(C.refusal(1), '');
    assert.equal(C.timeout(1), true); assert.equal(G.next.t, 0, 'it is still the other team that throws in'); assert.notEqual(C.refusal(0), '', 'one at a time');
  });
  test('not with a shot in the air, nor without any left, nor between quarters', () => {
    let G = mine(); G.shooting.shoot(G.p[0]); until(G, G => G.ball.st === 'free', 3); assert.notEqual(G.coaching.refusal(0), ''); G = mine(); G.coaching.left[0] = 0; assert.equal(G.coaching.refusal(0), 'No timeouts left'); G = mine(); G.quarterEnd(null); assert.notEqual(G.coaching.refusal(0), '');
  });
  test('after a basket against them they keep the full shot clock', () => { const G = mine(); G.score[1] = 2; G.made(1); G.ball.own = null; G.ball.st = 'free'; assert.equal(G.coaching.timeout(0), true); until(G, G => G.phase === 'inb', 5); assert.equal(G.sc, 24); assert.equal(G.poss, 0); });
  test('free throws are still shot after one', () => { const G = mine(); G.dead('Foul', 0); G.next.ft = { p: G.p[0], n: 2 }; const was = G.next; G.coaching.timeout(0); assert.equal(G.next, was); });
  test('late in the game the ball moves up the floor, before that it does not', () => { for (const [per, clock, up] of [[4, 20, true], [2, 100, false]]) { const G = mine(); G.per = per; G.clock = clock; Object.assign(G.p[0], { x: 1, z: -9 }); G.ball.x = 1; G.ball.z = -9; G.coaching.timeout(0); assert.equal(G.next.s.z > 0, up); until(G, G => G.phase === 'inb', 5); assert.equal(G.inbounds.cur.p.z > 0, up); } });
  test('everybody gathers at his own bench, and gets some rest', () => {
    for (const host of [0, 1]) { const G = mine({ host }); G.p.forEach(p => { p.en = .4; p.cap = .8; }); G.controls.stick = { x: -1, z: 0, sprint: true }; G.coaching.timeout(0); run(G, 3.6); for (const p of G.p) { assert.ok(p.x > 4.5, `${p.id} at x ${p.x}`); assert.equal(p.z > 0, (p.team === 0) === (host === 0)); assert.ok(p.en > .5); } }
  });
  test('the user can cut it short', () => { const G = mine(); G.coaching.timeout(0); run(G, .5); G.controls.press('shoot'); run(G, .4); assert.equal(G.phase, 'inb'); });
  test('overtime starts everybody with a new one', () => { const G = mine(); G.coaching.left = [0, 2]; G.per = 4; G.clock = 0; G.finish(); assert.deepEqual(G.coaching.left, [1, 1]); });
});

describe('calls', () => {
  test('pace and defense change the style of that team alone, and can be taken back', () => {
    const G = mine(), C = G.coaching, a = G.C[0].slice(), b = G.C[1].slice(); C.call(0, { pace: 'push' }); assert.ok(G.C[0][0] > a[0]); C.call(0, { pace: 'slow', guard: 'press' }); assert.ok(G.C[0][0] < a[0]); assert.equal(G.C[0][2], 1); assert.deepEqual(G.C[1], b); C.call(0, { pace: '', guard: '' }); assert.deepEqual(G.C[0], a);
    const H = mine(); assert.deepEqual(H.C[0], a, 'the next game starts afresh');
  });
  test('pushing they settle for less, slowing down they wait first', () => { const G = mine(), C = G.coaching, least = pace => { C.call(0, { pace }); return G.offense.least(G.p[1], 20); }, wait = (pace, sc) => { C.call(0, { pace }); G.sc = sc; return G.tactics.plan(0).wait; }; assert.ok(least('push') < least('') - .1); assert.equal(wait('', 20), 0); assert.ok(wait('slow', 20) > 10); assert.equal(wait('slow', 12), 0); G.per = 4; G.clock = 15; G.score = [0, 5]; assert.equal(wait('slow', 20), 0, 'never behind at the end'); });
  // how far off the ball its defender stands, and how far from the basket the man guarding the poorest shooter outside is
  const home = G => G.team(1).filter(e => G.man(e) !== G.p[0] && G.man(e).role !== 4).reduce((a, e) => G.man(e).a.three < G.man(a).a.three ? e : a);
  // after a while he may step out of the lane for a moment, so that he isn't called for three seconds
  const shape = guard => { const G = start(); G.coaching.bot = () => false; G.coaching.call(1, { guard }); const p = put(G.p[0], 0, HOOP - 8.2); G.give(p, 'drib'); let on = 0, rest = 0, n = 0; for (let i = 0; i < 3 / DT; i++) { Object.assign(p, { x: 0, z: HOOP - 8.2, vx: 0, vz: 0, act: null, think: 9, drv: 0 }); G.ball.own = p; G.step(DT); if (i > 1 / DT && i < 2.4 / DT) { n++; on += dist(G.guard(p), p); rest += G.dh(home(G), 0); } } return [on / n, rest / n]; };
  test('protecting the paint, one man waits by the basket and the ball is still guarded', () => { const [a, b] = shape(''), [c, d] = shape('paint'); assert.ok(d < b - .4 && d < 2, `${b} then ${d}`); assert.ok(Math.abs(c - a) < .3, `${a} then ${c}`); });
  test('pressing, they pick him up in his own half', () => { const near = guard => { const G = start(), p = G.p[0]; G.coaching.bot = () => false; G.coaching.call(1, { guard }); put(p, 0, -9); put(G.p[5], 0, 6); G.give(p, 'drib'); G.halfcourt.reset(); let m = 99; for (let i = 0; i < 1.6 / DT; i++) { Object.assign(p, { x: 0, z: -9, vz: 0, act: null }); G.halfcourt.t = 0; G.step(DT); m = Math.min(m, dist(G.guard(p), p)); } return m; }; assert.ok(near('press') < near('') - 3); });
  const doubled = (o = {}) => { const G = start(o), h = G.p[0]; G.coaching.bot = () => false; put(h, 0, HOOP - 7.5); G.give(h, 'drib'); h.st.pts = 20; G.score[0] = 20; G.coaching.call(1, { guard: 'star' }); return [G, h]; };
  const hold = (G, h, sec) => { for (let i = 0; i < sec / DT; i++) { Object.assign(h, { x: 0, z: HOOP - 7.5, vx: 0, vz: 0, act: null, think: 9, drv: 0 }); if (G.ball.own === h) G.step(DT); } };
  test('two men go to the one who is doubled, and only one to anybody else', () => {
    const [G, h] = doubled(); assert.equal(G.coaching.calls[1].on, h.key); hold(G, h, 1.6); const near = () => G.team(1).filter(e => dist(e, h) < 1.6).length; assert.equal(near(), 2); const { by } = G.coaching.trap; assert.notEqual(by, G.guard(h));
    G.coaching.call(1, { guard: '' }); hold(G, h, 1.6); assert.equal(near(), 1); assert.equal(G.coaching.doubler(h), null);
  });
  test('the user is never sent to double', () => { const G = mine(), h = G.p[5]; G.coaching.call(0, { guard: 'star' }); G.coaching.calls[0].on = h.key; for (const c of G.team(0)) { G.ctrl = c; put(h, 0, -HOOP + 7.5); G.give(h, 'drib'); G.coaching.trap = null; const by = G.coaching.doubler(h); assert.ok(by && by !== c && by !== G.guard(h)); } });
  test('the man to worry about is the one who is scoring, or the best', () => { const G = start(), C = G.coaching, best = Math.max(...G.team(1).map(p => p.pl.ovr)); assert.equal(C.star(1).pl.ovr, best); G.p[9].st.pts = 8; G.score[1] = 12; assert.equal(C.star(1), G.p[9]); });
});

describe('a play for one man', () => {
  test('the throw-in goes to him, he is the one you control, and a screen comes', () => {
    for (const role of [1, 2, 4]) { const G = mine({ seed: 3 }), p = G.p[role]; G.coaching.call(0, { play: p.key }); G.coaching.timeout(0); until(G, G => G.phase === 'inb', 5); assert.equal(G.ctrl, p); assert.notEqual(G.inbounds.cur.p, p); G.controls.press('pass'); until(G, G => G.ball.own === p, 4); assert.equal(G.coaching.target(0), p); put(p, 0, HOOP - 8); G.ball.st = 'drib'; until(G, G => G.picks.cur && G.picks.cur.h === p, 2); }
  });
  test('it is over once they shoot or lose the ball', () => {
    let G = mine(); G.coaching.call(0, { play: G.p[1].key }); run(G, .1); assert.ok(G.coaching.calls[0].play); G.shooting.shoot(G.p[0]); until(G, G => !G.coaching.calls[0].play, 4);
    G = mine(); G.coaching.call(0, { play: G.p[1].key }); run(G, .1); G.give(G.p[5], 'hold'); run(G, .1); assert.equal(G.coaching.calls[0].play, null);
  });
  test('drawn up on defense, it waits for the ball', () => { const G = mine(); G.give(G.p[5], 'hold'); G.coaching.call(0, { play: G.p[1].key }); run(G, .5); assert.equal(G.coaching.calls[0].play, G.p[1].key); });
  test('a computer player looks for him', () => { const G = start(), q = G.p[1], p = put(G.p[0], 0, HOOP - 8.5); put(q, -6, HOOP - 4.4); for (const e of G.team(1)) put(e, 5, HOOP - 1); G.give(p, 'drib'); G.ball.t = 1; Object.assign(p, { holdT: 1, think: -1 }); G.coaching.call(0, { play: q.key }); assert.equal(G.offense.decide(p, 3), null); assert.equal(p.act.to, q); });
});

describe("the computer's coach", () => {
  const hurt = (o = {}) => { const G = mine(o); G.score[0] = 9; G.coaching.runs = [9, 0]; G.coaching.seen = [9, 0]; G.dead('Out of bounds', 1); return G; };
  test('stops the game after a run, but keeps one timeout back', () => { let G = hurt(); run(G, 1.2); assert.equal(G.coaching.now, 1); assert.deepEqual(G.coaching.left, [2, 1]); assert.deepEqual(G.coaching.runs, [0, 0]); G = hurt(); G.coaching.left[1] = 1; run(G, 1.2); assert.equal(G.coaching.now, null); });
  test('a basket at the other end ends the run', () => { const G = mine(), C = G.coaching; G.score[0] = 7; C.step(); G.score[1] = 2; C.step(); G.score[0] = 9; C.step(); assert.deepEqual(C.runs, [2, 0]); });
  test('behind at the end, he moves the ball up; ahead, he plays on', () => { for (const [score, want] of [[[10, 8], 1], [[8, 10], null]]) { const G = mine(); G.per = 4; G.clock = 14; G.score = score; G.coaching.seen = score.slice(); const p = put(G.p[5], 0, 10); G.give(p, 'hold'); run(G, .8); assert.equal(G.coaching.now, want); if (want) assert.ok(G.next.s.z < 0); } });
  test('sends two men at whoever is scoring everything, except on Rookie', () => { for (const [diff, guard] of [['Pro', 'star'], ['Rookie', '']]) { const G = mine({ diff }); G.p[0].st.pts = 12; G.score[0] = 14; G.coaching.adjust(1); assert.equal(G.coaching.calls[1].guard, guard); } });
  test('never speaks for the user', () => { const G = mine(), C = G.coaching; G.score[1] = 12; C.seen = [0, 12]; C.runs = [0, 12]; G.dead('Out of bounds', 0); run(G, 1.3); assert.equal(C.now, null); G.per = 4; C.step(); assert.deepEqual(C.calls[0], { pace: '', guard: '', on: null, play: null, set: '', inb: '', shape: '' }); });
});
