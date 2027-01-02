// Select the league before any of the character modules read the page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { register } from 'node:module';
import '../page.js';

globalThis.location = { search: '?mode=women' };
const code = s => 'data:text/javascript,' + encodeURIComponent(s);
register(code(`export const resolve = (s, c, next) => s.endsWith('/assets.js')
  ? { url: ${JSON.stringify(code('export const tex = async url => url;'))}, shortCircuit: true }
  : next(s, c);`));
const { FaceCache } = await import('../../src/render/faces.js');
const { HEADS, TEAMS } = await import('../../src/game/league.js');
const { complexion } = await import('../../src/characters/complexion.js');
const { bend, EYE, fairing, SHAPES, skull } = await import('../../src/characters/skull.js');
const { features, fitFeatures, registerHead, radius } = await import('../../src/characters/anatomy.js');
const { hem } = await import('../../src/characters/drape.js');
const { Portraits } = await import('../../src/render/portraits.js');
const { archLids, blinkFit, firm, level, soften, teeth } = await import('../../src/characters/expressions.js');
const { alike, bones, mould } = await import('../../src/characters/bones.js');
const { refinement } = await import('../../src/characters/likeness.js');
const { bearing, rest } = await import('../../src/characters/bearing.js');
const { lips, seal } = await import('../../src/characters/lips.js');
const { Face } = await import('../../src/animation/face.js');
const { Flesh } = await import('../../src/characters/flesh.js');
const { cheekJoins, fillGaps, knit, triangulateCheeks } = await import('../../src/characters/fit.js');
const { refinePlayer, fitHead } = await import('../../src/characters/detail.js');
const { finest, FINE, LIMBS } = await import('../../src/characters/finer.js');
const { refineHands } = await import('../../src/characters/hands.js');
const { carve, shoulders } = await import('../../src/characters/neck.js');
const { lots, strands, patchStrands } = await import('../../src/characters/strands.js');
const { swell } = await import('../../src/animation/idles.js');
const { unpack } = await import('../../src/animation/anim.js');

const data = name => JSON.parse(readFileSync(new URL(`../../assets/data/${name}.json`, import.meta.url)));
const heads = Object.values(HEADS).flat();
const game = data('game'), { geo } = game;
const read = k => unpack(geo.data[k], geo.shape[k]);
const P = Float32Array.from(read('pos'), x => geo.meta.pos[0] + x / 65535 * geo.meta.pos[1]);

test('distinct registered surfaces survive the common fit on the same scan', () => {
  const rest = Float32Array.of(.054, 1.811, .091, .038, 1.779, .099, .060, 1.842, .091, 0, 1.760, .112);
  const fit = registerHead(rest, 4), frame = skull(TEAMS[0].roster[0]);
  const offsets = face => {
    const off = new Float32Array(rest.length);
    fit(rest.slice(), off, { ...frame, face });
    return off;
  };
  const surfaces = Object.keys(SHAPES).map(offsets);
  assert.equal(new Set(surfaces.map(s => s.join())).size, surfaces.length);
  assert.ok(offsets('round')[0] > offsets('diamond')[0] + .002);
  assert.ok(offsets('square')[3] > offsets('heart')[3] + .0005);
  assert.ok(offsets('long')[10] < offsets('round')[10] - .002);
});

test('local shapes mirror the horizontal offset and leave the other side of the head fixed', () => {
  for (const [part, x, y, z] of [['eyes', .036, 1.880, .114], ['nose', .009, 1.835, .139],
    ['mouth', .008, 1.811, .131]]) {
    const results = new Set();
    for (let i = 0; i < 4; i++) {
      const fields = features(() => 0, { [part]: i }).filter(f => f.part === part);
      const move = (x, z) => {
        const d = [0, 0, 0];
        fitFeatures(d, 0, fields, x, y, z);
        return d;
      };
      const [a, b, c] = move(x, z), other = move(-x, z);
      assert.equal(a + other[0], 0);
      assert.deepEqual(other.slice(1), [b, c]);
      assert.deepEqual(move(x, .04), [0, 0, 0]);
      assert.ok(Math.hypot(a, b, c) < .003);
      results.add([a, b, c].join());
    }
    assert.equal(results.size, 4, part);
  }
});

test('the anatomical fit rounds both cheeks without moving the mouth, eye, throat or separate eye meshes', () => {
  const rest = Float32Array.of(.051, 1.828, .111, -.051, 1.828, .111,
    .025, 1.802, .129, .033, 1.875, .114, 0, 1.719, .055, .051, 1.828, .111);
  const pos = rest.slice(), off = new Float32Array(pos.length);
  registerHead(rest, 5)(pos, off, skull(TEAMS[0].roster[0]));
  assert.ok(Math.abs(pos[2] - rest[2]) > .0001);
  assert.equal(pos[0], -pos[3]);
  assert.equal(pos[2], pos[5]);
  assert.deepEqual(pos.slice(6), rest.slice(6));
  for (let j = 0; j < pos.length; j++) assert.ok(Math.abs(pos[j] - off[j] - rest[j]) < 1e-7);
  for (let a = 0; a < 1.6; a += .02) {
    for (let e = -1.21; e < .88; e += .02) {
      const r = radius(a, e);
      assert.ok(r > .05 && r < .13);
      assert.equal(radius(-a, e), r);
    }
  }
});

