// Every player has the pictures and the shape his face is drawn from, teammates don't look alike, and most have short hair.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { BALD, HEADS, TEAMS } from '../src/game/league.js';
import { HAIR } from '../src/game/rosters.js';

const ALL = Object.values(HEADS).flat(), men = TEAMS.flatMap(t => t.roster);

test('every head has its picture and close-ups', () => {
  const heads = new Set([...ALL, ...men.map(p => p.look.head)]);
  for (const h of heads) for (const f of [`${h}.jpg`, `close/${h}.webp`, `close/${h}_n.jpg`]) assert.ok(existsSync(new URL(`../assets/heads/${f}`, import.meta.url)), f);
});

test('every head has a shape and a skin tone', () => {
  const f = JSON.parse(readFileSync(new URL('../assets/data/faces.json', import.meta.url))), shapes = Buffer.from(f.I, 'base64'); assert.equal(shapes.length, f.who.length * f.n * 3); assert.equal(f.si.length, f.who.length); assert.equal(new Set(f.who).size, f.who.length);
  for (const h of ALL) { assert.ok(h === 'hero' || f.who.includes(h), h); const t = f.tones[h]; assert.ok(t && t.length === 4 && t.slice(1).every(v => v > .1 && v < 6), h); } for (const h of BALD) assert.ok(ALL.includes(h), h);
});

test('the league makes use of its heads', () => {
  const n = {}; for (const p of men) n[p.look.head] = (n[p.look.head] || 0) + 1; assert.ok(Object.keys(n).length > ALL.length * .85, `${Object.keys(n).length} of ${ALL.length}`); assert.ok(Math.max(...Object.values(n)) <= men.length * .05, JSON.stringify(n));
});

test('teammates have different faces, but for a few with heads that are never swapped', () => {
  const twins = TEAMS.map(t => t.roster.length - new Set(t.roster.map(p => p.look.head)).size); assert.ok(twins.filter(Boolean).length <= 3 && Math.max(...twins) <= 1, twins.join());
});

test('a shaved head is one that has no painted hair', () => { for (const p of men) assert.ok(p.look.hair || BALD.includes(p.look.head), `${p.name} ${p.look.head}`); });

test('most players keep their hair short', () => {
  const cuts = TEAMS.flatMap(t => t.roster.map(p => p.look.hair)), short = cuts.filter(h => !h || ((h[0] === 'fade' || h[0] === 'crop') && h[1] < .010)).length / cuts.length;
  assert.ok(short > .85 && short < .97, `${Math.round(short * 100)}% short`);
});

test('nobody has hair outside what the player editor allows', () => { for (const p of men) if (p.look.hair) { const [cut, h] = p.look.hair, [lo, hi] = HAIR[cut]; assert.ok(h >= lo && h <= hi, `${p.name} ${cut} ${h}`); } });

test('no head comes apart where its picture has a seam', () => {
  const read = f => JSON.parse(readFileSync(new URL(`../assets/data/${f}`, import.meta.url))), bytes = t => Uint8Array.from(Buffer.from(t, 'base64')).buffer, { geo } = read('game.json'), f = read('faces.json'), pos = new Uint16Array(bytes(geo.data.pos)), at = new Uint16Array(bytes(f.vid)), I = new Int8Array(bytes(f.I)), where = i => [0, 1, 2].map(k => pos[at[i] * 3 + k] / 65535 * geo.meta.pos[1] + geo.meta.pos[0]);
  const all = Array.from(at, (_, i) => [i, ...where(i)]).sort((a, b) => a[1] - b[1]), pairs = []; for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length && all[j][1] - all[i][1] < 2e-4; j++) if (Math.abs(all[i][2] - all[j][2]) < 2e-4 && Math.abs(all[i][3] - all[j][3]) < 2e-4) pairs.push([all[i][0], all[j][0]]);
  assert.ok(pairs.length > 200); f.who.forEach((h, n) => { const o = n * f.n * 3; let gap = 0; for (const [a, b] of pairs) for (let k = 0; k < 3; k++) gap = Math.max(gap, Math.abs(I[o + a * 3 + k] - I[o + b * 3 + k]) * f.si[n]); assert.ok(gap < 6e-4, `${h} ${(gap * 1000).toFixed(1)} mm`); });
});
