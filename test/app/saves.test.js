// Saved leagues in the browser's database.
import { test } from 'node:test';
import assert from 'node:assert/strict';

// Just enough of IndexedDB: databases with one store each, whose answers come later, as they do in a browser.
const soon = fn => setTimeout(fn, 0), copy = v => structuredClone(v), db = { all: new Map(), opened: [], shut: {}, fail: null }, fill = (name, ...rows) => db.all.set(name, new Map(rows.map(r => [r.id, copy(r)])));
const does = kept => ({ getAll: () => [...kept.values()].map(copy), get: id => copy(kept.get(id)), put: rec => { kept.set(rec.id, copy(rec)); return rec.id; }, delete: id => { kept.delete(id); } });
const transaction = kept => (store, mode) => {
  const t = { error: null }, writes = ['put', 'delete']; t.objectStore = () => Object.fromEntries(Object.entries(does(kept)).map(([k, fn]) => [k, (...a) => { const r = {}; if (writes.includes(k)) assert.equal(mode, 'readwrite'); soon(() => { if (db.fail) { r.error = t.error = db.fail; r.onerror?.(); t.onabort?.(); return; } r.result = fn(...a); r.onsuccess?.(); t.oncomplete?.(); }); return r; }])); assert.equal(store, 'leagues'); return t;
};
globalThis.indexedDB = { open(name) {
  const r = {}; db.opened.push(name); soon(() => {
    if (db.shut[name]) { r.error = db.shut[name]; r.onerror(); return; } const had = db.all.get(name), kept = had || new Map(); let gone = false; r.result = { transaction: transaction(kept), close() { }, createObjectStore: () => does(kept) }; r.transaction = { abort() { gone = true; } };
    if (!had) r.onupgradeneeded(); if (gone) { r.error = new Error('AbortError'); r.onerror(); return; } db.all.set(name, kept); r.onsuccess();
  }); return r;
} };
const { saves } = await import('../../src/app/saves.js');
const league = (id, at) => ({ id, at, head: { club: 'Club ' + id }, state: { day: at } });

test('leagues are kept, read, replaced and removed by id', async () => {
  await saves.write(league('a', 1)); await saves.write(league('b', 2)); assert.deepEqual(await saves.read('a'), league('a', 1)); assert.equal(await saves.read('nobody'), undefined);
  await saves.write(league('a', 5)); assert.equal((await saves.read('a')).state.day, 5); assert.equal((await saves.all()).length, 2); await saves.remove('a'); assert.equal(await saves.read('a'), undefined); assert.deepEqual((await saves.all()).map(s => s.id), ['b']);
});
test('the list has the latest first, and only what it shows', async () => { db.all.get('opencourt').clear(); for (const [id, at] of [['old', 10], ['new', 30], ['mid', 20]]) await saves.write(league(id, at)); const l = await saves.all(); assert.deepEqual(l.map(s => s.id), ['new', 'mid', 'old']); assert.deepEqual(l[0], { id: 'new', at: 30, head: { club: 'Club new' } }); });
test('once it is open it stays open, and no database is made under the old name', async () => { const n = db.opened.length; await saves.all(); assert.equal(db.opened.length, n); assert.deepEqual([...db.all.keys()], ['opencourt']); });
test('whoever saves is told when there is no room', async () => { db.fail = new Error('QuotaExceededError'); await assert.rejects(saves.write(league('c', 1)), /Quota/); await assert.rejects(saves.all(), /Quota/); db.fail = null; assert.equal(await saves.read('c'), undefined); });
test('a database that would not open is tried again the next time', async () => { const { saves: later } = await import('../../src/app/saves.js?later'); db.shut.opencourt = new Error('UnknownError'); await assert.rejects(later.all(), /Unknown/); db.shut = {}; await later.write(league('d', 1)); assert.deepEqual((await later.read('d')).state, { day: 1 }); });
test('leagues from before the game was renamed are brought over once, and the old ones are left alone', async () => {
  db.all.clear(); fill('looseball', league('e', 1), league('f', 2)); const { saves: moved } = await import('../../src/app/saves.js?moved'); assert.deepEqual((await moved.all()).map(s => s.id), ['f', 'e']); await moved.remove('e'); assert.equal(db.all.get('looseball').size, 2);
  const { saves: again } = await import('../../src/app/saves.js?again'); assert.deepEqual((await again.all()).map(s => s.id), ['f'], 'one that was removed stays away');
});
test('if the old ones can’t be read just now, nothing is made in their place, and they come the next time', async () => {
  db.all.clear(); fill('looseball', league('g', 1)); db.shut.looseball = new Error('UnknownError'); const { saves: S } = await import('../../src/app/saves.js?locked'); await assert.rejects(S.all(), /Unknown/); assert.equal(db.all.has('opencourt'), false); db.shut = {}; assert.deepEqual((await S.all()).map(s => s.id), ['g']);
});
