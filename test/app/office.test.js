// The league office's screens, put on a page that isn't there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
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
