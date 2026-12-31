// Everybody has a resting face of his own, and it doesn't pull his head apart.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TEAMS } from '../src/game/league.js';
import { LOOKS, YELLS, bearing, rest } from '../src/characters/bearing.js';
import { EX, Face } from '../src/animation/face.js';
import { Rig } from '../src/animation/anim.js';
import { DT, lib } from './helpers.js';

const men = TEAMS.flatMap(t => t.roster), all = men.map(bearing), share = (l, f) => l.filter(f).length / l.length;

test('a man always has the same face, whatever the user calls him', () => {
  const p = men[7]; assert.deepEqual(bearing(p), bearing(structuredClone(p)));
  assert.deepEqual(bearing({ ...p, first: 'New', name: 'Name', look: { ...p.look, who: [p.first, p.name] } }), bearing(p));
});

test('no look is worn by more than a quarter of the league, and every one by somebody', () => { for (const k in LOOKS) { const n = share(all, b => b.look === k); assert.ok(n > .02 && n < .25, `${k} ${n}`); } });

test('no club starts five men with the same look', () => { for (const t of TEAMS) assert.ok(new Set(t.roster.slice(0, 5).map(p => bearing(p).look)).size > 1, t.nick); });

test('men celebrate in different ways', () => { for (const y of YELLS) assert.ok(share(all, b => b.yell === y) > .2, y); });

test('at rest each expression keeps within reach of the shapes it is made of', () => { for (const b of all) for (const s of b.rest) for (const e in s) { assert.ok(e === 'lift' || EX.includes(e), e); assert.ok(Math.abs(s[e]) < 1.7, `${e} ${s[e]}`); } });

test('a resting face leaves the seams closed and the back of the head alone', () => {
  const read = f => JSON.parse(readFileSync(new URL(`../assets/data/${f}`, import.meta.url))), bytes = t => Uint8Array.from(Buffer.from(t, 'base64')).buffer, { geo } = read('game.json'), f = read('faces.json'), raw = new Uint16Array(bytes(geo.data.pos)), P = Float32Array.from(raw, v => v / 65535 * geo.meta.pos[1] + geo.meta.pos[0]), at = new Uint16Array(bytes(f.vid)), q = new Int8Array(bytes(f.E)), E = f.names.map((n, i) => Float32Array.from(q.subarray(i * f.n * 3, (i + 1) * f.n * 3), v => v * f.se[i]));
  const list = Array.from(at, (v, i) => [i, P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]).sort((a, b) => a[1] - b[1]), pairs = []; for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length && list[j][1] - list[i][1] < 1e-5; j++) if (Math.hypot(list[i][2] - list[j][2], list[i][3] - list[j][3]) < 1e-5) pairs.push([list[i][0], list[j][0]]);
  assert.ok(pairs.length > 200); for (const b of all.slice(0, 60)) {
    const d = rest(new Float32Array(f.n * 3), at, P, E, f.names, b); let gap = 0, most = 0, back = 0; for (const [i, j] of pairs) for (let k = 0; k < 3; k++) gap = Math.max(gap, Math.abs(d[i * 3 + k] - d[j * 3 + k]));
    for (let i = 0; i < f.n; i++) { const l = Math.hypot(d[i * 3], d[i * 3 + 1], d[i * 3 + 2]); assert.ok(Number.isFinite(l)); most = Math.max(most, l); if (P[at[i] * 3 + 2] < 0) back = Math.max(back, l); }
    assert.ok(gap < 6e-4, `${b.look}: seam opens ${(gap * 1000).toFixed(2)} mm`); assert.ok(most > .001 && most < .018, `${b.look}: ${(most * 1000).toFixed(1)} mm`); assert.equal(back, 0);
  }
});

