// Being one of the players: how he comes in, what the coach makes of him, how he grows, moves and stops.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { NEUTRAL, newcomer } from '../../src/game/league.js';
import { Franchise } from '../../src/league/franchise.js';
import { Career, LAST, PLANS, STARTS, judge, mark } from '../../src/league/career.js';
import { ROSTER } from '../../src/league/rules.js';
import { Dice } from '../../src/league/dice.js';
import { days, playoffs, season, sum } from './helpers.js';
const copy = L => new Franchise(JSON.parse(JSON.stringify(L.s)));
const born = (seed, pos = 2, start = 'first', club = null) => { const d = new Dice({ rng: seed }); return Franchise.create({ seed, career: { man: newcomer(() => d.next(), 'me', 5 + pos, 74, NEUTRAL), start, club } }); };
const first = born(3), opened = copy(first); opened.open();

describe('the first day', () => {
  for (const [k, [, [lo, hi], ovr, pot]] of Object.entries(STARTS)) test(`${k}: rated and picked as it says, and his club has room for him`, () => {
    const L = born(11, 1, k), { p, me } = L.career; assert.equal(p.ovr, ovr); assert.equal(p.pot, pot); assert.ok(p.draft.n >= lo && p.draft.n <= hi); assert.equal(L.people.age(p), 19); assert.equal(p.tid, L.s.user); assert.ok(L.mine.men.includes(p.id)); assert.ok(L.mine.men.length <= ROSTER.max); assert.equal(L.mine.dead.length, 0, 'whoever made way costs nothing'); assert.ok(L.contracts.salary(p) > 0); assert.equal(me.asks.length, 2);
  });
  test('he goes to the club he asked for', () => assert.equal(born(4, 0, 'top', 17).s.user, 17));
  test('nobody decides anything for his club but its front office', () => { assert.equal(first.boss, -1); assert.equal(first.illegal(), ''); assert.equal(first.barred(), ''); });
  test('a league without a career is as it was', () => { const L = Franchise.create({ seed: 3, user: 9 }); assert.equal(L.s.me, undefined); assert.equal(L.boss, 9); assert.equal(L.career.p, null); assert.ok(!L.career.free); });
});

describe('the coach', () => {
  const at = (trust, playoffs) => { const L = copy(opened); L.s.me.trust = trust; L.rotation.dirty(L.s.user); return L.rotation.auto(L.s.user, playoffs).min[L.s.me.id]; };
  test('gives him more minutes the more he trusts him, and always a few', () => { assert.ok(at(90) > at(50) + 3 && at(50) >= at(5), `${at(5)}, ${at(50)}, ${at(90)}`); for (const t of [0, 100]) for (const p of [false, true]) { const m = at(t, p); assert.ok(m >= 1.5 && m < 42, `${m} minutes with a trust of ${t}`); } });
  test('always has him in uniform', () => { const L = copy(opened), p = L.career.p; L.s.me.trust = 0; L.career.level(p, 50); L.rotation.dirty(p.tid); const { five, bench } = L.rotation.of(p.tid); assert.ok([...five, ...bench].indexOf(p.id) < 13); });
  test('asks for two different things, less of them in a short game', () => { const { asks } = opened.s.me; assert.equal(asks.length, 2); assert.notEqual(asks[0].k, asks[1].k); assert.equal(Career.due({ k: 'pts', n: 20 }, 720), 5); assert.equal(Career.due({ k: 'pts', n: 2 }, 180), 1); assert.equal(Career.due({ k: 'pts', n: 20 }, 2880), 20); });
  test('knows whether he did them', () => {
    const q = { pts: 12, reb: 3, ast: 1, stl: 1, blk: 1, tov: 2, fgm: 5, fga: 10, pm: 4 }, ok = (k, n, won) => Career.done({ k }, n, q, won); for (const [k, n] of [['pts', 12], ['reb', 3], ['ast', 1], ['stops', 2], ['care', 2], ['eye', 1], ['edge', 1]]) { assert.ok(ok(k, n), k); } for (const [k, n] of [['pts', 13], ['reb', 4], ['ast', 2], ['stops', 3], ['care', 1]]) assert.ok(!ok(k, n), k); assert.ok(ok('win', 1, true) && !ok('win', 1, false)); assert.ok(!Career.done({ k: 'care' }, 3, null), 'not without having played');
  });
  test('measures every man by what men like him do', () => { // the numbers in fair() come from here
    const L = Franchise.create({ seed: 8, user: 2 }), l = []; L.tidy(); L.open(); const { enter } = L.books; L.books.enter = function (g, r) { for (const q of r.box.flat()) if (q.min > 8) { const p = L.people.get(q.id); l.push([judge({ ...p, st: null }, q), p.pos, p.ovr]); } enter.call(this, g, r); }; days(L, s => s.day >= 24);
    const mean = a => sum(a, x => x[0]) / a.length; assert.ok(l.length > 1500); assert.ok(Math.abs(mean(l)) < .2, `${mean(l)}`); for (let i = 0; i < 5; i++) assert.ok(Math.abs(mean(l.filter(x => x[1] === i))) < .35, `position ${i}: ${mean(l.filter(x => x[1] === i))}`); for (const [lo, hi] of [[70, 76], [76, 82], [82, 90]]) { const m = mean(l.filter(x => x[2] >= lo && x[2] < hi)); assert.ok(Math.abs(m) < .35, `${lo} to ${hi}: ${m}`); } assert.equal(mark(2), 'A+'); assert.equal(mark(0), 'B-'); assert.equal(mark(-3), 'F');
  });
  test('meets a new man halfway', () => { const L = copy(opened), { me } = L.s; me.trust = 90; me.coach = -5; L.career.meet(); assert.ok(me.trust > 60 && me.trust < 80); const now = me.trust; L.career.meet(); assert.equal(me.trust, now); });
});

