// What a season has besides its 82 games: preseason, the League Cup, All-Star weekend and the honours of the week and the month.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { Franchise } from '../../src/league/franchise.js';
import { TEAMS } from '../../src/game/league.js';
import { CAMP, CUP, DAYS, STARS, fullDate, opening } from '../../src/league/rules.js';
import { schedule } from '../../src/league/schedule.js';
import { unpack } from '../../src/league/stats.js';
import { NAMED } from '../../src/league/weekend.js';
import { told } from '../../src/i18n.js';
import { Dice } from '../../src/league/dice.js';
import { days, league, playoffs, season, started, sum } from './helpers.js';

const until = (L, d) => days(L, s => s.phase !== 'reg' || s.day >= d);
describe('preseason', () => {
  const L = league(7), { s } = L, pre = s.extra.filter(g => g.pre);
  test('four games each before opening night, two at home, never two in a day', () => { assert.equal(s.day, -CAMP); assert.equal(pre.length, 60); for (const t of s.teams) { const l = pre.filter(g => g.h === t.id || g.a === t.id); assert.equal(l.length, 4); assert.equal(l.filter(g => g.h === t.id).length, 2); assert.equal(new Set(l.map(g => g.d)).size, 4); assert.equal(new Set(l.map(g => g.h + g.a)).size, 4); } for (const g of pre) assert.ok(g.d > -CAMP && g.d < 0); });
  test('can be played with too many men, and everybody gets a game', () => { while (L.mine.men.length < 18) L.contracts.sign(L.market.agents()[0], s.user, { pay: 2000, years: 1 }, { how: 'min', raise: .05 }); assert.ok(L.illegal()); while (!L.today()) assert.ok(!L.playDay().why); assert.ok(L.nextGame().pre); const { why, mine } = L.playDay(); assert.ok(!why); const l = L.stats.box(mine)[mine.h === s.user ? 0 : 1]; assert.ok(l.length >= 13); assert.ok(Math.max(...l.map(q => q.min)) < 30); });
  test('counts for nothing', () => { L.tidy(); assert.equal(L.open(), ''); assert.equal(s.phase, 'reg'); assert.equal(s.day, 0); assert.ok(pre.every(g => g.hs != null)); for (const t of s.teams) assert.equal(t.w + t.l, 0); for (const p of L.people.all) { assert.ok(!p.st); assert.ok(!p.hi); } assert.equal(s.records.all.night.pts, undefined); assert.ok(L.roster(s.user).some(p => p.pre && p.pre.gp)); assert.ok(L.nextGame().d >= 0); });
});
describe('the calendar with a cup in it', () => {
  test('its nights are Fridays in the autumn, and the final is in December', () => { for (let y = 2026; y < 2036; y++) { for (const d of CUP.nights) assert.match(fullDate(opening(y) + d * 864e5), /^Fri/); assert.match(fullDate(opening(y) + CUP.final * 864e5), /Dec/); assert.match(fullDate(opening(y) + STARS * 864e5), /^Fri .* Feb/); } });
  for (const seed of [1, 2, 3]) test(`still 82 each and 41 at home, with every group game on its night (seed ${seed})`, () => {
    const groups = league(seed).cup.draw().map(g => g.clubs), l = schedule(2026, new Dice({ rng: seed }), groups); assert.equal(l.length, 1230); for (const t of TEAMS) { const mine = l.filter(g => g.h === t.id || g.a === t.id); assert.equal(mine.length, 82); assert.equal(mine.filter(g => g.h === t.id).length, 41); assert.equal(new Set(mine.map(g => g.d)).size, 82); }
    const cup = l.filter(g => g.cup); assert.equal(cup.length, 60); for (const c of groups) for (const t of c) { const mine = cup.filter(g => g.h === t || g.a === t); assert.equal(mine.length, 4); assert.equal(mine.filter(g => g.h === t).length, 2); assert.deepEqual(new Set([t, ...mine.map(g => g.h === t ? g.a : g.h)]), new Set(c)); } for (const g of cup) assert.ok(CUP.nights.includes(g.d));
    for (const g of l) assert.ok(![CUP.quarters, CUP.semis, CUP.final].includes(g.d) && (g.d < STARS || g.d > STARS + 2) && g.d < DAYS); for (const a of TEAMS) for (const b of TEAMS) if (a.id < b.id && a.conf === b.conf) assert.ok(l.some(g => !g.cup && g.d > CUP.final && [g.h, g.a].includes(a.id) && [g.h, g.a].includes(b.id)), 'no game left to bring forward');
  });
});
describe('one season', () => {
  const L = season(league(3)), { s } = L, C = s.cup, K = L.cup;
  test('the best of each group and one more from each conference go through', () => { for (const c of [0, 1]) { const q = C.ties.filter(x => x.r === 2 && x.conf === c).flatMap(x => [x.hi, x.lo]); assert.equal(new Set(q).size, 4); for (const g of C.groups.filter(x => x.conf === c)) { const l = K.table(g); assert.ok(q.includes(l[0].t)); assert.equal(sum(l, x => x.w), 10); for (let i = 1; i < 5; i++) assert.ok(l[i - 1].w >= l[i].w); } } });
  test('the cup is played to the end, and only the final is on top of the 82', () => { assert.deepEqual([2, 3, 4].map(r => C.ties.filter(x => x.r === r).length), [4, 2, 1]); for (const x of C.ties) { const g = K.game(x); assert.ok(g.hs != null); assert.equal(x.won, g.hs > g.as ? g.h : g.a); assert.equal(!!g.off, x.r === 4); } for (const t of s.teams) { assert.equal(t.w + t.l, 82); assert.equal(t.hw + t.hl, 41); } assert.equal(C.champ, C.ties.find(x => x.r === 4).won); assert.equal(K.reached(C.champ), 5); assert.equal(K.reached(C.second), 4); assert.ok(L.people.get(C.mvp).acc.some(a => /^Cup MVP/.test(a))); });
  test('no club plays twice in a day after games are moved', () => { const seen = new Set(); for (const g of [...s.games, ...s.extra]) for (const t of [g.h, g.a]) { const k = `${t}/${g.d}`; assert.ok(!seen.has(k), k); seen.add(k); } });
  test('All-Star weekend: two games and two contests', () => {
    const W = s.weekend; for (const x of [W.rising, W.game]) { assert.ok(x.score[0] !== x.score[1]); const box = unpack(x.log); box.forEach((l, i) => assert.equal(sum(l, q => q.pts), x.score[i])); assert.ok(box[x.score[0] > x.score[1] ? 0 : 1].some(q => q.id === x.mvp)); } assert.ok(Math.min(...W.game.score) > 120 && Math.max(...W.game.score) < 210);
    const { three: t, dunk: d } = W; assert.equal(t.first.length, 8); assert.equal(t.last.length, 3); assert.equal(t.won, t.last[0].id); for (const r of [...t.first, ...t.last]) assert.ok(r.n >= 0 && r.n <= 40); assert.equal(d.first.length, 4); assert.equal(d.last.length, 2); assert.equal(d.won, d.last[0].id); assert.ok(d.last[0].n > d.last[1].n); for (const r of d.first) { assert.equal(r.d.length, 2); assert.equal(r.n, r.d[0][1] + r.d[1][1]); assert.ok(r.n <= 100); }
  });
  test('weeks and months are named, by conference', () => { assert.ok(s.form.weeks.length > 20); assert.deepEqual(s.form.months.map(m => m.name), ['October and November', 'December', 'January', 'February', 'March and April']); for (const m of s.form.months) m.p.forEach((x, c) => { assert.equal(TEAMS[x.t].conf, c); assert.ok(x.pts > 10); assert.ok(m.c[c].w > m.c[c].l); }); assert.equal(sum(L.people.all, p => p.named ? p.named.month : 0), 10); for (const m of s.form.months) for (const x of m.r) if (x) assert.equal(L.people.get(x.id).exp, 0); });
  test('two All-Rookie teams, of rookies', () => { const l = s.awards.rook.flat(); assert.equal(new Set(l).size, 10); for (const id of l) assert.equal(L.people.get(id).exp, 0); assert.ok(l.includes(s.awards.roy)); });
  test('the year remembers who won', () => { playoffs(L); const h = s.history[0]; assert.equal(h.cup, C.champ); assert.equal(h.cmvp.id, C.mvp); assert.equal(h.amvp.id, s.weekend.game.mvp); });
});
describe('along the way', () => {
  test('nor does he play if he is nearly fit again by Sunday', () => { const L = until(started(8), STARS - 1), { s } = L, p = s.stars[1].map(id => L.people.get(id)).find(p => !p.inj); L.medical.hurt(p, { name: 'Sprained ankle', days: 7, cost: 0 }); until(L, STARS + 3); assert.ok(s.weekend.out.includes(p.id)); const on = unpack(s.weekend.game.log).flat().map(q => q.id); assert.deepEqual(s.weekend.out.filter(id => on.includes(id)), []); });
  test('an All-Star who is hurt is replaced, and stays one', () => { const L = until(started(8), STARS - 1), { s } = L, p = L.people.get(s.stars[1][0]); assert.ok(s.day > NAMED); p.inj = { name: 'Broken hand', days: 40, was: 40, cost: 0, dtd: false, play: false }; L.rotation.dirty(p.tid); until(L, STARS + 3); assert.ok(s.weekend.out.includes(p.id)); assert.equal(s.stars[1].length, 12 + s.weekend.out.filter(id => s.stars[1].includes(id)).length); assert.ok(!unpack(s.weekend.game.log).flat().some(q => q.id === p.id)); assert.ok(p.acc.some(a => /^All-Star \d/.test(a))); });
  test('the owner likes a cup', () => { const L = league(2), { s } = L; s.goal = { text: 'Win', wins: 1, round: 0 }; s.playoffs = { champion: null, series: [] }; s.cup.champ = s.user; assert.ok(L.owner.review().lines.some(([t, n]) => /League Cup/.test(told(t)) && n > 0)); });
  test('a length chosen when it was the whole game’s becomes one of quarters', () => { for (const [was, len] of [[180, 240], [300, 720], [720, 720], [1440, 1440], [2880, 2880]]) { const { s } = league(3); s.settings.len = was; assert.equal(new Franchise(s).s.settings.len, len); } assert.equal(league(3).s.settings.len, 720); });
  test('a season begun before there was any of this plays on without a cup', () => {
    const old = state => { for (const k of ['cup', 'extra', 'weekend', 'form']) delete state[k]; delete state.settings.stopEvent; for (const g of state.games) delete g.cup; return new Franchise(JSON.parse(JSON.stringify(state))); };
    const a = old(until(started(5), 60).s); assert.equal(a.s.settings.stopEvent, true); season(a); assert.equal(a.cup.reached(3), 0); assert.ok(a.s.weekend.game); playoffs(a); assert.equal(a.s.phase, 'end'); for (const t of a.s.teams) assert.equal(t.w + t.l, 82);
    const b = old(until(started(6), STARS + 1).s); until(b, STARS + 4); assert.ok(b.s.weekend.game && !b.s.weekend.rising); const c = league(9).s; c.day = 0; const camp = old(c); assert.ok(!camp.moving); camp.tidy(); assert.equal(camp.open(), ''); assert.equal(camp.s.phase, 'reg');
  });
});
