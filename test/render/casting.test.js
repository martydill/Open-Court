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
  test('reused shadow groups follow changing visibility and are put back after an error', () => {
    const groups = row(3, 6, 9), geometry = { groups }, material = [look(0), look(0), look(0)];
    const man = { visible: true, geometry, material };
    let first;
    const lamps = { needsUpdate: true, render() {
      if (!first) {
        first = geometry.groups[0];
        assert.deepEqual(spans(geometry.groups), [[0, 18]]);
        throw new Error('draw failed');
      }
      assert.equal(geometry.groups[0], first);
      assert.deepEqual(spans(geometry.groups), [[0, 3], [9, 9]]);
    } };
    castTogether({ shadowMap: lamps }, () => [man, man]);
    assert.throws(() => lamps.render(), /draw failed/);
    assert.equal(geometry.groups, groups);
    material[1].visible = false;
    lamps.render();
    assert.equal(geometry.groups, groups);
    assert.deepEqual(groups, row(3, 6, 9));
  });
  test('are only joined while shadows are drawn', () => {
    const groups = row(3, 6), man = { visible: true, geometry: { groups }, material: [look(0), look(0)] }, away = { visible: false, geometry: { groups }, material: man.material }; let seen = null, n = 0; const lamps = { needsUpdate: true, render() { n++; seen = [man, away].map(o => o.geometry.groups.length); } };
    castTogether({ shadowMap: lamps }, () => [man, away]); lamps.render(); assert.deepEqual(seen, [1, 2]); assert.equal(man.geometry.groups, groups); assert.deepEqual(groups, row(3, 6)); lamps.needsUpdate = false; lamps.render(); assert.deepEqual(seen, [2, 2]); assert.equal(n, 2);
  });
});

describe('the people in the front rows', () => {
  const seats = [0, 1, 2, 3, 4, 5];
  const records = ids => ids.flatMap(i => Array.from({ length: 16 }, (_, j) => i * 100 + j));
  const crowd = (data = Float32Array.from(records(seats))) => {
    const mesh = { visible: true, geometry: { instanceCount: seats.length } }, buffer = { array: data.slice(), stride: 16, addUpdateRange(start, count) { this.range = [start, count]; } };
    const all = [{ mesh, rooms: seats, data, buffer, order: Int32Array.from(seats) }];
    return { all, mesh, buffer, look: Figures.prototype.look, visible: () => Array.from(buffer.array.slice(0, mesh.geometry.instanceCount * 16)) };
  };
  const sees = (...l) => ({ intersectsSphere: k => l.includes(k) });
  test('keep every attribute in seat order across pans and cuts', () => {
    const c = crowd();
    for (const ids of [[0, 1, 3, 4, 5], [2], [1, 3, 5], [0, 2, 4], seats]) {
      c.look(sees(...ids));
      assert.deepEqual(c.visible(), records(ids));
    }
  });
  test('only upload the span of changed seats', () => {
    const c = crowd();
    c.look(sees(0, 1, 3, 5));
    assert.deepEqual(c.buffer.range, [32, 32]);
    c.look(sees(0, 2, 3, 5));
    assert.deepEqual(c.buffer.range, [16, 16]);
  });
  test('changing just the count or holding the camera still costs no upload', () => {
    const c = crowd();
    c.look(sees(0, 1, 2));
    assert.ok(!c.buffer.needsUpdate);
    c.look(sees(1, 3, 4));
    assert.ok(c.buffer.needsUpdate);
    c.buffer.needsUpdate = false;
    for (const ids of [[1, 3, 4], [1], [], [1, 3, 4]]) {
      c.look(sees(...ids));
      assert.deepEqual(c.visible(), records(ids));
      assert.ok(!c.buffer.needsUpdate);
    }
  });
  test('disappear and return independently in the floor and the main view', () => {
    const data = Float32Array.from(records(seats)), main = crowd(data), mirror = crowd(data);
    main.look(sees(2, 4));
    mirror.look(sees());
    assert.equal(mirror.mesh.visible, false);
    mirror.look(sees(3, 4, 5));
    assert.equal(mirror.mesh.visible, true);
    assert.deepEqual(mirror.visible(), records([3, 4, 5]));
    assert.deepEqual(main.visible(), records([2, 4]));
    assert.deepEqual(Array.from(data), records(seats));
  });
});

