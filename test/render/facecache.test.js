// The pictures of faces, and what happens when one doesn't arrive.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

// assets.js needs a page. In its place: net.tex, which each test sets.
const code = s => 'data:text/javascript,' + encodeURIComponent(s), net = globalThis.net = { tex: null };
register(code(`export const resolve = (s, c, next) => s.endsWith('/assets.js') ? { url: ${JSON.stringify(code('export const tex = (...a) => globalThis.net.tex(...a);'))}, shortCircuit: true } : next(s, c);`));
const { FaceCache } = await import('../../src/render/faces.js');
const { faceWeight } = await import('../../src/render/faceblend.js');
const picture = u => ({ u, dispose() { } }), up = async u => picture(u), down = async u => { throw new Error(u + ' 503'); };

test('the women’s face blend covers stubble but leaves the hairline, ears and neck alone', () => {
  for (const sign of [-1, 1]) {
    const weight = (x, y) => faceWeight(.5 + sign * x, y);
    assert.equal(weight(.04, .49), 1);
    assert.equal(weight(.16, .45), 1);
    const cheek = weight(.09, .344);
    assert.ok(weight(.06, .28) > 0 && weight(.06, .28) < cheek);
    assert.ok(weight(.02, .356) > 0 && weight(.02, .356) < cheek);
    assert.equal(weight(.04, .14), 0);
    assert.equal(weight(.25, .36), 0);
    assert.equal(weight(.08, .60), 0);
  }
});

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

describe('features lent to somebody', () => {
  test('come with null for his own, straight away once they are here, and are fetched once', async () => {
    let n = 0; net.tex = u => { n++; return up(u); }; const F = new FaceCache(4, true), l = F.lend(['a01', null, 'b02']); assert.ok(l instanceof Promise); const [a, none, b] = await l; assert.equal(a.near.u, 'assets/heads/close/a01.webp'); assert.equal(b.relief.u, 'assets/heads/close/b02_n.jpg'); assert.equal(none, null);
    assert.equal(n, 4); assert.ok(Array.isArray(F.lend(['a01', null, 'b02']))); assert.equal(n, 4);
  });
  test('are borrowed from a head somebody on the floor wears', async () => { const F = new FaceCache(4, true); net.tex = up; const f = await F.load('a01'); net.tex = down; assert.equal(F.lend(['a01', null, null])[0].near, f.near); });
  test('one that fails can be asked for again', async () => { const F = new FaceCache(4, true); net.tex = down; await assert.rejects(F.lend(['a01', null, null]), /503/); net.tex = up; assert.ok((await F.lend(['a01', null, null]))[0].near); });
  test('only the last few are kept, and none that somebody is waiting for', async () => {
    let gone = 0; net.tex = async u => ({ u, dispose() { gone++; } }); const F = new FaceCache(4, true), ids = Array.from({ length: 30 }, (_, i) => 'h' + i), all = await Promise.all(ids.map(h => F.lend([h, null, null]))); assert.ok(all.every(l => l[0].near)); F.lend(['h29', null, null]); assert.equal(F.parts.size, 12); assert.equal(gone, 36);
  });
});
