// The same player, seen from courtside and from the stands.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ClothRig, NCL } from '../src/animation/cloth.js';
import { Shorts, drape, hem } from '../src/characters/drape.js';
import { TEAMS } from '../src/game/league.js';
import { unpack } from '../src/animation/anim.js';
import { refinePlayer, fitHead } from '../src/characters/detail.js';
import { scanDepth, contour } from '../src/characters/scan.js';
import { motionJson } from './helpers.js';

const { H, bones: boneNames, geo: { data, shape, meta } } = motionJson();
const read = k => unpack(data[k], shape[k]);
const decode = k => Float32Array.from(read(k), x => meta[k][0] + meta[k][1] * x / 65535);
const original = { pos: decode('pos'), nor: read('nor'), uv: decode('uv'), si: read('si'),
  sw: read('sw'), ix: read('idx'), more: [read('ao'), read('edge')] };
const detail = refinePlayer(original, meta.groups), { mesh, groups, parents, first } = detail;
const sum = a => a.reduce((x, y) => x + y, 0);

test('close shots add curved edges without changing the original vertices or material order', () => {
  const n = mesh.pos.length / 3;
  // Reserve room for the separately refined limbs and fingers.
  assert.ok(n + 12000 < 65536);
  assert.ok(n - first < 32000);
  assert.ok(parents.length > 16000);
  assert.ok(parents.some(([a,b]) => a >= first || b >= first));
  parents.forEach(([a,b],i) => assert.ok(Math.max(a,b) < first+i));
  assert.ok(groups[5] > 3 * meta.groups[5]);
  assert.equal(sum(groups), mesh.ix.length);
  for (const k of ['pos', 'nor', 'uv', 'si', 'sw']) {
    assert.deepEqual(mesh[k].subarray(0, original[k].length), original[k]);
  }
  let a = 0, b = 0;
  for (const [i, count] of groups.entries()) {
    const old = original.ix.subarray(a, a + meta.groups[i]), next = mesh.ix.subarray(b, b + count);
    if (i === 1 || i === 3) assert.deepEqual(next, old);
    else {
      assert.ok(count > old.length);
      const vertices = new Set(old);
      assert.ok(next.every(v => v < first ? vertices.has(v) : v < n));
    }
    a += old.length;
    b += count;
  }
  for (let v = first; v < n; v++) {
    assert.equal(sum(mesh.sw.subarray(4 * v, 4 * v + 4)), 255);
    assert.ok(Math.abs(Math.hypot(...mesh.nor.subarray(3 * v, 3 * v + 3)) - 127) < 2);
  }
});

test('the new head vertices round the profile and follow changes to each face', () => {
  const pos = mesh.pos.slice(), nor = mesh.nor.slice(), skull = new Float32Array(pos.length);
  for (let i = 0; i < 3 * first; i += 3) {
    skull[i] = .03 * pos[i];
    pos[i] += skull[i];
  }
  fitHead(detail, pos, nor, skull);
  let rounded = 0;
  for (const [i, [a, b]] of parents.entries()) {
    const o = 3 * (first + i);
    assert.ok(Math.abs(pos[o] - mesh.pos[o] - skull[o]) < 1e-7);
    assert.ok(Math.abs(skull[o] - .5 * (skull[a * 3] + skull[b * 3])) < 1e-8);
    const bow = Math.hypot(...[0, 1, 2].map(k => pos[o + k] - .5 * (pos[a * 3 + k] + pos[b * 3 + k])));
    if (bow > .0001) rounded++;
    assert.ok(bow < .003);
  }
  assert.ok(rounded > 800);
});

test('both sides of the new texture seams stay together under skinning', () => {
  const seen = new Map();
  let seams = 0;
  for (let i = first; i < mesh.pos.length / 3; i++) {
    const point = mesh.pos.subarray(3 * i, 3 * i + 3).join();
    if (!seen.has(point)) { seen.set(point, i); continue; }
    const j = seen.get(point);
    for (const a of [mesh.si, mesh.sw]) {
      assert.deepEqual(a.subarray(4 * i, 4 * i + 4), a.subarray(4 * j, 4 * j + 4));
    }
    if (mesh.uv[2 * i] !== mesh.uv[2 * j]) seams++;
  }
  assert.ok(seams > 30);
});

