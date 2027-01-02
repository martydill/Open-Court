// Shot selection by position, odds, contests, release timing, blocks, shooting fouls and scoring.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { DUNKS } from '../../src/animation/dunks.js';
import { blockRise, blockTravel } from '../../src/game/jumps.js';
import { rash } from '../../src/game/ratings.js';
import { CT, empty, put, run, until, fly, events, rolls, HOOP, DT } from '../helpers.js';

const rate = (p, a) => { p.a = { ...p.a, ...a }; return p; };
// p[0] stands `d` metres straight out with the ball; the computer plays him unless `user`
const shooter = (d = 5, o = {}, x = 0) => { const G = empty(o), p = put(G.p[0], x, HOOP - d); p.yaw = Math.atan2(-p.x, HOOP - p.z); G.poss = 0; G.give(p, 'hold'); G.ev.length = 0; return G; };
// run the motion to the release with chosen dice, so G.ball is in flight afterwards
const release = (G, make, act = {}) => {
  const p = G.p[0]; if (!p.act) G.shooting.shoot(p); Object.assign(p.act, act); G.rnd = make === undefined ? () => .5 : rolls([make ? .001 : .999], .5); p.act.t = p.act.rel; Object.assign(G.ball, { x: p.x, y: 2.5, z: p.z + .3 }); G.shooting.launch(p); return G; };

describe('contest', () => {
  const c = (dx, dz, more) => { const G = shooter(5); put(G.p[5], G.p[0].x + dx, G.p[0].z + dz, more); return G.defense.contest(G.p[0]); };
  test('nobody close means no contest', () => { assert.deepEqual(c(0, 3), { c: 0, who: null }); });
  test('closer is tighter, and it names the defender', () => { assert.ok(c(0, .7).c > c(0, 1.2).c && c(0, 1.2).c > c(0, 2).c); assert.equal(c(0, .7).who.id, 5); });
  test('in front counts, behind hardly does', () => { assert.ok(c(0, .8).c > c(.8, 0).c && c(.8, 0).c > 0); assert.ok(c(0, -.8).c < 1e-9); });
  test('a jump bothers him about twice as much', () => { const up = c(0, .9, { act: { name: 'block', t: .4 } }).c, dn = c(0, .9).c; assert.ok(up / dn > 1.7 && up / dn < 2.6); assert.ok(c(0, .9, { act: { name: 'block', t: .05 } }).c < up); });
  test('better defenders contest better', () => { const f = def => { const G = shooter(5); rate(put(G.p[5], 0, G.p[0].z + 1), { def }); return G.defense.contest(G.p[0]).c; }; assert.ok(f(90) > f(50)); });
  test('a leaper contests a jump better than a man who stays down', () => { const f = jmp => { const G = shooter(5); rate(put(G.p[5], 0, G.p[0].z + 1, { act: { name: 'block', t: .4 } }), { jmp }); return G.defense.contest(G.p[0]).c; }; assert.ok(f(95) > f(45)); });
  test('the tightest defender counts, not the sum', () => { const G = shooter(5); put(G.p[5], 0, G.p[0].z + .8); const a = G.defense.contest(G.p[0]).c; put(G.p[6], .4, G.p[0].z + 1.6); assert.equal(G.defense.contest(G.p[0]).c, a); });
});

describe('odds', () => {
  const G = empty(), at = (d, con = 0, a = {}, lay) => { const p = { ...G.p[0], a: { ...G.p[0].a, three: 80, mid: 80, fin: 80, ...a } }; return G.shooting.odds(p, 0, HOOP - d, con, lay); };
  test('fall with distance and with a contest', () => { assert.ok(at(1) > at(3) && at(3) > at(5)); assert.ok(at(7.5) > at(10) && at(10) > at(13)); for (const d of [2, 5, 8]) assert.ok(at(d, .5) < at(d)); assert.ok(at(1, .8, {}, true) < at(1, 0, {}, true)); });
  test('each range uses its own rating', () => {
    assert.ok(at(8, 0, { three: 95 }) > at(8)); assert.equal(at(8, 0, { mid: 95, fin: 95 }), at(8)); assert.ok(at(5, 0, { mid: 95 }) > at(5)); assert.equal(at(5, 0, { three: 95, fin: 95 }), at(5)); assert.ok(at(1, 0, { fin: 95 }, true) > at(1, 0, {}, true)); assert.equal(at(1, 0, { mid: 95 }, true), at(1, 0, {}, true));
  });
  test('an open layup beats an open jumper, which beats an open three', () => assert.ok(at(1, 0, {}, true) > at(4) && at(4) > at(8)));
  test('are never certain either way', () => { assert.equal(at(25, 1, { three: 60 }), .02); assert.ok(at(1, 0, { fin: 200 }, true) <= .97); });
  test('stay believable: a good shooter makes roughly 40-50% of open threes', () => { const p = at(7.4, 0, { three: 85 }); assert.ok(p > .38 && p < .52, String(p)); });
});

