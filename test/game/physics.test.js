// The ball against the floor, rim and glass; the sprung rim; and bodies against each other.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { backspin, dribbleTurn, rebound } from '../../src/game/rotation.js';
import { empty, put, events, names, HOOP, DT, CT, dist } from '../helpers.js';

const ball = (o, more = {}) => ({ x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, rimT: -9, ...o, ...more });
const step = (G, s, done, n = 600) => { for (let i = 0; i < n; i++) { G.t += DT; G.flight.integrate(s, DT); if (done(s)) return s; } assert.fail('never happened'); };

describe('flight and floor', () => {
  test('falls under gravity', () => { const G = empty(), s = ball({ y: 5, vx: 2 }); for (let i = 0; i < 30; i++) G.flight.integrate(s, DT); assert.ok(Math.abs(s.x - 1) < 1e-9); assert.ok(Math.abs(s.y - (5 - .5 * 9.81 * .25)) < .03); assert.ok(Math.abs(s.vy + 9.81 * .5) < 1e-9); });
  test('floor contact lasts through a short substep and clears as the ball rises', () => {
    const G = empty(), b = Object.assign(G.ball, { st: 'free', own: null, y: CT.B + .01, vy: -7 });
    G.phase = 'dead';
    G.flight.step(1 / 120);
    assert.ok(b.impact.speed > 7 && b.vy > 0);
    G.flight.step(1 / 120);
    assert.equal(b.impact.age, 1 / 120);
    G.flight.step(DT);
    assert.equal(b.impact, null);
    assert.equal(events(G, 'bounce').length, 1);
  });
  test('a bounce comes back lower, and says so', () => { const G = empty(), s = ball({ y: 2 }); step(G, s, s => s.vy > 0); assert.equal(events(G, 'bounce').length, 1); let top = 0; step(G, s, s => { top = Math.max(top, s.y); return s.vy < 0; }); assert.ok(top > .9 && top < 1.4, `back up to ${top}`); });
  test('it never sinks through the floor and comes to rest', () => { const G = empty(), s = ball({ y: 2, vx: 3, w: 12 }); for (let i = 0; i < 900; i++) { G.flight.integrate(s, DT); assert.ok(s.y >= CT.B - 1e-9); } assert.ok(Math.abs(s.vx) < .01 && Math.abs(s.vy) < .3 && s.w < .01); });
});

describe('ball rotation', () => {
  test('a quicker wrist puts more backspin on the shot, a soft finish less', () => {
    const shot = { name: 'shot', rel: .636, rate: 1.1, f: { hold: 1 } };
    const w = backspin(shot);
    assert.ok(w < -12 && w > -16);
    assert.ok(backspin({ ...shot, rate: .92 }) > w);
    assert.ok(backspin({ ...shot, f: { hold: 1.15 } }) < w);
    assert.ok(backspin({ name: 'layup', rate: 1.1 }) > w);
    assert.equal(backspin({ dunk: true }), 0);
  });

  test('opposite crossovers roll in opposite directions and keep turning after release', () => {
    for (const side of [-1, 1]) {
      const p = { yaw: 0, dw: { touch: true, n: [side * .5, -.86, 0] } };
      const b = ball({ spin: 0 });
      dribbleTurn(b, p, DT);
      p.dw.touch = false;
      b.lead = [.08 * side, 0, 0];
      dribbleTurn(b, p, DT);
      const { wz } = b.roll, spin = b.spin;
      assert.ok(wz * side < 0);
      p.yaw = Math.PI;
      dribbleTurn(b, p, DT);
      assert.equal(b.roll.wz, wz);
      assert.ok(b.spin > spin);
      b.impact = { speed: 5, age: 0 }; b.lead[0] *= 2;
      dribbleTurn(b, p, DT);
      assert.ok(Math.abs(b.roll.wz) > Math.abs(wz));
    }
  });

  test('backspin kicks down off the glass and slows forward travel on top of the rim', () => {
    for (const glass of [true, false]) {
      const hit = w => {
        const b = ball({ ax: [1, 0, 0], w, vx: 1, vy: -4, vz: 5 });
        const energy = () => b.vx ** 2 + b.vy ** 2 + b.vz ** 2 + 2 / 3 * (CT.B * b.w) ** 2;
        const start = energy();
        if (glass) rebound(b, 0, 0, -1, 5, true);
        else rebound(b, 0, 1, 0, 4, false);
        assert.ok(energy() < start);
        assert.ok(Math.abs(Math.hypot(...b.ax) - 1) < 1e-9);
        return b;
      };
      const back = hit(-14), top = hit(14);
      assert.ok(glass ? back.vy < top.vy : back.vz < top.vz);
    }
  });

  test('a forecast turns the ball without changing the live axis or emitting a glass hit', () => {
    const G = empty(), b = Object.assign(G.ball, { ax: [1, 0, 0], w: -14, x: .45, y: 3.5, z: HOOP + .25, vy: -2, vz: 5 });
    const forecast = G.flight.forecast();
    G.flight.integrate(forecast, DT, true);
    assert.deepEqual(b.ax, [1, 0, 0]);
    assert.equal(b.w, -14);
    assert.notEqual(forecast.w, b.w);
    assert.equal(names(G).length, 0);
    G.flight.integrate(b, DT);
    assert.deepEqual(forecast, G.flight.forecast());
    assert.equal(events(G, 'glass').length, 1);
  });
});

