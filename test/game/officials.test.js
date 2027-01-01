import { test } from 'node:test';
import assert from 'node:assert/strict';
import { empty, put, DT, CT, HOOP } from '../helpers.js';

function live() {
  const G = empty({ len: 2880, user: true, dq: 6 });
  G.give(put(G.p[0], 0, 4));
  G.rnd = () => .99;
  G.coaching.bot = () => false;
  return G;
}

test('the game clock runs through an ordinary basket and throw-in, but not a late one', () => {
  for (const [per, left, runs] of [[1, 61, true], [3, 60, false], [4, 121, true], [4, 120, false], [5, 100, false]]) {
    const G = live(); G.per = per; G.clock = G.after + left;
    G.made(0); G.runClocks(.1); G.phase = 'inb'; G.runClocks(.1);
    assert.ok(Math.abs(G.toGo - left + (runs ? .2 : 0)) < 1e-8);
    assert.equal(G.sc, 24);
  }
});

test('period bonus resets and overtime has a fourth foul penalty', () => {
  const G = live(), f = G.fouls, e = G.p[5];
  for (const per of [1, 2, 3, 4, 5]) {
    G.per = per; G.clock = G.after + 120;
    assert.ok(!f.bonus(1)); f.charge(e); assert.ok(f.bonus(1));
    f.reachIn(e, G.p[0]); assert.equal(G.next.ft.n, 2);
  }
  G.per++; G.clock = 280;
  for (let i = 0; i < 3; i++) f.charge(e);
  assert.ok(f.bonus(1)); f.reachIn(e, G.p[0]); assert.equal(G.next.ft.n, 2);
});

test('a backcourt foul resets to 24, a frontcourt foul gives at least 14', () => {
  for (const [z, sc, n] of [[-4, 7, 24], [4, 6, 14], [4, 17, 17]]) {
    const G = live(); G.ball.z = z; G.sc = sc;
    G.fouls.reachIn(G.p[5], G.p[0]); assert.equal(G.next.sc, n);
  }
});

test('airball flight is charged against the shot clock and a release between frames is reviewed', () => {
  const G = live(); G.dt = DT; G.sc = .01;
  G.ball.st = 'act'; G.runClocks(DT);
  assert.equal(G.officials.late({ t: .61, rel: .6, rate: 1 }), false);
  assert.equal(G.officials.late({ t: .601, rel: .6, rate: 1 }), true);
  Object.assign(G.ball, { st: 'free', own: null, shot: { by: G.p[0], team: 0 } });
  G.runClocks(DT); G.flight.pickUp(G.ball, G.p[1]);
  assert.equal(G.next.t, 1); assert.equal(G.p[1].st.reb, 0);
});

test('pivots are legal, sprinting or dribbling after pickup is a turnover', () => {
  for (const move of [true, false]) {
    const G = live(), p = G.p[0]; p.used = true;
    G.controls.stick.x = 1; G.officials.step(.5); assert.equal(G.phase, 'live');
    if (move) G.controls.press('move');
    else { G.controls.stick.sprint = true; G.officials.step(.4); }
    assert.equal(G.msg.txt, move ? 'Double dribble' : 'Traveling');
    assert.equal(p.st.tov, 1); assert.equal(G.next.t, 1);
  }
});

test('forcing a change during the hesitation and backing down too long', () => {
  const G = live(), p = G.p[0]; G.ball.st = 'drib'; p.hs = { t: .3, d: .5 };
  G.controls.press('move'); assert.equal(G.msg.txt, 'Carrying');
  const H = live(), q = H.p[0]; q.post = {}; H.ball.st = 'drib';
  H.officials.step(6); assert.equal(H.phase, 'live');
  q.z = HOOP - 3; H.officials.step(5); assert.equal(H.next.t, 1);
});

test('sprint and reach at a low or high pass gives a kick or punch', () => {
  for (const y of [.35, 1.3]) {
    const G = live(); G.poss = 1; G.controls.stick.sprint = true;
    Object.assign(G.ball, { st: 'pass', own: null, z: 4, y, pass: {} });
    G.controls.press('move');
    assert.equal(G.msg.txt, y < .65 ? 'Kicked ball' : 'Punching the ball');
    assert.equal(G.next.t, 1); assert.equal(G.next.sc, 24);
  }
});

