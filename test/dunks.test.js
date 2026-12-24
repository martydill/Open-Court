import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { DUNKS, curve, chooseDunk } from '../src/animation/dunks.js';
import { rolls } from './helpers.js';

describe('curve', () => {
  const K = [[0, 1, 10], [1, 3, 20], [2, 2, 40]];
  test('passes through its keys', () => { for (const k of K) { assert.equal(curve(K, k[0], 1), k[1]); assert.equal(curve(K, k[0], 2), k[2]); } });
  test('holds the end values outside the range', () => { assert.equal(curve(K, -5, 1), 1); assert.equal(curve(K, 9, 1), 2); });
  test('is continuous across a key', () => assert.ok(Math.abs(curve(K, 1 - 1e-6, 1) - curve(K, 1 + 1e-6, 1)) < 1e-4));
  test('eases halfway between two flat keys', () => assert.equal(curve([[0, 0], [1, 1]], .5, 1), .5));
});

describe('dunk choreography', () => {
  for (const [name, d] of Object.entries(DUNKS)) test(`${name} is well formed`, () => {
    for (const k of ['ball', 'lean', 'legs']) for (let i = 1; i < d[k].length; i++) assert.ok(d[k][i][0] > d[k][i - 1][0], `${k} keys out of order`);
    assert.ok(d.ball.at(-1)[0] < d.rel, 'the ball path must end before the release');
    assert.ok(d.rel < (d.land || 1.36)); if (d.spin) assert.ok(d.spin[0] < d.spin[1] && d.spin[1] < d.rel && Number.isInteger(d.spin[2]), 'he has to finish his turn before the release'); assert.match(d.say('Calder'), /Calder/);
  });
});

describe('chooseDunk', () => {
  const tally = o => { const c = {}; for (let i = 0; i < 1000; i++) { const k = chooseDunk(() => (i + .5) / 1000, { d: 3.5, free: 9, ...o }); c[k] = (c[k] || 0) + 1; } return c; };
  test('from a standstill there is only the power dunk', () => assert.equal(chooseDunk(() => { throw new Error('no roll needed'); }, { stand: true }), 'stand'));
  test('in traffic he keeps it simple', () => assert.deepEqual(Object.keys(tally({ free: 1 })).sort(), ['double', 'one', 'two']));
  test('with some room more comes out, but no windmill', () => { const c = tally({ free: 2 }); assert.ok(c.tomahawk && c.reverse && !c.windmill); });
  test('in the open everything is on, showpieces first', () => { const c = tally({ free: 2.2 }); assert.equal(Object.keys(c).length, 13); assert.ok(!c.glass); assert.ok(c.windmill > c.one); });
  test('close take-offs rule out the long ones', () => {
    const m = tally({ d: 2.5 }); assert.ok(!m.windmill && !m.cradle && !m.spin360 && !m.between && !m.mill360 && !m.statue); assert.ok(m.reverse && m.reverse1 && m.pump);
    const c = tally({ d: 2 }); assert.ok(!c.windmill && !c.reverse && !c.reverse1 && !c.pump && !c.double);
  });
  test('only a good leaper turns all the way round', () => { assert.ok(tally({ jmp: 80 }).spin360); assert.ok(!tally({ jmp: 70 }).spin360); assert.ok(tally({ jmp: 70 }).cradle); assert.ok(tally({ jmp: 90 }).mill360 && !tally({ jmp: 80 }).mill360); assert.ok(tally({ jmp: 80 }).between && !tally({ jmp: 76 }).between); });
  test('he only throws it off the glass all alone, from far enough out and not from the side', () => { const g = o => tally({ free: 5, d: 3.6, ...o }).glass; assert.ok(g({})); assert.ok(!g({ free: 3 })); assert.ok(!g({ d: 2.9 })); assert.ok(!g({ d: 4.6 })); assert.ok(!g({ side: 1.1 })); });
  test('a lob is never a choice of his own', () => { const c = { ...tally({}), ...tally({ free: 1 }), ...tally({ free: 1.8 }), ...tally({ big: true }) }; for (const k in c) assert.ok(!DUNKS[k].lob, k); });
  test('big men prefer two hands', () => { const a = tally({}), b = tally({ big: true }); assert.ok(b.two > a.two && b.windmill < a.windmill && b.reverse < a.reverse); });
  test('he rarely repeats the last one', () => { const a = tally({}), b = tally({ last: 'tomahawk' }); assert.ok(b.tomahawk < a.tomahawk * .15); });
  test('every pick is a dunk that exists', () => { for (const free of [1, 2, 5]) for (const d of [1.8, 2.5, 4]) for (const k in tally({ free, d })) assert.ok(DUNKS[k], k); });
  test('uses one roll', () => { const r = rolls([.1], NaN); assert.ok(DUNKS[chooseDunk(r, { free: 9, d: 3 })]); });
});