describe('shoot chooses the shot', () => {
  test('from range it is a jump shot', () => { const G = shooter(6); G.shooting.shoot(G.p[0]); assert.equal(G.p[0].act.name, 'shot'); assert.equal(G.ball.st, 'act'); });
  test('standing right under the basket it is a layup', () => { const G = shooter(1.5); G.acting.r = () => .99; G.shooting.shoot(G.p[0]); assert.equal(G.p[0].act.name, 'layup'); assert.equal(!!G.p[0].act.dunk, false); });
  test('driving at the rim a dunker dunks, others lay it in', () => {
    const f = dunk => { const G = shooter(3); rate(G.p[0], { dunk }); G.p[0].vz = 4; G.shooting.shoot(G.p[0]); return G.p[0].act; }; assert.equal(f(26).dunk, true); const l = f(25); assert.equal(l.name, 'layup'); assert.ok(!l.dunk);
  });
  test('traffic deters a weak dunker more than a strong one', () => {
    const drive = dunk => { const G = shooter(3), p = rate(G.p[0], { dunk, jmp: 80 }); p.vz = 4; G.defense.contest = () => ({ c: .65 }); G.shooting.shoot(p); return !!p.act.dunk; };
    assert.equal(drive(45), false); assert.equal(drive(95), true);
  });
  test('too tired to dunk', () => { const G = shooter(3); rate(G.p[0], { dunk: 99 }); G.p[0].vz = 4; G.p[0].en = .05; G.shooting.shoot(G.p[0]); assert.ok(!G.p[0].act.dunk); });
  test('running at the basket from distance is still a jumper', () => { const G = shooter(6.5); G.p[0].vz = 5; G.shooting.shoot(G.p[0]); assert.equal(G.p[0].act.name, 'shot'); });
  test('falling away leans back', () => { const G = shooter(5); G.p[0].vz = -2; G.shooting.shoot(G.p[0]); assert.equal(G.p[0].act.lean, -.20); });
  test('it costs energy', () => { const G = shooter(6); G.shooting.shoot(G.p[0]); assert.ok(G.p[0].en < 1); });
  const crowd = stick => { const G = shooter(4, { user: true }), p = G.p[0]; p.vz = 4; put(G.p[5], 0, p.z + 1.2); G.controls.stick = stick; G.shooting.shoot(p); return p.act; };
  test('stick to the side: euro step that way', () => { const a = crowd({ x: 1, z: 0 }); assert.equal(a.kind, 'euro'); const b = crowd({ x: -1, z: 0 }); assert.equal(b.eu, -a.eu); });
  test('straight at a defender: floater', () => assert.equal(crowd({ x: 0, z: 1 }).kind, 'float'));
  test('the computer steps around the defender, away from him', () => { const G = shooter(3), p = rate(G.p[0], { dunk: 25 }); p.vz = 4; const e = put(G.p[5], .3, p.z + 1.2); G.acting.r = () => 0; const f = G.shooting.evade(p, 3, 4, 4, 0, 1); assert.equal(f.k, 'euro'); assert.equal(f.side, -1); assert.equal(f.fr, e); });
  test('the euro step can freeze him', () => { const G = shooter(3), p = rate(G.p[0], { dunk: 25 }); p.vz = 4; const e = put(G.p[5], .3, p.z + 1.2); G.acting.r = () => 0; G.rnd = () => 0; G.shooting.shoot(p); assert.equal(p.act.kind, 'euro'); assert.ok(e.stun > .2); });
  test('left-handers finish left', () => { const G = shooter(1.5); G.acting.r = () => .5; G.p[0].pl = { ...G.p[0].pl, left: true }; assert.equal(G.shooting.handed(G.p[0], .12), true); G.p[0].pl.left = false; assert.equal(G.shooting.handed(G.p[0], .12), false); });
  test('right-handers switch to the left on the left side of the basket', () => { // facing +z, the player's left is +x
    const G = shooter(1.5, {}, 1.5); G.acting.r = () => .5; G.p[0].pl = { ...G.p[0].pl, left: false }; assert.equal(G.shooting.handed(G.p[0], .12), true); G.p[0].x = -1.5; assert.equal(G.shooting.handed(G.p[0], .12), false);
  });
});

