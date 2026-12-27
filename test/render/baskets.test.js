// The baskets as they are drawn: when what holds them up is left out of the picture.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import '../page.js';
const { Baskets } = await import('../../src/render/baskets.js');

// which of the two posts can be seen, the one at the +z end first
const posts = (z, aim, above) => { const boards = [[{ visible: true }], [{ visible: true }]]; Baskets.prototype.clearView.call({ boards }, { p: { z }, t: { z: aim }, above }); return boards.map(([o]) => o.visible); };

describe('the posts of the baskets', () => {
  test('stay where they are, wherever the camera is', () => { for (const z of [-20, -13, 0, 13, 20]) for (const aim of [-10, 0, 10]) assert.deepEqual(posts(z, aim, false), [true, true], `from ${z} to ${aim}`); });
  test('but from above, the one between the camera and the floor is left out', () => { assert.deepEqual(posts(-18, -10, true), [true, false]); assert.deepEqual(posts(18, 10, true), [false, true]); assert.deepEqual(posts(-6, 4, true), [true, true]); });
});
