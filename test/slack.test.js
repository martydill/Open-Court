// There is room in the shirt above the waistband, and in the same place nowhere else.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unpack } from '../src/animation/anim.js';
import { Slack } from '../src/characters/slack.js';
import { fitWaist } from '../src/characters/waist.js';
import { motionJson } from './helpers.js';

const g = motionJson(), M = g.geo.meta, u = n => unpack(g.geo.data[n], g.geo.shape[n]).slice(), ix = u('idx'), N = u('nor'), groups = []; M.groups.reduce((o, n) => { groups.push([o, o + n]); return o + n; }, 0);
const P = Float32Array.from(u('pos'), v => M.pos[0] + v / 65535 * M.pos[1]);
fitWaist(P, u('si'), u('sw'), ix, groups[5], groups[6]);
const shirt = new Set(ix.subarray(...groups[5]));
const q = P.slice(), n = N.slice();
new Slack(P, ix, groups[5]).apply(q, n);

test('the shirt stands off the trunk without rolling down or turning into the body', () => {
  let most = 0;
  for (const v of shirt) {
    const o = v * 3, x = P[o], z = P[o + 2] - .02;
    const out = ((q[o] - x) * x + (q[o + 2] - P[o + 2]) * z) / Math.hypot(x, z);
    assert.ok(out > -1e-6 && out < .03);
    assert.equal(q[o + 1], P[o + 1]);
    most = Math.max(most, out);
  }
  assert.ok(most > .014);
});

test('the tuck, the chest and everything but the shirt stay as they were', () => {
  for (let v = 0; v < P.length / 3; v++) {
    if (shirt.has(v) && P[v * 3 + 1] >= 1.158 && P[v * 3 + 1] <= 1.47) continue;
    for (let k = v * 3; k < v * 3 + 3; k++) {
      assert.equal(q[k], P[k]);
      if (!shirt.has(v)) assert.equal(n[k], N[k]);
    }
  }
});

test('nothing tears, and normals stay one unit long', () => {
  const same = new Map();
  for (const v of shirt) {
    const o = v * 3, key = [0, 1, 2].map(i => Math.round(P[o + i] * 2e4)).join();
    if (same.has(key)) for (let i = 0; i < 3; i++) assert.ok(Math.abs(q[o + i] - q[same.get(key) * 3 + i]) < 1e-4);
    else same.set(key, v);
    assert.ok(Math.abs(Math.hypot(n[o], n[o + 1], n[o + 2]) - 127) < 3);
  }
});

test('the front, sides and back hang evenly above the tuck', () => {
  const front = [], other = [];
  for (const v of shirt) {
    const o = v * 3, y = P[o + 1];
    if (y < 1.24 || y > 1.29) continue;
    const facing = (P[o + 2] - .02) / Math.hypot(P[o], P[o + 2] - .02);
    const gap = Math.hypot(q[o] - P[o], q[o + 2] - P[o + 2]);
    if (facing >= .8) front.push(gap);
    if (facing <= .2) other.push(gap);
  }
  for (const panel of [front, other]) {
    assert.ok(panel.length > 10);
    assert.ok(Math.max(...panel) - Math.min(...panel) < 1e-6);
  }
  assert.ok(front[0] < other[0]);
});
