// Building a game, court geometry, and lining everyone up.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { TEAMS } from '../../src/game/league.js';
import { DIFF } from '../../src/game/ratings.js';
import { game, empty, put, HOOP, CT, DT, dist, rolls } from '../helpers.js';

describe('a new game', () => {
  test('defaults to the Tide against the Climbers, on Pro, with the user playing', () => {
    const G = game({ user: undefined }); assert.deepEqual(G.T, [TEAMS[0], TEAMS[15]]); assert.equal(G.D, DIFF.Pro); assert.equal(G.clock, 180); assert.equal(G.per, 1);
    assert.deepEqual(G.score, [0, 0]); assert.equal(G.over, false); assert.equal(G.phase, 'live'); assert.equal(G.sc, 24);
  });
  test('puts ten starters on the floor in order', () => {
    const G = game(); assert.deepEqual(G.p.map(p => p.key), ['0-0', '0-1', '0-2', '0-3', '0-4', '15-0', '15-1', '15-2', '15-3', '15-4']);
    assert.deepEqual(G.p.map(p => p.team), [0, 0, 0, 0, 0, 1, 1, 1, 1, 1]); assert.deepEqual(G.team(1).map(p => p.role), [0, 1, 2, 3, 4]);
  });
  test('takes clubs and custom line-ups', () => {
    const r = TEAMS[3].roster, line = [r[5], ...r.slice(1, 5), r[0], ...r.slice(6)], G = game({ teams: [TEAMS[3], TEAMS[4]], line: [line, null] });
    assert.equal(G.p[0].key, '3-5'); assert.equal(G.p[5].key, '4-0'); assert.equal(G.bench.pool[0].length, 10);
  });
  test('the same seed rolls the same dice, another seed does not', () => {
    const roll = s => { const G = game({ seed: s }); return Array.from({ length: 5 }, G.rnd); }; assert.deepEqual(roll(7), roll(7)); assert.notDeepEqual(roll(7), roll(8));
  });
  test('dice stay between 0 and 1 even for awkward seeds', () => { for (const s of [2147483647, 2147483648, 1]) { const G = game({ seed: s }); for (let i = 0; i < 100; i++) { const r = G.rnd(); assert.ok(r > 0 && r < 1, `seed ${s}: ${r}`); } } });
  test('the bell curve is centred on zero', () => { const G = game(); G.rnd = () => .5; assert.equal(G.gs(), 0); G.rnd = () => .9; assert.ok(G.gs() > 0); });
  test('the user always gets the opening possession; otherwise it is a coin toss', () => {
    for (let s = 1; s < 12; s++) assert.equal(game({ seed: s, user: true }).poss, 0);
    const G = game(); G.rnd = rolls([.4]); G.tipoff(); assert.equal(G.poss, 0); G.rnd = rolls([.6]); G.tipoff(); assert.equal(G.poss, 1);
  });
  test('harder levels are harder in every way', () => {
    const { Rookie: a, Pro: b, 'All-Star': c } = DIFF; for (const k of ['sh', 'ai', 'def', 'spd']) assert.ok(a[k] < b[k] && b[k] < c[k], k); assert.ok(a.win > b.win && b.win > c.win);
  });
});