describe('into the hands', () => {
  const jumps = (G, n = 12) => { const b = G.ball, l = []; for (let i = 0; i < n; i++) { const { x, y, z } = b; G.t += DT; G.flight.step(DT); l.push(Math.hypot(b.x - x, b.y - y, b.z - z)); } return l; };
  const held = G => { const { x, y, z } = G.ball; G.flight.both = G.ball.own; G.flight.taken = 9; G.flight.step(DT); return Math.hypot(G.ball.x - x, G.ball.y - y, G.ball.z - z); };
  test('a ball picked up off the floor or out of the air is brought in, not there at once', () => { for (const y of [.3, 2.1]) { const G = empty(); put(G.p[6], 0, 1.5); Object.assign(G.ball, { x: 0, y, z: 1 }); G.flight.step(DT); assert.equal(G.ball.own?.id, 6); const l = jumps(G); assert.ok(Math.max(...l) < .35, `${y} m up: ${Math.max(...l)}`); assert.ok(held(G) < .01, 'and then it is in his hands'); } });
  test('so is a dribble he passes out of, before the ball leaves', () => { const G = empty(), p = put(G.p[0], 0, 5); put(G.p[1], 5, 5); G.give(p, 'drib'); Object.assign(G.ball, { x: .4, y: .2, z: 5.3 }); G.passing.pass(p, G.p[1]); assert.equal(G.ball.st, 'pact'); const l = jumps(G, 7); assert.ok(Math.max(...l) < .35, String(Math.max(...l))); assert.ok(held(G) < .06); });
  test('a man who is given the ball from far away has it already', () => { const G = empty(), p = put(G.p[0], 0, 5); G.ball.z = -5; G.give(p); G.flight.step(DT); assert.ok(held(G) < .01); });
});

describe('rim and glass', () => {
  test('dead centre drops through untouched', () => { const G = empty(), s = ball({ y: 3.6, z: HOOP }); step(G, s, s => s.y < 2.6); assert.equal(s.x, 0); assert.equal(events(G, 'rim').length, 0); });
  test('on the iron it bounces off, and the shot knows', () => { const G = empty(), s = ball({ x: CT.R, y: 3.5, z: HOOP, vy: -2, shot: {} }); step(G, s, s => s.vy > 0); assert.equal(s.shot.hit, true); assert.equal(events(G, 'rim').length, 1); assert.ok(events(G, 'rim')[0].v > .35); });
  test('hitting the outside of the rim pushes it away', () => { const G = empty(), s = ball({ x: CT.R + .3, y: CT.RIM, z: HOOP, vx: -4 }); step(G, s, s => s.vx > 0, 20); });
  for (const sg of [1, -1]) test(`the backboard turns it back (${sg > 0 ? 'home' : 'away'} end)`, () => { const G = empty(), s = ball({ x: .5, y: 3.5, z: sg * (HOOP - .3), vz: sg * 6, vy: 1 }); step(G, s, s => s.vz * sg < 0, 30); assert.ok(Math.abs(s.z) <= HOOP + .381 - CT.B + .02); assert.equal(events(G, 'glass').length, 1); });
  test('it flies past beside the board', () => { const G = empty(), s = ball({ x: 1.2, y: 3.5, z: HOOP - .3, vz: 6, vy: 1 }); step(G, s, s => s.z > HOOP + .8, 30); assert.equal(events(G, 'glass').length, 0); });
  test('a ghost ball, used to predict, moves the same but touches nothing', () => { const G = empty(), a = ball({ x: CT.R, y: 3.5, z: HOOP, vy: -2, vx: .2 }), b = { ...a }; for (let i = 0; i < 60; i++) { G.flight.integrate(a, DT, true); } assert.equal(names(G).length, 0); for (let i = 0; i < 60; i++) { G.t += DT; G.flight.integrate(b, DT, false); } for (const k of ['x', 'y', 'z']) assert.ok(Math.abs(a[k] - b[k]) < 1e-9, k); });
  test('a ball stuck on the rim is shaken loose', () => { const G = empty(), s = ball({ x: 0, y: CT.RIM + CT.B + .02, z: HOOP - CT.R - .009 }); step(G, s, s => s.y < 2, 900); });
  test('the rim gives under a load and springs back to level', () => { const G = empty(), r = G.hoops.rim[0]; for (let i = 0; i < 60; i++) { r.load = 1; G.hoops.step(DT); } assert.ok(r.a > .12 && r.a < .21, String(r.a)); assert.equal(G.hoops.rim[1].a, 0); for (let i = 0; i < 600; i++) G.hoops.step(DT); assert.equal(r.a, 0); assert.equal(r.v, 0); });
  test('rimAt is on the ring', () => { const G = empty(); for (const h of [HOOP, -HOOP]) for (const phi of [0, 1, 3]) { const [x, y, z] = G.hoops.rimAt(h, 0, Math.sign(h), Math.sign(h), 0, phi, []); assert.ok(Math.abs(Math.hypot(x, z - h) - CT.R - .009) < 1e-9); assert.ok(Math.abs(y - CT.RIM) < 1e-9); }
    G.hoops.rim[0].a = .2; const [, front] = G.hoops.rimAt(HOOP, 0, 1, 1, 0, 0, []), [, back] = G.hoops.rimAt(HOOP, 0, 1, 1, 0, Math.PI, []); assert.ok(front < back && back < CT.RIM, 'pulled down at the front'); });
});

