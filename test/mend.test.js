// The head's mesh is closed where it should be, and the filling lies flat in the holes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { unpack } from '../src/animation/anim.js';
import { mend } from '../src/characters/mend.js';

const { geo } = JSON.parse(readFileSync(new URL('../assets/data/game.json', import.meta.url))), get = n => unpack(geo.data[n], geo.shape[n]), scale = n => Float32Array.from(get(n), x => geo.meta[n][0] + x / 65535 * geo.meta[n][1]);
const P = scale('pos'), uv = scale('uv'), idx = get('idx'), end = geo.meta.groups[0], more = mend(P, idx, end), p = v => [...P.subarray(v * 3, v * 3 + 3)];

test('the holes by the collar and the cracks in the face are closed', () => {
  const near = (x, y, z) => more.some(v => Math.hypot(p(v)[0] - x, p(v)[1] - y, p(v)[2] - z) < .012);
  for (const s of [-1, 1]) for (const q of [[.078, 1.710, -.005], [.076, 1.857, .055], [.072, 1.828, .054], [.060, 1.780, .056]]) assert.ok(near(q[0] * s, q[1], q[2]), `${s * q[0]}, ${q[1]}`);
  assert.ok(near(-.074, 1.900, .057)); // this one is on one side only
  assert.equal(mend(P, Uint16Array.from([...idx.subarray(0, end), ...more]), end + more.length).length, 0, 'nothing is left to close');
});

test('the eyes, the ring round the neck and the edge under the shirt stay open', () => {
  assert.ok(more.length / 3 < 40, `${more.length / 3} triangles`);
  for (const v of more) { const [, y, z] = p(v); assert.ok(!(z > .085 && y > 1.88), 'eye'); assert.ok(y > 1.69, 'shirt'); assert.ok(y < 1.722 || y > 1.75, 'ring'); }
});

test('the filling takes its skin from around the hole', () => {
  for (let i = 0; i < more.length; i += 3) for (const k of [0, 1]) { const u = [0, 1, 2].map(q => uv[more[i + q] * 2 + k]); assert.ok(Math.max(...u) - Math.min(...u) < .08); }
});