describe('court geometry', () => {
  const G = game();
  test('the teams attack opposite hoops', () => { assert.equal(G.hoop(0), HOOP); assert.equal(G.hoop(1), -HOOP); });
  test('distance out and distance from the hoop', () => {
    assert.ok(Math.abs(G.out({ x: 3, z: HOOP - 4, team: 0 }) - 4) < 1e-9); assert.ok(Math.abs(G.dh({ x: 3, z: HOOP - 4, team: 0 }) - 5) < 1e-9);
    assert.ok(Math.abs(G.out({ x: 3, z: -HOOP + 4, team: 1 }) - 4) < 1e-9); assert.ok(G.out({ x: 0, z: HOOP + 1, team: 0 }) < 0);
  });
  test('the three-point line: an arc on top, straight in the corners', () => {
    for (const t of [0, 1]) { const z = o => G.hoop(t) - G.dir(t) * o;
      assert.equal(G.is3(0, z(7.23), t), true); assert.equal(G.is3(0, z(7.21), t), false);
      assert.equal(G.is3(6.70, z(1), t), true); assert.equal(G.is3(-6.70, z(1), t), true); assert.equal(G.is3(6.68, z(1), t), false);
      assert.equal(G.is3(6.5, z(3.2), t), true, 'the arc starts 2.75 m out'); assert.equal(G.is3(6.5, z(2.6), t), false);
      assert.equal(G.is3(6.70, z(1), 1 - t), true); // a heave at the other hoop
    }
  });
  test('throw-in spots are outside the nearest line', () => {
    assert.deepEqual(G.inbounds.spot(8, 3), { k: 'side', x: CT.X + .6, z: 3 }); assert.deepEqual(G.inbounds.spot(-8, 3), { k: 'side', x: -CT.X - .6, z: 3 });
    assert.equal(G.inbounds.spot(8, 13.4).z, 12.2); const b = G.inbounds.spot(1, 14.6); assert.equal(b.k, 'base'); assert.ok(b.z > CT.Z); assert.equal(b.x, 2.3, 'never under the basket'); assert.equal(G.inbounds.spot(-7, -14.6).x, -6.2);
  });
});

describe('lining up', () => {
  for (const t of [0, 1]) test(`a fresh possession for team ${t}`, () => {
    const G = game(); G.setup(t, 'top'); assert.equal(G.poss, t); assert.equal(G.ball.own, G.p[t * 5]); assert.equal(G.ball.st, 'hold'); assert.equal(G.sc, 24);
    for (const p of G.team(t)) { const d = G.guard(p); assert.ok(G.dh(d, t) < G.dh(p), `${p.role}: defender is not between his man and the basket`); }
    for (const p of G.p) { assert.ok(Math.abs(p.x) < CT.X && Math.abs(p.z) < CT.Z); assert.equal(p.vx, 0); assert.equal(p.act, null); }
    for (const p of G.p) for (const q of G.p) if (p !== q) assert.ok(dist(p, q) > .5, 'standing on each other');
  });
  test('the point guard brings it up from further out', () => { const G = game(); G.setup(0, 'top'); assert.ok(G.out(G.p[0]) > 10); assert.ok(Math.abs(G.p[0].x) < 1e-9); G.setup(0, 'side'); assert.ok(G.out(G.p[0]) < 8.5); });
  test('a throw-in puts the small forward out of bounds with a defender on him', () => {
    for (const s of [{ k: 'side', x: CT.X + .6, z: 2 }, { k: 'base', x: 2.3, z: CT.Z + .62 }]) {
      const G = game(); G.inbounds.setup(0, s, 14); assert.equal(G.phase, 'inb'); assert.equal(G.inbounds.cur.p, G.p[2]); assert.equal(G.ball.own, G.p[2]); assert.equal(G.sc, 14); assert.equal(G.p[2].ob, true);
      assert.deepEqual([G.p[2].x, G.p[2].z], [s.x, s.z]); assert.ok(dist(G.p[2], G.p[7]) < 2); assert.ok(Math.abs(G.p[7].x) <= CT.X && Math.abs(G.p[7].z) <= CT.Z);
      for (const p of G.p) if (p !== G.p[2]) assert.ok(Math.abs(p.x) <= CT.X && Math.abs(p.z) <= CT.Z, `${p.id} starts out of bounds`);
    }
  });
  test('the inbounder faces the court', () => { const G = game(); G.inbounds.setup(0, { k: 'side', x: CT.X + .6, z: 0 }); assert.ok(Math.sin(G.p[2].yaw) < -.9); G.inbounds.setup(0, { k: 'base', x: 0, z: CT.Z + .6 }); assert.ok(Math.cos(G.p[2].yaw) < -.9); });
  test('the user never controls the inbounder', () => { const G = game({ user: true }); G.ctrl = G.p[2]; G.inbounds.setup(0, G.inbounds.spot(8, 0)); assert.equal(G.ctrl, G.p[0]); G.ctrl = G.p[3]; G.inbounds.setup(0, G.inbounds.spot(8, 0)); assert.equal(G.ctrl, G.p[3]); });
  test('a new throw-in clears a switch and any pick', () => { const G = game(); G.mm[1] = [1, 0, 2, 3, 4]; G.picks.cur = {}; G.inbounds.setup(0, G.inbounds.spot(8, 0)); assert.deepEqual(G.mm[1], [0, 1, 2, 3, 4]); assert.equal(G.picks.cur, null); });
});

