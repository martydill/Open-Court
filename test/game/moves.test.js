// Dribble moves, and the pick and roll.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { empty, put, run, until, events, rolls, HOOP, DT, dist } from '../helpers.js';

const handler = (o = {}, z = 5) => { const G = empty(o), p = put(G.p[0], 0, z); G.poss = 0; G.give(p, 'drib'); G.rnd = () => .99; G.ev.length = 0; return [G, p]; };
const rate = (p, a) => { p.a = { ...p.a, ...a }; };

describe('dribble moves', () => {
  test('a crossover changes hands and gives a burst', () => {
    const [G, p] = handler({ user: true }); const sd = p.sd; G.inp = { x: 1, z: 0 }; G.cross(p); assert.equal(p.cr.b, -sd); assert.ok(p.vx > 2); assert.ok(p.burst > 0); assert.ok(p.en < 1); G.inp = { x: 0, z: 0 }; until(G, () => !p.cr, 1); assert.equal(p.sd, -sd);
  });
  test('without the stick he goes toward the new hand, whichever way he faces', () => {
    for (const sd of [1, -1]) for (const yaw of [0, 1, 2.5, -2]) { const [G, p] = handler({ user: true }); p.yaw = yaw; p.sd = sd; G.cross(p); const left = Math.cos(yaw) * p.vx - Math.sin(yaw) * p.vz, ahead = Math.sin(yaw) * p.vx + Math.cos(yaw) * p.vz; assert.ok(Math.abs(left - p.cr.b * 2.6) < 1e-9, `from ${sd} facing ${yaw}`); assert.ok(Math.abs(ahead) < 1e-9); }
  });
  test('a stepback moves away from the hoop and sets up the shot', () => { const [G, p] = handler(); G.stepback(p); assert.ok(p.vz < -3); assert.ok(p.bk && p.sbT > 1); const d = G.dh(p); until(G, () => !p.bk, 1); assert.ok(G.dh(p) > d + .3); });
  test('a shot off the stepback is remembered as one', () => { const [G, p] = handler(); G.stepback(p); p.bk = null; G.shoot(p); assert.equal(p.act.name, 'shot'); p.act.t = .64; Object.assign(G.ball, { y: 2.5 }); G.launch(p); assert.equal(G.ball.shot.kind, 'stepback'); });
  test('a spin turns all the way round and changes hands', () => { const [G, p] = handler({ user: true }); const sd = p.sd; G.spinMove(p); assert.ok(p.sp); let turned = 0, y = p.yaw; until(G, () => !p.sp, 1, () => { turned += Math.atan2(Math.sin(p.yaw - y), Math.cos(p.yaw - y)); y = p.yaw; }); assert.ok(Math.abs(Math.abs(turned) - 2 * Math.PI) < .4, `${turned} rad`); assert.equal(p.sd, -sd); });
  test('he spins away from the defender', () => { const f = x => { const [G, p] = handler(); p.yaw = 0; put(G.p[5], x, 5.8); G.spinMove(p); return p.sp.g; }; assert.equal(f(.5), 1); assert.equal(f(-.5), -1); });
  test('a hesitation slows him, then he bursts', () => { const [G, p] = handler({ user: true }); G.inp = { x: 0, z: 1, sprint: true }; run(G, .8); const v = p.vz; G.hesi(p); run(G, .25); assert.ok(p.vz < v * .8); until(G, () => !p.hs, 1); assert.ok(p.burst > .5); });
  test('each needs a live dribble and free hands', () => {
    for (const m of ['stepback', 'spinMove', 'hesi']) { const [G, p] = handler(); p.act = { name: 'shot' }; G[m](p); assert.ok(!p.bk && !p.sp && !p.hs, m); const [H, q] = handler(); H[m](H.p[1]); assert.ok(!H.p[1].bk && !H.p[1].sp && !H.p[1].hs); H.phase = 'dead'; H[m](q); assert.ok(!q.bk && !q.sp && !q.hs, m); }
    for (const k of ['sp', 'bk', 'hs', 'cr']) { const [G, p] = handler(); const was = p[k] = { t: 0, d: 1 }; G.cross(p); assert.ok(k === 'cr' ? p.cr === was : !p.cr, `crossover during ${k}`); }
  });
  test('a move from a held ball starts the dribble', () => { const [G, p] = handler(); G.ball.st = 'hold'; G.hesi(p); assert.equal(G.ball.st, 'drib'); });
  test('shooting or losing the ball cancels the move', () => { const [G, p] = handler(); G.hesi(p); G.give(G.p[1]); G.drivePlayer(p, DT); assert.equal(p.hs, null); });
});

describe('trick reads the stick', () => {
  const go = (inp, set = () => { }) => { const [G, p] = handler({ user: true }); G.t = 5; G.inp = inp; set(p, G); G.trick(p); return p; };
  test('back is a stepback', () => assert.ok(go({ x: 0, z: -1 }).bk));
  test('ahead at speed is a hesitation, but standing still a crossover', () => { assert.ok(go({ x: 0, z: 1 }, p => { p.vz = 4; }).hs); assert.ok(go({ x: 0, z: 1 }).cr); });
  test('sideways or nothing is a crossover', () => { assert.ok(go({ x: 1, z: 0 }).cr); assert.ok(go({ x: 0, z: 0 }).cr); });
  test('two quick taps are a spin, two slow ones are not', () => { assert.ok(go({ x: 0, z: 0 }, p => { p.tapT = 4.8; }).sp); assert.ok(!go({ x: 0, z: 0 }, p => { p.tapT = 4.5; }).sp); });
});

