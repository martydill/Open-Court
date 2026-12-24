// Copies what the game needs to run into dist/, ready to put on any static file server.
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { basename, join } from 'node:path';

const root = join(import.meta.dirname, '..');
const out = join(root, 'dist');
const parts = ['index.html', 'styles', 'src', 'assets', 'LICENSE', 'credits.txt'];

rmSync(out, { recursive: true, force: true });
mkdirSync(out);
for (const part of parts) {
  cpSync(join(root, part), join(out, part), { recursive: true, filter: f => basename(f) !== '.DS_Store' });
}
console.log(`Built ${parts.length} entries into dist/`);
