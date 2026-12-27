// Deals with more to them: three clubs, protected picks, swaps, cash and sign-and-trades.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { Franchise } from '../../src/league/franchise.js';
import { DEADLINE } from '../../src/league/rules.js';
import { gets } from '../../src/league/trades.js';
import { league, playoffs, season, sum, year } from './helpers.js';
import { told } from '../../src/i18n.js';

const firsts = (L, t) => L.trades.picksOf(t).filter(k => k.r === 1), first = (L, t, y) => L.picks.first(t, y), second = (L, t) => L.trades.picksOf(t).find(k => k.r === 2), two = (L, t, picks, more = {}) => ({ t: [L.s.user, t], men: [[], []], picks, ...more });
// every place in the draft of the coming summer, with club t's pick at n
const order = (L, y, at) => { const rest = L.s.picks.filter(k => k.y === y && k.r === 1 && !(k.from in at)), l = []; for (let n = 1; n <= 30; n++) { const t = Object.keys(at).find(x => at[x] === n); l.push({ id: (t != null ? first(L, +t, y) : rest.shift()).id, n }); } return l; };
describe('protected picks', () => {
  const made = () => { const L = league(2), u = L.s.user, y = L.s.season + 1, k = first(L, u, y), d = two(L, 7, [[k.id], [second(L, 7).id]], { terms: { [k.id]: 8 } }); assert.ok(L.trades.check(d).ok, JSON.stringify(L.trades.check(d).sides.map(x => x.errors))); L.trades.make(d); return { L, u, y, k }; };
  test('next year’s pick has to wait until it is known whether it is owed', () => { const { L, u, y, k } = made(), next = first(L, u, y + 1); assert.equal(k.own, 7); assert.equal(k.prot, 8); assert.match(L.pickName(k), /top 8 protected/); assert.ok(L.picks.tied(next)); assert.ok(!L.trades.loose(u).includes(next)); assert.ok(L.trades.check(two(L, 9, [[next.id], [second(L, 9).id]])).sides[0].errors.length); });
  test('it stays when it lands in the protected places, and next year’s goes instead', () => { const { L, u, y, k } = made(); L.picks.settle(order(L, y, { [u]: 8 })); assert.equal(k.own, u); assert.equal(k.prot, undefined); const next = first(L, u, y + 1); assert.equal(next.own, 7); assert.equal(next.prot, undefined); assert.equal(L.picks.tied(next), ''); });
  test('it goes when it lands outside them, and next year’s is free again', () => { const { L, u, y, k } = made(); L.picks.settle(order(L, y, { [u]: 9 })); assert.equal(k.own, 7); assert.equal(k.prot, undefined); const next = first(L, u, y + 1); assert.equal(next.own, u); assert.equal(L.picks.tied(next), ''); });
  test('the promise goes with the pick when it is traded on, and ends when it comes home', () => { const { L, u, y, k } = made(), move = (a, b) => { const x = second(L, b), d = { t: [a, b], men: [[], []], picks: [[k.id], [x.id]] }; assert.ok(L.trades.check(d).ok); L.trades.make(d); }; move(7, 9); assert.equal(k.prot, 8); assert.match(L.picks.tied(first(L, u, y + 1)), new RegExp(L.clubs[9].nick)); move(9, u); assert.equal(k.prot, undefined); assert.equal(L.picks.tied(first(L, u, y + 1)), ''); });
  test('only a club’s own first-round pick can be protected', () => { const L = league(2), u = L.s.user, k = firsts(L, 7)[0], x = second(L, 7); assert.deepEqual(L.picks.terms(x, 7, u), [null]); assert.ok(L.picks.terms(k, 7, u).includes(14)); k.own = 9; assert.deepEqual(L.picks.terms(k, 9, u), [null]); });
  test('the more is protected the less it is worth, and none of it is worth more than the pick', () => { const L = league(2), M = L.market; for (const t of [0, 5, 12, 20, 29]) for (const k of firsts(L, t).slice(0, 4)) { const l = [null, 4, 8, 14].map(x => M.pick(k, null, x)); for (let i = 1; i < 4; i++) assert.ok(l[i] <= l[i - 1] + .02, `${t} ${k.y} ${l}`); const s = M.pick(k, null, 'swap', (t + 3) % 30); assert.ok(s > 0 && s < l[0]); } });
  test('a club can’t be left two years without a first-round pick by protecting one', () => { const L = league(2), u = L.s.user, y = L.s.season + 1, a = first(L, u, y + 1), x = second(L, 7), errors = (...l) => L.trades.check(two(L, 7, [l.map(k => k.id), [x.id]], { terms: { [a.id]: 8 } })).sides[0].errors.join(); assert.equal(errors(a), ''); assert.match(errors(first(L, u, y), a), /first-round pick/); assert.match(errors(a, first(L, u, y + 3)), /first-round pick/); assert.equal(errors(a, first(L, u, y + 4)), ''); });
});
describe('swaps', () => {
  const made = () => { const L = league(2), u = L.s.user, y = L.s.season + 1, mine = first(L, u, y), his = first(L, 7, y), d = two(L, 7, [[second(L, u).id], [his.id]], { terms: { [his.id]: 'swap' } }); assert.ok(L.trades.check(d).ok); L.trades.make(d); return { L, u, y, mine, his }; };
  test('both picks stay where they are, and neither can be traded', () => { const { L, u, mine, his } = made(); assert.equal(mine.own, u); assert.equal(his.own, 7); assert.equal(his.swap, u); assert.ok(L.picks.tied(mine)); assert.ok(L.picks.tied(his)); });
  test('they change places when the other one is better', () => { const { L, u, y, mine, his } = made(); L.picks.settle(order(L, y, { [u]: 20, 7: 3 })); assert.equal(his.own, u); assert.equal(mine.own, 7); assert.equal(his.swap, undefined); });
  test('and not when it isn’t', () => { const { L, u, y, mine, his } = made(); L.picks.settle(order(L, y, { [u]: 3, 7: 20 })); assert.equal(his.own, 7); assert.equal(mine.own, u); assert.equal(his.swap, undefined); });
});
describe('cash', () => {
  test('buys a second-round pick, goes through the books and runs out', () => {
    const L = league(2), u = L.s.user, k = second(L, 7), all = L.trades.cashLeft(u), d = two(L, 7, [[], [k.id]], { cash: [all, 0] }); assert.ok(L.trades.check(d).ok); assert.ok(L.trades.judge(d, 1).ok); const was = L.owner.finances(u).profit; L.trades.make(d); assert.equal(k.own, u); assert.equal(L.owner.finances(u).profit, was - all); assert.equal(L.s.teams[7].books.cash, all); assert.equal(L.trades.cashLeft(u), 0);
    const again = two(L, 7, [[], [L.trades.picksOf(7).find(x => x.r === 2).id]], { cash: [1000, 0] }); assert.match(L.trades.check(again).sides[0].errors.join(), /in cash/);
  });
  test('never buys a first', () => { const L = league(2), u = L.s.user; for (const t of [0, 7, 20]) if (t !== u) assert.ok(!L.trades.judge(two(L, t, [[], [firsts(L, t)[0].id]], { cash: [L.trades.cashLeft(u), 0] }), 1).ok); });
});
describe('three clubs', () => {
  const L = league(2), T = L.trades, u = L.s.user, men = t => L.roster(t).slice().sort((a, b) => b.ovr - a.ovr);
  test('everything goes where it is sent', () => {
    const [a, b, c] = [u, 7, 9].map(t => men(t)[9]), ks = [u, 7, 9].map(t => second(L, t)), l = league(2), d = { t: [u, 7, 9], men: [[a.id], [b.id], [c.id]], picks: ks.map(k => [k.id]), to: { [a.id]: 1, [b.id]: 2, [c.id]: 0, [ks[0].id]: 2, [ks[1].id]: 0, [ks[2].id]: 1 } }; assert.deepEqual(gets(d, 0), { men: [c.id], picks: [ks[1].id], cash: 0 });
    l.trades.make(d); assert.deepEqual([a, b, c].map(p => l.people.get(p.id).tid), [7, 9, u]); assert.deepEqual(ks.map(k => l.trades.pick(k.id).own), [9, u, 7]); assert.match(told(l.s.news[0].text), /Three clubs/); assert.equal(sum(l.s.teams, t => t.men.length), sum(L.s.teams, t => t.men.length));
  });
  test('a club that only gives, or only gets, isn’t part of a deal', () => { const a = men(u)[9], b = men(7)[9], c = second(L, 9); assert.ok(T.check({ t: [u, 7, 9], men: [[a.id], [b.id], []], picks: [[], [], []], to: { [a.id]: 1, [b.id]: 0 } }).empty); assert.ok(T.check({ t: [u, 7, 9], men: [[a.id], [b.id], []], picks: [[], [], [c.id]], to: { [a.id]: 1, [b.id]: 0, [c.id]: 0 } }).empty); });
  test('a third club can make a deal two can’t agree on, and everybody stands by it', () => {
    let n = 0; for (const t of [7, 12, 20]) for (const i of [1, 3, 5]) for (const j of [1, 3, 5]) { const d = { t: [u, t], men: [[men(u)[i].id], [men(t)[j].id]], picks: [[], []] }; if (T.judge(d, 1).ok && T.legal(d)) continue; for (const x of T.third(d)) { n++; assert.ok(T.legal(x) && T.valid(x)); assert.ok(T.judge(x, 1).ok && T.judge(x, 2).ok); assert.deepEqual(gets(x, 0).men, [men(t)[j].id]); assert.deepEqual(x.men[0], [men(u)[i].id]); } } assert.ok(n > 3, `${n}`);
  });
});
describe('what a club needs', () => {
  test('a man is worth more where nobody plays his position, and less where three do', () => { const L = league(2), M = L.market, t = 7, p = { ...L.roster(9)[0], pos: 4, ovr: 79 }, at = n => M.fit(p, Array.from({ length: n }, (_, i) => ({ id: -i, pos: 4, ovr: 82 })), true, t); assert.ok(at(0) > 1 && at(1) === 1 && at(2) < 1 && at(3) < at(2)); });
  test('a star is welcome anywhere', () => { const L = league(2), l = Array.from({ length: 3 }, (_, i) => ({ id: -i, pos: 4, ovr: 95 })), f = ovr => L.market.fit({ pos: 4, ovr }, l, true, 7); assert.ok(f(92) > .95 && f(78) < .9); });
});
describe('sign and trade', () => {
  const L = playoffs(season(league(12))); L.toDraft(); L.draft.run(true); L.toOptions(); L.toFreeAgency(); const { s } = L, T = L.trades, u = s.user; s.day = 2;
  const p = L.market.agents().find(q => q.rights !== u && T.signMax(q) >= L.market.ask(q, u) && q.ovr > 75), from = p.rights, c = { pay: Math.ceil(L.market.ask(p, u) * 1.12), years: 4, opt: null }, deal = (more = {}) => ({ t: [u, from], men: [[], [p.id]], picks: [[second(L, u).id], []], sign: { [p.id]: { ...c, ...more } } });
  const said = d => T.check(d).sides[1].errors.join(); c.pay = Math.min(c.pay, T.signMax(p));
  test('he has to want it, and to sign for three years or more', () => { assert.equal(said(deal()), ''); assert.match(said(deal({ years: 2 })), /three or four/); assert.match(said(deal({ pay: L.contracts.least(p) })), /won’t sign/); });
  test('nor before he has heard from others, when he is good', () => { const day = s.day, { ovr } = p; s.day = 0; p.ovr = 82; assert.match(said(deal()), /other clubs first/); s.day = day; p.ovr = ovr; });
  test('it is only for the summer', () => { const { phase } = s; s.phase = 'reg'; assert.ok(said(deal())); s.phase = phase; });
  test('he signs and goes, and the club that takes him has a hard cap', () => { for (const q of L.roster(u).sort((a, b) => L.contracts.salary(b) - L.contracts.salary(a)).slice(0, 4)) L.move(q, 9); const d = deal(); assert.deepEqual(T.check(d).sides.map(x => x.errors), [[], []]); assert.ok(T.valid(d)); T.make(d); assert.equal(p.tid, u); assert.equal(p.con.y.length, 4); assert.equal(L.contracts.salary(p), c.pay); assert.equal(L.mine.hard, 'apron1'); assert.ok(L.mine.men.includes(p.id)); assert.ok(T.barred(p)); assert.ok(!T.valid(d)); });
});
describe('years of it', () => {
  const L = league(3, 3, { gm: true }), { s } = L, seen = { three: 0, prot: 0, swap: 0, cash: 0, night: 0, bad: 0 }, make = L.trades.make, wrong = []; L.trades.make = function (d) { if (!this.legal(d)) seen.bad++; if (d.t.length > 2) seen.three++; for (const x of Object.values(d.terms || {})) seen[x === 'swap' ? 'swap' : 'prot']++; if (d.cash?.some(Boolean)) seen.cash++; if (s.phase === 'draft') seen.night++; return make.call(this, d); };
  for (let y = 0; y < 5; y++) year(L, at => { for (const k of s.picks) { if (k.used) continue; const next = k.r === 1 && first(L, k.from, k.y + 1); if (k.prot && (k.own === k.from || L.picks.drawn(k) || !next || next.own !== k.from)) wrong.push(`${at} prot ${k.y} ${k.from}`); if (k.swap != null && (k.own !== k.from || first(L, k.swap, k.y)?.own !== k.swap || L.picks.drawn(k))) wrong.push(`${at} swap ${k.y} ${k.from}`); } });
  test('clubs do deals of every kind, all within the rules', () => { assert.equal(seen.bad, 0); for (const k of ['three', 'prot', 'swap', 'night']) assert.ok(seen[k] > 0, JSON.stringify(seen)); });
  test('no pick is ever promised twice', () => assert.deepEqual(wrong, []));
  test('it all survives being saved', () => { const text = JSON.stringify(s), b = new Franchise(JSON.parse(text)); assert.equal(JSON.stringify(b.s), text); });
});
test('after the deadline nothing of the sort can be done', () => { const L = league(2); L.open(); L.s.day = DEADLINE + 1; const k = firsts(L, 4)[0]; assert.ok(!L.trades.check(two(L, 7, [[k.id], [second(L, 7).id]], { terms: { [k.id]: 8 } })).ok); assert.deepEqual(L.trades.third(two(L, 7, [[k.id], []])), []); });