describe('does the defender bite?', () => {
  const bitten = (roll, set = () => { }, o = {}) => { const [G, p] = handler(o), e = put(G.p[5], 0, 6); set(p, e, G); G.rnd = rolls([roll], .5); G.bite(p, 2, .6, .3, .9); return e.stun; };
  const chance = (set, o) => { let n = 0; for (let i = 0; i < 100; i++) n += bitten((i + .5) / 100, set, o) > 0; return n; };
  test('within the range given, for the time given', () => { const s = bitten(0); assert.ok(s >= .3 && s <= .9); assert.equal(bitten(.999), 0); assert.equal(bitten(0, (p, e) => { e.z = 7.5; }), 0); });
  test('not while he is in the air', () => assert.equal(bitten(0, (p, e) => { e.act = { name: 'block' }; }), 0));
  test('handling against defence, brains and tired legs decide it', () => { const c = chance(); assert.ok(chance(p => rate(p, { han: 50 })) < c); assert.ok(chance((p, e) => rate(e, { def: 99 })) < c); assert.ok(chance((p, e) => rate(e, { iq: 98 })) < c); assert.ok(chance((p, e) => { e.en = .1; }) > c); assert.ok(chance(p => { p.en = .1; }) < c); });
  test('the user is harder to fool', () => assert.ok(chance((p, e, G) => { G.ctrl = e; }, { user: true }) < chance()));
  test('a long freeze is an ankle breaker', () => { const [G, p] = handler(); put(G.p[5], 0, 6); G.rnd = () => .1; G.bite(p, 2, .6, .7, .9); assert.deepEqual(events(G, 'ankle'), [{ n: 'ankle', by: 0 }]); });
  test('a crossover can freeze him too', () => { const [G, p] = handler(), e = put(G.p[5], 0, 6); G.rnd = () => 0; G.cross(p); assert.ok(e.stun > .3); });
});

describe('pick and roll', () => {
  const pick = (o = {}) => { const [G, h] = handler(o, 4.5); put(G.p[1], -6, 8); put(G.p[2], 6, 10); put(G.p[3], 3, 8); put(G.p[4], -2, 11); for (let i = 5; i < 10; i++) put(G.p[i], G.p[i - 5].x * .8, G.p[i - 5].z + 1); return [G, h]; };
  test('the nearest big man comes', () => { const [G, h] = pick(); assert.equal(G.callPick(h), true); assert.equal(G.pick.by, G.p[3]); assert.equal(G.pick.st, 'go'); assert.deepEqual(events(G, 'screen'), [{ n: 'screen', by: 3 }]); });
  test('the user picks the side with the stick', () => { const s = x => { const [G, h] = pick({ user: true }); G.inp = { x, z: 0 }; G.callPick(h); return G.pick.side; }; assert.equal(s(1), -s(-1)); });
  test('only in the front court, with the ball', () => { const [G, h] = pick(); h.z = -2; assert.equal(G.callPick(h), false); h.z = 4.5; assert.ok(!G.callPick(G.p[1])); assert.equal(G.pick, null); });
  test('he sets it next to the defender, waits, then rolls or pops', () => {
    for (const [three, roll, end] of [[80, 0, 'pop'], [80, .9, 'roll'], [50, 0, 'roll']]) { const [G, h] = pick(); rate(G.p[3], { three }); G.callPick(h); G.handler = () => ({ x: 0, z: 0 }); until(G, () => G.pick.st === 'set', 4); assert.ok(dist(G.p[3], G.guard(h)) < 2); assert.ok(G.pick.cov); G.rnd = () => roll; h.x = G.pick.x; h.z = G.pick.z + 1; until(G, () => G.pick.st !== 'set', 3); assert.equal(G.pick.st, end); }
  });
  test('it is off if the ball goes, play stops or it takes too long', () => {
    for (const f of [G => { G.ball.own = G.p[1]; }, G => { G.phase = 'dead'; }, G => { G.pick.all = 8; }, G => { G.pick.t = 4; }]) { const [G, h] = pick(); G.callPick(h); f(G); G.pickStep(DT); assert.equal(G.pick, null); }
  });
  test('a set screen is hard to move', () => { const [G, h] = pick(); G.callPick(h); const m = G.mass(G.p[3]); G.pick.st = 'set'; assert.equal(G.mass(G.p[3]), m * 4.5); });
  const cover = (r, set = () => { }) => { const [G, h] = pick(); G.callPick(h); set(G); G.rnd = rolls(r); G.cover(G.pick); return G; };
  test('the defence jumps out, trades men or sags', () => { assert.equal(cover([.1]).pick.cov, 'hedge'); assert.equal(cover([.4]).pick.cov, 'switch'); assert.equal(cover([.9]).pick.cov, 'drop'); });
  test('a switch swaps the two match-ups', () => { const G = cover([.4]); assert.equal(G.guard(G.p[0]), G.p[8]); assert.equal(G.guard(G.p[3]), G.p[5]); assert.equal(G.man(G.p[8]), G.p[0]); });
  test('a weak defender does not switch', () => assert.equal(cover([.4], G => rate(G.p[8], { def: 50 })).pick.cov, 'drop'));
  test('they go over the screen on a shooter and under on a non-shooter', () => { assert.equal(cover([.9, .5], G => rate(G.p[0], { three: 95 })).pick.way, 'over'); assert.equal(cover([.9, .5], G => rate(G.p[0], { three: 45 })).pick.way, 'under'); });
});
