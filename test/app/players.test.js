import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { again, all, open, plain, words } from './screens.js';
import { league } from '../league/helpers.js';
import { RATINGS, TEAMS, show } from '../../src/game/league.js';
import { rosters } from '../../src/game/rosters.js';

const { full } = await import('../../src/office/parts.js');
const rows = root => all(root, 'tbody')[0]?.kids || [];
function search(root, value) {
  const [input] = all(root, 'input');
  input.value = value; input.oninput();
  assert.equal(all(root, 'input')[0], input);
}
afterEach(again);

test('the editor finds a player on another team or without one, without moving anyone', () => {
  const p = TEAMS[4].roster[0], q = TEAMS[7].roster[0];
  rosters.release(q);
  const d = rosters.draft(p); d.first = 'André'; d.name = 'Dumas'; rosters.save(p, d);
  const before = plain(), S = open();
  S.editor.body.querySelector = selector => all(S.editor.body, selector)[0];
  S.tap('All players');
  assert.equal(rows(S.top).length, TEAMS.flatMap(t => t.roster).length + 1);
  S.tap('Height');
  search(S.top, '  ANDRE   du ');
  assert.equal(rows(S.top).length, 1);
  assert.ok(words(rows(S.top)[0]).includes(TEAMS[4].nick));
  S.tap(full(p));
  assert.match(words(document.activeElement), /André Dumas/);
  assert.equal(S.editor.t, 4); assert.equal(S.editor.man, p);
  assert.deepEqual(plain(), before);
  const older = rosters.draft(p); older.age = 30; rosters.save(p, older);
  const edited = plain();
  S.tap('All players');
  assert.equal(words(rows(S.top)[0].kids[4]), '30');
  assert.equal(words(all(S.top, 'th[aria-sort]')[0]), 'Height');
  search(S.top, 'nobody123');
  assert.match(words(S.top), /No matching players/);
  search(S.top, q.name);
  assert.ok(rows(S.top).some(r => words(r).includes('Free agent')));
  S.tap(full(q));
  assert.equal(S.editor.t, -1); assert.equal(S.editor.man, q);
  assert.deepEqual(plain(), edited);
});

test('all players in a saved league, even before opening day, with scouting intact', () => {
  const S = open(), O = S.app.office, L = O.L = league(), root = O.root = document.createElement('section');
  O.page = 'players'; O.draw();
  assert.equal(rows(root).length, L.people.all.length);
  const p = L.draft.prospects()[0], q = L.market.agents()[0];
  search(root, full(p));
  const prospect = rows(root)[0].kids.map(words);
  assert.equal(prospect[1], L.draft.view(p).now.join('-'));
  assert.equal(prospect[2], 'Draft prospect');
  assert.deepEqual(prospect.slice(-RATINGS.length), RATINGS.map(() => '-'));
  search(root, full(q));
  const free = rows(root)[0].kids.map(words);
  assert.equal(free[2], 'Free agent');
  assert.equal(free[4], String(L.people.age(q)));
  assert.deepEqual(free.slice(-RATINGS.length), RATINGS.map(([k]) => String(show(q, k))));
  rows(root)[0].querySelector('button').click();
  assert.equal(S.title, full(q));
  S.escape(); O.draw();
  assert.equal(all(root, 'input')[0].value, full(q));
});

test('every heading sorts both ways, including numbers displayed with units', async () => {
  const { directory } = await import('../../src/office/players.js');
  const L = league(), men = L.roster(1).concat(L.roster(5)), root = directory(men, p => p.tid, () => {}, {}, L);
  const headings = () => all(root, 'thead button');
  const value = (title, text) => {
    if (['Player', 'Club', 'Position', 'Style'].includes(title)) return text;
    if (title === 'Height') { const [feet, inches] = text.match(/\d+/g); return feet * 12 + Number(inches); }
    return parseInt(text, 10);
  };
  const compare = (a, b) => typeof a === 'string' ? a.localeCompare(b) : a - b;
  assert.equal(headings().length, 9 + RATINGS.length);
  for (const [i, button] of headings().entries()) {
    const title = words(button), values = () => rows(root).map(r => value(title, words(r.kids[i])));
    const sorted = values().sort(compare);
    for (let j = 0; j < 2; j++) {
      headings()[i].click();
      const up = all(root, 'th')[i].attrs['aria-sort'] === 'ascending';
      assert.deepEqual(values(), up ? sorted : sorted.slice().reverse(), title);
      if (j === 0) assert.equal(up, typeof sorted[0] === 'string', title);
      else assert.equal(up, typeof sorted[0] !== 'string', title);
    }
  }
});

