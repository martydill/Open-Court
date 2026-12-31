// Load the women's roster with the same mode selection as a new page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './page.js';

globalThis.location = { search: '?mode=women' };
const { TEAMS, HEADS } = await import('../src/game/league.js');
const { bones } = await import('../src/characters/bones.js');
const { bend, skull } = await import('../src/characters/skull.js');
const { bearing } = await import('../src/characters/bearing.js');
const { faceWeight } = await import('../src/render/faceblend.js');
const players = TEAMS.flatMap(t => t.roster);

test('the face blend reaches both jaw corners and fades before the ears and neck', () => {
  // Whole-head UVs at the jaw, below the chin and on neighbouring islands.
  for (const side of [-1, 1]) {
    const weight = (x, y) => faceWeight(.5 + side * x, y);
    assert.ok(weight(.133, .460) > .95);
    assert.ok(weight(.175, .445) > .95);
    assert.ok(weight(0, .507) > .75);
    for (const [x, y] of [[.25, .34], [0, .559], [0, .12], [.24, .93], [.41, .90]]) {
      assert.equal(weight(x, y), 0);
    }
  }
});

test('the roster keeps individual features and relaxed lids across all heads', () => {
  assert.equal(players.length, 150);
  assert.deepEqual(new Set(players.map(p => p.look.head)), new Set(Object.values(HEADS).flat()));
  const seen = new Set();
  for (const p of players) {
    const face = bones(p), expression = bearing(p);
    assert.ok(expression.lid >= 0 && expression.lid < .4, p.name);
    const key = JSON.stringify([face, expression.mouth]);
    assert.ok(!seen.has(key), p.name);
    seen.add(key);
  }
});

test('the chin lifts smoothly into the jaw while the neck stays fixed', () => {
  for (const p of players) {
    const shape = bend(skull(p));
    const neck = [0, 1.721, .072];
    assert.deepEqual(shape(neck), neck);
    // Follow the front of the chin from below the jaw up to the lip.
    const chin = shape([0, 1.752, .110]), lip = shape([0, 1.803, .131]);
    assert.ok(lip[1] - chin[1] < .052, p.name);
    for (let y = 1.73; y < 1.80; y += .002) {
      const stretch = (shape([0, y + .001, .11])[1] - shape([0, y, .11])[1]) / .001;
      assert.ok(stretch > .5 && stretch < 2.2, p.name);
    }
  }
});
