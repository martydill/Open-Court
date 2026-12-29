// Saved leagues. Each is { id, at, head, state }; head is what the list shows.
import { database } from './database.js';
const run = database('opencourt', 'leagues', 'looseball');
export const saves = {
  all: async () => (await run('readonly', s => s.getAll())).map(({ id, at, head }) => ({ id, at, head })).sort((a, b) => b.at - a.at),
  read: id => run('readonly', s => s.get(id)),
  write: rec => run('readwrite', s => s.put(rec)),
  remove: id => run('readwrite', s => s.delete(id))
};