describe('bodies', () => {
  const pair = (i = 0, j = 5, gap = .4, o) => { const G = empty(o), a = put(G.p[i], 0, 5), b = put(G.p[j], 0, 5 + gap); return [G, a, b]; };
  test('cannot stand in the same place', () => { const [G, a, b] = pair(); G.contact.separate(); assert.ok(Math.abs(dist(a, b) - .64) < 1e-9); });
  test('the heavier man gives less ground', () => { const [G, a, b] = pair(4, 5); G.contact.separate(); assert.ok(Math.abs(a.z - 5) < Math.abs(b.z - 5.4)); assert.ok(G.contact.mass(G.p[4]) > G.contact.mass(G.p[0])); });
  test('a collision takes speed off one and gives it to the other', () => { const [G, a, b] = pair(0, 5, .5); a.vz = 4; b.vz = -1; const m = G.contact.mass(a) * 4 - G.contact.mass(b); G.contact.separate(); assert.ok(a.vz < 4 && b.vz > -1); assert.ok(Math.abs(G.contact.mass(a) * a.vz + G.contact.mass(b) * b.vz - m) < 1e-9, 'momentum is kept'); assert.equal(events(G, 'bump').length, 1); });
  test('players moving apart do not collide', () => { const [G, a, b] = pair(0, 5, .5); a.vz = 2; b.vz = 4; G.contact.separate(); assert.deepEqual([a.vz, b.vz], [2, 4]); });
  test('a heavier man at the same position is harder to move', () => { const G = empty(), p = G.p[0]; const m = G.contact.mass(p), was = p.pl.lb; p.pl.lb = was * 1.1; try { assert.ok(G.contact.mass(p) > m); } finally { p.pl.lb = was; } });
  test('being held up slows a man down', () => { const f = hu => { const G = empty({ user: true }), p = G.p[0]; G.controls.stick = { x: 1, z: 0 }; for (let i = 0; i < 30; i++) { p.hu = hu; G.movement.step(p, DT); } return p.vx; }; assert.ok(f(1) < f(0) * .5); });
  test('a hard hit staggers the lighter man', () => { const [G, a, b] = pair(4, 5, .5); a.vz = 6; G.contact.separate(); assert.ok(b.stun > 0); assert.equal(a.stun, 0); });
  test('team-mates slide past each other', () => { const [G, a] = pair(0, 1, .5); a.vz = 4; G.contact.separate(); assert.equal(a.vz, 4); assert.equal(events(G, 'bump').length, 0); });
  test('a screen holds the defender up', () => { const [G, a, b] = pair(3, 5, .5); G.picks.cur = { by: a, st: 'set' }; b.vz = -3; G.contact.separate(); assert.ok(b.hu > 0); });
  test('nobody is there to bump in practice', () => { const [G, a, b] = pair(0, 5, .4, { solo: true }); G.contact.separate(); assert.ok(Math.abs(dist(a, b) - .4) < 1e-9); });
  test('a knock sways the body and settles', () => { const [G, a] = pair(0, 5, 3); G.contact.jolt(a, 1, 0, 3); let max = 0; for (let i = 0; i < 300; i++) { G.contact.sway(a, DT); max = Math.max(max, a.jt.x); assert.ok(Math.abs(a.jt.x) <= .42); } assert.ok(max > .05); assert.ok(Math.abs(a.jt.x) < .001); });
});
