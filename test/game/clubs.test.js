// The user's changes to the clubs themselves and to the league: names, colours, uniforms and divisions, and getting all of it back after a visit.
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { CONF, DIVS, LEAGUE, TEAMS, kits } from '../../src/game/league.js';
import { CHOICES, LETTERS, clubs as C, colour, place, short, sound, title } from '../../src/game/clubs.js';
import { rosters as R } from '../../src/game/rosters.js';
import { pairings } from '../../src/league/schedule.js';
import { Franchise } from '../../src/league/franchise.js';
import { league, season, started, summer, playoffs } from '../league/helpers.js';

const all = () => JSON.stringify([LEAGUE, CONF, DIVS, TEAMS.map(({ rev, ovr, roster, ...t }) => [t, roster.map(({ rev, wears, ...p }) => p)])]), START = all(), men = () => JSON.stringify(TEAMS.map(t => t.roster.map(p => p.look)));
const again = () => { const [c, r] = JSON.parse(JSON.stringify([C.pack(), R.pack()])), now = all(); C.reset(); R.reset(); assert.equal(all(), START); assert.ok(C.load(c)); assert.ok(R.load(r)); return now === all(); };
const edit = (t, fn) => { const d = C.draft(t); fn(d); C.save(t, d); return TEAMS[t]; }, places = () => TEAMS.map(t => [t.conf, t.div]);
afterEach(() => { C.reset(); R.reset(); });