test('a moving screen costs possession, simultaneous fouls keep it and the clock', () => {
  for (const screen of [true, false]) {
    const G = live(), p = put(G.p[1], 1, 4, { vx: 5 }), e = put(G.p[5], 1.5, 4, { vx: -5 });
    G.sc = 8;
    if (!screen) { p.want = { sprint: true }; e.rt = .2; }
    if (screen) G.picks.cur = { by: p, st: 'set' };
    G.contact.separate();
    assert.equal(G.next.t, screen ? 1 : 0); assert.equal(p.st.pf, 1);
    assert.equal(e.st.pf, screen ? 0 : 1); assert.equal(G.next.sc, screen ? 24 : 8);
    assert.equal(G.fouls.count(0), 0);
  }
});

test('transition, clear path and away from play fouls retain possession', () => {
  for (const [kind, shots] of [['Clear path foul', 2], ['Transition take foul', 1], ['Away from the play foul', 1]]) {
    const G = live(), h = G.p[0], e = G.p[5];
    G.officials.transition = G.t; h.vz = 4;
    if (shots === 1) G.p[6].z = 8;
    const away = kind.startsWith('Away');
    if (away) { G.per = 4; G.clock = 20; }
    G.fouls.reachIn(e, away ? G.p[1] : h, false, true);
    assert.equal(G.msg.txt, kind); assert.equal(G.next.ft.n, shots); assert.equal(G.next.ft.then.t, 0);
  }
});

test('flopping and a repeated delay award one shot without a conduct ejection', () => {
  const G = live(), e = put(G.p[5], .6, 4, { set: .3, rt: .1, rhit: true });
  G.p[0].vx = .9; G.contact.separate();
  assert.equal(G.msg.txt, 'Flopping'); assert.equal(G.next.ft.n, 1);
  assert.equal(G.misconduct.techs[e.key], undefined);
  const H = live(); H.controls.stick.sprint = true; H.ball.z = 4;
  for (let i = 0; i < 2; i++) { H.made(0); H.officials.reach(H.p[0]); assert.equal(!!H.next.ft, !!i); }
});

test('mandatory breaks, final period limits and excess timeouts', () => {
  const G = live(), C = G.coaching; G.per = 4; G.clock = 418;
  G.dead('stop', 0); C.step(); assert.equal(C.now, 0); assert.deepEqual(C.left, [3, 4]);
  C.resume(); G.clock = 178; C.step(); assert.equal(C.now, 1);
  C.step(); assert.deepEqual(C.left, [2, 2]); C.resume();
  C.left[0] = 0; C.timeout(0); assert.equal(G.next.ft.n, 1); assert.equal(G.next.ft.then.t, 1);
});

test('after a dribble a late timeout cannot move the ball up', () => {
  const G = live(); G.per = 4; G.clock = 10;
  G.ball.st = 'drib'; G.ball.z = -9; G.officials.step(DT);
  G.coaching.timeout(0); assert.ok(G.next.s.z < 0);
});

test('a successful challenge reverses a reach on the ball and earns one further challenge', () => {
  const G = live(), p = put(G.p[0], 0, 4), q = put(G.p[5], 0, 5);
  G.give(q); G.ball.z = 4.3; G.fouls.reachIn(p, q);
  assert.ok(G.officials.challenge(0)); assert.equal(p.st.pf, 0);
  assert.equal(G.fouls.count(0), 0); assert.equal(G.coaching.left[0], 7);
  G.phase = 'live'; q.z = 4.5; G.fouls.reachIn(p, q);
  assert.ok(G.officials.challenge(0)); assert.equal(p.st.pf, 1);
  assert.equal(G.coaching.left[0], 6); assert.equal(G.officials.challenges[0], 0);
});

test('lane entry cancels an offensive attempt and a defensive violation replaces a miss', () => {
  for (const defense of [false, true]) {
    const G = live(), F = G.freeThrows, p = G.p[0];
    F.setup({ p, n: 1 }); F.ready(F.cur); F.enter(G.p[defense ? 5 : 1]); F.shoot(p); F.launch(p);
    if (defense) { assert.ok(F.missed(G.ball.shot)); assert.equal(G.next.ft.n, 1); }
    else assert.equal(G.next.t, 1);
    assert.equal(p.st.fta, 0);
  }
});

test('cylinder and backboard protection apply even on a rising ball', () => {
  const G = live(), b = G.ball;
  Object.assign(b, { st: 'free', own: null, shot: { hit: true }, y: CT.RIM + .2, vy: 1, z: HOOP });
  assert.ok(G.goaltending.protectedBall());
  b.x = .45; assert.ok(!G.goaltending.protectedBall());
  b.shot = { glass: true }; assert.ok(G.goaltending.protectedBall());
});

