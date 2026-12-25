// Saved leagues, in the browser's database: there is no room for them in localStorage. Each is { id, at, head, state }; head is what the list shows.
const DB = 'looseball', STORE = 'leagues'; let opening = null;
const open = () => opening ||= new Promise((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked')); }).catch(e => { opening = null; throw e; }); // one that failed is tried again the next time
async function run(mode, fn) { const db = await open(); return new Promise((ok, no) => { const t = db.transaction(STORE, mode), r = fn(t.objectStore(STORE)); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); }
export const saves = {
  all: async () => (await run('readonly', s => s.getAll())).map(({ id, at, head }) => ({ id, at, head })).sort((a, b) => b.at - a.at),
  read: id => run('readonly', s => s.get(id)),
  write: rec => run('readwrite', s => s.put(rec)),
  remove: id => run('readwrite', s => s.delete(id))
};
