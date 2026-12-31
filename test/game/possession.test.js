// Who has the ball and how it changes hands: passes, interceptions, rebounds, steals, throw-ins and the lines.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { game, empty, put, run, until, fly, events, names, rolls, HOOP, DT, CT, dist } from '../helpers.js';
import { EDGE } from '../../src/game/court.js';

const holder = (st = 'hold', o = {}) => { const G = empty(o), p = put(G.p[0], 0, 2); G.poss = 0; G.ball.x = 0; G.ball.z = 2.4; G.give(p, st); Object.assign(G.ball, { x: 0, y: 1, z: 2.4 }); G.ev.length = 0; return G; };

describe('give', () => {
  test('a change of team resets the shot clock, the match-ups and grants a moment of safety', () => { const G = holder(); G.sc = 7; G.mm[0] = [1, 0, 2, 3, 4]; G.p[1].cut = {}; G.give(G.p[6]); assert.equal(G.sc, 24); assert.equal(G.poss, 1); assert.deepEqual(G.mm[0], [0, 1, 2, 3, 4]); assert.equal(G.p[1].cut, null); assert.ok(G.defense.noSteal > 1); });
  test('a steal is over once somebody has the ball: whoever made it can’t take a later shot out of the air', () => {
    const G = holder(), { ball: b } = G, p = G.p[0], e = put(G.p[5], 0, 2.5); b.steal = e; assert.ok(G.flight.nearestHands(Object.assign(b, { st: 'free', own: null, t: DT, y: 1.5 })) === e, 'the ball he has just poked loose is his');
    G.give(p); assert.ok(!G.flight.nearestHands(Object.assign(b, { st: 'free', own: null, t: DT, y: 1.5, shot: { by: p, team: 0, pts: 2 } })));
  });
  test('a pass to a team-mate does not', () => { const G = holder(); G.sc = 7; G.give(G.p[1]); assert.equal(G.sc, 7); assert.equal(G.poss, 0); });
  test('control follows the ball for the user team only', () => { const G = holder('hold', { user: true }); G.give(G.p[3]); assert.equal(G.ctrl, G.p[3]); G.give(G.p[7]); assert.equal(G.ctrl, G.p[3]); });
  test('catching a throw-in starts play', () => { const G = game(); G.inbounds.setup(0, G.inbounds.spot(8, 0)); G.give(G.p[2]); assert.equal(G.phase, 'inb'); G.give(G.p[1]); assert.equal(G.phase, 'live'); assert.equal(G.inbounds.cur, null); });
  test('match-ups follow a switch', () => { const G = empty(); assert.equal(G.guard(G.p[0]), G.p[5]); assert.equal(G.man(G.p[5]), G.p[0]); G.mm[1] = [4, 1, 2, 3, 0]; assert.equal(G.guard(G.p[0]), G.p[9]); assert.equal(G.man(G.p[5]), G.p[4]); });
});

