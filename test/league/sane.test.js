// Whole leagues run for years with every deal watched: nobody should do anything a real club or player never would.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { TEAMS } from '../../src/game/league.js';
import { founders, strength } from '../../src/league/founders.js';
import { play, side } from '../../src/league/quick.js';
import { tally } from '../../src/league/books.js';
import { gets } from '../../src/league/trades.js';
import { league, season, sum, year } from './helpers.js';
import { told } from '../../src/i18n.js';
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
  T.make = function (d) { traded.push({ at: `${s.season} ${s.phase}`, ok: this.legal(d), out: d.men.flat().map(id => L.people.get(id)).filter(p => p.inj && p.inj.days > 45).map(p => p.name), giver: d.t.slice(1).every((_, i) => this.judge(d, i + 1).ok), lost: d.men.map((l, i) => Math.max(0, ...l.map(id => M.value(L.people.get(id), d.t[i])))), got: d.t.map((t, i) => { const g = gets(d, i); return sum(g.men, id => M.value(L.people.get(id), t)) + sum(g.picks, id => M.pick(this.pick(id), t, d.terms?.[id] ?? null, t)); }) }); return make.call(this, d); };
  let short = 0; for (let y = 0; y < 6; y++) { year(L, at => { if (at === 'draft') for (const t of s.teams) if (C.payroll(t.id) > C.ceiling(t.id) * 1.04) short++; }); best.push(sort(L.people.all.filter(p => p.tid >= 0).map(p => p.ovr)).reverse()); }
  test('plenty happened', () => { assert.ok(signed.length > 600, `${signed.length}`); assert.ok(traded.length > 60, `${traded.length}`); });
  test('no star in his prime plays for the minimum', () => { const l = signed.filter(x => x.ovr >= 84 && x.prime && x.how === 'min'); assert.deepEqual(l, []); });
  test('a star is paid like one, or signs for a single year and tries again', () => { const l = signed.filter(x => x.ovr >= 84 && x.prime), low = l.filter(x => x.pay < x.worth * .6); assert.ok(l.length > 25, `${l.length}`); assert.ok(low.length <= l.length * .05, JSON.stringify(low)); for (const x of low) assert.equal(x.years, 1, JSON.stringify(x)); });
  test('nobody ordinary is paid like a star', () => { assert.deepEqual(signed.filter(x => x.ovr < 78 && x.pay > .16), []); });
  test('clubs trade by the rules, leave men out for months alone, and never give a good man away', () => { for (const x of traded) { assert.ok(x.ok, x.at); assert.deepEqual(x.out, [], x.at); for (const i of x.lost.keys()) if (x.lost[i] > 5) assert.ok(x.got[i] > x.lost[i] * .4, JSON.stringify(x)); } });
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
describe('a season’s numbers', () => {
  const L = league(14, 3, { gm: true }), { s } = L, nights = [], enter = L.books.enter; L.books.enter = function (g, r) { for (const l of r.box) nights.push(...l); return enter.call(this, g, r); }; season(L);
  const games = s.games.filter(g => g.hs != null && !g.po), men = L.people.all.filter(p => p.tid >= 0 && p.st && p.st.gp >= 50), per = (p, k) => p.st[k] / p.st.gp;
  test('big nights come along, but not every night', () => {
    const three = nights.filter(q => ['pts', 'reb', 'ast', 'stl', 'blk'].filter(k => q[k] >= 10).length > 2).length, out = nights.filter(q => q.pf >= 6).length, fifty = nights.filter(q => q.pts >= 50).length; assert.ok(three > 8 && three < 160, `${three} triple-doubles`); assert.ok(out < 330, `${out} fouled out`); assert.ok(fifty < 30, `${fifty} nights of fifty`); assert.ok(Math.max(...nights.map(q => q.reb)) < 40); assert.ok(Math.max(...men.map(p => per(p, 'reb'))) < 17.5); assert.ok(Math.max(...men.map(p => per(p, 'pts'))) < 38);
  });
  test('stars play the minutes stars play', () => { const l = men.map(p => per(p, 'min')).sort((a, b) => b - a); assert.ok(l[0] < 39.5, `${l[0]}`); assert.ok(l.filter(x => x >= 35).length < 45); assert.ok(L.people.all.filter(p => p.st && p.st.gp === 82).length < 40); });
  test('some big men pass and some guards rebound', () => { const c = men.filter(p => p.pos === 4 && per(p, 'min') > 26), g = men.filter(p => p.pos === 0 && per(p, 'min') > 26); assert.ok(Math.max(...c.map(p => per(p, 'ast'))) > 3.5); assert.ok(Math.max(...g.map(p => per(p, 'reb'))) > 4.5); assert.ok(sum(g, p => per(p, 'ast')) / g.length > sum(c, p => per(p, 'ast')) / c.length * 1.7); });
  test('a few games in a hundred go to overtime', () => { const k = games.filter(g => g.ot).length / games.length; assert.ok(k > .03 && k < .09, `${k}`); });
  test('the standings spread out like real ones', () => { const w = s.teams.map(t => t.w), sd = Math.sqrt(sum(w, x => (x - 41) ** 2) / 30); assert.ok(sd > 8 && sd < 16, `${sd}`); });
});
describe('people', () => {
  test('putting the roster right always leaves one that may play, however many are hurt', () => { for (let hurt = 0; hurt < 13; hurt++) { const L = league(10 + hurt, 2), t = 2; L.tidy(); L.open(); for (let i = 0; i < 3; i++) L.contracts.sign(L.market.agents()[0], t, { pay: 2000, years: 1 }, { how: 'min', raise: .05 }); L.roster(t).sort((a, b) => a.ovr - b.ovr).slice(0, hurt).forEach(p => { p.inj = { name: 'Broken hand', days: 40, was: 40, cost: 0, dtd: false, play: false }; }); L.rotation.dirty(t); L.tidy(); assert.equal(L.illegal(), '', `${hurt} hurt`); } });
  test('nobody retires with a year still to be paid', () => { const L = league(3), p = L.roster(0)[0]; p.born = L.s.season - 38; p.con = { from: L.s.season, y: [20000, 20000], opt: null, optAt: 0, kind: 'std' }; for (let i = 0; i < 50; i++) assert.equal(L.people.retires(p), false); });
  test('an unhappy star on a bad team asks out', () => { const L = league(3), p = L.roster(5).sort((a, b) => b.ovr - a.ovr)[0]; L.tidy(); L.open(); p.ovr = 86; const t = L.s.teams[5]; t.w = 4; t.l = 26; p.st = null; for (let i = 0; i < 30; i++) L.people.stir(); assert.ok(p.mor < 47, `${p.mor}`); for (let i = 0; i < 60 && !p.asked; i++) L.restless(); assert.ok(p.asked); });
  test('a month out doesn’t cost the best man in the league his All-Star place', () => { const L = league(14, 3), { s } = L; season(L); const p = L.people.get(s.awards.mvp), n = s.teams[p.tid].w + s.teams[p.tid].l, k = .6 * n / p.st.gp; for (const x in p.st) p.st[x] *= k; p.acc = []; L.books.allStars(); assert.ok(s.stars.flat().includes(p.id)); });
  test('news reads like English', () => { const L = league(3); assert.equal(L.medical.outFor({ days: 14 }), 'out about two weeks'); assert.equal(L.medical.outFor({ days: 8 }), 'out about a week'); const g = { h: 0, a: 1 }, p = L.roster(0)[0]; L.books.best(p, { pts: 51, reb: 1, ast: 0, stl: 0, blk: 0 }, g, 0); assert.match(told(L.s.news[0].text), /51 points, 1 rebound and no assists/); });
});
describe('under a hard cap', () => {
  // the user's club at its first apron, so many thousands short of it, with so many men
  const tight = (n, by) => { const L = league(3), { s } = L, C = L.contracts, t = s.user; L.tidy(); L.open(); L.mine.hard = 'apron1'; while (L.roster(t).length > n) C.waive(L.roster(t).at(-1)); const p = L.roster(t)[0]; p.con.y[s.season - p.con.from] += C.lines.apron1 - C.payroll(t) - by; return L; };
  test('a club that can’t pay a fourteenth man may go on with thirteen', () => { const L = tight(13, 200); assert.equal(L.illegal(), ''); L.tidy(); assert.equal(L.mine.men.length, 13); assert.ok(L.contracts.payroll(L.s.user) <= L.contracts.lines.apron1); });
  test('with twelve it may still sign somebody for the minimum', () => { const L = tight(12, 200), C = L.contracts, p = L.market.agents()[0]; assert.notEqual(L.illegal(), ''); assert.equal(C.how(L.s.user, p, C.least(p), 1).way.how, 'min'); assert.ok(!C.how(L.s.user, p, C.least(p) * 2, 1).way); L.tidy(); assert.equal(L.illegal(), ''); });
  test('nobody claims a man he has no room for', () => { const L = league(3), { s } = L, C = L.contracts; L.tidy(); L.open(); const p = L.roster(0).sort((a, b) => b.ovr - a.ovr)[0]; p.con = { from: s.season, y: [C.least(p)], opt: null, optAt: 0, kind: 'min' }; for (const t of s.teams) { while (t.men.length > 14) C.waive(L.roster(t.id).at(-1)); } assert.ok(L.market.claim(p)); for (const t of s.teams) { t.hard = 'apron1'; const q = L.roster(t.id).find(x => x !== p); q.con.y[s.season - q.con.from] += Math.max(0, C.lines.apron1 - C.payroll(t.id) - 10); } assert.ok(!L.market.claim(p)); });
});
describe('clubs making room for a star', () => {
  test('they only give up picks when he then signs', () => {
    let paid = 0; for (let seed = 1; seed < 9; seed++) {
      // a free star, in a summer when no club has the room for him as it stands
      const L = league(seed, 3), { s, market: M, trades: T, contracts: C } = L; s.phase = 'fa'; s.day = 8; const p = L.people.create(seed % 5, 27, 90, 90, { exp: 7 }); for (const t of s.teams) { const short = C.room(t.id) - s.cap * .15; if (short > 0) t.dead.push({ id: 0, name: 'Nobody', from: s.season, y: [Math.round(short)] }); }
      let made = 0; const make = T.make.bind(T); T.make = d => { made++; return make(d); }; const ok = M.makeRoom(p); if (made) { paid++; assert.ok(ok && p.tid >= 0, `seed ${seed}, ${made} trades`); assert.ok(made < 4); }
    }
    assert.ok(paid > 1, `it came up ${paid} times`);
  });
});
describe('the vote', () => {
  test('a high scorer on a good team goes before a man who only passes', () => { const L = league(3), { s } = L, [a, b] = L.roster(0), line = o => ({ gp: 50, min: 1700, pts: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0, orb: 0, reb: 200, ast: 200, stl: 50, blk: 20, tov: 120, pf: 100, pm: 0, ...o }); s.teams[0].w = 40; s.teams[0].l = 15; a.ovr = b.ovr = 82; a.st = line({ pts: 1400, fgm: 500, fga: 1060 }); b.st = line({ pts: 470, fgm: 190, fga: 470, ast: 575 }); assert.ok(L.books.value(a) > L.books.value(b) + 5); });
});
describe('the Hall of Fame', () => {
  const done = o => ({ name: 'A Man', pos: 1, y: 2030, t: 0, gp: 900, pts: 9000, reb: 3000, ast: 2000, acc: [], ...o }), stars = n => Array.from({ length: n }, (_, i) => `All-Star ${2020 + i}`);
  test('honours are counted by name', () => assert.deepEqual(tally(['MVP 2030', 'All-Star 2030', 'All-Star 2031']), { MVP: ['2030'], 'All-Star': ['2030', '2031'] }));
  test('greats go in and good players don’t, the latest first', () => { const L = league(3); L.s.legends = [done({ name: 'Early', y: 2030, pts: 24000, acc: [...stars(9), 'MVP 2028'] }), done({ name: 'Solid', pts: 16000 }), done({ name: 'Ring', acc: ['Champion 2028', 'Champion 2029', 'Champion 2030'] }), done({ name: 'Late', y: 2033, pts: 22000, acc: [...stars(8), 'All-League first team 2029'] })]; assert.deepEqual(L.books.hall().map(x => x.name), ['Late', 'Early']); });
  test('the news says so when he retires', () => { const L = league(3), p = L.roster(0)[0]; p.acc = [...stars(10), 'MVP 2027', 'MVP 2028']; p.hist = [{ y: 2025, t: 0, o: 90, gp: 800, pts: 20000, reb: 5000, ast: 4000 }]; L.retire(p); assert.match(told(L.s.news[0].text), /goes into the Hall of Fame/); assert.equal(L.books.hall()[0].name, `${p.first} ${p.name}`); });
});
describe('keeping a star', () => {
  // a summer day with one star out of contract and his club free to pay him
  const summer = () => { const L = league(5, 3), { s } = L, t = 8, p = L.roster(t).sort((a, b) => b.ovr - a.ovr)[0]; s.phase = 'fa'; s.day = 0; p.ovr = 90; p.pot = 90; p.born = s.season - 27; p.exp = 8; p.bird = 5; p.last = Math.round(s.cap * .25); p.con = null; L.move(p, -1); p.rights = t; return { L, s, t, p }; };
  const paid = (L, t, y) => L.roster(t).forEach(x => { x.con = { from: L.s.season, y: [y], opt: null, optAt: 0, kind: 'space' }; });
  test('however much his club wants him, it offers no more than the most he may be paid, and it does offer', () => { const { L, s, t, p } = summer(); for (let i = 0; i < 21; i++) { s.season++; p.born++; paid(L, t, 5000); const b = L.market.bid(t, p); assert.ok(b, `year ${i}`); assert.ok(b.pay > s.cap * .15 && b.pay <= s.cap * .35 + 1, `${b.pay}`); } });
  test('a club doesn’t hard-cap itself out of its own star', () => { const { L, s, t } = summer(), C = L.contracts, q = L.people.create(0, 26, 79, 79, { exp: 5 }); paid(L, t, 5000); L.roster(t)[0].con.y[0] += Math.round(C.lines.cap * 1.02) - C.payroll(t); assert.ok(C.ways(t, q).some(w => w.hard), 'an exception is there'); const b = L.market.bid(t, q); assert.ok(!b || !b.way.hard, b && b.way.how); });
  test('a full summer roster doesn’t keep a club with room from a star', () => { const { L, s, p } = summer(), u = 12, C = L.contracts; while (L.roster(u).length < 20) C.sign(L.people.create(1, 24, 66, 68), u, { pay: 1200, years: 1 }, { how: 'min', raise: .05 }); paid(L, u, 1200); s.teams[u].dead = []; p.rights = null; assert.ok(C.room(u) > s.cap * .3); assert.ok(L.market.bid(u, p)); });
});
