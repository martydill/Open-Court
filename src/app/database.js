import { WOMEN } from '../mode.js';
// The browser's database, for what is too big for localStorage. Each kind of thing has a database of its own, with one store in it, so adding a kind never means upgrading the others.
// database(name, store, was) gives a function: run(mode, fn) hands fn the store and returns what the request it makes gave, once that is safely written.
// was: the name it had before the game was renamed. What is in there is copied the first time the new one is made, and the old one is left alone.
const asked = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked')); });
// null when there is no such database yet and nothing was given to make it with
async function connect(name, store, rows) {
  let missing = false; const r = indexedDB.open(name, 1);
  r.onupgradeneeded = () => { if (!rows) { missing = true; r.transaction.abort(); return; } const s = r.result.createObjectStore(store, { keyPath: 'id' }); for (const row of rows) s.put(row); }; // all of it in one go, or nothing
  try { return await asked(r); } catch (e) { if (missing) return null; throw e; }
}
async function before(name, store) { const db = await connect(name, store); if (!db) return []; try { return await asked(db.transaction(store, 'readonly').objectStore(store).getAll()); } finally { db.close(); } }
export function database(name, store, was) {
  if (WOMEN) { name += '-women'; was = null; }
  let opening = null; const open = () => opening ||= (async () => await connect(name, store) || connect(name, store, was ? await before(was, store) : []))().catch(e => { opening = null; throw e; }); // one that failed is tried again the next time
  return async (mode, fn) => { const db = await open(); return new Promise((ok, no) => { const t = db.transaction(store, mode), r = fn(t.objectStore(store)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };
}