describe('passing', () => {
  test('goes from hand to hand', () => { const G = holder(), q = put(G.p[1], 5, 4); G.passing.pass(G.p[0], q); assert.equal(G.ball.st, 'pact'); until(G, () => G.ball.st === 'pass', 1); assert.equal(G.ball.own, null); until(G, () => G.ball.own, 2); assert.equal(G.ball.own, q); assert.deepEqual([G.passing.last.from, G.passing.last.to], [G.p[0], q]); assert.equal(events(G, 'pass').length, 1); assert.equal(events(G, 'catch').length, 1); });
  test('leads a running man', () => { const G = holder(), q = put(G.p[1], 5, 4, { vz: 5 }); G.p[0].act = { to: q, d: dist(G.p[0], q) }; G.passing.release(G.p[0]); const b = G.ball, z = b.z + b.vz * b.pass.T; assert.ok(z > 4.5, `aimed at z ${z}`); });
  test('one thrown over his head is lobbed over a defender in the lane', () => { const f = (kind, z) => { const G = holder(), q = put(G.p[1], 0, 9); put(G.p[5], z, 5); G.rnd = () => .5; G.p[0].act = { to: q, d: 7, kind, t: .3, side: 1 }; G.passing.release(G.p[0]); return G.ball.pass; }, top = p => p.y; assert.ok(top(f('over', 0)) > top(f('over', 4)) + .15); assert.equal(top(f('chest', 0)), top(f('chest', 4))); assert.ok(f('over', 0).T > f('over', 4).T * 1.2, 'and takes longer'); });
  test('never aims out of bounds', () => { const G = holder(), q = put(G.p[1], 7.4, 4, { vx: 6 }); G.p[0].act = { to: q, d: 7 }; G.passing.release(G.p[0]); const b = G.ball; assert.ok(b.x + b.vx * b.pass.T <= 7.2 + 1e-9); });
  test('hands the user control of the receiver', () => { const G = holder('hold', { user: true }), q = put(G.p[1], 5, 4); G.passing.pass(G.p[0], q); until(G, () => G.ball.st === 'pass', 1); assert.equal(G.ctrl, q); const H = holder('hold', { user: true }); H.poss = 1; H.give(H.p[5]); H.ctrl = H.p[0]; H.passing.pass(H.p[5], H.p[6]); until(H, () => H.ball.st === 'pass', 1); assert.equal(H.ctrl, H.p[0]); });
  test('bends to the user if he moves off the line', () => { const G = holder('hold', { user: true }), q = put(G.p[1], 0, 9); G.p[0].act = { to: q, d: 7 }; G.passing.release(G.p[0]); q.x = 1.2; fly(G, G => G.ball.own, 2); assert.equal(G.ball.own, q); });
  test('is refused without the ball, a target or free hands', () => { const G = holder(); G.passing.pass(G.p[1], G.p[2]); G.passing.pass(G.p[0], null); assert.equal(G.ball.st, 'hold'); const a = G.p[0].act = { name: 'shot' }; G.passing.pass(G.p[0], G.p[1]); assert.equal(G.p[0].act, a); });
  test('one that nobody reaches is loose', () => { const G = holder(), q = put(G.p[1], 5, 4); G.p[0].act = { to: q, d: 5 }; G.passing.release(G.p[0]); q.x = -7; fly(G, G => G.ball.st === 'free', 2); assert.equal(G.ball.pass, null); });
  const lane = roll => { const G = holder(), q = put(G.p[1], 0, 9), e = put(G.p[5], 0, 5.5); G.ball.pass = { from: G.p[0], to: q, T: .6, t: .06, tried: new Set() }; Object.assign(G.ball, { st: 'pass', own: null, x: 0, y: 1.3, z: 4.5, vx: 0, vy: 0, vz: 10 }); G.rnd = rolls([roll], 0); fly(G, G => G.ball.own, 1); return [G, q, e]; };
  test('a defender in the way may pick it off', () => { const [G, , e] = lane(0); assert.equal(G.ball.own, e); assert.equal(e.st.stl, 1); assert.equal(G.poss, 1); assert.match(G.msg.txt, /picks it off/); });
  test('but he only gets one try', () => { const [G, q, e] = lane(.99); assert.equal(G.ball.own, q); assert.equal(e.st.stl, 0); });
  test('a stunned defender gets none', () => { const G = holder(), q = put(G.p[1], 0, 9); put(G.p[5], 0, 5.5, { stun: 1 }); G.ball.pass = { from: G.p[0], to: q, T: .6, t: .06, tried: new Set() }; Object.assign(G.ball, { st: 'pass', own: null, x: 0, y: 1.3, z: 4.5, vz: 10 }); G.rnd = () => 0; fly(G, G => G.ball.own, 1); assert.equal(G.ball.own, q); });
});

describe('open men and passing lanes', () => {
  test('openness is the distance to the nearest opponent, up to 4.5 m', () => { const G = empty(), p = put(G.p[0], 0, 5); assert.equal(G.spacing.openness(p), 4.5); put(G.p[5], 0, 7); assert.equal(G.spacing.openness(p), 2); G.p[5].stun = .3; assert.equal(G.spacing.openness(p), 2.6); put(G.p[1], 0, 5.5); assert.equal(G.spacing.openness(p), 2.6); });
  test('laneRisk is high with a defender in the lane and nil when clear', () => { const G = empty(), a = put(G.p[0], 0, 2), b = put(G.p[1], 0, 9); assert.equal(G.spacing.laneRisk(a, b), 0); put(G.p[5], 0, 5); assert.equal(G.spacing.laneRisk(a, b), 1); G.p[5].x = 1; const r = G.spacing.laneRisk(a, b); assert.ok(r > 0 && r < 1); G.p[5].x = 0; G.p[5].z = -3; assert.equal(G.spacing.laneRisk(a, b), 0); });
});

