// Shot charts over a season.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { place, pack, unpack } from '../../src/league/charts.js';
import { settle } from '../../src/league/live.js';
import { AREAS, areaOf, tally } from '../../src/game/areas.js';
import { dice } from '../../src/math.js';
import { Franchise } from '../../src/league/franchise.js';
import { league, season, started, sum } from './helpers.js';
const taken = z => z.filter((_, i) => i % 2).reduce((a, b) => a + b, 0), made = z => z.filter((_, i) => !(i % 2)).reduce((a, b) => a + b, 0), share = (z, i) => z[i * 2] / z[i * 2 + 1];
describe('a shot nobody saw', () => {
  test('gets a place that goes with what it was', () => { const R = dice(7), men = Array.from({ length: 40 }, (_, id) => ({ id, pos: id % 5, left: id % 7 === 0 })); for (const p of men) for (let i = 0; i < 200; i++) for (const good of [true, false]) { for (const [kind, ok] of [['r', a => a < 2], ['m', a => a > 1 && a < 5], ['t', a => a > 4]]) { const [x, o] = place(kind, good, p, R), a = areaOf(x, o, kind === 't'); assert.ok(ok(a), `${kind} in ${AREAS[a]}`); assert.ok(Math.abs(x) < 7.62 && o > -1.6 && o < 9.5, `${x} ${o}`); if (kind === 't') assert.ok(o < 2.75 ? Math.abs(x) > 6.69 : Math.hypot(x, o) > 7.22, `${x} ${o} is no three`); } } });
});
test('shots come back from the text they are kept as', () => { const l = [[{ id: 12, x: -7.2, o: -1.1, pts: 3, made: true }, { id: 12, x: .31, o: .72, pts: 2, made: false }, { id: 400, x: 7.5, o: 13, pts: 3, made: false }], [{ id: 3, x: 0, o: 4.5, pts: 2, made: true }]], back = unpack(pack(l)); l.forEach((side, i) => side.forEach((s, j) => { const b = back[i][j]; assert.deepEqual([b.id, b.pts, b.made], [s.id, s.pts, s.made]); assert.ok(Math.abs(b.x - s.x) <= .041 && Math.abs(b.o - s.o) <= .041); })); assert.deepEqual(unpack(pack([[], []])), [[], []]); });
describe('a season', () => {
  const L = season(league(3)), { s } = L;
  test('every shot of every man and club is in one of the areas', () => { for (const p of L.people.all) if (p.st && p.st.fga) { assert.equal(taken(p.st.z), p.st.fga); assert.equal(made(p.st.z), p.st.fgm); assert.equal(taken(p.st.z.slice(10)), p.st.tpa); } for (const t of s.teams) { assert.equal(taken(t.tot.z), t.tot.u.fga); assert.equal(made(t.tot.zo), t.tot.o.fgm); } assert.equal(taken(L.charts.league()), sum(s.teams, t => t.tot.u.fga)); });
  test('the closer the better, and corner threes are the best of the threes', () => { const z = L.charts.league(); assert.ok(share(z, 0) > .64 && share(z, 0) < .76, share(z, 0)); assert.ok(share(z, 1) > .38 && share(z, 1) < .52, share(z, 1)); for (const c of [5, 9]) for (const o of [6, 7, 8]) assert.ok(share(z, c) > share(z, o) + .01); });
  test('the shots themselves are kept for the user’s games only, and match the box score', () => { const kept = s.games.filter(g => g.sh); assert.equal(kept.length, 82); assert.ok(kept.every(g => g.h === s.user || g.a === s.user)); const g = kept[5]; L.charts.of(g).forEach((l, i) => { for (const q of g.box[i]) assert.equal(l.filter(x => x.id === q.id).length, q.fga); assert.deepEqual(tally(l).reduce((a, b) => a + b), sum(g.box[i], q => q.fga + q.fgm)); }); assert.equal(L.charts.of(s.games.find(x => !x.sh)), null); });
  test('goes into nobody’s career, and the next one starts empty', () => { const M = new Franchise(structuredClone(s)); M.books.close(); for (const p of M.people.all) { assert.equal(p.st, null); for (const h of p.hist) assert.ok(!('z' in h)); } });
});
test('a league saved before there were charts goes on', () => { const L = started(5); for (let i = 0; i < 12; i++) L.playDay(); for (const p of L.people.all) if (p.st) delete p.st.z; for (const t of L.s.teams) if (t.tot) { delete t.tot.z; delete t.tot.zo; } const M = new Franchise(structuredClone(L.s)); for (let i = 0; i < 3; i++) M.playDay(); const t = M.s.teams.find(t => t.tot && t.tot.z); assert.ok(taken(t.tot.z) > 60 && taken(t.tot.z) < t.tot.u.fga); });
describe('a game played on the floor', () => {
  const L = started(8); while (!L.today()) L.playDay(); const g = L.today(), id = L.rotation.of(g.h).five[0], spots = [{ id, x: 1.23, o: 6.1, pts: 2, made: true }, { id, x: -7.1, o: .4, pts: 3, made: false }], box = { [id]: { pts: 2, fgm: 1, fga: 2, tpm: 0, tpa: 1, ftm: 0, fta: 0, reb: 2, ast: 1, stl: 0, blk: 0, pf: 0, min: 40 } }, live = { score: [2, 0], box, share: 1, ot: 0, quarters: [], hurt: [], spots };
  test('of 48 minutes is kept shot for shot', () => assert.deepEqual(L.charts.shots(g, settle(L, g, { ...live, len: 2880 })), [spots, []]));
  test('that was shorter still has the shots he took, among the others', () => { const r = settle(L, g, { ...live, len: 1440 }), mine = L.charts.shots(g, r)[0].filter(s => s.id === id), q = r.box[0].find(b => b.id === id); assert.equal(mine.length, q.fga); assert.equal(mine.filter(s => s.made).length, q.fgm); if (q.fgm - q.tpm) assert.ok(mine.some(s => s.x === 1.23 && s.made)); if (q.tpa - q.tpm) assert.ok(mine.some(s => s.x === -7.1 && !s.made)); });
});
