import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../page.js';
const { Squad } = await import('../../src/render/squad.js');

test('heel shadows follow each ankle above the sole and use the same court offset as the toes', () => {
  const points = length => ({ value: Array.from({ length }, () => ({
    set(x, y, z) { Object.assign(this, { x, y, z }); }, copy(p) { Object.assign(this, p); }
  })) });
  const court = { uBlob: points(34), uHeel: points(20), uBlobFar: { value: [] } };
  const bones = { 'L Toe0': [-.2, 0, 3], 'R Toe0': [.2, 0, 3], 'L Foot': [-.2, .125, 2.85], 'R Foot': [.2, .25, 2.85], Pelvis: [0, 1, 3] };
  const rig = { s: 1.25, L: { H: { 'L Foot': [0, .1], 'R Foot': [0, .1] } }, bone(name, out) { Object.assign(out, bones[name]); } };
  const app = { stage: { court }, G: { p: [{ off: true }, { rig }] } };
  Squad.prototype.shade.call({ app, o: [], zc: -5, officials: { shade() {} } }, { position: {} });
  const xyz = p => [p.x, p.y, p.z];
  assert.deepEqual(xyz(court.uHeel.value[2]), [-.2, 0, -2.15]);
  assert.deepEqual(xyz(court.uHeel.value[3]), [.2, .125, -2.15]);
  assert.deepEqual(xyz(court.uBlob.value[3]), [-.2, .05, -2]);
});