describe('rebounds', () => {
  const miss = (who, more = {}) => { const G = empty(), q = put(G.p[who], 1, HOOP - 1); Object.assign(G.ball, { x: 1, y: 2.2, z: HOOP - 1, vy: -2, t: 1, shot: { by: G.p[0], pts: 2, team: 0, d: 5, ...more } }); G.sc = 3; G.poss = 0; fly(G, G => G.ball.own, 1); assert.equal(G.ball.own, q); return G; };
  test('the shooter reacts only when the other team secures the miss', () => {
    const defense = miss(6), offense = miss(3);
    assert.equal(defense.p[0].A.missAt, defense.t);
    assert.ok(offense.p[0].A.missAt < 0);
    assert.ok(defense.p[1].A.missAt < 0);
  });
  test('defensive: new possession', () => { const G = miss(6); assert.equal(G.p[6].st.reb, 1); assert.deepEqual(events(G, 'rebound'), [{ n: 'rebound', by: 6, off: false }]); assert.equal(G.poss, 1); assert.equal(G.sc, 24); });
  test('offensive: the same possession', () => { const G = miss(3); assert.equal(G.p[3].st.reb, 1); assert.equal(events(G, 'rebound')[0].off, true); assert.equal(G.poss, 0); });
  test('an airball leaves the shot clock as it was, and one off the glass alone does too', () => { assert.ok(Math.abs(miss(3).sc - 3) < 1e-9); const G = empty(), q = put(G.p[3], 1.2, HOOP - 1.5); G.sc = 3; G.poss = 0; Object.assign(G.ball, { x: .8, y: 3.5, z: HOOP - .2, vx: .3, vz: 4, t: 1, shot: { by: G.p[0], pts: 2, team: 0 } }); fly(G, G => G.ball.own, 2); assert.equal(G.ball.own, q); assert.ok(events(G, 'glass').length > 0); assert.equal(events(G, 'rim').length, 0); assert.ok(Math.abs(G.sc - 3) < 1e-9); });
  test('off the rim, there are 14 seconds for the team that gets its own miss', () => { const G = empty(); put(G.p[3], 1, HOOP); G.sc = 3; G.poss = 0; Object.assign(G.ball, { x: CT.R + .08, y: 3.4, z: HOOP, vy: -3, t: 1, shot: { by: G.p[0], pts: 2, team: 0 } }); fly(G, G => G.ball.own, 4); assert.equal(G.ball.own, G.p[3]); assert.equal(G.sc, 14); });
  test('no more than 14, however early the shot was', () => { const G = empty(); put(G.p[3], 1, HOOP); G.sc = 22; G.poss = 0; Object.assign(G.ball, { x: CT.R + .08, y: 3.4, z: HOOP, vy: -3, t: 1, shot: { by: G.p[0], pts: 2, team: 0 } }); fly(G, G => G.ball.own, 4); assert.equal(G.ball.own, G.p[3]); assert.equal(G.sc, 14); });
  const blocked = who => { const G = empty(), p = put(G.p[0], 0, HOOP - 1), e = put(G.p[9], 0, HOOP - .6); e.act = { name: 'block', t: .4 }; G.poss = 0; G.sc = 9; Object.assign(G.ball, { x: 0, y: 2.4, z: HOOP - .8 }); G.rnd = () => 0; assert.ok(G.defense.blocks(p, { name: 'layup' }, false)); G.rnd = () => .5; e.act = null; put(e, 6, -13); Object.assign(G.ball, { x: 1, y: 1, z: 1, vx: 0, vz: 0, t: 1 }); const q = put(G.p[who], 1, 1); fly(G, G => G.ball.own, 1); assert.equal(G.ball.own, q); return G; };
  test('so is a blocked shot, for either side, once, and without a new shot clock for the one that shot', () => { for (const [who, off] of [[6, false], [3, true]]) { const G = blocked(who), q = G.p[who]; assert.deepEqual(events(G, 'rebound'), [{ n: 'rebound', by: who, off }]); assert.equal(q.st.reb, 1); assert.equal(G.log.list.at(-1).off, off); assert.equal(G.sc, off ? 9 : 24); Object.assign(G.ball, { own: null, st: 'free', t: 1 }); fly(G, G => G.ball.own, 1); assert.equal(q.st.reb, 1); } });
  test('but not when the whistle goes first', () => { const G = empty(); G.ball.blocked = { team: 0 }; G.dead('Out of bounds', 1); assert.equal(G.ball.blocked, null); });
  test('nor is there one after a foul on the shot', () => { const G = empty(), shot = { by: G.p[0], team: 0, pts: 2, done: true }; G.poss = 0; put(G.p[6], 1, 1); Object.assign(G.ball, { x: 1, y: 1.5, z: 1, shot }); G.fouls.pending = { p: G.p[0], e: G.p[5], shot, t: 0 }; G.flight.step(DT); assert.equal(G.ball.own, G.p[6]); assert.equal(G.p[6].st.reb, 0); assert.equal(events(G, 'rebound').length, 0); });
  test('a loose ball that was not a shot is no rebound', () => { const G = empty(); put(G.p[6], 1, 1); Object.assign(G.ball, { x: 1, y: .5, z: 1 }); fly(G, G => G.ball.own, 1); assert.equal(G.p[6].st.reb, 0); });
  test('hitting the rim resets the clock to 14', () => { const G = empty(); G.sc = 2; Object.assign(G.ball, { x: CT.R, y: 3.4, z: HOOP, vy: -3, shot: { by: G.p[0], pts: 2, team: 0 } }); fly(G, G => G.ball.shot.hit, 1); assert.equal(G.sc, 14); });
  test('out of reach, stunned or busy players do not get it', () => { for (const more of [{ stun: 1 }, { act: { name: 'shot', t: 0 } }]) { const G = empty(); put(G.p[6], 1, 1, more); Object.assign(G.ball, { x: 1, y: .5, z: 1 }); for (let i = 0; i < 10; i++) G.flight.step(DT); assert.equal(G.ball.own, null); } const G = empty(); put(G.p[6], 1, 1); Object.assign(G.ball, { x: 1, y: 4, z: 1, vy: 1 }); G.flight.step(DT); assert.equal(G.ball.own, null); });
  test('a jumper reaches higher', () => { const f = act => { const G = empty(); put(G.p[6], 1, 1, { act }); Object.assign(G.ball, { x: 1, y: 2.6, z: 1, vy: 0 }); G.flight.step(DT); return G.ball.own; }; assert.equal(f(null), null); assert.ok(f({ name: 'block', t: .47 })); });
  test('the better rebounder wins a tie', () => { const G = empty(), a = put(G.p[1], 1.3, 5), b = put(G.p[6], .7, 5); a.a = { ...a.a, reb: 95 }; b.a = { ...b.a, reb: 40 }; Object.assign(G.ball, { x: 1, y: 2, z: 5, vy: -1, shot: { by: G.p[0], team: 0, pts: 2, done: true } }); G.flight.step(DT); assert.equal(G.ball.own, a); });
  test('the computer jumps for a high one', () => { const G = empty(), q = put(G.p[6], .3, HOOP - 2, { jc: 0 }); Object.assign(G.ball, { x: 0, y: 3.2, z: HOOP - 2, vy: -1, t: 1, shot: { by: G.p[0], team: 0, pts: 2 } }); G.rnd = () => 0; G.ai.think(q, DT, false); assert.equal(q.act && q.act.name, 'block'); });
  test('the shooter has to wait for his own miss', () => { const f = t => { const G = empty(), p = put(G.p[0], 1, 5); Object.assign(G.ball, { x: 1, y: 2, z: 5, vy: -1, t, shot: { by: p, team: 0, pts: 2, done: true } }); G.flight.step(DT); return G.ball.own; }; assert.equal(f(.3), null); assert.ok(f(.8)); });
  test('land predicts where the ball actually comes down', () => {
    const G = empty(); Object.assign(G.ball, { x: 0, y: 2.6, z: 6, vx: 1.2, vy: 6, vz: 1.5 }); const l = { ...G.ai.land() }; fly(G, G => G.ball.y < 2.25 && G.ball.vy < 0, 3); assert.ok(Math.hypot(G.ball.x - l.x, G.ball.z - l.z) < .1); assert.ok(l.t > 1 && l.t < 1.4);
    assert.equal(names(G).length, 0, 'predicting makes no sound');
  });
});

