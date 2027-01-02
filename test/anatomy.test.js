// The final detail mesh. Keep the hands articulated and the corrective
// offsets local even when another surface lies against the skin.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unpack } from '../src/animation/anim.js';
import { FINE, finest, LIMBS } from '../src/characters/finer.js';
import { refineHands } from '../src/characters/hands.js';
import { handContact } from '../src/characters/contact.js';
import { CT } from '../src/game/court.js';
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

test('the distant phone mesh shares the finished skin and only simplifies the body', () => {
  const wide = arms.firstIndex, [from, to] = groups[1], last = wide.length - (ix.length - to);
  assert.deepEqual(wide.subarray(0, from), ix.subarray(0, from));
  assert.deepEqual(wide.subarray(last), ix.subarray(to));
  const skin = wide.subarray(from, last), full = vertices(1);
  assert.equal(skin.length % 3, 0);
  assert.ok(skin.length > M.groups[1] && skin.length < (to - from) / 2);
  assert.ok(skin.every(v => full.has(v)));
  for (let i = 0; i < skin.length; i += 3) {
    const a = skin[i], b = skin[i + 1], c = skin[i + 2];
    assert.ok(a !== b && b !== c && a !== c);
  }
});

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

test('a ball intersecting the fingertips moves the whole hand, independently on each side', () => {
  const contact = handContact(g), j = g.bones.length * 16;
  const bm = new Float32Array(j + 16);
  for (let i = 0; i < j; i += 16) bm[i] = bm[i + 5] = bm[i + 10] = bm[i + 15] = 1;
  const rest = bm.slice(0, j);
  for (const [side, name] of ['L', 'R'].entries()) {
    const p = g.H[name + ' Finger22'];
    bm.set([p[0], p[1] - CT.B + .02, p[2], CT.B], j);
    contact(bm, j);
    const off = j + 4 + side * 4, other = j + 8 - side * 4;
    assert.deepEqual([...bm.subarray(other, other + 3)], [0, 0, 0]);
    assert.ok(Math.hypot(...p.map((x, i) => x + bm[off + i] - bm[j + i])) > CT.B + .009);
    const once = bm.slice();
    contact(bm, j);
    assert.deepEqual(bm, once, 'replaying a frame must not accumulate an offset');
    bm[j + 3] = 0;
    contact(bm, j);
    assert.ok(bm.subarray(j + 4).every(v => v === 0));
    assert.deepEqual(bm.slice(0, j), rest);
  }
});

test('the shoulder cap, elbow tip and kneecap retain more thickness than their inner creases', () => {
  const offsets = support(pos, nor, si, sw, ix, groups[1], g.bones, g.H);
  for (const side of [1, -1]) {
    for (const [name, outward] of [
      ['UpperArm', o => (side * nor[o] + nor[o + 1]) / 127],
      ['Forearm', o => -nor[o + 2] / 127],
      ['Calf', o => nor[o + 2] / 127]
    ]) {
      const joint = g.H[(side > 0 ? 'L ' : 'R ') + name];
      let outer = 0, inner = 0;
      for (const v of vertices(1)) {
        const o = 3 * v;
        if (Math.hypot(...joint.map((p, i) => p - pos[o + i])) > .10) continue;
        const d = outward(o);
        if (d > .6) outer = Math.max(outer, size(offsets, v));
        if (d < (name === 'UpperArm' ? .1 : -.6)) inner = Math.max(inner, size(offsets, v));
      }
      assert.ok(inner > 0 && outer > 1.35 * inner, [side, name, inner, outer].join(' '));
    }
  }
});
