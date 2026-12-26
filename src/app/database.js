// The browser's database, for what is too big for localStorage. Each kind of thing has a database of its own, with one store in it, so adding a kind never means upgrading the others.
// database(name, store) gives a function: run(mode, fn) hands fn the store and returns what the request it makes gave, once that is safely written.
export function database(name, store) {
  let opening = null; const open = () => opening ||= new Promise((ok, no) => { const r = indexedDB.open(name, 1); r.onupgradeneeded = () => r.result.createObjectStore(store, { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked')); }).catch(e => { opening = null; throw e; }); // one that failed is tried again the next time
  return async (mode, fn) => { const db = await open(); return new Promise((ok, no) => { const t = db.transaction(store, mode), r = fn(t.objectStore(store)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };
}
