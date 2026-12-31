// Everybody can close his mouth: his lips meet along one smooth line, with nothing to see between them, and that pulls nothing else in his face apart.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TEAMS } from '../src/game/league.js';
import { alike, bones, mould } from '../src/characters/bones.js';
import { likeness } from '../src/characters/likeness.js';
import { bearing, rest } from '../src/characters/bearing.js';
import { firm, level, soften, teeth } from '../src/characters/expressions.js';
import { lips, seal } from '../src/characters/lips.js';

const read = f => JSON.parse(readFileSync(new URL(`../assets/data/${f}`, import.meta.url))), bytes = t => Uint8Array.from(Buffer.from(t, 'base64')).buffer, spread = (t, [lo, size]) => Float32Array.from(new Uint16Array(bytes(t)), v => lo + v / 65535 * size);
const { geo } = read('game.json'), f = read('faces.json'), P = spread(geo.data.pos, geo.meta.pos), uv = spread(geo.data.uv, geo.meta.uv), ix = new Uint16Array(bytes(geo.data.idx)), at = new Uint16Array(bytes(f.vid)), end = geo.meta.groups[0];
const unpack = (t, k) => { const a = new Int8Array(bytes(t)); return k.map((q, i) => Float32Array.from(a.subarray(i * f.n * 3, (i + 1) * f.n * 3), v => v * q)); }, heads = Object.fromEntries(unpack(f.I, f.si).map((d, i) => [f.who[i], d]));
const bite = teeth(ix, end, uv, at, P), E = firm(soften(unpack(f.E, f.se), f.names, at, P), f.names, bite), shut = E[f.names.indexOf('shut')], rows = lips(ix, end, uv, at, P);
const profile = p => ['k19', 'k31', 'p07'].includes(p.look.head);
const men = TEAMS.flatMap(t => t.roster).filter((p, i) => i % 9 === 0 || likeness(p) || profile(p)).map(p => {
  const { head, h2, mix } = p.look, was = (heads[head] || new Float32Array(f.n * 3)).slice();
  if (heads[h2] && alike(head, h2) && mix) {
    for (let i = 0; i < was.length; i++) was[i] = was[i] * (1 - mix) + heads[h2][i] * mix;
  }
  const before = level(rest(mould(was.slice(), at, P, bones(p), h => heads[h]), at, P, E, f.names, bearing(p)), was, bite);
  return { p, before, d: seal(before.slice(), rows, at, P, shut) };
});

test('the k19, k31 and p07 heads have a distinct upper lip in profile between chin and nose', () => {
  const players = men.filter(({ p }) => profile(p));
  assert.equal(players.length, 8);
  for (const { p, d } of players) {
    // Locate the surface on the finished head using heights on the rest mesh.
    const front = (lo, hi) => at.reduce((z, v, i) => {
      const y = P[3 * v + 1];
      if (Math.abs(P[3 * v]) > .012 || y < lo || y > hi) return z;
      return Math.max(z, P[3 * v + 2] + d[3 * i + 2] + shut[3 * i + 2]);
    }, 0);
    const nose = front(1.825, 1.850), lip = front(1.804, 1.816), chin = front(1.752, 1.780);
    assert.ok(lip > chin + .001 && lip < chin + .008, p.name);
    assert.ok(nose > lip + .009 && nose < lip + .017, p.name);
  }
});
// the edge of one lip with the mouth closed: [how far out, height, how far forward], in millimetres, from his right to his left
const edge = (d, half) => half.filter(s => s.edge && Math.abs(s.x) < .023).map(s => [s.x * 1000, ...[1, 2].map(q => s.l.reduce((t, i) => t + P[at[i] * 3 + q] + d[i * 3 + q] + shut[i * 3 + q], 0) / s.l.length * 1000)]).sort((a, b) => a[0] - b[0]);
const height = (l, x) => { const j = Math.max(1, l.findIndex(q => q[0] >= x)), a = l[j - 1], b = l[j]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0] || 1); };

test('both lips are found, from one corner to the other', () => { for (const half of rows) { const l = half.filter(s => s.edge).map(s => s.x); assert.ok(l.length >= 15, `${l.length}`); assert.ok(Math.min(...l) < -.024 && Math.max(...l) > .024); } });
test("nobody's lips leave a gap when his mouth is closed", () => { let open = 0; for (const { p, before, d } of men) { const [up, low] = rows.map(half => edge(d, half)), [u0, l0] = rows.map(half => edge(before, half)); for (let x = -20; x <= 20; x += 2) { const gap = height(up, x) - height(low, x); assert.ok(gap < -.2 && gap > -1, `${p.name} at ${x}: ${gap.toFixed(2)} mm`); if (height(u0, x) > height(l0, x)) open++; } } assert.ok(open > men.length); });
test('they meet along a smooth line', () => { for (const { p, d } of men) { const low = edge(d, rows[1]); for (let i = 1; i < low.length - 1; i++) { const off = low[i][1] - height([low[i - 1], low[i + 1]], low[i][0]); assert.ok(Math.abs(off) < .45, `${p.name} at ${low[i][0].toFixed(1)}: ${off.toFixed(2)} mm`); } } });
test('only the lips move, not far, and no seam opens', () => {
  const same = new Map(); at.forEach((v, i) => { const k = [0, 1, 2].map(q => Math.round(P[v * 3 + q] * 2e4)).join(); if (!same.has(k)) same.set(k, []); same.get(k).push(i); }); const twins = [...same.values()].filter(l => l.length > 1);
  for (const { p, before, d } of men) { for (let i = 0; i < at.length; i++) { const by = Math.hypot(...[0, 1, 2].map(q => d[i * 3 + q] - before[i * 3 + q])) * 1000; assert.ok(by < 3.2, `${p.name} ${by.toFixed(2)} mm`); if (Math.hypot(P[at[i] * 3], P[at[i] * 3 + 1] - 1.8035) > .035) assert.equal(by, 0); } for (const l of twins) for (const i of l) for (let q = 0; q < 3; q++) assert.ok(Math.abs(d[i * 3 + q] - before[i * 3 + q] - d[l[0] * 3 + q] + before[l[0] * 3 + q]) < 1e-6, p.name); }
});
