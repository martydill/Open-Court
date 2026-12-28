// The three referees: where they stand and run, that they keep out of everybody's way, what they do with the ball, and that the game doesn't notice them.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { BASE, LINE, RAIL, Referees } from '../src/animation/referees.js';
import { hands, pose } from '../src/animation/upright.js';
import { Rig } from '../src/animation/anim.js';
import { CT, DT, empty, game, lib } from './helpers.js';
import { PRESS, ROW } from '../src/game/court.js';
// plays a game with the referees watching it, as the program does; each(G, R) is called after every step
function watch(o, sec, each = () => { }) { const G = game({ len: 180, tip: true, ...o }), R = new Referees(); for (let i = 0; i < sec * 60 && !G.over; i++) { G.step(DT); for (const e of G.ev) R.event(e.n, e, G); G.ev.length = 0; R.step(G, DT); each(G, R, i * DT); } return { G, R }; }
const settle = (R, G, sec) => { for (let i = 0; i < sec * 60; i++) R.step(G, DT); };
// a half-court possession that stands still, with the ball at x, z
function still(x, z, poss = 0) { const G = game(); G.phase = 'live'; G.poss = poss; G.p.forEach((p, i) => { p.x = -3 + i % 5 * 1.5; p.z = (poss ? -1 : 1) * (6 + (i > 4)); }); Object.assign(G.ball, { x, z, y: 1, own: G.p[poss * 5] }); return G; }

describe('where they stand', () => {
  test('one behind the baseline and one on each side, at the end that is attacked', () => { for (const poss of [0, 1]) { const d = poss ? -1 : 1, G = still(1, d * 7, poss), R = new Referees(); settle(R, G, 8); const L = R.men[R.lead], { trail, slot } = R; assert.ok(Math.abs(L.z - d * BASE) < .3, `${L.z}`); assert.ok(Math.abs(L.x) > 2.6 && Math.abs(L.x) < 6); for (const m of [trail, slot]) assert.ok(Math.abs(m.x - (m.x > 0 ? LINE : -RAIL)) < .3); assert.ok(trail.x * slot.x < 0 && trail.x * L.x > 0); assert.ok(trail.z * d < slot.z * d && slot.z * d < 9.5); } });
  test('the one behind the baseline goes over to the side the ball is on, and there is still one on each side', () => { const G = still(-4, 8), R = new Referees(); settle(R, G, 6); assert.ok(R.men[R.lead].x < 0); G.ball.x = 5; settle(R, G, 6); assert.ok(R.men[R.lead].x > 2.6); assert.ok(R.trail.x > 0 && R.slot.x < 0); });
  test('when the ball goes the other way, whoever trailed the play leads it', () => { const G = still(1, 7), R = new Referees(); settle(R, G, 6); const was = R.trail; G.poss = 1; G.ball.z = -7; settle(R, G, 6); assert.equal(R.men[R.lead], was); assert.ok(was.z < -CT.Z); });
});

describe('through whole games', () => {
  const G = [3, 10, 11].map(seed => { const s = { inside: 0, live: 0, hit: 0, far: 0, fast: 0, out: 0, held: 0, loose: 0 }, was = [[], [], []]; watch({ seed }, 170, (G, R) => { R.men.forEach((m, i) => { assert.ok([m.x, m.z, m.yaw].every(Number.isFinite)); s.far = Math.max(s.far, Math.abs(m.x) - ROW.x + .4, Math.abs(m.z) - PRESS.z + .15); if (was[i].length && !R.cut) s.fast = Math.max(s.fast, Math.hypot(m.vx, m.vz)); was[i] = [m.x, m.z]; if (G.phase === 'live') { s.live++; if (Math.abs(m.x) < CT.X - .6 && Math.abs(m.z) < CT.Z - .6) s.inside++; if (G.p.some(p => !p.off && Math.hypot(p.x - m.x, p.z - m.z) < .4)) s.hit++; } }); if (R.held(G) && !R.ball.toss) { s.held++; if (G.ball.own || G.phase !== 'dead' && G.phase !== 'ft' && !G.over) s.loose++; } }); return s; });
  test('they stay off the floor while the ball is in play, but for the one who throws it up', () => { for (const s of G) assert.ok(s.inside / s.live < .03, `${s.inside} of ${s.live}`); });
  test('nobody walks through them', () => { for (const s of G) assert.ok(s.hit / s.live < .004, `${s.hit} of ${s.live}`); });
  test('and they don’t walk into the seats, or run faster than a man can', () => { for (const s of G) { assert.ok(s.far <= 1e-9); assert.ok(s.fast < 8, `${s.fast}`); } });
  test('one of them has the ball at some stoppages, and only when nobody else does', () => { assert.ok(G.reduce((a, s) => a + s.held, 0) > 30); for (const s of G) assert.equal(s.loose, 0); });
});

