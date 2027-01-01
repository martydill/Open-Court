// The single hairs of a close-up: that they grow out of the head where there is hair, lie on it the right way and never on bare skin.
import './page.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TEAMS } from '../src/game/league.js';
const { LOCKS, grain, lots, strands, strandCount, FIBRES } = await import('../src/characters/strands.js');
const { CUTS } = await import('../src/characters/hair.js');
const men = TEAMS.flatMap(t => t.roster), R = .095, MID = [0, 1.89, -.01], HIGH = .006, EDGE = 1.90;
// a round head with hair down to EDGE, its outside HIGH from the skin
const head = (() => {
  const pts = [], tris = [], N = 60; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const a = i / N * 2 * Math.PI, b = j / N * 1.6, n = [Math.sin(b) * Math.sin(a), Math.cos(b), Math.sin(b) * Math.cos(a)], p = n.map((x, k) => MID[k] + x * R), e = Math.max(0, (Math.acos((EDGE - MID[1]) / R) - b) * R); pts.push({ p, at: p, n, t: n.map(x => x * HIGH), k: +(p[1] > EDGE), e, u: [i / N, 1 - j / N] });
    if (i < N && j < N) { const o = j * (N + 1) + i; tris.push(o, o + N + 1, o + 1, o + 1, o + N + 1, o + N + 2); }
  }
  return { pts, tris };
})(), three = (l, i) => [l[i * 3], l[i * 3 + 1], l[i * 3 + 2]], out = q => Math.hypot(...q.map((x, k) => x - MID[k])) - R, grown = (type, p = men[0], more = {}) => strands(type, head, lots(p), { tone: () => [.1, .05, .02], ...more });

test('every cut has single hairs of its own', () => { for (const c of Object.values(CUTS)) assert.ok(LOCKS[c.type], c.type); });
test('hairs start in the hair and never go into the head', () => {
  for (const type in LOCKS) {
    const S = grown(type), n = S.a.length / 3; assert.ok(n > LOCKS[type].n * .4 && n <= LOCKS[type].n, `${type}: ${n}`); for (const l of [S.a, S.b, S.c, S.up, S.tint]) assert.ok(l.every(Number.isFinite), type); assert.equal(S.tint.length, n * 4);
    for (let i = 0; i < n; i++) { const [a, b, c] = [S.a, S.b, S.c].map(l => three(l, i)), root = out(a); assert.ok(root > -5e-4 && root < HIGH + 5e-4, `${type} root ${root}`); assert.ok(out(b) > -.0012 && out(c) > -.0012, `${type} ${out(b)} ${out(c)}`); assert.ok(out(c) < HIGH * 2.2, `${type} stands ${out(c)}`); assert.ok(Math.abs(Math.hypot(...three(S.up, i)) - 1) < 1e-9); assert.ok(c[1] > EDGE - .008, `${type} hangs down to ${c[1]}`); }
  }
});
test('strand roots move with their shells and tips follow the outer layer', () => {
  for (const [type, cut] of Object.entries(LOCKS)) {
    const { a, bend } = grown(type);
    assert.equal(bend.length, 2 * a.length / 3);
    for (let i = 0; i < bend.length; i += 2) {
      const root = bend[i], tip = bend[i + 1];
      assert.ok(tip > 0 && tip <= 18 * HIGH + 1e-9);
      const layer = Math.sqrt(root / tip);
      assert.ok(layer >= cut.from[0] && layer <= cut.from[1], type);
    }
  }
});
test('a man has the same hairs every time, and others have other ones', () => { assert.deepEqual(grown('crop'), grown('crop')); assert.notDeepEqual(grown('crop').a.slice(0, 9), grown('crop', men[5]).a.slice(0, 9)); });
test('none grow on bare skin or under a headband', () => {
  const half = grown('crop', men[0], { grows: (u, p) => p[0] > 0 }); assert.ok(half.a.length > 0); for (let i = 0; i < half.a.length; i += 3) assert.ok(half.a[i] > -1e-3);
  const S = grown('swept', men[0], { band: true }); for (let i = 0; i < S.a.length / 3; i++) { const [, y, z] = three(S.a, i), s = y - .126 * (z - .02); assert.ok(s < 1.920 || s > 1.955, s); }
});
test('combed hair runs back from the forehead', () => { const S = grown('swept'); let back = 0, n = S.a.length / 3; for (let i = 0; i < n; i++) back += S.c[i * 3 + 2] < S.a[i * 3 + 2]; assert.ok(back / n > .85, back / n); });
test('the way hair lies is read from a picture', () => {
  const Z = 64, draw = f => { const d = new Uint8ClampedArray(Z * Z * 4); for (let y = 0; y < Z; y++) for (let x = 0; x < Z; x++) d.fill(128 + 100 * Math.sin(f(x, y)), (y * Z + x) * 4, (y * Z + x) * 4 + 4); return grain(d, Z); };
  for (const [f, u, v] of [[x => x, 0, 1], [(x, y) => y, 1, 0], [(x, y) => (x + y) * .7, Math.SQRT1_2, Math.SQRT1_2], [(x, y) => (x - y) * .7, Math.SQRT1_2, -Math.SQRT1_2]]) { const [a, b, clear] = draw(f)(.5, .5); assert.ok(Math.abs(a * u + b * v) > .98, `${a}, ${b}`); assert.ok(clear > .8); }
  assert.ok(draw(() => 0)(.5, .5)[2] < .1);
});

test('combing a crop to the other side turns the tips while keeping the same roots', () => {
  const left = grown('crop', men[0], { comb: -1 }), right = grown('crop', men[0], { comb: 1 });
  assert.deepEqual(left.a, right.a);
  let count = 0, shift = 0;
  for (let i = 0; i < left.a.length; i += 3) {
    if (left.a[i + 1] < 1.958 || left.a[i + 2] < .024) continue;
    shift += right.c[i] - left.c[i];
    count++;
  }
  assert.ok(count > 50 && shift / count > .003);
});

test('each lock fans out from nearby roots, even with a partial last bundle', () => {
  for (const type of ['coil', 'twist']) {
    const { bundle } = LOCKS[type], count = 151;
    const S = grown(type, men[1], { count });
    assert.ok(S.a.length <= 3 * count && S.a.length > 3 * count / 2);
    const distance = (l, i) => Math.hypot(...three(l, i).map((v, k) => v - l[3 * (i + 1) + k]));
    for (let i = 0; i + 1 < S.a.length / 3; i += bundle) {
      assert.ok(distance(S.a, i) < .001);
      assert.ok(distance(S.c, i) > distance(S.a, i));
      assert.equal(S.bend[2*i], S.bend[2*i+2]);
    }
  }
});

test('close shots fan out each guide, then thin continuously back to the guide budget', () => {
  for (const { n } of Object.values(LOCKS)) {
    assert.equal(strandCount(n, 1, .4), n * FIBRES);
    assert.equal(strandCount(n, 1, 2), n);
    assert.ok(n * FIBRES <= 123000);
    for (const quality of [.4, .7, 1]) {
      let last = n * FIBRES;
      for (let d = .3; d <= 2.3; d += .01) {
        const draw = strandCount(n, quality, d);
        assert.ok(Number.isInteger(draw) && draw <= last && draw >= Math.floor(n*quality));
        last = draw;
      }
    }
  }
});
