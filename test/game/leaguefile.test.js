// League files: what is written can be read back, and a file somebody wrote by hand is taken for what it means.
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { CONF, HEADS, LEAGUE, POS, TEAMS, rate, show } from '../../src/game/league.js';
import { inches } from '../../src/game/physique.js';
import { HAIR, SIZE, check, pale, rosters as R } from '../../src/game/rosters.js';
import { LETTERS, clubs as C } from '../../src/game/clubs.js';
import { apply, owner, read, write } from '../../src/game/leaguefile.js';
import { league, season } from '../league/helpers.js';

const json = (...a) => JSON.stringify(write(...a)), file = (teams, more) => ({ format: 'open-court-league', version: 1, teams, ...more }), bring = (...a) => { const p = read(file(...a)); apply(p); return p; }, START = json();
const man = (x, i = 0) => { bring([{ city: 'Port', nickname: 'Testers', players: Array.from({ length: 8 }, (_, k) => k === i ? { name: 'Alo Quill', ...x } : { name: `Bix ${'ABCDEFGH'[k]}` }) }]); return TEAMS.find(t => t.nick === 'Testers').roster[i]; };
// a whole league that somebody made up
const whole = () => file(Array.from({ length: 30 }, (_, i) => ({ city: `Town ${i}`, nickname: `Nick ${i}`, abbreviation: `T${i}`, conference: i % 2 ? 'North' : 'South Conference', division: `${i % 2 ? 'N' : 'S'}${Math.floor(i / 2) % 3} Division`, colors: ['#112233', '#ffffff'], players: Array.from({ length: 13 }, (_, k) => ({ name: `Man ${'abcdefghijklm'[k]}${'abcdefghijklmnopqrstuvwxyzåäöü'[i]}`, position: POS[k % 5], height: 73 + k % 5 * 2, overall: 88 - k * 2, age: 20 + k })) })), { name: 'Our League' });
afterEach(() => { C.reset(); R.reset(); assert.deepEqual(JSON.parse(json()), JSON.parse(START)); });