test('a portrait can use the small-screen close-up slot or fall back after a failed scan', async () => {
  for (const fail of [false, true]) {
    let loaded = false, attempts = 0;
    const closeUp = {
      ready: () => loaded, trim() {},
      async load() { attempts++; if (fail) throw new Error('missing scan'); loaded = true; }
    };
    const G = {}, photos = new Portraits({ G, squad: { closeUp, faces: { ready: () => true } } });
    photos.G = G;
    let shot = null;
    photos.take = job => { shot = job; };
    photos.get(TEAMS[0].roster[0], TEAMS[0], { wanted: () => true });
    photos.step();
    assert.equal(shot, null);
    await new Promise(resolve => setImmediate(resolve));
    photos.step();
    assert.equal(attempts, 1);
    assert.equal(!!shot.fallback, fail);
    assert.equal(photos.busy, false);
  }
});

function decode(encoded, scales) {
  const a = unpack(encoded, ['int8']), n = a.length / scales.length;
  return scales.map((s, i) => Float32Array.from(a.subarray(i * n, (i + 1) * n), x => x * s));
}

test('individual face adjustments follow the original player and head through roster edits', () => {
  const players = TEAMS.flatMap(t => t.roster);
  const faces = players.filter(refinement);
  assert.deepEqual(faces.map(p => p.name).sort(), ['Bakare', 'Dacosta', 'Dubois', 'Ellery', 'Fontaine', 'Nakamura']);
  for (const player of faces) {
    const look = { ...player.look, who: [player.first, player.name] };
    const traded = { ...player, key: '12-3', first: 'Jules', name: 'Young', look };
    const edit = refinement(player);
    assert.equal(refinement(traded), edit);
    const shape = bones(traded), pose = bearing(traded);
    assert.deepEqual(shape, bones(player));
    assert.deepEqual(pose, bearing(player));
    assert.deepEqual(skull(traded), skull(player));
    // Apply the measurements after the general fit. Applying them
    // before it would shift the sockets and scale the lips twice.
    const check = (actual, expected) => {
      for (const [key, value] of Object.entries(expected))
        assert.equal(actual[key], value, player.name + ' ' + key);
    };
    check(skull(traded), edit.frame);
    check(pose.mouth, edit.mouth);
    assert.equal(pose.lid, edit.lid);
    for (const part in edit.bones) check(shape[part], edit.bones[part]);
    const changed = { ...traded, look: { ...look, head: 'k05' } };
    assert.equal(refinement(changed), null);
    const other = bones(changed);
    for (const part in edit.bones) assert.notDeepEqual(other[part], shape[part]);
    assert.notDeepEqual(bearing(changed).mouth, pose.mouth);
  }
});

test('the cheek, chin and lip fit follows the original face through a rename', () => {
  const original = [];
  for (const p of TEAMS.flatMap(t => t.roster)) {
    const keep = p.first === 'Melina';
    if (keep) original.push(p.name);
    const renamed = { ...p, first: keep ? 'Eden' : 'Melina',
      look: { ...p.look, who: [p.first, p.name] } };
    const { sweep } = bearing(p).mouth;
    if (keep) assert.equal(sweep, undefined);
    else assert.ok(sweep >= 0 && sweep <= 1, p.name);
    assert.equal(bearing(renamed).mouth.sweep, sweep);
    for (const player of [p, renamed]) {
      assert.equal(!!skull(player).contour, !keep, p.name);
      assert.equal(!!bearing(player).mouth.roll, !keep, p.name);
      assert.equal(!!bones(player).features, !keep, p.name);
    }
  }
  assert.deepEqual(original.sort(), ['Cisse', 'Nkemelu', 'Yorke']);
});

test('the cheeks project above the smile and the chin turns in below it', () => {
  for (const player of TEAMS.flatMap(t => t.roster)) {
    const k = skull(player);
    if (!k.contour) continue;
    const before = bend({ ...k, contour: null }), after = bend(k);
    const shift = point => {
      const base = before(point);
      return after(point).map((v, i) => v - base[i]);
    };
    for (const side of [-1, 1]) {
      const cheek = shift([side * .040, 1.838, .106]);
      const chin = shift([side * .030, 1.770, .102]);
      assert.ok(cheek[2] > .001 && cheek[2] < .004, player.name);
      assert.ok(side * chin[0] < -.001 && chin[1] > .001, player.name);
    }
    // Keep the centre of the lip seal within a hundredth of a millimetre.
    assert.ok(Math.hypot(...shift([0, 1.8035, .131])) < .00001, player.name);
  }
});

