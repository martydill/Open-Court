import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Take, catalogue, record } from '../../src/debug/takes.js';
import { TEAMS } from '../../src/game/league.js';
import { ROW } from '../../src/game/court.js';
import { impactStep, rimBlock, swatAngle } from '../../src/game/rim-block.js';
import { CT, DT, empty, lib, put } from '../helpers.js';

const L = lib(), list = catalogue(L);
const distance = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

// Track both arms through the change of action at landing. Subtract
// shoulder travel so a hard fall alone cannot look like an arm snap.
function trackArm(rig, i, label) {
  const { U, F, Ha } = rig.L.arm[i];
  let previous, velocity, palm;
  return elapsed => {
    const point = bone => [0, 1, 2].map(k => rig.P[bone * 3 + k] - rig.P[U * 3 + k]);
    const now = [point(F), point(Ha)], rotation = rig.G.slice(Ha * 9, Ha * 9 + 9);
    if (previous) {
      const step = now.map((v, j) => v.map((x, k) => x - previous[j][k]));
      const trace = rotation.reduce((n, x, j) => n + x * palm[j], 0);
      const at = label + ' at ' + elapsed.toFixed(3) + ' s after contact';
      assert.ok((trace - 1) / 2 > Math.cos(Math.PI / 5), 'wrist flips on ' + at);
      // Allow the initial swat. Once clear, a reversal within one
      // 60 Hz frame is visible as a second lift of the elbow or hand.
      if (velocity && elapsed > .14) {
        assert.ok(distance(step[0], velocity[0]) < .11, 'elbow snaps on ' + at);
        assert.ok(distance(step[1], velocity[1]) < .14, 'hand snaps on ' + at);
      }
      velocity = step;
    }
    previous = now;
    palm = rotation;
  };
}

function play(id, mirror, style) {
  const item = list.find(q => q.id === 'deny-' + id);
  const take = new Take(L, TEAMS[0].roster[0], item, mirror);
  const { G, p, partner: e } = take, b = G.ball;
  if (style) G.o.dunk = style;
  const arms = [p, e].flatMap(q => [0, 1].map(i =>
    trackArm(q.rig, i, id + (q === p ? ' shooter' : ' defender') + (i ? ' right' : ' left'))));
  let a, t, speed, row, slide, closest = Infinity, gap, blocks = 0;
  const catchRim = id === 'catch' || id === 'swing';
  const events = [];
  let hip, start, forward, hooked = 0;
  const emit = G.emit.bind(G);
  G.emit = (n, data) => {
    if (n === 'block') {
      blocks++;
      assert.equal(b.own, null);
      assert.equal(b.last, e.team);
      assert.equal(b.blocked.team, p.team);
      assert.ok(e.act.goes && e.act.hit);
      t = take.t;
      speed = Math.hypot(b.vx, b.vz);
    }
    if (['block', 'hang', 'drop'].includes(n)) events.push(n);
    assert.ok(!['dunk', 'score'].includes(n));
    if (catchRim) assert.notEqual(n, 'rim');
    emit(n, data);
  };
  record(take, () => {
    if (p.act?.name === 'layup') a = p.act;
    if (id === 'flat' && !slide) {
      const z = p.rig.bone('Pelvis', [0, 0, 0])[2];
      if (t != null) {
        start ??= hip;
        const speed = (z - hip) / DT;
        assert.ok(speed > 1.5, 'power dunk stalls before the heels land');
        assert.ok(Math.abs(speed - (forward ?? a.lz)) < 1.2, 'impact takes all the speed in one frame');
        forward = speed;
        if (p.act?.name === 'fall') assert.ok(z - start > .9, 'hips should carry through contact');
      }
      hip = z;
    }
    if (t == null) return;
    if (a.hg && a.hg <= DT) assert.ok(a.swing.speed > 0, 'swing must begin moving forward');
    if (a.hg > .1 && !a.dropped) {
      assert.ok(a.blocked && !a.lost && !a.hitR && !a.down);
      assert.notEqual(b.own, p);
      for (const i of a.two ? [0, 1] : [a.hand]) {
        const bar = [], phi = (i ? -1 : 1) * (a.two ? .47 : .34);
        G.hoops.rimAt(CT.HZ, 0, 1, 1, 0, phi, bar);
        const wrist = p.rig.bone(i ? 'R Hand' : 'L Hand', [0, 0, 0]);
        assert.ok(distance(wrist, bar) < .15, 'hand slips off the rim');
      }
      hooked++;
    }
    if (take.t - t < .75) for (const track of arms) track(take.t - t);
    const ball = b.drawn || [b.x, b.y, b.z];
    if (take.t === t) gap = distance(ball, G.arms.palm(e, e.act.show.side > 0 ? 0 : 1));
    if (b.z >= ROW.z) row ??= [b.x, b.y];
    if (take.t - t > .08 && take.t - t < .30) {
      const hand = p.rig.bone(a.hand ? 'R Hand' : 'L Hand', [0, 0, 0]);
      if (distance(hand, ball) > .6) closest = Math.min(closest, distance(hand, [0, CT.RIM, CT.HZ - CT.R]));
    }
    if (p.act?.name === 'fall') slide ??= p.act;
  });
  assert.deepEqual(events, catchRim ? ['block', 'hang', 'drop'] : ['block']);
  if (catchRim) assert.ok(hooked >= 12 && a.dropped && a.ld, 'hold, let go and land');
  assert.equal(blocks, 1);
  assert.equal(e.st.blk, 1);
  assert.ok(gap < CT.B, 'blocker must touch the ball on the impact frame');
  return { a, row, slide, closest, speed };
}