function selectFilter(root, label, text) {
  const control = all(root, 'select').find(e => e.attrs['aria-label'] === label);
  const index = control.kids.findIndex(e => words(e) === text);
  assert.notEqual(index, -1, text);
  control.selectedIndex = index; control.onchange({ target: control });
}
function bound(root, label, value) {
  const input = all(root, 'input').find(e => e.attrs['aria-label'] === label);
  input.value = String(value); input.oninput({ target: input });
}

test('team, position and inclusive ranges combine with search and survive a redraw', () => {
  const S = open(), O = S.app.office, L = O.L = league(), root = O.root = document.createElement('section');
  const t = TEAMS[0], p = L.roster(0).find(p => p.pos === 0), age = L.people.age(p);
  O.page = 'players'; O.draw();
  selectFilter(root, 'Team', `${t.city} ${t.nick}`);
  assert.equal(rows(root).length, L.roster(0).length);
  selectFilter(root, 'Position', 'Point guard');
  assert.equal(rows(root).length, L.roster(0).filter(q => q.pos === 0).length);
  for (const end of ['Minimum', 'Maximum']) {
    bound(root, end + ' age', age);
    bound(root, end + ' overall rating', p.ovr);
  }
  search(root, full(p)); root.querySelector('th button').click(); O.draw();
  assert.deepEqual(rows(root).map(r => words(r.kids[0])), [full(p)]);
  bound(root, 'Minimum age', age + 1);
  assert.equal(rows(root).length, 0);
  assert.match(words(root), /Minimum age exceeds maximum age/);
  all(root, 'button').find(b => words(b) === 'Clear filters').click();
  assert.equal(rows(root).length, L.people.all.length);
  assert.ok(all(root, 'input').every(e => e.value === ''));
  assert.ok(all(root, 'select').every(e => e.selectedIndex === 0));
  assert.equal(words(root.querySelector('th[aria-sort]')), 'Player');
});

test('the editor filters free agents and only uses known ages', () => {
  const p = TEAMS[3].roster[1], d = rosters.draft(p); d.age = 26; rosters.save(p, d);
  rosters.release(p);
  const S = open(); S.tap('All players');
  bound(S.top, 'Maximum age', 26);
  assert.deepEqual(rows(S.top).map(r => words(r.kids[0])), [full(p)]);
  bound(S.top, 'Maximum age', 25);
  assert.equal(rows(S.top).length, 0);
  S.tap('Clear filters'); selectFilter(S.top, 'Team', 'Free agents');
  assert.deepEqual(rows(S.top).map(r => words(r.kids[0])), [full(p)]);
  bound(S.top, 'Minimum overall rating', p.ovr + 1);
  assert.equal(rows(S.top).length, 0);
});

test('prospect filters use the same public estimate as sorting', () => {
  const S = open(), O = S.app.office, L = O.L = league(), root = O.root = document.createElement('section');
  O.page = 'players'; O.draw();
  selectFilter(root, 'Team', 'Prospects');
  const prospects = L.draft.prospects();
  assert.equal(rows(root).length, prospects.length);
  bound(root, 'Minimum overall rating', 70);
  bound(root, 'Maximum overall rating', 75);
  const expected = prospects.filter(p => { const high = L.draft.view(p).now[1]; return high >= 70 && high <= 75; });
  assert.ok(expected.length > 0 && expected.length < prospects.length);
  assert.deepEqual(rows(root).map(r => words(r.kids[0])).sort(), expected.map(full).sort());
});
