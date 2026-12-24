// Every player has the pictures his face is drawn from.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { TEAMS } from '../src/game/league.js';

test('every head in the league has its picture and close-ups', () => {
  const heads = new Set(TEAMS.flatMap(t => t.roster.map(p => p.look.head)));
  for (const h of heads) for (const f of [`${h}.jpg`, `close/${h}.webp`, `close/${h}_n.jpg`]) assert.ok(existsSync(new URL(`../assets/heads/${f}`, import.meta.url)), f);
});
