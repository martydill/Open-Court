// Editing a club and the league it plays in, on the screen. What a club may be is tested with game/clubs.js.
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { again, all, kept, open, pictures, plain, until, words } from './screens.js';
import { storage } from '../page.js';
import { logos } from '../../src/app/logostore.js';
import { CONF, DIVS, LEAGUE, TEAMS, kits } from '../../src/game/league.js';
import { LETTERS, clubs as C, seats } from '../../src/game/clubs.js';

const START = plain(), untouched = () => assert.deepEqual(plain(), START), nothing = () => { untouched(); assert.equal(storage.getItem('looseball.clubs'), null); };
const form = (t = 0) => { const S = open(t); S.tap('Edit team'); return S; }, color = (S, name, v) => { const c = all(S.top, 'input').find(e => e.attrs['aria-label'] === name); assert.ok(c, name); c.value = v; c.oninput({ target: c }); };
afterEach(again);

describe('a club', () => {
  test('nothing is done until it is saved, and then all of it is', () => {
    const S = form(3), t = TEAMS[3]; S.type('City', 'Port'); S.type('Nickname', 'Testers'); assert.equal(S.type('Short name', 'p.o-r'), 'POR'); S.type('Name', 'Ada Voss', 'Coach'); S.pick('Style', words(all(S.top, 'select').find(e => e.attrs['aria-label'] === 'Style').kids.at(-1))); S.type('First', 'Go on', 'Crowd signs'); S.type('Name', 'The Shed', 'Arena'); S.pick('Building', 'Steep'); nothing();
    S.tap('Save'); assert.equal(S.title, null); assert.deepEqual([t.city, t.nick, t.abbr, t.coach.name, t.words[0], t.arena.name, t.arena.shape], ['Port', 'Testers', 'POR', 'Ada Voss', 'Go on', 'The Shed', 'steep']); assert.match(words(S.top), /Port Testers/); assert.match(S.said.at(-1), /are saved/); kept();
  });
  test('it needs a name, and says so', () => { const S = form(); S.type('Nickname', ''); S.tap('Save'); assert.equal(S.alert, 'The club needs a nickname.'); assert.equal(S.title, 'Edit team'); nothing(); });
  for (const [how, leave] of [['Cancel', S => S.tap('Cancel')], ['Close', S => S.tap('Close')], ['Escape', S => S.escape()]]) test(`${how} asks before anything is lost, and only then`, () => { const S = form(); leave(S); assert.equal(S.title, null); S.tap('Edit team'); S.type('City', 'Port'); leave(S); assert.equal(S.title, 'Leave without saving?'); S.tap('Cancel'); assert.equal(S.line('City').value, 'Port'); leave(S); S.tap('Leave'); assert.equal(S.title, null); nothing(); });
  test('a new color goes wherever the old one was, and nowhere else', () => {
    const t = TEAMS.find(q => C.usual(q) && q.court.paint === q.col[0] && q.court.apron !== q.col[0]), { apron } = t.court, rest = t.col.slice(1), d = C.draft(t.id); d.arena.seat = seats(d.col[0]); C.save(t.id, d); const S = form(t.id);
    color(S, 'Team color 1', '#123456'); S.tap('Save'); assert.deepEqual(t.col, ['#123456', ...rest]); assert.equal(t.court.paint, '#123456'); assert.equal(t.court.apron, apron); assert.equal(t.arena.seat, seats('#123456')); assert.deepEqual(t.kits, kits(t.col)); kept();
  });
  test('uniforms he has colored himself are left alone, until he goes back to the team’s colors', () => { const S = form(2), t = TEAMS[2]; S.tap('Choose each'); color(S, 'Home: shirt', '#abcdef'); color(S, 'Team color 1', '#123456'); S.tap('Save'); assert.equal(t.kits.home[0], '#abcdef'); assert.equal(t.col[0], '#123456'); kept(); S.tap('Edit team'); S.tap('From the team’s'); S.tap('Save'); assert.deepEqual(t.kits, kits(t.col)); kept(); });
  test('its logo can be a picture, an emblem or its letters', async () => {
    await logos.load(); /* as the game does when it starts: until then nothing is thrown away */ const S = form(1), t = TEAMS[1], file = all(S.top, 'input').find(e => e.attrs.type === 'file'); file.onchange({ target: { files: [new File(['a picture'], 'a.png', { type: 'image/png' })] } }); await until(() => S.find('Remove the picture')); S.tap('Save'); const { logo } = t; assert.ok(logo); await until(() => pictures.has(logo), 'keeping it'); assert.match(pictures.get(logo).url, /^data:image\/png/); kept();
    S.tap('Edit team'); S.tap('Pick an emblem'); S.tap(C.first[9].nick); S.tap('Save'); assert.equal(t.logo, null); assert.equal(t.emblem, 9); await until(() => !pictures.has(logo), 'throwing it away'); S.tap('Edit team'); S.tap('Letters'); S.tap('Save'); assert.equal(t.emblem, LETTERS); kept();
  });
  test('what it owes players it has waived; an empty line doesn’t count', () => {
    const S = form(4), t = TEAMS[4], box = 'Waived players', fields = () => all(all(S.top, 'section').find(e => words(e.kids[0]) === box), 'input'), put = (i, v) => { const c = fields()[i]; c.value = v; c.oninput({ target: c }); }; S.tap('Add a waived player'); put(0, 'Ode Farrow'); put(1, '9, 4.5'); S.tap('Add a waived player'); put(2, 'Oops'); put(2, ''); S.tap('Save'); assert.deepEqual(t.owed, [{ name: 'Ode Farrow', y: [9000, 4500] }]); kept();
    S.tap('Edit team'); assert.equal(fields()[1].value, '9, 4.5'); S.tap('Add a waived player'); put(3, '5'); S.tap('Save'); assert.match(S.alert, /needs a name/); S.tap('Remove this player'); S.tap('Remove Ode Farrow'); S.tap('Save'); assert.equal(t.owed, undefined); kept();
  });
  test('undoing it all brings the club back, in the division where it is, once he has said yes', () => { const S = form(6), t = TEAMS[6]; assert.equal(S.find('Undo all edits'), undefined); S.type('City', 'Port'); color(S, 'Team color 1', '#123456'); S.tap('Save'); const u = TEAMS.findIndex(q => q.conf !== t.conf), place = [TEAMS[u].conf, TEAMS[u].div]; C.swap(6, u); S.tap('Edit team'); S.tap('Undo all edits'); S.tap('Cancel'); assert.equal(t.city, 'Port'); S.tap('Undo all edits'); S.tap('Undo'); assert.equal(S.title, null); assert.equal(t.city, C.first[6].city); assert.deepEqual(t.col, C.first[6].col); assert.deepEqual([t.conf, t.div], place); kept(); C.swap(6, u); untouched(); });
});

