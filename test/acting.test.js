import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { empty, put, run, HOOP, DT, rolls } from './helpers.js';

const ctx = (G, p, sp = 0) => G.acting.context(p, sp, G.acting.nearest(p)[0]);

describe('nearest', () => {
  test('finds the closest opponent and ignores team-mates', () => {
    const G = empty(), p = put(G.p[0], 0, 5); put(G.p[1], .5, 5); put(G.p[6], 0, 7); put(G.p[7], 0, 8);
    assert.deepEqual(G.acting.nearest(p), [2, G.p[6]]);
  });
  test('gives 9 m and nobody when the floor is clear', () => { const G = empty(); put(G.p[0], 0, 10); assert.deepEqual(G.acting.nearest(G.p[0]), [9, null]); });
  test('skips players who are off the court', () => { const G = empty(); put(G.p[0], 0, 5); put(G.p[6], 0, 6, { off: true }); assert.equal(G.acting.nearest(G.p[0])[1], null); });
});

describe('pick', () => {
  test('follows the weights', () => { const { acting: A } = empty(), l = [['a', 1], ['b', 2], ['c', 1]]; A.r = () => .1; assert.equal(A.pick(l), 'a'); A.r = () => .5; assert.equal(A.pick(l), 'b'); A.r = () => .9; assert.equal(A.pick(l), 'c'); });
  test('never picks a zero weight and rarely repeats itself', () => {
    const { acting: A } = empty(); let n = 0; for (let i = 0; i < 2000; i++) { const k = A.pick([['a', 1], ['b', 1], ['c', 1], ['z', 0]], 'a'); assert.notEqual(k, 'z'); if (k === 'a') n++; }
    assert.ok(n < 60, `repeated ${n} times in 2000`);
  });
});

describe('context', () => {
  const withBall = (st, nd) => { const G = empty(), p = put(G.p[0], 0, 5); G.give(p, st); put(G.p[5], 0, 5 + nd); return ctx(G, p); };
  test('with the ball: guarded or open, held or dribbled', () => {
    assert.equal(withBall('hold', 1), 'guardHold'); assert.equal(withBall('hold', 5), 'openHold');
    assert.equal(withBall('drib', 1), 'guardDrib'); assert.equal(withBall('drib', 5), 'openDrib');
  });
  test('dribbling on the move', () => { const G = empty(); G.give(G.p[0], 'drib'); assert.equal(ctx(G, G.p[0], 3), 'dribMove'); });
  test('a guarded man stays guarded until the defender backs well off', () => {
    const G = empty(), p = put(G.p[0], 0, 5), d = put(G.p[5], 0, 7.5); G.give(p, 'hold'); assert.equal(ctx(G, p), 'openHold');
    d.z = 7; ctx(G, p); d.z = 7.5; assert.equal(ctx(G, p), 'guardHold'); d.z = 8; assert.equal(ctx(G, p), 'openHold');
  });
  test('on defence: on the ball, denying, or helping', () => {
    const G = empty(); G.give(put(G.p[0], 0, 5), 'hold'); G.ball.x = 0; G.ball.z = 5; put(G.p[5], 0, 8); assert.equal(ctx(G, G.p[5]), 'onBall');
    put(G.p[1], 4, 5); put(G.p[6], 4, 7); assert.equal(ctx(G, G.p[6]), 'deny');
    put(G.p[2], 6, 11); put(G.p[7], 3, 9); assert.equal(ctx(G, G.p[7]), 'help');
  });
  test('everyone relaxes at a stoppage, waits on a free throw and chases a loose ball', () => {
    const G = empty(); assert.equal(ctx(G, G.p[3]), 'loose'); G.phase = 'ft'; assert.equal(ctx(G, G.p[3]), 'wait'); G.phase = 'dead'; assert.equal(ctx(G, G.p[3]), 'dead'); G.phase = 'live'; G.over = true; assert.equal(ctx(G, G.p[3]), 'dead');
  });
  test('after a basket the scoring team drops off', () => { const G = empty(); G.phase = 'made'; G.poss = 1; assert.equal(ctx(G, G.p[0]), 'dead'); assert.equal(ctx(G, G.p[5]), 'offIdle'); });
  test('the inbounder carries the ball out, then looks to pass', () => {
    const G = empty(), p = G.p[2]; G.give(p, 'hold'); G.phase = 'inb'; G.inbounds.cur = { p, ready: false }; assert.equal(ctx(G, p), 'carry'); G.inbounds.cur.ready = true; assert.equal(ctx(G, p), 'inbound');
  });
});

describe('gestures', () => {
  test('a reaction waits its delay, plays and ends', () => {
    const G = empty(), p = G.p[3]; G.phase = 'dead'; G.pt = 99; p.A.next = 99; G.acting.react(p, 'clap', .2, 1);
    run(G, .1); assert.notEqual(p.A.g && p.A.g.n, 'clap'); run(G, .2); assert.equal(p.A.g.n, 'clap'); assert.equal(p.A.g.react, true); run(G, 1.2); assert.notEqual(p.A.g && p.A.g.n, 'clap');
  });
  test('the player you control never gestures by himself', () => { const G = empty({ user: true }); G.acting.react(G.ctrl, 'clap'); assert.equal(G.ctrl.A.q, null); G.acting.react(G.p[1], 'clap'); assert.ok(G.p[1].A.q); });
  test('switching hands is a real crossover, not a pose', () => { const G = empty(), p = G.p[0]; p.sd = 1; G.acting.begin(p, 'switch'); assert.deepEqual([p.cr.a, p.cr.b], [1, -1]); });
  test('acting has its own dice, so looks never change results', () => { const G = empty(); let used = 0; G.rnd = () => { used++; return .5; }; for (const p of G.p) G.acting.update(p, DT); assert.equal(used, 0); });
});