test('the overhead rig and visible crowd buffers follow each arena camera', async () => {
  const { Stage } = await import('../../src/render/stage.js');
  const calls = [], group = { visible: true }, under = { visible: false };
  const stage = Object.assign(Object.create(Stage.prototype), {
    arena: {
      floor: { visible: true },
      showRig: f => calls.push(['rig', f]),
      showSeats: (f, main) => calls.push(['rows', f, main]),
      fans: { group: { visible: true }, look: f => calls.push(['stands', f]) },
      guests: { group, under, look: f => calls.push(['seats', f]), lookUnder: f => calls.push(['mirror', f]) }
    },
    m4: { multiplyMatrices: (p, v) => v }, frustum: { setFromProjectionMatrix: m => m }
  });
  stage.camera = { matrixWorldInverse: 'game' };
  const view = name => stage.see(name === 'game' ? stage.camera : { matrixWorldInverse: name });
  view('cube');
  stage.mirrored(() => view('floor'));
  view('game');
  stage.arena.fans.group.visible = group.visible = false;
  view('empty');
  stage.place = {};
  view('practice');
  assert.deepEqual(calls, [
    ['rig', 'cube'], ['rows', 'cube', false], ['stands', 'cube'], ['seats', 'cube'],
    ['rig', 'floor'], ['rows', 'floor', false], ['mirror', 'floor'],
    ['rig', 'game'], ['rows', 'game', true], ['stands', 'game'], ['seats', 'game'],
    ['rig', 'empty'], ['rows', 'empty', false]
  ]);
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

test('seat blocks stay in order through pans, cuts and a short last block', async () => {
  const { visibleRows } = await import('../../src/venue/rows.js');
  const blocks = [[1, 2], [3, 4], [5, 6], [7]].map((ids, box) => ({
    box, count: ids.length, parts: [ids, ids.flatMap(i => [i, -i])]
  }));
  const buffer = layout => ({
    ...layout, array: new Float32Array(14), uploads: [],
    addUpdateRange(start, length) { this.uploads.push([start, length]); },
    set needsUpdate(value) { this.dirty = value; }
  });
  const seats = buffer({ itemSize: 1 }), pairs = buffer({ stride: 2 });
  const order = new Int32Array(blocks.length).fill(-1);
  function check(visible, ids, range) {
    seats.uploads.length = pairs.uploads.length = 0;
    seats.dirty = pairs.dirty = false;
    const n = visibleRows(blocks, [seats, pairs], order, { intersectsBox: box => visible.includes(box) });
    assert.equal(n, ids.length);
    assert.deepEqual([...seats.array.slice(0, n)], ids);
    assert.deepEqual([...pairs.array.slice(0, n * 2)], ids.flatMap(i => [i, -i]));
    assert.equal(seats.dirty, !!range);
    assert.equal(pairs.dirty, !!range);
    if (range) {
      assert.deepEqual(seats.uploads, [range]);
      assert.deepEqual(pairs.uploads, [range.map(x => x * 2)]);
    }
  }
  check([0, 1, 3], [1, 2, 3, 4, 7], [0, 5]);
  check([0, 1], [1, 2, 3, 4]);
  check([], []);
  check([0, 1, 3], [1, 2, 3, 4, 7]);
  check([0, 2, 3], [1, 2, 5, 6, 7], [2, 2]);
  check([3], [7], [0, 1]);
  check([1, 2, 3], [3, 4, 5, 6, 7], [0, 2]);
});