test('highlights follow the folds without breaking up on the short edges', () => {
  const shorts = new Shorts(mesh.pos, mesh.ix, [mesh.ix.length - groups[6], mesh.ix.length], H);
  for (const player of TEAMS[0].roster.slice(0, 3)) {
    const n = mesh.nor.slice();
    shorts.apply(mesh.pos.slice(), n, mesh.more[0].slice(), drape(player));
    // Compare each normal with the surrounding ring. A smooth turn
    // cancels out, while alternating light and dark triangles stand out.
    let rough = 0;
    shorts.near.forEach((ring, i) => {
      const v = shorts.at[i];
      for (let k = 0; k < 3; k++) {
        const mean = sum(ring.map(j => n[shorts.at[j] * 3 + k])) / ring.length;
        rough += ((n[v * 3 + k] - mean) / 127) ** 2;
      }
    });
    const rms = Math.sqrt(rough / shorts.at.length);
    assert.ok(rms < .070, player.name + " has an uneven fold (" + rms + ")");
  }
});

test('shorts clear the knees and every cloth spring has an anchor at either detail level', () => {
  const cut = { ...original, pos: original.pos.slice(), nor: original.nor.slice(), si: original.si.slice(), sw: original.sw.slice() };
  const end = cut.ix.length, start = end - meta.groups[6];
  hem(cut.pos, cut.nor, cut.ix, [start, end]);
  const low = Math.min(...Array.from(cut.ix.subarray(start), v => cut.pos[3 * v + 1]));
  assert.ok(low > .64 && low < .67);
  for (const { mesh: m, groups: g } of [{ mesh: cut, groups: meta.groups }, refinePlayer(cut, meta.groups)]) {
    const last = m.ix.length, join = last - g[6];
    const shorts = new Shorts(m.pos, m.ix, [join, last], H);
    const panel = shorts.fitLegs(m.si, m.sw, boneNames);
    const rig = new ClothRig(m.pos, m.si, m.sw, m.ix, [join - g[5], join], [join, last], H, panel);
    const counts = [0, 0];
    let overlap = 0;
    for (const [v, i] of shorts.all) {
      const o = v * 4, leg = panel[v];
      assert.equal(sum(m.sw.subarray(o, o + 4)), 255);
      if (m.pos[v * 3 + 1] >= .74) continue;
      counts[leg]++;
      if (m.pos[v * 3] < 0 && !leg) overlap++;
      assert.equal(rig.attr[o], leg + 1);
      assert.ok(shorts.near[i].every(k => shorts.where[k].leg === leg));
      for (let j = o; j < o + 4; j++) if (m.sw[j]) {
        assert.equal(boneNames[m.si[j]], leg ? 'R Thigh' : 'L Thigh');
      }
    }
    assert.ok(counts.every(n => n > 150) && overlap > 0);
    assert.equal(rig.an.length, NCL);
    for (const anchor of rig.an) {
      assert.ok(anchor.p.every(Number.isFinite));
      assert.ok(Math.abs(sum(anchor.w) - 1) < 1e-6);
    }
  }
});

test('a bent hip gathers only the near side of its own shorts leg', () => {
  const end = mesh.ix.length - groups[6];
  const rig = new ClothRig(mesh.pos, mesh.si, mesh.sw, mesh.ix, [end - groups[5], end], [end, mesh.ix.length], H);
  const s = rig.state(), bm = new Float32Array(16 + 4 * NCL);
  bm[5] = 1;
  rig.an.forEach(({ p }, i) => s.x.set(p, 3 * i));
  s.a.set(s.x);
  // Front of the raised thigh faces up, back faces down.
  s.n[3 * 10 + 1] = .9;
  s.n[3 * 14 + 1] = -.9;
  rig.put(s, bm, 16);
  for (let i = 0; i < NCL; i++) assert.equal(bm[16 + 4 * i + 3], i === 2 ? 1 : 0);
  s.n.fill(0);
  s.x[3 * 26 + 1] += .036;
  rig.put(s, bm, 16);
  assert.ok(bm[16 + 4 * 18 + 3] > .5);
  assert.equal(bm[16 + 4 * 2 + 3], 0);
});

test('the raised laces follow the foot and toe on each side', () => {
  const start = groups[0] + groups[1], shoe = new Set(mesh.ix.subarray(start, start + groups[2]));
  const laces = [...shoe].filter(v => mesh.uv[2 * v] < 0);
  assert.equal(laces.length, 450);
  for (const side of [1, -1]) {
    const foot = laces.filter(v => side * mesh.pos[3 * v] > 0);
    assert.equal(foot.length, laces.length / 2);
    const bones = new Set();
    for (const v of foot) {
      for (let k = 4 * v; k < 4 * v + 4; k++) if (mesh.sw[k]) bones.add(mesh.si[k]);
      assert.ok(mesh.nor[3 * v + 1] + mesh.nor[3 * v + 2] > 0, 'lace faces the tongue');
    }
    const names = [...bones].map(i => boneNames[i]);
    const prefix = side > 0 ? 'L ' : 'R ';
    assert.ok(names.every(n => n.startsWith(prefix)));
    assert.ok(names.includes(prefix + 'Foot') && names.includes(prefix + 'Toe0'));
  }
});

