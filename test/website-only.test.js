// Which pull requests go without the game's tests and without a release: those that change nothing but the website.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('only the website goes without the tests of the game', { skip: process.platform === 'win32' }, t => {
  const dir = mkdtempSync(join(tmpdir(), 'open-court-gh-')); t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, 'gh'), '#!/bin/sh\n[ "$FILES" = fail ] && exit 1\nprintf "%s" "$FILES"\n'); chmodSync(join(dir, 'gh'), 0o755); // stands in for GitHub
  const only = (...files) => execFileSync('bash', [join(import.meta.dirname, '../.github/website-only.sh')], { encoding: 'utf8', stdio: 'pipe', env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, GITHUB_REPOSITORY: 'a/b', PR: '1', FILES: files.join('\n') } }).trim();
  assert.equal(only('site/index.html', 'site/img/dunk.webp', 'scripts/site.js', 'test/site.test.js'), 'true');
  for (const f of ['src/main.js', 'index.html', 'src/site/a.js', 'scripts/site.json', 'package.json', '.github/workflows/ci.yml']) assert.equal(only('site/index.html', f), 'false', f);
  assert.equal(only(), 'false');
  assert.throws(() => only('fail')); // no answer from GitHub is not a yes
});
