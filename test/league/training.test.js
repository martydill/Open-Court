// How men get better and worse during the season.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { FOCUS } from '../../src/league/people.js';
import { trait } from '../../src/league/locker.js';
import { league, days, started, season, sum, year } from './helpers.js';
import { told } from '../../src/i18n.js';
const young = (L, o = {}) => { const t = 3, p = L.people.create(2, 20, 72, 86, { exp: 1 }); L.contracts.sign(p, t, { pay: 2000, years: 2 }, { how: 'min', raise: .05 }); L.training.fresh(); return Object.assign(p, o); };
describe('the season', () => {
  const L = season(league(5)), T = L.training, men = L.people.all.filter(p => p.tid >= 0), by = f => sum(men.filter(f), T.since.bind(T)) / men.filter(f).length, age = p => L.people.age(p);
  // in one season the young ones gain .3 to 1 on average, depending on the seed
  test('young men with promise get better, old ones slip, and most change little', () => { assert.ok(by(p => age(p) < 23 && p.pot - (p.base ?? p.ovr) > 5) > .25); assert.ok(by(p => age(p) > 33) < -.4); assert.ok(men.every(p => Math.abs(T.since(p)) < 7)); assert.ok(men.filter(p => T.since(p)).length > men.length * .3); assert.ok(men.filter(p => Math.abs(T.since(p)) > 2).length < men.length * .15); });
  test('nobody passes what he may become, and the ratings add up', () => { for (const p of men) assert.ok(p.pot >= p.ovr && p.ovr <= 99); });
  test('the user reads about his own men', () => { const t = L.s.user, moved = L.roster(t).filter(p => T.since(p)); for (const p of moved) assert.ok(L.s.news.some(n => n.people[0] === p.id && /getting better|slipping/.test(told(n.text))) || p.hurts || p.inj, p.name); });
});
test('four weeks pass between one count and the next', () => { const L = started(5), n = []; const month = L.training.month; L.training.month = function () { n.push(L.s.day); return month.call(this); }; season(L); assert.deepEqual(n, [27, 55, 83, 111, 139, 167]); });
test('minutes, teachers, work and an older leader all help', () => {
  const L = league(5), T = L.training, p = young(L), base = T.year(p, .5); assert.ok(T.year(p, 1) > base * 1.2 && T.year(p, 0) < base * .8); const c = L.staff.at(3, 'assistant'); c.r.teach = 95; L.staff.pars = {}; const good = T.pace(p); c.r.teach = 45; L.staff.pars = {}; assert.ok(good > T.pace(p) + .2);
  const men = L.people.all.filter(q => q.tid >= 0), taught = men.filter(q => T.mentor(q)); assert.ok(taught.length > 20 && taught.length < men.length * .3); for (const q of taught) { const { q: m } = T.mentor(q); assert.equal(m.tid, q.tid); assert.ok(L.people.age(m) >= 28 && L.people.age(q) < 25); }
  const [hard, lazy] = [1, -1].map(k => men.reduce((a, b) => trait(b, 'work') * k > trait(a, 'work') * k ? b : a)); assert.ok(T.why(hard).some(x => /Works harder|Looks after/.test(x[0]))); assert.ok(T.why(lazy).some(x => /Doesn’t work/.test(x[0])));
});
test('what he works on is what gets better', () => { const L = league(5), grew = focus => { L.s.rng = 4; const p = young(L, { focus }), a = { ...p.a }; for (let i = 0; i < 6; i++) L.training.step(p, 1); assert.equal(p.ovr, 78); return sum(FOCUS.shooting[1], k => p.a[k] - a[k]); }; assert.ok(grew('shooting') > grew('defense') + 8); });
test('a man who is out for months learns nothing', () => { const L = started(5), p = young(L); p.inj = { name: 'Broken hand', days: 300, was: 300, cost: 0, dtd: false, play: false }; for (let i = 0; i < 6; i++) L.training.month(); assert.ok(p.ovr <= 72); });
test('a season and a summer together are about one year’s growth, not two', () => {
  const L = league(5), T = L.training, runs = 160, total = sum(Array.from({ length: runs }), () => { const p = young(L); L.s.rng += 7; const all = p.pot - p.ovr; p.st = { gp: 60, min: 0 }; for (let i = 0; i < 6; i++) { const d = T.year(p, .5) * .6 / 6; p.due += d; } T.step(p, Math.max(1, Math.round(p.due))); p.due = 0; p.born--; L.people.grow(p, .5); const d = p.ovr - 72; L.contracts.waive(p); delete L.s.players[p.id]; return d / all; }) / runs; assert.ok(total > .15 && total < .42, `${total}`);
});
test('counting starts again every year', () => { const L = year(league(6, 3, { gm: true })); for (const p of L.people.all) if (p.tid > -2) { assert.equal(L.training.since(p), 0); assert.equal(p.due, 0); } });
test('a league from before this carries on in the middle of a season', () => { const L = days(started(21), s => s.day >= 40); for (const p of L.people.all) for (const k of ['base', 'mk', 'due', 'came', 'home']) delete p[k]; days(L, s => s.day >= 90); assert.ok(L.people.all.some(p => L.training.since(p)), 'changes show'); assert.ok(L.people.all.every(p => Number.isFinite(L.training.since(p)) && Number.isFinite(p.ovr))); });
