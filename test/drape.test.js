// The shorts start smooth. The cloth rig supplies the folds when a leg bends.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rig, unpack } from '../src/animation/anim.js';
import { ClothRig, NCL } from '../src/animation/cloth.js';
import { hem, lighten, Shorts } from '../src/characters/drape.js';
import { Slack } from '../src/characters/slack.js';
import { fitWaist } from '../src/characters/waist.js';
import { TEAMS } from '../src/game/league.js';
import { DT, lib, motionJson } from './helpers.js';

const g = motionJson(), M = g.geo.meta, u = n => unpack(g.geo.data[n], g.geo.shape[n]).slice(), ix = u('idx'), N = u('nor'), ao = u('ao'), groups = []; M.groups.reduce((o, n) => { groups.push([o, o + n]); return o + n; }, 0);
const P = Float32Array.from(u('pos'), v => M.pos[0] + v / 65535 * M.pos[1]);
hem(P, N, ix, groups[6]);
const si = u('si'), sw = u('sw');
fitWaist(P, si, sw, ix, groups[5], groups[6]);
const shorts = new Shorts(P, ix, groups[6], g.H);
const Q = P.slice(), n = N.slice();
shorts.apply(Q, n);

test('the shorts and jersey release their folds when the player stands up', () => {
  const pos = Q.slice();
  new Slack(pos, ix, groups[5]).apply(pos, n.slice());
  const panel = shorts.fitLegs(si, sw, g.bones);
  const cloth = new ClothRig(pos, si, sw, ix, groups[5], groups[6], g.H, panel);
  const state = cloth.state(), offset = (g.bones.length + 1) * 16;
  const bm = new Float32Array(offset + NCL * 4);
  const p = TEAMS[0].roster[0], rig = new Rig(lib(), p.s, p.look.b);
  rig.phase = .1;
  rig.idleT = 1;
  const settle = mode => {
    for (let i = 0; i < 120; i++) {
      rig.update({ x: 0, z: 0, yaw: 0, vf: 0, vl: 0, mode }, DT);
      rig.write(bm);
      cloth.step(state, bm, DT, offset);
    }
  };
  // The upper rings store local compression, the lower rings store shear.
  const peak = (start, count) => Math.max(...Array.from({ length: count }, (_, i) =>
    Math.abs(bm[offset + 4 * (start + i) + 3])));
  settle('stance');
  assert.ok(Math.max(peak(0, 8), peak(16, 8)) > .5);
  assert.ok(peak(32, 10) > .5);
  settle('idle');
  for (const [start, count] of [[0, 8], [16, 8], [32, 10]]) {
    assert.ok(peak(start, count) < .15);
    assert.ok(peak(start + count, count) < .3);
  }
});

test('the front of each thigh loses the creases sculpted into the original mesh', () => {
  // Measure how abruptly the upward tilt changes along the hanging fabric.
  // Exclude the gusset and the turn into the waistband.
  for (const leg of [0, 1]) {
    let before = 0, after = 0, count = 0;
    for (const [i, v] of shorts.at.entries()) {
      const o = 3 * v, y = P[o + 1];
      if (shorts.where[i].leg !== leg || y < .68 || y > .94 || P[o + 2] < .065 || Math.abs(P[o]) < .045) continue;
      for (const j of shorts.near[i]) {
        const b = 3 * shorts.at[j];
        if (Math.abs(P[b + 1] - y) < .01) continue;
        before += (N[o + 1] - N[b + 1]) ** 2;
        after += (n[o + 1] - n[b + 1]) ** 2;
        count++;
      }
    }
    assert.ok(count > 100);
    assert.ok(after < .4 * before, `leg ${leg} retained ${after / before} of the variation`);
  }
});

test('only the shorts change, and the waistband stays as fitted', () => {
  const cloth = new Set(ix.subarray(...groups[6]));
  for (let v = 0; v < P.length / 3; v++) {
    if (cloth.has(v) && P[v * 3 + 1] < 1.045) continue;
    for (let k = v * 3; k < v * 3 + 3; k++) {
      assert.equal(Q[k], P[k]);
      assert.equal(n[k], N[k]);
    }
  }
});

test('the cut stays close to the legs and holds together across texture seams', () => {
  for (const [v, i] of shorts.all) {
    const o = v * 3, b = shorts.at[i] * 3;
    assert.ok(Math.hypot(Q[o] - P[o], Q[o + 1] - P[o + 1], Q[o + 2] - P[o + 2]) < .018);
    assert.ok(Math.abs(Math.hypot(n[o], n[o + 1], n[o + 2]) - 127) < 2);
    for (let k = 0; k < 3; k++) assert.ok(Math.abs(Q[o + k] - Q[b + k]) < 1e-4);
  }
});

test('lightening the shadows between the legs leaves the other materials alone', () => {
  const a = ao.slice(), cloth = new Set(ix.subarray(...groups[6]));
  lighten(a, ix, groups[6]);
  for (let v = 0; v < a.length; v++) {
    if (cloth.has(v)) assert.ok(a[v] >= 140 && a[v] >= ao[v]);
    else assert.equal(a[v], ao[v]);
  }
});
