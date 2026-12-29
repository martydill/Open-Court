// Whole years: the playoffs, the draft, the summer and what has to stay true through all of it.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { weigh } from '../../src/game/physique.js';
import { Franchise } from '../../src/league/franchise.js';
import { ROSTER, DAYS } from '../../src/league/rules.js';
import { league, season, playoffs, summer, days, started, sum } from './helpers.js';

// nothing half-moved: everybody is where his club thinks he is
function whole(L, when) {
  const { s } = L, seen = new Set(); for (const t of s.teams) { for (const id of t.men) { const p = s.players[id]; assert.ok(p, `${when}: club ${t.id} lists somebody who is gone`); assert.equal(p.tid, t.id, when); assert.ok(!seen.has(id)); seen.add(id); assert.ok(p.con, `${when}: ${p.name} has no contract`); } }
  for (const p of L.people.all) { if (p.tid >= 0) assert.ok(seen.has(p.id), `${when}: ${p.name}`); assert.ok(p.ovr >= 40 && p.ovr <= 99 && p.pot >= p.ovr - 1, `${when}: ${p.name} ${p.ovr} ${p.pot}`); for (const k in p.a) assert.ok(Number.isFinite(p.a[k])); } for (const k of s.picks) assert.ok(k.own >= 0 && k.own < 30);
}
describe('one year', () => {
  const L = league(11), parts = []; season(L);
  test('every club played 82 and the wins add up', () => { for (const t of L.s.teams) { assert.equal(t.w + t.l, 82); assert.equal(t.hw + t.hl, 41); } assert.equal(sum(L.s.teams, t => t.w), 1230); assert.equal(sum(L.s.teams, t => t.pf), sum(L.s.teams, t => t.pa)); whole(L, 'April'); });
  test('awards and All-Stars', () => { const A = L.s.awards; assert.ok(L.people.get(A.mvp).acc.some(x => x.startsWith('MVP'))); assert.equal(new Set(A.nba.flat()).size, 15); assert.equal(L.s.stars.flat().length, 24 + L.s.weekend.out.length); });
  test('leaders are in order, and nobody averages the impossible', () => { const l = L.books.leaders('pts', 10); for (let i = 1; i < 10; i++) assert.ok(l[i - 1].v >= l[i].v); assert.ok(l[0].v > 26 && l[0].v < 40, `${l[0].v}`); });
  test('the playoffs end with one champion after four rounds', () => { playoffs(L); const po = L.s.playoffs; assert.equal(L.s.phase, 'end'); assert.deepEqual([0, 1, 2, 3, 4].map(r => po.series.filter(x => x.r === r).length), [6, 8, 4, 2, 1]); for (const x of po.series) { assert.equal(Math.max(...x.w), x.need); assert.ok(x.won === x.hi || x.won === x.lo); } assert.equal(L.playoffs.reached(po.champion), 5); assert.equal(L.s.history.length, 1); assert.ok(L.s.review.lines.length); });
  test('the draft, the options and the summer', () => {
    const free = {}; summer(L, p => { parts.push(p); whole(L, p); if (p === 'draft') { const o = L.s.draft.order; assert.equal(o.length, 60); assert.equal(new Set(o.map(x => x.id)).size, 60); assert.deepEqual(L.s.draft.slots.map(x => x.now).sort((a, b) => a - b), Array.from({ length: 14 }, (_, i) => i + 1)); for (const x of L.s.draft.slots) assert.ok(x.now <= x.was + 4, 'nobody falls more than four places'); } if (p === 'opts') assert.equal(L.s.draft.log.length, 60); if (p === 'fa') free.n = L.market.agents().filter(q => q.ovr > 76).length; }); assert.deepEqual(parts, ['draft', 'opts', 'fa', 'pre']); assert.ok(free.n > 8, `${free.n}`); assert.equal(L.s.season, 2027); assert.equal(L.s.games.length, 1230); for (const t of L.s.teams) if (t.id !== L.s.user) assert.ok(t.men.length >= ROSTER.min && t.men.length <= ROSTER.max); assert.ok(L.market.agents().filter(q => q.ovr > 80).length < 3, 'good men are left without a club');
  });
});
test('the same seed gives the same league', () => { const a = days(started(21), s => s.day >= 40), b = days(started(21), s => s.day >= 40); assert.equal(JSON.stringify(a.s), JSON.stringify(b.s)); assert.ok(a.s.day < DAYS); });
test('men in a league saved with older bodies are given new ones of the same weight', () => {
  const s = JSON.parse(JSON.stringify(started(21).s)), men = Object.values(s.players), own = men.map(p => p.look.b.slope); delete s.bodies; for (const p of men) { for (const k of ['slope', 'taper', 'calf', 'top']) delete p.look.b[k]; p.look.b.ar = .7; p.look.b.arm = 1.02; }
  new Franchise(s); assert.deepEqual(men.map(p => p.look.b.slope), own); for (const p of men) { const b = p.look.b; assert.ok(b.ar > .8 && b.arm < 1, p.name); assert.ok(Math.abs(weigh(p.s, b) - p.lb) < 1, p.name); }
  men[0].look.b.ar = .9; new Franchise(s); assert.equal(men[0].look.b.ar, .9, 'only once');
});
test('a saved league plays on after it is loaded', () => { const a = days(started(21), s => s.day >= 60), text = JSON.stringify(a.s), b = new Franchise(JSON.parse(text)); assert.equal(JSON.stringify(b.s), text); assert.deepEqual(b.standing(0).map(t => t.id), a.standing(0).map(t => t.id)); assert.equal(b.nextGame().i, a.nextGame().i); days(b, s => s.day >= 90); whole(b, 'after loading'); });
test('the user hears about his own men, and options wait for him', () => { const L = league(12); playoffs(season(L)); L.toDraft(); L.draft.run(true); L.toOptions(); for (const o of L.s.todo) { assert.equal(L.people.get(o.id).tid, L.s.user); o.take = false; } const ids = L.s.todo.filter(o => o.kind === 'option').map(o => o.id); L.toFreeAgency();
  for (const id of L.s.draft.class) {
    const p = L.people.get(id);
    assert.equal(p.exp, 0);
    if (p.draft?.n > 30) assert.ok(L.contracts.salary(p) >= L.contracts.least(p));
  }
  for (const id of ids) assert.equal(L.people.get(id).tid, -1); });
test('an offer in free agency is answered', () => { const L = league(12); playoffs(season(L)); L.toDraft(); L.draft.run(true); L.toOptions(); L.toFreeAgency(); const p = L.market.agents().filter(q => !q.rfa && q.rights !== L.s.user && q.ovr < 76).at(0), pay = L.contracts.least(p); for (const q of L.roster(L.s.user).slice(0, 10)) L.move(q, 9); L.s.bids[p.id] = { pay: Math.max(pay, Math.round(L.market.price(p) * 1.4)), years: 3, opt: null }; for (let i = 0; i < 12 && L.s.bids[p.id]; i++) L.summerDay(); assert.equal(p.tid, L.s.user); });

test('morale changes affect rotations equally before and after reopening a save', () => {
  const L = started(3), plan = L.rotation.of(0);
  L.people.get(plan.five[0]).mor = 0;
  const reopened = new Franchise(structuredClone(L.s));
  assert.deepEqual(L.rotation.of(0), reopened.rotation.of(0));
});
