// There is room in the shirt above the waistband, and in the same place nowhere else.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TEAMS } from '../src/game/league.js';
import { unpack } from '../src/animation/anim.js';
import { billow, Slack } from '../src/characters/slack.js';
import { lighten } from '../src/characters/drape.js';
import { fitWaist } from '../src/characters/waist.js';
import { motionJson } from './helpers.js';

const g = motionJson(), M = g.geo.meta, u = n => unpack(g.geo.data[n], g.geo.shape[n]).slice(), ix = u('idx'), N = u('nor'), ao = u('ao'), groups = []; M.groups.reduce((o, n) => { groups.push([o, o + n]); return o + n; }, 0);
const P = Float32Array.from(u('pos'), v => M.pos[0] + v / 65535 * M.pos[1]); fitWaist(P, u('si'), u('sw'), ix, groups[5], groups[6]); const slack = new Slack(P, ix, groups[5]), shirt = new Set(ix.subarray(...groups[5])), men = TEAMS.flatMap(t => t.roster).filter((_, i) => i % 11 === 0);
const wear = p => { const q = P.slice(), n = new Int8Array(N); slack.apply(q, n, billow(p)); return [q, n]; };

test('it stands off his sides, and never goes into him', () => {
  for (const p of men) { const [q] = wear(p); let most = 0; for (const v of shirt) { const o = v * 3, x = P[o], z = P[o + 2] - .02, out = ((q[o] - x) * x + (q[o + 2] - P[o + 2]) * z) / Math.hypot(x, z); assert.ok(out > -1e-6 && out < .03, `${p.name}: ${(out * 1000).toFixed(1)} mm`); most = Math.max(most, out); } assert.ok(most > .014, `${p.name}: ${(most * 1000).toFixed(1)} mm`); }
});
test('the tuck, the chest and everything but the shirt stay as they were', () => { const [q, n] = wear(men[2]); for (let v = 0; v < P.length / 3; v++) if (!shirt.has(v) || P[v * 3 + 1] < 1.158 || P[v * 3 + 1] > 1.47) for (let k = v * 3; k < v * 3 + 3; k++) { assert.equal(q[k], P[k]); if (!shirt.has(v)) assert.equal(n[k], N[k]); } });
test('nothing tears, and normals stay one unit long', () => {
  const [q, n] = wear(men[4]), same = new Map(); for (const v of shirt) { const o = v * 3, k = [0, 1, 2].map(i => Math.round(P[o + i] * 2e4)).join(); if (same.has(k)) for (let i = 0; i < 3; i++) assert.ok(Math.abs(q[o + i] - q[same.get(k) * 3 + i]) < 1e-4); else same.set(k, v); assert.ok(Math.abs(Math.hypot(n[o], n[o + 1], n[o + 2]) - 127) < 3); }
});
test('no two men have the same folds in it', () => { const all = TEAMS.flatMap(t => t.roster); assert.equal(new Set(all.map(p => JSON.stringify(billow(p)))).size, all.length); });
test('the shorts are nowhere near black, and what lay in the light still does', () => { const a = ao.slice(), cloth = new Set(ix.subarray(...groups[6])); lighten(a, ix, groups[6]); for (let v = 0; v < a.length; v++) if (cloth.has(v)) assert.ok(a[v] >= 140 && a[v] >= ao[v]); else assert.equal(a[v], ao[v]); });

test('the folds fall over the waist and shade their hollows without shading the binding', () => {
  const pos = P.slice(), shade = new Uint8Array(ao.length).fill(255);
  slack.apply(pos, N.slice(), billow(men[0]), shade);
  let drop = 0, hollows = 0;
  for (const v of shirt) {
    const y = P[3*v+1];
    if (y < 1.158 || y > 1.47) assert.equal(shade[v], 255);
    if (y > 1.19 && y < 1.29) {
      drop = Math.max(drop, y - pos[3*v+1]);
      if (shade[v] < 215) hollows++;
    }
    assert.ok(shade[v] > 100);
  }
  assert.ok(drop > .014 && drop < .025);
  assert.ok(hollows > 12);
});
