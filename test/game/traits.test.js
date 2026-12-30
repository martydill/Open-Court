// Badges and leanings, and hot and cold hands.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { TEAMS } from '../../src/game/league.js';
import { BADGES, LEANINGS, MOST, badges, leanings, traits, described, own } from '../../src/game/traits.js';
import { HOT } from '../../src/game/heat.js';
import { MOVES } from '../../src/animation/moves.js';
import { dice } from '../../src/math.js';
import { game, empty, put, run, until, events, DT, HOOP } from '../helpers.js';

const everyone = TEAMS.flatMap(t => t.roster), man = (a = {}, more = {}) => ({ ...everyone[0], ...more, a: { ...everyone[0].a, ...a } }), with1 = (p, has = {}, leans = {}) => Object.assign(p, { has, leans: { three: 0, drive: 0, post: 0, step: 0, ...leans } });

describe('badges', () => {
  test('are always the same for the same man, whatever his key', () => { for (const p of everyone.slice(0, 40)) { assert.deepEqual(badges({ ...p, key: 'L9', id: 900 }), badges(p)); assert.deepEqual(leanings({ ...p, key: 'L9' }), leanings(p)); } });
  test('each is somebody’s, and none is everybody’s', () => { for (const k in BADGES) { const n = everyone.filter(p => badges(p).includes(k)).length; assert.ok(n >= 5 && n <= 45, `${k}: ${n}`); } });
  test('good players have more of them, and nobody has too many', () => { const mean = l => l.reduce((a, p) => a + badges(p).length, 0) / l.length; assert.ok(mean(everyone.filter(p => p.ovr >= 85)) > mean(everyone.filter(p => p.ovr < 78)) + 1); assert.ok(everyone.every(p => badges(p).length <= MOST)); });
  test('come and go with the rating behind them', () => { assert.ok(badges(man({ three: 97 })).includes('deadeye')); assert.ok(!badges(man({ three: 80 })).includes('deadeye')); });
  test('go by his real ratings when tonight’s are others', () => { const p = man({ three: 97 }); assert.ok(traits({ ...p, a: { ...p.a, three: 60 }, base: p.a }).has.deadeye); });
  test('a substitute brings his own', () => { const G = game(), sub = G.bench.pool[0][5]; G.bench.bring(G.p[0], sub); assert.deepEqual(G.p[0].has, traits(sub).has); });
  test('everything has a name and a meaning', () => { for (const p of everyone) for (const [name, what] of described(p)) assert.ok(name && what); });
});

describe('leanings', () => {
  test('stay between -1 and 1 and go both ways', () => { for (const k in LEANINGS) { const v = everyone.map(p => leanings(p)[k]); assert.ok(Math.min(...v) >= -1 && Math.max(...v) <= 1); assert.ok(v.some(x => x > .5) && v.some(x => x < 0), k); } });
  test('nobody is fond of what he can’t do', () => { for (const p of everyone) { const l = leanings(p); if (p.a.three < 66) assert.ok(l.three <= 0); if (p.pos < 2) assert.ok(l.post <= 0); } });
  test('two men with the same ratings lean different ways', () => { const a = man({}, { first: 'Abel', name: 'Teague' }), v = everyone.map(p => leanings({ ...a, first: p.first, name: p.name }).drive); assert.ok(Math.max(...v) - Math.min(...v) > .8); });
  test('those that were set stay as they were set, whatever his name and ratings', () => {
    const lean = { three: 100, post: 0, drive: 50 }; for (const p of everyone.slice(0, 40)) { const l = leanings({ ...p, lean }); assert.equal(l.three, 1); assert.equal(l.post, -1); assert.equal(l.drive, 0); assert.equal(l.step, leanings(p).step); }
    const p = man({}, { lean: { three: 90 } }); assert.ok(Math.abs(traits({ ...p, a: { ...p.a, three: 40 }, base: p.a }).leans.three - .8) < 1e-9); assert.ok(described(p).some(d => d[0] === 'Lets it fly'));
  });
  test('a man’s own number is spread evenly round 0', () => { const v = everyone.map(p => own(p, 3)); assert.ok(Math.abs(v.reduce((a, b) => a + b) / v.length) < .1); });
  test('a man who loves threes thinks more of one, and less of a two', () => {
    const at = (d, three) => { const G = empty(), p = with1(put(G.p[0], 0, HOOP - d), {}, { three }); return G.offense.worth(p, 3, G.tactics.plan(0)); }; assert.ok(at(7.5, .8) > at(7.5, 0)); assert.ok(at(7.5, 0) > at(7.5, -.8)); assert.ok(at(5, .8) < at(5, -.8));
  });
  test('a man who makes his own shot fades away more', () => { const c = { con: .5, back: 0, mid: 80 }; assert.ok(MOVES.fade.odds({ ...c, fond: .8 }) > MOVES.fade.odds(c)); });
  test('a man who attacks the rim goes at a gap more often', () => {
    const goes = drive => { const G = empty(), p = with1(put(G.p[0], 0, HOOP - 8.2), {}, { drive }), r = dice(7); p.a = { ...p.a, three: 30, mid: 30 }; G.give(p, 'hold'); G.ball.st = 'drib'; G.sc = 14; G.rnd = r; let n = 0; for (let i = 0; i < 4000; i++) { p.drv = 0; p.act = null; p.holdT = .5; G.offense.decide(p, 4); if (p.drv > 0) n++; } return n; };
    const lots = goes(1), some = goes(0), few = goes(-1); assert.ok(lots > some * 1.3 && some > few * 1.3 && few > 0, `${lots}, ${some}, ${few}`);
  });
});

