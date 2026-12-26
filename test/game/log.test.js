// The play-by-play: what a game writes down while it is played.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { game, empty, put, run, until, DT, CT, HOOP } from '../helpers.js';
import { REPLAYS } from '../replay.js';
import { shotName, periodName } from '../../src/game/log.js';
const lines = G => G.log.list.map(l => l.txt), last = G => G.log.list.at(-1), whole = o => { const G = game(o); for (let i = 0; i < 60 * 900 && !G.over; i++) { G.step(DT); G.ev.length = 0; } assert.ok(G.over); return G; };
// what the lines add up to, by the names in the box score
function added(G) { const n = re => G.log.list.filter(l => re.test(l.txt)).length; return { fgm: n(/ (makes|is given) an? /), fga: n(/ (makes|misses|is given) an? | blocks /), ftm: n(/ makes free throw/), fta: n(/free throw|10 second violation/), reb: n(/ rebound$/), ast: n(/ assists\)$/), stl: n(/ steals the ball/), blk: n(/ blocks /), pf: n(/ foul(, and he is out)?\)$/) }; }
const boxed = G => { const sum = {}; for (const k of ['fgm', 'fga', 'ftm', 'fta', 'reb', 'ast', 'stl', 'blk', 'pf']) sum[k] = Object.values(G.bench.box).reduce((n, l) => n + l[k], 0); return sum; };

describe('a whole game', () => {
  for (const o of [REPLAYS.overtime.opts, { seed: 4, len: 240, tip: true, dq: 6 }]) test(`of ${o.len} seconds says the same as the box score and the scoreboard`, () => {
    const G = whole(o), l = G.log.list; assert.deepEqual(added(G), boxed(G)); assert.match(l[0].txt, /wins the tip/); assert.deepEqual([last(G).txt, last(G).score, last(G).end], ['Final', G.score, true]);
    let per = 1, clock = Infinity, was = [0, 0]; for (const x of l) { assert.ok(!/undefined|null|NaN/.test(x.txt), x.txt); if (x.per !== per) { assert.equal(x.per, per + 1); per = x.per; clock = Infinity; } assert.ok(x.clock <= clock + 1e-9 && x.clock >= 0, `${x.txt} at ${x.clock}`); clock = x.clock; if (!x.score) continue; const up = x.score.map((v, i) => v - was[i]); assert.ok(x.end ? up[0] === 0 && up[1] === 0 : up[x.team] > 0 && up[x.team] < 4 && up[1 - x.team] === 0, x.txt); was = x.score; }
    assert.equal(l.filter(x => x.end).length, G.per);
  });
  test('that goes to overtime says so', () => { const G = whole(REPLAYS.overtime.opts); assert.ok(G.per > 2); assert.deepEqual(G.log.list.filter(l => l.end).map(l => l.txt).slice(0, 2), ['End of the 1st half', 'End of regulation']); });
  test('practice writes nothing', () => { const G = game({ solo: true, user: true }); run(G, 1); G.log.write(0, 'x'); assert.deepEqual(G.log.list, []); });
});