for (const mirror of [false, true]) {
  test('a chase-down clears the support and reaches the front row, mirror ' + mirror, () => {
    const { row, speed, slide } = play('stands', mirror);
    assert.ok(speed > 9 && row);
    assert.ok(row[0] * (mirror ? -1 : 1) > ROW.gap);
    assert.ok(row[1] > .65 && row[1] < 1.35);
    assert.ok(!slide);
  });
  test('the ball separates while the dunking hand continues to the rim, mirror ' + mirror, () => {
    const { a, closest, speed, row } = play('reach', mirror);
    assert.ok(a.lost && !a.hg && !a.down && !row);
    assert.ok(closest < .20 && speed > 5);
    const layup = play('layup', mirror);
    assert.ok(!layup.a.dunk && !layup.slide && layup.speed > 4);
  });
  test('a clean strip can leave one or both hands on the rim, mirror ' + mirror, () => {
    const one = play('catch', mirror).a, two = play('swing', mirror).a;
    assert.ok(!one.two && two.two && one.hg < two.hg);
  });
  test('a wide windmill carries the wrist over the elbow after a strip, mirror ' + mirror, () => {
    for (const style of ['sideMill', 'plant-sideMill']) {
      const { a } = play('reach', mirror, style);
      assert.equal(a.style, style);
      assert.ok(a.lost && !a.hg);
    }
  });
  test('a square collision rolls onto the back and an oblique one onto the hip, mirror ' + mirror, () => {
    for (const kind of ['flat', 'seat']) {
      const { a, slide } = play(kind, mirror);
      assert.ok(a.lost && a.denied.load > 2);
      assert.equal(slide.kind, kind);
      assert.ok(slide.entry > 0 && slide.speed > 0);
      assert.ok(slide.speed < a.lz, 'the collision takes speed off the drive');
    }
  });
}

test('a computer dunker can catch a clean strip but a hard block defeats a held grab', () => {
  for (const id of ['swing', 'flat']) {
    const take = new Take(L, TEAMS[0].roster[0], list.find(q => q.id === 'deny-' + id), false);
    const { G, p } = take;
    let a;
    record(take, () => {
      if (a || !p.act?.denied) return;
      a = p.act;
      a.user = G.controls.held = id === 'flat';
      a.hang = 0;
    });
    assert.ok(a.blocked);
    if (id === 'swing') assert.ok(a.hg > .3 && a.dropped && a.ld);
    else assert.ok(a.down && !a.hg && a.lost);
  }
});

test('the same baseline angle works at either basket and last touch awards the throw-in', () => {
  for (const end of [-1, 1]) {
    const G = empty(), b = G.ball, p = G.p[0], e = G.p[5];
    const z = end * (CT.HZ - 1.27);
    const an = swatAngle(-.84, z - end * .24, -.21, 2.96, z, 0);
    assert.ok(Math.cos(an) * end > .55);
    G.poss = p.team;
    Object.assign(b, { x: -.21, y: 2.96, z, st: 'free', last: e.team, vx: 10.6 * Math.sin(an),
      vz: 10.6 * Math.cos(an), vy: .53, slapped: true, blocked: { team: p.team } });
    for (let i = 0; i < 70 && G.phase === 'live'; i++) {
      G.flight.integrate(b, DT, false);
      G.flight.outOfBounds();
    }
    assert.equal(G.phase, 'dead');
    assert.equal(G.next.t, p.team);
  }
});

test('a nearby defender moving away cannot knock down the shooter', () => {
  const G = empty(), p = put(G.p[0], 0, CT.HZ - 1, { vz: 3 });
  const e = put(G.p[5], 0, p.z + .5, { vz: 4, act: { name: 'block' } });
  const a = { name: 'layup', dunk: true, t: .9, ux: 0, uz: 1 };
  rimBlock(G, p, a, e, { x: 0, y: 3, z: p.z, vx: 0, vz: -8 }, 1);
  assert.ok(!a.down && !e.act.bump);
  assert.equal(a.denied.load, 0);
});

test('a body hit shares momentum along the impact line and preserves sideways motion', () => {
  const G = empty(), p = put(G.p[0], 0, CT.HZ - 1, { vx: 1, vz: 4 });
  const e = put(G.p[5], 0, p.z + .5, { vx: 0, vz: 0, act: { name: 'block' } });
  const a = { name: 'layup', dunk: true, t: .9, ux: 0, uz: 1 };
  rimBlock(G, p, a, e, { x: 0, y: 3, z: p.z, vx: 0, vz: -8 }, 1);
  assert.equal(a.denied.vx, p.vx);
  assert.equal(e.act.bump.x, 0);
  assert.ok(e.act.bump.z > 0 && a.denied.vz < p.vz);
  const lost = G.contact.mass(p) * (p.vz - a.denied.vz);
  const gained = G.contact.mass(e) * e.act.bump.z;
  assert.ok(Math.abs(lost - gained) < 1e-8);
});

test('contact spreads the same impulse across different frame rates', () => {
  for (const hz of [30, 60, 120]) {
    const q = { t: 0, duration: .057 };
    let travel = 0;
    for (let i = 0; i < hz / 10; i++) {
      const step = impactStep(q, 1 / hz);
      if (!i) assert.ok(step > 0 && step < .5 / hz);
      travel += step;
    }
    assert.ok(Math.abs(travel - (.1 - q.duration / 2)) < 1e-10);
  }
});

test('a low swat or one aimed at the support keeps its original direction', () => {
  const z = CT.HZ - 1, original = 2.7;
  assert.equal(swatAngle(-.7, z - .3, -.1, 2.1, z, original), original);
  assert.equal(swatAngle(-.7, z - .3, -.4, 3.1, z, original), original);
});