test('a face at rest settles, keeps its own habits, and changes with the man', () => {
  const rig = { L: { C: { Head: 0 } }, G: [1, 0, 0, 0, 1, 0, 0, 0, 1], P: [0, 1.8, 0], eye: [0, 0, 0] }, G = { phase: 'dead', ball: { own: null, x: 0, y: 1, z: 5, st: 'free' }, o: { len: 180 }, p: [] };
  const by = k => men[all.findIndex(b => b.look === k)], p = { pl: by('sleepy'), rig, vx: 0, vz: 0, act: null, s: 1, en: 1 }, F = new Face(p), run = n => { const low = EX.map(() => 9), high = EX.map(() => -9); for (let i = 0; i < n; i++) { F.update(G, 1 / 30); F.w.forEach((v, k) => { assert.ok(Number.isFinite(v)); low[k] = Math.min(low[k], v); high[k] = Math.max(high[k], v); }); } return [low, high]; };
  run(60); const [low, high] = run(1800), i = Object.fromEntries(EX.map((n, k) => [n, k])); assert.ok(high[i.blink] <= 1.0001); assert.ok(high[i.brow] - low[i.brow] > .1 || high[i.blow] - low[i.blow] > .1, 'something moves');
  p.pl = by('open'); F.update(G, 1 / 30); assert.equal(F.b.look, 'open');
});

test('effort and concentration narrow the eyes without preventing a full blink', () => {
  const rig = { L: { C: { Head: 0 } }, G: [1, 0, 0, 0, 1, 0, 0, 0, 1], P: [0, 1.8, 0], eye: [0, 0, 0] };
  const p = { pl: men[0], rig, vx: 0, vz: 0, s: 1, en: 1 };
  const face = new Face(p), G = { phase: 'dead', ball: {}, o: { len: 180 }, p: [p] };
  face.glance = 10;
  const blink = EX.indexOf('blink');
  for (const expression of ['effort', 'focus']) {
    face.w.fill(0);
    face.bt = -1;
    face.update(G, 0);
    const rest = face.w[blink];
    face.w[EX.indexOf(expression)] = 1;
    face.update(G, 0);
    assert.ok(face.w[blink] > rest && face.w[blink] < rest + .1);
    face.bt = .07;
    face.update(G, 0);
    assert.equal(face.w[blink], 1);
    assert.equal(rig.eye[2], 1);
  }
});

test('gaze follows small movements between fixations and converges more up close', () => {
  const rig = { L: { C: { Head: 0 } }, G: [1,0,0,0,1,0,0,0,1], P: [0,1.8,0], eye: [] };
  const p = { pl: men[0], rig, vx: 0, vz: 0, s: 1, en: 1 };
  const face = new Face(p), G = { phase: 'live', ball: {}, o: { len: 180 } };
  const target = [0, 1.9, 1], tick = () => face.update(G, 1 / 60);
  face.target = () => target;
  face.fix = face.bl = face.idle = face.sigh = 10;
  for (let i = 0; i < 30; i++) {
    const last = rig.eye[0] || 0;
    target[0] += .003;
    tick();
    assert.ok(rig.eye[0] > last && rig.eye[0] < target[0]);
  }
  assert.ok(rig.eye[3] > .029 && rig.eye[3] < .034);
  target[2] = 8;
  for (let i = 0; i < 30; i++) tick();
  assert.ok(rig.eye[3] < .005);
  p.act = { name: 'shot', t: .25, rel: .4 };
  face.bl = 0;
  tick();
  assert.equal(face.bt, -1);
  p.act.t = .42;
  for (let i = 0; i < 4; i++) tick();
  assert.equal(rig.eye[2], 1);
  for (let i = 0; i < 9; i++) tick();
  assert.ok(rig.eye[2] < .5);
});

test('a glance moves both pupils within the lids and keeps near targets converged', () => {
  const L = lib(), rig = new Rig(L), matrices = new Float32Array(16 * L.bones.length);
  rig.update({ x: 0, z: 0, yaw: 0, vf: 0, vl: 0, mode: 'idle' }, DT);
  // Track the front point of both globes in millimetres, using the actual
  // eye joint matrices with the same head pose for all three measurements.
  const pupils = (yaw, convergence) => {
    rig.eye[0] = yaw;
    rig.eye[3] = convergence;
    rig.write(matrices);
    return L.bones.flatMap((bone, i) => bone.eye
      ? [[0, 1, 2].map(k => 17.5 * matrices[16 * i + 8 + k])] : []);
  };
  const centre = pupils(0, 0), distance = (a, b) => Math.hypot(...a.map((x, k) => x - b[k]));
  assert.equal(centre.length, 2);
  for (const yaw of [-.28, .28]) {
    const far = pupils(yaw, 0), near = pupils(yaw, .03);
    const travel = far.map((v, i) => distance(v, centre[i]));
    assert.ok(travel.every(mm => mm > 3.3 && mm < 4));
    const inward = near.map((v, i) => distance(v, centre[i]) - travel[i]);
    assert.ok(inward[0] * inward[1] < 0);
  }
});

