// Men who share a head have skin of their own.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TEAMS } from '../src/game/league.js';
import { complexion } from '../src/characters/complexion.js';
const men = TEAMS.flatMap(t => t.roster), key = p => JSON.stringify(complexion(p));

test('no two players in the league have the same skin', () => { assert.equal(new Set(men.map(key)).size, men.length); });

test('a player keeps his skin when he changes club and number', () => { const p = men[7]; assert.equal(key({ ...p, num: '99', key: 'L7', gear: [] }), key(p)); });

test('every amount stays within what the shader expects', () => {
  for (const p of men) {
    const s = complexion(p); for (const k of ['pores', 'uneven', 'brow', 'frown', 'eyes', 'smile', 'pits', 'bumps']) assert.ok(s[k] >= 0 && s[k] <= 1, `${p.name} ${k} ${s[k]}`);
    assert.ok(s.relief > .8 && s.relief < 1.2 && s.shine > .75 && s.shine < 1.25); assert.ok(Number.isInteger(s.rows) && s.rows >= 2 && s.rows <= 5); if (s.scar) assert.ok(s.scar.length === 4 && s.scar.every(Number.isFinite) && s.scar[3] > 0);
  }
});

test('faces range from smooth to lined, and only some are marked', () => {
  const all = men.map(complexion), share = f => all.filter(f).length / all.length;
  assert.ok(share(s => s.brow < .05) > .1 && share(s => s.brow > .5) > .1); for (const f of [s => s.scar, s => s.pits, s => s.bumps]) assert.ok(share(f) > .08 && share(f) < .45, `${share(f)}`);
});
