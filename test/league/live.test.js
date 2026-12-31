// The game on the floor and the league's books.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { squadFor, settle, omens } from '../../src/league/live.js';
import { Night } from '../../src/app/night.js';
import { game, empty, DT } from '../helpers.js';
import { started, sum } from './helpers.js';

const L = started(8); while (!L.today()) L.playDay(); const g = L.today();
const box = (score, more = {}) => { const out = {}; [g.h, g.a].forEach((t, i) => { const p = L.people.get(L.rotation.of(t).five[0]), n = score[i]; out[p.id] = { pts: n, fgm: n / 2, fga: n / 2 + 2, tpm: 0, tpa: 0, ftm: 0, fta: 0, reb: 2, ast: 1, stl: 0, blk: 0, pf: 0, min: 40 }; }); return { score, box: out, len: 300, share: 1, ot: 0, quarters: [], hurt: [], ...more }; };
describe('a short game', () => {
  for (const score of [[20, 14], [9, 22], [15, 14]]) test(`${score.join('-')} becomes a full one with the same winner`, () => { const r = settle(L, g, box(score)); assert.equal(Math.sign(r.score[0] - r.score[1]), Math.sign(score[0] - score[1])); assert.ok(sum(r.score, x => x) > 160); r.box.forEach((b, i) => { assert.equal(sum(b, q => q.pts), r.score[i]); assert.ok(Math.abs(sum(b, q => q.min) - 5 * (48 + 5 * r.ot)) < 1e-6); }); assert.deepEqual(r.live.score, score); });
  test('a rout stays bigger than a close game', () => { const m = s => { let n = 0; for (let i = 0; i < 6; i++) { const r = settle(L, g, box(s)); n += r.score[0] - r.score[1]; } return n / 6; }; assert.ok(m([30, 10]) > m([16, 14]) + 8); });
  test('whoever took the shots gets them in the books', () => { const p = L.people.get(L.rotation.of(g.h).five[0]), n = live => { let a = 0; for (let i = 0; i < 12; i++) a += settle(L, g, live).box[0].find(q => q.id === p.id).fga; return a / 12; }, much = box([20, 14]), none = box([20, 14]); none.box[p.id] = { ...none.box[p.id], pts: 0, fgm: 0, fga: 0 }; const o = L.people.get(L.rotation.of(g.h).five[1]); none.box[o.id] = { ...much.box[p.id] }; assert.ok(n(much) > n(none) + 4, `${n(much)} ${n(none)}`); });
  test('a game left early is finished by the simulation', () => { const r = settle(L, g, box([4, 6], { share: .1 })); assert.equal(r.live.share, .1); assert.notEqual(r.score[0], r.score[1]); assert.ok(sum(r.score, x => x) > 160); });
});
test('48 minutes go in exactly as played', () => { const live = box([101, 99], { len: 2880 }); const r = settle(L, g, live); assert.deepEqual(r.score, [101, 99]); assert.equal(r.box[0][0].pts, 101); assert.equal(r.box[0].length, 1); });
test('playing the day enters the result and everybody else’s', () => { const l = started(8); while (!l.today()) l.playDay(); const m = l.today(), n = l.on(l.s.day).length, r = l.playDay(box([20, 14])); assert.equal(r.games.length, n); assert.ok(m.hs > m.as); assert.deepEqual(m.live.score, [20, 14]); assert.equal(l.today() === m, false); });
describe('the side for the floor', () => {
  test('reports the current age for each face without storing it on the league player', () => {
    for (const man of squadFor(L, g.h).roster) {
      const player = L.people.get(man.id);
      assert.equal(man.age, L.s.season - player.born);
      assert.equal(player.age, undefined);
    }
  });
  const S = squadFor(L, g.h); test('starters first, by position, then the bench', () => { assert.deepEqual(S.roster.slice(0, 5).map(p => p.id), L.rotation.of(g.h).five); assert.ok(S.roster.length >= 8); assert.ok(S.league); });
  test('is a copy, so nothing on the floor changes the man himself', () => { S.roster[0].a.three = 1; assert.notEqual(L.people.get(S.roster[0].id).a.three, 1); });
  test('can play a whole game', () => { const teams = [squadFor(L, g.a), squadFor(L, g.h)], G = game({ teams, line: teams.map(t => t.roster), len: 40, dq: 6 }); G.unseen = true; for (let i = 0; i < 60 * 600 && !G.over; i++) { G.step(DT); G.ev.length = 0; } assert.ok(G.over); for (const k in G.bench.box) assert.ok(L.people.get(G.bench.box[k].pl.id)); });
});
describe('what the floor is counted for', () => {
  const teams = [squadFor(L, g.h), squadFor(L, g.a)], G = game({ teams, line: teams.map(t => t.roster), len: 300, dq: 6, seed: 5, fat: true }), night = new Night({ host: false, graphics: { strip() { } } }, G, []); G.unseen = true; // Start on a recovered block so even a game with no later offensive boards checks the scorer.
  const rebounder = G.ball.own;
  Object.assign(G.ball, { st: 'free', own: null, blocked: { team: rebounder.team } });
  G.flight.pickUp(G.ball, rebounder);
  let off = 0, subs = 0; for (const p of G.p) p.en = p.cap = .5; for (let i = 0; i < 60 * 1200 && !G.over; i++) { G.step(DT); night.watch(G); for (const e of G.ev) { if (e.n === 'rebound' && e.off) off++; if (e.n === 'sub') subs++; } G.ev.length = 0; }
  const live = night.report(G, 1), box = [g.h, g.a].map(t => Object.entries(live.box).filter(([id]) => L.people.get(+id).tid === t).map(x => x[1]));
  test('plus and minus follow the score, through every substitution', () => { assert.ok(G.over && subs > 2 && live.score[0] + live.score[1] > 12, `${subs} ${live.score}`); const m = live.score[0] - live.score[1]; assert.equal(sum(box[0], q => q.pm), m * 5); assert.equal(sum(box[1], q => q.pm), -m * 5); });
  test('offensive rebounds are those that were seen', () => { assert.ok(off > 0); assert.equal(sum(box.flat(), q => q.orb), off); for (const q of box.flat()) assert.ok(q.orb <= q.reb); });
  test('a full game keeps both in the books', () => { const r = settle(L, g, { ...live, len: 2880 }); for (const l of r.box) for (const q of l) { assert.equal(q.orb, live.box[q.id].orb); assert.equal(q.pm, live.box[q.id].pm); } });
  test('and the turnovers', () => { assert.ok(sum(box.flat(), q => q.tov) > 0); const r = settle(L, g, { ...live, len: 2880 }); assert.equal(sum(r.box.flat(), q => q.tov), sum(box.flat(), q => q.tov)); for (const q of r.box.flat()) assert.equal(q.tov, live.box[q.id].tov); });
});
test('omens name men who play tonight', () => { let n = 0; for (let i = 0; i < 60; i++) for (const o of omens(L, g)) { n++; assert.ok([g.h, g.a].includes(L.people.get(o.id).tid)); assert.ok(o.at > 0 && o.at < 1 && o.injury.days > 0); } assert.ok(n > 0); });
describe('out of the game', () => {
  test('a sixth foul puts a man out, and he is replaced at the next stoppage', () => { const G = empty({ dq: 6 }), p = G.p[6], { key } = p; for (let i = 0; i < 5; i++) G.fouls.charge(p); assert.ok(!G.bench.out.has(key)); G.fouls.charge(p); assert.ok(G.bench.out.has(key)); assert.equal(G.ev.filter(e => e.n === 'dq').length, 1); G.bench.rotate(false); assert.notEqual(p.key, key); assert.ok(!G.p.some(q => q.key === key)); });
  test('without the rule nobody fouls out', () => { const G = empty(), p = G.p[6]; for (let i = 0; i < 9; i++) G.fouls.charge(p); assert.equal(G.bench.out.size, 0); });
  test('whoever is out can’t be brought back', () => { const G = empty(), p = G.p[0], pl = G.bench.pool[0][7]; G.bench.out.add(pl.key); assert.equal(G.bench.bring(p, pl), false); });
});