describe('out and in again', () => {
  test('tendencies go in and out as they are, and into a league', () => {
    const p = man({ tendencies: { threes: 90, drives: '20', postUps: 250, stepBacks: 'often' } }); assert.deepEqual(p.lean, { three: 90, drive: 20, post: 100 }); const t = write().teams.find(t => t.nickname === 'Testers'); assert.deepEqual(t.players[0].tendencies, { threes: 90, drives: 20, postUps: 100 }); assert.ok(!('tendencies' in t.players[1]));
    const L = league(); assert.deepEqual(L.people.all.find(q => q.name === 'Quill' && q.first === 'Alo').lean, p.lean); for (const v of [null, 5, 'x', [1]]) assert.equal(man({ tendencies: v }).lean, undefined);
  });
  test('a contract and seasons played go in and out, and into a league as they are', () => {
    const p = man({ age: 30, experience: 9, contract: { salaries: [21500000, '$23,200,000', 24.9], option: 'Player' } }); assert.deepEqual(p.deal, { y: [21500, 23200, 24900], opt: 'player' }); assert.equal(p.been, 9);
    const t = write().teams.find(t => t.nickname === 'Testers'); assert.deepEqual(t.players[0].contract, { salaries: [21500000, 23200000, 24900000], option: 'player' }); assert.equal(t.players[0].experience, 9); assert.ok(!('contract' in t.players[1]) && !('experience' in t.players[1]));
    const L = league(), q = L.people.all.find(q => q.name === 'Quill' && q.first === 'Alo'); assert.deepEqual(q.con.y, [21500, 23200, 24900]); assert.equal(q.con.opt, 'player'); assert.equal(q.con.optAt, 2); assert.equal(q.exp, 9); assert.ok(!('deal' in q) && !('been' in q)); assert.ok(p.deal);
  });
  test('a rookie contract and an extension are known for what they are', () => {
    const at = x => { const p = man(x), L = league(); return L.people.all.find(q => q.name === p.name && q.first === p.first); };
    const a = at({ contract: { salaries: [10e6, 10.5e6, 11e6], option: 'team', optionYears: 2, rookie: true } }); assert.equal(a.exp, 1); assert.ok(a.con.rookie); assert.equal(a.con.optAt, 1); assert.equal(a.bird, 1); assert.ok(a.draft.n >= 1 && a.draft.n <= 30);
    const b = at({ experience: 3, contract: { salaries: [11e6, 36e6, 38.9e6] } }); assert.equal(b.con.kind, 'ext'); assert.equal(b.con.next, 1); assert.equal(b.con.rookie, false);
  });
  test('money for waived men goes in and out, and onto the payroll', () => {
    const team = more => { const p = bring([{ city: 'Port', nickname: 'Testers', ...more }]); return { p, t: TEAMS.find(t => t.nick === 'Testers') }; }, players = Array.from({ length: 8 }, (_, k) => ({ name: `Bix ${'ABCDEFGH'[k]}`, contract: { salaries: [10e6] } }));
    const { p, t } = team({ players, waived: [{ name: 'Ode Farrow', salaries: [9000000, '4.5'] }, { first: 'Una', last: 'Pell', salaries: [1e6] }, { name: 'Nobody' }, 7, null] }); assert.deepEqual(p.notes.filter(n => /understood/.test(n)), []); assert.deepEqual(t.owed, [{ name: 'Ode Farrow', y: [9000, 4500] }, { name: 'Una Pell', y: [1000] }]);
    const out = write().teams; assert.deepEqual(out.find(o => o.nickname === 'Testers').waived, [{ name: 'Ode Farrow', salaries: [9000000, 4500000] }, { name: 'Una Pell', salaries: [1000000] }]); assert.equal(out.filter(o => 'waived' in o).length, 1);
    const L = league(), C1 = L.contracts, men = L.roster(t.id).reduce((a, q) => a + C1.salary(q), 0); assert.equal(C1.payroll(t.id) - men, 10000); assert.equal(C1.dead(t.id, L.s.season + 1), 4500); assert.equal(C1.dead(t.id, L.s.season + 2), 0); season(L); assert.deepEqual(L.s.teams[t.id].dead.filter(d => d.id == null).map(d => [d.name, d.y]), [['Ode Farrow', [9000, 4500]], ['Una Pell', [1000]]]); // the club may have waived somebody since
    team({ arena: { name: 'Hall' } }); assert.ok(t.owed); team({ players }); assert.equal(t.owed, undefined);
  });
  test('a contract that makes no sense is left to the league', () => {
    for (const c of [null, 5, 'x', [1], {}, { salaries: [] }, { salaries: 'lots' }, { salaries: [0] }, { salaries: ['x', 5e6] }, { salaries: [-3] }]) assert.equal(man({ contract: c }).deal, undefined, JSON.stringify(c));
    assert.deepEqual(man({ contract: { salaries: [5e6], option: 'player' } }).deal, { y: [5000] }); assert.deepEqual(man({ contract: { salaries: [9e9, 1, null, 4], option: 'both', optionYears: 40, rookie: 'yes' } }).deal, { y: [200000, 1000] }); assert.deepEqual(man({ contract: { salaries: [5, 5, 5], option: 'team', optionYears: 40 } }).deal, { y: [5000, 5000, 5000], opt: 'team', last: 2 }); assert.equal(man({ contract: { salaries: Array(9).fill(5) } }).deal.y.length, 6); assert.equal(man({ experience: -4 }).been, 0);
  });
  test('the skin a file asks for decides the kind of face', () => {
    const NAMES = Array.from({ length: 600 }, (_, i) => `Al${String.fromCharCode(97 + i % 26)} Qu${String.fromCharCode(97 + Math.floor(i / 26))}l`), faces = skin => new Set(read(file([], { freeAgents: NAMES.map(name => ({ name, look: { skin } })) })).free.map(p => p.look.head));
    for (const [skin, kind] of [['light', 'light'], ['tan', 'light'], ['brown', 'brown'], ['dark', 'deep']]) assert.deepEqual([...faces(skin)].sort(), [...HEADS[kind]].sort(), skin);
    assert.ok(!HEADS.light.includes('D3') && !pale('D3')); // D3 is the same scan as hero, painted darker
  });
  test('a file brings back the league it was made from', () => { apply(read(JSON.parse(json()))); const once = json(); C.reset(); R.reset(); const p = read(JSON.parse(once)); assert.deepEqual(p.notes, []); apply(p); assert.equal(json(), once); });
  test('so does one of an edited league, with its logos and free agents', () => {
    bring(whole().teams, { name: 'Our League' }); R.release(TEAMS[4].roster[9]); const d = C.draft(5); d.logo = 'pic1'; d.kits.home[0] = '#abcdef'; C.save(5, d); const url = id => id === 'pic1' ? 'data:image/png;base64,AA' : null, a = JSON.parse(json(url)); assert.equal(a.teams[5].logo, url('pic1')); assert.equal(a.freeAgents.length, 1); C.reset(); R.reset();
    const p = read(a); assert.deepEqual(p.notes, []); assert.equal(p.clubs[5].logo, url('pic1')); p.clubs[5].d.logo = 'pic1'; apply(p); assert.deepEqual(JSON.parse(json(url)), a); assert.equal(LEAGUE.name, 'Our League');
  });
  test('one club goes into another league without moving anybody', () => { const a = JSON.parse(json(undefined, 7)), was = TEAMS.map(t => [t.conf, t.div]); assert.equal(a.teams.length, 1); assert.equal(a.teams[0].division, undefined); const d = C.draft(7); d.nick = 'Changed'; d.city = 'Elsewhere'; d.abbr = 'ZZZ'; C.save(7, d); const p = read(a, 12); assert.equal(p.clubs[0].t, 12); apply(p); assert.equal(TEAMS[12].nick, C.first[7].nick); assert.equal(TEAMS[12].emblem, 7); assert.deepEqual(TEAMS.map(t => [t.conf, t.div]), was); });
  test('it is saved like any other edit', () => { bring(whole().teams); const [c, r, now] = [...JSON.parse(JSON.stringify([C.pack(), R.pack()])), json()]; C.reset(); R.reset(); assert.ok(C.load(c)); assert.ok(R.load(r)); assert.equal(json(), now); });
});
describe('a file somebody made', () => {
  test('a whole league takes over: names, divisions and players', () => {
    const p = bring(whole().teams, { name: 'Our League' }); assert.deepEqual(p.notes, []); assert.deepEqual([...CONF].sort(), ['North', 'South']); for (const t of TEAMS) { assert.match(t.nick, /^Nick/); assert.equal(CONF[t.conf], +t.nick.slice(5) % 2 ? 'North' : 'South'); assert.equal(t.roster.length, 13); assert.equal(t.roster[0].ovr, 88); assert.equal(t.roster[12].age, 32); assert.equal(t.emblem, LETTERS); assert.equal(t.court.art, 'plain'); } assert.equal(R.free.length, 0);
    const L = season(league(2)); assert.equal(L.s.phase, 'post'); assert.equal(L.people.age(L.people.all.find(q => q.name === 'ca' && q.first === 'Man')), 22);
  });
  test('a club finds its place by name, then city, then letters; a new one takes the place of the club being shown', () => { const [a, b, c] = [TEAMS[20], TEAMS[11], TEAMS[3]], p = read(file([{ city: 'Nowhere', nickname: 'Newcomers' }, { nickname: a.nick }, { city: b.city, nickname: 'X' }, { city: 'Y', nickname: 'Z', abbreviation: c.abbr.toLowerCase() }]), 17); assert.deepEqual(p.clubs.map(q => q.t), [17, 20, 11, 3]); assert.ok(p.notes.some(n => n.includes(`take the place of the ${TEAMS[17].nick}`))); });
  test('what a file leaves out about a club it knows stays as it is', () => { const t = TEAMS[8], was = JSON.stringify(C.draft(8)), men = t.roster.slice(); const p = bring([{ nickname: t.nick, arena: { name: 'The Barn' } }]); assert.deepEqual(p.notes, []); assert.equal(t.arena.name, 'The Barn'); assert.deepEqual(t.roster, men); const d = C.draft(8); d.arena.name = C.first[8].arena.name; assert.equal(JSON.stringify(d), was); });
  test('heights, weights and shirt numbers are read however they are written', () => {
    for (const [h, n] of [[79, 79], ['6\'7"', 79], ['6-7', 79], ['6’7', 79], ['6 ft 7', 79], ['201 cm', 201 / 2.54], [201, 201 / 2.54], ['79', 79], ["7'0\"", 84]]) assert.ok(Math.abs(inches(man({ height: h }).s) - n) < .05, String(h)); for (const [w, n] of [[220, 220], ['220 lbs', 220], ['100 kg', 220]]) assert.equal(man({ weight: w, height: 79 }).lb, n); assert.equal(man({ number: '#7' }).num, '7'); assert.equal(man({ number: 0 }).num, '0'); assert.equal(man({ number: '00' }).num, '00');
  });
  test('positions too', () => { for (const [x, h, n] of [['PG', 75, 0], ['Small forward', 79, 2], ['center', 84, 4], ['G', 73, 0], ['G', 78, 1], ['G-F', 78, 1], ['F', 78, 2], ['F', 82, 3], ['F-C', 82, 3], ['C-F', 83, 4], ['pg/sg', 75, 0]]) assert.equal(man({ position: x, height: h }).pos, n, x); });
  test('legacy dunk flags and explicit ratings', () => { assert.equal(man({ dunks: false }).a.dunk, 25); assert.ok(man({ dunks: true }).a.dunk > 25); assert.equal(man({ dunks: false, ratings: { dunking: 87 } }).a.dunk, 87); });
  test('his overall comes out as asked, around the ratings that were given', () => { for (const o of [60, 75, 88, 95]) assert.equal(man({ overall: o, position: 'SF' }).ovr, o); const p = man({ overall: 85, position: 'PG', ratings: { threePoint: 97, jumping: 40, dunking: 25 } }); assert.equal(show(p, 'three'), 97); assert.equal(show(p, 'jmp'), 40); assert.equal(p.ovr, 85); assert.equal(rate(p), 85); assert.equal(p.a.dunk, 25); });
  test('one name is enough, and the same file always gives the same men', () => { const p = man({ name: 'Solo' }); assert.deepEqual([p.first, p.name], ['S.', 'Solo']); const a = json(); C.reset(); R.reset(); man({ name: 'Solo' }); assert.equal(json(), a); });
  test('nobody shares a number, big rosters spill into the free agents and small ones are filled', () => {
    const p = bring([{ city: 'A', nickname: 'Bigs', players: Array.from({ length: 18 }, (_, i) => ({ name: `Big ${'abcdefghijklmnopqr'[i]}`, number: 4 })) }, { city: 'B', nickname: 'Smalls', players: [{ name: 'Only One' }] }]), [a, b] = ['Bigs', 'Smalls'].map(n => TEAMS.find(t => t.nick === n)); assert.equal(a.roster.length, SIZE.most); assert.equal(new Set(a.roster.map(q => q.num)).size, SIZE.most); assert.equal(R.free.length, 3); assert.equal(b.roster.length, SIZE.least); assert.equal(b.roster[0].name, 'One'); assert.ok(p.notes.some(n => /15 players at most/.test(n)) && p.notes.some(n => /made up to reach 8/.test(n)));
  });
  test('six clubs in one division: one plays somewhere else, and we are told', () => { const x = whole(); x.teams[1].conference = x.teams[0].conference; x.teams[1].division = x.teams[0].division; const p = read(x), n = {}; for (const [c, d] of p.places) n[c * 3 + d] = (n[c * 3 + d] || 0) + 1; assert.deepEqual(Object.values(n), [5, 5, 5, 5, 5, 5]); assert.ok(p.notes.some(s => /already has five clubs/.test(s))); });
  test('what can’t be used is left out and named', () => { const { notes } = read(file([{ city: 'A', nickname: 'Bs', colors: ['mauve', '#123456'], court: { wood: 'glass' }, mascot: 'Bee', players: [{ number: 3 }, { name: 'Yes Man', shoesize: 50 }] }])), s = notes.join(' '); for (const w of ['mauve', 'glass', 'mascot', 'shoesize', 'need a name']) assert.ok(s.includes(w), w); });
  test('a file from before the game was renamed still comes in, and goes out under the new name', () => { assert.doesNotThrow(() => read({ ...JSON.parse(START), format: 'loose-ball-league' })); assert.equal(JSON.parse(START).format, 'open-court-league'); });
  test('anything else isn’t taken for a league file', () => { for (const x of [null, 5, [], {}, { format: 'x' }, { format: 'open-court-league' }, file([]), file([], { version: 9 }), file(Array(31).fill({ city: 'a' }))]) assert.throws(() => read(x)); assert.throws(() => read({ players: {}, teams: [] }), /saved league/); });
  test('nonsense in any field does no harm', () => {
    const odd = [null, 5, -1e9, 'x', '<img src=x>', [], [[]], {}, { a: 1 }, true]; for (const v of odd) {
      for (const k of ['players', 'colors', 'slogans', 'arena', 'court', 'uniform', 'coach', 'emblem', 'logo', 'conference', 'division', 'city', 'nickname', 'abbreviation']) apply(read(file([{ city: 'A', nickname: 'B', [k]: v }])));
      for (const k of ['number', 'position', 'style', 'height', 'weight', 'build', 'age', 'potential', 'experience', 'contract', 'shoots', 'overall', 'ratings', 'dunks', 'look', 'body', 'shot']) { const { men } = read(file([{ nickname: 'B', players: [{ name: 'X Y', [k]: v }] }])).clubs[0]; assert.equal(men[0].name, 'Y', k); }
      for (const k of ['face', 'skin', 'hair', 'tattoos', 'headband', 'arms', 'legs', 'shoes', 'shoeModel', 'socks', 'mood', 'blend', 'seed']) { const { men } = read(file([{ nickname: 'B', players: [{ name: 'X Y', look: { [k]: v } }] }])).clubs[0]; assert.equal(men[0].name, 'Y', k); }
    } assert.ok(!/[<>]/.test(json()));
  });
  test('nor do words that every object knows', () => {
    for (const w of ['constructor', '__proto__', 'toString', 'hasOwnProperty']) {
      for (const look of [{ hair: w }, { hair: { cut: w, length: 9 } }, { skin: w }, { arms: [w, { wear: w }] }, { legs: [w, { wear: w }] }]) { const { men } = read(file([{ nickname: 'B', players: [{ name: 'X Y', look }] }])).clubs[0], l = men[0].look, s = JSON.stringify([w, look]); assert.equal(men[0].name, 'Y', s); assert.ok(!l.hair || Object.hasOwn(HAIR, l.hair[0]) && l.hair[1] > 0, s); assert.ok(Number.isFinite(l.tint), s); }
      const p = structuredClone(TEAMS[0].roster[0]); p.look.hair = [w, .005, [0, 0, 0]]; assert.throws(() => check(p), /is not a player/, w);
    }
  });
});
test('the example in the docs can be read', async () => { const x = JSON.parse(/```json\n([\s\S]*?)```/.exec(await readFile(new URL('../../docs/league-files.md', import.meta.url), 'utf8'))[1]), p = read(x); assert.equal(p.clubs[0].logo, 'schooners.png'); assert.ok(!p.notes.some(n => /can’t use|Not understood|Left out/.test(n)), p.notes.join()); });
test('a picture’s name says whose logo it is', () => { const l = [{ city: 'Port', nick: 'Nets', abbr: 'POR' }, { city: 'Old Port', nick: 'Hornets', abbr: 'OLD' }]; for (const [n, i] of [['Hornets.png', 1], ['a/b/old-port-hornets-logo-300x300.webp', 1], ['nets.svg', 0], ['POR.png', 0], ['old_logo.png', 1], ['C:\\x\\Port Nets.jpg', 0]]) assert.equal(owner(n, l), l[i], n); assert.equal(owner('cat.png', l), null); });