describe('getting better', () => {
  test('costs points, more for what is already good', () => {
    const L = copy(opened), { career: C } = L, { me } = L.s, { p } = C; p.a.mid = 65; p.a.three = 85; assert.ok(C.cost('three') > C.cost('mid')); assert.ok(C.cost('jmp') > 0); me.points = C.cost('mid') - 1; assert.equal(C.raise('mid'), false); assert.equal(p.a.mid, 65); me.points++; assert.ok(C.raise('mid')); assert.equal(p.a.mid, 66); assert.equal(me.points, 0); p.a.mid = 99; me.points = 999; assert.equal(C.raise('mid'), false); const was = C.cost('three'); p.pot = p.ovr; assert.equal(C.cost('three'), was * 2);
  });
  test('they can be spent for him, over several ratings', () => { const L = copy(opened), { career: C } = L, was = C.p.ovr; L.s.me.points = 160; const up = C.spend(); assert.ok(Object.keys(up).length > 2, JSON.stringify(up)); assert.ok(C.p.ovr >= was + 2 && C.p.ovr <= was + 7, `${was} to ${C.p.ovr}`); assert.ok(L.s.me.points >= 0 && L.s.me.points < 30); });
  test('never comes by itself, but age still takes its share', () => {
    const L = copy(opened), { career: C } = L, { p } = C, was = { ...p.a }; for (let i = 0; i < 6; i++) L.training.month?.(p); C.grow(p, .5); assert.ok(Object.keys(was).every(k => p.a[k] <= was[k])); assert.ok(L.s.me.points > 30, 'a summer of work brings points'); p.born -= 17; p.exp = 17; const old = p.ovr; for (let i = 0; i < 4; i++) { p.born--; C.grow(p, .5); } assert.ok(p.ovr < old - 2, `${old} to ${p.ovr} in his late thirties`);
  });
  test('what he does with his free days changes something', () => { const after = plan => { const L = copy(opened); Object.assign(L.s.me, { plan, points: 0 }); L.career.p.tir = 40; L.mine.chem = 50; L.career.week(); return { points: L.s.me.points, trust: L.s.me.trust, tir: L.career.p.tir, chem: L.mine.chem }; }, r = Object.fromEntries(Object.keys(PLANS).map(k => [k, after(k)])); assert.ok(r.skill.points > r.film.points && r.film.points > r.rest.points); assert.ok(r.film.trust > r.skill.trust); assert.ok(r.team.chem > r.skill.chem); assert.ok(r.rest.tir < r.skill.tir); });
});

