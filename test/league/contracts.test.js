// Contracts, the cap, free agency and extensions, from the user's chair.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { minimum, maximum, ROSTER } from '../../src/league/rules.js';
import { until } from '../../src/league/contracts.js';
import { league, playoffs, season, started, sum } from './helpers.js';

describe('a new league', () => {
  const L = league(3), C = L.contracts;
  test('every club has a legal roster under contract', () => { for (const t of L.s.teams) { const l = L.roster(t.id); assert.equal(l.length, 15); assert.equal(new Set(l.map(p => p.num)).size, 15, 'two men share a number'); for (const p of l) { assert.equal(p.tid, t.id); assert.ok(C.salary(p) > 0); assert.ok(until(p.con) >= L.s.season); assert.ok(C.salary(p) <= maximum(p.exp, L.s.cap) * 1.11); } } });
  test('everybody has a weight and a body, and so has the next draft class', () => { for (const p of L.people.all) { assert.ok(p.lb > 140 && p.lb < 330, `${p.name}: ${p.lb}`); assert.ok(p.look.b.wz > .6 && p.type, p.name); } });
  test('payrolls are around the cap', () => { for (const t of L.s.teams) { const k = C.payroll(t.id) / L.s.cap; assert.ok(k > .55 && k < 1.45, `${t.id}: ${k}`); } });
  test('no star starts as a rookie', () => { for (const p of L.people.all) if (p.tid >= 0 && p.ovr > 82) assert.ok(p.exp >= 2 && L.people.age(p) >= 21); });
});
describe('signing', () => {
  const free = L => L.market.agents()[0];
  test('the minimum is always there; more needs room or an exception', () => {
    const L = league(3), t = L.s.user, p = free(L), C = L.contracts; assert.equal(C.how(t, p, C.least(p), 1).way.how, 'min'); assert.ok(C.how(t, p, C.least(p) - 1, 1).why); assert.ok(C.how(t, p, maximum(p.exp, L.s.cap) + 5, 1).why);
    L.s.cap = 400000; assert.equal(C.how(t, p, 60000, 4).way.how, 'space'); L.s.cap = 60000; assert.ok(C.how(t, p, 14000, 1).why);
  });
  test('an exception is used up, and hard-caps the club', () => {
    const L = league(3), t = L.s.user, C = L.contracts; while (C.payroll(t) > C.lines.tax * .98) { const p = L.roster(t).sort((a, b) => C.salary(b) - C.salary(a))[1]; L.move(p, 9); } const pay = C.payroll(t); L.s.cap = Math.min(L.s.cap, Math.floor(pay / 1.05)); const p = free(L), { mle } = C.lines, w = C.ways(t, p).find(x => x.how === 'mle'); assert.ok(w); C.sign(p, t, { pay: w.max, years: 2 }, w); assert.equal(L.mine.hard, 'apron1'); assert.ok(L.mine.used.mle >= mle - 1); assert.ok(!C.ways(t, free(L)).some(x => x.how === 'mle')); assert.equal(C.ceiling(t), C.lines.apron1);
  });
  test('a waived man still costs what he was promised, spread thinner when stretched', () => {
    const L = league(3), C = L.contracts, t = L.s.user, l = L.roster(t).filter(p => !p.con.opt); l[0].con.y = C.spread(20000, 3, .05); L.market.claim = () => null; const [a] = l, owed = sum(C.sure(a, L.s.season), x => x), now = C.salary(a), before = C.payroll(t), r = C.waive(a, true); assert.equal(a.tid, -1); assert.equal(a.con, null); assert.ok(Math.abs(r.owed - owed) < 20); assert.ok(C.payroll(t) < before); assert.ok(C.dead(t) < now); assert.ok(L.mine.dead[0].y.length > 3);
  });
  test('a man waived between the draft and July is owed the seasons to come', () => {
    for (const stretch of [false, true]) {
      const L = playoffs(season(started(7))), C = L.contracts, { s } = L; L.toDraft(); L.draft.run(true); L.toOptions(); assert.equal(s.phase, 'opts'); L.market.claim = () => null; const p = L.roster(s.user).find(p => C.left(p) === 3 && !p.con.opt) || L.roster(s.user).find(p => C.left(p) > 1 && !p.con.opt), rest = C.sure(p, s.season + 1), owed = sum(rest, x => x);
      const r = C.waive(p, stretch); assert.ok(owed > 0 && Math.abs(r.owed - owed) < 20, `${r.owed} of ${owed}`); L.toFreeAgency(); const now = C.dead(s.user); assert.ok(stretch ? now > 0 && now < rest[0] : now >= rest[0], `${now}`);
    }
    const L = playoffs(season(started(7))); L.toDraft(); L.draft.run(true); L.toOptions(); const p = L.roster(L.s.user).find(p => L.contracts.left(p) === 1); assert.equal(L.contracts.waive(p).owed, 0, 'his last season is over');
  });
  test('a qualifying offer is forgotten when he signs for longer instead', () => {
    const L = playoffs(season(started(7))), { s } = L; L.toDraft(); L.draft.run(true); const p = L.people.all.find(p => p.tid >= 0 && p.tid !== s.user && p.con && L.contracts.left(p) === 1 && !p.con.opt && p.exp > 4 && !p.con.rookie); p.tender = true; L.toOptions(); assert.ok(!p.tender); L.toFreeAgency(); assert.ok(!p.rfa);
  });
  test('a rookie’s team options are not owed when he is waived', () => { const L = league(3), C = L.contracts, p = L.people.all.find(q => q.tid >= 0 && q.con.opt === 'team' && q.con.optAt > L.s.season - q.con.from); assert.ok(C.sure(p, L.s.season).length < p.con.y.length - (L.s.season - p.con.from) + 1); assert.equal(C.sure(p, L.s.season).length, p.con.optAt - (L.s.season - p.con.from)); });
});
describe('what a man thinks of an offer', () => {
  const L = league(4), t = L.s.user, p = L.market.agents().find(q => L.people.age(q) < 30), ask = L.market.ask(p, t), at = o => L.market.weigh(p, t, { pay: ask, years: L.market.years(p), opt: null, ...o }).score;
  test('more money is better', () => { assert.ok(at({ pay: ask * 1.2 }) > at() && at() > at({ pay: ask * .8 })); assert.ok(at() >= .99); assert.ok(at({ pay: ask * .8 }) < 1); });
  test('better men ask for more', () => { const l = L.roster(7).slice().sort((a, b) => b.ovr - a.ovr); assert.ok(L.market.price(l[0]) > 3 * L.market.price(l[10])); assert.ok(L.market.price(l[14]) >= minimum(l[14].exp, L.s.cap)); });
});
describe('extensions', () => {
  test('only in the last year of a contract, and they start when it ends', () => {
    const L = league(3), C = L.contracts, l = L.people.all.filter(p => p.tid >= 0), no = l.find(p => C.left(p) > 1); assert.match(L.market.extendable(no), /last year/); const p = l.find(q => !L.market.extendable(q) && q.ovr > 74); assert.ok(p); const poor = L.market.extend(p, { pay: C.least(p), years: 1, opt: null }); if (p.ovr > 77) assert.ok(!poor.done); const last = until(p.con), most = L.market.extensionMax(p), r = L.market.extend(p, { pay: L.market.extensionMax(p), years: 3, opt: null }); if (r.done) { assert.equal(until(p.con), last + 3); assert.equal(C.salary(p, last + 1), most); } else assert.ok(r.look.score < 1);
  });
});
describe('the roster', () => {
  test('too many or too few stops the user from playing, and tidying puts it right', () => { const L = league(3), t = L.s.user; for (const p of L.market.agents().slice(0, 3)) L.contracts.sign(p, t, { pay: L.contracts.least(p), years: 1 }, { how: 'min', raise: .05 }); assert.match(L.illegal(), /18 players/); assert.ok(L.open()); L.tidy(); assert.equal(L.mine.men.length, ROSTER.max); assert.equal(L.open(), ''); for (const p of L.roster(t).slice(0, 4)) L.move(p, -1); assert.match(L.illegal(), /at least 14/); while (!L.today()) L.playDay(); assert.ok(L.playDay().why); L.tidy(); assert.equal(L.illegal(), ''); });
});
