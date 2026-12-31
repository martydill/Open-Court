import './page.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { TEAMS } from '../src/game/league.js';
import { likeness, refinement } from '../src/characters/likeness.js';
import { bones } from '../src/characters/bones.js';
import { bearing } from '../src/characters/bearing.js';
import { barber } from '../src/characters/barber.js';
import { complexion, iris, paint } from '../src/characters/complexion.js';
const { grooming, stubble } = await import('../src/characters/stubble.js');
const { Portraits } = await import('../src/render/portraits.js');
const men = TEAMS.flatMap(t => t.roster), portraits = men.filter(likeness);

test('a sculpt follows its player through a rename and trade and stays off other heads', () => {
  assert.deepEqual(portraits.map(p => p.name).sort(), ['Ashby', 'Calder', 'Lucero', 'Marchand', 'Voss']);
  const face = p => [bones(p), bearing(p), barber(p), complexion(p), iris(p, false), paint(p, false)];
  for (const player of portraits) {
    const edited = { ...player, key: '23-1', first: 'Leon', name: 'Young', look: { ...player.look, who: [player.first, player.name] } };
    assert.equal(likeness(edited), likeness(player));
    assert.deepEqual(face(edited), face(player));
    const other = men.find(p => !likeness(p) && p.look.head === player.look.head);
    assert.ok(other && !likeness(other));
    assert.notDeepEqual(bones(other).contour, bones(player).contour);
    edited.look.head = 'O2';
    assert.ok(!likeness(edited));
    assert.notDeepEqual(bones(edited).chin, bones(player).chin);
  }
});

test('a small refinement follows the original player and applies only to the intended head', () => {
  const adjusted = men.filter(refinement);
  assert.equal(adjusted.length, 58);
  for (const p of adjusted) {
    assert.equal(likeness(p), null);
    const look = { ...p.look, who: [p.first, p.name] };
    const traded = { ...p, key: '12-3', first: 'Leo', name: 'Young', look };
    const edit = refinement(p);
    assert.equal(refinement(traded), edit);
    assert.equal(refinement({ ...traded, look: { ...look, head: 'hero' } }), null);
    const check = (actual, expected) => {
      for (const [key, value] of Object.entries(expected || {})) assert.deepEqual(actual[key], value, p.name + ' ' + key);
    };
    const shape = bones(traded), expression = bearing(traded);
    for (const part in edit.bones) check(shape[part], edit.bones[part]);
    check(expression.mouth, edit.mouth);
    if (edit.lid !== undefined) assert.equal(expression.lid, edit.lid);
    check(paint(traded, false), edit.paint);
    if (edit.fade) check(barber(traded), edit.fade);
    if (edit.comb) assert.equal(look.hair[0], 'crop');
  }
});

test('an alert expression leaves some upper lid over the iris at rest', () => {
  const alert = men.map(bearing).filter(b => b.look === 'keen');
  assert.ok(alert.length > 0);
  for (const { lid, rest } of alert) {
    assert.ok(lid >= .07 && lid <= .21);
    assert.ok(rest.every(side => side.brow > 0 && side.brow < .8));
  }
});

test('the two portraits on k19 keep separate sculpts and grooming', () => {
  const [simon, tobin] = ['Lucero', 'Ashby'].map(name => portraits.find(p => p.name === name));
  for (const p of [simon, tobin]) {
    assert.equal(p.look.head, 'k19');
    assert.deepEqual(grooming(p).paint.beard, paint(p, true).beard);
  }
  assert.ok(bones(simon).chin.down < bones(tobin).chin.down);
  assert.notDeepEqual(iris(simon, true).color, iris(tobin, true).color);
  assert.notDeepEqual(simon.look.hair[2], tobin.look.hair[2]);
  assert.ok(grooming(simon).hair.density > 0);
  assert.equal(grooming(tobin).hair.density, 0);
});

test('a trade, rename and birthdays preserve individual features', () => {
  const features = p => {
    const { nose, contour, ears, brow, odd } = bones(p), { mouth } = bearing(p);
    return [nose.round, nose.flare, nose.turn, contour.depth, ears.tilt, ears.lobe,
      brow.arch, odd.brow, odd.cheek, mouth.bow, mouth.tilt, mouth.shift];
  };
  for (const p of men.filter(p => !likeness(p))) {
    const original = features({ ...p, age: 21 });
    assert.ok(original.every(Number.isFinite), p.name);
    const look = { ...p.look, who: [p.first, p.name] };
    assert.deepEqual(features({ ...p, look, key: 'L-37', first: 'Leo', name: 'Young', num: '44', age: 35 }), original, p.name);
  }
});

test('a birthday gets a fresh portrait even with the same shirt and club', () => {
  const photos = new Portraits({}), player = { ...men[3], id: 3, age: 24 };
  assert.equal(photos.get(player, TEAMS[0]), null);
  photos.done.set(photos.queue[0].key, 'age24');
  assert.equal(photos.get(player, TEAMS[0]), 'age24');
  assert.equal(photos.get({ ...player, age: 25 }, TEAMS[0]), null);
});

test('each short hair sits on its own patch of skin and clears the lips', () => {
  const { geo } = JSON.parse(readFileSync(new URL('../assets/data/game.json', import.meta.url)));
  const bytes = k => Uint8Array.from(Buffer.from(geo.data[k], 'base64')).buffer;
  const read = k => Float32Array.from(new Uint16Array(bytes(k)), n => geo.meta[k][0] + n / 65535 * geo.meta[k][1]);
  const P = read('pos'), uv = read('uv'), N = new Int8Array(bytes('nor')), ix = new Uint16Array(bytes('idx'), 0, geo.meta.groups[0]);
  for (const player of men) {
    const groom = grooming(player);
    const { root, dir, tri, bary } = stubble(player, P, N, uv, ix, groom);
    let beard = 0, left = 0, right = 0;
    for (let i = 0; i < root.length; i += 3) {
      const at = (m, stride, q) => [i, i + 1, i + 2].reduce((t, k) => t + bary[k] * m[tri[k] * stride + q], 0);
      for (let q = 0; q < 3; q++) {
        assert.ok(bary[i + q] >= 0 && bary[i + q] <= 1);
        assert.equal(root[i + q], at(P, 3, q));
      }
      const length = Math.hypot(dir[i], dir[i + 1], dir[i + 2]);
      const x = at(uv, 2, 0) * 2 - 1, y = at(uv, 2, 1) * 2 - 928 / 1024;
      if (y > .55) {
        assert.ok(y > .561 && y < .62 && Math.abs(x) < .22);
        assert.ok(length > .0016 && length < .004);
        if (x < 0) left++;
        else right++;
      } else {
        assert.ok(Math.hypot(x / .112, (y - .285) / (y > .285 ? .031 : .040)) > 1);
        assert.ok(length > .00045 && length < .0023);
        beard++;
      }
    }
    if (!groom.hair.density) assert.equal(beard, 0);
    else assert.ok(beard > (likeness(player) ? 1500 : 0) && beard < 6000, player.name);
    if (groom.hair.arch) assert.ok(left > 150 && right > 150, player.name);
  }
});