test('the lips meet in a portrait, part on a breath and frame the incisors during a grin', () => {
  const f = data('faces'), w = data('women'), at = unpack(f.vid, ['uint16']);
  const uv = Float32Array.from(read('uv'), x => geo.meta.uv[0] + x / 65535 * geo.meta.uv[1]);
  const ix = read('idx'), end = geo.meta.groups[0], rows = lips(ix, end, uv, at, P);
  const edges = rows.map(half => half.filter(s => s.edge && Math.abs(s.x) < .023).sort((a, b) => a.x - b.x));
  const corners = [-1, 1].map(side => rows.flat().filter(s => s.row < 2 && side * s.x > .025 && side * s.x < .0268));
  const scans = decode(w.I, w.si), scan = id => scans[w.who.indexOf(id)];
  const bite = teeth(ix, end, uv, at, P);
  const E = firm(soften(decode(f.E, f.se), f.names, at, P), f.names, bite);
  const shut = E[f.names.indexOf('shut')];
  const smile = E[f.names.indexOf('smile')];
  for (const [i, corner] of corners.entries()) {
    // The corners travel out as well as up while the centre of the
    // lip stays over the incisors. Measure before the skull bend.
    const side = i ? 1 : -1;
    for (const s of corner) {
      const j = 3 * s.l[0];
      assert.ok(side * smile[j] > .005 && side * smile[j] < .009);
      assert.ok(smile[j + 1] > .008 && smile[j + 1] < .013);
    }
  }
  const incisors = bite[0].filter(([i, firm, front]) => firm === 1 && front && Math.abs(P[3 * at[i]]) < .006);
  for (const pl of TEAMS.flatMap(t => t.roster)) {
    const p = { pl, vx: 0, vz: 0, rig: { L: { C: { Head: 0 } }, eye: [] } };
    const face = new Face(p);
    face.portrait();
    const { head, h2, mix } = pl.look, base = scan(head).slice();
    if (mix && scan(h2) && alike(head, h2)) {
      const other = scan(h2);
      for (let i = 0; i < base.length; i++) base[i] += mix * (other[i] - base[i]);
    }
    const d = mould(base.slice(), at, P, bones(pl), scan);
    level(rest(d, at, P, E, f.names, face.b), base, bite);
    seal(d, rows, at, P, shut, face.b.mouth);
    // Compare both edges at the same lateral position on the shared
    // head. Upper and lower samples fall at different distances.
    function heights(weights) {
      const poses = Object.entries(weights).map(([n, k]) => [E[f.names.indexOf(n)], k]);
      const height = s => {
        const i = s.l[0], j = i * 3 + 1;
        return 1000 * (P[at[i] * 3 + 1] + d[j] + poses.reduce((a, [e, k]) => a + e[j] * k, 0));
      };
      if (weights.shut === 1) for (const corner of corners) {
        const ys = corner.map(height);
        assert.ok(ys.length > 1 && Math.max(...ys) - Math.min(...ys) < 1, pl.name);
      }
      return edges.map(edge => {
        const line = edge.map(s => ({ x: s.x * 1000, y: height(s) }));
        return x => {
          const i = line.findIndex(p => p.x >= x), a = line[i - 1], b = line[i];
          return a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x);
        };
      });
    }
    const portrait = Object.fromEntries(f.names.map((name, i) => [name, face.w[i]]));
    for (const pose of [{ shut: 1 }, portrait]) {
      const [upper, lower] = heights(pose);
      const bow = .5 * (lower(-9) + lower(9)) - lower(0);
      assert.ok(bow > .25 && bow < 1.7, pl.name);
      for (let x = -20; x <= 20; x++) {
        const overlap = lower(x) - upper(x);
        assert.ok(overlap > .2 && overlap < 1.5, pl.name);
      }
    }
    const [top, bottom] = heights({ jaw: .055, part: .14, shut: .445 });
    const gap = x => top(x) - bottom(x);
    assert.ok(gap(0) > 2 && gap(0) < 5, pl.name);
    for (const x of [-18, 18]) assert.ok(gap(x) > 0 && gap(x) < .7 * gap(0), pl.name);
    const [talkTop, talkBottom] = heights({ jaw: .29, smile: .04, part: .27 });
    assert.ok(talkTop(0) - talkBottom(0) > 2 * gap(0), pl.name);

    // Sample the celebration after one second. The lower lip follows
    // the teeth without leaving a wide gap underneath them.
    p.cel = { k: 'hype', t: 0, len: 3 };
    face.sigh = face.idle = face.bl = 10;
    face.br = .6;
    const game = { ball: {}, o: { len: 300 } };
    for (let i = 0; i < 60; i++) {
      p.cel.t += 1 / 60;
      face.update(game, 1 / 60);
    }
    const [upper, lower] = heights(Object.fromEntries(f.names.map((name, i) => [name, face.w[i]])));
    const tip = 1000 * Math.min(...incisors.map(([i]) => P[3 * at[i] + 1] + d[3 * i + 1]));
    assert.ok(upper(0) - tip > 4.5 && upper(0) - tip < 8, pl.name);
    const clearance = tip - lower(0);
    assert.ok(Math.abs(clearance) < 2, pl.name);
    if (face.b.mouth.roll) assert.ok(clearance > .2 && clearance < 1.7, pl.name);
    for (const x of [-22, 22]) {
      assert.ok(upper(x) > upper(0) + .5, pl.name);
      assert.ok(lower(x) > lower(0) + 4, pl.name);
      assert.ok(upper(x) - lower(x) < 3.5, pl.name);
    }
  }
});

