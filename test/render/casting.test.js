// Shadows and the front rows drawn in fewer goes: that nothing is lost, and that everything is put back.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import '../page.js';
const { castTogether, joined } = await import('../../src/render/casting.js'), { Figures } = await import('../../src/venue/fans.js');

describe('the parts of a man in his shadow', () => {
  const look = (side, more) => ({ side, visible: true, ...more }), row = (...n) => { let at = 0; return n.map((count, materialIndex) => { const start = at; at += count; return { start, count, materialIndex }; }); }, spans = l => l.map(g => [g.start, g.count]);
  test('are one where they lie together and show the same side', () => { assert.deepEqual(spans(joined(row(3, 6, 9, 12), [look(0), look(0), look(2), look(2)])), [[0, 9], [9, 21]]); });
  test('leave out what isn’t shown, and nothing else', () => { assert.deepEqual(spans(joined(row(3, 6, 9), [look(2), look(2, { visible: false }), look(2)])), [[0, 3], [9, 9]]); });
  test('stay apart when there are holes in the picture, or a gap in the list', () => { assert.deepEqual(spans(joined(row(3, 6), [look(2), look(2, { alphaTest: .4 })])), [[0, 3], [3, 6]]); assert.deepEqual(spans(joined([{ start: 0, count: 3, materialIndex: 0 }, { start: 6, count: 3, materialIndex: 0 }], [look(2)])), [[0, 3], [6, 3]]); });
  test('are only joined while shadows are drawn', () => {
    const groups = row(3, 6), man = { visible: true, geometry: { groups }, material: [look(0), look(0)] }, away = { visible: false, geometry: { groups }, material: man.material }; let seen = null, n = 0; const lamps = { needsUpdate: true, render() { n++; seen = [man, away].map(o => o.geometry.groups.length); } };
    castTogether({ shadowMap: lamps }, () => [man, away]); lamps.render(); assert.deepEqual(seen, [1, 2]); assert.equal(man.geometry.groups, groups); assert.deepEqual(groups, row(3, 6)); lamps.needsUpdate = false; lamps.render(); assert.deepEqual(seen, [2, 2]); assert.equal(n, 2);
  });
});

describe('the people in the front rows', () => {
  // three stretches of 2, 1 and 3 people, each of whom has a number for every place
  const crowd = () => { const sizes = { iP: 4, iA: 4, iT: 4, iB: 4 }, attributes = Object.fromEntries(Object.entries(sizes).map(([k, z]) => [k, { array: Float32Array.from({ length: 6 * z }, (_, i) => Math.floor(i / z)) }])), all = [{ mesh: { visible: true, geometry: { attributes, instanceCount: 6 } }, whole: Object.values(attributes).map(a => a.array.slice()), list: [[0, 2], [2, 1], [3, 3]].map(([from, n], room) => ({ from, n, room, on: true })) }]; return { all, look: Figures.prototype.look, who: () => Object.entries(sizes).map(([k, z]) => Array.from({ length: all[0].mesh.geometry.instanceCount }, (_, i) => attributes[k].array[i * z + z - 1])) }; };
  const sees = (...l) => ({ intersectsSphere: k => l.includes(k) });
  test('are the ones in the picture, whole and in their order', () => { const c = crowd(); for (const [see, want] of [[[0, 2], [0, 1, 3, 4, 5]], [[1], [2]], [[0, 1, 2], [0, 1, 2, 3, 4, 5]]]) { c.look(sees(...see)); for (const l of c.who()) assert.deepEqual(l, want); } });
  test('are handed over only when that changes', () => { const c = crowd(), a = c.all[0].mesh.geometry.attributes.iP; c.look(sees(0, 1, 2)); assert.ok(!a.needsUpdate); c.look(sees(1)); assert.ok(a.needsUpdate); a.needsUpdate = false; c.look(sees(1)); assert.ok(!a.needsUpdate); });
  test('are not drawn when none of them is', () => { const c = crowd(); c.look(sees()); assert.equal(c.all[0].mesh.visible, false); c.look(sees(2)); assert.equal(c.all[0].mesh.visible, true); assert.deepEqual(c.who()[0], [3, 4, 5]); });
});

test('all six views of the empty building share one shadow update and restore the renderer', async () => {
  const { Stage } = await import('../../src/render/stage.js');
  const shadowMap = { autoUpdate: true, needsUpdate: false }, shafts = { visible: true };
  const stage = Object.assign(Object.create(Stage.prototype), {
    scene: { environment: 'light' }, court: { uReflOn: { value: 1 } }, zc: 0,
    arena: { shafts }, baskets: { meshes: [] }, actors: () => [], renderer: { shadowMap },
    pmrem: { fromScene() {
      let updates = 0;
      for (let i = 0; i < 6; i++) {
        if (shadowMap.autoUpdate || shadowMap.needsUpdate) updates++;
        shadowMap.needsUpdate = false;
      }
      return updates;
    } }
  });
  assert.equal(stage.capture(4), 1);
  assert.deepEqual(shadowMap, { autoUpdate: true, needsUpdate: false });
  shadowMap.autoUpdate = false;
  assert.equal(stage.capture(5), 0);
  stage.pmrem.fromScene = () => { throw new Error('capture failed'); };
  assert.throws(() => stage.capture(4), /capture failed/);
  assert.equal(stage.scene.environment, 'light');
  assert.equal(shafts.visible, true);
  assert.equal(stage.court.uReflOn.value, 1);
  assert.deepEqual(shadowMap, { autoUpdate: false, needsUpdate: false });
});