describe('what the badges do', () => {
  const odds = (d, con, has, layup) => { const G = empty(), p = with1(put(G.p[0], 0, HOOP - d), has); return G.shooting.odds(p, p.x, p.z, con, layup, true); };
  test('a contest bothers them less, and an open shot is the same', () => { for (const [k, d, layup] of [['deadeye', 7.5, false], ['maker', 5, false], ['acrobat', 1.5, true]]) { assert.ok(odds(d, .6, { [k]: true }, layup) > odds(d, .6, {}, layup), k); assert.equal(odds(d, 0, { [k]: true }, layup), odds(d, 0, {}, layup), k); } });
  test('a deadeye shoots from deeper', () => assert.ok(odds(9, 0, { deadeye: true }) > odds(9, 0, {})));
  test('a pickpocket steals more', () => { const chance = has => { const G = empty(), h = put(G.p[0], 0, 0), e = with1(put(G.p[5], 0, 1), has); G.give(h, 'hold'); return G.defense.stealOdds(e, h); }; assert.ok(chance({ pickpocket: true }) > chance({})); });
  // the dice give .5 more than the plain chance and less than the badge's
  test('a needle threader’s pass gets past a hand that would have had it', () => {
    const taken = (has, r) => { const G = empty(), a = with1(put(G.p[0], 0, 0), has), q = put(G.p[1], 0, 8); with1(put(G.p[5], 0, 4)); G.rnd = () => r; const b = G.ball; Object.assign(b, { x: 0, y: 1.2, z: 4, st: 'pass' }); return G.flight.intercepted(b, { from: a, to: q, t: .3, tried: new Set() }); };
    const r = [...Array(100).keys()].map(i => i / 100).filter(r => taken({}, r)); assert.ok(r.length > 5); assert.ok(r.filter(x => taken({ threader: true }, x)).length < r.length * .75);
  });
  test('an ankle breaker fools more men', () => { const G = empty(), p = with1(G.p[0], { ankles: true }); assert.ok(G.moves.guile(p) > p.a.han); });
});

describe('hot and cold hands', () => {
  test('neither a badge nor a hot hand is counted on when he decides', () => { const G = empty(), p = with1(put(G.p[0], 0, HOOP - 7.5)), at = () => G.offense.worth(p, 1, G.tactics.plan(0)), was = at(); p.has = { deadeye: true, maker: true }; G.heat.by[p.key] = 1; assert.equal(at(), was); });
  const three = { pts: 3, d: 7.5 }, G0 = () => empty();
  test('three threes in a row make a man hot, and say so once', () => { const G = G0(), p = G.p[0]; for (let i = 0; i < 4; i++) G.heat.made(p, three); assert.ok(G.heat.of(p) >= HOT); assert.equal(events(G, 'hot').length, 1); assert.equal(events(G, 'hot')[0].i, 0); });
  test('a miss cools him at once', () => { const G = G0(), p = G.p[0]; for (let i = 0; i < 3; i++) G.heat.made(p, three); G.heat.missed(p, three); assert.ok(G.heat.of(p) < HOT / 2); });
  test('missing makes him cold, and one basket ends that', () => { const G = G0(), p = G.p[0]; for (let i = 0; i < 5; i++) G.heat.missed(p, three); assert.ok(G.heat.of(p) <= -HOT); G.heat.made(p, three); assert.ok(G.heat.of(p) > 0); });
  test('it moves his jump shot a little, and his layups not at all', () => {
    const G = G0(), p = with1(put(G.p[0], 0, HOOP - 7.5)), at = () => G.shooting.odds(p, p.x, p.z, 0, false, true), rim = () => G.shooting.odds(p, 0, HOOP - 1, 0, true, true), was = at(), lay = rim(); G.heat.by[p.key] = 1; assert.ok(at() > was * 1.05 && at() < was * 1.1); assert.equal(rim(), lay); G.heat.by[p.key] = -1; assert.ok(at() < was && at() > was * .92);
  });
  test('it fades with time, and a break takes half', () => { const G = game({ seed: 4 }), p = G.p[0]; G.heat.by.somebody = 1; run(G, 5); assert.ok(G.heat.by.somebody < 1 && G.heat.by.somebody > .9); const v = G.heat.by.somebody; G.heat.cool(); assert.equal(G.heat.by.somebody, v / 2); assert.ok(p); });
  test('it stays with the man who sits down', () => { const G = game(), p = G.p[0], { key } = p; G.heat.made(p, three); G.bench.bring(p, G.bench.pool[0][5]); assert.equal(G.heat.of(p), 0); assert.ok(G.heat.by[key] > 0); });
  test('every shot in a game counts once', () => {
    const G = game({ seed: 6, len: 120 }), n = { made: 0, missed: 0 }; G.unseen = true; for (const k in n) { const f = G.heat[k]; G.heat[k] = function (...a) { n[k]++; return f.apply(this, a); }; } let given = 0; until(G, () => G.over, 600, () => { given += events(G, 'goaltend').filter(e => !e.off).length; G.ev.length = 0; });
    const box = Object.values(G.bench.box), made = box.reduce((a, q) => a + q.fgm, 0), shots = box.reduce((a, q) => a + q.fga, 0); assert.ok(Math.abs(n.made + given - made) <= 1, `${n.made} of ${made}`); assert.ok(Math.abs(n.missed - (shots - made)) <= 2, `${n.missed} of ${shots - made}`);
  });
  test('a shot nobody took is nobody’s', () => { const G = G0(); G.ball.shot = { by: null, pts: 2, d: 5, done: true }; G.heat.step(DT); assert.deepEqual(G.heat.by, {}); });
  test('practice leaves it alone', () => { const G = game({ solo: true, user: true }); G.ball.shot = { by: G.p[0], pts: 2, d: 5 }; G.heat.step(DT); assert.equal(G.heat.last, null); });
});
