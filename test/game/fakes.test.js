// Pump fakes, and passing out of a shot.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { TAP } from '../../src/game/fakes.js';
import { empty, put, run, until, events, HOOP, DT } from '../helpers.js';

const mine = (d = 6, st = 'hold', o = {}) => { const G = empty({ user: true, ...o }), p = put(G.p[0], 0, HOOP - d); G.poss = 0; G.give(p, st); G.offense.offBall = G.defense.think = () => ({ x: 0, z: 0 }); G.ev.length = 0; return [G, p]; };
const rate = p => { p.a = { ...p.a, three: 90 }; return p; };
const tap = G => { G.controls.press('shoot'); run(G, .06); G.controls.release('shoot'); };
const faked = (G, p) => { tap(G); assert.ok(p.act.fake); until(G, () => !p.act, 1.5); };

describe('a tap of the shoot button', () => {
  test('fakes: the ball goes up and comes back, and his feet stay down', () => {
    const [G, p] = mine(); let top = 0; tap(G); assert.ok(p.act.fake); assert.equal(G.controls.hold, null); until(G, () => !p.act, 1.5, () => { top = Math.max(top, G.ball.y); assert.ok(!p.act || p.act.t < p.act.arc[0], 'left the floor'); });
    assert.ok(top > 1.75, `only got to ${top}`); assert.equal(G.ball.own.id, p.id); assert.equal(G.ball.st, 'hold'); assert.equal(G.ball.shot, null); assert.equal(p.st.fga, 0); assert.equal(events(G, 'shot').length, 0); assert.equal(G.controls.meter, null);
  });
  test('the ball never jumps', () => { const [G] = mine(); let was = null; run(G, .4); G.controls.press('shoot'); for (let i = 0; i < 60; i++) { if (i === 4) G.controls.release('shoot'); G.step(DT); const b = G.ball; if (was) assert.ok(Math.hypot(b.x - was[0], b.y - was[1], b.z - was[2]) < .17, `step ${i}`); was = [b.x, b.y, b.z]; } });
  test('held longer it is a shot', () => { const [G, p] = mine(); G.controls.press('shoot'); until(G, () => p.act.t > TAP, 1); G.controls.release('shoot'); assert.ok(!p.act.fake); until(G, () => G.ball.shot, 1); });
  test('a free throw is never a fake', () => { const G = empty({ user: true }); G.freeThrows.setup({ p: G.p[0], n: 1 }); until(G, () => G.ball.own === G.p[0], 3); run(G, .5); tap(G); assert.ok(!G.p[0].act.fake); until(G, () => G.ball.shot, 1); });
  test('the shot clock runs on, and catches him', () => { const [G] = mine(); G.sc = .3; tap(G); until(G, () => G.phase === 'dead', 1.5); assert.equal(G.msg.txt, 'Shot clock violation'); });
});

describe('the dribble', () => {
  const push = (G, sec = .5) => { G.controls.stick = { x: 1, z: 0, sprint: false }; run(G, sec); };
  test('faked straight from a catch, he can still put it down and go', () => { const [G, p] = mine(); faked(G, p); assert.equal(p.used, false); const x = p.x; push(G); assert.equal(G.ball.st, 'drib'); assert.ok(Math.abs(p.x - x) > .5); });
  test('picked up to fake, it is gone', () => { const [G, p] = mine(6, 'drib'); faked(G, p); assert.equal(p.used, true); const { x } = p; push(G); assert.ok(Math.abs(p.x - x) < .05); assert.equal(G.ball.st, 'hold'); G.controls.press('move'); assert.equal(p.cr, null); assert.equal(G.ball.st, 'hold'); assert.equal(G.picks.call(p), false); });
  test('he can still shoot, or pass, and starts afresh with the next catch', () => { let [G, p] = mine(6, 'drib'); faked(G, p); G.controls.press('shoot'); assert.equal(p.act.name, 'shot');[G, p] = mine(6, 'drib'); const q = put(G.p[1], 4, HOOP - 6); faked(G, p); G.controls.press('pass'); until(G, () => G.ball.own === q, 2); assert.equal(q.used, false); G.give(p); assert.equal(p.used, false); });
  test('in practice you may dribble again', () => { const G = empty({ user: true, solo: true }), p = G.practice.man; G.give(p, 'drib'); tap(G); until(G, () => !p.act, 1.5); assert.equal(p.used, false); });
});

