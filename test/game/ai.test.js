// Decisions: when the computer shoots, passes and drives, and where it defends.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { TEAMS } from '../../src/game/league.js';
import { game, empty, put, run, until, rolls, HOOP, DT, CT, dist } from '../helpers.js';

const rate = (p, a) => { p.a = { ...p.a, ...a }; return p; };
const handler = (d, x = 0, o) => { const G = empty(o), p = put(G.p[0], x, HOOP - d); G.poss = 0; G.give(p, 'drib'); p.think = -1; p.holdT = 1; G.sc = 18; G.rnd = () => .5; return [G, p]; };

describe('moving about', () => {
  test('go heads for a point and eases in', () => { const G = empty(), p = put(G.p[0], 0, 0); const a = G.go(p, 3, 4, { sprint: true }); assert.ok(Math.abs(a.x - .6) < 1e-9 && Math.abs(a.z - .8) < 1e-9); assert.equal(a.sprint, true); const b = G.go(p, .5, 0, { sprint: true, slow: 1 }); assert.equal(b.x, .5); assert.equal(b.sprint, false); assert.deepEqual(G.go(p, .1, 0), { x: 0, z: 0, face: null, sprint: false }); });
  test('lane is 1 when clear, 0 when somebody stands in it', () => { const [G, p] = handler(6); assert.equal(G.lane(p), 1); put(G.p[5], 0, HOOP - 3); assert.equal(G.lane(p), 0); G.p[5].x = 1; assert.ok(G.lane(p) > 0 && G.lane(p) < 1); G.p[5].x = 0; G.p[5].z = HOOP - 8; assert.equal(G.lane(p), 1, 'behind him does not matter'); });
  test('steer bends round a defender', () => { const [G, p] = handler(6); assert.deepEqual(G.steer(p, 0, HOOP), [0, 1]); put(G.p[5], .2, p.z + 1); const [x, z] = G.steer(p, 0, HOOP); assert.ok(Math.abs(x) > .2 && z > 0); assert.ok(Math.abs(Math.hypot(x, z) - 1) < 1e-9); const l = Math.sign(x); G.p[5].x = -.2; assert.equal(Math.sign(G.steer(p, 0, HOOP)[0]), -l); });
  test('a three is worth more to a coach who likes them', () => { const v = i => { const G = empty({ teams: [TEAMS[i], TEAMS[0]] }); return G.val(G.p[0], 0, HOOP - 8) / G.val(G.p[0], 0, HOOP - 5); }; const space = TEAMS.findIndex(t => t.coach.style === 'Pace and space'), rim = TEAMS.findIndex(t => t.coach.style === 'Attack the rim'); assert.ok(v(space) > 1.5 && v(rim) < 1.5); });
});

describe('the ball handler', () => {
  test('at the rim he goes up', () => { const [G, p] = handler(1.8); G.handler(p, DT); assert.equal(p.act.name, 'layup'); });
  test('a wide open shooter shoots', () => { const [G, p] = handler(7.5); rate(p, { three: 95 }); G.sc = 14; G.handler(p, DT); assert.equal(p.act && p.act.name, 'shot'); });
  test('smothered early in the clock he does not', () => { const [G, p] = handler(7.5); put(G.p[5], 0, p.z + .8); G.handler(p, DT); assert.notEqual(p.act && p.act.name, 'shot'); });
  test('he finds a team-mate who is open under the basket', () => { const [G, p] = handler(7.5, 3); rate(p, { three: 40 }); put(G.p[5], 4, p.z + .2); const q = put(G.p[4], -2, HOOP - .8); G.handler(p, DT); assert.equal(p.act && p.act.name, 'pass'); assert.equal(p.act.to, q); });
  test('with the clock running out he shoots whatever he has', () => { const [G, p] = handler(7.5); put(G.p[5], 0, p.z + .8); rate(p, { three: 40 }); G.sc = 1; G.handler(p, DT); assert.equal(p.act.name, 'shot'); });
  test('in the back court he brings it up', () => { const [G, p] = handler(20); const w = G.handler(p, DT); assert.ok(w.z > .9); assert.equal(p.act, null); });
  test('a big man with a rebound looks for a guard', () => { const G = empty(), p = put(G.p[4], 0, -11); put(G.p[0], 4, -8); put(G.p[1], -6, 0); G.poss = 0; G.give(p, 'hold'); p.holdT = 1; p.think = -1; for (let i = 5; i < 10; i++) put(G.p[i], (i - 7) * 2, 5); G.handler(p, DT); assert.equal(p.act.name, 'pass'); assert.ok(p.act.to.role < 2); });
  test('he starts his dribble shortly after catching it', () => { const [G, p] = handler(8); G.ball.st = 'hold'; p.holdT = .1; p.think = 1; G.handler(p, DT); assert.equal(G.ball.st, 'hold'); p.holdT = .3; G.handler(p, DT); assert.equal(G.ball.st, 'drib'); });
  test('a drive goes at the basket', () => { const [G, p] = handler(8); p.think = 1; p.drv = 1; const w = G.handler(p, DT); assert.ok(w.z > .9 && w.sprint); });
  test('a covered shooter makes room for himself', () => { const go = (d, three) => { const [G, p] = handler(d); rate(p, { three }); put(G.p[5], 0, p.z + 1); G.sc = 23; G.rnd = rolls([...Array(10).fill(.5)], .06); const did = []; for (const m of ['stepback', 'cross', 'callPick', 'pass', 'shoot']) G[m] = () => { did.push(m); }; for (let i = 0; i < 40; i++) { p.think = -1; p.drv = 0; p.holdT = .4; G.handler(p, DT); } return did; }; assert.ok(go(7, 90).includes('stepback')); assert.ok(!go(7, 60).includes('stepback'), 'only a shooter steps back'); assert.ok(!go(9.5, 90).includes('stepback'), 'not from that far out'); });
  test('he waits for his screen', () => { const [G, p] = handler(8); put(G.p[3], 3, HOOP - 6); G.callPick(p); p.think = 1; const w = G.handler(p, DT); assert.deepEqual([w.x, w.z], [0, 0]); });
});

