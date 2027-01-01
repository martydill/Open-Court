// Bodies in the way of a shot at the rim, and men who are knocked down: src/game/contact.js, falls.js and what shooting.js makes of them. Two men who only run into each other are in physics.test.js.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { STANDS } from '../../src/animation/dives.js';
import { balance } from '../../src/game/balance.js';
import { DT, HALF, HOOP, empty, events, put } from '../helpers.js';

// p drives at the basket and e stands in the way, `off` metres to the side. weigh and rate: what each of them weighs, and how good p is at finishing and e at defending
function drive({ dunk = false, off = .1, weigh = [215, 215], rate = [80, 80], away = false } = {}) {
  const G = empty({ user: false }), p = G.p[3], e = G.p[9]; p.pl = { ...p.pl, lb: weigh[0] }; e.pl = { ...e.pl, lb: weigh[1] }; p.a = { ...p.a, fin: rate[0] }; e.a = { ...e.a, def: rate[1] }; G.phase = 'live'; G.poss = 0; G.sc = 20; G.rnd = HALF;
  put(p, .2, HOOP - 3.4, { vz: 5, yaw: 0, chT: 2 }); if (away) put(e, 6, 0); else put(e, off, HOOP - 2.2, { yaw: Math.PI }); G.defense.think = G.offense.offBall = () => ({ x: 0, z: 0, face: null, sprint: false }); G.give(p, 'drib'); dunk ? G.dunks.start(p, false) : G.shooting.layup(p, null); const a = p.act; return { G, p, e, a };
}
const run = (G, sec, stop = () => false) => { for (let i = 0; i < sec / DT && !stop(); i++) G.step(DT); };

describe('contact at the rim', () => {
  test('it is noticed once, with how fast and with whom', () => { const { G, p, e, a } = drive(); run(G, 1.2, () => a.done); assert.equal(a.body.e, e); assert.ok(a.body.v > 3); const b = events(G, 'bump').filter(q => q.up); assert.equal(b.length, 1); assert.deepEqual(b[0].men, [p.id, e.id]); });
  test('and not with nobody there', () => { const { G, a } = drive({ away: true }); run(G, 1.2, () => a.done); assert.equal(a.body, undefined); });
  test('the heavier and better man comes off better', () => { const k = o => { const { G, a } = drive(o); run(G, 1.2, () => a.body); return a.body.k; }; assert.ok(Math.abs(k() - .5) < .1); assert.ok(k({ weigh: [270, 190] }) > .7); assert.ok(k({ weigh: [180, 270] }) < .3); assert.ok(k({ rate: [95, 60] }) > k({ rate: [60, 95] }) + .3); });
  test('he finishes through a small man, and a big one throws him off', () => { const { G, p, a } = drive(), t = (k, v = 3) => { a.body = { k, v }; return G.shooting.through(p, a); }; assert.ok(t(.9) > 1.1); assert.ok(t(.1) < .9); assert.equal(t(.5), 1); assert.ok(t(.9, 5) > t(.9, 2)); a.body = null; assert.equal(G.shooting.through(p, a), 1); });
  test('a hard hit disrupts a dunk even when the two are evenly matched', () => {
    const { G, p, a } = drive({ dunk: true });
    assert.equal(G.shooting.through(p, a), 1);
    const hit = (k, v = 3) => { a.body = { k, v }; return G.shooting.through(p, a); };
    const even = hit(.5);
    assert.ok(hit(0) < even && even < hit(1) && hit(1) < 1);
    assert.ok(even < hit(.5, 2));
    assert.equal(hit(.5, 6), even);
  });
  test('a brush is not contact', () => { const { G, p, e, a } = drive(); a.lx = 0; a.lz = .8; G.contact.meet(p, e, 0, 1); assert.equal(a.body, undefined); });
  test('the man in the way flings his arms out', () => { const { G, e, a } = drive(); run(G, 1.2, () => a.body); assert.ok(e.reel); run(G, 1); assert.equal(e.reel ?? null, null); });
});

