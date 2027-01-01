// Which plays are shown again, and that a live ball is never cut away from.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { empty, put, HOOP } from '../helpers.js';
const { Highlights, LEAD } = await import('../../src/broadcast/highlights.js');

// a game at second 100 in which man `by` scores for his team
function start() { const G = empty(), H = new Highlights(); G.t = 100; const s = { G, H, note(n, by, more) { return H.note(G, { n, by, ...more }); }, score(by, more, at = [1, HOOP - 3]) { const p = G.p[by]; G.ball.shot = { by: p, x: at[0], z: at[1] * G.dir(p.team) }; return H.basket(G, { n: 'score', team: p.team, by, ...more }, false); }, whistle() { G.phase = 'dead'; const r = H.note(G, { n: 'whistle' }); G.phase = 'live'; return r; } }; return s; }
const kinds = r => r && r.clips.map(c => c.kind);

describe('a basket is shown again', () => {
  test('if it was a dunk, twice', () => { const r = start().score(2, { dunk: true }); assert.deepEqual(kinds(r), ['dunk', 'dunk']); assert.ok(r.clips[1].sp < r.clips[0].sp); });
  test('if it beat the horn, and longer if it came from far away', () => { const near = start().score(2, { beat: true }), far = start().score(2, { beat: true }, [2, 0]); assert.deepEqual(kinds(near), ['shot']); assert.ok(far.clips[0].b - far.clips[0].a > near.clips[0].b - near.clips[0].a); });
  test('if a block or a steal by the same side led to it', () => { for (const n of ['block', 'steal']) { const s = start(); assert.equal(s.note(n, 1), null, 'not while the ball is live'); s.G.t += 3; assert.deepEqual(kinds(s.score(2)), [n, 'shot']); } });
  test('but not if it was the other side’s, or too long ago', () => { let s = start(); s.note('steal', 6); s.G.t += 2; assert.equal(s.score(2), null); s = start(); s.note('steal', 1); s.G.t += LEAD.steal + .1; assert.equal(s.score(2), null); });
  test('if he left his man standing himself, not if a teammate did', () => { let s = start(); s.note('ankle', 2); s.G.t += 1; assert.deepEqual(kinds(s.score(2)), ['ankle', 'shot']); s = start(); s.note('ankle', 1); s.G.t += 1; assert.equal(s.score(2), null); });
  test('never for a free throw, or an ordinary shot', () => { const s = start(); assert.equal(s.score(2), null); s.note('steal', 1); assert.equal(s.score(2, { ft: true }), null); });
  test('and not again right away, except a dunk', () => { const s = start(); s.note('steal', 1); s.G.t += 1; assert.ok(s.score(2)); s.G.t += 8; s.note('steal', 1); s.G.t += 1; assert.equal(s.score(2), null); s.G.t += 1; assert.ok(s.score(2, { dunk: true })); s.G.t += 40; s.note('steal', 1); s.G.t += 1; assert.ok(s.score(2)); });
});

describe('a block', () => {
  test('is shown by itself when the whistle goes right after it', () => { const s = start(); s.note('block', 7); s.G.t += 1; const r = s.whistle(); assert.deepEqual(kinds(r), ['block']); assert.equal(r.team, 1); assert.equal(r.clips[0].by, s.G.p[7].pl); });
  test('not later, not at a break, and a steal never is', () => { let s = start(); s.note('block', 7); s.G.t += 5; assert.equal(s.whistle(), null); s = start(); s.note('block', 7); s.G.brk = true; assert.equal(s.whistle(), null); s = start(); s.note('steal', 7); s.G.t += 1; assert.equal(s.whistle(), null); });
  test('counts as it stood then', () => { const s = start(), p = put(s.G.p[7], 1, 2); p.st.blk = 3; s.note('block', 7); p.st.blk = 9; const [c] = s.whistle().clips; assert.equal(c.box.blk, 3); assert.deepEqual([c.x, c.z], [1, 2]); });
});

test('reviews replay the contact at the whistle and never interrupt a live ball', () => {
  const { G, note } = start(), contact = { at: 98, x: 3, z: 6 };
  assert.equal(note('review', 3, contact), null);
  G.phase = 'dead';
  const [clip] = note('review', 3, contact).clips;
  assert.equal(clip.kind, 'review'); assert.equal(clip.id, 3);
  assert.ok(clip.a < 98 && clip.b > 98 && clip.b < G.t);
  G.t += 7; assert.equal(note('review', 3, contact), null);
});