test('the game goes the same with them as without', () => { const a = watch({ seed: 5 }, 60).G, b = game({ len: 180, tip: true, seed: 5 }); for (let i = 0; i < 60 * 60; i++) b.step(DT); assert.deepEqual([a.score, a.clock, a.ball.x, a.ball.z, a.rnd()], [b.score, b.clock, b.ball.x, b.ball.z, b.rnd()]); });

describe('the ball', () => {
  test('one of them throws it up, and lets it go where the game has it', () => { const G = game({ tip: true }), R = new Referees(); R.step(G, DT); assert.equal(R.ball.m, R.men[1]); while (G.jumpBall.waiting) { assert.ok(R.held(G)); G.step(DT); R.step(G, DT); } assert.equal(R.held(G), null); });
  test('goes up between the two men after a held ball, wherever they jump', () => {
    for (const z of [6, -6]) { const G = game({ seed: 3 }), R = new Referees(), a = G.p[0], c = G.p[5]; R.step(G, DT); Object.assign(a, { x: -.5, z: z * 1.6 }); Object.assign(c, { x: .5, z: z * 1.6 }); G.give(a, 'hold'); a.act = null; G.scramble.grab(c, a); let sig = 0, off = 0, seen = 0;
      for (let i = 0; i < 60 * 8 && !(G.phase === 'live' && seen); i++) { G.step(DT); for (const e of G.ev) R.event(e.n, e, G); G.ev.length = 0; R.step(G, DT); sig += R.men.some(m => m.sig && m.sig.n === 'held') ? 1 : 0; const J = G.jumpBall.cur; if (!J || !G.jumpBall.waiting) continue; const b = R.held(G); if (!b) continue; seen++; off = Math.max(off, Math.hypot(b[0] - J.x, b[2] - J.z)); assert.equal(Math.sign(J.z), Math.sign(z)); }
      assert.ok(sig > 30, 'thumbs up'); assert.ok(seen > 30); assert.ok(off < .45, `${off.toFixed(2)} m from the middle of the circle`); }
  });
  test('is put down at a timeout, and picked up without a jump', () => {
    const G = game({ seed: 3, len: 180 }), R = new Referees(); while (!G.coaching.timeout(0)) G.step(DT); assert.equal(G.ball.own, null); let was = null, far = 0, has = 0; for (let i = 0; i < 60 * 3.6; i++) { G.step(DT); R.step(G, DT); const b = R.held(G) || [G.ball.x, G.ball.y, G.ball.z]; if (R.held(G)) has++; if (was) far = Math.max(far, Math.hypot(...b.map((v, k) => v - was[k])) / DT); was = b; } assert.ok(has > 60, `${has} frames`); assert.ok(far < 9, `${far} m/s`);
  });
});