describe('knocked down', () => {
  test('a strong man who dunks on somebody puts him on the floor', () => { const { G, e, a } = drive({ dunk: true, weigh: [280, 180], rate: [95, 60] }); run(G, 1.2, () => a.body); assert.ok(a.dunk); assert.ok(G.falls.falling(e) || !!e.act?.down); assert.ok(a.body.k > .55); });
  test('he goes down away from what hit him, stays there a while and gets up', () => { const G = empty(), p = put(G.p[4], 0, 4, { yaw: 0 }); G.phase = 'live'; assert.ok(G.falls.start(p, 0, -1)); assert.equal(events(G, 'fall').length, 1); let t = 0, low = 9; for (; t < 5 && p.act; t += DT) { G.step(DT); low = Math.min(low, p.rig.bone('Pelvis', [0, 0, 0])[1]); } assert.ok(Math.abs(t - STANDS) < .1, `${t.toFixed(2)} s`); assert.ok(p.z < 3.5 && p.z > 2.8, `${p.z}`); assert.ok(low < .3); assert.equal(events(G, 'land').filter(e => e.floor && e.z > 2).length, 1); });
  test('in the air he comes down first', () => { const { G, p, a } = drive({ away: true }); run(G, 1.2, () => a.done); a.t = Math.min(a.t, a.land - .05); if (G.ball.own === p) G.ball.own = null; assert.ok(G.falls.start(p, 0, 1, 'seat')); assert.equal(p.act, a, 'still up there'); run(G, 1.5, () => G.falls.falling(p)); assert.ok(G.falls.falling(p)); assert.equal(p.act.kind, 'seat'); });
  test('not the man with the ball, and nobody twice', () => { const G = empty(), p = put(G.p[1], 0, 4); G.give(p, 'drib'); assert.equal(G.falls.start(p, 0, 1), false); const e = G.p[6]; assert.ok(G.falls.start(e, 0, 1)); assert.equal(G.falls.start(e, 0, 1), false); });
  test('a charge puts the man who took it on his back', () => { const G = empty(), p = put(G.p[0], 0, 0, { vz: 5 }), e = put(G.p[5], 0, .6, { yaw: Math.PI, set: 1 }); G.phase = 'live'; G.poss = 0; G.give(p, 'drib'); p.chT = 0; G.rnd = () => 0; assert.ok(G.contact.charged(p, e)); assert.ok(G.falls.falling(e)); });
  test('nobody slides off the floor', () => { const G = empty(), p = put(G.p[4], 7.6, 4, { yaw: -Math.PI / 2 }); G.falls.start(p, 1, 0); run(G, 1.5); assert.ok(p.x < 9); });
});