describe('a game he plays on the floor', () => {
  const L = copy(opened); days(L, () => !!L.today()); const { p } = L.career, g = L.today(), us = g.h === L.s.user ? 0 : 1, line = (id, q) => [id, { min: 20, pts: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0, orb: 0, reb: 0, ast: 0, stl: 0, blk: 0, tov: 0, pf: 0, pm: 0, ...q }];
  const live = { score: us ? [30, 36] : [36, 30], len: 720, share: 1, hurt: [], ot: 0, quarters: [[9, 9], [9, 9], [6, 6], us ? [6, 12] : [12, 6]], spots: [], box: Object.fromEntries([g.h, g.a].flatMap((t, i) => L.rotation.of(t).five.map(id => line(id, i === us ? { pts: 6, fgm: 3, fga: 6, reb: 2 } : { pts: 6, fgm: 3, fga: 7, reb: 2 }))).concat([line(p.id, { min: 24, pts: 12, fgm: 6, fga: 8, reb: 1, ast: 4, tov: 0, pm: 8 })])) };
  test('goes into the books as he played it, and his side’s totals and the score stay', () => {
    const M = copy(L), G = M.today(), box = { blank: null }; let before; const { square } = M.career; M.career.square = function (a, r, x) { before = structuredClone(r); return square.call(this, a, r, x); }; const r = M.playDay(live), after = M.stats.box(G)[us]; assert.equal(r.mine, G); assert.deepEqual(box, { blank: null });
    const shots = M.charts.of(G)[us];
    for (const row of after) {
      const mine = shots.filter(x => x.id === row.id), threes = mine.filter(x => x.pts === 3);
      assert.deepEqual([mine.length, mine.filter(x => x.made).length, threes.length, threes.filter(x => x.made).length], [row.fga, row.fgm, row.tpa, row.tpm]);
    }
    const q = after.find(x => x.id === p.id); assert.ok(q.fgm > q.fga * .55 && q.pts >= 24, JSON.stringify(q)); assert.ok(q.ast >= 7 && q.tov <= 1); assert.ok(q.reb >= q.orb && q.fga >= q.fgm && q.fgm >= q.tpm && q.pts === 2 * q.fgm + q.tpm + q.ftm);
    for (const k of ['pts', 'fgm', 'fga', 'tpm', 'tpa', 'ftm', 'fta', 'orb', 'reb', 'ast', 'stl', 'blk', 'tov']) assert.equal(sum(after, x => x[k]), sum(before.box[us], x => x[k]), k); assert.ok(after.every(x => Object.values(x).every(v => typeof v !== 'number' || v >= 0 || v === x.pm))); assert.equal(sum(after, x => x.pts), us ? G.as : G.hs); assert.ok(us ? G.as > G.hs : G.hs > G.as);
  });
  test('counts what he did before it was cut short, and the rest as simulated', () => {
    const made = (share, len = 720) => { const M = copy(L), G = M.today(), n = Math.round(8 * share), box = structuredClone(live.box); for (const q of Object.values(box)) q.min *= share; Object.assign(box[p.id], { min: 36 * share, fgm: n, fga: n, pts: 2 * n, reb: 0, ast: 0 }); M.playDay({ ...live, len, share, box, quarters: [], score: live.score.map(x => Math.round(x * share)) }); return M.stats.box(G)[us].find(x => x.id === p.id).fgm; };
    const [all, half, bit] = [1, .5, .125].map(s => made(s)); assert.ok(half > all / 2 && half < all, `${half} of ${all}`); assert.ok(bit < half); assert.ok(made(.5, 2880) >= 4);
  });
  test('is judged by what he did on the floor, and pays', () => { const M = copy(L), G = M.today(), { me } = M.s; me.asks = [{ k: 'ast', n: 14 }, { k: 'pts', n: 60 }]; const { trust, points } = me; M.playDay(live); assert.equal(me.last.g, G.i); assert.equal(me.last.live, 1); assert.deepEqual(me.last.asks.map(a => [a.n, a.ok]), [[4, true], [15, false]]); assert.ok(me.trust > trust && me.points > points); assert.match(me.last.mark, /^[AB]/); assert.equal(me.log.length, M.s.me.log.length); assert.ok(me.asks.length === 2 && me.asks !== me.last.asks, 'and there is something new to do'); });
});

