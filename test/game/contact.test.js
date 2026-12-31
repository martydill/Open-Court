// Bodies in the way of a shot at the rim, and men who are knocked down: src/game/contact.js, falls.js and what shooting.js makes of them. Two men who only run into each other are in physics.test.js.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { STANDS } from '../../src/animation/dives.js';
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