test('a full smile leaves room between the cheekbone and lower lid on both sides', () => {
  const f = data('faces'), at = unpack(f.vid, ['uint16']);
  const ix = read('idx'), nth = new Map(Array.from(at, (v, i) => [v, i]));
  const smile = soften(decode(f.E, f.se), f.names, at, P)[f.names.indexOf('smile')];
  const count = [0, 0];
  for (let i = 0; i < geo.meta.groups[0]; i += 3) for (let k = 0; k < 3; k++) {
    const a = ix[i + k], b = ix[i + (k + 1) % 3];
    const x = P[3 * a], y = P[3 * a + 1];
    if (Math.abs(x) < .026 || Math.abs(x) > .050 || y < 1.844 || y > 1.859 || P[3 * a + 2] < .109) continue;
    // Follow nearly vertical edges across the pad. Compressing a row
    // to a thin strip gives the cheek a sharp highlight during a grin.
    const dy = P[3 * b + 1] - y;
    if (Math.abs(dy) < .0019 || Math.abs(P[3 * b] - x) > .65 * Math.abs(dy)) continue;
    const travel = smile[3 * nth.get(b) + 1] - smile[3 * nth.get(a) + 1];
    assert.ok(1 + travel / dy > .5, `crowded cheek edge ${a} to ${b}`);
    count[Number(x > 0)]++;
  }
  assert.ok(count.every(n => n > 25));
});

test('arched lids leave the eyeballs in place and return to the scanned blink on closing', () => {
  const f = data('faces'), w = data('women'), at = unpack(f.vid, ['uint16']);
  const n = 3 * at.length, k = f.names.indexOf('blink');
  const track = (a, i, scale) => Float32Array.from(a.subarray(i * n, (i + 1) * n), v => v * scale);
  const blink = track(unpack(f.E, ['int8']), k, f.se[k]), original = blink.slice();
  const base = unpack(w.I, ['int8']), scans = w.si.map((s, i) => track(base, i, s));
  const start = geo.meta.groups.slice(0, 3).reduce((sum, size) => sum + size, 0);
  const eyes = new Set(read('idx').subarray(start, start + geo.meta.groups[3]));
  archLids(scans, blink, at, P);
  const peaks = [0, 0];
  for (const [i, v] of at.entries()) {
    const j = i * 3 + 1, lift = original[j] - blink[j];
    if (eyes.has(v) || original[j] >= 0) assert.equal(lift, 0);
    const side = +(P[v * 3] > 0);
    peaks[side] = Math.max(peaks[side], lift);
  }
  for (const peak of peaks) assert.ok(peak > .0015 && peak < .0025);
  for (const [i, scan] of scans.entries()) {
    const before = track(base, i, w.si[i]);
    for (let j = 0; j < n; j++) {
      if (j % 3 !== 1) assert.equal(scan[j], before[j]);
      assert.ok(Math.abs(scan[j] + blink[j] - before[j] - original[j]) < 1e-8);
    }
  }
});

test('a raised upper lid gets just enough extra travel on its own side', () => {
  const f = data('faces'), at = unpack(f.vid, ['uint16']), n = 3 * at.length;
  const k = f.names.indexOf('blink'), raw = unpack(f.E, ['int8']);
  const track = Float32Array.from(raw.subarray(n * k, n * (k + 1)), x => x * f.se[k]);
  const arch = new Float32Array(n), nth = new Map(Array.from(at, (v, i) => [v, i]));
  archLids([arch], track, at, P);
  const fitted = P.slice();
  at.forEach((v, i) => { fitted[3 * v + 1] += arch[3 * i + 1]; });
  const before = blinkFit(fitted, track, nth);
  const upper = 4157, lower = 4520;
  const travel = track[nth.get(lower) * 3 + 1] - track[nth.get(upper) * 3 + 1];
  const gap = travel + .001;
  fitted[3 * upper + 1] = fitted[3 * lower + 1] + gap;
  const [left, right] = blinkFit(fitted, track, nth);
  assert.equal(right, before[1]);
  assert.ok(left > before[0] && left < .16);
  assert.ok(Math.abs(gap - (1 + left) * travel + .00036) < 1e-6);
});

