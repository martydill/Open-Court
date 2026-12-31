// The website is a page of its own and the game. Nothing may be missing, and no link may lead nowhere.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';

const PAGES = ['index.html', 'play/index.html'];
const URL_ = 'https://example.com/ball';

test('every page of the website is whole', t => {
  const out = mkdtempSync(join(tmpdir(), 'open-court-site-'));
  t.after(() => rmSync(out, { recursive: true, force: true }));
  execFileSync(process.execPath, [join(import.meta.dirname, '../scripts/site.js'), out], { env: { ...process.env, SITE_URL: URL_, BUILD: 'v1.2.34' } });
  const read = f => readFileSync(join(out, f), 'utf8');

  for (const f of PAGES) {
    const page = read(f), at = new URL(f, 'https://site/base/');
    for (const [, to] of page.matchAll(/<(?:a|link|img|script|source)\b[^>]*?\b(?:href|src|srcset)="([^"]*)"/g)) {
      const url = new URL(to, at); if (url.host !== 'site') { assert.equal(url.protocol, 'https:'); continue; }
      assert.ok(!to.startsWith('/') && url.pathname.startsWith('/base/'), `${f}: ${to} only works at the root of a site`);
      const file = url.pathname.slice('/base/'.length).replace(/(^|\/)$/, '$1index.html');
      assert.ok(existsSync(join(out, file)), `${f} links to ${to}`);
      if (url.hash) assert.ok(read(file).includes(`id="${decodeURIComponent(url.hash.slice(1))}"`), `${f} links to ${to}`);
    }
    if (f === 'play/index.html') {
      assert.match(page, /<p id="build"[^>]*>Build <span[^>]*>1\.2\.34<\/span>/);
      const script = page.match(/<script type="module" src="([^"]+)"/)[1];
      assert.match(script, /^game-[\w-]+\.js$/);
      assert.match(page, /type="importmap".*rel="modulepreload"/s);
      assert.deepEqual([...page.matchAll(/rel="modulepreload" href="([^"]+)"/g)].map(m => m[1]), [script]);
      assert.match(page, /rel="stylesheet" href="game\.css"/);
      assert.ok(!existsSync(join(out, 'play/src')) && !existsSync(join(out, 'play/styles')));
      continue;
    }
    assert.doesNotMatch(page, /\{\{|undefined/);
  }
  assert.equal(read('index.html').match(/<li style=/g).length, 30);
  assert.ok(read('index.html').includes(`${URL_}/img/share.jpg`));
  assert.ok(existsSync(join(out, 'img/share.jpg')) && existsSync(join(out, 'img/clubs.webp')));
  const assets = join(import.meta.dirname, '../assets');
  for (const f of readdirSync(assets, { recursive: true }).filter(f => f.endsWith('.json'))) {
    const target = join(out, 'play/assets', f);
    assert.ok(!existsSync(target), f);
    assert.deepEqual(gunzipSync(readFileSync(target + '.gz')), readFileSync(join(assets, f)), f);
  }
});
