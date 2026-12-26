// Everybody wears the one pair of shorts on the player model, and no two hang alike.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TEAMS } from '../src/game/league.js';
import { unpack } from '../src/animation/anim.js';
import { drape, Shorts } from '../src/characters/drape.js';
import { fitWaist } from '../src/characters/waist.js';
import { motionJson } from './helpers.js';

const g = motionJson(), M = g.geo.meta, u = n => unpack(g.geo.data[n], g.geo.shape[n]).slice(), ix = u('idx'), N = u('nor'), ao = u('ao'), groups = []; M.groups.reduce((o, n) => { groups.push([o, o + n]); return o + n; }, 0);
const P = Float32Array.from(u('pos'), v => M.pos[0] + v / 65535 * M.pos[1]); fitWaist(P, u('si'), u('sw'), ix, groups[5], groups[6]); const shorts = new Shorts(P, ix, groups[6], g.H), cloth = [...new Set(ix.subarray(...groups[6]))];
const men = TEAMS.flatMap(t => t.roster), some = men.filter((_, i) => i % 9 === 0), five = TEAMS[5].roster.slice(0, 5), wear = p => { const m = { P: P.slice(), N: new Int8Array(N), A: ao.slice() }; shorts.apply(m.P, m.N, m.A, drape(p)); return m; };
const middle = cloth.filter(v => P[v * 3 + 1] > .64 && P[v * 3 + 1] < .98), angle = (a, b, o) => Math.acos(Math.min(1, (a[o] * b[o] + a[o + 1] * b[o + 1] + a[o + 2] * b[o + 2]) / Math.hypot(a[o], a[o + 1], a[o + 2]) / Math.hypot(b[o], b[o + 1], b[o + 2]))) * 180 / Math.PI;

test('no two players have the same folds', () => { assert.equal(new Set(men.map(p => JSON.stringify(drape(p)))).size, men.length); });

test('a player keeps his folds when he changes club and number', () => { const p = men[7]; assert.deepEqual(drape({ ...p, num: '99', key: 'L7' }), drape(p)); });

test('men who stand side by side are told apart by their shorts', () => {
  const worn = five.map(wear); for (let i = 0; i < 5; i++) for (let j = 0; j < i; j++) { const t = middle.reduce((s, v) => s + angle(worn[i].N, worn[j].N, v * 3), 0) / middle.length; assert.ok(t > 3, `${five[i].name} and ${five[j].name}: the cloth faces another way by only ${t.toFixed(1)} degrees`); }
});

test('only the shorts change, and the waistband stays as it was fitted', () => {
  const on = new Set(cloth), { P: Q, A } = wear(men[3]); for (let v = 0; v < ao.length; v++) if (!on.has(v) || P[v * 3 + 1] > 1.05) { assert.equal(A[v], ao[v]); for (let k = v * 3; k < v * 3 + 3; k++) assert.ok(Math.abs(Q[k] - P[k]) < 1e-6); }
});

test('folds stay small, go in and out only, and tear nothing', () => {
  const same = new Map(); for (const v of cloth) { const k = [0, 1, 2].map(q => Math.round(P[v * 3 + q] * 2e4)).join(); same.set(k, [...same.get(k) || [], v]); }
  for (const p of some) {
    const { P: Q, N: n, A } = wear(p); for (const v of cloth) { const o = v * 3, d = Math.hypot(Q[o] - P[o], Q[o + 1] - P[o + 1], Q[o + 2] - P[o + 2]); assert.ok(d < .03, `${p.name}: ${(d * 1000).toFixed(1)} mm`); assert.ok(Math.abs(Math.hypot(n[o], n[o + 1], n[o + 2]) - 127) < 2); assert.ok(A[v] <= ao[v]); }
    for (const l of same.values()) for (const v of l) for (let q = 0; q < 3; q++) assert.ok(Math.abs(Q[v * 3 + q] - Q[l[0] * 3 + q]) < 1e-4);
  }
});