describe('release', () => {
  test('records the shot and counts the attempt', () => {
    let G = release(shooter(5), true); const s = G.ball.shot; assert.equal(s.pts, 2); assert.equal(s.by, G.p[0]); assert.equal(s.make, true); assert.ok(Math.abs(s.d - 5) < 1e-9); assert.equal(G.ball.own, null); assert.equal(G.ball.st, 'free'); assert.deepEqual([G.p[0].st.fga, G.p[0].st.tpa], [1, 0]); assert.equal(events(G, 'shot').length, 1);
    G = release(shooter(8), true); assert.equal(G.ball.shot.pts, 3); assert.deepEqual([G.p[0].st.fga, G.p[0].st.tpa], [1, 1]);
  });
  test('it is worth what the spot he took off from is worth', () => { const G = shooter(7.4); G.shooting.shoot(G.p[0]); G.p[0].z += .5; release(G, true); assert.equal(G.ball.shot.pts, 3); });
  test('a shot meant to go in does, from anywhere', () => {
    for (const d of [2, 3.5, 5, 7, 8.5, 11, 16]) for (const x of [-6, -2, 0, 3, 6.9]) { const G = shooter(d, {}, x); release(G, true); fly(G, G => G.ball.shot.done || G.phase === 'made'); assert.equal(G.score[0], G.ball.shot.pts, `from ${x}, ${d}`); }
  });
  test('layups go up steeply, long shots flatter', () => { const angle = (d, act) => { const { ball: b } = release(shooter(d), true, act); return Math.atan2(b.vy, Math.hypot(b.vx, b.vz)) * 180 / Math.PI; }; assert.ok(angle(1.5) > 65); assert.ok(angle(5) > angle(9) && angle(9) > 40); });
  test('a shot meant to miss comes off the rim', () => { for (const d of [3.5, 5, 8]) { const G = release(shooter(d), false); assert.equal(G.ball.shot.make, false); fly(G, G => G.ball.shot.done || G.ball.shot.hit); assert.equal(G.ball.shot.hit, true); assert.deepEqual(G.score, [0, 0]); } });
  const p = (setup = () => { }, d = 5, o) => { // find the make chance by bisection on the roll
    let lo = 0, hi = 1; for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2, G = shooter(d, o); G.acting.r = () => .5; G.rnd = () => .5; G.shooting.shoot(G.p[0]); G.p[0].act.t = .64; Object.assign(G.ball, { x: 0, y: 2.5, z: G.p[0].z }); setup(G); G.rnd = rolls([m]); G.shooting.launch(G.p[0]); if (G.ball.shot.make) lo = m; else hi = m; } return lo; };
  test('a contest, tired legs and a running start all hurt', () => {
    const base = p(); assert.ok(base > .4 && base < .75, String(base)); assert.ok(p(G => put(G.p[5], 0, G.p[0].z + .9)) < base * .9); assert.ok(p(G => { G.p[0].en = .1; }) < base * .95); assert.ok(p(G => { G.p[0].act.sp = 4; }) < base * .9);
  });
  test('the level moves the computer team only', () => { const vs = diff => { const G = empty({ diff }), q = put(G.p[5], 0, -HOOP + 5); G.give(q, 'hold'); let n = 0; for (let i = 0; i < 100; i++) { q.act = null; G.poss = 1; G.ball.own = q; G.rnd = () => .5; G.shooting.shoot(q); q.act.t = .64; Object.assign(G.ball, { x: 0, y: 2.5, z: q.z }); G.rnd = rolls([(i + .5) / 100]); G.shooting.launch(q); n += G.ball.shot.make; } return n; }; assert.ok(vs('Rookie') < vs('Pro') && vs('Pro') < vs('All-Star')); });
  const timing = (let_, o = {}, d = 5, f = () => { }) => { const G = shooter(d, { user: true, ...o }); f(G); release(G, undefined, { let: let_ }); return G.controls.meter; };
  test('a button that came up in a pause makes it neither perfect nor early, whenever that was', () => {
    for (const diff of ['Rookie', 'All-Star']) for (const t of [.05, .3, .5]) { const G = shooter(4, { user: true, diff }), p = G.p[0]; G.controls.press('shoot'); run(G, t); G.controls.ease(); assert.ok(!p.act.fake && !G.controls.held); until(G, () => G.controls.meter?.res); assert.equal(G.controls.meter.good, 1); assert.match(G.controls.meter.res, /^Slightly late/); }
  });
  test('user timing is graded around the top of the jump', () => {
    for (const [l, res, good] of [[.576, 'Perfect release', 2], [.52, 'Slightly early', 1], [.63, 'Slightly late', 1], [.40, 'Early', 0], [.80, 'Late', 0]]) { const m = timing(l); assert.equal(m.res.split(',')[0], res); assert.equal(m.good, good); }
    assert.match(timing(null).res, /^Late/, 'holding the button too long');
  });
  test('a perfect release lifts the chance and a bad one sinks it', () => { const u = l => p(G => { G.p[0].act.let = l; }, 5, { user: true }); const g = u(.576), ok = u(.52), bad = u(.35); assert.ok(g >= .9 && ok < g && bad < ok * .5, `${g} ${ok} ${bad}`); });
  test('even a perfect release suffers from a hand in the face', () => { const u = f => p(G => { G.p[0].act.let = .576; f(G); }, 5, { user: true }); assert.ok(u(G => put(G.p[5], 0, G.p[0].z + .9)) < u(() => { }) * .95); });
  test('the green window: wider on Rookie, tighter on All-Star, when tired or contested', () => {
    const green = (l, o, f) => timing(l, o, 5, f).good === 2; assert.equal(green(.576 + .030), true); assert.equal(green(.576 + .034), false); assert.equal(green(.576 + .045, { diff: 'Rookie' }), true); assert.equal(green(.576 + .026, { diff: 'All-Star' }), false);
    assert.equal(green(.576 + .030, {}, G => { G.p[0].en = .1; }), false); assert.equal(green(.576 + .030, {}, G => put(G.p[5], 0, G.p[0].z + .7)), false);
  });
  test('the verdict mentions what else mattered', () => { assert.match(timing(.576).res, /wide open/); assert.match(timing(.576, {}, 5, G => put(G.p[5], 0, G.p[0].z + .7, { act: { name: 'block', t: .4 } })).res, /contested/); assert.match(timing(.576, {}, 5, G => { G.p[0].en = .1; }).res, /tired/); });
});

describe('blocks', () => {
  const block = (roll, act = { t: .4 }, d = .5, o) => { const G = shooter(5, o); G.shooting.shoot(G.p[0]); put(G.p[5], 0, G.p[0].z + d + .3, { act: { name: 'block', ...act } }); G.p[0].act.t = .64; Object.assign(G.ball, { x: 0, y: 2.5, z: G.p[0].z + .3 }); G.rnd = rolls([roll], .99); G.shooting.launch(G.p[0]); return G; };
  test('only a high enough jumper at the right point in his jump can touch a high shot', () => {
    const G = shooter(), p = G.p[0], e = put(G.p[5], 0, p.z + .35);
    G.rnd = () => 0;
    Object.assign(G.ball, { x: 0, y: 3.03, z: p.z });
    const reaches = (jmp, t) => {
      e.act = null; rate(e, { jmp }); G.defense.jump(e); e.act.t = t;
      return G.defense.stopper(p, { name: 'shot' }) === e;
    };
    assert.ok(!reaches(45, .5));
    assert.ok(reaches(95, .5));
    assert.ok(!reaches(95, .2) && !reaches(95, .68));
  });
  test('the forecast follows the moving defender and his actual jump clip', () => {
    const G = shooter(), e = put(G.p[5], -1, 0, { vx: 5, vz: -2 });
    G.defense.jump(e); e.act.t = .30;
    const [dx, dy, dz] = blockTravel(e, 9 * DT), up = blockRise(e, e.act.t);
    for (let i = 0; i < 9; i++) G.movement.action(e, DT);
    assert.ok(Math.abs(e.x + 1 - dx) < .01 && Math.abs(e.z - dz) < .01);
    assert.ok(Math.abs(blockRise(e, e.act.t) - up - dy) < .001);
  });
  test('a predicted block is cancelled if the ball gets beyond his fingers or he lands', () => {
    const G = shooter(), p = G.p[0], e = put(G.p[5], 0, p.z + .35);
    G.defense.jump(e); e.act.t = .5;
    const a = { name: 'shot', stop: e };
    Object.assign(G.ball, { x: 0, y: 3.2, z: p.z });
    assert.equal(G.defense.blocks(p, a), false);
    e.act.t = .77; G.ball.y = 2.35;
    assert.equal(G.defense.blocks(p, a), false);
    assert.equal(G.ball.own, p); assert.equal(e.st.blk, 0);
  });
  test('a block is a missed attempt and leaves the ball loose', () => { const G = block(0); assert.equal(G.p[5].st.blk, 1); assert.equal(G.p[0].st.fga, 1); assert.equal(G.ball.shot, null); assert.equal(G.ball.st, 'free'); assert.equal(G.ball.last, 1); assert.deepEqual(events(G, 'block'), [{ n: 'block', by: 5, on: 0 }]); });
  test('needs luck, the right moment and to be close enough', () => { assert.equal(block(.5).p[5].st.blk, 0); assert.equal(block(0, { t: .1 }).p[5].st.blk, 0); assert.equal(block(0, { t: .8 }).p[5].st.blk, 0); assert.equal(block(0, undefined, 1).p[5].st.blk, 0); });
  test('a blocked three is a missed three', () => { const G = shooter(8); G.shooting.shoot(G.p[0]); put(G.p[5], 0, G.p[0].z + .5, { act: { name: 'block', t: .4 } }); Object.assign(G.ball, { x: 0, y: 2.5, z: G.p[0].z + .3 }); G.rnd = () => 0; G.shooting.launch(G.p[0]); assert.equal(G.p[0].st.tpa, 1); });
  test('shot blockers and leapers get more of them', () => { const n = a => { let k = 0; for (let i = 0; i < 100; i++) { const G = shooter(5); rate(G.p[5], a); G.shooting.shoot(G.p[0]); put(G.p[5], 0, G.p[0].z + .5, { act: { name: 'block', t: .4 } }); Object.assign(G.ball, { x: 0, y: 2.5, z: G.p[0].z + .3 }); G.rnd = rolls([(i + .5) / 100], .99); G.shooting.launch(G.p[0]); k += G.p[5].st.blk; } return k; }; const c = n({ blk: 60, jmp: 70 }); assert.ok(c > 2 && c < 25, String(c)); assert.ok(n({ blk: 95, jmp: 70 }) > c); assert.ok(n({ blk: 60, jmp: 98 }) > c); });
  test('team-mates cannot block it', () => { const G = shooter(5); G.shooting.shoot(G.p[0]); put(G.p[1], 0, G.p[0].z + .5, { act: { name: 'block', t: .4 } }); release(G, true); assert.equal(G.p[1].st.blk, 0); });
});

