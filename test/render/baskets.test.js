// The baskets as they are drawn: when what holds them up is left out of the picture.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import '../page.js';
const { Baskets } = await import('../../src/render/baskets.js');

// which of the two posts can be seen, the one at the +z end first
const posts = (z, aim, above) => { const boards = [[{ visible: true, material: {} }], [{ visible: true, material: {} }]]; Baskets.prototype.clearView.call({ boards, ghosts: [[], []] }, { p: { z }, t: { z: aim }, above }); return boards.map(([o]) => o.visible); };

describe('the posts of the baskets', () => {
  test('stay where they are, wherever the camera is', () => { for (const z of [-20, -13, 0, 13, 20]) for (const aim of [-10, 0, 10]) assert.deepEqual(posts(z, aim, false), [true, true], `from ${z} to ${aim}`); });
  test('fade from behind, and only the one in front of the camera', () => {
    const look = (z, aim, thin, above) => { const boards = [], ghosts = []; for (const k of [0, 1]) { boards[k] = [{ visible: true, material: {} }]; ghosts[k] = [{ visible: false, material: {} }]; } Baskets.prototype.clearView.call({ boards, ghosts }, { p: { z }, t: { z: aim }, above, thin }); return [0, 1].map(k => [boards[k][0].visible, ghosts[k][0].visible, ghosts[k][0].material.opacity]); };
    const [near, far] = look(-18, -10, 1); assert.deepEqual(near.slice(0, 2), [true, false]); assert.deepEqual(far.slice(0, 2), [false, true]); assert.ok(far[2] > .1 && far[2] < .4); assert.ok(look(18, 10, .5)[0][2] > .5, 'little by little'); assert.deepEqual(look(-18, -10, 0)[1].slice(0, 2), [true, false]); assert.deepEqual(look(-18, -10, 1, true)[1].slice(0, 2), [false, false], 'from above it is gone altogether');
  });
  test('but from above, the one between the camera and the floor is left out', () => { assert.deepEqual(posts(-18, -10, true), [true, false]); assert.deepEqual(posts(18, 10, true), [false, true]); assert.deepEqual(posts(-6, 4, true), [true, true]); });
});