test('opposite cheek edges meet at both temples and both sides of the jaw', () => {
  const p = P.slice(), n = read('nor').slice(), ix = read('idx'), head = [0, geo.meta.groups[0]];
  const pairs = knit(p, n, ix, head);
  for (const [a, ...other] of pairs) for (const b of other)
    assert.deepEqual(p.slice(a * 3, a * 3 + 3), p.slice(b * 3, b * 3 + 3));
  const gaps = fillGaps(p, n, ix, head, 1.6, 1.93);
  const joins = cheekJoins(p, gaps), sites = new Set();
  const animated = new Set(unpack(data('faces').vid, ['uint16']));
  for (const { a, mid, b, t } of joins) {
    assert.ok([a, mid, b].every(v => animated.has(v)));
    assert.ok(t > .35 && t < .65);
    sites.add((p[mid * 3] < 0 ? 'left' : 'right') + (p[mid * 3 + 1] > 1.82 ? ' temple' : ' jaw'));
  }
  assert.equal(joins.length, 4);
  assert.equal(sites.size, 4);
  // Only the old neck openings and the four narrow joins remain.
  assert.equal(gaps.filter(v => p[3 * v + 1] > 1.76).length, joins.length * 3);
});

test('the close mesh rounds both cheeks without moving the lid or lip margins', () => {
  const pos = P.slice(), nor = read('nor'), old = read('idx'), groups = geo.meta.groups.slice();
  const head = [0, groups[0]];
  knit(pos, nor, old, head);
  const gaps = fillGaps(pos, nor, old, head, 1.6, 1.93);
  const ix = new Uint16Array([...old.subarray(0, groups[0]), ...gaps, ...old.subarray(groups[0])]);
  groups[0] += gaps.length;
  triangulateCheeks(pos, ix, groups[0], gaps);
  for (const { a, mid, b } of cheekJoins(pos, gaps)) {
    const offset = head[1] + 3 * Math.floor(gaps.indexOf(mid) / 3);
    const tri = ix.subarray(offset, offset + 3);
    assert.ok(tri.includes(mid));
    // The replacement must reach well across the old edge, even
    // when its endpoints have different indices in the other UV chart.
    const fromA = v => [0, 1, 2].map(i => pos[3*v+i] - pos[3*a+i]);
    const edge = fromA(b), dot = x => x.reduce((sum, e, i) => sum + e * edge[i], 0);
    const altitude = v => {
      const delta = fromA(v), t = dot(delta) / dot(edge);
      return Math.hypot(...delta.map((e, i) => e - t * edge[i]));
    };
    assert.ok(tri.some(v => altitude(v) > .006));
  }
  carve(pos, nor);
  shoulders(pos, nor);
  const uv = Float32Array.from(read('uv'), x => geo.meta.uv[0] + x / 65535 * geo.meta.uv[1]);
  const mesh = { pos, nor, uv, si: read('si'), sw: read('sw'), more: [read('ao'), read('edge')] };
  const arms = finest(mesh, ix, groups[0], groups[0]+groups[1], LIMBS, FINE, 1);
  const hands = refineHands(arms, groups[0], groups[0]+groups[1]+arms.added, game);
  groups[1] += arms.added + hands.added;
  const detail = refinePlayer(hands, groups);
  const { pos: rest, nor: normals, ix: fine } = detail.mesh;
  const count = Math.max(...ix.subarray(0, groups[0])) + 1;
  assert.ok(rest.length / 3 < 65535 && fine instanceof Uint16Array);
  assert.ok(Math.ceil((count + detail.parents.length) / 3) <= 8192);
  const fitted = rest.slice(), n = normals.slice(), off = new Float32Array(rest.length);
  fitHead(detail, fitted, n, off);
  for (const v of [4157, 4520]) assert.deepEqual(fitted.slice(v*3, v*3+3), rest.slice(v*3, v*3+3));
  const sides = [[], []];
  let moved = 0, lips = 0;
  for (let i = 0; i < detail.groups[0]; i++) {
    const a = fine[i] * 3, b = fine[i % 3 === 2 ? i - 2 : i + 1] * 3;
    const x = rest[a], y = rest[a+1], z = rest[a+2];
    if (Math.abs(x) < .022 && Math.abs(y-1.803) < .006 && z > .125) {
      assert.deepEqual(fitted.slice(a, a+3), rest.slice(a, a+3));
      lips++;
    }
    if (Math.abs(x) < .055 || z < .032 || y < 1.79 || y > 1.94) continue;
    const length = Math.hypot(...[0, 1, 2].map(k => fitted[a+k] - fitted[b+k]));
    sides[+(x > 0)].push(length);
    if (Math.abs(off[a]) > .00005) moved++;
    for (let j = a; j < a+3; j++) assert.ok(Math.abs(fitted[j]-off[j]-rest[j]) < 1e-6);
    assert.ok(Math.abs(Math.hypot(n[a], n[a+1], n[a+2])-127) < 1);
  }
  assert.ok(moved > 100 && lips > 100);
  for (const edges of sides) {
    edges.sort((a, b) => a - b);
    assert.ok(edges[Math.floor(.95 * edges.length)] < .0045);
  }
});