describe('shooting fouls', () => {
  const hit = (roll, o, d = .5) => { const G = shooter(5, o); G.shooting.shoot(G.p[0]); put(G.p[5], 0, G.p[0].z + d); Object.assign(G.ball, { x: 0, y: 2.5, z: G.p[0].z + .3 }); G.rnd = rolls([roll], .5); G.shooting.launch(G.p[0]); return G; };
  test('contact on the shot can be called', () => { const G = hit(0); assert.equal(G.p[5].st.pf, 1); assert.equal(G.fouls.pending.p, G.p[0]); assert.equal(G.fouls.pending.e, G.p[5]); assert.equal(events(G, 'whistle').length, 1); assert.equal(G.phase, 'live', 'play goes on until the ball comes down'); });
  test('no call without contact, or most of the time', () => { assert.equal(hit(.9).pend, undefined); assert.equal(hit(0, {}, .8).pend, undefined); });
  test('smart players foul less', () => { const r = iq => rash({ a: { iq } }); assert.ok(r(90) < r(50)); });
  test('and one: the basket counts and he shoots one', () => { const G = hit(0); G.ball.shot.make = true; Object.assign(G.ball, { x: 0, y: 3.4, z: HOOP, vx: 0, vy: -1, vz: 0 }); until(G, G => G.next && G.next.ft, 2); assert.equal(G.score[0], 2); assert.equal(G.next.ft.n, 1); assert.equal(G.msg.txt, `Foul on ${G.p[5].name}. And one`); });
});

describe('scoring', () => {
  const drop = (shot = {}, sg = 1, o) => { const G = empty(o), p = G.p[0]; Object.assign(G.ball, { x: 0, y: 3.2, z: sg * HOOP, vy: -3, t: 1, shot: shot && { by: p, pts: 2, team: 0, d: 5, ...shot } }); return G; };
  const score = G => fly(G, G => G.phase === 'made', 1);
  test('two and three points, to the box score and the scoreboard', () => {
    let G = score(drop()); assert.deepEqual(G.score, [2, 0]); assert.deepEqual([G.p[0].st.pts, G.p[0].st.fgm, G.p[0].st.tpm], [2, 1, 0]); G = score(drop({ pts: 3 })); assert.deepEqual(G.score, [3, 0]); assert.deepEqual([G.p[0].st.pts, G.p[0].st.fgm, G.p[0].st.tpm], [3, 1, 1]);
  });
  test('the other team gets the ball and a new shot clock', () => { const G = drop(); G.sc = 4; G.poss = 0; score(G); assert.equal(G.poss, 1); assert.equal(G.sc, 24); assert.equal(events(G, 'score').length, 1); });
  test('counts once', () => { const G = drop(); G.scoring.basket(1); G.scoring.basket(1); assert.deepEqual(G.score, [2, 0]); });
  test('a recent pass is an assist, an old one is not', () => {
    for (const [ago, n] of [[2, 1], [6, 0]]) { const G = drop(); G.t = 50; G.passing.last = { from: G.p[1], to: G.p[0], t: 50 - ago }; score(G); assert.equal(G.p[1].st.ast, n); assert.equal(events(G, 'score')[0].assist, n ? 1 : null); }
    const G = drop(); G.t = 5; G.passing.last = { from: G.p[1], to: G.p[2], t: 4 }; score(G); assert.equal(G.p[1].st.ast, 0);
  });
  test('a pass from before a miss or a steal is no assist any more', () => {
    const G = empty(), [p, q] = G.p, e = G.p[5], b = G.ball, pass = () => { G.passing.last = { from: q, to: p, t: G.t }; }; G.poss = 0;
    pass(); b.shot = { by: p, line: p.st, team: 0, pts: 2 }; G.flight.pickUp(b, p); assert.equal(p.st.reb, 1); assert.equal(G.passing.last, null); // his own miss
    pass(); G.give(p, 'drib'); assert.ok(G.passing.last, 'he has only begun to dribble'); G.give(e); G.give(p); assert.equal(G.passing.last, null);
  });
  test('in the wrong basket it is two for the other side and nobody scored it', () => { const G = score(drop({ pts: 3 }, -1)); assert.deepEqual(G.score, [0, 2]); assert.equal(G.p[0].st.pts, 0); assert.equal(events(G, 'score')[0].by, null); });
  test('a loose ball that drops in counts two', () => assert.deepEqual(score(drop(null)).score, [2, 0]));
  test('the call describes the shot', () => { const say = s => score(drop(s)).msg.txt; assert.equal(say({}), 'Calder scores'); assert.equal(say({ pts: 3 }), 'Calder for three'); assert.equal(say({ pts: 3, kind: 'stepback' }), 'Stepback three, Calder'); assert.equal(say({ kind: 'stepback' }), 'Stepback by Calder'); assert.equal(say({ kind: 'euro' }), 'Euro step by Calder'); assert.equal(say({ kind: 'float' }), 'Floater by Calder'); assert.equal(say({ dunk: true, style: 'windmill' }), 'Windmill by Calder'); });
  test('up through the net does not count', () => { const G = drop(); G.ball.y = 2.9; G.ball.vy = 2; for (let i = 0; i < 6; i++) G.flight.step(DT); assert.deepEqual(G.score, [0, 0]); });
});

