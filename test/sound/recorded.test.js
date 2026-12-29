// The recordings: that every file is there and credited, how they are got ready, and what happens when they don't come.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dice } from '../../src/math.js';
import { Bank, SOUNDS } from '../../src/sound/bank.js';
import { RECORDED, fetchRecorded, fileOf, ready, round, trim } from '../../src/sound/recorded.js';
import { RATE, blank, loudness, noise, peak } from '../../src/sound/wave.js';
import { CUTS } from '../../scripts/sounds.js';

const root = new URL('../../', import.meta.url), all = Object.entries(RECORDED).flatMap(([n, [count]]) => Array.from({ length: count }, (_, i) => fileOf(n, i)));

describe('the recordings', () => {
  test('are all there, with none left over', () => { assert.deepEqual(readdirSync(new URL('assets/sounds/', root)).map(f => 'assets/sounds/' + f).sort(), [...all].sort()); for (const f of all) assert.ok(readFileSync(new URL(f, root)).length > 500, f); });
  test('stand in for sounds the game has, as many as the script cuts', () => { for (const n in RECORDED) { assert.ok(SOUNDS[n], n); assert.equal(CUTS[n].length, RECORDED[n][0], n); } assert.deepEqual(Object.keys(CUTS).sort(), Object.keys(RECORDED).sort()); });
  test('are credited, each of them', () => { const words = readFileSync(new URL('credits.txt', root), 'utf8'); for (const v of Object.values(CUTS).flat()) for (const [id] of Array.isArray(v[0]) ? v : [v]) assert.ok(words.includes(`${id}`), `${id}`); });
});

describe('getting them ready', () => {
  test('takes off the silence at the beginning, on both sides alike', () => { const l = blank(.5), r = blank(.5); for (let i = .1 * RATE; i < l.length; i++) { l[i] = Math.sin(i * .2) * .5; r[i] = l[i] / 2; } const [a, b] = trim([l, r]); assert.equal(a.length, b.length); assert.ok(Math.abs(a.length / RATE - .4) < .004); assert.ok(Math.abs(a[0]) < .01, 'without a click'); });
  test('makes a stretch of noise go round, as loud at the seam as elsewhere', () => { const [x] = round([noise(3, dice(4))]); let most = 0; for (let i = 1; i < x.length; i++) most = Math.max(most, Math.abs(x[i] - x[i - 1])); assert.ok(Math.abs(x[0] - x.at(-1)) <= most); const at = t => loudness([x.slice(t * RATE, (t + .1) * RATE)]); assert.ok(at(.3) / at(1.5) > .85 && at(.3) / at(1.5) < 1.18); });
  test('sets how loud they are', () => { const [x] = ready('swish', [noise(.3, dice(5))]); assert.ok(Math.abs(loudness([x]) / RECORDED.swish[1] - 1) < .15); assert.ok(peak([x]) < .96); });
});

describe('the bank', () => {
  const some = () => new Bank(['tick', 'hands', 'swish'], ['hands', 'swish']);
  test('leaves out what is recorded, and has it once it has come', async () => { const b = some(); while (!b.work(1e3)); assert.deepEqual([b.ready.tick.length, b.ready.hands.length], [1, 0]); const asked = []; await fetchRecorded(b, async u => { asked.push(u); return u; }, async () => [noise(.2, dice(6))], ['hands', 'swish']); assert.equal(b.ready.hands.length, RECORDED.hands[0]); assert.ok(asked.includes('assets/sounds/swish-0.mp3')); assert.ok(b.done, 'and nothing is made up on top'); });
  test('makes up what doesn’t come, can’t be read or is silent, and only that', async () => { for (const [get, decode] of [[async u => { if (/hands/.test(u)) throw new Error('404'); return u; }, async () => [noise(.2, dice(6))]], [async u => u, async u => { if (/hands-3/.test(u)) throw new Error('broken'); return [noise(.2, dice(6))]; }], [async u => u, async u => [/hands/.test(u) ? blank(.2) : noise(.2, dice(6))]]]) { const b = some(); await fetchRecorded(b, get, decode, ['hands', 'swish']); assert.equal(b.ready.swish.length, RECORDED.swish[0]); assert.equal(b.ready.hands.length, 0); while (!b.work(1e3)); assert.equal(b.ready.hands.length, SOUNDS.hands.n); assert.equal(b.ready.swish.length, RECORDED.swish[0]); } });
});
