// The editor's screens: moving men, changing them, making them up, and taking it all back. The rules are tested with game/rosters.js; here it is whether the buttons follow them, and whether the browser is given what was done.
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { again, all, kept, open, plain, words } from './screens.js';
import { storage } from '../page.js';
import { POSN, RATINGS, TEAMS, five, show } from '../../src/game/league.js';
import { TYPES } from '../../src/game/physique.js';
import { RANGE, SIZE, rosters as R } from '../../src/game/rosters.js';
import { TENDENCIES } from '../../src/game/traits.js';
import { clubs as C } from '../../src/game/clubs.js';

const START = plain(), full = p => `${p.first} ${p.name}`, men = t => TEAMS[t].roster, untouched = () => assert.deepEqual(plain(), START);
const form = (t = 0, i = 0) => { const S = open(t), p = men(t)[i]; S.man(p); S.tap('Edit player'); return { S, p }; };
afterEach(again);

test('every gear color he can pick has a name', () => { const { S } = form(); for (const name of ['Black', 'White', 'Grey']) assert.ok(S.find(name), name); assert.ok(!S.find('[object Object]')); });

describe('moving men', () => {
  test('released, he is a free agent, and signed he has a club again', () => {
    const S = open(3), p = men(3)[7]; S.man(p); S.tap('Release'); assert.deepEqual(R.free, [p]); assert.ok(!men(3).includes(p)); assert.equal(S.said.at(-1), `${full(p)} is a free agent.`); kept();
    S.pick('Club', 'Free agents (1)'); S.man(p); S.tap('Sign with a club'); S.team(TEAMS[5].nick).click(); assert.equal(R.free.length, 0); assert.equal(men(5).at(-1), p); assert.equal(S.title, null); assert.equal(S.said.at(-1), `${full(p)} joins the ${TEAMS[5].nick}.`); kept();
  });
  test('a trade puts each in the other’s place, whichever side is asked', () => { const S = open(2), p = men(2)[1], q = men(9)[4]; S.man(p); S.tap('Trade'); S.pick('From', `${TEAMS[9].city} ${TEAMS[9].nick}`); S.man(q); assert.equal(men(2)[1], q); assert.equal(men(9)[4], p); assert.equal(S.title, null); assert.equal(TEAMS[2].ovr, five(men(2))); kept(); });
  test('a free agent can be had for a player', () => { const S = open(4), p = men(4)[8], q = men(0)[3]; S.man(p); S.tap('Release'); S.pick('Club', 'Free agents (1)'); S.man(p); S.tap('Swap for a player'); S.man(q); assert.equal(men(0)[3], p); assert.deepEqual(R.free, [q]); kept(); });
  test('whoever makes way for a free agent still has his club’s colors on tomorrow', () => { const S = open(4), p = men(4)[8], q = men(0)[3]; S.man(p); S.tap('Release'); S.pick('Club', 'Free agents (1)'); S.man(p); S.tap('Swap for a player'); S.man(q); assert.deepEqual(R.colours(q), TEAMS[0].col); kept(); assert.deepEqual(R.colours(R.free[0]), TEAMS[0].col); });
  test('two men of a club swap places, unless he thinks better of it', () => { const S = open(6), [a, b] = [men(6)[0], men(6)[8]]; S.man(a); S.tap('Swap places'); S.tap('Cancel swap'); S.man(b); assert.equal(men(6)[0], a); S.tap('Swap places'); S.man(a); assert.equal(men(6)[0], b); assert.equal(men(6)[8], a); kept(); });
  test('somebody can be brought in from another club', () => { const S = open(7), p = men(8)[6]; S.tap('Add a player'); S.pick('From', `${TEAMS[8].city} ${TEAMS[8].nick}`); S.man(p); assert.equal(men(7).at(-1), p); assert.ok(!men(8).includes(p)); kept(); });
  test('a club with too few men lets nobody go, and one with too many takes nobody', () => {
    const S = open(1); while (men(1).length > SIZE.least) R.release(men(1).at(-1)); while (men(2).length < SIZE.most) R.send(men(TEAMS.findIndex((t, i) => i > 9 && t.roster.length > SIZE.least)).at(-1), 2); const p = men(1)[0]; S.man(p); for (const name of ['Release', 'Move to a club']) assert.ok(S.find(name).disabled, name); assert.ok(!S.find('Trade').disabled); assert.match(words(S.top), new RegExp(`need at least ${SIZE.least} players`));
    S.pick('Club', `${TEAMS[3].city} ${TEAMS[3].nick}`); S.man(men(3)[0]); S.tap('Move to a club'); assert.equal(S.team(TEAMS[2].nick).disabled, true); assert.equal(S.team(TEAMS[4].nick).disabled, false); S.tap('Close'); S.pick('Club', `${TEAMS[2].city} ${TEAMS[2].nick}`); for (const name of ['Add a player', 'Create a player']) { S.said.length = 0; S.tap(name); assert.equal(S.title, null); assert.match(S.said[0], new RegExp(`already have ${SIZE.most}`)); }
  });
  test('a line-up set on the club’s page is the roster from then on, so everybody else keeps his place', () => { const r = men(0).slice(), S = open(0, { 0: [9, 1, 2, 3, 4, 5, 6, 7, 8, 0] }), want = [r[9], ...r.slice(1, 9), r[0]]; S.man(r[5]); S.tap('Release'); assert.deepEqual(men(0), want.filter(p => p !== r[5])); assert.deepEqual(S.app.choice.line, {}); assert.deepEqual(JSON.parse(storage.getItem('opencourt.league')).line, {}); kept(); });
});

