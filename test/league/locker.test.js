// What men are like, how clubs hold together, and promises.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Franchise } from '../../src/league/franchise.js';
import { TRAITS, VOWS, character, trait, leads } from '../../src/league/locker.js';
import { simulate, squadFor } from '../../src/league/live.js';
import { league, days, started, season, playoffs, sum } from './helpers.js';
// a man of the user's club with more, or less, of a trait than all the others there
const most = (L, k, sign = 1) => L.roster(L.s.user).reduce((a, b) => trait(b, k) * sign > trait(a, k) * sign ? b : a), who = { ovr: 80 };
describe('character', () => {
  const L = league(5), men = L.people.all.filter(p => p.tid >= 0);
  test('most men have a trait or two, and no trait is everywhere', () => { const n = men.map(p => character(L, p).length); assert.ok(sum(n, x => x) / men.length > 1 && sum(n, x => x) / men.length < 2.2); for (const k in TRAITS) { const mean = sum(men, p => trait(p, k)) / men.length; assert.ok(Math.abs(mean) < .12, `${k} ${mean}`); } });
  test('it never changes, and isn’t saved', () => { const M = new Franchise(JSON.parse(JSON.stringify(L.s))), p = men[7]; assert.deepEqual(character(M, M.people.get(p.id)), character(L, p)); });
  test('nobody follows a rookie', () => { const p = men.reduce((a, b) => trait(b, 'lead') > trait(a, 'lead') ? b : a), at = age => leads(L, { ...p, born: L.s.season - age }); assert.equal(at(20), 0); assert.ok(at(30) > .5); });
  test('a loyal man asks his own club for less, and one who follows the money for more', () => { const M = started(5), [a, b] = [1, -1].map(k => most(M, 'loyal', k)); for (const p of [a, b]) Object.assign(p, who, { mor: 60, pot: 80, born: M.s.season - 28 }); const rest = p => M.market.ask(p, M.s.user) / M.market.price(p); assert.ok(rest(a) < rest(b) - .03); });
  test('losing weighs more on a man who hates it', () => { const M = started(5); Object.assign(M.mine, { w: 5, l: 25 }); const lost = p => M.people.mood(p).find(x => x[0] === 'Losing')[1], [a, b] = [1, -1].map(k => most(M, 'win', k)); a.ovr = b.ovr = 78; assert.ok(lost(a) < lost(b)); });
});
describe('chemistry', () => {
  test('every club has some, and all told it changes nothing', () => { const L = league(5), v = L.s.teams.map(t => L.locker.chem(t.id)); assert.ok(Math.min(...v) >= 0 && Math.max(...v) <= 100 && Math.max(...v) - Math.min(...v) > 15); assert.ok(Math.abs(sum(L.s.teams, t => L.locker.lift(t.id))) < .003); });
  test('happy men who know each other get on better than unhappy strangers', () => { const L = league(5), t = 3, men = L.roster(t), set = (mor, years) => { for (const p of men) { p.mor = mor; p.came = L.now() - years * 365 * 864e5; } return L.locker.aim(t); }; assert.ok(set(85, 4) > set(45, 0) + 25); });
  test('it wins games, but not many', () => { const L = started(5), rank = [...L.powers().keys()].sort((a, b) => L.power(b) - L.power(a)), [t, u] = [rank[14], rank[15]], wins = v => { for (const x of L.s.teams) x.chem = 50; L.s.teams[t].chem = v; L.s.rng = 7; let w = 0; for (let i = 0; i < 900; i++) { const r = simulate(L, i % 2 ? { h: t, a: u } : { h: u, a: t }); if ((r.score[0] > r.score[1]) === (i % 2 === 1)) w++; } return w / 900; }, d = wins(90) - wins(15); assert.ok(d > .015 && d < .2, `${d}`); });
  test('it shows on the floor too', () => { const L = started(5), t = L.s.user, at = v => { for (const x of L.s.teams) x.chem = 50; L.mine.chem = v; return squadFor(L, t).roster[0].a.def; }; assert.ok(at(95) > at(5)); });
  test('new men take time to fit in', () => { const L = started(5), a = L.roster(2)[0]; assert.ok(L.locker.here(a) > 0); L.move(a, 9); assert.equal(L.locker.here(a), 0); });
  test('a man who signs again with his own club was never away', () => { const L = started(5), a = L.roster(2)[0], was = L.locker.here(a); L.move(a, -1); L.move(a, 2); assert.equal(L.locker.here(a), was); });
});
describe('promises', () => {
  const box = (p, gs, min) => [{ id: p.id, gs, min }], play = (L, p, n, gs, min) => { for (let i = 0; i < n; i++) L.locker.night(box(p, gs, min)); L.locker.judge(); };
  const set = () => { const L = started(6), p = L.roster(L.s.user).sort((a, b) => b.ovr - a.ovr)[7]; return { L, p, K: L.locker }; };
  test('one that is broken costs his mood, the others’ trust and the locker room', () => { const { L, p, K } = set(); K.give(p, 'start'); const mor = p.mor, word = K.word; play(L, p, 6, 0, 15); assert.ok(p.vow); assert.equal(K.state(p), 'risk'); play(L, p, 8, 0, 15); assert.equal(p.vow, null); assert.ok(p.mor < mor - 10 && K.word < word && L.mine.sore > 0); assert.ok(L.flags.some(f => f.kind === 'vow')); assert.ok(L.people.mood(p).some(x => /broke a promise/.test(x[0]))); });
  test('one that is kept is remembered at the end of the season', () => { const { L, p, K } = set(), word = K.word; K.give(p, 'play'); play(L, p, 20, 0, 24); assert.equal(K.state(p), 'kept'); K.close(); assert.ok(K.word > word); assert.equal(p.vow, null); });
  test('games he is hurt for don’t count', () => { const { L, p, K } = set(); K.give(p, 'start'); p.inj = { name: 'Sore knee', days: 40, was: 40 }; for (let i = 0; i < 20; i++) K.night([]); assert.equal(p.vow.n, 0); p.inj = null; for (let i = 0; i < 3; i++) K.night([]); assert.equal(p.vow.n, 3); });
  test('trading or waiving a man who was told he would stay breaks it, and nothing else does', () => { for (const [k, broken] of [['stay', true], ['start', false]]) { const { L, p, K } = set(), word = K.word; K.give(p, k); L.move(p, 9); assert.equal(K.word < word, broken); assert.equal(p.vow, null); assert.equal(p.sour, null); } });
  test('it helps in contract talks, and less from somebody who isn’t believed', () => { const { L, p, K } = set(), u = L.s.user, deal = { pay: L.market.ask(p, u), years: 2, opt: null }, score = vow => L.market.weigh(p, u, { ...deal, vow }).score; const plain = score(null), good = score('start'); assert.ok(good > plain + .01); K.word = 5; assert.equal(score('start'), plain); });
  test('only five men can be promised a start', () => { const { L, K } = set(), men = L.roster(L.s.user); men.slice(0, 5).forEach(p => K.give(p, 'start')); assert.match(K.bar('start', men[6]), /already/); assert.equal(K.bar('play', men[6]), ''); });
  test('one made to a free agent holds when he signs', () => { const L = league(6), u = L.s.user, p = L.market.agents()[0]; L.contracts.waive(L.roster(u).at(-1)); L.market.close(p, u, { pay: L.contracts.least(p), years: 1, opt: null, vow: 'play' }, { how: 'min', raise: .05 }); assert.equal(p.vow.k, 'play'); });
  test('a man who wants out may be talked round, once a month', () => { const { L, p, K } = set(); let yes = 0; for (let i = 0; i < 200; i++) { p.asked = true; p.mor = 40; if (K.plead(p)) { yes++; assert.equal(p.asked, false); } } assert.ok(yes > 10 && yes < 190, `${yes}`); assert.ok(K.waits(p) > L.now()); });
  test('a new club has heard no promises', () => { const { L, p, K } = set(); K.give(p, 'stay'); K.word = 10; L.takeOver(8); assert.equal(K.word, 60); assert.equal(p.vow, null); });
});
test('a league from before this is given chemistry, and plays on', () => { const s = JSON.parse(JSON.stringify(days(started(21), x => x.day >= 30).s)); for (const t of s.teams) delete t.chem; for (const p of Object.values(s.players)) for (const k of ['came', 'home']) delete p[k]; const L = new Franchise(s); assert.ok(s.teams.every(t => Number.isFinite(t.chem))); days(L, x => x.day >= 60); assert.ok(s.teams.every(t => Number.isFinite(t.chem))); });
test('nobody is still held to a promise after the season', () => { const L = started(12), men = L.roster(L.s.user); men.slice(0, 3).forEach(p => L.locker.give(p, 'stay')); playoffs(season(L)); assert.ok(L.roster(L.s.user).every(p => !p.vow)); });
