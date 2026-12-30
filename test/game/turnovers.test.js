// What counts as a turnover, and against whom.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { game, empty, put, run, until, DT } from '../helpers.js';

// p has the ball in front of the hoop he attacks, with nobody near
const holder = (o = {}) => { const G = empty(o), p = put(G.p[0], 0, 2); G.phase = 'live'; G.poss = 0; G.give(p, 'hold'); G.ev.length = 0; return G; };
const lost = G => Object.fromEntries(Object.values(G.bench.box).filter(l => l.tov).map(l => [l.pl.key, l.tov])), by = (G, p, n = 1) => assert.deepEqual(lost(G), { [p.key]: n }), none = G => assert.deepEqual(lost(G), {});

describe('losing the ball', () => {
  test('to a steal counts once the other team has it', () => { const G = holder(); G.defense.strip(G.p[5], G.p[0]); none(G); G.give(G.p[6]); by(G, G.p[0]); });
  test('but not when a teammate picks it up again', () => { const G = holder(); G.defense.strip(G.p[5], G.p[0]); G.give(G.p[1]); none(G); });
  test('on a pass counts against whoever threw it', () => { const G = holder(); G.give(G.p[1]); Object.assign(G.ball, { st: 'pass', own: null }); G.give(G.p[7]); by(G, G.p[1]); });
  test('goes on his line even if he has sat down since', () => { const G = holder(), { key } = G.p[0]; G.ball.own = null; G.ball.st = 'free'; G.bench.bring(G.p[0], G.bench.pool[0][6]); G.give(G.p[5]); assert.deepEqual(lost(G), { [key]: 1 }); });
  test('straight back again is one for each side', () => { const G = holder(); G.give(G.p[5]); G.give(G.p[1]); assert.deepEqual(lost(G), { [G.p[0].key]: 1, [G.p[5].key]: 1 }); });
});
describe('a whistle', () => {
  test('that gives the ball away counts', () => { for (const call of ['Out of bounds', 'Shot clock violation', 'Over and back']) { const G = holder(); G.dead(call, 1); by(G, G.p[0]); until(G, () => G.phase === 'inb', 5); by(G, G.p[0]); } });
  test('that leaves it where it was doesn’t', () => { const G = holder(); G.dead('Out of bounds', 0); none(G); const H = holder(); H.fouls.reachIn(H.p[5], H.p[0]); none(H); });
  test('for an offensive foul counts against the man who ran him over', () => { const G = holder(); G.fouls.offensive(G.p[0], G.p[5]); by(G, G.p[0]); });
  test('for three seconds counts against whoever stood there', () => { const G = holder(); G.halfcourt.front = true; put(G.p[3], 0, 12); G.p[3].lane = 5; G.halfcourt.team = 0; G.lane.step(DT); by(G, G.p[3]); });
  test('for a throw-in that takes too long counts too', () => { const G = game(); G.inbounds.setup(0, G.inbounds.spot(8, 0)); const { p } = G.inbounds.cur; G.dead('5 second violation', 1); by(G, p); });
});
describe('nothing is lost', () => {
  test('by a shot, whoever gets the rebound', () => { const G = holder(); G.chart.take(G.p[0], 0, 2, 2); G.ball.own = null; G.give(G.p[5]); none(G); });
  test('when time runs out', () => { for (const per of [1, 4]) { const G = holder(); G.per = per; G.clock = G.after; G.score = [3, 3]; G.finish(); run(G, 4); none(G); } });
  test('at the free-throw line, or when the other side shoots a technical', () => { const G = holder(); G.misconduct.camping(G.p[0]); assert.equal(G.next.ft.p.team, 1); until(G, () => G.phase === 'ft', 5); until(G, () => G.phase === 'inb', 15); none(G); });
  test('in a timeout', () => { const G = holder(); G.coaching.timeout(0); until(G, () => G.phase === 'inb', 10); none(G); });
});
test('in a whole game nobody steals more than the others lose, but for a ball they get back, and ten men share the clock', () => {
  const G = game({ seed: 13, len: 60 }), { strip } = G.defense, { give } = G; G.unseen = true; let back = 0, from = null; G.defense.strip = (p, h) => { strip.call(G.defense, p, h); from = h.team; }; G.give = (p, m) => { if (from === p.team) back++; from = null; give.call(G, p, m); };
  for (let i = 0; i < 60 * 600 && !G.over; i++) { G.step(DT); G.ev.length = 0; } const l = Object.values(G.bench.box), sum = k => l.reduce((a, q) => a + q[k], 0); assert.ok(G.over); assert.ok(sum('tov') > 0); assert.ok(sum('stl') - back <= sum('tov'), `${sum('stl')} steals, ${back} got back, ${sum('tov')} turnovers`);
  const all = Object.values(G.bench.time).reduce((a, b) => a + b, 0), clock = 60 + (G.per - G.quarters) * 60; assert.ok(Math.abs(all - 10 * clock) < 1e-6, `${all} for ${clock}`);
});
test('the fifth foul of a quarter gives free throws, and in the last stretch the second', () => {
  const G = empty({ len: 720 }); G.per = 1; for (let i = 0; i < 3; i++) G.fouls.charge(G.p[5]); assert.equal(G.fouls.count(1), 3); assert.equal(G.fouls.bonus(1), false); G.fouls.charge(G.p[6]); assert.equal(G.fouls.bonus(1), true); assert.equal(G.fouls.bonus(0), false); G.per = 2; assert.equal(G.fouls.count(1), 0); assert.equal(G.fouls.bonus(1), false);
  G.clock = 5; assert.ok(G.tactics.late); G.fouls.charge(G.p[0]); assert.equal(G.fouls.count(0), 1); assert.equal(G.fouls.bonus(0), true);
});