describe('steals', () => {
  const go = (roll, set = () => { }, o = {}) => { const G = holder('drib', o), h = G.p[0], p = put(G.p[5], 0, 3); G.ball.y = 1; G.defense.noSteal = 0; set(G, h, p); G.rnd = rolls(roll, .99); G.defense.steal(p); return [G, h, p]; };
  test('a clean steal knows who did it', () => { const [G, h, p] = go([0]); assert.equal(p.st.stl, 1); assert.equal(G.ball.st, 'free'); assert.equal(G.ball.own, null); assert.ok(h.stun > 0); assert.deepEqual(events(G, 'steal'), [{ n: 'steal', by: 5 }]); G.rnd = () => .5; fly(G, G => G.ball.own === p, 1); assert.equal(G.poss, 1); });
  test('a miss leaves him off balance and may be a foul', () => { let [G, , p] = go([.99, .99]); assert.ok(p.stun >= .4); assert.equal(p.st.pf, 0); [G, , p] = go([.99, 0]); assert.equal(p.st.pf, 1); assert.equal(G.phase, 'dead'); assert.equal(G.next.t, 0); });
  test('each miss makes the next one less likely, and likelier to be a foul, until he has waited', () => { const [G, h, p] = go([.99, .99]), odds = n => { p.missed = n; return G.defense.stealOdds(p, h); }; assert.equal(p.missed, 1); assert.ok(odds(1) < odds(0) * .5 && odds(2) < odds(1) * .5); const fouls = n => { let k = 0; for (let i = 0; i < 100; i++) k += go([.99, (i + .5) / 100], (G, h, p) => { p.missed = n; })[2].st.pf; return k; }; assert.ok(fouls(2) > fouls(0) * 1.8); p.missed = 1; p.stun = 0; run(G, 5.1); assert.equal(p.missed, 0); });
  test('the user is no better at it than the computer', () => { const odds = user => { const G = empty({ user }), h = put(G.p[5], 0, 0), p = put(G.p[0], 0, .9); G.ctrl = p; G.poss = 1; G.give(h, 'drib'); G.ball.y = 1; return G.defense.stealOdds(p, h); }; assert.equal(odds(true), odds(false)); });
  test('is impossible just after a change of possession, or when play is stopped', () => { assert.equal(go([0], G => { G.defense.noSteal = .5; })[2].st.stl, 0); assert.equal(go([0], G => { G.phase = 'inb'; })[2].st.stl, 0); });
  test('from too far away it only costs balance', () => { const [, , p] = go([0], (G, h, p) => { p.z = 3.9; }); assert.equal(p.st.stl, 0); assert.ok(p.stun > 0); });
  test('nobody strips a shot on the way up', () => assert.equal(go([0], G => { G.ball.st = 'act'; })[2].st.stl, 0));
  const chance = set => { let n = 0; for (let i = 0; i < 200; i++) n += go([(i + .5) / 200], set)[2].st.stl; return n / 200; };
  test('a crossover exposes the ball; spinning, stepping back and holding it protect it', () => { const c = chance(); assert.ok(c > .1 && c < .3, String(c)); assert.ok(chance((G, h) => { h.cr = {}; }) > c); assert.ok(chance((G, h) => { h.sp = {}; }) < c); assert.ok(chance((G, h) => { h.bk = {}; }) < c); assert.ok(chance(G => { G.ball.st = 'hold'; }) < c); });
  test('good hands help on both sides', () => { const c = chance(); assert.ok(chance((G, h, p) => { p.a = { ...p.a, def: 99 }; }) > c); assert.ok(chance((G, h) => { h.a = { ...h.a, han: 50 }; }) > c); });
  test('reaching has a cooldown', () => { const G = holder(), p = G.p[5]; G.defense.reach(p); const e = p.en; assert.ok(p.rt > 0); G.defense.reach(p); assert.equal(p.en, e); });
});

