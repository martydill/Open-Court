// The final detail mesh. Keep the hands articulated and the corrective
// offsets local even when another surface lies against the skin.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unpack } from '../src/animation/anim.js';
import { FINE, finest, LIMBS } from '../src/characters/finer.js';
import { refineHands } from '../src/characters/hands.js';
import { support } from '../src/characters/support.js';
import { Flesh } from '../src/characters/flesh.js';
import { motionJson } from './helpers.js';

const g = motionJson(), M = g.geo.meta;
const read = k => unpack(g.geo.data[k], g.geo.shape[k]);
const decode = k => Float32Array.from(read(k), x => M[k][0] + M[k][1] * x / 65535);
const start = M.groups[0], end = start + M.groups[1];
const arms = finest({ pos: decode('pos'), nor: read('nor'), si: read('si'), sw: read('sw'),
  uv: decode('uv'), more: [read('ao'), read('edge')] }, read('idx'), start, end, LIMBS, FINE, 1);
const mesh = refineHands(arms, start, end + arms.added, g);
const { pos, nor, si, sw, ix } = mesh, groups = [];
M.groups.reduce((a, n, i) => {
  const b = a + n + (i === 1 ? arms.added + mesh.added : 0);
  groups.push([a, b]);
  return b;
}, 0);
const vertices = i => new Set(ix.subarray(...groups[i]));
const size = (p, v) => Math.hypot(p[v * 3], p[v * 3 + 1], p[v * 3 + 2]);

test('both hands have rounded contours, local finger weights and stable wrists', () => {
  const extra = (pos.length - arms.pos.length) / 3;
  assert.ok(extra > 1500 && extra < 2700 && pos.length / 3 < 65536);
  for (const side of [1, -1]) {
    let count = 0, relief = 0;
    const digits = new Set();
    for (const v of vertices(1)) {
      if (pos[v * 3] * side <= .622) continue;
      count++;
      assert.ok(Math.abs(size(nor, v) - 127) < 2);
      const weights = sw.subarray(v * 4, v * 4 + 4);
      assert.equal(weights.reduce((a, b) => a + b), 255);
      if (3 * v < arms.pos.length) {
        const delta = [0, 1, 2].map(k => pos[3 * v + k] - arms.pos[3 * v + k]);
        relief = Math.max(relief, Math.hypot(...delta));
      }
      const bones = new Set();
      weights.forEach((w, i) => {
        const digit = g.bones[si[v * 4 + i]].match(/Finger(\d)/);
        if (w > 0 && digit) { digits.add(digit[1]); bones.add(digit[1]); }
      });
      if (pos[3 * v + 1] < 1.04) assert.ok(bones.size <= 1, 'a fingertip follows another finger');
    }
    assert.ok(count > 2100 && relief > .002 && relief < .004);
    assert.equal(digits.size, 5);
  }
  for (let v = 0; v < arms.pos.length / 3; v++) {
    if (Math.abs(arms.pos[3 * v]) <= .622) assert.equal(pos[3 * v], arms.pos[3 * v]);
  }
});

test('only blended skin has joint support and its radius stays bounded', () => {
  const offsets = support(pos, nor, si, sw, ix, groups[1], g.bones, g.H);
  const skin = vertices(1), active = new Set();
  for (let v = 0; v < pos.length / 3; v++) {
    const r = size(offsets, v);
    if (!r) continue;
    assert.ok(skin.has(v) && r < .025);
    assert.ok(sw.subarray(v * 4, v * 4 + 4).filter(Boolean).length > 1);
    for (let k = v * 4; k < v * 4 + 4; k++) if (sw[k]) active.add(g.bones[si[k]]);
  }
  for (const side of ['L', 'R']) for (const part of ['UpperArm', 'Forearm', 'Hand', 'Finger1', 'Calf'])
    assert.ok(active.has(side + ' ' + part), side + ' ' + part);
});

test('chest and back contours reach the shirt and fade before the collar and tuck', () => {
  const flesh = new Flesh(pos, si, sw, ix, groups, g.bones, g.H);
  const { d } = flesh.shapes.find(s => s.k === 'cut');
  for (const group of [1, 5]) {
    let front = 0, back = 0;
    for (const v of vertices(group)) {
      const [x, y, z] = pos.subarray(v * 3, v * 3 + 3);
      if (Math.abs(x) > .165 || y < 1.1 || y > 1.65) continue;
      assert.ok(size(d, v) < .009);
      if (group === 5 && (y < 1.18 || y > 1.615)) assert.ok(size(d, v) < .0001);
      if (z > 0) front = Math.max(front, d[3 * v + 2]);
      else back = Math.max(back, -d[3 * v + 2]);
    }
    assert.ok(front > .001 && back > .003, [group, front, back].join(', '));
  }
});