describe('at free throws', () => {
  // three free throws, watched from the first; each(G, R, F) is called after every step while they last
  const trip = (who, each, seed = 1) => { const G = empty({ seed }), R = new Referees(); G.freeThrows.setup({ p: G.p[who], n: 3 }); const f = G.freeThrows.cur; for (let i = 0; i < 40 / DT && G.phase === 'ft'; i++) { G.step(DT); G.ev.length = 0; R.step(G, DT); if (G.phase === 'ft') each(G, R, f.ref, f); } return { G, R, f }; };
  test('the one under the basket bounces the ball to the shooter each time', () => {
    for (const who of [0, 6]) for (const seed of [1, 2, 3]) { let was = '', given = 0, off = 0, bounced = 0; const { G } = trip(who, (G, R, F, f) => { const b = G.ball, m = R.men[R.lead], at = R.held(G); assert.deepEqual([m.x, m.z], [F.x, F.z]); assert.equal(!!at, F.has); if (F.has) { off = Math.max(off, Math.hypot(b.x - m.x, b.z - m.z)); assert.equal(R.ball.m, m); assert.equal(b.own, null); } if (b.pass && b.pass.to === f.p && b.pass.hit) bounced |= 1 << f.i; if (b.own === f.p && was === 'pass') { given++; assert.ok(b.y > .6 && b.y < 1.4, `caught at ${b.y}`); } was = b.st; }, seed); assert.equal(given, 3); assert.equal(bounced, 7); assert.ok(off < .8, `${off}`); assert.equal(G.p[who].st.fta, 3); }
  });
  test('and keeps off the players, and off the lane while somebody shoots', () => { for (const who of [0, 6]) trip(who, (G, R, F, f) => { for (const p of G.p) assert.ok(Math.hypot(p.x - F.x, p.z - F.z) > .5); if (f.shot && f.gone && !f.due) assert.ok(Math.abs(F.z) > CT.Z, `${F.z}`); }, 2); });
  test('his hands go with the ball, and after it when he has let go', () => { let sig = 0; trip(0, (G, R) => { if (R.men[R.lead].sig?.n === 'feed') sig++; }); assert.ok(sig > 60, `${sig}`); });
  test('the game doesn’t need anybody to draw him', () => { const a = trip(0, () => {}).G, b = empty(); b.freeThrows.setup({ p: b.p[0], n: 3 }); while (b.phase === 'ft') { b.step(DT); b.ev.length = 0; } assert.deepEqual([a.t, a.score, a.ball.x, a.rnd()], [b.t, b.score, b.ball.x, b.rnd()]); });
});

describe('their arms', () => {
  const body = (m, more) => { const rig = new Rig(lib(), 1), me = { i: 0, x: 0, z: 0, yaw: 0, vx: 0, vz: 0, pose: null, sig: null, ...m }; for (let i = 0; i < 60; i++) pose(rig, me, DT, { look: [0, 1.6, 5], ...more }); return n => rig.bone(n, [0, 0, 0]); };
  test('one up to stop play, both for three points', () => { const one = body({ sig: { n: 'stop', t: .5, len: 1 } }), two = body({ sig: { n: 'three', t: .5, len: 1 } }); assert.ok(one('R Hand')[1] > 1.8 && one('L Hand')[1] < 1.2); assert.ok(two('R Hand')[1] > 1.8 && two('L Hand')[1] > 1.8); });
  test('both thumbs up in front of him for a held ball', () => { const at = body({ sig: { n: 'held', t: .7, len: 1.7 } }); for (const q of ['L Hand', 'R Hand']) { const h = at(q); assert.ok(h[1] > 1.2 && h[1] < 1.5 && h[2] > .25, h.join()); } });
  test('out towards the end that is attacked next', () => { for (const way of [1, -1]) for (const yaw of [0, 1.5, -1.5, 3]) { const at = body({ x: 8, yaw, sig: { n: 'point', t: .5, len: 1.5, way } }); assert.ok(Math.max(at('L Hand')[2] * way, at('R Hand')[2] * way) > .4, `${way} ${yaw}`); } });
  test('round the ball, then with it on his hip', () => { const G = [0, 1].map(hip => { const ball = hip ? [-.33, 1.08, .04] : [0, 1.1, .35], at = body({}, { ball, hip }); return ['L Hand', 'R Hand'].map(n => Math.hypot(...at(n).map((v, k) => v - ball[k]))); }); assert.ok(G[0].every(d => d < .24), String(G[0])); assert.ok(G[1][1] < .24 && G[1][0] > .4, String(G[1])); });
  test('at his sides when there is nothing to do', () => assert.deepEqual(hands(new Rig(lib(), 1), { x: 0, z: 0, yaw: 0, pose: null, sig: null }), [null, null]));
});
