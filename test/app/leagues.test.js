// The list of saved leagues, and loading one from a file. A bad one must never keep the user from the others.
import { beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { all, open, pictures as saved, until, words } from './screens.js';
import { league } from '../league/helpers.js';

const GOOD = JSON.stringify(league(1, 4).s), file = change => { const s = JSON.parse(GOOD); change?.(s); return new File([JSON.stringify(s)], 'a.json', { type: 'application/json' }); };
let O, S; const quiet = async fn => { const { warn, error } = console; console.warn = console.error = () => { }; try { return await fn(); } finally { console.warn = warn; console.error = error; } };
const slots = () => all(O.root, '.slot'), settled = () => until(() => !O.writing, 'saving');
beforeEach(async () => { S = open(0); O = S.app.office; O.root = document.createElement('section'); document.body.append(O.root); await O.lobby(); });
// leave the league that is open, if any, and look at the list
const list = async () => { await settled(); O.L = null; await O.lobby(); return slots(); };

test('a league from a file is opened and kept', async () => { await O.bring(file()); await settled(); assert.equal(O.L.s.user, 4); assert.equal(saved.size, 1); assert.ok(all(O.root, '.main').length); assert.equal((await list()).length, 1); });
describe('a file that is no league leaves nothing behind', () => {
  const man = s => s.teams[3].men[0], wrong = {
    'nobody’s': s => { delete s.user; }, 'somebody’s who isn’t there': s => { s.user = 30; }, 'the list’s own length': s => { s.user = 'length'; }, 'a word for a day': s => { s.day = 'x'; }, 'no season': s => { s.season = null; }, 'a phase there isn’t': s => { s.phase = 'constructor'; }, 'no settings': s => { delete s.settings; },
    'a man who isn’t there': s => { delete s.players[man(s)]; }, 'a man called __proto__': s => { s.teams[3].men[0] = '__proto__'; }, 'a man who is nothing': s => { s.players[man(s)] = null; }, 'too few clubs': s => { s.teams.pop(); }, 'clubs that are nothing': s => { s.teams = Array(30).fill(null); }, 'no players': s => { delete s.players; }, 'news that can’t be shown': s => { s.news = 5; }
  };
  for (const [what, change] of Object.entries(wrong)) test(what, async () => { await O.bring(file()); await settled(); const [id] = saved.keys(); await list(); await quiet(() => O.bring(file(change))); await settled(); assert.equal(S.said.at(-1), 'That file is not a saved league.'); assert.equal(O.L, null); assert.deepEqual([...saved.keys()], [id]); assert.equal((await list()).length, 1); });
});
test('one that is no good but was kept is on the list without its club, can be deleted, and leaves the others alone', async () => {
  await O.bring(file()); await settled(); const [[id, good]] = saved; for (const [k, head] of [['a', { user: 'length', season: 'q', stage: '', record: '' }], ['b', { user: 99 }], ['c', undefined]]) saved.set(k, { ...good, id: k, at: 1, head });
  const l = await list(); assert.equal(l.length, 4); assert.match(words(l[0]), /1st|training camp|Training|0-0/i); for (const e of l.slice(1)) { assert.match(words(e), /This league can’t be opened/); assert.equal(all(e, 'button').length, 1); }
  const [b] = all(l[1], 'button'); b.click(); assert.equal(saved.size, 4, 'he is asked first'); b.click(); await until(() => saved.size === 3 && slots().length === 3, 'deleting it'); assert.ok(saved.has(id)); await O.load(id); assert.equal(O.L.s.user, 4);
});
test('one that turns out to be broken when it is opened goes back to the list', async () => { await O.bring(file()); await settled(); const [[id, r]] = saved; saved.set(id, { ...r, state: { players: {} } }); await list(); await quiet(() => O.load(id)); assert.equal(O.L, null); await until(() => slots().length === 1, 'the list'); assert.equal(S.said.at(-1), 'That league could not be opened.'); });
