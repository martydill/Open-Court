import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { unpack } from '../../src/animation/anim.js';
import '../page.js';
const { closeLips, portraits } = await import('../../src/venue/expressions.js');

test('all twelve mouth openings close on the same animated vertices, including the uneven six-sided loop', () => {
  const { people } = JSON.parse(readFileSync(new URL('../../assets/crowd/fans.json', import.meta.url)));
  assert.equal(people.length, 12);
  for (const p of people) {
    const uv = unpack(p.uv, ['uint16']), before = unpack(p.idx, ['uint16']);
    const mouth = i => {
      const x = uv[2*i] * 1536 / 65535 % 384 - 256, y = uv[2*i+1] * 768 / 65535 % 256;
      return x > 54 && x < 74 && y > 48 && y < 57;
    };
    const boundary = ix => {
      const edges = new Map();
      for (let i = 0; i < ix.length; i += 3) for (let k = 0; k < 3; k++) {
        const a = ix[i+k], b = ix[i+(k+1)%3];
        if (mouth(a) && mouth(b)) {
          const key = Math.min(a,b) * p.n + Math.max(a,b);
          edges.set(key, (edges.get(key) || 0) + 1);
        }
      }
      return [...edges.values()].filter(n => n === 1).length;
    };
    assert.ok(boundary(before) >= 3);
    const after = closeLips(uv, before);
    assert.equal(boundary(after), 0);
    assert.equal(after.length % 3, 0);
    assert.ok(after.every(i => i < p.n));
    assert.ok(after.length <= before.length);
    assert.deepEqual(closeLips(uv, before), after);
  }
});

test('the face atlas uses existing, distinct staff scans', async () => {
  const names = new Set();
  await assert.rejects(portraits(async name => {
    names.add(name);
    assert.ok(readFileSync(new URL('../../' + name, import.meta.url)).length);
    throw new Error('optional photograph unavailable');
  }), /optional photograph unavailable/);
  assert.equal(names.size, 8);
});