test('jersey compression follows a local bend and ignores player scale', () => {
  const end = mesh.ix.length - groups[6];
  const rig = new ClothRig(mesh.pos, mesh.si, mesh.sw, mesh.ix, [end - groups[5], end], [end, mesh.ix.length], H);
  const s = rig.state(), bm = new Float32Array(16 + 4 * NCL);
  for (const scale of [.85, 1.15]) {
    bm[5] = scale;
    rig.an.forEach(({ p }, i) => s.x.set(p.map(x => x * scale), 3 * i));
    s.a.set(s.x);
    rig.put(s, bm, 16);
    assert.ok(bm.slice(16).every(x => x === 0));
    for (const [i, drop] of [[32, .025], [33, .055]]) s.x[3 * i + 1] -= drop;
    rig.put(s, bm, 16);
    const compression = i => bm[16 + 4 * i + 3];
    assert.ok(compression(32) > .15 && compression(32) < .75);
    assert.equal(compression(33), 1);
    for (let i = 0; i < NCL; i++) if (i !== 32 && i !== 33) assert.equal(compression(i), 0);
  }
});

test('integrating the scan recovers a ridge, ignores tilt and respects the texture v direction', () => {
  const data = new Uint8Array(304 * 256 * 4).fill(132);
  assert.ok(scanDepth(data).every(h => h === 0));
  for (let y = 0; y < 256; y++) for (let x = 0; x < 304; x++) {
    const i = (y*304 + x)*4;
    data[i] = x < 152 ? 120 : 136;
    data[i+1] = y < 128 ? 136 : 120;
  }
  const h = scanDepth(data);
  const peak = h[128*304 + 152];
  assert.ok(peak > .4 && peak < .8);
  assert.ok(Math.abs(h[128*304+120] - .5*peak) < 1e-5);
  assert.ok(Math.abs(h[96*304+152] - .5*peak) < 1e-5);
});

test('the close face fit preserves texture space, the eyelids and the lip seal', () => {
  const pos = mesh.pos.slice(), nor = mesh.nor.slice(), off = new Float32Array(pos.length);
  detail.finish(pos, nor, off);
  let rounded = 0, fixed = 0;
  for (const v of detail.surface) {
    const i = 3*v, x = Math.abs(mesh.pos[i]), y = mesh.pos[i+1];
    for (let k = i; k < i+3; k++) assert.ok(Math.abs(pos[k]-off[k]-mesh.pos[k]) < 1e-6);
    const d = Math.hypot(off[i], off[i+1], off[i+2]);
    if (Math.hypot((x-.033)/.019,(y-1.871)/.009)<1 ||
        Math.hypot(x/.031,(y-1.803)/.014)<1) {
      assert.equal(d, 0);
      fixed++;
    }
    if (d > .00004) rounded++;
    assert.ok(d < .002);
    assert.ok(Math.abs(Math.hypot(...nor.subarray(i,i+3)) - 127)<2);
  }
  assert.ok(rounded > 300 && fixed > 300);
});

test('the scan displaces both generations of skin while leaving eye and mouth closures alone', () => {
  const pos = mesh.pos.slice(), nor = mesh.nor.slice();
  const field = Float32Array.from({ length: 304*256 }, (_,i) => Math.sin((i%304)*.12));
  contour(detail, pos, nor, field);
  let original = 0, added = 0, tilted = 0;
  for (const v of detail.surface) {
    const i = 3*v, x = Math.abs(mesh.pos[i]), y = mesh.pos[i+1];
    const d = Math.hypot(...[0,1,2].map(k => pos[i+k] - mesh.pos[i+k]));
    if (Math.hypot((x-.032)/.023,(y-1.872)/.010)<.94 ||
        Math.hypot(x/.036,(y-1.803)/.017)<.95) assert.equal(d, 0);
    assert.ok(d < .00148);
    if (d > .00005) v < first ? original++ : added++;
    if (nor[i] !== mesh.nor[i]) tilted++;
    assert.ok(Math.abs(Math.hypot(...nor.subarray(i,i+3)) - 127)<2);
  }
  assert.ok(original > 300 && added > 5000 && tilted > 4000);
});