describe('changing a man', () => {
  test('nothing is done until he is saved, and then all of it is', () => {
    const { S, p } = form(0, 2), was = p.ovr; S.type('First name', 'Alo'); S.type('Last name', 'Quill '); S.type('Number', '88'); S.pick('Position', POSN[4]); S.type('Three-point', 99); S.pick('Age', '31'); untouched(); assert.equal(storage.getItem('opencourt.rosters'), null);
    S.tap('Save'); assert.equal(S.title, null); assert.equal(full(p), 'Alo Quill'); assert.equal(p.num, '88'); assert.equal(p.pos, 4); assert.equal(p.a.three, 99); assert.equal(p.age, 31); assert.notEqual(p.ovr, was); assert.equal(TEAMS[0].ovr, five(men(0))); assert.match(S.said.at(-1), /^Alo Quill +is saved\.$/); assert.match(words(S.top), /Alo Quill/); kept();
  });
  test('what can’t be is not saved, and he says why', () => { const { S, p } = form(0, 0), taken = men(0)[1]; S.type('Number', taken.num); S.tap('Save'); assert.equal(S.title, 'Edit player'); assert.equal(S.alert, `${full(taken)} already wears number ${taken.num}.`); untouched(); S.type('Number', p.num); assert.equal(S.alert, ''); S.type('Last name', ' '); S.tap('Save'); assert.match(S.alert, /first and a last name/); untouched(); });
  for (const [how, leave] of [['Cancel', S => S.tap('Cancel')], ['Close', S => S.tap('Close')], ['Escape', S => S.escape()]]) test(`${how} asks before anything is lost, and only then`, () => {
    const { S, p } = form(); leave(S); assert.equal(S.title, null, 'nothing had changed'); S.tap('Edit player'); S.type('First name', 'Alo'); leave(S); assert.equal(S.title, 'Leave without saving?'); S.tap('Cancel'); assert.equal(S.title, 'Edit player'); assert.equal(S.line('First name').value, 'Alo'); leave(S); S.tap('Leave'); assert.equal(S.title, null); untouched(); assert.equal(storage.getItem('opencourt.rosters'), null); assert.ok(p);
  });
  test('his contract is what the boxes say, and nonsense is left out', () => {
    const { S, p } = form(); S.pick('Contract', '3 seasons'); S.type('This season, $M', '12.5'); S.type('Season 2, $M', '13,25'); const third = S.line('Season 3, $M').value; assert.equal(S.type('Season 3, $M', 'lots'), third); S.pick('Option', 'Player option'); S.pick('It covers', 'The last 2 seasons'); S.tap('Save'); assert.deepEqual(p.deal.y, [12500, 13250, third * 1000]); assert.equal(p.deal.opt, 'player'); assert.equal(p.deal.last, 2); kept();
    S.tap('Edit player'); S.pick('Contract', 'Decided by the league'); S.tap('Save'); assert.equal(p.deal, undefined); kept();
  });
  test('Dunking can be set to the minimum and raised independently', () => { const { S, p } = form(); S.type('Dunking', 25); S.tap('Save'); assert.equal(p.a.dunk, 25); S.tap('Edit player'); S.type('Dunking', 96); S.tap('Save'); assert.equal(p.a.dunk, 96); kept(); });
  test('all his ratings go up and down together, and stop at the ends', () => { const { S, p } = form(), was = RATINGS.map(([k]) => show(p, k)); S.tap('All ratings up 1'); S.tap('Save'); RATINGS.forEach(([k], i) => assert.equal(show(p, k), Math.min(RANGE[1], was[i] + 1), k)); S.tap('Edit player'); for (let i = 0; i < 80; i++) S.tap('All ratings up 1'); S.tap('Save'); for (const [k] of RATINGS) assert.equal(show(p, k), RANGE[1], k); kept(); });
  test('height, weight, build and what he likes to do', () => { const { S, p } = form(), tall = p.s, type = Object.keys(TYPES).find(k => k !== p.type); S.type('Height', 84); S.pick('Build', type); const { max } = S.line('Weight').attrs; S.type('Weight', max); S.tap('Save'); assert.equal(p.lb, +max); assert.equal(p.type, type); assert.ok(p.s > tall); S.tap('Edit player'); S.type(TENDENCIES.three, 90); S.tap('Save'); assert.equal(p.lean.three, 90); S.tap('Edit player'); S.tap('Decide from ratings'); S.tap('Save'); assert.equal(p.lean, undefined); kept(); });
  test('his tattoos', () => { const { S, p } = form(); S.pick('Tattoos', 'Two sleeves'); S.tap('Save'); assert.equal(p.look.ink, 'both'); kept(); S.tap('Undo edits'); S.tap('Undo'); assert.equal(p.look.ink, undefined); });
  test('undoing brings him back as he came, once he has said yes', () => { const { S, p } = form(5, 1); S.type('Last name', 'Quill'); S.type('Three-point', 25); S.tap('Save'); S.tap('Undo edits'); S.tap('Cancel'); assert.equal(p.name, 'Quill'); S.tap('Undo edits'); S.tap('Undo'); untouched(); assert.equal(S.find('Undo edits'), undefined, 'there is nothing left to undo'); kept(); });
  test('undone after a move, he stays where he is', () => { const { S, p } = form(5, 1), { name } = p; S.type('Last name', 'Quill'); S.tap('Save'); S.tap('Move to a club'); S.team(TEAMS[6].nick).click(); S.pick('Club', `${TEAMS[6].city} ${TEAMS[6].nick}`); S.man(p); S.tap('Undo edits'); S.tap('Undo'); assert.equal(p.name, name); assert.equal(R.club(p), 6); kept(); });
});