describe('a shot', () => {
  const up = (G, more = {}) => { const p = G.p[0], s = { by: p, line: p.st, mark: G.chart.take(p, 0, HOOP - 8, 3), pts: 3, team: 0, d: 8, ...more }; G.phase = 'live'; G.ball.shot = s; G.log.step(); return [p, s]; };
  test('is written down once it has gone in, with the pass and the score', () => { const G = empty(), [p, s] = up(G); assert.deepEqual(lines(G), []); G.passing.last = { from: G.p[1], to: p, t: G.t }; G.scoring.fieldGoal(0, s); assert.deepEqual(lines(G), [`${p.name} makes a 26 ft three-pointer (${G.p[1].name} assists)`]); assert.deepEqual(last(G).score, [3, 0]); G.log.step(); assert.equal(G.log.list.length, 1); });
  test('or once it is over, and before the rebound', () => { const G = empty(), [p, s] = up(G), q = G.p[6]; G.flight.pickUp(G.ball, q); G.log.step(); assert.deepEqual(lines(G), [`${p.name} misses a 26 ft three-pointer`, `${q.name} gets the defensive rebound`]); const H = empty(), [, t] = up(H); t.done = true; H.log.step(); H.log.step(); assert.equal(H.log.list.length, 1); assert.ok(s); });
  test('is still in the air when somebody is sent on, and stays with the man who took it', () => { const G = empty(), [p, s] = up(G), was = p.name, on = G.bench.pool[0][6]; assert.ok(G.bench.bring(p, on)); assert.deepEqual(lines(G), [`${on.name} comes on for ${was}`]); s.done = true; G.log.step(); assert.equal(last(G).txt, `${was} misses a 26 ft three-pointer`); });
  test('on which he was fouled is none if he misses, and one that comes too late never is', () => { for (const more of [{ fouled: true }, { late: true }]) { const G = empty(), [, s] = up(G, more); s.done = true; G.log.step(); assert.deepEqual(lines(G), []); } });
  test('still up when the quarter is over is a miss, once', () => { const G = empty(), [p] = up(G); G.clock = G.after; G.finish(); G.log.step(); G.log.step(); assert.deepEqual(lines(G), [`${p.name} misses a 26 ft three-pointer`, 'End of the 1st quarter']); assert.equal(G.log.list[0].per, 1); });
  test('has a name', () => {
    const at = (o, pts = 2) => ({ x: 0, o, pts }); for (const [s, m, want] of [[{ name: 'shot' }, at(5), '16 ft jump shot'], [{ name: 'layup' }, at(1), 'layup'], [{ name: 'layup', kind: 'euro' }, at(1), 'layup'], [{ name: 'layup', kind: 'float' }, at(3), '10 ft floater'], [{ name: 'shot', kind: 'hook' }, at(2), '7 ft hook shot'], [{ kind: 'tip' }, at(.5), 'tip-in'], [{ dunk: true, name: 'layup' }, at(.5), 'dunk'], [{ dunk: true, from: {} }, at(.5), 'alley-oop dunk'], [{ name: 'shot', kind: 'fade' }, at(8, 3), '26 ft three-pointer'], [{ name: 'shot', kind: 'stepback' }, at(8, 3), '26 ft stepback three'], [{ name: 'shot' }, null, 'jump shot']]) assert.equal(shotName(s, m), want);
    const G = empty(), [p, s] = up(G, { mark: { x: 0, o: 5.5, pts: 2 }, pts: 2 }); s.done = true; G.log.step(); assert.equal(last(G).txt, `${p.name} misses an 18 ft jump shot`);
  });
  test('that is blocked is the blocker’s', () => { const G = empty(), p = put(G.p[0], 0, HOOP - 1), e = put(G.p[9], 0, HOOP - .6); e.act = { name: 'block', t: .4 }; Object.assign(G.ball, { x: 0, z: HOOP - .8 }); G.rnd = () => 0; assert.ok(G.defense.blocks(p, { name: 'layup' }, false)); assert.deepEqual([last(G).team, last(G).txt], [1, `${e.name} blocks a layup by ${p.name}`]); });
  test('from the line says which one it was', () => { const G = empty(), p = G.p[0]; G.fouls.toLine(p, 2, 'Two shots'); until(G, () => G.over || G.log.list.filter(l => /free throw/.test(l.txt)).length > 1, 20); const l = lines(G).filter(t => /free throw/.test(t)); assert.match(l[0], new RegExp(`^${p.name} (makes|misses) free throw 1 of 2$`)); assert.match(l[1], /2 of 2$/); });
});

