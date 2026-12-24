// Whole leagues run for years with every deal watched: nobody should do anything a real club or player never would.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { TEAMS } from '../../src/game/league.js';
import { founders, strength } from '../../src/league/founders.js';
import { play, side } from '../../src/league/quick.js';
import { league, sum, year } from './helpers.js';
const sort = l => l.slice().sort((a, b) => a - b);
describe('the clubs a league starts with', () => {
  const men = founders().flatMap(t => t), old = TEAMS.flatMap(t => t.roster);
  test('the same clubs with the same men, as good all told as they are in a single game', () => {
    assert.deepEqual(men.map(p => p.first + p.name), old.map(p => p.first + p.name)); const a = sort(men.map(p => p.ovr)), b = sort(old.map(p => p.ovr)); assert.ok(Math.max(...a.map((x, k) => Math.abs(x - b[k]))) <= 3, 'the spread from worst to best');
    const mean = l => sum(l, p => p.ovr) / l.length; assert.ok(Math.abs(mean(men) - mean(old)) < .5, `${mean(men)} ${mean(old)}`);
  });
  test('no position has all the good men', () => { const n = [0, 1, 2, 3, 4].map(k => men.filter(p => p.pos === k && p.ovr >= 80).length); assert.ok(Math.min(...n) > 12 && Math.max(...n) - Math.min(...n) < 8, n.join()); for (const t of TEAMS) assert.ok(strength(t.id) > 65 && strength(t.id) < 95); });
  test('no club starts far under the cap', () => { for (const seed of [21, 22, 23, 24]) { const L = league(seed), low = L.s.teams.filter(t => L.contracts.payroll(t.id) < L.s.cap * .72).length; assert.ok(low <= 1, `seed ${seed}: ${low}`); } });
  test('nobody made up for the league has the name of a club’s own man', () => { for (let seed = 1; seed < 9; seed++) { const names = league(seed).people.all.map(p => p.first + ' ' + p.name); assert.equal(new Set(names).size, names.length); } });
});
describe('six years of deals', () => {
  const L = league(8, 8, { gm: true }), { s } = L, C = L.contracts, M = L.market, T = L.trades, signed = [], traded = [], best = [];
  const sign = C.sign, make = T.make; C.sign = function (p, t, d, way) { const prime = L.people.age(p) < 34; signed.push({ at: `${s.season} ${s.phase} ${s.day}`, p: `${p.first} ${p.name} ${p.ovr}`, ovr: p.ovr, prime, worth: M.price(p) / s.cap, pay: d.pay / s.cap, years: d.years, how: way.how }); return sign.call(this, p, t, d, way); };
  T.make = function (d) { traded.push({ at: `${s.season} ${s.phase}`, ok: this.legal(d), out: d.men.flat().map(id => L.people.get(id)).filter(p => p.inj && p.inj.days > 45).map(p => p.name), giver: this.judge(d, 1).ok, lost: d.men.map((l, i) => Math.max(0, ...l.map(id => M.value(L.people.get(id), d.t[i])))), got: d.men.map((l, i) => sum(l, id => M.value(L.people.get(id), d.t[i])) + sum(d.picks[i], id => M.pick(s.picks.find(k => k.id === id), d.t[1 - i]))) }); return make.call(this, d); };
  let short = 0; for (let y = 0; y < 6; y++) { year(L, at => { if (at === 'draft') for (const t of s.teams) if (C.payroll(t.id) > C.ceiling(t.id) * 1.04) short++; }); best.push(sort(L.people.all.filter(p => p.tid >= 0).map(p => p.ovr)).reverse()); }
  test('plenty happened', () => { assert.ok(signed.length > 600, `${signed.length}`); assert.ok(traded.length > 60, `${traded.length}`); });
  test('no star in his prime plays for the minimum', () => { const l = signed.filter(x => x.ovr >= 84 && x.prime && x.how === 'min'); assert.deepEqual(l, []); });
  test('a star is paid like one, or signs for a single year and tries again', () => { const l = signed.filter(x => x.ovr >= 84 && x.prime), low = l.filter(x => x.pay < x.worth * .6); assert.ok(l.length > 25, `${l.length}`); assert.ok(low.length <= l.length * .05, JSON.stringify(low)); for (const x of low) assert.equal(x.years, 1, JSON.stringify(x)); });
  test('nobody ordinary is paid like a star', () => { assert.deepEqual(signed.filter(x => x.ovr < 78 && x.pay > .16), []); });
  test('clubs trade by the rules, leave men out for months alone, and never give a good man away', () => { for (const x of traded) { assert.ok(x.ok, x.at); assert.deepEqual(x.out, [], x.at); for (const i of [0, 1]) if (x.lost[i] > 5) assert.ok(x.got[1 - i] > x.lost[i] * .4, JSON.stringify(x)); } });
  test('hard caps hold', () => assert.equal(short, 0));
  test('the best men stay about as good, year after year', () => { for (const l of best) { const top = sum(l.slice(0, 60), x => x) / 60, stars = l.filter(x => x >= 85).length; assert.ok(top > 82.5 && top < 87.5, `${top}`); assert.ok(stars > 12 && stars < 52, `${stars}`); } });
});
describe('smaller things', () => {
  test('news of a deal adds up to what the contract pays', () => { const L = league(5), C = L.contracts, y = C.spread(20000, 4, .08); assert.ok(L.terms({ pay: 20000, years: 4, raise: .08 }).includes((sum(y, x => x) / 1000).toFixed(1).replace(/\.0$/, '')), L.terms({ pay: 20000, years: 4, raise: .08 })); });
  test('one man can’t take half the shots', () => {
    const L = league(6), man = (p, i) => ({ p, min: i < 5 ? 36 : 12, slot: i < 5 ? i : null }), five = t => { const l = []; for (let k = 0; k < 5; k++) l.push(L.roster(t).filter(p => p.pos === k)[0] || L.roster(t).find(p => !l.includes(p))); return [...l, ...L.roster(t).filter(p => !l.includes(p)).slice(0, 5)]; }, a = five(0).map(p => ({ ...p, a: { ...p.a } })); for (const k of ['three', 'mid', 'fin', 'han']) { a[0].a[k] = 99; for (const p of a.slice(1)) p.a[k] = 62; }
    let mine = 0, all = 0; for (let i = 0; i < 40; i++) { const g = play(side(a.map(man)), side(five(1).map(man)), L.dice); for (const b of g.box[0]) { all += b.fga; if (b.id === a[0].id) mine += b.fga; } } assert.ok(mine / all < .36, `${mine / all}`);
  });
  test('a club with seven men or more out may have a man or two over the limit', () => { const L = league(9), t = 3; assert.equal(L.places(t), 15); L.roster(t).slice(0, 8).forEach(p => { p.inj = { days: 60, what: 'a knee' }; }); assert.ok(L.places(t) > 15 && L.places(t) <= 18); });
});