test('a chart boundary stays closed when the two sides measure different relief', () => {
  const mesh = {
    pos: new Float32Array([.010,1.910,.120, .010,1.910,.120]),
    uv: new Float32Array([.50,.75, .53,.75]),
    nor: new Int8Array([0,0,127, 0,0,127])
  };
  const pos = mesh.pos.slice(), nor = mesh.nor.slice();
  const field = Float32Array.from({ length: 304*256 }, (_,i) => i%304 < 156 ? .4 : -.4);
  contour({ mesh, surface: [0,1], groups: [0], seams: [[0,1]] }, pos, nor, field);
  assert.ok(pos[2] > mesh.pos[2] + .0005);
  assert.deepEqual(pos.slice(0,3), pos.slice(3));
  assert.deepEqual(nor.slice(0,3), nor.slice(3));
});

test('the padded opening stays on the original ankle edge and skin weights on both shoes', () => {
  const start = groups[0] + groups[1], shoe = new Set(mesh.ix.subarray(start, start + groups[2]));
  const pads = [...shoe].filter(v => mesh.uv[2*v] > 2);
  assert.equal(pads.length, 2 * 26 * 8);
  for (const side of [-1, 1]) {
    const foot = pads.filter(i => mesh.pos[3*i] * side > 0);
    assert.equal(foot.length, pads.length / 2);
    const tops = foot.filter(i => mesh.uv[2*i+1] === 0);
    for (const v of tops) {
      const h = mesh.uv[2*v] - 2;
      assert.ok(h > .085 && h < .13);
      assert.ok(Math.abs(mesh.pos[v*3+1] - (h - .008)) < .00001);
      for (let j = 1; j < 8; j++) {
        const w = v+j;
        assert.deepEqual(mesh.si.subarray(4*v,4*v+4), mesh.si.subarray(4*w,4*w+4));
        assert.deepEqual(mesh.sw.subarray(4*v,4*v+4), mesh.sw.subarray(4*w,4*w+4));
        assert.ok(mesh.pos[3*w+1] >= h - .019 && mesh.pos[3*w+1] <= h + .003);
      }
    }
    assert.equal(tops.length, 26);
  }
});
// Move all anchors together to isolate inertia from the animation.
function clothTrial() {
  const end = mesh.ix.length - groups[6];
  const rig = new ClothRig(mesh.pos, mesh.si, mesh.sw, mesh.ix, [end - groups[5], end], [end, mesh.ix.length], H);
  const state = rig.state(), offset = boneNames.length * 16, bm = new Float32Array(offset + NCL * 4);
  for (let i = 0; i < offset; i += 16) bm[i] = bm[i + 5] = bm[i + 10] = bm[i + 15] = 1;
  return (z, dt) => {
    for (let i = 0; i < offset; i += 16) bm[i + 14] = z;
    rig.step(state, bm, dt, offset);
    return bm.slice(offset);
  };
}

test('the loose hem trails a sprint, swings past a stop and settles', () => {
  const move = clothTrial();
  move(0, 0);
  let cloth;
  for (let i = 1; i <= 60; i++) cloth = move(i / 12, 1 / 60);
  const back = 14 * 4 + 2, front = 10 * 4 + 2;
  assert.ok(cloth[back] < -.016 && cloth[back] < cloth[front]);
  assert.ok(cloth[front] >= -.00901);
  assert.deepEqual(move(5, 0), cloth);
  const stopped = move(5, 1 / 60);
  assert.ok(stopped[front] > .01);
  for (let i = 0; i < 120; i++) cloth = move(5, 1 / 60);
  assert.ok(cloth.every(x => Math.abs(x) < .002));
});

test('cloth follows the same straight run at 30, 60 and 120 Hz and resets after a cut', () => {
  const trials = [30, 60, 120].map(rate => {
    const move = clothTrial();
    move(0, 0);
    let cloth;
    for (let i = 1; i <= rate / 2; i++) cloth = move(4 * i / rate, 1 / rate);
    assert.ok(move(-9, 0).every(x => Math.abs(x) < .0001));
    return cloth;
  });
  for (const trial of trials.slice(1)) {
    assert.ok(trial.every((x, i) => Math.abs(x - trials[0][i]) < .0001));
  }
});

test('the sides of a running leg shear in opposite directions and stay within the recorded range', () => {
  const move = clothTrial();
  move(0, 0);
  let cloth;
  for (let i = 1; i <= 20; i++) cloth = move(.08 * i, 1 / 60);
  const outer = cloth[8 * 4 + 3], inner = cloth[12 * 4 + 3];
  assert.ok(outer * inner < 0);
  assert.ok(Math.abs(outer + inner) < .15);
  for (let i = 0; i < NCL; i++) assert.ok(Math.abs(cloth[4 * i + 3]) <= 1);
});