describe('the defender', () => {
  const guard = (roll, set = () => { }) => { const [G, p] = mine(), e = put(G.p[5], 0, p.z + 1.3); set(G, p, e); G.rnd = () => roll; tap(G); until(G, () => !p.act || e.act, 1.5); return [G, p, e]; };
  test('may leave his feet', () => { const [G, p, e] = guard(.05); assert.equal(e.act.name, 'block'); assert.ok(e.act.bit); assert.equal(p.sold, G.t); assert.deepEqual(events(G, 'bite'), [{ n: 'bite', by: 0, who: 5 }]); });
  test('or stay down', () => assert.equal(guard(.95)[2].act, null));
  test('is not made to jump when the user is playing him', () => { const G = empty({ user: true }), p = put(G.p[5], 0, -HOOP + 6), e = put(G.p[0], 0, p.z - 1.2); G.poss = 1; G.give(p, 'hold'); G.ctrl = e; G.rnd = () => 0; G.shooting.shoot(p); G.fakes.start(p); until(G, () => !p.act || p.act.fake.sold, 1); assert.equal(e.act, null); });
  test('nobody across the floor cares', () => assert.equal(guard(.05, (G, p, e) => { e.z = p.z + 3; })[2].act, null));
  test('falls for it less often the second time, and a clever one less often at all', () => {
    const n = (fakes, iq) => { let k = 0; for (let i = 0; i < 100; i++) { const [G, p] = mine(), e = put(G.p[5], 0, p.z + 1.3); e.a = { ...e.a, iq }; p.fakes = fakes; G.rnd = () => (i + .5) / 100; G.fakes.sell(p); if (e.act) k++; } return k; }; assert.ok(n(0, 70) > 30); assert.ok(n(1, 70) < n(0, 70) * .6); assert.ok(n(0, 95) < n(0, 45));
  });
  test('in the air he hardly bothers the real shot, but may land on the shooter', () => {
    const G = empty(), p = put(G.p[0], 0, HOOP - 6), e = put(G.p[5], 0, HOOP - 5.2); e.act = { name: 'block', t: .5 }; const real = G.defense.contest(p).c; e.act.bit = true; assert.ok(G.defense.contest(p).c < real * .5);
    const fouls = bit => { e.act.bit = bit; let k = 0; for (let i = 0; i < 1000; i++) { G.rnd = () => (i + .5) / 1000; if (G.shooting.fouledBy(p, { name: 'shot' }, false)) k++; } return k; }; assert.ok(fouls(true) > fouls(false) * 1.8);
  });
});

describe('passing out of a shot', () => {
  const start = (sec, z = 6) => { const [G, p] = mine(z), q = put(G.p[1], 5, HOOP - 6); G.controls.press('shoot'); run(G, sec); return [G, p, q]; };
  test('from the floor he brings it down and passes', () => { const [G, p, q] = start(.15); G.controls.press('pass'); assert.equal(p.act.name, 'pass'); assert.equal(G.controls.hold, null); until(G, () => G.ball.own === q, 2); assert.equal(p.st.fga, 0); assert.equal(G.ctrl.id, q.id); });
  test('in the air it goes straight away, and he comes down as from a shot', () => { const [G, p, q] = start(.45); assert.ok(p.act.t > p.act.arc[0]); G.controls.press('pass'); assert.equal(G.ball.st, 'pass'); assert.equal(p.act.name, 'shot'); G.controls.release('shoot'); until(G, () => G.ball.own === q, 2); until(G, () => !p.act, 2); assert.equal(p.st.fga, 0); assert.equal(events(G, 'shot').length, 0); assert.equal(G.controls.meter, null); });
  test('after letting go of the button there is still a moment', () => { const [G, , q] = start(.4); G.controls.release('shoot'); G.controls.press('pass'); assert.equal(G.ball.st, 'pass'); assert.equal(G.ball.pass.to.id, q.id); });
  test('not once the ball has gone', () => { const [G, p] = start(.4); until(G, () => G.ball.shot, 1); assert.equal(G.fakes.passOut(p, G.p[1]), false); assert.ok(G.ball.shot); });
  test('a layup can be passed off too, a dunk cannot', () => { const [G, p] = mine(3), q = put(G.p[1], 5, HOOP - 6); p.a = { ...p.a, dunk: 25 }; p.vz = 3; G.controls.press('shoot'); assert.equal(p.act.name, 'layup'); assert.ok(!p.act.dunk); assert.ok(G.fakes.passOut(p, q)); until(G, () => G.ball.own === q, 2); const [H, r] = mine(3); H.dunks.start(r); assert.equal(H.fakes.canPass(r), false); });
  test('tapping a team-mate does it as well', () => { const [G, , q] = start(.45); G.controls.tapPass(q); assert.equal(G.ball.pass.to.id, q.id); });
});

describe('the computer', () => {
  const cpu = (d = 7) => { const G = empty(), p = put(G.p[0], 0, HOOP - d), e = put(G.p[5], 0, p.z + 1.4); G.poss = 0; p.a = { ...p.a, three: 85, mid: 85 }; G.give(p, 'hold'); G.sc = 18; G.rnd = () => .1; return [G, p, e]; };
  test('fakes when a man runs at him', () => { const [G, p, e] = cpu(); e.vz = -3; p.holdT = .3; G.offense.handler(p, DT); assert.ok(p.act.fake); });
  test('and drives by if it works', () => { const [G, p] = cpu(); p.sold = G.t; p.think = 1; const w = G.offense.handler(p, DT); assert.equal(G.ball.st, 'drib'); assert.ok(p.drv > 0); assert.ok(w.sprint); });
  test('with his dribble gone he shoots or passes', () => { const [G, p] = cpu(); p.used = true; p.sold = G.t; p.think = -1; G.offense.handler(p, DT); assert.equal(p.act.name, 'shot'); const [H, r, e] = cpu(9.3); put(H.p[1], 4, HOOP - 7); r.used = true; r.think = -1; r.sold = -9; e.z = r.z + .8; r.a.three = 40; H.rnd = () => .5; H.offense.handler(r, DT); assert.equal(r.act.name, 'pass'); });
  test('passes out of a shot that is smothered, if somebody is open', () => { const f = open => { const [G, p, e] = cpu(6); G.shooting.shoot(p); p.act.t = .3; put(e, -.4, p.z + .4); e.act = { name: 'block', t: .3 }; rate(put(G.p[1], 6.9, HOOP - 1)); if (!open) put(G.p[6], 6.6, HOOP - 1.4); G.offense.rethink(p, p.act); return p.act.name; }; assert.equal(f(true), 'pass'); assert.equal(f(false), 'shot'); });
});
