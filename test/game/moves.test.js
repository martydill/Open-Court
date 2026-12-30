// Dribble moves, and the pick and roll.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { empty, put, run, until, events, rolls, DT, CT, dist } from '../helpers.js';

const handler = (o = {}, z = 5) => { const G = empty(o), p = put(G.p[0], 0, z); G.poss = 0; G.give(p, 'drib'); G.rnd = () => .99; G.ev.length = 0; return [G, p]; };
const goes = (G, p) => until(G, () => !p.cr.go, 1); // sold to one side first, and only then off to the other
const rate = (p, a) => { p.a = { ...p.a, ...a }; };

describe('dribble moves', () => {
  test('a crossover changes hands and gives a burst', () => {
    const [G, p] = handler({ user: true }); const sd = p.sd; G.controls.stick = { x: 1, z: 0 }; G.moves.cross(p); assert.equal(p.cr.b, -sd); assert.ok(p.vx < 1.5); goes(G, p); assert.ok(p.vx > 2); assert.ok(p.burst > 0); assert.ok(p.en < 1); G.controls.stick = { x: 0, z: 0 }; until(G, () => !p.cr, 1); assert.equal(p.sd, -sd);
  });
  test('without the stick he goes toward the new hand, whichever way he faces', () => {
    for (const sd of [1, -1]) for (const yaw of [0, 1, 2.5, -2]) { const [G, p] = handler({ user: true }); p.yaw = yaw; p.sd = sd; G.moves.cross(p); G.moves.go(p); const left = Math.cos(yaw) * p.vx - Math.sin(yaw) * p.vz, ahead = Math.sin(yaw) * p.vx + Math.cos(yaw) * p.vz; assert.ok(Math.abs(left - p.cr.b * 2.6) < 1e-9, `from ${sd} facing ${yaw}`); assert.ok(Math.abs(ahead) < 1e-9); }
  });
  test('a stepback moves away from the hoop and sets up the shot', () => { const [G, p] = handler(); G.moves.stepback(p); assert.ok(p.vz < -3); assert.ok(p.bk && p.sbT > 1); const d = G.dh(p); until(G, () => !p.bk, 1); assert.ok(G.dh(p) > d + .3); });
  test('a shot off the stepback is remembered as one', () => { const [G, p] = handler(); G.moves.stepback(p); p.bk = null; G.shooting.shoot(p); assert.equal(p.act.name, 'shot'); p.act.t = .64; Object.assign(G.ball, { y: 2.5 }); G.shooting.launch(p); assert.equal(G.ball.shot.kind, 'stepback'); });
  test('a spin turns all the way round and changes hands', () => { const [G, p] = handler({ user: true }); const sd = p.sd; G.moves.spin(p); assert.ok(p.sp); let turned = 0, y = p.yaw; until(G, () => !p.sp, 1, () => { turned += Math.atan2(Math.sin(p.yaw - y), Math.cos(p.yaw - y)); y = p.yaw; }); assert.ok(Math.abs(Math.abs(turned) - 2 * Math.PI) < .4, `${turned} rad`); assert.equal(p.sd, -sd); });
  test('a spin bounces once between hands, clear of both at the floor', () => {
    for (const side of [-1, 1]) {
      const [G, p] = handler({ user: true }); p.sd = side; G.moves.spin(p);
      let low = Infinity, caught = false;
      until(G, () => !p.sp, 1, () => {
        if (!p.sp || !p.dw) return;
        const b = G.ball, y = b.drawn ? b.drawn[1] : b.y;
        if (y < .35) assert.equal(p.dw.touch, false);
        low = Math.min(low, y);
        if (low < .2 && p.dw.touch && p.dw.i === (side > 0 ? 1 : 0)) caught = true;
      });
      assert.ok(low >= CT.B - .001 && low < CT.B + .06 && caught);
      assert.equal(events(G, 'bounce').length, 1);
    }
  });
  test('he spins away from the defender', () => { const f = x => { const [G, p] = handler(); p.yaw = 0; put(G.p[5], x, 5.8); G.moves.spin(p); return p.sp.g; }; assert.equal(f(.5), 1); assert.equal(f(-.5), -1); });
  test('a hesitation slows him, then he bursts', () => { const [G, p] = handler({ user: true }); G.controls.stick = { x: 0, z: 1, sprint: true }; run(G, .8); const v = p.vz; G.moves.hesitate(p); run(G, .25); assert.ok(p.vz < v * .8); until(G, () => !p.hs, 1); assert.ok(p.burst > .5); });
  test('each needs a live dribble and free hands', () => {
    for (const m of ['stepback', 'spin', 'hesitate']) { const [G, p] = handler(); p.act = { name: 'shot' }; G.moves[m](p); assert.ok(!p.bk && !p.sp && !p.hs, m); const [H, q] = handler(); H.moves[m](H.p[1]); assert.ok(!H.p[1].bk && !H.p[1].sp && !H.p[1].hs); H.phase = 'dead'; H.moves[m](q); assert.ok(!q.bk && !q.sp && !q.hs, m); }
    for (const k of ['sp', 'bk', 'hs', 'cr']) { const [G, p] = handler(); const was = p[k] = { t: 0, d: 1 }; G.moves.cross(p); assert.ok(k === 'cr' ? p.cr === was : !p.cr, `crossover during ${k}`); }
  });
  test('a move from a held ball starts the dribble', () => { const [G, p] = handler(); G.ball.st = 'hold'; G.moves.hesitate(p); assert.equal(G.ball.st, 'drib'); });
  test('shooting or losing the ball cancels the move', () => { const [G, p] = handler(); G.moves.hesitate(p); G.give(G.p[1]); G.movement.step(p, DT); assert.equal(p.hs, null); });
});

