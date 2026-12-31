// Every man has bones and features of his own, and none of them pull his head apart.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HEADS, TEAMS } from '../src/game/league.js';
import { alike, bones, kin, mould } from '../src/characters/bones.js';
import { bearing, rest } from '../src/characters/bearing.js';
import { EYE, SHAPES, bend, eased, free, skull } from '../src/characters/skull.js';
import { BAND, ring } from '../src/characters/headband.js';
import { bearded, deepest, iris, shaves, undertone } from '../src/characters/complexion.js';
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
  for (const p of men.slice(0, 20)) for (const q of [{ ...p, num: '99', key: 'L7', gear: [] }, { ...p, first: 'New', name: 'Name', look: { ...p.look, who: [p.first, p.name] } }]) for (const make of [bones, skull, kin, shaves, p => iris(p, true), p => undertone(p, true)]) assert.deepEqual(make(q), make(p));
});

test('the same neutral head acquires distinct profiles, noses, mouths and ears', () => {
  // Sample the same landmarks for everyone, without any donor shapes, skull
  // scaling, facial expressions or differences in age and build.
  const P = points();
  const nearest = (x, y, z) => {
    const distance = v => Math.hypot(P[v * 3] - x, P[v * 3 + 1] - y, P[v * 3 + 2] - z);
    return at.reduce((best, v) => distance(v) < distance(best) ? v : best);
  };
  const sites = [
    nearest(.017, 1.836, .136), nearest(-.017, 1.836, .136),
    nearest(.025, 1.803, .127), nearest(-.025, 1.803, .127),
    nearest(.046, 1.774, .077), nearest(.047, 1.847, .110),
    nearest(-.047, 1.847, .110), nearest(.083, 1.878, 0)
  ];
  const samples = men.map(player => {
    const p = { ...player, age: 25, look: { head: 'O2' } };
    const d = mould(new Float32Array(sites.length * 3), sites, P, bones(p), () => null);
    rest(d, sites, P, [], [], { rest: [{}, {}], mouth: bearing(p).mouth });
    return {
      nose: d[0] - d[3], mouth: d[6] - d[9], tilt: d[7] - d[10],
      jaw: d[14], cheek: d[17], uneven: d[17] - d[20], ear: d[23]
    };
  });
  // The middle 80% should vary by several millimetres, with much smaller
  // differences between the left and right sides of the same face.
  for (const [key, min, max] of [
    ['nose', 4, 14], ['mouth', 4, 12], ['tilt', 1, 5], ['jaw', 3, 10],
    ['cheek', 2, 9], ['uneven', .6, 4], ['ear', 3, 11]
  ]) {
    const values = samples.map(s => 1000 * s[key]).sort((a, b) => a - b);
    const spread = values[Math.floor(values.length * .9)] - values[Math.floor(values.length * .1)];
    assert.ok(spread > min && spread < max, `${key} varies by ${spread.toFixed(2)} mm`);
  }
});

test('men who share a head hardly ever take after the same man, and nobody has the same bones', () => {
  const faces = men.map(p => [p.look.head, bones(p).from.whole[0]].join()); assert.ok(new Set(faces).size > men.length * .85, `${new Set(faces).size} of ${men.length}`); assert.equal(new Set(men.map(p => JSON.stringify(bones(p)))).size, men.length);
});

