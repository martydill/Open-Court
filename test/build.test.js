// The built page has to run from file://, where the browser won't load any other local file.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('the built page needs no other local files', t => {
  const out = mkdtempSync(join(tmpdir(), 'open-court-'));
  t.after(() => rmSync(out, { recursive: true, force: true }));
  execFileSync(process.execPath, [join(import.meta.dirname, '../scripts/build.js'), out], { env: { ...process.env, BUILD: 'v1.2.34' } });
  const page = readFileSync(join(out, 'index.html'), 'utf8');
  assert.match(page, /<p id="build"[^>]*>Build <span[^>]*>1\.2\.34<\/span>/);

  for (const [, url] of page.matchAll(/<(?:script|link|img)\b[^>]*?\b(?:src|href)="([^"]*)"/g)) assert.match(url, /^(https|data):/);

  const { imports } = JSON.parse(page.match(/<script type="importmap">(.*?)<\/script>/s)[1]);
  assert.ok(imports['src/main.js']);
  for (const [name, url] of Object.entries(imports)) {
    if (!url.startsWith('data:')) { assert.match(url, /^https:/); continue; }
    const code = Buffer.from(url.split(',')[1], 'base64').toString();
    for (const [, to] of code.matchAll(/^\s*(?:import\s*|(?:import|export)\b[^'"\n]*\bfrom\s*)['"]([^'"\n]+)['"]/gm)) assert.ok(imports[to], `${name} imports ${to}`);
  }

  const game = page.match(/<script type="text\/plain" id="assets\/data\/game\.json">data:application\/json;base64,([^<]*)<\/script>/)[1];
  assert.deepEqual(Buffer.from(game, 'base64'), readFileSync(join(import.meta.dirname, '../assets/data/game.json')));
});
