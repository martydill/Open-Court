// The built page has to run from file://, where the browser won't load any other local file.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { el } from './page.js';

test('staff share each download and can retry a failed one', async t => {
  const { json } = await import('../src/assets.js');
  const path = 'assets/coaches/example/model.json';
  el(path).textContent = path;
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ model: 1 }));
  fetch.mock.mockImplementationOnce(async () => new Response(null, { status: 503 }));
  await assert.rejects(json(path), /503/);
  const pair = await Promise.all([json(path), json(path)]);
  assert.deepEqual(pair, [{ model: 1 }, { model: 1 }]);
  assert.equal(await json(path), pair[0]);
  assert.equal(fetch.mock.callCount(), 2);
});

test('staff share images but own their textures, and release object URLs even on failure', async t => {
  const { tex } = await import('../src/assets.js');
  const path = 'assets/coaches/example/body.jpg';
  el(path).textContent = path;
  t.mock.method(globalThis, 'fetch', async () => new Response('image'));
  const revoke = t.mock.method(URL, 'revokeObjectURL');
  const urls = [];
  globalThis.Image = class {
    set src(url) {
      urls.push(url);
      if (urls.length === 1) this.onerror(new Error('bad image'));
      else this.onload();
    }
  };
  t.after(() => { delete globalThis.Image; });
  await assert.rejects(tex(path, true), /bad image/);
  const [a, b] = await Promise.all([tex(path, true), tex(path, true)]);
  assert.notEqual(a, b);
  assert.equal(a.image, b.image);
  assert.equal(urls.length, 2);
  assert.deepEqual(revoke.mock.calls.map(c => c.arguments[0]), urls);
});

test('the built page needs no other local files', async t => {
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
    // Minification puts several imports on one line.
    for (const [, to] of code.matchAll(/(?:^|;)\s*(?:import\s*|(?:import|export)\b[^'";\n]*\bfrom\s*)['"]([^'"\n]+)['"]/gm)) assert.ok(imports[to], `${name} imports ${to}`);
  }

  const main = Buffer.from(imports['src/main.js'].split(',')[1], 'base64');
  const size = file => statSync(join(import.meta.dirname, '..', file)).size;
  assert.ok(main.length < size('src/main.js'), 'minified entry point');
  const css = [...page.matchAll(/<style>(.*?)<\/style>/gs)].map(m => m[1]);
  const styles = readdirSync(join(import.meta.dirname, '../styles')).filter(f => f.endsWith('.css'));
  assert.equal(css.length, styles.length);
  assert.ok(Buffer.byteLength(css.join('')) < styles.reduce((n, f) => n + size('styles/' + f), 0), 'minified styles');

  const { json } = await import('../src/assets.js');
  const assets = join(import.meta.dirname, '../assets');
  for (const [, path, url] of page.matchAll(/<script type="text\/plain" id="(assets\/[^"]+\.json)">([^<]*)<\/script>/g)) el(path).textContent = url;
  for (const file of readdirSync(assets, { recursive: true }).filter(f => f.endsWith('.json'))) {
    const path = 'assets/' + file.replaceAll(sep, '/');
    assert.match(el(path).textContent, /^data:application\/gzip;base64,/, path);
    assert.deepEqual(await json(path), JSON.parse(readFileSync(join(assets, file), 'utf8')), path);
  }
});