test('a man takes after somebody of the same colouring, but keeps more of his own, and only one who shaves off a goatee gets another mouth', () => {
  const kind = h => HEADS.light.includes(h) ? 'light' : HEADS.east.includes(h) ? 'east' : 'dark';
  for (const p of men) { const { head } = p.look, [mouth] = kin(p), [whom, share] = bones(p).from.whole; assert.ok(share >= .08 && share <= .28); for (const h of [mouth, whom]) if (h) { assert.equal(kind(h), kind(head), `${head} ${h}`); assert.ok(f.who.includes(h) || h === 'hero', h); assert.notEqual(h, head); } if (mouth) assert.ok(!bearded(mouth)); assert.equal(!!mouth, shaves(p), head); }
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

test('nobody is darker than skin can be, the order from dark to light stays, and lighter skin is left alone', () => {
  let was = 0; for (let l = .005; l < .5; l += .005) { const now = l * deepest(l); assert.ok(now > .055 && now > was, `${l}`); was = now; } // the user's slider for it keeps working all the way down
  for (const l of [.15, .3, .45]) assert.ok(deepest(l) < 1.02); assert.ok(Number.isFinite(deepest(0)));
});

// everybody's finished head, as points
const finished = P => men.map(p => { const d = mould((heads[p.look.head] || new Float32Array(f.n * 3)).slice(), at, P, bones(p), h => heads[h]), H = P.slice(); d.forEach((x, i) => { H[at[i / 3 | 0] * 3 + i % 3] += x; }); const b = bend(eased(skull(p), H, P, at)); return Array.from(at, v => b([0, 1, 2].map(q => H[v * 3 + q]))); });
test('heads are the size of real ones, and differ as much', () => {
  const P = points(), all = finished(P), where = c => Array.from(at, (v, i) => i).filter(i => c(Math.abs(P[at[i] * 3]), P[at[i] * 3 + 1], P[at[i] * 3 + 2])), top = where((x, y) => y > 1.92), jaw = where((x, y, z) => y > 1.785 && y < 1.81 && z > -.02), cheek = where((x, y, z) => y > 1.84 && y < 1.86 && z > .03), chin = where((x, y, z) => x < .02 && z > .10 && y > 1.75 && y < 1.80);
  const ends = (X, l, k) => l.reduce(([a, b], i) => [Math.min(a, X[i][k]), Math.max(b, X[i][k])], [9, -9]), wide = (l, k) => X => { const [a, b] = ends(X, l, k); return b - a; };
  // Measure the front of the chin separately from the lower lip. Even a
  // borrowed mouth should leave room for a distinct chin in profile.
  const point = where((x, y, z) => x < .018 && z > .095 && y > 1.752 && y < 1.780);
  const lip = where((x, y, z) => x < .012 && z > .095 && y > 1.788 && y < 1.816);
  const gaps = all.map(X => ends(X, lip, 2)[1] - ends(X, point, 2)[1]);
  gaps.forEach((gap, i) => assert.ok(gap < .013, `${men[i].name}: chin trails lips by ${(gap * 1000).toFixed(1)} mm`));
  assert.ok(Math.max(...gaps) - Math.min(...gaps) > .008, 'profiles retain individual variation');
  // in millimetres: how much it varies (one standard deviation) and what is average
  for (const [name, get, low, high, mean] of [['skull width', wide(top, 0), 4.5, 7, 155], ['skull depth', wide(top, 2), 5.5, 8.5, 202], ['cheek width', wide(cheek, 0), 3.3, 7.5, 143], ['jaw width', wide(jaw, 0), 3.8, 8.5, 127], ['chin to crown', X => ends(X, top, 1)[1] - ends(X, chin, 1)[0], 6.5, 10, 235]]) {
    const l = all.map(X => get(X) * 1000), m = l.reduce((a, b) => a + b) / l.length, sd = Math.sqrt(l.reduce((a, b) => a + (b - m) ** 2, 0) / l.length); assert.ok(sd > low && sd < high, `${name} varies by ${sd.toFixed(1)}`); assert.ok(Math.abs(m - mean) < 4, `${name} is ${m.toFixed(0)}`);
  }
  for (const [l, most, name] of [[cheek, .153, 'cheeks'], [jaw, .147, 'jaw']]) all.forEach((X, i) => { const w = wide(l, 0)(X); assert.ok(w < most, `${men[i].name}'s ${name}: ${(w * 1000).toFixed(0)} mm`); });
  for (const k in SHAPES) { const n = men.filter(p => skull(p).face === k).length / men.length; assert.ok(n > .06 && n < .35, `${k} ${n}`); }
});

test('bending a head never folds it, and leaves the neck alone and the eyes round', () => {
  const P = points(), h = 4e-4, V = [...new Set(at)].filter((v, i) => i % 9 === 0 && P[v * 3 + 1] > 1.722).map(v => [0, 1, 2].map(q => P[v * 3 + q]));
  for (const p of men.filter((_, i) => i % 5 === 0)) {
    const b = bend(skull(p)); for (const c of V) { const o = b(c), [A, B, C] = [0, 1, 2].map(k => { const e = c.slice(); e[k] += h; return b(e).map((x, q) => (x - o[q]) / h); }), det = A[0] * (B[1] * C[2] - B[2] * C[1]) - A[1] * (B[0] * C[2] - B[2] * C[0]) + A[2] * (B[0] * C[1] - B[1] * C[0]); assert.ok(det > .35 && det < 1.9, `${p.name} ${c.map(x => x.toFixed(3))}: ${det.toFixed(2)}`); if (!free(c[1], c[2])) assert.deepEqual(o, c); }
    assert.deepEqual(b([.03, 1.70, .02]), [.03, 1.70, .02]); for (const s of [-1, 1]) { const mid = b([EYE[0] * s, EYE[1], EYE[2]]); for (let k = 0; k < 24; k++) { const t = k / 24 * 6.283, q = b([(EYE[0] + Math.cos(t) * .0172) * s, EYE[1] + Math.sin(t) * .0172, EYE[2]]); assert.ok(Math.abs(Math.hypot(...q.map((x, i) => x - mid[i])) - .0172) < 5e-4, `${p.name}'s eye`); } }
  }
});

test('a headband goes round every shape of head', () => {
  const P = points(), tris = ix.slice(...HEAD); for (const k in SHAPES) {
    const p = men.find(q => skull(q).face === k), b = bend(skull(p)), flat = ring(P, tris), R = ring(P, tris, b); assert.equal(R.pos.length, flat.pos.length); assert.ok(R.pos.every(Number.isFinite) && R.nor.every(Number.isFinite));
    for (let i = 0; i < R.pos.length; i += 3) b(flat.pos.slice(i, i + 3)).forEach((x, q) => assert.ok(Math.abs(x - R.pos[i + q]) < 1e-9)); assert.ok(BAND[0] > 1.9);
  }
});

test('a second head is only mixed in if it is about as light', () => {
  const l = HEADS.light[0], e = HEADS.east[0], d = HEADS.deep[0], b = HEADS.brown[0]; for (const [x, y, same] of [[l, HEADS.light[1], true], [d, b, true], [l, d, false], [l, 'D3', false], [e, l, false], [e, d, false]]) assert.equal(alike(x, y), same, `${x} ${y}`);
});

test('the orbital rim, cheek and chin have depth without separating either eye from its lids', () => {
  const p = men[1], b = bones(p);
  const landmarks = [
    [.0326, 1.891, .112], [.0326, 1.872, .110], [.0326, 1.878, .110],
    [.047, 1.848, .100], [.052, 1.821, .085], [.001, 1.769, .114]
  ];
  const P = landmarks.flat(), ids = landmarks.map((_, i) => i);
  const fit = relief => mould(new Float32Array(P.length), ids, P, { ...b, relief }, () => null);
  const neutral = fit(0), face = fit(b.relief);
  const depth = i => face[3*i + 2] - neutral[3*i + 2];
  assert.ok(depth(0) - depth(1) > .003);
  assert.ok(Math.abs(depth(1) - depth(2)) < .0007);
  assert.ok(depth(3) - depth(4) > .003);
  assert.ok(depth(5) > .0015);
});
