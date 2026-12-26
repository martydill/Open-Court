// Personal and team fouls, and free throws.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { airY, liftAt } from '../../src/game/jumps.js';
import { game, empty, put, run, until, fly, events, rolls, HOOP, DT, CT, dist } from '../helpers.js';

const line = (n = 2, o = {}, who = 0) => { const G = empty(o); G.freeThrows.setup({ p: G.p[who], n }); G.ev.length = 0; return G; };

describe('fouls', () => {
  test('count against the player and his team, and the team count restarts each period', () => {
    const G = empty(), e = G.p[6]; assert.equal(G.fouls.charge(e), 1); assert.equal(G.fouls.charge(G.p[7]), 2); assert.equal(e.st.pf, 1); assert.deepEqual(G.fouls.team, [0, 2]); G.per = 2; assert.equal(G.fouls.charge(e), 1); assert.equal(e.st.pf, 2);
  });
  test('a reach-in gives the ball back until the fifth team foul, then two shots', () => {
    const G = empty(), h = G.p[0], e = G.p[5]; G.poss = 0; G.give(h, 'hold');
    for (let i = 1; i < 5; i++) { G.fouls.reachIn(e, h); assert.equal(G.next.t, 0); assert.equal(G.next.ft, undefined); }
    G.fouls.reachIn(e, h); assert.deepEqual(G.next, { ft: { p: h, n: 2 } }); assert.match(G.msg.txt, /Two shots/);
  });
  const shooting = (shot, over = {}) => { const G = empty(), p = G.p[0]; p.st.fga = 1; if (shot.pts === 3) p.st.tpa = 1; G.dt = DT; G.ball.shot = shot; G.fouls.pending = { p, e: G.p[5], shot, t: 0, ...over }; G.fouls.settle(); return G; };
  test('fouled on a miss: two or three shots, and it is not an attempt', () => {
    let G = shooting({ pts: 2, done: true }); assert.equal(G.next.ft.n, 2); assert.equal(G.p[0].st.fga, 0); assert.equal(G.fouls.pending, null);
    G = shooting({ pts: 3, done: true }); assert.equal(G.next.ft.n, 3); assert.equal(G.p[0].st.fga, 0); assert.equal(G.p[0].st.tpa, 0); assert.match(G.msg.txt, /Three shots/);
  });
  test('fouled on a make: one shot and the attempt stands', () => { const G = shooting({ pts: 2, scored: true, done: true }); assert.equal(G.next.ft.n, 1); assert.equal(G.msg.txt, 'And one'); assert.equal(G.p[0].st.fga, 1); });
  test('what comes of a shot goes to the man who took it, even if somebody has come on for him', () => {
    for (const make of [true, false]) { const G = empty(), p = G.p[0], was = p.st, shot = { by: p, line: was, team: 0, pts: 3, x: 0, z: 5, d: 8, done: !make }; was.fga = was.tpa = 1; G.dt = DT; G.ball.shot = shot; G.fouls.pending = { p, e: G.p[5], shot, t: 0 }; assert.ok(G.bench.bring(p, G.bench.pool[0][5])); if (make) G.scoring.fieldGoal(0, shot); G.fouls.settle(); const n = +make; assert.deepEqual([was.pts, was.fgm, was.fga, was.tpm, was.tpa], [3 * n, n, n, n, n]); assert.deepEqual([p.st.pts, p.st.fgm, p.st.fga, p.st.tpa], [0, 0, 0, 0]); }
  });
  test('waits for the ball to come down, but not for ever', () => { const G = shooting({ pts: 2 }); assert.ok(G.fouls.pending); assert.equal(G.next, null); assert.equal(shooting({ pts: 2 }, { t: 4 }).fouls.pending, null); });
});

describe('the free-throw line-up', () => {
  for (const who of [0, 9]) test(`shooter ${who}: at the line, others around the lane`, () => {
    const G = line(2, {}, who), p = G.p[who]; assert.equal(G.phase, 'ft'); assert.equal(G.ball.own, p); assert.equal(Math.abs(p.x), 0); assert.ok(Math.abs(G.out(p) - 4.5) < 1e-9);
    const seen = new Set(); for (const q of G.p) { seen.add(`${q.x},${q.z}`); assert.ok(Math.abs(q.x) < CT.X && Math.abs(q.z) < CT.Z); if (q !== p) assert.ok(Math.abs(q.x) > 2.1 || G.out(q, p.team) > 6, `${q.id} is in the lane`); } assert.equal(seen.size, 10);
    const near = G.p.filter(q => q !== p).sort((a, b) => G.dh(a, p.team) - G.dh(b, p.team)).slice(0, 2); assert.ok(near.every(q => q.team !== p.team), 'the defence gets the inside spots');
  });
});

