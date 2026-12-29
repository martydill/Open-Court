// The league office's screens, put on a page that isn't there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { open, all, words } from './screens.js';
import { days, started, season } from '../league/helpers.js';

const { club } = await import('../../src/office/world.js');

// a real page writes "null" where it is given nothing to put
const holes = e => (e.kids || []).flatMap(k => k == null || k === false ? [e.className || e.tagName] : typeof k === 'string' ? [] : holes(k));
const look = (L, t) => { const { app: { office } } = open(); office.L = L; club(office, L, t); const d = office.dialogs.at(-1); return { d, tap: name => all(d, 'button').find(b => words(b) === name).click() }; };

test('every view of another club is whole, before the season, during it and in the playoffs', () => {
  const L = started(5); for (const when of ['opening day', 'autumn', 'playoffs']) {
    if (when === 'autumn') days(L, s => s.day >= 20); if (when === 'playoffs') { season(L); days(L, s => s.teams.some(t => t.ptot)); assert.equal(L.s.phase, 'post'); }
    const { d, tap } = look(L, L.s.user ? 0 : 1); for (const name of ['As a club', 'Statistics', 'Advanced', 'Ratings', 'Contracts', 'Overview']) { tap(name); assert.deepEqual(holes(d), [], `${name}, ${when}`); assert.ok(words(d).includes('Draft picks')); }
  }
});

test('only somebody who runs a club can trade with another', () => {
  const L = started(5), t = L.s.user ? 0 : 1, offered = () => all(look(L, t).d, 'button').some(b => words(b) === 'Trade with them'); assert.ok(L.trades.open); assert.ok(offered()); L.s.me = {}; assert.equal(L.boss, -1); assert.ok(!offered());
});

test('a club that is level on points shows no minus sign in the standings', () => {
  const L = started(5), { app: { office: O } } = open(), root = O.root = document.createElement('div'); O.L = L; root.querySelector = s => all(root, s)[0] || { scrollTop: 0, scrollLeft: 0, scrollTo() { } };
  L.s.teams.forEach(t => Object.assign(t, { w: 10, l: 10, pf: 2000, pa: 2000 })); L.mine.pa = 2000.5; O.page = 'standings'; O.draw(); const seen = all(root, 'td').map(words); assert.ok(seen.includes('0.0')); assert.ok(!seen.includes('-0.0'));
});
// Both style sheets go for the whole page, so a rule in one for a bare class also changes whatever has that class in index.html
test('the styles for a drawing of a court leave the pause screen alone', () => {
  const read = f => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8'); assert.match(read('index.html'), /class="seg gm floor"/); assert.doesNotMatch(read('styles/league.css'), /(^|[},\n])\.floor\{/);
});