describe('off the ball', () => {
  test('players spread to their spots', () => { const [G, p] = handler(8); p.act = null; G.handler = () => ({ x: 0, z: 0 }); G.sc = 24; for (const q of G.team(0).slice(1)) q.cutT = 99; run(G, 6); for (const q of G.team(0).slice(1)) assert.ok(G.out(q) < 9 && G.out(q) > -.5, `${q.role} is ${G.out(q)} m out`); for (const a of G.team(0)) for (const b of G.team(0)) if (a !== b) assert.ok(dist(a, b) > 1.8, `${a.role} and ${b.role} are bunched`); });
  test('one man cuts at a time, and the center never does', () => { const [G] = handler(8); for (const q of G.team(0)) { put(q, q.role ? (q.role - 2) * 3 : 0, HOOP - 6); q.cutT = -1; } for (const q of G.team(0).slice(1)) G.offBall(q, DT); assert.equal(G.team(0).filter(q => q.cut).length, 1); assert.equal(G.p[4].cut, null); });
  test('the receiver goes to meet the pass', () => { const G = empty(), q = put(G.p[1], 4, 4); Object.assign(G.ball, { st: 'pass', x: 0, z: 6, vx: 8, vz: 0, pass: { from: G.p[0], to: q, T: .5, t: 0, tried: new Set() } }); const w = G.think(q, DT); assert.ok(w.z > .5); });
});

