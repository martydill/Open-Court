// What the browser remembers between visits, and what happens when it can't or remembers nonsense.
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { storage } from '../page.js';
const { store, loadChoice, loadOptions, loadGraphics } = await import('../../src/app/settings.js');
beforeEach(() => { storage.kept.clear(); globalThis.localStorage = storage; });

describe('one value', () => {
  test('comes back as it was put away, under a name of our own', () => { const v = { n: 'side', zoom: .8, on: false }; store('view', v); assert.deepEqual(store('view'), v); assert.deepEqual([...storage.kept.keys()], ['opencourt.view']); store('ultra', false); assert.equal(store('ultra'), false); });
  test('from before the game was renamed is still read, until there is a newer one', () => { storage.setItem('looseball.view', '1'); assert.equal(store('view'), 1); store('view', 2); assert.equal(store('view'), 2); assert.equal(storage.getItem('looseball.view'), '1'); });
  test('that was never written is null', () => assert.equal(store('view'), null));
  test('that can’t be read any more is null', () => { storage.setItem('opencourt.view', '{"n":'); assert.equal(store('view'), null); });
  test('a browser that allows no storage, or has no room, stops nothing', () => { const no = () => { throw new Error('denied'); }; globalThis.localStorage = { getItem: no, setItem: no }; assert.equal(store('view'), null); assert.doesNotThrow(() => store('view', 1)); assert.equal(loadChoice().me, 0); });
});

describe('the match-up on the menu', () => {
  test('on a first visit there are two clubs to begin with', () => assert.deepEqual(loadChoice(), { me: 0, op: 15, home: true, kit: { me: 'auto', op: 'auto' }, line: {} }));
  test('what was chosen last time is still chosen', () => { store('league', { me: 7, op: 3, home: false, line: { 7: [1, 0, 2] } }); const c = loadChoice(); assert.deepEqual([c.me, c.op, c.home, c.line], [7, 3, false, { 7: [1, 0, 2] }]); assert.deepEqual(c.kit, { me: 'auto', op: 'auto' }, 'and what is missing is filled in'); });
  test('a fresh start leaves it alone', () => { store('league', { me: 7, op: 3 }); assert.equal(loadChoice(true).me, 0); assert.equal(store('league').me, 7); });
  test('nobody plays himself, or a club there isn’t', () => { for (const [saved, me, op] of [[{ me: 20, op: 20 }, 20, 5], [{ me: 4, op: 99 }, 4, 19], [{ me: 99, op: 3 }, 0, 3], [{ me: -1, op: 0 }, 0, 15], [{ me: 15 }, 15, 0]]) { store('league', saved); const c = loadChoice(); assert.deepEqual([c.me, c.op], [me, op]); } });
});

describe('how games are played', () => {
  const first = { diff: 'Pro', len: 720, sound: true, replays: true, announcer: false, crt: false, sprites: false, rumble: true, fatigue: true, fouls: true, subs: true, court: 'gym' };
  test('on a first visit', () => assert.deepEqual(loadOptions(), first));
  test('is as it was left', () => { const o = { diff: 'Rookie', len: 1440, sound: false, replays: false, announcer: true, crt: true, sprites: true, rumble: false, fatigue: false, fouls: false, subs: false, court: 'beach' }; store('options', o); assert.deepEqual(loadOptions(), o); assert.deepEqual(loadOptions(true), first, 'except on a fresh start'); });
  test('a length from when it was the whole game’s is as on a first visit', () => { for (const len of [60, 180, 300]) { store('options', { len }); assert.equal(loadOptions().len, 720); } });
  test('what is missing or makes no sense is as on a first visit', () => { store('options', { diff: 'Legend', len: '300', sound: 0, subs: false, court: 'moon' }); assert.deepEqual(loadOptions(), { ...first, subs: false }); });
});

test('graphics defaults, previous Ultra preference and fixed presets survive loading', () => {
  assert.deepEqual(loadGraphics(true), { preset: 'medium', automatic: true });
  assert.equal(loadGraphics(false).preset, 'high');
  store('ultra', true); assert.equal(loadGraphics(true).preset, 'ultra');
  store('graphics', { preset: 'low', automatic: false });
  assert.deepEqual(loadGraphics(false), { preset: 'low', automatic: false });
  assert.equal(loadGraphics(true, true).preset, 'medium');
  store('graphics', { preset: 'constructor', automatic: 0 });
  assert.deepEqual(loadGraphics(false), { preset: 'ultra', automatic: true });
});
