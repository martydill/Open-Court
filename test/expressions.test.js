// The expression shapes all players share look like a man's: he smiles with his eyes, keeps them open when he looks hard, and his teeth don't bend.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TEAMS } from '../src/game/league.js';
import { bones, mould } from '../src/characters/bones.js';
import { bearing, rest } from '../src/characters/bearing.js';
import { firm, level, soften, teeth } from '../src/characters/expressions.js';

const read = f => JSON.parse(readFileSync(new URL(`../assets/data/${f}`, import.meta.url))), bytes = t => Uint8Array.from(Buffer.from(t, 'base64')).buffer, spread = (t, [lo, size]) => Float32Array.from(new Uint16Array(bytes(t)), v => lo + v / 65535 * size);
const { geo } = read('game.json'), f = read('faces.json'), P = spread(geo.data.pos, geo.meta.pos), uv = spread(geo.data.uv, geo.meta.uv), ix = new Uint16Array(bytes(geo.data.idx)), at = new Uint16Array(bytes(f.vid));
const unpack = (t, k) => { const a = new Int8Array(bytes(t)); return k.map((q, i) => Float32Array.from(a.subarray(i * f.n * 3, (i + 1) * f.n * 3), v => v * q)); }, raw = unpack(f.E, f.se), heads = Object.fromEntries(unpack(f.I, f.si).map((d, i) => [f.who[i], d]));
const bite = teeth(ix, geo.meta.groups[0], uv, at, P), E = firm(soften(raw.map(d => d.slice()), f.names, at, P), f.names, bite), S = Object.fromEntries(f.names.map((n, i) => [n, E[i]])), OLD = Object.fromEntries(f.names.map((n, i) => [n, raw[i]]));
const all = Array.from(at, (_, i) => i), pick = ok => all.filter(i => ok(Math.abs(P[at[i] * 3]) * 1000, P[at[i] * 3 + 1] * 1000, P[at[i] * 3 + 2] * 1000)), mean = (d, l, q, out) => l.reduce((t, i) => t + d[i * 3 + q] * (out ? Math.sign(P[at[i] * 3]) : 1), 0) / l.length * 1000;
const corner = pick((x, y, z) => Math.hypot(x - 26.5, y - 1803.5, z - 125) < 5), upperLid = all.filter(i => OLD.blink[i * 3 + 1] < -.0085), lowerLid = pick((x, y, z) => Math.abs(x - 32.6) < 4 && z > 112.5 && y > 1864.1 && y < 1867.1), inBrow = pick((x, y, z) => Math.hypot(x - 14, y - 1892, z - 123) < 8), gap = (() => { const l = all.map(i => [i, ...[0, 1, 2].map(q => P[at[i] * 3 + q])]).sort((a, b) => a[1] - b[1]), out = []; for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length && l[j][1] - l[i][1] < 1e-5; j++) if (Math.hypot(l[i][2] - l[j][2], l[i][3] - l[j][3]) < 1e-5) out.push([l[i][0], l[j][0]]); return out; })();
const open = d => { let m = 0; for (const [i, j] of gap) for (let q = 0; q < 3; q++) m = Math.max(m, Math.abs(d[i * 3 + q] - d[j * 3 + q])); return m; };

test('a smile goes out nearly as much as up, and reaches the eyes', () => { const up = mean(S.smile, corner, 1), out = mean(S.smile, corner, 0, true); assert.ok(up > 3.5 && up < 6, `${up}`); assert.ok(out > up * .8, `${out} out, ${up} up`); const lid = mean(S.smile, lowerLid, 1); assert.ok(lid > .5 && lid < 1.8, `${lid}`); });
test('a hard look is in the brow and leaves the eyes open', () => { const shut = mean(S.focus, lowerLid, 1) - mean(S.focus, upperLid, 1); assert.ok(shut > 1 && shut < 3.2, `${shut}`); assert.ok(mean(S.focus, inBrow, 1) < -2.4); });
test('neither effort nor a frown pulls the corners of the mouth far down', () => { assert.ok(mean(S.effort, corner, 1) > -.3, `${mean(S.effort, corner, 1)}`); const v = mean(S.sad, corner, 1); assert.ok(v < -1 && v > -2.2, `${v}`); });
test('both halves of a smile are alike', () => { const [l, r] = [1, -1].map(side => mean(S.smile, corner.filter(i => P[at[i] * 3] * side > 0), 1)); assert.ok(Math.abs(l - r) < .35, `${l} ${r}`); });
test('a blink still closes the eyes', () => assert.deepEqual(S.blink, OLD.blink));
test('no expression opens a seam', () => { assert.ok(gap.length > 200); f.names.forEach((n, i) => assert.ok(open(E[i]) < 6e-4, `${n} ${(open(E[i]) * 1000).toFixed(2)} mm`)); });
test('the teeth are found, above and below', () => { const [up, low] = bite.map(l => l.length); assert.ok(up > 250 && up < 450, `${up}`); assert.ok(low > 200 && low < 450, `${low}`); for (const l of bite) { assert.ok(l.some(([, , front]) => front)); assert.ok(l.filter(([, k]) => k > .95).length > l.length * .4); } });
test('the upper teeth never move, and the lower ones only with the jaw', () => { bite.forEach((l, low) => f.names.forEach((n, e) => { if (low && n === 'jaw') return; for (const [i, k] of l) if (k === 1) assert.equal(Math.hypot(E[e][i * 3], E[e][i * 3 + 1], E[e][i * 3 + 2]), 0, n); })); });
test("a man's own mouth takes his teeth along without bending them, and opens no seam", () => {
  for (const t of TEAMS) for (const p of t.roster.slice(0, 2)) { const was = (heads[p.look.head] || new Float32Array(f.n * 3)).slice(), d = level(rest(mould(was.slice(), at, P, bones(p), h => heads[h]), at, P, E, f.names, bearing(p)), was, bite); assert.ok(open(d) < 1e-3, `${p.name} ${(open(d) * 1000).toFixed(2)} mm`);
    for (const l of bite) { const by = l.filter(([, k]) => k === 1).map(([i]) => [0, 1, 2].map(q => d[i * 3 + q] - was[i * 3 + q])); for (const m of by) for (let q = 0; q < 3; q++) assert.ok(Math.abs(m[q] - by[0][q]) < 1e-6 && Math.abs(m[q]) < .013, `${p.name} ${m}`); } }
});

test('a grin lifts and rounds the cheeks and the inner brows respond to mood', () => {
  const cheek = pick((x, y, z) => Math.abs(x - 43) < 8 && Math.abs(y - 1839) < 7 && z > 105);
  const lift = mean(S.smile, cheek, 1);
  assert.ok(lift > 4 && lift < 10, `cheek lift ${lift} mm`);
  assert.ok(mean(S.smile, cheek, 2) > mean(OLD.smile, cheek, 2) + 1);
  assert.ok(mean(S.sad, inBrow, 1) > mean(OLD.sad, inBrow, 1) + .5);
  assert.ok(mean(S.focus, inBrow, 0, true) < mean(OLD.focus, inBrow, 0, true) - .5);
});
