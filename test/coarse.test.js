// The lighter meshes for people far from the camera.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coarsen } from '../src/characters/coarse.js';

// a flat sheet, n by n squares and one metre wide, as two stretches of triangles
function sheet(n) {
  const pos = [], uv = [], ix = []; for (let y = 0; y <= n; y++) for (let x = 0; x <= n; x++) { pos.push(x / n, y / n, 0); uv.push(x / n, y / n); }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = y * (n + 1) + x; ix.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); } return { pos, uv, ix, groups: [ix.length / 2, ix.length / 2] };
}
const area = (pos, ix) => { let s = 0; for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [0, 1, 2].map(k => [pos[ix[i + k] * 3], pos[ix[i + k] * 3 + 1]]); s += ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2; } return s; };

test('fewer triangles over the same points, still in their stretches', () => {
  const S = sheet(40), c = coarsen(S.pos, S.uv, S.ix, S.groups, [.1, .1]); assert.equal(c.groups.length, 2); assert.equal(c.groups[0] + c.groups[1], c.index.length); assert.ok(c.groups.every(n => n > 0 && n % 3 === 0));
  assert.ok(c.index.length < S.ix.length / 4); assert.ok(c.index.every(v => v < S.pos.length / 3)); for (let i = 0; i < c.index.length; i += 3) assert.equal(new Set(c.index.subarray(i, i + 3)).size, 3);
});
test('the shape stays whole', () => { const S = sheet(40), c = coarsen(S.pos, S.uv, S.ix, [S.ix.length], [.1]); assert.ok(Math.abs(area(S.pos, c.index) - 1) < .12, `${area(S.pos, c.index)}`); });
test('cells smaller than the mesh change nothing', () => { const S = sheet(8), c = coarsen(S.pos, S.uv, S.ix, S.groups, [.001, .001]); assert.deepEqual([...c.index], S.ix); });
