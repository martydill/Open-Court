// A league's dice: they carry on where a saved league left off, and are fair.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Dice } from '../../src/league/dice.js';
const N = 20000, many = (f, n = N) => Array.from({ length: n }, f), mean = l => l.reduce((a, b) => a + b, 0) / l.length, near = (a, b, e) => assert.ok(Math.abs(a - b) < e, `${a} is not near ${b}`);

test('a league that was saved goes on with the same rolls', () => { const s = { rng: 7 }, a = new Dice(s); many(() => a.next(), 50); const b = new Dice(JSON.parse(JSON.stringify(s))); assert.deepEqual(many(() => a.next(), 50), many(() => b.next(), 50)); });
test('whole numbers and ranges stay inside, and every one comes up', () => { const d = new Dice({ rng: 1 }), l = many(() => d.int(6)); assert.deepEqual([...new Set(l)].sort(), [0, 1, 2, 3, 4, 5]); near(mean(l), 2.5, .05); const r = many(() => d.range(-2, 3)); assert.ok(Math.min(...r) >= -2 && Math.max(...r) < 3); near(mean(r), .5, .05); });
test('chances come true as often as they say', () => { const d = new Dice({ rng: 2 }); for (const p of [0, .1, .75, 1]) near(mean(many(() => +d.chance(p))), p, .015); });
test('the bell curve has its middle at 0 and a deviation of 1', () => { const d = new Dice({ rng: 3 }), l = many(() => d.norm()); near(mean(l), 0, .03); near(Math.sqrt(mean(l.map(x => x * x))), 1, .03); near(mean(l.map(x => +(Math.abs(x) < 1))), .683, .015); });
test('heavier ones are drawn more often, and those that weigh nothing never', () => { const d = new Dice({ rng: 4 }), l = many(() => d.weighted(['a', 'b', 'none', 'c'], x => ({ a: 1, b: 3, none: 0, c: 6 })[x])), share = x => l.filter(y => y === x).length / N; near(share('a'), .1, .01); near(share('b'), .3, .015); near(share('c'), .6, .015); assert.equal(share('none'), 0); });
test('shuffling loses nobody, and everybody can end up anywhere', () => { const d = new Dice({ rng: 5 }), at = [0, 0, 0, 0]; for (let i = 0; i < N; i++) { const l = d.shuffle(['x', 'b', 'c', 'd']); assert.equal(new Set(l).size, 4); at[l.indexOf('x')]++; } for (const n of at) near(n / N, .25, .015); });