describe('standing still for the introductions', () => {
  test('nobody moves, the clock stands and the ball stays in his hands', () => {
    const G = game(), p = G.p[7]; G.give(p, 'hold'); const at = G.p.map(q => [q.x, q.z]), clock = G.clock; for (let i = 0; i < 60; i++) G.idle(DT);
    assert.deepEqual(G.p.map(q => [q.x, q.z]), at); assert.equal(G.clock, clock); assert.equal(G.ball.own, p); assert.ok(dist(G.ball, p) < 1); assert.equal(G.ev.length, 0); assert.ok(Math.abs(G.t - 1) < 1e-9);
  });
  test('he holds it with bent elbows and his hands in line with his forearms', () => {
    const angle = (a, b) => Math.acos(a.reduce((s, v, k) => s + v * b[k], 0) / Math.hypot(...a) / Math.hypot(...b)) * 180 / Math.PI, to = (a, b) => b.map((v, k) => v - a[k]);
    for (const pose of ['tall', 'low', 'chest']) for (let i = 0; i < 10; i++) {
      const G = game(), p = G.p[i]; G.phase = pose === 'tall' ? 'dead' : 'live'; G.p.forEach((q, j) => put(q, j * 2 - 9, q.team ? 6 : -6, { yaw: q.team ? Math.PI : 0, vx: 0, vz: 0 })); G.give(p, 'hold');
      for (let k = 0; k < 120; k++) { G.acting.still(p); if (pose !== 'tall') Object.assign(p.A, { pose, baseT: 9 }); G.idle(DT); }
      ['L', 'R'].forEach((s, h) => {
        const [U, F, H] = ['UpperArm', 'Forearm', 'Hand'].map(n => p.rig.bone(`${s} ${n}`, [0, 0, 0])), A = p.rig.L.arm[h], M = p.rig.G, o = A.Ha * 9, fingers = [0, 3, 6].map(r => M[o + r] * A.hd[0] + M[o + r + 1] * A.hd[1] + M[o + r + 2] * A.hd[2]);
        const elbow = angle(to(U, F), to(F, H)), wrist = angle(to(F, H), fingers); assert.ok(elbow > 60, `${pose}: ${p.name}'s ${s} elbow bends only ${elbow.toFixed()} degrees`); assert.ok(wrist < 70, `${pose}: ${p.name}'s ${s} wrist is bent ${wrist.toFixed()} degrees`);
      });
    }
  });
  test('whoever holds the ball has both hands on it, unless he is playing with it', () => {
    for (let i = 0; i < 10; i++) {
      const G = game(), p = G.p[i]; G.phase = 'dead'; G.pt = 1e9; G.p.forEach((q, j) => put(q, j * 2 - 9, q.team ? 6 : -6, { yaw: q.team ? Math.PI : 0, vx: 0, vz: 0 })); G.give(p, 'hold');
      for (let k = 0; k < 360; k++) { G.acting.still(p); G.idle(DT); if (k < 60) continue; for (const n of ['L Hand', 'R Hand']) { const h = p.rig.bone(n, [0, 0, 0]), d = Math.hypot(h[0] - G.ball.x, h[1] - G.ball.y, h[2] - G.ball.z); assert.ok(d < .18, `${p.name}'s ${n} is ${d.toFixed(2)} m from the middle of the ball`); } }
    }
  });
});