describe('free throws', () => {
  const launch = (G, roll, let_, more = {}) => { const p = G.freeThrows.cur.p; G.freeThrows.shoot(p); Object.assign(p.act, { t: .64 }, let_ == null ? {} : { let: let_ }, more); Object.assign(G.ball, { x: 0, y: 2.4, z: p.z + .3 }); G.rnd = rolls(roll, .5); G.shooting.launch(p); p.act = null; return G; };
  test('a make scores one, a miss scores none, both are attempts', () => {
    let G = launch(line(), [.01]); assert.equal(G.ball.shot.make, true); fly(G, G => G.ball.shot && G.ball.shot.done); assert.deepEqual(G.score, [1, 0]); assert.equal(G.p[0].st.ftm, 1); assert.equal(G.p[0].st.fta, 1); assert.equal(G.p[0].st.pts, 1); assert.equal(G.p[0].st.fga, 0);
    G = launch(line(), [.999]); assert.equal(G.ball.shot.make, false); fly(G, G => G.ball.shot.done); assert.deepEqual(G.score, [0, 0]); assert.equal(G.p[0].st.fta, 1);
  });
  test('play goes live only when the last one leaves the hand', () => { const G = launch(line(2), [.01]); assert.equal(G.phase, 'ft'); const H = launch(line(1), [.01]); assert.equal(H.phase, 'live'); assert.equal(H.freeThrows.cur, null); });
  test('a made last free throw gives the other team the ball', () => { const G = launch(line(1), [.01]); fly(G, G => G.phase === 'made'); assert.equal(G.poss, 1); assert.equal(G.sc, 24); });
  test('one that is meant to go in does, however low he lets go', () => { for (const s of [1.75, 1.95, 2.15]) for (const r of [.01, .2, .4, .6]) { const G = line(1), p = G.p[0]; G.ball.y = s; p.act = { name: 'shot', ft: true, user: false }; G.ball.x = p.x; G.ball.z = p.z + .3; G.rnd = rolls([.01], r); G.freeThrows.launch(p); assert.ok(G.ball.shot.make); const shot = G.ball.shot; fly(G, () => shot.scored || shot.done); assert.ok(shot.scored, `from ${s} m, roll ${r}`); } });
  test('a missed last free throw can be rebounded', () => { const G = launch(line(1), [.999]); until(G, G => events(G, 'rebound').length || G.phase !== 'live', 6); assert.equal(events(G, 'rebound').length, 1); });
  test('the computer shoots them all by itself', () => { const G = line(3); G.rnd = () => .3; until(G, G => G.phase === 'made', 20); assert.deepEqual(G.score, [3, 0]); assert.equal(G.p[0].st.fta, 3); });
  test('better shooters make more', () => { // the same roll, either side of the rating
    const f = ft => { const G = line(); G.p[0].a = { ...G.p[0].a, ft }; return launch(G, [.7]).ball.shot.make; }; assert.equal(f(90), true); assert.equal(f(50), false);
  });
  test('user timing: green is nearly sure, way off is nearly hopeless', () => {
    const shoot = (l, r = .5) => { const G = line(2, { user: true }); return launch(G, [r], l); };
    let G = shoot(.576, .9); assert.equal(G.controls.meter.res, 'Perfect release'); assert.equal(G.controls.meter.good, 2); assert.equal(G.ball.shot.make, true);
    assert.equal(shoot(.53).controls.meter.res, 'Slightly early'); assert.equal(shoot(.62).controls.meter.res, 'Slightly late'); G = shoot(.40, .4); assert.equal(G.controls.meter.res, 'Early'); assert.equal(G.ball.shot.make, false); assert.equal(shoot(.75).controls.meter.res, 'Late');
  });
  test('the green window is wider for good free-throw shooters and easier levels', () => {
    const ok = (ft, diff, l) => { const G = line(2, { user: true, diff }); G.p[0].a = { ...G.p[0].a, ft }; return launch(G, [.5], l).controls.meter.good === 2; };
    assert.equal(ok(95, 'Pro', .605), true); assert.equal(ok(40, 'Pro', .605), false); assert.equal(ok(80, 'Rookie', .612), true); assert.equal(ok(80, 'Pro', .612), false);
  });
  test('the user has ten seconds; after that it counts as a miss', () => {
    const G = line(2, { user: true }); run(G, 9.9); assert.equal(G.p[0].st.fta, 0); run(G, .3); assert.equal(G.p[0].st.fta, 1); assert.equal(G.phase, 'ft'); run(G, 10.1); assert.equal(G.p[0].st.fta, 2); assert.equal(G.phase, 'dead'); assert.equal(G.next.t, 1); assert.equal(G.freeThrows.cur, null);
  });
  test('the buttons do nothing on somebody else’s free throw', () => { const G = line(2, { user: true }, 5); run(G, .5); for (const b of ['shoot', 'pass', 'move', 'screen']) G.controls.press(b); assert.ok(G.p.every(p => !p.act)); assert.equal(G.controls.hold, null); });
  test('the user shoots with the button, once he is set', () => { const G = line(1, { user: true }); G.controls.press('shoot'); assert.equal(G.p[0].act, null, 'too soon'); run(G, .4); G.controls.press('shoot'); assert.ok(G.p[0].act.ft); assert.equal(G.controls.hold, G.p[0].act); until(G, () => G.controls.hold.t >= .5, 2); G.controls.release('shoot'); until(G, () => G.ball.shot, 2); assert.equal(G.p[0].st.fta, 1); });
  test('between two shots somebody else fetches the ball and throws it back, and goes back to his place', () => {
    for (const [who, roll] of [[0, .01], [0, .999], [5, .01], [5, .999]]) {
      const G = line(2, { user: true }, who), p = G.p[who], f = G.freeThrows.cur, b = G.ball, me = G.ctrl, last = G.passing.last; run(G, .5); launch(G, [roll]); G.ev.length = 0; let at = [b.x, b.y, b.z]; const had = new Set();
      until(G, () => !f.gone, 5, () => { const d = Math.hypot(b.x - at[0], b.y - at[1], b.z - at[2]); assert.ok(d < .35, `the ball moved ${d.toFixed(2)} m in a frame`); at = [b.x, b.y, b.z]; if (b.own) had.add(b.own.id); });
      assert.deepEqual([...had], [f.man.id, who]); assert.notEqual(f.man, me); assert.equal(b.own, p); assert.equal(G.phase, 'ft'); assert.equal(G.poss, p.team); assert.equal(G.sc, 24); assert.equal(G.ctrl, me); assert.equal(G.passing.last, last);
      for (const n of ['pass', 'rebound', 'steal']) assert.equal(events(G, n).length, 0, n); if (who === 0) { run(G, 2); const [x, z] = f.spots[f.man.id]; assert.ok(Math.hypot(f.man.x - x, f.man.z - z) < .2, 'home again'); }
    }
  });
  test('he goes over the line for it, and if he can’t get it the game goes on', () => {
    const missed = () => { const G = line(2); run(G, .5); launch(G, [.999]); G.ball.shot.done = true; return G; }; let G = missed(); Object.assign(G.ball, { x: 2, y: .12, z: HOOP + 1.9, vx: 0, vy: 0, vz: 0 }); until(G, () => !G.freeThrows.cur.gone, 5); assert.ok(G.freeThrows.cur.back === false && G.freeThrows.cur.i === 1);
    G = missed(); until(G, () => !G.freeThrows.cur.gone, 8, G => { Object.assign(G.ball, { x: 0, y: 9, z: 0, vx: 0, vy: 0, vz: 0 }); }); assert.equal(G.ball.own, G.p[0]);
  });
  test('nobody jumps until the ball is at the rim', () => {
    const G = launch(line(1), [.999]), q = G.p[5]; assert.equal(G.phase, 'live'); assert.equal(G.freeThrows.inAir(), true); G.defense.jump(q); assert.equal(q.act, null);
    G.ball.shot.hit = true; assert.equal(G.freeThrows.inAir(), false); G.defense.jump(q); assert.equal(q.act.name, 'block');
  });
  test('the shooter keeps his feet on the floor', () => { const G = line(); G.freeThrows.shoot(G.p[0]); const a = G.p[0].act; a.t = .7; assert.equal(airY(a), 0); assert.equal(liftAt(a), 0); });
});
