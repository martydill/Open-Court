// The courts outside: that everything they are made of is there, and that the pieces they are built from fit together.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import '../page.js';
const { NEEDS } = await import('../../src/venue/practice/open/stock.js'), { PLACES } = await import('../../src/venue/practice/places.js'), { sandAt, SHORE } = await import('../../src/venue/practice/open/shore.js'), { turnOf } = await import('../../src/venue/practice/open/heavens.js');
const DIR = 'assets/outside/', things = JSON.parse(readFileSync(DIR + 'things.json')), trees = JSON.parse(readFileSync(DIR + 'trees.json')), needed = n => [`sky_${n.sky}`, ...n.leaves.map(l => `leaf_${l}`), ...[...n.surfaces, ...n.things].flatMap(t => [t, t + '_n'])].map(f => f + '.webp');

describe('what the places are made of', () => {
  test('every place outside, and no other, says what it needs', () => assert.deepEqual(Object.keys(NEEDS).sort(), PLACES.filter(p => p.open).map(p => p.id).sort()));
  test('all of it is there, and nothing is left over', () => { const all = new Set(Object.values(NEEDS).flatMap(needed)); assert.deepEqual(readdirSync(DIR).filter(f => f.endsWith('.webp')).sort(), [...all].sort()); assert.deepEqual(Object.keys(things).sort(), [...new Set(Object.values(NEEDS).flatMap(n => n.things))].sort()); });
  test('a place asks for all the things it puts down', () => { for (const id in NEEDS) { const s = readFileSync(`src/venue/practice/${id}.js`, 'utf8'), put = [...s.matchAll(/(?:\bt\(|put\(site, light, S, )'(\w+)'/g)].map(m => m[1]); assert.ok(put.length > 5); assert.deepEqual([...new Set(put)].sort(), [...NEEDS[id].things].sort(), id); } });
  test('the trees have wood and leaves', () => { for (const k in trees) assert.ok(JSON.stringify(trees[k]).length > 1000, k); });
});
describe('the light', () => {
  test('one can see far enough outside, and the sun stands above the ground', () => { for (const p of PLACES.filter(p => p.open)) { assert.ok(p.far > 400, p.id); assert.ok(p.key[3] > 0, p.id); } });
  test('the sky is turned with the sun', () => { const at = a => ({ x: Math.sin(a), z: -Math.cos(a) }); for (const sky of ['day', 'sunset', 'night']) assert.ok(Math.abs(turnOf(at(.5), sky) - turnOf(at(1.5), sky) - 1 / (2 * Math.PI)) < 1e-9); });
});
test('the sand is flat round the court, and lies under the sea where that begins', () => { for (let x = -13; x <= 13; x += 1) for (let z = -20; z <= 20; z += 2) assert.ok(Math.abs(sandAt(x, z)) < .06, `${x}, ${z}`); assert.ok(sandAt(0, SHORE + 3) < -.4); assert.ok(sandAt(40, 0) > .5, 'and there are dunes beside it'); });