describe('the league', () => {
  const form = () => { const S = open(0); S.tap('Edit league'); return S; }, at = t => [TEAMS[t].conf, TEAMS[t].div], [a, b] = [TEAMS[0], TEAMS.find(t => t.conf !== TEAMS[0].conf)];
  test('two clubs trade places when both are tapped, and names can change', () => { const S = form(), [pa, pb] = [at(a.id), at(b.id)]; S.type('League name', 'The Test'); S.type('Conference', 'Shore'); S.type('Division', 'Bay'); S.team(a.nick).click(); S.team(b.nick).click(); nothing(); S.tap('Save'); assert.deepEqual([at(a.id), at(b.id)], [pb, pa]); assert.deepEqual([LEAGUE.name, CONF[0], DIVS[0][0]], ['The Test', 'Shore', 'Bay']); for (const c of [0, 1]) for (const d of [0, 1, 2]) assert.equal(TEAMS.filter(t => t.conf === c && t.div === d).length, 5); kept(); });
  test('tapped twice, a club stays where it is', () => { const S = form(); S.team(a.nick).click(); S.team(a.nick).click(); S.team(b.nick).click(); S.team(b.nick).click(); S.tap('Save'); untouched(); });
  test('leaving asks when clubs have moved', () => { const S = form(); S.escape(); assert.equal(S.title, null); S.tap('Edit league'); S.team(a.nick).click(); S.team(b.nick).click(); S.tap('Cancel'); S.tap('Leave'); assert.equal(S.title, null); nothing(); });
});