test('banked shot interference and a wide shot on review have different outcomes', () => {
  for (const glass of [false, true]) {
    const G = live(), shooter = G.p[5], q = G.p[0];
    G.poss = 1; shooter.st.fga++;
    Object.assign(G.ball, { own: null, st: 'free', x: .5, y: 3.4, z: -HOOP, vy: -1,
      shot: { team: 1, by: shooter, pts: 2, glass, d: 2 } });
    G.goaltending.call(q); assert.equal(G.score[1], 2);
    G.officials.challenge(0);
    assert.equal(G.score[1], glass ? 2 : 0); assert.equal(shooter.st.pts, G.score[1]);
    assert.equal(!!G.next.tip, !glass);
  }
});

test('last-touch review charges a turnover and resets the shot clock', () => {
  const G = live(), p = G.p[0], q = G.p[5];
  G.sc = 7; G.scramble.free(q, 0, 1, 1, p);
  G.ball.brush = { team: 0, touch: q, time: G.t };
  G.flight.lost(G.ball); assert.equal(G.next.t, 0);
  G.officials.challenge(1); assert.equal(G.next.t, 1);
  assert.equal(p.st.tov, 1); assert.equal(G.next.sc, 24);
});

test('a hard loose-ball foul can be flagrant', () => {
  const G = live(), p = G.p[0], q = put(G.p[5], 0, 3.4, { vz: 7 });
  G.rnd = () => 0; G.fouls.loose(q, p);
  assert.ok(G.bench.out.has(q.key)); assert.equal(G.next.ft.n, 2);
  assert.equal(G.next.ft.then.t, 0);
});

test('two players crossing at speed without a reach play on', () => {
  const G = live();
  put(G.p[1], 1, 4, { vx: 5, want: { sprint: true } });
  put(G.p[5], 1.5, 4, { vx: -5 });
  G.contact.separate();
  assert.equal(G.phase, 'live');
});

test('a defensive lane violation does not wipe out a made free throw', () => {
  const G = live(), F = G.freeThrows, p = G.p[0];
  F.setup({ p, n: 1 }); F.ready(F.cur); F.enter(G.p[5]); F.shoot(p); F.launch(p);
  G.scoring.basket(1);
  assert.equal(G.score[0], 1); assert.equal(p.st.fta, 1); assert.equal(p.st.ftm, 1);
  assert.equal(G.phase, 'made'); assert.equal(G.runningInbound, false);
});

test('a free throw missing both rim and basket awards the other team possession', () => {
  const G = live(), s = { ft: true, by: G.p[0], team: 0 };
  assert.equal(G.freeThrows.missed(s), true);
  assert.equal(G.next.t, 1); assert.equal(G.next.sc, 24);
});

test('a missed first challenge spends a timeout and leaves no second challenge', () => {
  const G = live(), h = G.p[5], p = G.p[0];
  put(h, 0, 4.6); G.give(h); G.fouls.reachIn(p, h);
  assert.ok(G.officials.challenge(0)); assert.equal(G.coaching.left[0], 6);
  assert.equal(G.officials.challenges[0], 0); assert.equal(p.st.pf, 1);
  assert.equal(G.officials.challenge(0), false);
});

test('reviewing a last-minute wide shot is automatic and cannot award points', () => {
  const G = live(); G.per = 4; G.clock = 30;
  Object.assign(G.ball, { own: null, st: 'free', x: .5, y: 3.4, z: HOOP, vy: -1,
    shot: { team: 0, by: G.p[0], pts: 2, d: 2 } });
  G.goaltending.call(G.p[5]);
  assert.deepEqual(G.score, [0, 0]); assert.equal(G.next.tip, true);
  assert.equal(G.officials.review, null); assert.ok(G.ev.some(e => e.n === 'review'));
});

test('a vertical contest overturned on review restores the missed attempt and removes foul-out', () => {
  const G = live(), e = G.p[0], p = put(G.p[5], 0, 4.92);
  G.give(p); e.st.pf = 5;
  e.act = { name: 'block', x: e.x, z: e.z };
  const s = { by: p, team: 1, pts: 3, mark: G.chart.take(p, p.x, p.z, 3), fouled: true, done: true };
  G.ball.shot = s; G.fouls.onShot(e, p, s); G.fouls.settle();
  assert.equal(G.next.ft.n, 3); assert.ok(G.bench.out.has(e.key));
  assert.ok(G.officials.challenge(0)); assert.equal(e.st.pf, 5);
  assert.ok(!G.bench.out.has(e.key)); assert.equal(G.next.tip, true);
  assert.equal(p.st.fga, 1); assert.equal(p.st.tpa, 1); assert.equal(G.chart.list[0], s.mark);
});
