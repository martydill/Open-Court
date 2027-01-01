import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../page.js';
import { shadowBands } from '../../src/render/floor-shadows.js';
const { Squad } = await import('../../src/render/squad.js');

// The floor shader intersects the metre strips at the point it shades.
function casters(bands, x, z) {
  const strip = v => Math.max(0, Math.min(31, Math.floor(v) + 16));
  return bands[strip(x)] & bands[32 + strip(z)];
}

test('the floor keeps all nearby shadows, including outstretched feet and overlapping players', () => {
  const bands = new Int32Array(64);
  const blobs = Array.from({ length: 34 }, () => ({ x: 0, z: 0 }));
  shadowBands(bands, blobs);
  assert.equal(casters(bands, 0, 0), (1 << 14) - 1);
  assert.equal(casters(bands, 5, 0), 0);
  assert.equal(casters(bands, 0, -5), 0);

  // Put each point in turn across a strip boundary, away from all the others.
  for (let m = 0; m < 14; m++) {
    const indices = m === 0 ? [0] : m <= 10 ? [2 * m - 1, 2 * m, 20 + m] : [20 + m];
    for (const i of indices) {
      for (const [x, z] of [[-4.49, 8.49], [6.49, -7.49], [-17, 20], [18, -21]]) {
        blobs[i] = { x, z };
        shadowBands(bands, blobs);
        for (const [dx, dz] of [[1.48, 0], [-1.48, 0], [0, 1.48], [0, -1.48], [1, -1]]) {
          assert.equal(casters(bands, x + dx, z + dz), 1 << m);
        }
      }
      blobs[i] = { x: 0, z: 0 };
    }
  }
});

test('heel shadows follow each ankle above the sole and use the same court offset as the toes', () => {
  const points = length => ({ value: Array.from({ length }, () => ({
    x: 0, y: -9, z: 99,
    set(x, y, z) { Object.assign(this, { x, y, z }); }, copy(p) { Object.assign(this, p); }
  })) });
  const court = { uBlob: points(34), uHeel: points(20), uBlobBands: { value: new Int32Array(64) }, uBlobFar: { value: [] } };
  const bones = { 'L Toe0': [-.2, 0, 3], 'R Toe0': [.2, 0, 3], 'L Foot': [-.2, .125, 2.85], 'R Foot': [.2, .25, 2.85], Pelvis: [0, 1, 3] };
  const rig = { s: 1.25, L: { H: { 'L Foot': [0, .1], 'R Foot': [0, .1] } }, bone(name, out) { Object.assign(out, bones[name]); } };
  const app = { stage: { court }, G: { p: [{ off: true }, { rig }] } };
  Squad.prototype.shade.call({ app, o: [], zc: -5, officials: { shade() {} } }, { visible: true, position: { x: 5, y: 1, z: 2 } }, false);
  const xyz = p => [p.x, p.y, p.z];
  assert.deepEqual(xyz(court.uHeel.value[2]), [-.2, 0, -2.15]);
  assert.deepEqual(xyz(court.uHeel.value[3]), [.2, .125, -2.15]);
  assert.deepEqual(xyz(court.uBlob.value[3]), [-.2, .05, -2]);
  assert.equal(casters(court.uBlobBands.value, -.2, -2), 1 << 2);
  assert.equal(casters(court.uBlobBands.value, 5, 2), 1);
  assert.equal(court.uBlobFar.value[1], (1.5 + .2) ** 2);
});

test('the floor shadow follows the displayed ball during replays and disappears with it', () => {
  const shadow = { copy(p) { Object.assign(this, p); }, set(x, y, z) { Object.assign(this, { x, y, z }); } };
  const bands = new Int32Array(64);
  const app = { stage: { court: { uBlob: { value: [shadow] }, uBlobBands: { value: bands }, uBlobFar: {}, uHeel: {} } } };
  const ball = { visible: true, position: { x: 2, y: .12, z: -3 } };
  const draw = () => Squad.prototype.shade.call({ app, zc: -5 }, ball, true);
  draw();
  assert.deepEqual([shadow.x, shadow.y, shadow.z], [2, .12, -3]);
  assert.equal(casters(bands, 2, -3), 1);
  ball.position.z = 1.8;
  draw();
  assert.equal(shadow.z, 1.8);
  assert.equal(casters(bands, 2, -3), 0);
  assert.equal(casters(bands, 2, 1.8), 1);
  ball.visible = false;
  draw();
  assert.ok(Math.abs(shadow.z) > 20);
  assert.equal(casters(bands, 2, 1.8), 0);
});
