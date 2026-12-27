// The playbook itself: that every play in it can be run, and which of them each club has.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { TEAMS } from '../../src/game/league.js';
import { PLAYS, SECTIONS, bookOf, fond, playOf } from '../../src/game/playbook.js';
import { isThrow } from '../../src/game/plays.js';

const of = (l, kind) => l.filter(p => p.kind === kind);

describe('every play', () => {
  test('has a name, a section and a line about it that no other has', () => { for (const k of ['id', 'name', 'about']) assert.equal(new Set(PLAYS.map(p => p[k])).size, PLAYS.length, k); const kinds = SECTIONS.map(([k]) => k); for (const p of PLAYS) assert.ok(kinds.includes(p.kind), p.id); for (const k of kinds) assert.ok(of(PLAYS, k).length >= 6, k); });
  test('has five men with places on the floor, spread out, and nobody waits in the lane', () => {
    for (const p of PLAYS) {
      const { go } = p.steps[0], l = Object.entries(go); assert.equal(l.length, 5, p.id); assert.ok(go.h, p.id); if (p.kind === 'base') assert.ok(go.h[1] < -1.6, `${p.id} is thrown in from behind the baseline`); if (p.kind === 'side') assert.ok(go.h[0] > 7.62, `${p.id} is thrown in from the side`);
      for (const [k, [x, o]] of l) if (!(k === 'h' && isThrow(p.kind))) assert.ok(Math.abs(x) < 7.2 && o > .4 && o < 8.6 && (Math.abs(x) > 2.44 || o > 4.19 || isThrow(p.kind)), `${p.id} ${k}`); l.forEach(([a, u], i) => l.forEach(([b, v], j) => { if (i < j) assert.ok(Math.hypot(u[0] - v[0], u[1] - v[1]) > (p.id === 'line' ? 1.8 : 1.4), `${p.id} ${a} ${b}`); }));
    }
  });
  test('has steps that can end, about men it has, inside the lines', () => {
    for (const { id, cast, steps } of PLAYS) { const { go } = steps[0], known = k => assert.ok(k in go, `${id} ${k}`), inside = ([x, o]) => assert.ok(Math.abs(x) < 7.2 && o > .3 && o < 8.7, `${id} ${x} ${o}`); Object.keys(cast).forEach(known);
      for (const s of steps) { assert.ok(s.max > 0 || s.drive, id); assert.ok(s.wait || s.pass || s.screen || s.hand || s.pick || s.drive, id); [...s.wait || [], ...s.pass || [], ...Object.keys(s.run || {}), ...Object.keys(s.go || {}), ...Object.keys(s.then || {}), ...(s.screen || []).flatMap(([by, who]) => [by, who]), ...[s.hand, s.pick, s.drive, s.seal].filter(Boolean)].forEach(known); if (s !== steps[0]) Object.values(s.go || {}).forEach(inside); Object.values(s.run || {}).flat().forEach(inside); Object.values(s.then || {}).forEach(inside); for (const [by, who] of s.screen || []) assert.notEqual(by, who, id); }
      const end = steps.at(-1); assert.ok(end.pass || end.drive, `${id} ends with a pass or a man on his own`); }
  });
  test('says what the last shot has to bring, if it is one', () => { for (const p of of(PLAYS, 'last')) assert.ok(p.need === 3 || p.need === 2 || p.need === undefined, p.id); assert.ok(of(PLAYS, 'last').some(p => p.need === 3)); assert.ok(of(PLAYS, 'last').some(p => p.need !== 3)); });
  test('is found by its id, and nothing else is', () => { assert.equal(playOf('pin').id, 'pin'); assert.equal(playOf(''), null); assert.equal(playOf('nope'), null); });
});

describe('a club’s book', () => {
  test('has dozens of plays, with some for every occasion and the plain ones always', () => { for (const t of TEAMS) { const l = bookOf(t); assert.ok(l.length >= 40, `${t.nick} ${l.length}`); assert.equal(new Set(l).size, l.length); assert.ok(of(l, 'half').length >= 24); for (const [k] of SECTIONS) assert.ok(of(l, k).length >= 4, `${t.nick} ${k}`); for (const p of PLAYS) if (p.core) assert.ok(l.includes(p), p.id); } });
  test('is its own, and always the same', () => { const books = TEAMS.map(t => bookOf(t).map(p => p.id).join()); assert.equal(new Set(books).size, TEAMS.length); assert.deepEqual(bookOf(TEAMS[3]), bookOf(TEAMS[3])); });
  test('has every play in it somewhere', () => { const all = new Set(TEAMS.flatMap(t => bookOf(t))); for (const p of PLAYS) assert.ok(all.has(p), p.id); });
  test('goes by the coach: what he likes is mostly in it, and a new one brings his own', () => { let has = 0, likes = 0, rest = 0, n = 0; for (const t of TEAMS) for (const p of PLAYS) { if (p.core || p.kind !== 'half') continue; const i = bookOf(t).includes(p); if (fond(t, p)) { likes++; has += i; } else { n++; rest += i; } } assert.ok(has / likes > .85, `${has} of ${likes}`); assert.ok(rest / n < has / likes - .2); const t = TEAMS[0], other = { ...t, coach: { ...t.coach, style: t.coach.style === 'Inside out' ? 'Run and gun' : 'Inside out' } }; assert.notDeepEqual(bookOf(t).map(p => p.id), bookOf(other).map(p => p.id)); });
});