test('jaw angle, chin width and lower face height stay distinct after the skull bend', () => {
  const groups = new Map();
  for (const p of TEAMS.flatMap(t => t.roster)) {
    const k = skull(p), place = bend(k), eye = place(EYE);
    const chin = place([0, 1.752, .110]), throat = place([0, 1.747, .076]);
    const width = (x, y, z) => place([x, y, z])[0] - place([-x, y, z])[0];
    const jaw = width(.060, 1.801, .046), pad = width(.030, 1.773, .100);
    if (!groups.has(k.face)) groups.set(k.face, []);
    groups.get(k.face).push({ jaw, pad, height: eye[1] - chin[1] });
    assert.ok(Math.abs(chin[1] - throat[1]) < .005, p.name);
    // The brow and temple can move around a rigid eye socket.
    const outer = place([EYE[0] + .014, EYE[1] + .002, EYE[2] + .008]);
    for (const [i, d] of [.014, .002, .008].entries())
      assert.ok(Math.abs(outer[i] - eye[i] - d) < 1e-8, p.name);
  }
  const mean = (face, key) => {
    const group = groups.get(face);
    return group.reduce((sum, p) => sum + p[key], 0) / group.length;
  };
  assert.ok(mean('square', 'jaw') - mean('heart', 'jaw') > .005);
  assert.ok(mean('round', 'pad') - mean('diamond', 'pad') > .003);
  assert.ok(mean('long', 'height') - mean('round', 'height') > .004);
});

test('a short chin leaves space under a low mouth without pulling down the lip', () => {
  // A fan on the front of the chin with a straight edge up to the fold.
  const rest = Float32Array.of(.005, 1.7805, .130, .005, 1.7836, .131,
    .010, 1.781, .129, .005, 1.775, .130, .000, 1.781, .131, .005, 1.803, .132);
  const normals = rest.map((_, i) => +(i % 3 === 2));
  const fit = fairing(rest, normals, [0,1,2, 0,2,3, 0,3,4, 0,4,1], [0,1,2,3,4,5]);
  for (const gap of [.003, -.0001]) {
    const p = rest.slice(), off = new Float32Array(p.length);
    p[4] = p[1] + gap;
    const before = p.slice();
    fit(p, off);
    if (gap > 0) assert.equal(p[1], before[1]);
    assert.ok(p[4] - p[1] > .00065);
    assert.deepEqual(p.slice(15), before.slice(15));
    for (let i = 0; i < p.length; i++) assert.ok(Math.abs(p[i] - off[i] - before[i]) < 1e-6);
  }
});

test('smoothing a cheek ridge preserves the UV seam, rest position and moving features', () => {
  // Two half fans with a duplicated centre vertex on a texture seam.
  const triangles = [0, 2, 3, 0, 3, 4, 1, 4, 5, 1, 5, 2], weld = [0, 0, 2, 3, 4, 5];
  function ridge(x, y, z) {
    const rest = [x, y, z, x, y, z, x + .004, y, z, x, y + .004, z, x - .004, y, z, x, y - .004, z];
    const p = rest.slice(), off = rest.map(() => 0), normals = rest.map((_, i) => +(i % 3 === 2));
    p[2] += .004;
    p[5] += .004;
    const before = p.slice();
    fairing(rest, normals, triangles, weld)(p, off);
    assert.deepEqual(p.slice(0, 3), p.slice(3, 6));
    assert.deepEqual(off.slice(0, 3), off.slice(3, 6));
    for (let i = 0; i < p.length; i++) {
      assert.ok(Math.abs(p[i] - off[i] - before[i]) < 1e-8);
      if (i % 3 !== 2) assert.equal(p[i], before[i]);
    }
    return before[2] - p[2];
  }
  const change = ridge(.052, 1.816, .083);
  assert.ok(change > .001 && change < .004);
  assert.equal(ridge(...EYE), 0);
  assert.equal(ridge(.010, 1.803, .130), 0);
});

