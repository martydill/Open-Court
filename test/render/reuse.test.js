import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { reuse } from '../../src/render/reuse.js';

// a sheet of w by w squares, its triangles shuffled
const sheet = w => { const t = []; for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const a = y * (w + 1) + x, b = a + w + 1; t.push([a, a + 1, b], [a + 1, b + 1, b]); } for (let i = t.length - 1, s = 1; i > 0; i--) { s = s * 16807 % 2147483647; const j = s % (i + 1); [t[i], t[j]] = [t[j], t[i]]; } return new Uint16Array(t.flat()); };
const triangles = ix => Array.from({ length: ix.length / 3 }, (_, i) => ix.slice(i * 3, i * 3 + 3).join()), sorted = ix => triangles(ix).sort();
// points worked out for each triangle by a card that remembers the last 16
const cost = ix => { const kept = []; let n = 0; for (const v of ix) if (!kept.includes(v)) { n++; kept.push(v); if (kept.length > 16) kept.shift(); } return n / (ix.length / 3); };

describe('the order of a mesh’s triangles', () => {
  test('is far better at using points again', () => { const ix = sheet(30); assert.ok(cost(ix) > 2.5); assert.ok(cost(reuse(ix)) < .85, `${cost(reuse(ix))}`); });
  test('keeps every triangle, corner for corner, and leaves the list it was given alone', () => { const ix = sheet(12), was = ix.slice(), out = reuse(ix); assert.deepEqual(sorted(out), sorted(ix)); assert.deepEqual(ix, was); assert.ok(out instanceof Uint16Array); });
  test('no triangle moves to another part, and what belongs to none stays put', () => { const ix = sheet(10), out = reuse(ix, [300, 150]); for (const [a, b] of [[0, 300], [300, 450]]) assert.deepEqual(sorted(out.slice(a, b)), sorted(ix.slice(a, b))); assert.deepEqual(out.slice(450), ix.slice(450)); });
  test('copes with loose pieces, triangles that are there twice and ones without any area', () => { const ix = [0, 1, 2, 9, 8, 7, 0, 1, 2, 4, 4, 5, 20, 21, 22]; assert.deepEqual(sorted(reuse(ix)), sorted(ix)); assert.deepEqual(reuse([]), []); assert.deepEqual(reuse([3, 4, 5]), [3, 4, 5]); });
});
