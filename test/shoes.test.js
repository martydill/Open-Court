// What the players wear on their feet: enough variety, and a pair that stays with its man.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { TEAMS } from '../src/game/league.js';
import { CUTS, FINISHES, PANELS, SOLES, shoes } from '../src/game/shoes.js';

const LISTS = { cut: CUTS, panel: PANELS, sole: SOLES, finish: FINISHES }, everyone = TEAMS.flatMap(t => t.roster), pairs = everyone.map(shoes);

describe('shoes', () => {
  test('every pair is made of parts that exist', () => {
    pairs.forEach((s, i) => {
      for (const [k, list] of Object.entries(LISTS)) assert.ok(list[s[k]], `${everyone[i].name}: ${k} ${s[k]}`);
      assert.equal(s.colors.length, 4); for (const c of s.colors) assert.ok(c.length === 3 && c.every(x => x >= 0 && x <= 1), everyone[i].name);
    });
  });
  test('every part is worn by somebody, and none by most of the league', () => {
    for (const [k, list] of Object.entries(LISTS)) list.forEach((name, i) => { const share = pairs.filter(s => s[k] === i).length / pairs.length; assert.ok(share > .02 && share < .5, `${name}: ${share.toFixed(3)}`); });
  });
  test('team-mates seldom wear the same model', () => {
    for (const t of TEAMS) assert.ok(new Set(t.roster.map(shoes).map(s => [s.cut, s.panel, s.sole, s.finish].join())).size >= t.roster.length - 2, t.name);
  });
  test('the panel always shows against the upper', () => pairs.forEach(({ colors: [a, b] }, i) => assert.ok(Math.max(...a.map((x, k) => Math.abs(x - b[k]))) > .003, everyone[i].name)));
  test('he keeps his model with a new number and new colours', () => {
    const p = everyone.find(q => !q.look.kicks), { colors: a, ...was } = shoes(p), { colors: b, ...now } = shoes({ ...p, num: '99', look: { ...p.look, shoe: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] } });
    assert.deepEqual(now, was); assert.deepEqual(b.slice(0, 3), [[1, 0, 0], [0, 1, 0], [0, 0, 1]]);
  });
  test('the hand-made players wear the pair they were given', () => {
    const made = everyone.filter(p => p.look.kicks); assert.equal(made.length, 10);
    for (const p of made) { const s = shoes(p); assert.deepEqual([CUTS[s.cut], PANELS[s.panel], SOLES[s.sole], FINISHES[s.finish]], p.look.kicks); }
  });
});