describe('a club', () => {
  test('nothing is saved until something changes, and every club passes its own check', () => { assert.equal(C.pack(), null); assert.equal(R.pack(), null); TEAMS.forEach((t, i) => assert.deepEqual(sound(C.draft(i)), C.first[i])); });
  test('what is saved is only what is different, and it all comes back', () => {
    edit(3, d => { d.city = 'Harbor'; d.court.art = 'plain'; d.emblem = LETTERS; d.logo = 'abc123'; d.coach.style = CHOICES.style[2]; }); assert.deepEqual(Object.keys(C.pack().clubs), ['3']); assert.deepEqual(Object.keys(C.pack().clubs[3]).sort(), ['city', 'coach', 'court', 'emblem', 'logo'].filter(k => C.pack().clubs[3][k]).sort()); assert.ok(C.edited(3)); assert.ok(!C.edited(4)); assert.ok(again()); assert.equal(TEAMS[3].city, 'Harbor');
  });
  test('new colours go on its men and are no edit to them', () => {
    const p = TEAMS[2].roster.find(q => q.look.shoe); edit(2, d => { d.col = ['#123456', '#abcdef', '#ff8800']; d.kits = kits(d.col); }); assert.notEqual(men(), JSON.stringify(TEAMS.map(t => t.roster.map(q => R.birth.get(q.key))))); assert.equal(R.changed, false); assert.equal(R.edited(p), false); assert.equal(R.pack(), null); assert.ok(C.usual(TEAMS[2])); assert.ok(again()); C.undo(2); assert.equal(all(), START);
  });
  test('a man who was edited or has moved keeps that when colours change', () => {
    const [p, q] = TEAMS[2].roster; const d = R.draft(p); d.name = 'Other'; R.save(p, d); R.send(q, 7); edit(2, x => { x.col = ['#123456', '#abcdef', '#ff8800']; }); edit(7, x => { x.col = ['#654321', '#fedcba', '#0088ff']; }); assert.equal(p.name, 'Other'); assert.equal(R.club(q), 7); assert.ok(again()); C.reset(); R.reset(); assert.equal(all(), START);
  });
  test('what is owed to waived men is saved, cleaned and undone', () => {
    const d = C.draft(3); d.owed = [{ name: 'Ode <b>Farrow', y: [9000.4, 4500] }, { name: ' ', y: [5] }, { name: 'Nil', y: [] }, { name: 'Bad', y: ['x', 3] }]; assert.match(C.wrong(d), /waived/); C.save(3, d); assert.deepEqual(TEAMS[3].owed, [{ name: 'Ode bFarrow', y: [9000, 4500] }]); assert.ok(C.edited(3)); const kept = JSON.parse(JSON.stringify(C.pack())); assert.deepEqual(Object.keys(kept.clubs[3]), ['owed']);
    C.reset(); assert.equal(TEAMS[3].owed, undefined); assert.ok(C.load(kept)); assert.deepEqual(TEAMS[3].owed[0].y, [9000, 4500]); const e = C.draft(3); e.owed = undefined; C.save(3, e); assert.ok(!C.edited(3)); assert.equal(C.pack(), null);
  });
  test('texts are kept clean', () => { assert.equal(title('<b>Ünder & <i>Over', 20), 'bÜnder & iOver'); assert.equal(title('a'.repeat(50), 20).length, 20); assert.equal(short('h-a l!ifax'), 'HALI'); assert.equal(colour('#0a3'), '#00aa33'); assert.equal(colour('ABCDEF'), '#abcdef'); assert.equal(colour('red'), null); assert.equal(colour(null), null); assert.equal(place('Northern  Conference '), 'Northern'); });
  test('a club needs its names, and nothing the game doesn’t have gets through', () => { const d = C.draft(1); assert.equal(C.wrong(d), ''); assert.match(C.wrong({ ...d, city: ' ' }), /city/); assert.match(C.wrong({ ...d, abbr: '-' }), /abbreviation/); for (const x of [{ col: ['red', '#fff', '#000'] }, { col: ['#fff'] }, { emblem: 30 }, { conf: 2 }, { kit: { cut: 'cape', font: 'Anton' } }, { kits: {} }, { coach: { ...d.coach, model: 'x' } }, { words: ['one'] }]) assert.throws(() => sound({ ...d, ...x })); assert.equal(sound({ ...d, logo: '"><' }).logo, null); });
  test('a save that can’t be read leaves everything as the game came', () => { const warn = console.warn; console.warn = () => { }; try { for (const d of [{ v: 2 }, { v: 1 }, { v: 1, clubs: { 0: { col: ['x'] } } }, { v: 1, clubs: { 0: { conf: 1 } } }]) { assert.equal(C.load(d), false); assert.equal(all(), START); } } finally { console.warn = warn; } });
});
describe('the league', () => {
  test('its names change, and come back', () => { C.rename({ name: 'Big League', conf: ['East Conference', ''], divs: [['One', 'Two Division', ''], ['', '', '']] }); assert.equal(LEAGUE.name, 'Big League'); assert.deepEqual([...CONF], ['East', C.names.conf[1]]); assert.deepEqual(DIVS[0], ['One', 'Two', C.names.divs[0][2]]); assert.ok(again()); });
  test('two clubs trade places, but a division always has five', () => { C.swap(0, 29); assert.deepEqual([places()[0], places()[29]], [[1, 2], [0, 0]]); assert.ok(again()); assert.throws(() => C.arrange(places().map((p, i) => i ? p : [0, 0]))); assert.throws(() => C.arrange([[0, 0]])); });
  test('undoing a club leaves it in its new division', () => { edit(0, d => { d.nick = 'Others'; }); C.swap(0, 29); C.undo(0); assert.equal(TEAMS[0].nick, C.first[0].nick); assert.equal(TEAMS[0].conf, 1); });
  test('a new league plays by the new divisions', () => { C.swap(0, 29); const L = league(3); assert.equal(L.clubs[0].conf, 1); assert.ok(L.standing(1).some(t => t.id === 0)); const n = L.s.games.filter(g => [g.h, g.a].includes(0) && [g.h, g.a].some(t => t !== 0 && TEAMS[t].conf === 1 && TEAMS[t].div === 2)).length; assert.equal(n, 16); });
  test('every club still plays 82 games, wherever the clubs are', () => { const p = places(); C.arrange(p.map((x, i) => p[(i * 7) % 30])); let z = 5; const l = pairings({ next: () => (z = z * 16807 % 2147483647) / 2147483647, int(n) { return Math.floor(this.next() * n); }, shuffle: x => x, chance: () => false, pick: x => x[0] }), n = Array(30).fill(0); for (const g of l) { n[g[0]]++; n[g[1]]++; } assert.ok(n.every(x => x === 82), n.join()); });
  test('a season under way keeps its divisions, and the next one has the new ones', () => {
    const L = started(4), before = L.clubs.map(c => [c.conf, c.div]); C.swap(0, 29); edit(1, d => { d.nick = 'Renamed'; }); assert.deepEqual(L.clubs.map(c => [c.conf, c.div]), before); assert.equal(L.clubs[1].nick, 'Renamed'); const M = new Franchise(JSON.parse(JSON.stringify(L.s))); assert.deepEqual(M.clubs.map(c => [c.conf, c.div]), before); season(M); assert.equal(M.standing(0).length, 15); assert.ok(M.standing(0).some(t => t.id === 0)); summer(playoffs(M)); assert.deepEqual([M.clubs[0].conf, M.clubs[0].div], [1, 2]);
  });
  test('a league saved before clubs could move is read with the divisions it had', () => { const s = JSON.parse(JSON.stringify(league(4).s)); delete s.map; C.swap(0, 29); const L = new Franchise(s); assert.deepEqual([L.clubs[0].conf, L.clubs[0].div, L.clubs[29].conf, L.clubs[29].div], [0, 0, 1, 2]); });
  test('ages and potential set by the user count when a league begins', () => { const p = TEAMS[6].roster[0], d = R.draft(p); d.age = 21; d.pot = 97; R.save(p, d); const L = league(4), q = L.roster(6).find(x => x.name === p.name && x.first === p.first); assert.equal(L.people.age(q), 21); assert.equal(q.pot, 97); assert.ok(q.exp <= 2); });
});
