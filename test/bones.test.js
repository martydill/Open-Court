// Every man has bones and features of his own, and none of them pull his head apart.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HEADS, TEAMS } from '../src/game/league.js';
import { bones, kin, mould } from '../src/characters/bones.js';
import { bearded, iris, shaves, undertone } from '../src/characters/complexion.js';
import { knit } from '../src/characters/fit.js';

const men = TEAMS.flatMap(t => t.roster), read = f => JSON.parse(readFileSync(new URL(`../assets/data/${f}`, import.meta.url))), bytes = t => Uint8Array.from(Buffer.from(t, 'base64')).buffer;
const { geo } = read('game.json'), f = read('faces.json'), points = () => Float32Array.from(new Uint16Array(bytes(geo.data.pos)), v => v / 65535 * geo.meta.pos[1] + geo.meta.pos[0]), at = new Uint16Array(bytes(f.vid)), ix = new Uint16Array(bytes(geo.data.idx)), HEAD = [0, geo.meta.groups[0]];
const heads = (() => { const q = new Int8Array(bytes(f.I)); return Object.fromEntries(f.who.map((h, i) => [h, Float32Array.from(q.subarray(i * f.n * 3, (i + 1) * f.n * 3), v => v * f.si[i])])); })();
// the points that share a place at rest
const twins = P => { const m = new Map(); at.forEach((v, i) => { const k = [0, 1, 2].map(q => Math.round(P[v * 3 + q] * 5e4)).join(); if (!m.has(k)) m.set(k, []); m.get(k).push(i); }); return [...m.values()].filter(l => l.length > 1); };

test('the torn forehead is put together, and nothing else moves', () => {
  const P = points(), was = P.slice(), N = Float32Array.from(new Int8Array(bytes(geo.data.nor))), pairs = knit(P, N, ix, HEAD); assert.equal(pairs.length, 11); const moved = new Set(pairs.flat());
  for (const l of pairs) for (const v of l) for (let q = 0; q < 3; q++) { assert.equal(P[v * 3 + q], P[l[0] * 3 + q]); assert.equal(N[v * 3 + q], N[l[0] * 3 + q]); }
  for (let i = 0; i < P.length; i++) assert.ok(Math.abs(P[i] - was[i]) < (moved.has(i / 3 | 0) ? 6e-4 : 1e-9)); assert.equal(knit(P, N, ix, HEAD).length, 0);
});

test('a man keeps his bones, eyes and skin, whatever the user calls him or puts on him', () => {
  for (const p of men.slice(0, 20)) for (const q of [{ ...p, num: '99', key: 'L7', gear: [] }, { ...p, first: 'New', name: 'Name', look: { ...p.look, who: [p.first, p.name] } }]) for (const make of [bones, kin, shaves, p => iris(p, true), p => undertone(p, true)]) assert.deepEqual(make(q), make(p));
});

test('men who share a head hardly ever share its features', () => {
  const faces = men.map(p => [p.look.head, ...kin(p)].join()); assert.ok(new Set(faces).size > men.length * .97, `${new Set(faces).size} of ${men.length}`); assert.equal(new Set(men.map(p => JSON.stringify(bones(p)))).size, men.length);
});

test('features come from men of the same colouring, and a mouth never brings a beard or takes one away', () => {
  const kind = h => HEADS.light.includes(h) ? 'light' : HEADS.east.includes(h) ? 'east' : 'dark';
  for (const p of men) { const { head } = p.look, l = kin(p); for (const h of l) if (h) { assert.equal(kind(h), kind(head), `${head} ${h}`); assert.ok(f.who.includes(h) || h === 'hero', h); assert.notEqual(h, head); } if (l[2]) assert.ok(!bearded(l[2])); assert.equal(!l[2], bearded(head) && !shaves(p), head); }
});

test('a head keeps its seams closed, its neck as it was and its skin the right way out', () => {
  const P = points(), same = twins(P), of = new Map(Array.from(at, (v, i) => [v, i])), T = []; for (let i = HEAD[0]; i < HEAD[1]; i += 3) { const t = [0, 1, 2].map(k => of.get(ix[i + k])); if (t.every(v => v != null)) T.push(t); } assert.ok(same.length > 200 && T.length > 4000);
  const area = (d, t) => { const [a, b, c] = t.map(i => [0, 1, 2].map(q => P[at[i] * 3 + q] + (d ? d[i * 3 + q] : 0))), e = b.map((x, q) => x - a[q]), g = c.map((x, q) => x - a[q]); return [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]]; };
  men.filter((_, i) => i % 6 === 0).forEach(p => {
    const own = heads[p.look.head] || new Float32Array(f.n * 3), d = mould(own.slice(), at, P, bones(p), h => heads[h]); let gap = 0, was = 0, most = 0, over = 0;
    for (const l of same) for (const i of l) for (let q = 0; q < 3; q++) { gap = Math.max(gap, Math.abs(d[i * 3 + q] - d[l[0] * 3 + q])); was = Math.max(was, Math.abs(own[i * 3 + q] - own[l[0] * 3 + q])); }
    for (let i = 0; i < f.n; i++) { const m = Math.hypot(...[0, 1, 2].map(q => d[i * 3 + q] - own[i * 3 + q])); assert.ok(Number.isFinite(m)); most = Math.max(most, m); if (P[at[i] * 3 + 1] < 1.72) assert.equal(m, 0, 'neck'); }
    for (const t of T) { const a = area(own, t), b = area(d, t), s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; if (s < 0 && Math.hypot(...a) > 4e-7) over++; }
    assert.ok(gap < was + 4e-4, `${p.name}: a seam opens ${(gap * 1000).toFixed(2)} mm, ${(was * 1000).toFixed(2)} before`); assert.ok(most > .002 && most < .018, `${p.name}: ${(most * 1000).toFixed(1)} mm`); assert.ok(over < 12, `${p.name}: ${over} triangles turned over`);
  });
});

test('skin tones keep their brightness, and eyes stay within what the shader expects', () => {
  const seen = new Set(); for (const p of men) for (const pale of [true, false]) {
    const c = undertone(p, pale), e = iris(p, pale); assert.ok(Math.abs(c[0] * .3 + c[1] * .5 + c[2] * .2 - 1) < 1e-9); assert.ok(c.every(v => v > .85 && v < 1.15), `${p.name} ${c}`);
    assert.ok([...e.color, ...e.ring].every(v => v > 0 && v < .25)); assert.ok(e.size > .9 && e.size < 1.1 && e.pupil > .3 && e.pupil < .45 && e.red >= 0 && e.red <= 1); if (!pale) assert.ok(e.color[0] > e.color[2], 'dark men have brown eyes'); seen.add(e.color.map(v => v.toFixed(4)).join());
  }
  assert.ok(seen.size > men.length);
});