describe('his club and others', () => {
  test('a trade he asks for takes him, his page and nobody else’s opinion along', () => {
    const L = copy(opened), { career: C } = L, { me } = L.s, was = L.s.user, trust = me.trust; assert.ok(L.trades.barred(C.p)); C.ask(-1); assert.ok(me.trust < trust); assert.equal(L.trades.barred(C.p), ''); days(L, s => s.user !== was || s.day >= 20); let i = 0; while (L.s.user === was && i++ < 40) C.shop(); assert.notEqual(L.s.user, was); assert.equal(C.p.tid, L.s.user); assert.equal(me.to, null); assert.equal(me.trust, 50); assert.ok(L.flags.some(f => f.kind === 'me')); assert.ok(L.roster(was).length >= 13); days(L, s => s.day >= 40);
  });
  test('he can think better of it', () => { const L = copy(opened), C = L.career, { trust } = L.s.me; C.ask(5); C.takeBack(); assert.equal(L.s.me.to, null); assert.ok(L.s.me.trust < trust); assert.ok(!C.p.asked); });
  const ended = born(4); ended.open(); // A club makes an offer in the first week.
  { const p = ended.career.p; p.con = { from: ended.s.season, y: [5000], opt: null, optAt: 1, rookie: false, kind: 'min' }; p.exp = 5; p.bird = 2; ended.s.me.trust = 60; playoffs(season(ended)); }
  test('the season is his own, not the owner’s', () => { const { review } = ended.s; assert.equal(ended.s.phase, 'end'); assert.ok(Array.isArray(review.won)); assert.equal(review.w + review.l, 82); assert.ok(!ended.s.fired); const { st } = ended.career.p; assert.ok(st.gp > 20); });
  const summer = copy(ended); summer.toDraft(); summer.toOptions();
  test('the draft and the contracts of the others go by without him', () => { assert.ok(summer.draft.done); assert.equal(summer.s.phase, 'opts'); assert.ok(!summer.s.todo.some(o => summer.people.get(o.id)?.tid === summer.s.user && o.take == null)); });
  test('his club offers to keep him if the coach likes him', () => { assert.ok(summer.s.me.extension, 'an offer'); const L = copy(summer), { pay, years } = L.s.me.extension, { p } = L.career; L.career.extend(); assert.equal(p.con.y.length, 1 + years); assert.equal(p.con.y[1], pay); L.toFreeAgency(); assert.ok(!L.career.free); assert.equal(p.tid, L.s.user); const M = copy(ended); M.s.me.trust = 10; M.toDraft(); M.toOptions(); assert.equal(M.s.me.extension, null); });
  const free = copy(summer); free.toFreeAgency();
  test('without one he is free: clubs make offers, he signs one and goes there', () => {
    const L = copy(free), { career: C } = L, { me } = L.s; assert.ok(C.free); assert.ok(me.paid >= 5000); for (let i = 0; i < 6 && !me.offers.length; i++) L.summerDay(); assert.ok(me.offers.length, 'an offer within a week'); assert.ok(!L.market.agents().includes(C.p), 'nobody signs him behind his back'); const o = me.offers.at(-1), r = C.sign(o); assert.equal(r.why, undefined); assert.equal(C.p.tid, r.t); assert.equal(L.s.user, r.t); assert.equal(C.p.con.y[0], o.pay); assert.equal(me.offers.length, 0); while (L.s.phase === 'fa') L.summerDay(); assert.equal(C.p.tid, r.t); assert.equal(L.open(), '');
  });
  test('each club can be asked for more once', () => { const L = copy(free), { career: C } = L, { me } = L.s; for (let i = 0; i < 6 && !me.offers.length; i++) L.summerDay(); const seen = new Set(); for (const o of me.offers.slice()) { const { pay } = o, r = C.haggle(o); seen.add(r); assert.ok(r > 0 ? o.pay > pay : o.pay === pay); assert.equal(me.offers.includes(o), r >= 0); assert.equal(C.haggle(o), 0); } assert.ok(seen.size); });
  test('if he signs nothing he still has a club when camp opens', () => { const L = copy(free); while (L.s.phase === 'fa') L.summerDay(); assert.equal(L.s.phase, 'pre'); assert.equal(L.career.p.tid, L.s.user); assert.ok(L.career.p.con); assert.equal(L.open(), ''); days(L, s => s.day > 3); });
  test('an option of his own is his to decide', () => { for (const take of [true, false]) { const L = copy(ended), { p } = L.career; p.con = { from: L.s.season, y: [5000, 5200], opt: 'player', optAt: 1, rookie: false, kind: 'space' }; L.toDraft(); L.toOptions(); assert.ok(L.s.me.option); L.career.decide(take); L.toFreeAgency(); assert.equal(L.career.free, !take); if (take) assert.equal(L.contracts.salary(p), 5200); } });
  test('it all ends when he says so, or when he is too old', () => {
    const L = copy(ended), { p } = L.career, { id } = p; L.career.retire(); assert.equal(L.career.p, null); assert.equal(L.s.me.over.p.id, id); assert.ok(!L.roster(L.s.user).some(q => q.id === id)); assert.ok(Franchise.check(JSON.parse(JSON.stringify(L.s)))); assert.equal(L.boss, -1); const M = copy(ended); M.career.p.born = M.s.season - LAST + 1; assert.ok(M.career.old); M.toDraft(); assert.ok(M.s.me.over);
  });
});

describe('a saved career', () => {
  test('goes on just as it would have', () => { const a = copy(opened), b = copy(opened); for (const L of [a, b]) days(L, s => s.day >= 12); assert.deepEqual(a.s, b.s); });
  test('is checked when it is opened', () => { const bad = fn => { const s = JSON.parse(JSON.stringify(opened.s)); fn(s.me); return () => Franchise.check(s); }; bad(() => { })(); for (const fn of [m => { m.id = 999999; }, m => { m.trust = 'a lot'; }, m => { m.plan = 'nap'; }, m => { delete m.log; }, m => { m.over = {}; }]) assert.throws(bad(fn)); });
});