describe('making somebody up', () => {
  test('he joins the club when he is saved, and can be deleted for good', () => {
    const S = open(4), n = men(4).length; S.tap('Create a player'); assert.equal(men(4).length, n); S.type('First name', 'Alo'); S.type('Last name', 'Quill'); S.tap('Create'); const p = men(4).at(-1); assert.equal(men(4).length, n + 1); assert.equal(full(p), 'Alo Quill'); assert.equal(S.said.at(-1), `Alo Quill joins the ${TEAMS[4].nick}.`); kept();
    const q = men(4).at(-1); S.man(q); if (!S.find('Delete')) S.man(q); S.tap('Delete'); S.tap('Cancel'); assert.equal(men(4).length, n + 1); S.tap('Delete'); S.tap('Delete'); untouched(); kept();
  });
  test('nobody joins if he leaves', () => { const S = open(4); S.tap('Create a player'); S.tap('Cancel'); assert.equal(S.title, 'Leave without creating him?'); S.tap('Leave'); assert.equal(S.title, null); untouched(); });
  test('one who came with the game can’t be deleted', () => { const S = open(4); S.man(men(4)[0]); assert.equal(S.find('Delete'), undefined); });
  test('among the free agents he has no club', () => { const S = open(-1); S.tap('Create a player'); S.type('Last name', 'Quill'); S.tap('Create'); assert.equal(R.free.length, 1); assert.equal(R.free[0].name, 'Quill'); kept(); });
});

describe('back to how it came', () => {
  const messy = () => { const S = open(3); S.man(men(3)[7]); S.tap('Release'); const d = C.draft(8); d.city = 'Port'; C.save(8, d); S.editor.draw(); return S; }, players = () => plain().slice(1, 2).concat(plain()[0].map(x => x[1])), teams = () => plain()[0].map(x => ({ ...x[0], ovr: 0 }));
  const was = { players: players(), teams: teams() };
  test('there is nothing to reset before anything has changed', () => assert.equal(open(3).find('Reset'), undefined));
  test('the rosters alone, and the line-ups with them', () => { const S = messy(); S.app.choice.line[5] = [1, 0, 2, 3, 4, 5, 6, 7, 8, 9]; S.tap('Reset'); S.tap('Reset all rosters Every club gets its original players back.'); S.tap('Reset'); assert.deepEqual(players(), was.players); assert.deepEqual(S.app.choice.line, {}); assert.equal(TEAMS[8].city, 'Port'); kept(); });
  test('the teams alone', () => { const S = messy(); S.tap('Reset'); all(S.top, '.line').find(b => /^Reset all teams/.test(words(b))).click(); S.tap('Reset'); assert.deepEqual(teams(), was.teams); assert.equal(R.free.length, 1); kept(); });
  test('or everything, but not if he takes it back', () => { const S = messy(), now = plain(), go = () => { S.tap('Reset'); all(S.top, '.line').find(b => /^Reset everything/.test(words(b))).click(); }; go(); S.tap('Cancel'); assert.deepEqual(plain(), now); go(); S.tap('Reset'); untouched(); assert.equal(S.find('Reset'), undefined); kept(); });
});

test('a browser that keeps nothing is no secret', () => { const S = open(3), { setItem } = storage; storage.setItem = () => { throw new Error('full'); }; try { S.man(men(3)[7]); S.tap('Release'); assert.ok(S.said.some(s => /not saving your changes/.test(s)), S.said.join()); assert.equal(R.free.length, 1, 'but it is done'); } finally { storage.setItem = setItem; } });
test('leaving goes back to where he came from', () => { const S = open(3); let back = 0; S.editor.enter(3, men(3)[0], () => { back++; }); assert.equal(S.title, 'Edit player'); S.editor.leave(); assert.equal(back, 1); assert.equal(S.app.page, 'menu'); assert.equal(S.title, null); });