describe('out of bounds', () => {
  test('the team that did not touch it last gets it', () => { for (const last of [0, 1]) { const G = empty(); Object.assign(G.ball, { x: 7.9, y: .12, z: 3, last }); G.flight.step(DT); assert.equal(G.phase, 'dead'); assert.equal(G.next.t, 1 - last); assert.equal(G.next.s.k, 'side'); } });
  test('a ball in the air over the line is still in play', () => { const G = empty(); Object.assign(G.ball, { x: 7.9, y: 2, z: 3, last: 0 }); G.flight.step(DT); assert.equal(G.phase, 'live'); });
  test('far enough out it is dead at any height', () => { const G = empty(); Object.assign(G.ball, { x: 10.4, y: 3, z: 3, vx: 5, last: 0 }); G.flight.step(DT); assert.equal(G.phase, 'dead'); assert.ok(G.ball.vx < 0); });
  test('the user can dribble it out; computer players are kept in', () => {
    const G = empty({ user: true }), p = put(G.p[0], 7.5, 0); G.poss = 0; G.give(p, 'drib'); G.controls.stick = { x: 1, z: 0, sprint: true }; until(G, G => G.phase === 'dead', 2); assert.equal(G.next.t, 1); assert.equal(G.msg.txt, 'Out of bounds');
    const H = empty(), q = put(H.p[1], 7.5, 0, { vx: 8 }); H.movement.step(q, DT); assert.ok(q.x <= CT.X);
  });
  // team 0 has it, p at (x, z)
  const at = (x, z, st = 'drib', o = {}) => { const G = empty(o), p = put(G.p[0], x, z); G.phase = 'live'; G.poss = 0; G.give(p, st); return [G, p]; };
  test('a foot on any of the four lines is enough, dribbling or holding it', () => { for (const st of ['drib', 'hold']) for (const [x, z] of [[CT.X - .1, 2], [.1 - CT.X, 2], [3, CT.Z - .1], [3, .1 - CT.Z]]) { const [G, p] = at(x, z, st); G.movement.step(p, DT); assert.equal(G.phase, 'dead', `${st} ${x} ${z}`); assert.equal(G.next.t, 1); assert.equal(events(G, 'whistle').length, 1); } });
  test('so is catching it there, also for the man who has just thrown it in', () => { const [G, p] = at(CT.X + .3, 2, 'hold'); p.ob = true; G.movement.step(p, DT); assert.equal(G.phase, 'dead'); });
  test('inside the lines, without the ball or in the air it is nothing', () => {
    const [G, p] = at(CT.X - .4, 2); G.movement.step(p, DT); assert.equal(G.phase, 'live'); const [H] = at(0, 2), q = put(H.p[1], CT.X, 2); H.movement.step(q, DT); assert.equal(H.phase, 'live');
    const [J, s] = at(CT.X - .3, 2, 'hold'); J.shooting.shoot(s); assert.equal(s.act.name, 'shot'); s.act.t = .7; s.x = CT.X; J.movement.sideline(s, true); assert.equal(J.phase, 'live'); s.act.t = 0; J.movement.sideline(s, true); assert.equal(J.phase, 'dead');
  });
  test('the user can run along the line, let go of the stick or step back without going over it', () => {
    for (const stick of [{ x: .35, z: -.9 }, { x: 0, z: 0 }]) { const [G, p] = at(CT.X - 1, 6, 'drib', { user: true }); p.vx = 5; G.controls.stick = { ...stick, sprint: true }; for (let i = 0; i < 60; i++) { G.step(DT); assert.equal(G.phase, 'live'); } }
    const [G, p] = at(CT.X - .8, HOOP, 'drib', { user: true }); G.moves.stepback(p); assert.ok(p.bk); run(G, .6); assert.equal(G.phase, 'live');
  });
  test('without the ball everybody pulls up before the line, and walks back if he was carried over it', () => {
    for (const user of [true, false]) { const G = empty({ user }), p = put(G.p[0], 5, 0, { vx: 7 }); G.phase = 'live'; G.ctrl = p; G.controls.stick = { x: 1, z: 0, sprint: true }; const { think } = G.ai; if (!user) G.ai.think = q => q === p ? { x: 1, z: 0, sprint: true, face: null } : think.call(G.ai, q, DT); for (let i = 0; i < 90; i++) { G.movement.step(p, DT); assert.ok(p.x <= CT.X - EDGE.stay + 1e-9, `${p.x}`); } assert.ok(p.x > CT.X - EDGE.stay - .2, `${p.x}`); }
    const G = empty(), p = put(G.p[1], 2, CT.Z + .4); let z = p.z; G.phase = 'live'; for (let i = 0; i < 60; i++) { G.movement.step(p, DT); assert.ok(p.z <= z + 1e-9 && z - p.z < .15, 'he walks'); z = p.z; } assert.ok(z < CT.Z - .3, `${z}`);
  });
  test('the computer hardly ever does it in a game', () => { const G = game({ seed: 4, len: 720 }); let out = 0; for (let i = 0; i < 30 / DT; i++) { G.step(DT); G.ev.length = 0; if (G.phase === 'live') for (const p of G.p) if (!p.act && !p.ob && (Math.abs(p.x) > CT.X - EDGE.foot || Math.abs(p.z) > CT.Z - EDGE.foot)) out++; } assert.ok(out < 30, `${out} steps`); assert.ok(G.log.list.filter(l => /steps out/.test(l.txt)).length < 2); });
});

