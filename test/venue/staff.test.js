// The people who work round the floor: the staff on and behind the benches, and what they and the referees wear.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../page.js';
import { lib } from '../helpers.js';
import { unpack } from '../../src/animation/anim.js';
import { Reserve, POSTURES } from '../../src/animation/reserve.js';
const { behindBench, HELPERS } = await import('../../src/venue/courtside.js'), { CHAIRS } = await import('../../src/venue/chairs.js'), { CREW, STAFF } = await import('../../src/venue/fans.js'), { LOOKS, MODEL, rollUp } = await import('../../src/characters/uniform.js');

describe('the first row', () => {
  test('behind each bench it is the staff of that club, with a few security men', () => { for (const [z, polo] of [[7, STAFF[0]], [-7, STAFF[1]]]) { const row = Array.from({ length: 12 }, (_, j) => behindBench(11.5, z, j)); assert.ok(row.filter(t => t === polo).length > 6 && row.includes(CREW)); assert.ok(row.every(t => t === polo || t === CREW)); } });
  test('everywhere else it is the public', () => { for (const [x, z] of [[-11.5, 7], [11.5, 0], [11.5, 14], [0, 18]]) assert.equal(behindBench(x, z, 1), 0); });
});
test('on a phone the light figures leave the chairs of the assistant and the players alone', () => { for (const i of HELPERS) assert.ok(i < CHAIRS && ![0, 2, 3, 4, 6].includes(i)); });
test('a trainer sits as he likes, but never over the coach’s notes', () => { const m = new Reserve(0, 'staff'), seen = new Set(); for (let i = 0; i < 200; i++) { m.choose(true); seen.add(m.post); } assert.deepEqual([...seen].sort(), [...POSTURES.staff].sort()); assert.ok(!seen.has('notes')); });

describe('work clothes', () => {
  test('every face there can be is a picture we have', () => { for (const [head] of LOOKS) assert.ok(readFileSync(`assets/coaches/${head ? 'heads/' + head : MODEL + '/head'}.jpg`).length); });
  test('the sleeves end above the elbow: below it he is as thin as an arm, and nothing else has moved', () => {
    const J = JSON.parse(readFileSync(`assets/coaches/${MODEL}/model.json`)), core = lib().core, get = (k, t) => unpack(J[k], [t]), P = Float32Array.from(get('pos', 'uint16'), v => J.pm[0] + v / 65535 * J.pm[1]), U = Float32Array.from(get('uv', 'uint16'), v => J.um[0] + v / 65535 * J.um[1]), si = get('si', 'uint8'), sw = get('sw', 'uint8'), on = i => { let k = i * 4; for (let j = k; j < i * 4 + 4; j++) if (sw[j] > sw[k]) k = j; return core[si[k]]; }, was = P.slice(); rollUp(P, U, J.H, on);
    let moved = 0; for (let i = 0; i < P.length / 3; i++) { const d = Math.hypot(P[i * 3] - was[i * 3], P[i * 3 + 1] - was[i * 3 + 1], P[i * 3 + 2] - was[i * 3 + 2]); if (d < 1e-6) continue; moved++; assert.ok(d < .09, `${d}`); assert.match(on(i), /Arm|Forearm|Hand/); assert.ok(Math.abs(was[i * 3]) > .3); } assert.ok(moved > 60, `${moved}`);
  });
});
