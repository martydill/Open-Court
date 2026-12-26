// A comment in the middle of a line switches off whatever code comes after it, and the game goes on without it. It has happened, so look for it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const CODE = /[;{}]\s*(if \(|return\b|const |let |for \(|this\.|[\w.]+ = )|\) (return\b|\{)|;\s*$/; // what a remark never looks like
const swallowed = line => { const m = line.match(/^.*?\S.*?\s\/\/ (.*)$/); return !!m && CODE.test(m[1]); }; // from the first remark on the line: there may be a second one after the code it hides

test('no comment hides code', () => {
  assert.ok(swallowed('const a = 1; // the first one if (a) return; b = 2;')); assert.ok(swallowed('a(); // the first one if (a) return; // the second')); assert.ok(!swallowed('const a = 1; // the first one; there may be others')); assert.ok(!swallowed('// call it with { a, b }; return early if there is nothing to do;'));
  const src = new URL('../src/', import.meta.url), found = []; for (const f of readdirSync(src, { recursive: true })) if (f.endsWith('.js')) readFileSync(new URL(f.replaceAll('\\', '/'), src), 'utf8').split('\n').forEach((l, i) => { if (swallowed(l)) found.push(`${f}:${i + 1}`); }); assert.deepEqual(found, []);
});
