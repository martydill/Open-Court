// All ten men, their rigs and their acting have the same fields in the same order, whatever has happened to them. The browser reads such objects several times as fast as ones that have each grown in a way of their own.
// If this fails, a new field was given to a man in the middle of a game: name it in Player.declare, in Rig.declare or where Acting makes `p.A`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REPLAYS } from './replay.js';
import { game, DT } from './helpers.js';

const PARTS = { player: p => p, rig: p => p.rig, acting: p => p.A }, fresh = game().p[0];
for (const [name, r] of Object.entries(REPLAYS)) test(`nobody grows a field of his own: ${name}`, () => {
  const G = game(r.opts), act = r.play && r.play();
  for (let i = 1; i <= 25 / DT && !G.over; i++) { if (act) act(G, i); G.step(DT); G.ev.length = 0; }
  for (const [what, of] of Object.entries(PARTS)) { const want = Object.keys(of(fresh)); for (const p of G.p) { const got = Object.keys(of(p)); assert.deepEqual(got.filter(k => !want.includes(k)), [], `${what} ${p.id}: not declared`); assert.deepEqual(got, want, `${what} ${p.id}: in another order`); } }
});
