// The same player, seen from courtside and from the stands.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ClothRig, NCL } from '../src/animation/cloth.js';
import { Shorts, drape, hem } from '../src/characters/drape.js';
import { TEAMS } from '../src/game/league.js';
import { unpack } from '../src/animation/anim.js';
import { refinePlayer, fitHead } from '../src/characters/detail.js';
import { motionJson } from './helpers.js';

const { H, geo: { data, shape, meta } } = motionJson();
const read = k => unpack(data[k], shape[k]);
const decode = k => Float32Array.from(read(k), x => meta[k][0] + meta[k][1] * x / 65535);
const original = { pos: decode('pos'), nor: read('nor'), uv: decode('uv'), si: read('si'),
  sw: read('sw'), ix: read('idx'), more: [read('ao'), read('edge')] };
const detail = refinePlayer(original, meta.groups), { mesh, groups, parents, first } = detail;
const sum = a => a.reduce((x, y) => x + y, 0);

test('close shots add curved edges without changing the original vertices or material order', () => {
  const n = mesh.pos.length / 3;
  assert.ok(n - first < 7000);
  assert.equal(sum(groups), mesh.ix.length);
  for (const k of ['pos', 'nor', 'uv', 'si', 'sw']) {
    assert.deepEqual(mesh[k].subarray(0, original[k].length), original[k]);
  }
  let a = 0, b = 0;
  for (const [i, count] of groups.entries()) {
    const old = original.ix.subarray(a, a + meta.groups[i]), next = mesh.ix.subarray(b, b + count);
    if (i === 1 || i === 3) assert.deepEqual(next, old);
    else {
      assert.ok(count > old.length);
      const vertices = new Set(old);
      assert.ok(next.every(v => v < first ? vertices.has(v) : v < n));
    }
    a += old.length;
    b += count;
  }
  for (let v = first; v < n; v++) {
    assert.equal(sum(mesh.sw.subarray(4 * v, 4 * v + 4)), 255);
    assert.ok(Math.abs(Math.hypot(...mesh.nor.subarray(3 * v, 3 * v + 3)) - 127) < 2);
  }
});

test('the new head vertices round the profile and follow changes to each face', () => {
  const pos = mesh.pos.slice(), nor = mesh.nor.slice(), skull = new Float32Array(pos.length);
  for (let i = 0; i < 3 * first; i += 3) {
    skull[i] = .03 * pos[i];
    pos[i] += skull[i];
  }
  fitHead(detail, pos, nor, skull);
  let rounded = 0;
  for (const [i, [a, b]] of parents.entries()) {
    const o = 3 * (first + i);
    assert.ok(Math.abs(pos[o] - mesh.pos[o] - skull[o]) < 1e-7);
    assert.ok(Math.abs(skull[o] - .5 * (skull[a * 3] + skull[b * 3])) < 1e-8);
    const bow = Math.hypot(...[0, 1, 2].map(k => pos[o + k] - .5 * (pos[a * 3 + k] + pos[b * 3 + k])));
    if (bow > .0001) rounded++;
    assert.ok(bow < .003);
  }
  assert.ok(rounded > 800);
});

test('both sides of the new texture seams stay together under skinning', () => {
  const seen = new Map();
  let seams = 0;
  for (let i = first; i < mesh.pos.length / 3; i++) {
    const point = mesh.pos.subarray(3 * i, 3 * i + 3).join();
    if (!seen.has(point)) { seen.set(point, i); continue; }
    const j = seen.get(point);
    for (const a of [mesh.si, mesh.sw]) {
      assert.deepEqual(a.subarray(4 * i, 4 * i + 4), a.subarray(4 * j, 4 * j + 4));
    }
    if (mesh.uv[2 * i] !== mesh.uv[2 * j]) seams++;
  }
  assert.ok(seams > 30);
});

test('highlights follow the folds without breaking up on the short edges', () => {
  const shorts = new Shorts(mesh.pos, mesh.ix, [mesh.ix.length - groups[6], mesh.ix.length], H);
  for (const player of TEAMS[0].roster.slice(0, 3)) {
    const n = mesh.nor.slice();
    shorts.apply(mesh.pos.slice(), n, mesh.more[0].slice(), drape(player));
    // Compare each normal with the surrounding ring. A smooth turn
    // cancels out, while alternating light and dark triangles stand out.
    let rough = 0;
    shorts.near.forEach((ring, i) => {
      const v = shorts.at[i];
      for (let k = 0; k < 3; k++) {
        const mean = sum(ring.map(j => n[shorts.at[j] * 3 + k])) / ring.length;
        rough += ((n[v * 3 + k] - mean) / 127) ** 2;
      }
    });
    const rms = Math.sqrt(rough / shorts.at.length);
    assert.ok(rms < .070, player.name + " has an uneven fold (" + rms + ")");
  }
});

test('shorts clear the knees and every cloth spring has an anchor at either detail level', () => {
  const cut = { ...original, pos: original.pos.slice(), nor: original.nor.slice() };
  const end = cut.ix.length, start = end - meta.groups[6];
  hem(cut.pos, cut.nor, cut.ix, [start, end]);
  const low = Math.min(...Array.from(cut.ix.subarray(start), v => cut.pos[3 * v + 1]));
  assert.ok(low > .64 && low < .67);
  for (const { mesh: m, groups: g } of [{ mesh: cut, groups: meta.groups }, refinePlayer(cut, meta.groups)]) {
    const last = m.ix.length, join = last - g[6];
    const rig = new ClothRig(m.pos, m.si, m.sw, m.ix, [join - g[5], join], [join, last], H);
    assert.equal(rig.an.length, NCL);
    for (const anchor of rig.an) {
      assert.ok(anchor.p.every(Number.isFinite));
      assert.ok(Math.abs(sum(anchor.w) - 1) < 1e-6);
    }
  }
});