test('portraits settle on the lens with the current player’s resting lids, even with the clock stopped', () => {
  const rig = { L: { C: { Head: 0 }, H: { Head: [0, 1.8, 0], LEye: [.032, 1.9, .09] } },
    G: [1,0,0,0,1,0,0,0,1], P: [0, 1.8, 1], eye: [] };
  const p = { pl: men[0], rig, s: 1 }, face = new Face(p);
  for (const [look, side] of [['sleepy', -1], ['keen', 1]]) {
    p.pl = men[all.findIndex(b => b.look === look)];
    face.w.fill(1);
    face.portrait([side * .20, 1.9, 2.29]);
    assert.ok(Math.abs(rig.eye[0] - Math.atan2(side * .20, 1.20)) < 1e-6);
    assert.ok(Math.abs(rig.eye[1]) < 1e-6);
    assert.ok(rig.eye[3] > .024 && rig.eye[3] < .027);
    assert.equal(rig.eye[2], Math.fround(bearing(p.pl).lid));
    assert.equal(rig.eye[2], face.w[EX.indexOf('blink')]);
    assert.equal(face.w[EX.indexOf('jaw')], 0);
    assert.equal(face.w[EX.indexOf('shut')], 1);
  }
});

test('the upper lid follows a rising gaze and still closes during a blink', () => {
  const rig = { L: { C: { Head: 0 } }, G: [1,0,0,0,1,0,0,0,1], P: [0,1.8,0], eye: [] };
  const p = { pl: men[0], rig, vx: 0, vz: 0, s: 1, en: 1 };
  const face = new Face(p), G = { phase: 'dead', ball: {}, o: { len: 180 } };
  const down = EX.indexOf('down'), tick = () => face.update(G, 1 / 60);
  face.target = () => [0, 3, 4];
  face.fix = face.bl = face.idle = face.sigh = 10;
  for (let i = 0; i < 30; i++) tick();
  assert.ok(face.w[down] < -.15 && face.w[down] >= -.24);
  face.bt = .05;
  tick();
  assert.ok(Math.abs(face.w[down]) < 1e-6);
  assert.equal(rig.eye[2], 1);
  for (let i = 0; i < 18; i++) tick();
  assert.ok(face.w[down] < -.15);
  face.target = () => [0, 1, 4];
  for (let i = 0; i < 24; i++) tick();
  assert.ok(face.w[down] > .3 && face.w[down] <= .9);
});

test('ordinary play keeps the face quiet even during an idle gesture or a hard run', () => {
  const rig = { L: { C: { Head: 0 } }, G: [1,0,0,0,1,0,0,0,1], P: [0,1.8,0], eye: [] };
  const p = { pl: men[0], rig, vx: 7, vz: 0, s: 1, en: 1 };
  const face = new Face(p), G = { phase: 'live', ball: { own: p }, o: { len: 180 } };
  face.fix = face.bl = face.idle = face.sigh = 10;
  face.target = () => [0, 1.9, 4];
  face.tic = [[1, 3, (g, k) => { g[EX.indexOf('smile')] += .4 * k; }], .3];
  const weight = key => face.w[EX.indexOf(key)];
  for (let i = 0; i < 120; i++) {
    face.update(G, 1 / 60);
    assert.ok(weight('smile') <= .10 && weight('focus') < .45);
    assert.ok(weight('effort') < .17 && weight('jaw') < .16);
  }
  assert.ok(weight('smile') > .02 && weight('focus') > .01);
  p.stun = 1;
  for (let i = 0; i < 15; i++) face.update(G, 1 / 60);
  assert.ok(weight('effort') > .6 && weight('jaw') > .25);
});
