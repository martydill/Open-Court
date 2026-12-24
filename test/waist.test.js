// The shirt stays tucked into the shorts, and the waistband fits it, on every build and in every pose.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TEAMS } from '../src/game/league.js';
import { Rig, unpack } from '../src/animation/anim.js';
import { Flesh } from '../src/characters/flesh.js';
import { above, fitWaist, reach, rim } from '../src/characters/waist.js';
import { DT, lib, motionJson } from './helpers.js';

const g = motionJson(), M = g.geo.meta, u = n => unpack(g.geo.data[n], g.geo.shape[n]).slice(), ix = u('idx'), N = u('nor'), groups = []; M.groups.reduce((o, n) => { groups.push([o, o + n]); return o + n; }, 0);
const P0 = Float32Array.from(u('pos'), v => M.pos[0] + v / 65535 * M.pos[1]), P = P0.slice(), si = u('si'), sw = u('sw'), SHIRT = groups[5], SHORTS = groups[6]; fitWaist(P, si, sw, ix, SHIRT, SHORTS);
const points = k => [...new Set(ix.subarray(...groups[k]))], AROUND = Array.from({ length: 24 }, (_, i) => [Math.cos(i / 24 * Math.PI * 2 + .01), .02 + Math.sin(i / 24 * Math.PI * 2 + .01)]);
const flesh = new Flesh(P, si, sw, ix, groups, g.bones, g.H), cloth = [...points(5), ...points(6)].filter(v => P[v * 3 + 1] > .9 && P[v * 3 + 1] < 1.3);

// The shirt and shorts of one man in one pose, seen from his hips: undoing the hip bone's own turn puts him upright at the middle again
function worn(p, pose) {
  const q = P.slice(); flesh.apply(q, new Int8Array(N), p.look.b); const r = new Rig(lib(), p.s, p.look.b); r.phase = .1; r.idleT = 1; for (let i = 0; i < 25; i++) r.update({ x: 0, z: 0, yaw: 0, vf: 0, vl: 0, mode: 'idle', ...pose }, DT);
  const bm = new Float32Array((g.bones.length + 1) * 16); r.write(bm); const o = g.bones.indexOf('Pelvis') * 16, c = [0, 4, 8].map(k => [bm[o + k], bm[o + k + 1], bm[o + k + 2]]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], D = dot(c[0], cross(c[1], c[2])), inv = [cross(c[1], c[2]), cross(c[2], c[0]), cross(c[0], c[1])];
  for (const v of cloth) { const w = [-bm[o + 12], -bm[o + 13], -bm[o + 14]]; for (let k = 0; k < 4; k++) { const a = sw[v * 4 + k] / 255, e = si[v * 4 + k] * 16; for (let j = 0; j < 3; j++) w[j] += a * (bm[e + j] * q[v * 3] + bm[e + 4 + j] * q[v * 3 + 1] + bm[e + 8 + j] * q[v * 3 + 2] + bm[e + 12 + j]); } for (let i = 0; i < 3; i++) q[v * 3 + i] = dot(inv[i], w) / D; }
  return q;
}

describe('the waist', () => {
  test('the waistband fits the shirt all the way round', () => {
    const shirt = above(P, ix, SHIRT, 1), band = above(P, ix, SHORTS, 1.04), top = rim(band);
    for (const [x, z] of AROUND) { const y = top(x, z), gap = reach(band, x, y - .004, z) - reach(shirt, x, y - .004, z), ledge = reach(band, x, y - .004, z) - reach(shirt, x, y + .02, z); assert.ok(gap > .002 && gap < .008, `gap ${gap}`); assert.ok(ledge < .012, `ledge ${ledge}`); }
  });
  test('nothing but the waist is changed', () => { for (let i = 0; i < P.length; i += 3) if (P0[i + 1] < 1 || P0[i + 1] > 1.2) for (let k = 0; k < 3; k++) assert.equal(P[i + k], P0[i + k]); const before = u('sw'), hem = points(6).filter(v => P[v * 3 + 1] < 1); for (const v of hem) for (let k = 0; k < 4; k++) assert.equal(sw[v * 4 + k], before[v * 4 + k]); });
  test('every point still has all its weight', () => { for (const v of points(6)) assert.equal(sw[v * 4] + sw[v * 4 + 1] + sw[v * 4 + 2] + sw[v * 4 + 3], 255); });
  const men = TEAMS.flatMap(t => t.roster).filter((_, i) => i % 15 === 0), below = rim(above(P, ix, SHORTS, 1.04)), tail = points(5).filter(v => { const d = below(P[v * 3], P[v * 3 + 2]) - P[v * 3 + 1]; return d > .004 && d < .03; });
  for (const [name, pose] of Object.entries({ standing: {}, 'in a stance': { mode: 'stance' }, running: { vf: 6 } })) test(`the shirt stays inside ${name}, on every build`, () => {
    for (const p of men) { const q = worn(p, pose), band = above(q, ix, SHORTS, 1.02); for (const v of tail) { const r = reach(band, q[v * 3], q[v * 3 + 1], q[v * 3 + 2]), out = Math.hypot(q[v * 3], q[v * 3 + 2] - .02) - r; assert.ok(!r || out < 0, `${p.name}: ${(out * 1000).toFixed(1)} mm out`); } }
  });
});

// three.js turns objectNormal with the skeleton before begin_vertex, where the point itself is still at rest. Pushing along it moved cloth the wrong way on anyone not facing +z.
test('cloth is pushed out along the normal at rest', () => { const s = readFileSync(new URL('../src/shaders.js', import.meta.url), 'utf8'); assert.doesNotMatch(s, /transformed\s*[+-]=\s*objectNormal/); });
