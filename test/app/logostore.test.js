// The user's own logos in the browser's database: what the clubs use is kept, and nothing is thrown away that we couldn't look at first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TEAMS } from '../../src/game/league.js';
import { pictures } from '../../src/art/logos.js';

const kept = new Map(), db = { shut: true }, soon = fn => setTimeout(fn, 0), does = { getAll: () => [...kept.values()], put: r => { kept.set(r.id, r); }, delete: id => { kept.delete(id); } };
const transaction = () => { const t = { error: null, objectStore: () => Object.fromEntries(Object.entries(does).map(([k, fn]) => [k, (...a) => ({ result: fn(...a) })])) }; soon(() => t.oncomplete()); return t; };
globalThis.indexedDB = { open() { const r = { result: { transaction }, error: new Error('shut') }; soon(() => db.shut ? r.onerror() : r.onsuccess()); return r; } };
globalThis.Image = class { set src(v) { soon(() => v.startsWith('bad') ? this.onerror() : this.onload()); } };
const { logos } = await import('../../src/app/logostore.js'), quiet = async fn => { const { warn } = console; console.warn = () => { }; try { return await fn(); } finally { console.warn = warn; } }, use = (t, id, url = `data:${id}`) => { TEAMS[t].logo = id; if (id && !pictures.has(id)) pictures.set(id, { url, image: {} }); };

test('a database that won’t open does no harm, and nothing is thrown away afterwards', async () => { kept.set('old', { id: 'old', url: 'data:old' }); await quiet(() => logos.load()); db.shut = false; use(0, 'a'); await logos.keep(); assert.deepEqual([...kept.keys()].sort(), ['a', 'old']); });
test('the clubs’ pictures are there after a visit; one that is broken is passed over', async () => { pictures.clear(); kept.set('b', { id: 'b', url: 'bad' }); TEAMS[0].logo = 'a'; TEAMS[1].logo = 'b'; await quiet(() => logos.load()); assert.deepEqual([...pictures.keys()], ['a']); assert.equal(logos.url('a'), 'data:a'); assert.equal(logos.url('b'), null); });
test('what no club uses goes, and what one still names stays', async () => { use(0, 'c'); await logos.keep(); assert.deepEqual([...kept.keys()].sort(), ['b', 'c']); TEAMS[0].logo = TEAMS[1].logo = null; await logos.keep(); assert.equal(kept.size, 0); });
