import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { empty, game, put, run, DT } from './helpers.js';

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
  test('a teammate looks at the scorer when the delayed applause starts', () => {
    const G = empty(), p = G.p[2], scorer = put(G.p[1], 2, 3);
    G.acting.react(p, 'clap', .1, 1, scorer);
    run(G, .2);
    assert.equal(p.A.g?.at, scorer);
    assert.deepEqual(G.posing.gaze(G.posing.frame(p)), [scorer.x, 1.65 * scorer.s, scorer.z]);
  });
  test('the player you control never gestures by himself', () => { const G = empty({ user: true }); G.acting.react(G.ctrl, 'clap'); assert.equal(G.ctrl.A.q, null); G.acting.react(G.p[1], 'clap'); assert.ok(G.p[1].A.q); });
  test('switching hands is a real crossover, not a pose', () => { const G = empty(), p = G.p[0]; p.sd = 1; G.acting.begin(p, 'switch'); assert.deepEqual([p.cr.a, p.cr.b], [1, -1]); });
  test('his hands stay on the ball and his elbows bent while he plays with it', () => {
    const angle = (a, b) => Math.acos(a.reduce((s, v, k) => s + v * b[k], 0) / Math.hypot(...a) / Math.hypot(...b)) * 180 / Math.PI, to = (a, b) => b.map((v, k) => v - a[k]);
    for (const n of ['sweep', 'pivot', 'pivot~', 'jab', 'jab~', 'twirl', 'toss']) for (const i of [0, 2, 4, 7]) {
      const G = empty(), p = put(G.p[i], 0, 5, { yaw: 0 }), open = n === 'twirl' || n === 'toss'; if (!open) put(G.p[i < 5 ? 5 : 0], 0, 6.7); G.give(p, 'hold');
      const step = k => { while (k-- > 0) { Object.assign(p.A, { next: 99, baseT: 9, base: open ? 'idle' : 'ready' }); for (const q of G.p) if (q !== p) G.acting.still(q); G.t += DT; G.dt = DT; G.flight.step(DT); G.poseAll(DT); } };
      step(6); p.A.pose = open ? 'low' : 'triple'; step(110); G.acting.begin(p, n); let steps = 0;
      while (p.A.g) {
        step(1); steps++; const b = G.ball.drawn || [G.ball.x, G.ball.y, G.ball.z]; // where it is seen: see trunk.js
        for (const s of ['L', 'R']) { const [U, F, H] = ['UpperArm', 'Forearm', 'Hand'].map(q => p.rig.bone(`${s} ${q}`, [0, 0, 0])), d = Math.hypot(...to(H, b)), e = angle(to(U, F), to(F, H)), at = `${n}: ${p.name}'s ${s}`; if (!p.A.air) assert.ok(d < .19, `${at} hand is ${d.toFixed(2)} m from the middle of the ball`); assert.ok(e > 25, `${at} elbow bends only ${e.toFixed()} degrees`); }
      }
      assert.ok(steps > 40, `${n} was cut short`);
    }
  });
  test('acting has its own dice, so looks never change results', () => { const G = empty(); let used = 0; G.rnd = () => { used++; return .5; }; for (const p of G.p) G.acting.update(p, DT); assert.equal(used, 0); });
});

test('nobody stands as if he held a ball unless he has it', () => {
  const G = game({ seed: 6, len: 60 }), seen = new Set(); let n = 0;
  for (let i = 0; i < 60 / DT && !G.over; i++) { G.step(DT); for (const p of G.p) if (p !== G.ball.own && G.picks.cur?.by !== p && p.act?.name !== 'tie') { // two men who pull at it both have hold of it
      n++; for (const k in p.mode) { seen.add(k); assert.doesNotMatch(k, /^(ready|holdB|d[bl])/, `${p.name}, ${p.A.ctx}`); } } }
  assert.ok(n > 1000); for (const k of ['idle', 'idle2', 'stance']) assert.ok(seen.has(k), k);
});