describe('defence', () => {
  const guard = (d, x = 0) => { const [G, p] = handler(d, x); const e = put(G.p[5], x, p.z + 3); return [G, p, e]; };
  const aim = (G, e) => { let t = null; const go = G.go; G.go = (p, x, z, o) => { t = { x, z, ...o }; return go.call(G, p, x, z, o); }; G.dt = DT; const w = G.defend(e, G.ball.own); G.go = go; return t || w; };
  test('stands between the ball and the basket', () => { for (const x of [-5, 0, 5]) { const [G, p, e] = guard(7, x), t = aim(G, e); assert.ok(Math.hypot(t.x, HOOP - t.z) < G.dh(p)); const cross = (t.x - p.x) * (HOOP - p.z) - (t.z - p.z) * -p.x; assert.ok(Math.abs(cross) < .3, 'on the line to the hoop'); } });
  test('gives more room far from the basket', () => { const gap = d => { const [G, p, e] = guard(d), t = aim(G, e); return dist(t, p); }; assert.ok(gap(11) > gap(7)); });
  test('waits near the arc for a man in the back court, unless the coach presses', () => {
    const at = i => { const G = empty({ teams: [TEAMS[0], TEAMS[i]] }), p = put(G.p[0], 0, -8); G.poss = 0; G.give(p, 'drib'); G.rnd = () => .5; put(G.p[5], 0, 0); return G.dh(aim(G, G.p[5]), 0); }; const press = TEAMS.findIndex(t => t.coach.style === 'Full-court pressure'); assert.ok(at(1) < 11); assert.ok(at(press) > 15);
  });
  test('off the ball he sags toward the lane', () => { const [G] = guard(8), m = put(G.p[2], 6.5, HOOP - 4), e = put(G.p[7], 6, HOOP - 4), t = aim(G, e); assert.ok(Math.abs(t.x) < 6.5 && G.dh(t, 0) < G.dh(m)); });
  test('helps when the ball handler gets past his man', () => { const [G, p, e] = guard(4); e.z = p.z - 1; e.x = 0; put(G.p[4], 3, HOOP - 1); const h = put(G.p[9], 2, HOOP - 1.5); const t = aim(G, h); assert.ok(Math.abs(t.x) < .5 && t.sprint, `went to ${t.x}`); });
  test('jumps at a shot near the release', () => { const [G, p, e] = guard(5); e.z = p.z + 1; G.shoot(p); G.rnd = () => 0; e.rx = -1; p.act.t = p.act.rel - .15; G.dt = DT; G.defend(e, p); assert.equal(e.act && e.act.name, 'block'); });
  test('boxes out when the shot goes up', () => { const [G] = guard(7), m = put(G.p[2], 4, HOOP - 4), e = put(G.p[7], 3, HOOP - 6); Object.assign(G.ball, { own: null, st: 'free', shot: { team: 0, by: G.p[0] } }); G.dt = DT; let t; const go = G.go; G.go = (p, x, z, o) => { t = { x, z }; return go.call(G, p, x, z, o); }; G.defend(e, null); assert.ok(Math.abs(dist(t, m) - .66) < .01); assert.ok(G.dh(t, 0) < G.dh(m)); });
  test('gets round the screen: over it on a shooter, under it on a non-shooter', () => { const f = way => { const [G, p, e] = guard(8), s = put(G.p[3], .7, p.z + 1), b = put(G.p[8], .7, p.z + 2); p.x = .9; e.x = 0; e.z = p.z + .9; G.pick = { h: p, by: s, side: -1, st: 'set', t: .1, x: s.x, z: s.z, cov: 'drop', big: b, on: e, way, used: 1 }; return aim(G, e).z - s.z; }; assert.ok(f('over') < 0, 'between the ball and the screen'); assert.ok(f('under') > .5, 'behind the screen'); });
  test('reaches for a dribble in range, more often for a coach who presses', () => { const n = (style, x = 0) => { const G = empty({ teams: [TEAMS[0], TEAMS.find(t => t.coach.style === style)] }), p = put(G.p[0], 0, HOOP - 7), e = put(G.p[5], x, p.z + .9); G.poss = 0; G.give(p, 'drib'); Object.assign(G.ball, { x: 0, z: p.z + .3 }); G.dt = DT; let k = 0; for (let i = 0; i < 20000; i++) { G.rnd = () => (i + .5) / 20000; e.rt = 0; G.defend(e, p); if (e.rt > 0) k++; } return k; }; assert.ok(n('Balanced') > 0); assert.ok(n('Full-court pressure') > n('Balanced')); assert.equal(n('Balanced', 3), 0); });
  test('hedge comes out at the ball, drop falls back', () => { const f = cov => { const [G, p, e] = guard(8), s = put(G.p[3], .7, p.z + 1), b = put(G.p[8], .7, p.z + 2); G.pick = { h: p, by: s, side: 1, st: 'set', t: .1, x: s.x, z: s.z, cov, big: b, on: e, way: 'over' }; return dist(aim(G, b), p); }; assert.ok(f('hedge') < 2); assert.ok(f('drop') > 3); });
  test('a loose ball is chased by the nearest men, not by everybody', () => { const G = empty(); Object.assign(G.ball, { x: 0, y: .2, z: 0, last: 0 }); G.poss = 0; for (let i = 0; i < 5; i++) { put(G.p[i], 0, 2 + i); put(G.p[i + 5], 1, -2 - i); } const after = G.p.filter(p => { let t; const go = G.go; G.go = (q, x, z, o) => { t = { x, z }; return go.call(G, q, x, z, o); }; G.dt = DT; G.think(p, DT, false); G.go = go; return t && dist(t, G.ball) < .3; }); assert.deepEqual(after.map(p => p.id), [0, 1, 5, 6]); });
});