describe('behind the back', () => {
  const back = (sd = -1, o = {}) => { const [G, p] = handler({ user: true }, -8); put(p, 0, -8, { yaw: 0, sd }); rate(p, { han: 90, mid: 80, ...o }); G.controls.stick = { x: 0, z: .6, sprint: false }; run(G, .8); p.sd = sd; G.controls.stick.sprint = true; G.moves.cross(p); G.ev.length = 0; return [G, p]; };
  test('sprinting, a good handler goes behind his back; a poor one crosses over', () => { assert.equal(back()[1].cr.k, 'behind'); assert.equal(back(-1, { han: 60 })[1].cr.k, 'cross'); });
  test('the ball leaves one hand, bounces behind him and comes up in the other', () => {
    for (const sd of [-1, 1]) {
      const [G, p] = back(sd), lat = () => Math.cos(p.yaw) * (G.ball.x - p.x) - Math.sin(p.yaw) * (G.ball.z - p.z), ahead = () => Math.sin(p.yaw) * (G.ball.x - p.x) + Math.cos(p.yaw) * (G.ball.z - p.z); let behind = 9, lo = 9, far = 0, was = null;
      until(G, () => !p.cr, 1, () => { behind = Math.min(behind, ahead()); lo = Math.min(lo, G.ball.y); far = Math.max(far, dist(G.ball, p)); const b = [G.ball.x, G.ball.y, G.ball.z]; if (was) assert.ok(Math.hypot(...b.map((v, i) => v - was[i])) < .3, `the ball jumps at ${p.cr?.t}`); was = b; });
      assert.ok(behind < -.15, `never behind him: ${behind}`); assert.ok(lo < .25 && lo >= CT.B - 1e-9, `lowest ${lo}`); assert.ok(far < 1.2); assert.equal(events(G, 'bounce').length, 1); assert.equal(p.sd, -sd); assert.ok(lat() * -sd > 0, 'on the new side');
    }
  });
  test('the hand is on the ball before it goes and once it has come round', () => { const [G, p] = back(); let n = 0; until(G, () => !p.cr, 1, () => { if (!p.cr || !p.dw.touch || p.cr.t < .15) return; n++; const h = p.rig.bone(p.dw.i ? 'R Hand' : 'L Hand', [0, 0, 0]), d = Math.hypot(h[0] - G.ball.x, h[1] - G.ball.y, h[2] - G.ball.z); assert.ok(d < .27, `${d.toFixed(2)} m at ${p.cr.t.toFixed(2)} s`); }); assert.ok(n > 10); });
  test('a shot asked for while the ball is behind him waits until he has it', () => { const [G, p] = back(); run(G, .3); assert.ok(G.moves.busy(p)); G.controls.press('shoot'); assert.equal(p.act, null); until(G, () => p.act, .5); assert.equal(G.controls.hold, p.act); assert.equal(p.act.let, null); });
  test('and if he has let go by then, it is timed by how long he held it', () => { const [G, p] = back(); run(G, .1); G.controls.press('shoot'); run(G, .2); G.controls.release('shoot'); until(G, () => p.act, .6); assert.equal(G.controls.hold, null); assert.ok(p.act.let > .15 && p.act.let < .3, `${p.act.let}`); });
  test('or, if the button came up in a pause, as a shot nobody spoilt', () => { const [G, p] = back(); run(G, .1); G.controls.press('shoot'); run(G, .1); G.controls.ease(); until(G, () => p.act, .8); assert.ok(p.act.eased && !p.act.fake); assert.equal(G.controls.hold, null); });
  test('a pass waits too, and is forgotten if he loses the ball first', () => { let [G, p] = back(); run(G, .3); G.controls.press('pass'); assert.equal(p.act, null); until(G, () => p.act?.name === 'pass', .5);[G, p] = back(); run(G, .3); G.controls.press('pass'); G.give(G.p[7]); run(G, .6); assert.equal(G.controls.later, null); assert.equal(p.act, null); });
  test('it goes where the stick pointed when he asked, even if he has let go since', () => { const [G, p] = back(); put(G.p[1], 6, -6); put(G.p[2], -6, -6); run(G, .3); G.controls.stick = { x: 1, z: .3, sprint: false }; G.controls.press('pass'); assert.equal(p.act, null); G.controls.stick = { x: -1, z: .3, sprint: false }; until(G, () => p.act, .5); assert.equal(p.act.to, G.p[1]); });
  test('the computer waits as well', () => { const [G, p] = back(); G.ctrl = G.p[1]; let asked = 0; G.offense.decide = q => { if (q === p) asked++; }; p.think = -1; run(G, .1); asked = 0; until(G, () => !G.moves.busy(p), 1, () => { p.think = -1; if (G.moves.busy(p)) assert.equal(asked, 0); }); });
});

