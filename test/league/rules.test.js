// The rule book, the calendar and the fixtures.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { CAP, DAYS, LOTTERY, limits, minimum, maximum, rookieScale, taxBill, takeBack, dateOf, opening, money, seasonName, fullDate } from '../../src/league/rules.js';
import { schedule } from '../../src/league/schedule.js';
import { Dice } from '../../src/league/dice.js';
import { TEAMS } from '../../src/game/league.js';

describe('money', () => {
  test('the lines come in order and grow with the cap', () => { const l = limits(CAP); assert.ok(l.floor < l.cap && l.cap < l.tax && l.tax < l.apron1 && l.apron1 < l.apron2); assert.equal(limits(CAP * 2).tax, Math.round(l.tax * 2)); });
  test('experience raises the minimum and the maximum', () => { for (let e = 1; e < 14; e++) { assert.ok(minimum(e, CAP) >= minimum(e - 1, CAP)); assert.ok(maximum(e, CAP) >= maximum(e - 1, CAP)); } assert.equal(maximum(10, CAP), Math.round(CAP * .35)); });
  test('earlier picks are paid more, and every year pays more than the last', () => { for (let n = 1; n < 30; n++) assert.ok(rookieScale(n, CAP)[0] > rookieScale(n + 1, CAP)[0]); const y = rookieScale(1, CAP); assert.equal(y.length, 4); assert.ok(y[0] < y[1] && y[1] < y[2] && y[2] < y[3]); });
  test('luxury tax starts at the line and gets steeper', () => { const { tax } = limits(CAP); assert.equal(taxBill(tax, CAP), 0); assert.equal(taxBill(tax + 1000, CAP), 1000); assert.ok(taxBill(tax + 20000, CAP) > 2 * taxBill(tax + 10000, CAP)); });
  test('small salaries may be matched with a bigger share than large ones', () => { assert.equal(takeBack(5000, CAP), 10250); assert.ok(takeBack(40000, CAP) / 40000 < takeBack(15000, CAP) / 15000); });
  test('is written in millions', () => { assert.equal(money(1500), '$1.5M'); assert.equal(money(-2500), '-$2.5M'); assert.equal(money(165000), '$165M'); assert.equal(money(1234000), '$1.23B'); });
  test('the lottery adds up to a thousand chances', () => { assert.equal(LOTTERY.reduce((a, b) => a + b), 1000); assert.equal(LOTTERY.length, 14); });
});
describe('the calendar', () => {
  test('opening night is a Tuesday in October', () => { for (let y = 2026; y < 2040; y++) { const d = new Date(opening(y)); assert.equal(d.getUTCDay(), 2); assert.equal(d.getUTCMonth(), 9); } });
  test('the year runs forward through its parts', () => { const at = (phase, day = 0, season = 2026) => dateOf({ season, phase, day }), l = [at('fa'), at('pre'), at('reg'), at('reg', DAYS), at('end'), at('draft'), at('opts'), at('fa', 0, 2027)]; for (let i = 1; i < l.length; i++) assert.ok(l[i] > l[i - 1]); });
  test('names', () => { assert.equal(seasonName(2029), '2029-30'); assert.equal(seasonName(2099), '2099-00'); assert.equal(fullDate(Date.UTC(2026, 11, 25)), 'Fri 25 Dec 2026'); });
});
describe('fixtures', () => {
  for (const seed of [1, 2, 3]) test(`82 games each, 41 at home, never two in a day (seed ${seed})`, () => {
    const l = schedule(2026, new Dice({ rng: seed })), home = Array(30).fill(0), all = Array(30).fill(0), pairs = new Map(); assert.equal(l.length, 1230); const seen = new Set(); for (const g of l) { home[g.h]++; all[g.h]++; all[g.a]++; for (const t of [g.h, g.a]) { const k = `${t}/${g.d}`; assert.ok(!seen.has(k), `club ${t} plays twice on day ${g.d}`); seen.add(k); } assert.ok(g.d >= 0 && g.d < DAYS); const k = [g.h, g.a].sort((a, b) => a - b).join(); pairs.set(k, (pairs.get(k) || 0) + 1); }
    assert.deepEqual(new Set(home), new Set([41])); assert.deepEqual(new Set(all), new Set([82])); assert.equal(pairs.size, 435); for (const [k, n] of pairs) { const [a, b] = k.split(',').map(i => TEAMS[i]); assert.ok(a.conf !== b.conf ? n === 2 : a.div === b.div ? n === 4 : n === 3 || n === 4, k); }
  });
});