describe('throw-ins', () => {
  test('after a basket the other team carries it out and plays on', () => {
    const G = empty(); put(G.p[7], 1, HOOP - 1); Object.assign(G.ball, { x: 0, y: 3.2, z: HOOP, vy: -3, t: 1, shot: { by: G.p[0], pts: 2, team: 0, d: 5 } }); until(G, G => G.phase === 'inb', 5); const p = G.inbounds.cur.p; assert.equal(p.team, 1); assert.equal(G.inbounds.cur.ready, false); until(G, G => G.inbounds.cur.ready, 5); assert.ok(p.z > CT.Z); until(G, G => G.phase === 'live', 6); assert.equal(G.poss, 1); assert.notEqual(G.ball.own, p);
  });
  test('your own man is left for you to fetch the ball with', () => { const G = empty({ user: true }), p = put(G.p[0], 0, 5); G.ctrl = p; G.phase = 'made'; G.poss = 0; Object.assign(G.ball, { x: 0, y: .5, z: 5 }); G.flight.step(DT); assert.equal(G.ball.own, null); put(G.p[1], .2, 5); G.flight.step(DT); assert.equal(G.ball.own, G.p[1]); assert.equal(G.inbounds.cur.p, G.p[1]); });
  test('the scoring team may not touch it', () => { const G = empty(); put(G.p[5], 0, 5); G.phase = 'made'; G.poss = 0; Object.assign(G.ball, { x: 0, y: .5, z: 5 }); G.flight.step(DT); assert.equal(G.ball.own, null); });
  test('if you fetch it, you play the point guard once he takes it out', () => { const G = empty({ user: true }); G.ctrl = G.p[3]; G.inbounds.start(G.p[3]); assert.equal(G.ctrl, G.p[0]); G.ctrl = G.p[0]; G.inbounds.start(G.p[0]); assert.equal(G.ctrl, G.p[1]); });
  test('your side waits for you before it throws in', () => { const wait = user => { const G = game({ user }); G.inbounds.setup(0, G.inbounds.spot(8, 0)); until(G, () => G.p[2].act, 6); return G.t; }; assert.ok(wait(false) < 1.5); assert.ok(wait(true) >= 1.9); });
  test('if nobody picks the ball up play restarts anyway', () => { const G = empty(); G.phase = 'made'; G.poss = 1; G.pt = 5; G.step(DT); assert.equal(G.phase, 'inb'); assert.equal(G.inbounds.cur.p.team, 1); });
  test('five seconds without a pass is a violation', () => { const G = game(); G.inbounds.setup(0, G.inbounds.spot(8, 0)); G.inbounds.cur.t = 5; G.inbounds.cur.n = 9; G.inbounds.step(G.p[2], DT); assert.equal(G.phase, 'dead'); assert.equal(G.msg.txt, '5 second violation'); assert.equal(G.next.t, 1); });
  test('team-mates get open inside the lines', () => { const G = game(); for (const s of [[8, 0], [-8, 12], [2, 14.6], [-3, -14.6]]) for (const t of [0, 1]) { G.inbounds.setup(t, G.inbounds.spot(...s)); for (const p of G.team(t)) if (p !== G.inbounds.cur.p) { const [x, z] = G.inbounds.target(p); assert.ok(Math.abs(x) <= 7 && Math.abs(z) <= 13.4); } } });
  test('the user calls for it by pressing pass, or by choosing the man', () => {
    const G = game({ user: true }); G.inbounds.setup(0, G.inbounds.spot(8, 0)); G.controls.press('pass'); assert.equal(G.inbounds.cur.call, true); G.step(DT); assert.equal(G.p[2].act.to, G.ctrl);
    const H = game({ user: true }); H.inbounds.setup(0, H.inbounds.spot(8, 0)); H.controls.tapPass(H.p[3]); H.step(DT); assert.equal(H.p[2].act.to, H.p[3]);
  });
});