describe('trick reads the stick', () => {
  const go = (inp, set = () => { }) => { const [G, p] = handler({ user: true }); G.t = 5; G.controls.stick = inp; set(p, G); G.controls.trick(p); return p; };
  test('back is a stepback', () => assert.ok(go({ x: 0, z: -1 }).bk));
  test('ahead at speed is a hesitation, but standing still a crossover', () => { assert.ok(go({ x: 0, z: 1 }, p => { p.vz = 4; }).hs); assert.ok(go({ x: 0, z: 1 }).cr); });
  test('sideways or nothing is a crossover', () => { assert.ok(go({ x: 1, z: 0 }).cr); assert.ok(go({ x: 0, z: 0 }).cr); });
  test('two quick taps are a spin, two slow ones are not', () => { assert.ok(go({ x: 0, z: 0 }, p => { p.tapT = 4.8; }).sp); assert.ok(!go({ x: 0, z: 0 }, p => { p.tapT = 4.5; }).sp); });
});

describe('does the defender bite?', () => {
  const bitten = (roll, set = () => { }, o = {}) => { const [G, p] = handler(o), e = put(G.p[5], 0, 6); set(p, e, G); G.rnd = rolls([roll], .5); G.moves.bite(p, 2, .6, .3, .9); return e.stun; };
  const chance = (set, o) => { let n = 0; for (let i = 0; i < 100; i++) n += bitten((i + .5) / 100, set, o) > 0; return n; };
  test('within the range given, for the time given', () => { const s = bitten(0); assert.ok(s >= .3 && s <= .9); assert.equal(bitten(.999), 0); assert.equal(bitten(0, (p, e) => { e.z = 7.5; }), 0); });
  test('not while he is in the air', () => assert.equal(bitten(0, (p, e) => { e.act = { name: 'block' }; }), 0));
  test('handling against defence, brains and tired legs decide it', () => { const c = chance(); assert.ok(chance(p => rate(p, { han: 50 })) < c); assert.ok(chance((p, e) => rate(e, { def: 99 })) < c); assert.ok(chance((p, e) => rate(e, { iq: 98 })) < c); assert.ok(chance((p, e) => { e.en = .1; }) > c); assert.ok(chance(p => { p.en = .1; }) < c); });
  test('the user is harder to fool', () => assert.ok(chance((p, e, G) => { G.ctrl = e; }, { user: true }) < chance()));
  test('a long freeze is an ankle breaker', () => { const [G, p] = handler(); put(G.p[5], 0, 6); G.rnd = () => .1; G.moves.bite(p, 2, .6, .7, .9); assert.deepEqual(events(G, 'ankle'), [{ n: 'ankle', by: 0 }]); });
  test('a crossover can freeze him too', () => { const [G, p] = handler(), e = put(G.p[5], 0, 6); G.rnd = () => 0; G.moves.cross(p); goes(G, p); assert.ok(e.stun > .3); });
});

