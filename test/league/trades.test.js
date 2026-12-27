// Trades: the rules, and clubs that can't be fooled.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { DEADLINE } from '../../src/league/rules.js';
import { league, started } from './helpers.js';
import { told } from '../../src/i18n.js';

const L = league(2), T = L.trades, u = L.s.user, best = t => L.roster(t).slice().sort((a, b) => b.ovr - a.ovr), deal = (t, mine, his, a = [], b = []) => ({ t: [u, t], men: [mine.map(p => p.id), his.map(p => p.id)], picks: [a.map(k => k.id), b.map(k => k.id)] });
describe('the rules', () => {
  test('both sides must give something', () => { assert.ok(T.check(deal(7, [best(u)[0]], [])).empty); assert.ok(!T.check(deal(7, [best(u)[0]], [])).ok); });
  test('salaries have to match when a club is over the cap', () => { const C = L.contracts, t = L.s.teams.find(x => x.id !== u && C.room(x.id) < 0).id, star = best(t).sort((a, b) => C.salary(b) - C.salary(a))[0], cheap = best(u).sort((a, b) => C.salary(a) - C.salary(b))[0], r = T.check(deal(t, [cheap], [star])); if (C.room(u) < C.salary(star)) assert.match(r.sides[0].errors.join(), /take back|apron/); assert.ok(!r.sides[1].errors.length); });
  test('a club keeps a first-round pick in one of any two years', () => { const k = T.picksOf(u).filter(x => x.r === 1), x = [T.picksOf(7).find(q => q.r === 2)], one = T.check(deal(7, [], [], [k[0]], x)), two = T.check(deal(7, [], [], [k[0], k[1]], x)); assert.ok(!one.sides[0].errors.length); assert.match(two.sides[0].errors.join(), /first-round pick/); assert.equal(T.check(deal(7, [], [], [k[0], k[2]], x)).sides[0].errors.length, 0); });
  test('no trades after the deadline', () => { const l = league(2); l.open(); assert.ok(l.trades.open); l.s.day = DEADLINE; assert.ok(l.trades.open); l.s.day++; assert.ok(!l.trades.open); });
  test('a man who has just signed stays for a while', () => { const l = league(2), p = l.market.agents()[0]; l.contracts.sign(p, 3, { pay: l.contracts.least(p), years: 1 }, { how: 'min', raise: .05 }); assert.ok(l.trades.barred(p)); });
});
describe('what a club makes of it', () => {
  test('a star for a scrub: no. A scrub for a star: yes', () => { assert.ok(!T.judge(deal(7, [best(u)[13]], [best(7)[0]]), 1).ok); assert.ok(T.judge(deal(7, [best(u)[0]], [best(7)[13]]), 1).ok); });
  test('a heap of bench men does not buy a star', () => { assert.ok(!T.judge(deal(7, best(u).slice(8, 14), [best(7)[0]]), 1).ok); });
  test('better and younger men are worth more', () => { const p = best(u)[2], v = L.market.value(p), q = JSON.parse(JSON.stringify(p)); q.ovr += 4; q.pot += 4; assert.ok(L.market.value(q) > v); q.ovr -= 4; q.pot -= 4; q.born = L.s.season - 35; q.pot = q.ovr; assert.ok(L.market.value(q) < v); });
  test('offers obey the rules, and the other club stands by them', () => { const l = T.shop([best(u)[1].id]); assert.ok(l.length); for (const { deal: d } of l) { assert.ok(T.check(d).ok); assert.ok(T.judge(d, 1).ok); assert.ok(T.valid(d)); } });
  test('“what would it take” gives an answer that works', () => { const d = deal(7, [best(u)[6]], [best(7)[4]]), a = T.ask(d); if (a) { assert.ok(T.check(a).ok && T.judge(a, 1).ok); assert.ok(a.men[0].length + a.picks[0].length > 1); assert.deepEqual(a.men[1], d.men[1]); } });
  test('nobody can climb by swapping back and forth', () => { // every deal a club accepts leaves it no worse off by its own reckoning
    for (const o of T.shop([best(u)[3].id])) { const j = T.judge(o.deal, 1); assert.ok(j.got >= j.gave); } });
});
test('the desk says whether they need a man where he plays', () => { // on this club, with n others at his position who are as good as he is
  const l = league(2), t = 7, p = l.roster(u).reduce((a, b) => b.ovr > a.ovr ? b : a), notes = n => { l.roster(t).forEach((q, i) => { q.pos = i < n ? p.pos : (p.pos + 1) % 5; q.ovr = i < n ? 99 : 70; }); return l.trades.notes({ t: [u, t], men: [[p.id], []], picks: [[], []] }, 1); };
  const [need] = notes(0), [enough] = notes(3); assert.match(need[0], new RegExp(`^They need an? .* like ${p.name}$`)); assert.equal(need[1], true); assert.match(enough[0], new RegExp(`^They have enough .*s without ${p.name}$`)); assert.equal(enough[1], false); assert.deepEqual(notes(1), [], 'one like him already is neither'); assert.deepEqual(l.trades.notes({ t: [u, t], men: [[p.id], []], picks: [[], []] }, 0), [], 'and nothing is said to the club that gives him');
});
test('a trade moves men and picks, and old offers for them lapse', () => {
  const l = league(2), t = l.trades, o = t.shop([l.roster(u).sort((a, b) => b.ovr - a.ovr)[2].id])[0], [mine] = o.deal.men[0], his = o.deal.men[1].slice(), k = o.deal.picks[1].slice(); l.s.offers = [{ id: 1, deal: o.deal, until: Infinity }]; t.make(o.deal); assert.equal(l.people.get(mine).tid, o.deal.t[1]); for (const id of his) { assert.equal(l.people.get(id).tid, u); assert.ok(l.mine.men.includes(id)); } for (const id of k) assert.equal(l.s.picks.find(x => x.id === id).own, u); assert.equal(l.s.offers.length, 0); assert.equal(l.s.news[0].kind, 'trade');
});
describe('clubs that call the user', () => {
  // as many days before the deadline. The clubs do no deals among themselves, so whatever turns up is for him
  const ring = (n, stop = () => false) => { const l = started(2), { s } = l; l.trades.between = () => { }; s.day = DEADLINE - 1; for (let i = 0; i < n && !stop(s); i++) l.trades.day(); return l; };
  test('want one of his men, for something they may give and mean', () => { const l = ring(60, s => s.offers.length), { s } = l, [o] = s.offers; assert.ok(o, 'nobody called'); const { t, men } = o.deal; assert.equal(t[0], s.user); assert.notEqual(t[1], s.user); assert.ok(men[0].length && men[0].every(id => l.people.get(id).tid === s.user)); assert.ok(l.trades.check(o.deal).ok); assert.ok(l.trades.judge(o.deal, 1).ok); assert.ok(o.until > l.now()); assert.match(told(s.news[0].text), new RegExp(`^The ${l.clubs[t[1]].nick} call about `)); assert.ok(l.flags.some(f => f.kind === 'offer')); });
  test('never leave more than four offers on his desk', () => assert.equal(ring(150).s.offers.length, 4));
  test('wait for an answer before they call again', () => { const l = ring(60, s => s.offers.length), { s } = l, [first] = s.offers, others = new Set(); for (let i = 0; i < 120; i++) { l.trades.approach(); for (const o of s.offers.splice(1)) others.add(o.deal.t[1]); } assert.ok(others.size > 10, `${others.size}`); assert.ok(!others.has(first.deal.t[1])); });
  test('don’t call when trading is over', () => { const l = started(2); l.s.day = DEADLINE + 1; for (let i = 0; i < 60; i++) l.trades.day(); assert.equal(l.s.offers.length, 0); });
});
