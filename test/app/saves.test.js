// Saved leagues in the browser's database.
import { test } from 'node:test';
import assert from 'node:assert/strict';

// Just enough of IndexedDB: one store, whose answers come later, as they do in a browser.
const kept = new Map(), db = { opened: 0, made: null, fail: null }, soon = fn => setTimeout(fn, 0), copy = v => structuredClone(v);
const objects = { getAll: () => [...kept.values()].map(copy), get: id => copy(kept.get(id)), put: rec => { kept.set(rec.id, copy(rec)); return rec.id; }, delete: id => { kept.delete(id); } };
const transaction = (name, mode) => {
  const t = { error: null }, writes = ['put', 'delete']; t.objectStore = () => Object.fromEntries(Object.entries(objects).map(([k, fn]) => [k, (...a) => { const r = {}; if (writes.includes(k)) assert.equal(mode, 'readwrite'); soon(() => { if (db.fail) { t.error = db.fail; t.onabort(); return; } r.result = fn(...a); t.oncomplete(); }); return r; }])); assert.equal(name, db.made.name); return t;
};
globalThis.indexedDB = { open() { db.opened++; if (db.shut) { const r = { error: db.shut }; soon(() => r.onerror()); return r; } const r = { result: { transaction, createObjectStore: (name, o) => { db.made = { name, ...o }; } } }; soon(() => { if (!db.made) r.onupgradeneeded(); r.onsuccess(); }); return r; } };
const { saves } = await import('../../src/app/saves.js');
const league = (id, at) => ({ id, at, head: { club: 'Club ' + id }, state: { day: at } });

test('leagues are kept, read, replaced and removed by id', async () => {
  await saves.write(league('a', 1)); await saves.write(league('b', 2)); assert.deepEqual(await saves.read('a'), league('a', 1)); assert.equal(await saves.read('nobody'), undefined);
  await saves.write(league('a', 5)); assert.equal((await saves.read('a')).state.day, 5); assert.equal((await saves.all()).length, 2); await saves.remove('a'); assert.equal(await saves.read('a'), undefined); assert.deepEqual((await saves.all()).map(s => s.id), ['b']);
});
test('the list has the latest first, and only what it shows', async () => { kept.clear(); for (const [id, at] of [['old', 10], ['new', 30], ['mid', 20]]) await saves.write(league(id, at)); const l = await saves.all(); assert.deepEqual(l.map(s => s.id), ['new', 'mid', 'old']); assert.deepEqual(l[0], { id: 'new', at: 30, head: { club: 'Club new' } }); });
test('the database is opened once', () => assert.equal(db.opened, 1));
test('whoever saves is told when there is no room', async () => { db.fail = new Error('QuotaExceededError'); await assert.rejects(saves.write(league('c', 1)), /Quota/); await assert.rejects(saves.all(), /Quota/); db.fail = null; assert.equal(await saves.read('c'), undefined); });
test('a database that would not open is tried again the next time', { todo: 'the failure is kept, so nothing can be saved or loaded until the page is loaded again' }, async () => { const { saves: later } = await import('../../src/app/saves.js?later'); db.shut = new Error('UnknownError'); await assert.rejects(later.all(), /Unknown/); db.shut = null; await later.write(league('d', 1)); assert.deepEqual((await later.read('d')).state, { day: 1 }); });