describe('the whistle', () => {
  test('counts his fouls, and says when that was the last', () => { const G = empty({ dq: 2 }), e = G.p[5], h = G.p[0]; G.poss = 0; G.fouls.reachIn(e, h); assert.equal(last(G).txt, `${e.name} fouls ${h.name} (1st foul)`); assert.deepEqual([last(G).team, last(G).risk, last(G).gone], [1, true, false]); G.fouls.offensive(e, h); assert.equal(last(G).txt, `Offensive foul on ${e.name}, drawn by ${h.name} (2nd foul, and he is out)`); });
  test('for lost balls and broken rules is in there once, with the side it was about', () => {
    const G = empty(); G.phase = 'live'; G.poss = 0; G.halfcourt.call('Over and back'); assert.deepEqual([last(G).team, last(G).txt], [0, 'Over and back']); G.flight.lost({ last: 0 }); assert.deepEqual([last(G).team, last(G).txt], [1, `Out of bounds, ${G.T[1].nick} ball`]); assert.equal(G.log.list.length, 2);
    G.misconduct.camping(G.p[6]); assert.equal(last(G).txt, `Defensive 3 seconds on ${G.p[6].name}`); G.misconduct.techs[G.p[6].key] = 1; G.misconduct.technical(G.p[6], 'Technical foul'); assert.deepEqual(lines(G).slice(-2), ['Technical foul', `${G.p[6].name} is ejected`]);
  });
  test('for goaltending comes after the basket it gives', () => { const G = empty(), p = G.p[1], q = G.p[9]; G.phase = 'live'; G.ball.shot = { by: p, line: p.st, mark: G.chart.take(p, 0, HOOP - 1, 2), name: 'layup', pts: 2, team: 0, d: 1 }; G.log.step(); G.goaltending.call(q); assert.deepEqual(lines(G), [`${p.name} is given a layup`, `Goaltending on ${q.name}`]); });
  test('for goaltending by his own side is a miss', () => { const G = empty(), p = G.p[1], q = G.p[4]; G.phase = 'live'; G.ball.shot = { by: p, line: p.st, mark: G.chart.take(p, 0, HOOP - 1, 2), name: 'layup', pts: 2, team: 0, d: 1 }; G.log.step(); G.goaltending.call(q); assert.deepEqual(lines(G), [`${p.name} misses a layup`, `Offensive goaltending on ${q.name}`]); });
});
test('a man who steps over the line with the ball loses it', () => { const G = empty(), p = put(G.p[0], 0, 0); G.phase = 'live'; G.give(p, 'drib'); p.x = CT.X + .2; G.movement.sideline(p, true); assert.deepEqual([last(G).team, last(G).txt], [0, `${p.name} steps out of bounds`]); assert.equal(G.phase, 'dead'); });
test('a steal names both men', () => { const G = empty(), h = put(G.p[0], 0, 0), e = put(G.p[5], 0, .8); G.phase = 'live'; G.give(h); G.defense.strip(e, h); assert.equal(last(G).txt, `${e.name} steals the ball from ${h.name}`); });
test('a ball that gets away from him is written down too, unless there was a steal or a whistle', () => { const at = () => { const G = empty(), h = put(G.p[0], 0, 0); G.phase = 'live'; G.poss = 0; G.give(h); return G; }, G = at(), n = G.p[0].name; G.ball.own = null; G.give(G.p[1]); assert.deepEqual(lines(G), []); G.give(G.p[5]); assert.deepEqual([last(G).team, last(G).txt], [0, `${G.p[1].name} loses the ball`]); assert.ok(n); const H = at(); H.defense.strip(H.p[5], H.p[0]); H.give(H.p[5]); assert.equal(H.log.list.length, 1); const F = at(); F.fouls.offensive(F.p[0], F.p[5]); assert.equal(F.log.list.length, 1); });
test('periods have names', () => { assert.deepEqual([[1, 4], [2, 4], [3, 4], [4, 4], [5, 4], [6, 4], [1, 2], [3, 2]].map(x => periodName(...x)), ['1st quarter', '2nd quarter', '3rd quarter', '4th quarter', 'Overtime', '2nd overtime', '1st half', 'Overtime']); });
