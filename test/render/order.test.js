import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { FAR, FLOOR, SKY, byCost, early, extent, kind, recede } from '../../src/render/order.js';

describe('what is drawn first', () => {
  let n = 0; const item = (material, renderOrder = 0, z = 0) => ({ id: n++, groupOrder: 0, renderOrder, z, material: { userData: {}, ...material } });
  test('people, then the floor, then the building, whichever material was made first', () => {
    const wall = item({ id: 1 }, FAR), floor = item({ id: 2 }, FLOOR), man = item({ id: 3 }); assert.deepEqual([wall, floor, man].sort(byCost), [man, floor, wall]);
  });
  test('cloth before the skin under it', () => { const skin = item({ id: 1 }), shirt = item({ id: 2 }); early(shirt.material); assert.deepEqual([skin, shirt].sort(byCost), [shirt, skin]); });
  test('one material at a time, and the nearest thing first within it', () => { const a = item({ id: 1 }, 0, 9), b = item({ id: 2 }, 0, 1), c = item({ id: 1 }, 0, 3); assert.deepEqual([a, b, c].sort(byCost), [c, a, b]); });
  test('people by kind, whoever they belong to, and before anything else', () => {
    const man = i => ['skin', 'head', 'hair', 'shoe'].map((k, j) => ({ ...item({ id: i * 10 + j }), k })), wall = { ...item({ id: 0 }), k: 'wall' }, list = [wall, ...man(1), ...man(2)]; for (const o of list) if (o !== wall) kind(o.material, o.k);
    assert.deepEqual(list.sort(byCost).map(o => o.k), ['head', 'head', 'skin', 'skin', 'shoe', 'shoe', 'hair', 'hair', 'wall']);
  });
  test('only solid things that shine by themselves are sent to the back', () => {
    const lit = { material: { isMeshStandardMaterial: true } }, glass = { material: { transparent: true } }, wall = { material: {} }, bare = {}; recede({ traverse: f => [lit, glass, wall, bare].forEach(f) });
    assert.deepEqual([lit, glass, wall, bare].map(o => o.renderOrder), [undefined, undefined, FAR, undefined]);
  });
  test('outside the houses go there too, and the sky behind them', () => {
    const house = { material: { isMeshStandardMaterial: true } }, haze = { material: { transparent: true } }, sky = { material: {}, renderOrder: SKY }; recede({ traverse: f => [house, haze, sky].forEach(f) }, true); assert.deepEqual([house, haze, sky].map(o => o.renderOrder), [FAR, undefined, SKY]);
  });
});

describe('how much of the picture the floor takes up', () => {
  // a camera at height 1 that looks along -z, a right angle wide: columns of its projection times its place
  const m = { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, -1, 0, -1, 0, 0] }, near = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-6, `${a} is not ${b}`));
  test('its corners, when all of it is ahead', () => { near(extent(m, [-1, 1], [-4, -2]), [.25, .25, .75, .375]); });
  test('nothing when it is behind the camera or off to the side', () => { assert.equal(extent(m, [-1, 1], [2, 4]), null); assert.equal(extent(m, [50, 60], [-4, -2]), null); });
  test('out to the edge of the picture when it runs under the camera', () => { near(extent(m, [-1, 1], [-4, 2]), [0, 0, 1, .375]); });
});