test('each women’s roster ID loads a full head and matching close-up colour and relief', async () => {
  const phone = new FaceCache(4, false), close = new FaceCache(4, true);
  for (const h of heads) {
    const root = 'assets/heads/women', map = `${root}/${h}.jpg`;
    assert.deepEqual(await phone.load(h), { map });
    const full = await close.load(h);
    assert.deepEqual(full, { map, near: `${root}/close/${h}.webp`, relief: `${root}/close/${h}_n.jpg` });
    for (const path of Object.values(full)) assert.ok(statSync(new URL('../../' + path, import.meta.url)).size > 0);
  }
  const lender = new FaceCache(4, true);
  assert.deepEqual(await lender.lend(['b02', null]), [
    { near: 'assets/heads/women/close/b02.webp', relief: 'assets/heads/women/close/b02_n.jpg' }, null
  ]);
});

test('the softer scans receive more skin detail for the same player', () => {
  const detail = head => complexion({ first: 'Eden', name: 'Bakare', look: { head } }).detail;
  assert.ok(detail('k24') > detail('b02') && detail('b02') > detail('m02'));
});

test('short hairs along the forehead curve in both directions and respect a headband', () => {
  const pts = [[.016, 1.937, .085], [.025, 1.937, .085], [.019, 1.945, .085]]
    .map(p => ({ p, at: p, t: [0, 0, .001], n: [0, 0, 1], e: .002, k: 1, u: [.5, .7] }));
  for (const type of ['braids', 'swept']) {
    const grow = (band, wisps = 0) => strands(type, { pts, tris: [0, 1, 2] }, lots({ name: 'Bakare' }),
      { tone: () => [.03, .02, .01], count: 256, band, wisps });
    const { a, c } = grow(false);
    let down = 0, up = 0;
    for (let i = 0; i < a.length; i += 3) {
      const dy = c[i + 1] - a[i + 1];
      if (dy < -.003) down++;
      if (dy > .003) up++;
      assert.ok(c[i + 2] > .084 && c[i + 2] < .09);
    }
    assert.ok(down > 20 && up > 20, type);
    assert.deepEqual(grow(false).c, c);
    assert.equal(grow(true).a.length, 0);
    if (type === 'swept') {
      const loose = grow(false, 1);
      assert.deepEqual(loose.a, a);
      const reach = tips => Math.max(...a.map((root, i) => i % 3 === 1 ? root - tips[i] : 0));
      assert.ok(reach(loose.c) > reach(c) + .002);
      assert.equal(grow(true, 1).a.length, 0);
    }
  }
});

test('transparent hair tips leave the depth of the background intact', () => {
  for (const type of ['braids', 'swept', 'coil']) {
    const material = { depthTest: true, depthWrite: true };
    patchStrands(material, type, {});
    assert.ok(material.transparent && material.depthTest && !material.depthWrite, type);
  }
});

test('the shoulder caps and relaxed arms stay in proportion across builds', async () => {
  const { sizes } = await import('../tape.js');
  for (const p of TEAMS.flatMap(t => t.roster)) {
    const z = sizes(p), span = z.shoulderWide / p.s;
    assert.ok(span > 45 && span < 49, `${p.name}: ${span.toFixed(1)} cm at scale 1`);
    assert.ok(z.arm > 25 && z.arm < 38, `${p.name}: upper arm ${z.arm.toFixed(1)} cm round`);
  }
});

test('the shoulder rolls down from the neck and fades out before the jaw and elbow', () => {
  const x = [.075, .16, .235, .4];
  const p = Float32Array.from(x.flatMap(v => [v, 1.63, -.03]).concat([.05, 1.76, .02]));
  const before = p.slice(), normals = Int8Array.from(p, (_, i) => i % 3 === 1 ? 127 : 0);
  shoulders(p, normals);
  assert.ok(p[1] > p[4] && p[4] > p[7]);
  assert.deepEqual(p.slice(9), before.slice(9));
  for (let i = 0; i < p.length; i += 3)
    assert.ok(Math.abs(Math.hypot(...normals.slice(i, i + 3)) - 127) < 1);
});