const OWN = Object.keys(DUNKS).filter(k => !DUNKS[k].lob), still = k => DUNKS[k].base === 'shot'; // the ones he does by himself, and those of them from a standstill
describe('dunks', () => {
  test('Dunking protects the ball against the same well-timed block', () => {
    const G = shooter(3), p = G.p[0], e = put(G.p[5], 0, HOOP);
    rate(e, { blk: 99, jmp: 99 }); G.defense.jump(e); e.act.t = .5;
    G.defense.due = () => [0, CT.RIM, HOOP]; G.defense.short = () => -.1;
    const blocked = (dunk, roll) => {
      G.rnd = () => roll;
      return G.defense.stopper(rate(p, { dunk }), { name: 'layup', dunk: true, D: DUNKS.two }) === e;
    };
    assert.ok(blocked(35, .7)); assert.ok(!blocked(99, .7)); assert.ok(blocked(99, .1));
  });
  test('a contest matters even to an elite dunker', () => {
    const G = shooter(3), p = G.p[0], a = { dunk: true, D: DUNKS.two };
    const chance = (dunk, c) => G.shooting.chance(rate(p, { dunk }), a, c, false);
    const open = chance(99, 0), crowded = chance(99, 1);
    assert.ok(open > .95 && crowded < chance(99, .5) && chance(99, .5) < open);
    assert.ok(crowded > chance(45, 1));
  });
  test('standing dunks, lobs and putbacks keep their usual odds', () => {
    const G = shooter(2), p = rate(G.p[0], { dunk: 99 });
    for (const D of [DUNKS.stand, DUNKS.alley, DUNKS.putback]) {
      const a = { dunk: true, D, body: { k: .5, v: 3 } };
      assert.equal(G.shooting.chance(p, a, 1, false), G.shooting.chance(p, a, 0, false));
      assert.equal(G.shooting.through(p, a), 1);
    }
  });
  test('Dunking turns a rim miss into a make on the same roll', () => {
    const attempt = dunk => {
      const G = shooter(3, { dunk: 'two' }), p = rate(G.p[0], { dunk });
      p.vz = 4; G.dunks.start(p, false); G.rnd = () => .95;
      until(G, () => events(G, 'rim').length || events(G, 'score').length, 3);
      return G;
    };
    const miss = attempt(35), made = attempt(99);
    assert.equal(miss.ball.shot.make, false); assert.equal(events(miss, 'dunk').length, 0);
    assert.deepEqual(made.score, [2, 0]); assert.equal(events(made, 'dunk').length, 1);
    assert.ok(miss.ball.shot.hit && miss.ball.vy > 0);
    assert.deepEqual(miss.score, [0, 0]);
  });
  for (const style of OWN) test(`${style}: starts at the shooter, ends in the basket`, () => {
    const G = shooter(still(style) ? 1.6 : 3.4, { dunk: style }), p = G.p[0]; p.vz = still(style) ? 0 : 4; G.dunks.start(p, still(style)); assert.equal(p.act.style, style); G.rnd = () => .5; until(G, G => G.phase === 'made', 4); assert.deepEqual(G.score, [2, 0]); assert.equal(events(G, 'dunk').length, 1); assert.ok(events(G, 'score')[0].dunk); until(G, () => !p.act, 4);
  });
  test('a short dunk hits the rim, resets the clock and stays live for a rebound', () => {
    const G = shooter(3.4, { user: true, dunk: 'one' }), p = G.p[0], b = G.ball;
    G.controls.held = true; G.sc = 8; G.rnd = () => .999;
    G.dunks.start(p);
    const a = p.act;
    until(G, () => a.done, 2);
    const shot = b.shot;
    assert.ok(shot.dunk && !shot.make && shot.hit);
    assert.equal(G.sc, 14);
    assert.equal(G.phase, 'live');
    assert.equal(G.hoops.through[0], -9);
    assert.ok(G.hoops.rim[0].v > 0);
    assert.ok(b.vy > 0 && Math.hypot(b.vx, b.vz) > 1);
    assert.ok(Math.hypot(b.x, b.z - HOOP) > CT.R && b.y > CT.RIM);
    assert.equal(events(G, 'rim').length, 1);
    until(G, () => b.y < 2.2, 2);
    assert.deepEqual(G.score, [0, 0]);
    assert.deepEqual([p.st.fga, p.st.fgm, shot.mark.made], [1, 0, false]);
    assert.ok(G.log.list.some(l => l.kind === 'miss' && l.shot === shot));
    for (const n of ['dunk', 'hang', 'score', 'fall']) assert.equal(events(G, n).length, 0, n);
    const q = put(G.p[5], b.x, b.z);
    G.flight.step(DT);
    assert.equal(b.own?.id, q.id);
    assert.equal(q.st.reb, 1);
  });
  test('a glancing blow goes farther out and a square one higher, at either basket', () => {
    for (const end of [1, -1]) {
      const bounce = depth => {
        const G = empty(), p = G.p[end > 0 ? 0 : 5], b = G.ball;
        const a = { ux: 0, uz: end, D: {}, hand: 1 };
        G.rnd = rolls([.35, depth, .5, .9]);
        const aim = G.dunks.short(a);
        b.shot = { by: p, dunk: true, make: false };
        G.dunks.reject(a, aim.x, end * HOOP + aim.z);
        const start = Math.hypot(b.vy, b.vz);
        G.flight.integrate(b, DT, false);
        assert.ok(b.shot.hit && b.vy > 0 && b.vz * end < 0);
        assert.ok(Math.hypot(b.vy, b.vz) < start);
        return b;
      };
      const square = bounce(0), glance = bounce(.99);
      assert.ok(square.vy > glance.vy && Math.abs(square.vz) < Math.abs(glance.vz));
    }
  });
  for (const style of ['tomahawk', 'two', 'reverse', 'stand']) test(style + ' carries momentum through a missed dunk and slides to a stop', () => {
    const standing = still(style), G = shooter(standing ? 1.6 : 3.4, { user: true, dunk: style }, standing ? 0 : 1);
    const p = G.p[0];
    G.shooting.onTarget = () => false;
    G.rnd = rolls([.35, .9, .65, .02], .02);
    G.dunks.start(p, standing);
    const a = p.act, along = () => (p.x - a.ex) * a.ux + (p.z - a.ez) * a.uz;
    until(G, () => a.done, 2);
    assert.ok(G.ball.shot.hit && a.down);
    if (style === 'tomahawk') assert.equal(a.down.kind, 'flat');
    let last = along();
    until(G, () => G.falls.falling(p), 1, () => {
      assert.ok(along() > last, 'the hips must keep moving toward the basket');
      last = along();
    });
    const speed = p.vx * a.ux + p.vz * a.uz;
    assert.ok(standing ? last > .1 && last < .6 : last > .85 && last < 1.35);
    assert.equal(events(G, 'land').length, 0);
    G.step(DT);
    assert.ok(Math.abs((along() - last) / DT - speed) < .05, 'speed changes at the transition');
    until(G, () => p.act.hit, 1);
    assert.deepEqual(events(G, 'land').map(e => e.floor), [true]);
    assert.ok(along() - last > .15 * speed);
    const hit = along();
    until(G, () => p.act.t > .7, 1);
    assert.ok(along() > hit && Math.hypot(p.vx, p.vz) < .01);
  });
  test('the same footing survives a soft rebound, twists to either side or goes over backwards', () => {
    const G = empty();
    const strike = (vx, vz) => {
      const a = { D: {}, y0: 0, ux: 0, uz: 1, balance: .2, done: true, miss: {} };
      G.dunks.rebound(a, vx, vz);
      return a.down;
    };
    assert.equal(strike(0, -1), undefined);
    const left = strike(2, -3), right = strike(-2, -3);
    assert.equal(left.kind, 'seat');
    assert.ok(left.x > 0 && left.x === -right.x && left.side === -right.side);
    assert.equal(strike(0, -4.2).kind, 'flat');
  });
  test('the same roll can finish a plain dunk and miss a harder one', () => {
    for (const style of ['two', 'glass']) {
      const G = shooter(3.9, { dunk: style }), p = rate(G.p[0], { dunk: 99 });
      G.rnd = () => .97; G.dunks.start(p);
      until(G, () => p.act.done, 2);
      assert.equal(G.ball.shot.make, style === 'two');
      assert.equal(!!G.ball.shot.hit, style === 'glass');
    }
  });
  // plays a dunk with either hand and calls each(G, p, a) after every step until he lands
  const watch = (style, each) => { for (const left of [false, true]) for (const x of [-1.5, 1.5]) { const G = shooter(3.4, { dunk: style }, x), p = G.p[0]; G.shooting.handed = () => left; G.acting.r = () => .99; p.vz = 4; G.dunks.start(p); const a = p.act; until(G, () => p.act !== a, 4, () => p.act === a && each(G, p, a)); } };
  const turned = style => { let sum = 0, y = null, n = 0; const all = []; watch(style, (G, p, a) => { if (n !== a) { n = a; y = a.y0; sum = 0; all.push(0); } sum += Math.atan2(Math.sin(p.yaw - y), Math.cos(p.yaw - y)); y = p.yaw; all[all.length - 1] = sum; }); return all; };
  test('the 360 goes all the way round and the reverses half way, toward his free hand', () => {
    for (const [style, half] of [['spin360', 2], ['reverse', 1], ['reverse1', 1], ['cradle', 0], ['mill360', 2], ['spinTwo', 2], ['spinBetween', 2], ['reverseBetween', 1], ['reverseMill', 1], ['pump', 1], ['between', 0], ['mill2', 0], ['fly', 0], ['plant-spin360', 2], ['plant-mill360', 2], ['plant-reverse', 1], ['plant-reverse1', 1], ['plant-pump', 1]]) { const l = turned(style); assert.equal(l.length, 4); l.forEach((v, i) => assert.ok(Math.abs(v - half * Math.PI * (i < 2 ? 1 : -1)) < .1, `${style}: ${v.toFixed(2)} rad`)); }
  });
  test('the cradle swings across him, low, and then out wide', () => { const seen = new Map(); watch('cradle', (G, p, a) => { if (a.done) return; const s = seen.get(a) || { in: 9, out: -9, low: 9 }, g = a.hand ? -1 : 1, out = g * (Math.cos(p.yaw) * (G.ball.x - p.x) - Math.sin(p.yaw) * (G.ball.z - p.z)); s.in = Math.min(s.in, out); s.out = Math.max(s.out, out); s.low = Math.min(s.low, G.ball.y - p.rig.bone('Pelvis', [0, 0, 0])[1]); seen.set(a, s); }); assert.equal(seen.size, 4); for (const s of seen.values()) assert.ok(s.in < -.08 && s.out > .5 && s.low < .1, JSON.stringify(s)); });
  for (const style of ['between', 'plant-between']) test(style + ': the ball changes hands under the raised thigh and never touches it', () => {
    let runs = 0; watch(style, (G, p, a) => {
      if (a.done || a.t < .56) return; const b = [G.ball.x, G.ball.y, G.ball.z], at = n => p.rig.bone(n, [0, 0, 0]), gap = (u, v) => { const w = v.map((q, i) => q - u[i]), k = Math.min(1, Math.max(0, w.reduce((s, q, i) => s + q * (b[i] - u[i]), 0) / w.reduce((s, q) => s + q * q, 0))); return Math.hypot(...b.map((q, i) => q - u[i] - w[i] * k)); };
      for (const s of ['L', 'R']) { assert.ok(gap(at(s + ' Thigh'), at(s + ' Calf')) > .21, `${s} thigh at ${a.t.toFixed(2)}`); assert.ok(gap(at(s + ' Calf'), at(s + ' Foot')) > .21, `${s} shin at ${a.t.toFixed(2)}`); }
      const [near, far] = (a.hand ? ['L', 'R'] : ['R', 'L']).map(s => Math.hypot(...at(s + ' Hand').map((v, i) => v - b[i]))), T = a.hand ? 'R' : 'L'; if (a.t < .72) assert.ok(near < .22, 'it starts in the other hand'); if (a.t > .84) assert.ok(far < .20, 'and ends in the dunking hand'); if (a.crossed == null && a.t >= a.D.swap) { a.crossed = true; runs++; assert.ok(b[1] < (at(T + ' Thigh')[1] + at(T + ' Calf')[1]) / 2 - .15, 'under the thigh'); }
    }); assert.equal(runs, 4);
  });
  for (const style of OWN.filter(k => DUNKS[k].toss)) test(style + ': over the rim, off the glass once, and back to his hand', () => {
    for (const x of [-1.4, 0, 1.4]) for (const d of [3.3, 4.2]) {
      const G = shooter(Math.sqrt(d * d - x * x), { dunk: style }, x), p = G.p[0], b = G.ball; G.poseAll(DT); G.flight.step(DT); p.vz = 4; G.rnd = () => .5; G.dunks.start(p); const a = p.act; let was = null, hit = null; const hits = () => events(G, 'glass').length;
      until(G, () => a.done, 4, () => { if (a.toss && a.t < a.D.meet) { assert.ok(Math.hypot(Math.hypot(b.x, b.z - HOOP) - CT.R, b.y - CT.RIM) > CT.B, `touches the rim at ${a.t.toFixed(2)}`); assert.ok(b.z < HOOP + .381); } if (hits() && !hit) hit = [b.x, b.y]; if (was && a.toss) assert.ok(Math.hypot(b.x - was[0], b.y - was[1], b.z - was[2]) < 14 * DT, `jumps at ${a.t.toFixed(2)}`); was = [b.x, b.y, b.z]; });
      assert.equal(hits(), 1); assert.ok(hit[1] > 3.2 && hit[1] < 3.9 && Math.abs(hit[0]) < .8); until(G, G => G.phase === 'made', 2); assert.deepEqual(G.score, [2, 0]); assert.equal(p.st.ast, 0);
    }
  });
  test('nobody puts a hand, foot or head through the glass, and the hand never flips round the ball', () => {
    for (const style of OWN) if (!still(style)) { let was = null, of = null; watch(style, (G, p, a) => {
      // The glass starts 2.9 m up. A player can land underneath it.
      for (const n of ['L Hand', 'R Hand', 'L Toe0', 'R Toe0', 'Head']) { const [, y, z] = p.rig.bone(n, [0, 0, 0]); assert.ok(y < 2.8 || z < HOOP + .30, `${style}: ${n} at ${a.t.toFixed(2)}`); }
      const h = p.rig.bone(a.hand ? 'R Hand' : 'L Hand', [0, 0, 0]), at = [h[0] - G.ball.x, h[1] - G.ball.y, h[2] - G.ball.z]; if (a.done || a.t < (DUNKS[style].swap || DUNKS[style].ball[0][0]) + .06) { was = null; return; } if (was && of === a) assert.ok(Math.hypot(...at.map((v, i) => v - was[i])) < .11, `${style} at ${a.t.toFixed(2)}`); was = at; of = a; }); }
  });
  test('neither elbow snaps when he gathers, grabs the rim, lets go or lands', () => {
    const V = 18 * DT; for (const style of OWN) if (!still(style)) for (const left of [false, true]) for (const held of [0, .3, 9]) {
      const G = shooter(3.4, { user: true, dunk: style }), p = G.p[0]; G.shooting.handed = () => left; p.vz = 4; G.dunks.start(p); const a = p.act; let was = null, after = 0;
      // The guide arm can snap before the ball starts its upswing on either takeoff.
      const from = ['sideMill', 'salute', 'pendulum'].includes(a.D.finish ?? style) ? .40 : DUNKS[style].ball[0][0] + .06;
      for (let i = 0; i < 400 && after < 30; i++) {
        G.controls.held = held > a.hg; G.step(DT); if (p.act !== a) after++; const o = p.rig.bone('Pelvis', [0, 0, 0]), c = Math.cos(p.yaw), s = Math.sin(p.yaw), at = ['L Forearm', 'R Forearm'].map(b => { const e = p.rig.bone(b, [0, 0, 0]), x = e[0] - o[0], z = e[2] - o[2]; return [c * x - s * z, e[1] - o[1], s * x + c * z]; });
        if (was && a.t > from) at.forEach((e, k) => assert.ok(Math.hypot(...e.map((v, j) => v - was[k][j])) < V, `${style}, ${k ? 'right' : 'left'} elbow at ${a.t.toFixed(2)}, held ${held}`)); was = at;
      }
    }
  });
  test('he lets go of the rim when the user lets go of the button', () => { const G = shooter(3.4, { user: true, dunk: 'one' }), p = G.p[0]; G.dunks.start(p); const a = p.act; G.controls.held = true; until(G, () => a.hg > .3, 4); G.controls.held = false; G.step(DT); G.step(DT); assert.ok(a.dropped); assert.equal(events(G, 'drop').length, 1); });
  test('the user can hang on the rim by holding the button, but not for ever', () => {
    const G = shooter(3.4, { user: true, dunk: 'two' }), p = G.p[0]; G.dunks.start(p); G.controls.held = true; until(G, () => p.act && p.act.hg > .3, 4); assert.ok(G.hoops.rim[0].a > .05, 'the rim bends'); assert.equal(events(G, 'hang').length, 1); until(G, () => events(G, 'drop').length, 3); until(G, () => !p.act, 3);
  });
  test('whatever his size, his fingers go over the rim when he hangs on it, not under', () => {
    // Pick the grip explicitly. A random backboard slap takes one hand off the rim mid-test.
    const grips = [['one'], ['two'], ['reverse'], ['one', 'solo'], ['one', 'flare'], ['two', 'low'], ['two', 'high'], ['two', 'left'], ['two', 'right']];
    for (const [dunk, hang] of grips) for (const id of [0, 1, 2, 3, 4]) {
      const G = shooter(3.4, { user: true, dunk }), p = G.p[id], L = p.rig.L, bones = new Float32Array(L.bones.length * 16); put(G.p[0], 5, 0); put(p, 0, HOOP - 3.4, { yaw: 0 }); G.give(p, 'hold'); G.ctrl = p; G.dunks.start(p); const a = p.act; G.controls.held = true; let n = 0;
      a.rim = hang ? { k: hang, t: 0 } : null;
      const hands = hang === 'solo' || hang === 'flare' ? [a.hand] : [0, 1];
      until(G, () => a.dropped, 6, () => {
        if (a.hg < .3 || a.dropped) return; n++; p.rig.write(bones); const t = G.hoops.rim[0].a, c = Math.cos(t), s = Math.sin(t), J = p.rig.FP; // a joint as [out from the steel, up from it], with the rim tipped back level
        const at = o => { const y = J[o + 1] - 3, z = J[o + 2] - HOOP - .36; return [Math.hypot(J[o], y * s + z * c + .36) - CT.R - .009, y * c - z * s - (CT.RIM - 3)]; };
        for (const hand of hands) { const k = at((hand * 15 + 6) * 3), m = at((hand * 15 + 7) * 3), tip = at((hand * 15 + 8) * 3); assert.ok(k[0] > 0 && m[0] < 0, 'the middle finger reaches across'); const over = k[1] + (m[1] - k[1]) * k[0] / (k[0] - m[0]); assert.ok(over > .009 && over < .035, `${hang || dunk}, player ${id}: ${(over * 100).toFixed(1)} cm above the middle of the steel`); assert.ok(tip[1] < m[1], 'and hooks down behind it'); }
      }); assert.ok(n > 30);
    }
  });
  test('it is too late to catch the rim once he has fallen past it', () => { const G = shooter(3.4, { user: true, dunk: 'two' }), p = G.p[0]; G.dunks.start(p); const a = p.act; until(G, () => a.t > 1.27, 4); G.controls.held = true; until(G, () => !p.act, 3); assert.equal(a.hg, 0); assert.equal(events(G, 'hang').length, 0); });
  test('a layup finishes in the basket', () => { const G = shooter(3), p = rate(G.p[0], { dunk: 25 }); p.vz = 4; G.shooting.layup(p); G.rnd = () => .2; until(G, G => G.phase === 'made', 4); assert.deepEqual(G.score, [2, 0]); });
});

