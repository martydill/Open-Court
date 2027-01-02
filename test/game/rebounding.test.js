import test from 'node:test';
import assert from 'node:assert/strict';
import { catalogue, Take, record } from '../../src/debug/takes.js';
import { MEET } from '../../src/animation/dives.js';
import { TEAMS } from '../../src/game/league.js';
import { clash, tipOut } from '../../src/game/rebounding.js';
import { CT, empty, events, fly, lib, put } from '../helpers.js';

const L = lib(), list = catalogue(L);
const take = (id, mirror) => new Take(L, TEAMS[0].roster[0], list.find(q => q.id === id), mirror);
const jump = () => ({ name: 'block', both: true, t: .47, rate: 1.12, lift: .15 });
const gap = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

test('jumpers exchange one impulse along the shoulder contact and the lighter player yields more', () => {
  const p = { act: jump() }, e = { act: jump() };
  clash(p, e, .6, .8, 2, .8, 1.2);
  const a = p.act.bump, b = e.act.bump;
  assert.ok(a.x < 0 && b.x > 0 && -a.x > b.x);
  assert.ok(Math.abs(a.x * .8 + b.x * 1.2) < 1e-8);
  assert.ok(Math.abs(.8 * a.x - .6 * a.z) < 1e-8);
  clash(p, e, 0, 1, 1, .8, 1.2);
  assert.equal(p.act.bump, a);
  const q = { act: jump() };
  q.act.t = .12;
  clash(q, { act: jump() }, 1, 0, 3, 1, 1);
  assert.ok(!q.act.bump);
});

test('the dive meets the same ball with continuous speed and a longer slide after a run', () => {
  const G = empty(), p = put(G.p[0], 0, -2.4);
  G.phase = 'live';
  G.ball.y = CT.B;
  const travel = vz => {
    p.act = null;
    p.vz = vz;
    assert.ok(G.scramble.dive(p, 'stretch'));
    const at = t => G.scramble.gone(p.act, t);
    const h = .00001, start = at(MEET);
    const before = (start - at(MEET - h)) / h, after = (at(MEET + h) - start) / h;
    assert.ok(Math.abs(before - after) < .001 && after > 0);
    return [start, at(MEET + .5)];
  };
  const still = travel(0), running = travel(5);
  assert.equal(still[0], running[0]);
  assert.ok(running[1] > still[1]);
});

test('a diving save in the corner stays inside both lines and preserves the missed shot', () => {
  const G = empty(), p = G.p[0], b = G.ball, shot = { hit: true, done: true, by: G.p[6], team: 1 };
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    Object.assign(b, { x: x * (CT.X - .2), z: z * (CT.Z - .3), shot });
    p.act = { name: 'dive', ux: x * .8, uz: z * .6, t: MEET };
    G.scramble.tap(p, b);
    assert.ok(x * b.vx < 0 && z * b.vz < 0);
    assert.equal(b.shot, shot);
    assert.equal(b.last, p.team);
  }
});

for (const mirror of [false, true]) {
  const g = mirror ? -1 : 1;
  test('an airborne tip is a live miss until the open teammate gathers it, mirror ' + mirror, () => {
    const G = empty(), b = G.ball, z = g * (CT.HZ - 1.5);
    const p = put(G.p[0], -.56, z, { act: jump() });
    const e = put(G.p[5], .57, z, { act: jump() });
    const q = put(G.p[1], -2, z - g * 2.3);
    G.phase = 'live';
    Object.assign(b, { x: 0, y: 2.67, z, vy: -2, shot: { by: G.p[6], team: 1, hit: true } });
    e.act.t = .1;
    assert.ok(!tipOut(G, p, b));
    e.act.t = .47;
    assert.ok(tipOut(G, p, b));
    assert.ok(!b.own && b.shot.done && b.last === p.team && b.vz * g < 0);
    assert.equal(events(G, 'rebound').length, 0);
    assert.ok(!tipOut(G, e, b));
    fly(G, () => !!b.own, 1);
    assert.equal(b.own.id, q.id);
    assert.equal(events(G, 'rebound').length, 1);
    assert.equal(q.st.reb, 1);
    assert.equal(p.st.reb, 0);
    assert.equal(events(G, 'score').length, 0);
  });

  test('the tip leaves an extended palm and stays loose, mirror ' + mirror, () => {
    const t = take('tip-out', mirror), { G, p } = t, b = G.ball;
    let touch, at;
    record(t, () => {
      if (touch || !p.act?.tap) return;
      touch = p.act.tap;
      at = b.drawn || [b.x, b.y, b.z];
      assert.ok(gap(at, G.arms.palm(p, p.act.show.side > 0 ? 0 : 1)) < CT.B);
      assert.ok(!b.own && g * b.vx < 0);
    });
    assert.ok(touch && b.z < at[2] - 1.5);
    assert.equal(p.st.reb, 0);
  });

  test('contact carries through the catch until landing, mirror ' + mirror, () => {
    const t = take('board-bump', mirror), { p, G } = t;
    let caught, landed, protectedBall = false;
    record(t, () => {
      const q = p.board;
      if (!q) return;
      assert.ok(q.a.bump && G.ball.own === p);
      caught ??= p.x;
      if (q.a.t >= q.a.land) landed ??= p.x;
      if (g * G.ball.lead?.[0] < -.08) protectedBall = true;
    });
    assert.ok(g * (caught - landed) > .09 && protectedBall);
    assert.equal(p.st.reb, 1);
  });

  test('the diving hand saves the ball before the slide stops, mirror ' + mirror, () => {
    const t = take('save-line', mirror), { p, G } = t;
    let touch, slide;
    record(t, () => {
      if (!p.act?.save) return;
      if (touch == null) {
        touch = p.x;
        const b = G.ball, wrist = p.rig.bone(p.pl.left ? 'L Hand' : 'R Hand', [0, 0, 0]);
        assert.ok(gap(wrist, [b.x, b.y, b.z]) < .21);
        assert.ok(g * b.vx < 0 && g * p.vx > 0 && Math.abs(b.x) < CT.X);
      }
      slide = g * (p.x - touch);
    });
    assert.ok(slide > .45 && Math.abs(G.ball.x) < CT.X - 1);
  });
}

test('the putback takes the rebound in flight and scores just once', () => {
  const t = take('crash-dunk'), { G, p } = t;
  let seen = false;
  record(t, () => {
    const a = p.act;
    if (!a?.incoming || seen) return;
    seen = true;
    assert.ok(a.incoming[1] < 0 && G.ball.own === p && a.t < a.rel);
    assert.equal(p.st.reb, 1);
    assert.equal(p.st.pts, 0);
  });
  assert.ok(seen);
  assert.equal(p.st.pts, 2);
  assert.equal(p.st.reb, 1);
});