test('the fitted scans share the expression mesh and leave the neck, scalp and eye joints fixed', () => {
  const f = data('faces'), { who, I, si } = data('women');
  const at = unpack(f.vid, ['uint16']), offsets = unpack(I, ['int8']);
  assert.deepEqual(who.slice().sort(), heads.slice().sort());
  assert.equal(at.length, f.n);
  assert.equal(offsets.length, f.n * 3 * heads.length);
  const fixed = [], cheek = [], pairs = [], seen = new Map();
  at.forEach((v, i) => {
    const [x, y, z] = P.subarray(3 * v, 3 * v + 3);
    const key = [x, y, z].map(x => Math.round(x * 2e4)).join();
    if (seen.has(key)) pairs.push([i, seen.get(key)]);
    seen.set(key, i);
    if (y < 1.72 || y > 1.95 || Math.hypot(Math.abs(x) - .0326, y - 1.8716, z - .108) < .014) fixed.push(i);
    if (y > 1.81 && y < 1.856 && z > .073 && Math.abs(x) > .03) cheek.push(i);
  });
  assert.ok(pairs.length > 200 && fixed.length > 500);
  const distinct = new Set();
  who.forEach((h, j) => {
    const d = offsets.subarray(j * f.n * 3, (j + 1) * f.n * 3);
    assert.ok(f.tones[h] && si[j] > 0 && si[j] * 127 < .025, h);
    for (const i of fixed) for (let k = 0; k < 3; k++) assert.equal(d[i * 3 + k], 0, h);
    for (const [a, b] of pairs) for (let k = 0; k < 3; k++)
      assert.ok(Math.abs(d[a * 3 + k] - d[b * 3 + k]) * si[j] < .0004, h);
    assert.ok(cheek.some(i => Math.abs(d[3 * i + 2]) * si[j] > .001), h);
    distinct.add(d.join());
  });
  assert.equal(distinct.size, heads.length);
});

test('the finished shirt clears the folded arms and meets the unaltered collar', () => {
  const groups = [], ix = read('idx'), N = read('nor');
  geo.meta.groups.reduce((a, n) => { groups.push([a, a + n]); return a + n; }, 0);
  const flesh = new Flesh(P, read('si'), read('sw'), ix, groups, game.bones, game.H);
  const fitted = P.slice();
  flesh.apply(fitted, N.slice(), {});
  const broad = { deep: .974, waist: .953, fat: -.105, barrel: 0 };
  let centre = 0, collar = 0;
  for (const v of new Set(ix.subarray(...groups[5]))) {
    const [x, y, z] = P.subarray(v * 3, v * 3 + 3), depth = fitted[3 * v + 2] - z;
    if (y > 1.35 && y < 1.50 && z > .11 && Math.abs(x) < .074) {
      assert.ok(Math.abs(depth - swell(broad, y)) < .004);
      centre++;
    }
    if (y > 1.613 && Math.abs(x) < .105) {
      assert.equal(depth, 0);
      collar++;
    }
  }
  assert.ok(centre > 5 && collar > 5);
  assert.ok(swell(broad, 1.44) > .03 && swell(broad, 1.20) === 0);
});

test('the legs continue above both raised hems and the shirt and shorts rise together', () => {
  const groups = [], ix = read('idx'), normals = read('nor');
  geo.meta.groups.reduce((a, n) => { groups.push([a, a + n]); return a + n; }, 0);
  const rest = P.slice();
  hem(rest, normals, ix, groups[6]);
  const flesh = new Flesh(rest, read('si'), read('sw'), ix, groups, game.bones, game.H);
  const pos = rest.slice();
  flesh.apply(pos, normals, {});
  const sites = g => [...new Set(ix.subarray(...groups[g]))];
  const height = v => pos[v * 3 + 1];
  for (const side of [-1, 1]) {
    const top = sites(1).filter(v => side * rest[v*3] > 0 && rest[v*3+1] > .74 && rest[v*3+1] < .80);
    const cuff = sites(6).filter(v => side * rest[v*3] > 0 && rest[v*3+1] < .78);
    assert.ok(top.length && cuff.length);
    assert.ok(Math.min(...top.map(height)) > .81);
    assert.ok(Math.min(...cuff.map(height)) > .69);
  }
  for (const group of [5, 6]) {
    const band = sites(group).filter(v => rest[v*3+1] > 1.09 && rest[v*3+1] < 1.14);
    assert.ok(band.length > 0);
    for (const v of band) assert.ok(Math.abs(height(v) - rest[v*3+1] - .026) < .002);
  }
});

test('switching phone portraits releases the previous high-resolution maps immediately', async () => {
  const closeUp = new FaceCache(1, true), disposed = [];
  closeUp.fetch = async k => Object.fromEntries(['map', 'near', 'relief'].map(slot => [
    slot, { dispose() { disposed.push([k, slot]); } }
  ]));
  const G = {}, studio = new Portraits({ G, squad: { closeUp } });
  studio.G = G;
  const [first, second] = TEAMS[0].roster;
  const taken = [];
  studio.take = ({ p }) => taken.push(p);
  for (const player of [first, second]) {
    studio.get(player, TEAMS[0], { wanted: () => true });
    studio.step();
    await new Promise(resolve => setImmediate(resolve));
    studio.step();
    assert.ok(closeUp.ready(player.look.head));
    assert.equal(closeUp.map.size, 1);
  }
  assert.deepEqual(taken, [first, second]);
  assert.deepEqual(disposed, ['map', 'near', 'relief'].map(slot => [first.look.head, slot]));
});