describe('the fadeaway', () => {
  const fade = (o = {}, z = 1) => { const G = shooter(5, { user: true }), p = G.p[0]; rate(p, { mid: 85, ...o }); p.yaw = 0; G.controls.stick = { x: 0, z: -z, sprint: false }; G.controls.press('shoot'); G.controls.stick = { x: 0, z: 0, sprint: false }; return [G, p]; };
  test('comes out when the stick points away from the hoop, for a man who can make it', () => { assert.equal(fade()[1].act.kind, 'fade'); assert.equal(fade({}, -1)[1].act.kind, null); assert.equal(fade({}, 0)[1].act.kind, null); assert.equal(fade({ mid: 55 })[1].act.kind, null); });
  test('carries him away from the hoop while he is in the air, and he lands and stands up again', () => {
    for (const left of [false, true]) { const [G, p] = fade(); p.act = null; p.pl = { ...p.pl, left }; G.ball.st = 'hold'; G.controls.stick.z = -1; G.shooting.shoot(p); G.controls.stick.z = 0; p.act.let = .576; assert.equal(p.act.kind, 'fade'); const d = G.dh(p); let hi = 0, was = null; until(G, () => !p.act, 3, () => { const h = p.rig.bone('Pelvis', [0, 0, 0]); assert.ok(h.every(Number.isFinite)); hi = Math.max(hi, h[1]); if (was) assert.ok(Math.hypot(...h.map((v, i) => v - was[i])) < .12); was = h; }); assert.ok(G.dh(p) > d + .4 && G.dh(p) < d + 1.6, `${G.dh(p) - d} m`); assert.ok(hi > 1.2); assert.equal(G.ball.own, null); }
  });
  test('is harder to make in the open, and easier than a jumper with a hand in his face', () => { const [G, p] = fade(), P = (kind, c) => { p.act.user = false; p.act.let = .576; p.act.kind = kind; return G.shooting.chance(p, p.act, c, false); }; assert.ok(P('fade', 0) < P(null, 0)); assert.ok(P('fade', .9) > P(null, .9)); });
});