describe('holding the ball while play is stopped', () => {
  test('both hands stay on it after a whistle, on the way to a throw-in and before a free throw', () => {
    const seen = {};
    for (let seed = 22; seed < 24 || seed < 32 && Object.keys(seen).length < 3; seed++) { // two games, and more if one of the three moments hasn't come up yet
      const G = game({ seed, len: 60 }); let who = null, since = 0;
      for (let i = 0; !G.over && i < 300 / DT; i++) {
        G.step(DT); G.ev.length = 0; const b = G.ball, p = b.own; if (p !== who || b.st !== 'hold') { who = p; since = 0; } since += DT; /* since: how long he has held it, not dribbled it */ if (!p || b.st !== 'hold' || p.act || since < .6 || p.A.play) continue;
        const at = G.phase === 'ft' ? 'free throw' : p.A.ctx === 'carry' || p.A.ctx === 'dead' ? p.A.ctx : null; if (!at) continue; seen[at] = true;
        for (const n of ['L Hand', 'R Hand']) { const h = p.rig.bone(n, [0, 0, 0]), q = b.drawn || [b.x, b.y, b.z], d = Math.hypot(...h.map((v, k) => v - q[k])); assert.ok(d < .19, `${at}: ${p.name}'s ${n} is ${d.toFixed(2)} m from the middle of the ball at ${G.t.toFixed(1)} s`); }
      }
    }
    assert.deepEqual(Object.keys(seen).sort(), ['carry', 'dead', 'free throw']);
  });
  test('and at the line with nobody else around, after a technical or flagrant foul', () => {
    let held = 0;
    for (let seed = 1; seed <= 6; seed++) for (const user of [false, true]) {
      const G = game({ seed, len: 600 }), p = G.p[seed % 5]; for (let i = 0; i < 30; i++) G.step(DT); if (user) G.mine = q => q === p;
      G.freeThrows.setup({ p, n: 2, then: { t: 0, s: { x: 7, z: 0 } } }); const f = G.freeThrows.cur;
      for (let i = 0; i < 6 / DT && G.freeThrows.cur === f; i++) {
        G.step(DT); G.ev.length = 0; const b = G.ball; if (b.own !== p || p.act || f.gone || f.due || f.t < .6 || p.A.play) continue; held++; // gone, due: he is only just catching it
        for (const n of ['L Hand', 'R Hand']) { const h = p.rig.bone(n, [0, 0, 0]), q = b.drawn || [b.x, b.y, b.z], d = Math.hypot(...h.map((v, k) => v - q[k])); assert.ok(d < .19, `${user ? 'user, ' : ''}seed ${seed}: his ${n} is ${d.toFixed(2)} m from the middle of the ball`); }
      }
    }
    assert.ok(held > 1000, `${held} frames with the ball in his hands`);
  });
});