describe('pick and roll', () => {
  const pick = (o = {}) => { const [G, h] = handler(o, 4.5); put(G.p[1], -6, 8); put(G.p[2], 6, 10); put(G.p[3], 3, 8); put(G.p[4], -2, 11); for (let i = 5; i < 10; i++) put(G.p[i], G.p[i - 5].x * .8, G.p[i - 5].z + 1); return [G, h]; };
  test('the nearest big man comes', () => { const [G, h] = pick(); assert.equal(G.picks.call(h), true); assert.equal(G.picks.cur.by, G.p[3]); assert.equal(G.picks.cur.st, 'go'); assert.deepEqual(events(G, 'screen'), [{ n: 'screen', by: 3 }]); });
  test('the user picks the side with the stick', () => { const s = x => { const [G, h] = pick({ user: true }); G.controls.stick = { x, z: 0 }; G.picks.call(h); return G.picks.cur.side; }; assert.equal(s(1), -s(-1)); });
  test('only in the front court, with the ball', () => { const [G, h] = pick(); h.z = -2; assert.equal(G.picks.call(h), false); h.z = 4.5; assert.ok(!G.picks.call(G.p[1])); assert.equal(G.picks.cur, null); });
  test('he sets it next to the defender, waits, then rolls or pops', () => {
    for (const [three, roll, end] of [[80, 0, 'pop'], [80, .9, 'roll'], [50, 0, 'roll']]) { const [G, h] = pick(); rate(G.p[3], { three }); G.picks.call(h); G.offense.handler = () => ({ x: 0, z: 0 }); until(G, () => G.picks.cur.st === 'set', 4); assert.ok(dist(G.p[3], G.guard(h)) < 2); assert.ok(G.picks.cur.cov); G.rnd = () => roll; h.x = G.picks.cur.x; h.z = G.picks.cur.z + 1; until(G, () => G.picks.cur.st !== 'set', 3); assert.equal(G.picks.cur.st, end); }
  });
  test('it is off if the ball goes, play stops or it takes too long', () => {
    for (const f of [G => { G.ball.own = G.p[1]; }, G => { G.phase = 'dead'; }, G => { G.picks.cur.all = 8; }, G => { G.picks.cur.t = 4; }]) { const [G, h] = pick(); G.picks.call(h); f(G); G.picks.step(DT); assert.equal(G.picks.cur, null); }
  });
  test('a set screen is hard to move', () => { const [G, h] = pick(); G.picks.call(h); const m = G.contact.mass(G.p[3]); G.picks.cur.st = 'set'; assert.equal(G.contact.mass(G.p[3]), m * 4.5); });
  const cover = (r, set = () => { }) => { const [G, h] = pick(); G.picks.call(h); set(G); G.rnd = rolls(r); G.picks.cover(G.picks.cur); return G; };
  test('the defence jumps out, trades men or sags', () => { assert.equal(cover([.1]).picks.cur.cov, 'hedge'); assert.equal(cover([.4]).picks.cur.cov, 'switch'); assert.equal(cover([.9]).picks.cur.cov, 'drop'); });
  test('a switch swaps the two match-ups', () => { const G = cover([.4]); assert.equal(G.guard(G.p[0]), G.p[8]); assert.equal(G.guard(G.p[3]), G.p[5]); assert.equal(G.man(G.p[8]), G.p[0]); });
  test('a weak defender does not switch', () => assert.equal(cover([.4], G => rate(G.p[8], { def: 50 })).picks.cur.cov, 'drop'));
  test('they go over the screen on a shooter and under on a non-shooter', () => { assert.equal(cover([.9, .5], G => rate(G.p[0], { three: 95 })).picks.cur.way, 'over'); assert.equal(cover([.9, .5], G => rate(G.p[0], { three: 45 })).picks.cur.way, 'under'); });
});