describe('shoulder contact', () => {
  function lane({ set = 0, x = 2, z = 2, vz = 0, heavy = false } = {}) {
    const G = empty({ fat: true }), p = G.p[0], e = G.p[5];
    G.phase = 'live'; G.poss = 0;
    p.pl = { ...p.pl, lb: heavy ? 280 : 215 };
    e.pl = { ...e.pl, lb: heavy ? 180 : 215 };
    put(p, 0, 4, { vx: x, vz: z, chT: 1 });
    put(e, 0, 4.56, { yaw: Math.PI, set, vz });
    G.give(p, 'drib');
    G.contact.separate();
    return { G, p, e };
  }

  test('a squared defender gives up less ground and slows the drive without reversing the slide', () => {
    const moving = lane(), { p, e } = lane({ set: .4 });
    assert.ok(e.z < moving.e.z && p.vz < moving.p.vz);
    assert.ok(p.vx > e.vx && p.vx - e.vx < moving.p.vx - moving.e.vx);
    assert.ok(Math.abs(p.vx + e.vx - 2) < 1e-9 && Math.abs(p.vz + e.vz - 2) < 1e-9);
    assert.ok(p.vx ** 2 + p.vz ** 2 + e.vx ** 2 + e.vz ** 2 < 8);
  });

  test('a box out needs inside position, feet down and a back to the challenger', () => {
    const { G, p, e } = lane({ set: .4 });
    Object.assign(G.ball, { own: null, st: 'free', shot: { team: 0, by: G.p[1] }, y: 3.5 });
    put(p, 0, HOOP - 3);
    put(e, 0, HOOP - 2.44, { yaw: 0, en: 1 });
    const brace = () => G.contact.brace(e, p, 0, -1);
    const fresh = brace();
    e.en = .04;
    assert.ok(fresh > brace() && brace() > 0);
    e.yaw = Math.PI; assert.equal(brace(), 0);
    e.yaw = 0; e.act = { name: 'rebound' }; assert.equal(brace(), 0);
    e.act = null; e.z = HOOP - 4; assert.equal(brace(), 0);
  });

  test('a heavy driver can knock down a retreating defender, but not a set one', () => {
    const rush = { x: 0, z: 6.5, heavy: true };
    const { G, p, e } = lane({ ...rush, vz: .7 });
    assert.equal(e.act?.kind, 'seat');
    assert.equal(G.ball.own, p);
    assert.ok(!lane({ ...rush, set: .4 }).e.act);
    assert.ok(!lane({ ...rush, heavy: false }).e.act);
    assert.ok(!lane({ ...rush, z: 0, vz: -6 }).e.act);
  });

  test('the shoulders mirror a brush from either side and settle after half a second', () => {
    const { G, e } = lane({ z: 4 }), other = lane({ z: 4, x: -2 }).e;
    assert.ok(e.jt.hit.slide > 0 && e.jt.hit.force > 0);
    assert.equal(e.jt.hit.slide, -other.jt.hit.slide);
    for (let i = 0; i < 34; i++) G.contact.sway(e, DT);
    assert.equal(e.jt.hit, null);
    other.halt(); assert.equal(other.jt.hit, null);
  });

  test('a shoulder hit loads the knees before the player regains balance', () => {
    const { G, e } = lane({ z: 6 });
    const at = t => {
      e.jt.hit.t = t;
      const pose = { shift: 0, sink: 0, seat: 0, twist: 0, bow: 0 };
      balance({ p: e, ball: G.ball, c: -1, s: 0, sp: e.vz, work: {} }, pose);
      return pose;
    };
    const shoulder = at(.07), knees = at(.18), catchStep = at(.32);
    assert.ok(shoulder.shrug > knees.shrug && knees.sink > shoulder.sink);
    assert.ok(knees.seat > 0 && catchStep.bow > knees.bow);
    assert.ok(catchStep.recovery.k > 0 && catchStep.recovery.nz > 0);
  });

  test('a pair already separating has no new impact or friction', () => {
    const { p, e } = lane({ z: -1, set: .4 });
    assert.equal(p.vx, 2); assert.equal(p.vz, -1);
    assert.equal(e.vx, 0); assert.equal(e.vz, 0);
    assert.ok(!p.jt?.hit && !e.jt?.hit);
  });

  test('the recovery shoe follows the hit across the court even as the hips turn', () => {
    const rig = empty().p[0].rig;
    let foot;
    rig.leg2 = (q, x, y, z) => { foot = { q, x, y, z }; };
    for (const side of [-1, 1]) {
      rig.recoveryStep({ recovery: { side, nx: side, nz: 0, k: 1, t: .13 }, yaw: .3 });
      assert.equal(foot.q, side > 0 ? 'L' : 'R');
      assert.ok(foot.y > 0 && foot.x * side > Math.abs(foot.z));
    }
  });

  test('glancing layups twist in opposite directions at equal force and load the knees on landing', () => {
    function finish(vx) {
      const { G, p, e, a } = drive();
      a.lx = vx; a.lz = 4;
      G.contact.meet(p, e, 0, 1);
      const pose = { act: {}, round: 0 };
      const f = { a, p, bump: { side: 1, strength: 1, t: .2 } };
      Object.assign(a, { t: .8, land: 1.2, rate: 1, arc: [.4, 1.2] });
      balance(f, pose);
      const { contactTurn } = pose, { body } = a;
      a.t = 1.3; f.bump = null; balance(f, pose);
      const loaded = pose.landing;
      a.body = null; balance(f, pose);
      assert.ok(loaded > pose.landing);
      return { body, contactTurn };
    }
    const left = finish(-3), right = finish(3);
    assert.equal(left.body.k, right.body.k);
    assert.equal(left.body.v, right.body.v);
    assert.ok(left.contactTurn < 0 && right.contactTurn > 0);
  });
});
