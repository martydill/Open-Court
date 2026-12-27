// The owner: what he expects, how he takes a season, and the club's money.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { CAP } from '../../src/league/rules.js';
import { league, started, user } from './helpers.js';
import { rung } from '../../src/league/owner.js';
import { depth, founders } from '../../src/league/founders.js';
import { told } from '../../src/i18n.js';

describe('the goal', () => {
  const L = league(4), at = rank => { L.powerRank = () => rank; return L.owner.goal(); };
  test('is higher for a better club', () => { const rounds = [1, 3, 4, 8, 9, 15, 16, 21].map(n => at(n).round); assert.deepEqual(rounds, [3, 3, 2, 2, 1, 1, .5, .5]); });
  test('is the one the user was told of when he chose the club', () => { const M = league(3), d = founders().map(depth), rank = M.s.teams.map(t => 1 + d.filter(v => v > d[t.id]).length); for (const t of M.s.teams) assert.equal(rung(M.powerRank(t.id)), rung(rank[t.id]), `club ${t.id}`); });
  test('of a poor one is a number of wins it can reach', () => { L.hope = () => 26; const g = at(22); assert.equal(g.wins, 22); assert.match(told(g.text), /at least 22 games/); assert.equal(g.round, 0); L.hope = () => 16; assert.equal(at(30).wins, 18, 'but never fewer than 18'); });
});

// the end of a season: how far the user's club got, its wins and what was hoped for, and the profit
function end({ goal = { text: 'Make the playoffs', round: 1, wins: 0 }, got = 1, cup = 0, w = 41, hope = 41, profit = 0, trust = 50 } = {}) { const L = league(4), t = L.mine; Object.assign(t, { w, l: 82 - w, hope }); Object.assign(L.s, { goal, trust }); L.playoffs.reached = () => got; L.cup.reached = () => cup; const { finances } = L.owner; L.owner.finances = u => ({ ...finances.call(L.owner, u), profit }); const r = L.owner.review(); return { ...r, L, said: r.lines.map(l => told(l[0])), change: r.now - r.was }; }
describe('his verdict', () => {
  test('is about the goal first', () => { const a = end(), b = end({ got: .5 }); assert.equal(a.met, true); assert.ok(a.change > 0); assert.deepEqual(a.said, ['Goal met: make the playoffs']); assert.equal(b.met, false); assert.ok(b.change < 0); assert.deepEqual(b.said, ['Goal missed: make the playoffs']); });
  test('a goal in wins is judged by wins, however far the club got', () => { const goal = { text: 'Win at least 25 games', round: 0, wins: 25 }; assert.equal(end({ goal, w: 25, hope: 28 }).met, true); assert.equal(end({ goal, w: 24, hope: 28, got: 2 }).met, false); });
  test('titles please him most', () => { const l = [end({ got: 1 }), end({ got: 4 }), end({ got: 5 })].map(r => r.change); assert.ok(l[0] < l[1] && l[1] < l[2]); assert.ok(end({ cup: 5 }).change > end({ cup: 4 }).change); assert.ok(end({ cup: 4 }).change > end({ cup: 3 }).change); });
  test('so do more wins than anybody expected, and a profit; the opposite costs', () => { const usual = end().change; assert.ok(end({ w: 47 }).change > usual); assert.equal(end({ w: 46 }).change, usual); assert.ok(end({ w: 33 }).change < usual); assert.equal(end({ w: 34 }).change, usual); assert.ok(end({ profit: 60001 }).change > usual); assert.ok(end({ profit: -40001 }).change < usual); });
  test('what he says adds up to what it does to his trust, from 0 to 100', () => { const r = end({ got: 4, w: 60, profit: 1e5 }); assert.equal(r.change, r.lines.reduce((a, l) => a + l[1], 0)); assert.equal(end({ got: 5, trust: 95 }).now, 100); assert.equal(end({ got: 0, trust: 5 }).now, 0); });
  test('too little trust and the user is let go', () => { assert.equal(end({ got: 0, trust: 30 }).L.s.fired, true); assert.equal(end({ got: 0, trust: 31 }).L.s.fired, false); });
  test('whoever is let go hears from poor clubs, never from his old one', () => { const L = league(4), { s } = L; s.teams.forEach((t, i) => Object.assign(t, { w: 70 - i, l: 12 + i })); s.user = 28; const l = L.owner.offers(); assert.equal(l.length, 4); assert.ok(!l.includes(28)); assert.ok(l.every(t => t > 20)); });
});

describe('the money', () => {
  const on = day => { const L = started(4); L.s.day = day; return L; };
  test('comes in and goes out as the season goes by; the tax only at the end', () => { const L = on(0), t = user(L), a = L.owner.finances(t); assert.equal(a.income, a.gate, 'only what preseason brought in'); assert.equal(a.spend, 0); L.s.day = 87; const b = L.owner.finances(t); assert.equal(b.done, .5); L.contracts.tax = () => 5000; L.s.day = 174; const c = L.owner.finances(t); assert.equal(c.wages, b.wages * 2); assert.equal(c.wages, L.contracts.payroll(t)); assert.equal(Math.round(c.spend), Math.round(b.spend * 2 + 5000)); for (const f of [a, b, c]) assert.equal(f.profit, f.income - f.spend); });
  test('every part of it is counted, and the parts from outside grow with the cap', () => { const L = on(87), t = user(L), { books } = L.s.teams[t]; Object.assign(books, { gate: 700, cash: 300 }); const a = L.owner.finances(t); assert.equal(a.income, a.league + a.sponsors + 700 + 300); assert.equal(a.spend, a.wages + a.staff + a.costs); for (const k of ['league', 'sponsors', 'wages', 'staff', 'costs']) assert.ok(a[k] > 0, k); L.s.cap = CAP * 2; const b = L.owner.finances(t); for (const k of ['league', 'sponsors', 'costs']) assert.ok(Math.abs(b[k] / a[k] - 2) < 1e-9, k); });
  test('nothing of the new season counts in the summer or in camp, and all of the old one after its last game', () => { const L = on(87), t = user(L); for (const [phase, done] of [['pre', 0], ['fa', 0], ['reg', .5], ['post', 1], ['end', 1], ['draft', 1]]) { L.s.phase = phase; assert.equal(L.owner.finances(t).done, done, phase); } });
  test('a gate is bigger for a club people talk about, in the playoffs and as the cap grows, and small in preseason', () => { const L = on(1), t = user(L), team = L.s.teams[t], gate = (g = {}, hype = 60) => { team.books.gate = 0; team.hype = hype; L.owner.gate({ h: t, a: 1, ...g }); return team.books.gate; }, usual = gate(); assert.ok(gate({}, 90) > usual); assert.ok(gate({ pre: 1 }) < usual / 2); L.playoffs.series = r => ({ r }); assert.ok(gate({ po: 1 }) > usual && gate({ po: 4 }) > gate({ po: 1 })); L.s.cap = CAP * 2; assert.ok(Math.abs(gate() - usual * 2) < 1e-6); });
  test('every game brings the home club a gate, and the visitors nothing', () => { const L = started(4), { s } = L; for (let i = 0; i < 3; i++) { const was = s.teams.map(t => t.books.gate), { games } = L.playDay(), home = new Set(games.map(g => g.h)); assert.ok(games.length); for (const t of s.teams) assert.equal(t.books.gate > was[t.id], home.has(t.id), `${t.id} on day ${i}`); } });
});
