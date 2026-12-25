// The pictures of faces, and what happens when one doesn't arrive.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

// assets.js needs a page. In its place: net.tex, which each test sets.
const code = s => 'data:text/javascript,' + encodeURIComponent(s), net = globalThis.net = { tex: null };
register(code(`export const resolve = (s, c, next) => s.endsWith('/assets.js') ? { url: ${JSON.stringify(code('export const tex = (...a) => globalThis.net.tex(...a);'))}, shortCircuit: true } : next(s, c);`));
const { FaceCache } = await import('../../src/render/faces.js');
const picture = u => ({ u, dispose() { } }), up = async u => picture(u), down = async u => { throw new Error(u + ' 503'); };

describe('a face that did not load', () => {
  test('is asked for again next time', async () => {
    const F = new FaceCache(4, false); net.tex = down; await assert.rejects(F.load('a01'), /503/); assert.equal(F.ready('a01'), false);
    net.tex = up; assert.equal((await F.load('a01')).map.u, 'assets/heads/a01.jpg'); assert.equal(F.ready('a01'), true); assert.ok(F.get('a01').map);
  });
  test('fails for everybody who was waiting, and leaves the others alone', async () => {
    const F = new FaceCache(4, false); net.tex = u => u.includes('a01') ? down(u) : up(u); const [a, b, c] = await Promise.allSettled([F.load('a01'), F.load('a01'), F.load('b02')]); assert.deepEqual([a.status, b.status, c.status], ['rejected', 'rejected', 'fulfilled']); assert.equal(F.ready('b02'), true); assert.equal(F.map.size, 1);
  });
});
test('a face is fetched once, however often it is asked for', async () => {
  let n = 0; net.tex = u => { n++; return up(u); }; const F = new FaceCache(4, false); await Promise.all([F.load('a01'), F.load('a01')]); await F.load('a01'); assert.equal(n, 1);
});
