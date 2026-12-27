// Statistics beyond the averages, game logs and the records.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { Franchise } from '../../src/league/franchise.js';
import { CLUB, pack, unpack, plays } from '../../src/league/stats.js';
import { ENOUGH, NIGHT, YEAR } from '../../src/league/records.js';
import { simulate } from '../../src/league/live.js';
import { blank } from '../../src/league/quick.js';
import { days, league, playoffs, season, started, sum, summer } from './helpers.js';
import { told } from '../../src/i18n.js';

const near = (a, b, by, what = '') => assert.ok(Math.abs(a - b) <= by, `${what} ${a} and ${b}`);
const L = season(league(3)), { s } = L, played = L.people.all.filter(p => p.st && p.st.gp), games = s.games.filter(g => g.hs != null);
describe('box scores', () => {
  test('come back as they were put away', () => { const r = simulate(league(4), { h: 1, a: 2 }); assert.deepEqual(unpack(pack(r.box)), r.box); });
  test('are there for every game, and add up to the score', () => { assert.equal(games.length, 1230); for (const g of games) { const box = L.stats.box(g); assert.deepEqual(box.map(l => sum(l, q => q.pts)), [g.hs, g.as]); assert.equal(sum(g.q, q => q[0]), g.hs); } });
  test('a man’s games add up to his season', () => { for (const p of [L.books.leaders('pts', 1)[0].p, ...played.slice(0, 40)]) { const l = L.stats.log(p); assert.equal(l.length, p.st.gp, p.name); for (const k of ['pts', 'reb', 'ast', 'fga', 'pm']) assert.equal(sum(l, x => x.q[k]), p.st[k]); for (let i = 1; i < l.length; i++) assert.ok(l[i - 1].g.d >= l[i].g.d); } });
});
describe('clubs', () => {
  test('totals match the standings, and what one scores another allows', () => { for (const t of s.teams) { assert.equal(t.tot.gp, 82); assert.equal(t.tot.u.pts, t.pf); assert.equal(t.tot.o.pts, t.pa); } });
  test('ratings and pace are those of a real league', () => { const all = k => s.teams.map(t => L.stats.club(t.id, k)), mean = k => sum(all(k), x => x) / 30; near(mean('off'), 114, 5); near(mean('off'), mean('def'), .2); near(mean('net'), 0, .1); near(mean('pace'), 99.5, 4); near(mean('orbs'), .28, .05); near(mean('tos'), .125, .025); });
  test('places run from the best, whichever way that is', () => { for (const k in CLUB) { const l = s.teams.map(t => [L.stats.rank(t.id, k), L.stats.club(t.id, k)]).sort((a, b) => a[0] - b[0]); assert.equal(l[0][0], 1); assert.ok(CLUB[k].low ? l[0][1] <= l[29][1] : l[0][1] >= l[29][1], k); } });
});
describe('a man', () => {
  const regulars = played.filter(p => p.st.min > 1500);
  test('true shooting and usage are what they say', () => { const q = { ...blank(), min: 36, pts: 30, fgm: 10, fga: 20, tpm: 4, ftm: 6, fta: 8, tov: 3, cm: 36, cu: 90, cp: 80, cf: 32, cr: 70, ast: 11, reb: 7, pm: 8 }, f = L.stats.figures(q); near(f.ts, 30 / (2 * 23.52), 1e-9); near(f.efg, .6, 1e-9); near(f.usg, plays(q) / 90, 1e-9); near(f.astp, .5, 1e-9); near(f.rebp, .1, 1e-9); near(f.net, 10, 1e-9); });
  test('five men share all the plays, so usage averages a fifth', () => { near(sum(played, p => L.stats.figures(p.st).usg * p.st.min) / sum(played, p => p.st.min), .2, .004); });
  test('the efficiency rating averages 15, and the best men have the best', () => { near(sum(played, p => L.stats.rating(p.st, false) * p.st.min) / sum(played, p => p.st.min), 15, .001); const l = regulars.slice().sort((a, b) => b.ovr - a.ovr), of = m => sum(m, p => L.stats.rating(p.st, false)) / m.length; assert.ok(of(l.slice(0, 20)) > of(l.slice(-20)) + 5); const top = L.books.leaders('per', 1)[0].v; assert.ok(top > 22 && top < 36, `${top}`); });
  test('leaders have played enough, and come in order', () => { for (const k of ['per', 'ts', 'usg', 'net', 'rebp']) { const l = L.books.leaders(k, 10); assert.equal(l.length, 10); for (let i = 1; i < 10; i++) assert.ok(l[i - 1].v >= l[i].v); for (const x of l) assert.ok(x.p.st.min >= 20 * x.p.st.gp); } const l = L.books.leaders('tos', 5); assert.ok(l[0].v <= l[4].v); });
  test('a trade doesn’t upset his usage', () => { const l = days(started(6), x => x.day >= 40), p = l.books.leaders('pts', 1)[0].p, was = l.stats.figures(p.st).usg; l.move(p, p.tid === 9 ? 8 : 9); near(l.stats.figures(p.st).usg, was, 1e-12); });
  test('numbers from before all this was counted don’t spoil it', () => { const p = regulars[0], q = { ...p.st }, half = { ...q }; for (const k of ['cm', 'cu', 'cp', 'cf', 'cr']) half[k] /= 2; near(L.stats.figures(half).usg, L.stats.figures(q).usg, 1e-9); const none = { ...q, cm: undefined, cu: undefined, cp: undefined, cf: undefined, cr: undefined }, f = L.stats.figures(none); assert.equal(f.usg, null); assert.ok(f.ts > 0 && f.per > 0); });
});
describe('records', () => {
  const lines = games.flatMap(g => L.stats.box(g).flat());
  test('the best nights are the best there were', () => { for (const k in NIGHT) { const l = s.records.all.night[k]; assert.equal(l.length, 10); assert.deepEqual(l.map(e => e.v), lines.map(q => q[k]).sort((a, b) => b - a).slice(0, 10)); } });
  test('each club has its own', () => { for (const t of s.teams) { const e = s.records.clubs[t.id].night.pts[0], best = Math.max(...games.filter(g => g.h === t.id || g.a === t.id).flatMap(g => L.stats.box(g)[g.h === t.id ? 0 : 1].map(q => q.pts))); assert.equal(e.v, best); assert.equal(e.t, t.id); assert.ok(e.o !== t.id); } });
  test('seasons and clubs', () => { for (const k of ['pts', 'reb', 'ast']) near(s.records.all.year[k][0].v, Math.max(...played.filter(p => p.st.gp >= ENOUGH).map(p => p.st[k] / p.st.gp)), 1e-9); for (const k in YEAR) assert.ok(s.records.all.year[k].length); const all = s.records.all; assert.equal(all.teamYear.w[0].v, Math.max(...s.teams.map(t => t.w))); assert.equal(all.team.few[0].v, Math.min(...games.flatMap(g => [g.hs, g.as]))); assert.equal(all.team.by[0].v, Math.max(...games.map(g => Math.abs(g.hs - g.as)))); assert.ok(all.teamYear.run[0].v >= 5); });
  test('the best offense scores the most and the best defense allows the least', () => { const { teamYear } = s.records.all, of = k => s.teams.map(t => L.stats.club(t.id, k)).sort((a, b) => a - b); assert.deepEqual(teamYear.off.map(e => e.v), of('off').reverse().slice(0, 10)); assert.deepEqual(teamYear.def.map(e => e.v), of('def').slice(0, 10)); for (const t of s.teams) assert.equal(s.records.clubs[t.id].teamYear.def[0].v, L.stats.club(t.id, 'def')); });
  test('nobody is told of records in the first year, when everything is one', () => assert.ok(!s.news.some(n => /record\./.test(told(n.text)))));
  test('of several men past the old mark in one season only the best is news', () => { const l = league(4), men = l.roster(4).slice(0, 3); l.s.season++; men.forEach((p, i) => { l.s.records.clubs[4].year.pts = [{ v: 10, id: 0, name: 'Nobody', t: 4, o: null, y: 2026, d: null }]; p.st = { ...blank(), gp: 82, gs: 82, pts: 82 * (20 + i) }; }); l.records.year(); const news = l.s.news.filter(n => /points a game/.test(told(n.text))); assert.equal(news.length, 1); assert.equal(l.s.records.clubs[4].year.pts[0].id, men[2].id); });
  test('later a new one is news, whoever had it first keeps it on a tie', () => { const l = league(4); l.s.season++; const [a, b] = l.roster(4), into = (p, v) => l.records.enter('night', 'pts', { v, id: p.id, name: p.name, t: 4, o: 5, y: l.s.season, d: 3 }, false, e => `${e.name} has ${e.v} points`); into(a, 50); into(b, 50); assert.equal(l.s.records.all.night.pts[0].id, a.id); assert.ok(!l.s.news.some(n => /record/.test(told(n.text)))); into(b, 61); assert.match(told(l.s.news[0].text), /has 61 points, a league record\. The old one was 50, by/); assert.equal(l.s.records.clubs[4].night.pts[0].v, 61); });
});
describe('after the season', () => {
  test('playoff games are kept apart, and the year goes into careers with its rating', () => {
    const p = L.books.leaders('pts', 1)[0].p, rating = L.stats.rating(p.st, false), top = s.records.all.night.pts[0].v; playoffs(L); assert.equal(s.records.all.night.pts[0].v, top); assert.ok(s.records.all.post.pts.length); assert.equal(sum(s.teams, t => t.ptot ? t.ptot.gp : 0), 2 * s.games.filter(g => g.po).length);
    summer(L, at => { if (at === 'fa') { assert.equal(L.stats.year, s.season - 1); assert.ok(L.stats.log(p).length); } }); const h = p.hist.find(x => !x.po); near(h.per, rating, .06); near(L.stats.career(p).per, rating, .06); assert.equal(L.stats.log(p).length, 0); assert.equal(s.teams[0].tot, null); assert.equal(L.records.careers('pts', 1)[0].v, Math.max(...L.people.all.map(q => L.books.career(q).pts)));
  });
  test('a league from before records gets them from what is known, and plays on', () => {
    const old = JSON.parse(JSON.stringify(days(started(5), x => x.day >= 30).s)); delete old.records; for (const g of old.games) if (g.log) { delete g.log; delete g.q; } for (const t of old.teams) for (const k of ['tot', 'ptot', 'long']) delete t[k]; for (const p of Object.values(old.players)) { if (p.st) for (const k of ['cm', 'cu', 'cp', 'cf', 'cr']) delete p.st[k]; if (p.hi) for (const k of ['stl', 'blk', 'tpm']) delete p.hi[k]; }
    const b = new Franchise(old), best = b.s.records.all.night.pts[0]; assert.equal(best.y, null); assert.equal(best.v, Math.max(...b.people.all.map(p => p.hi?.pts || 0))); days(b, x => x.day >= 60); const p = b.books.leaders('pts', 1)[0].p; for (const v of Object.values(b.stats.figures(p.st))) assert.ok(Number.isFinite(v)); near(b.stats.figures(p.st).usg, .3, .12); assert.ok(b.stats.club(0, 'net') != null); assert.ok(!('stl' in p.hi)); assert.ok(b.stats.log(p).length);
  });
});
