// Which hand a man dribbles with: the one on the side he is going to.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { empty, put, run, HOOP } from '../helpers.js';

// A man of the user's with the ball `out` metres from the hoop team 0 attacks, `x` to his left, pushing the stick along sx, sz
function start({ x = 0, out = 9, left = false, sx = 0, sz = 0, sd } = {}) {
  const G = empty({ user: true }), p = G.p[0]; put(p, x, HOOP - out); G.ctrl = p; p.pl = { ...p.pl, left }; G.phase = 'live'; G.poss = 0; G.give(p, 'drib'); if (sd) p.sd = p.side = sd; p.over = sd ? 0 : null;
  G.controls.stick = { x: sx, z: sz, sprint: false }; return { G, p };
}
const LEFT = 1, RIGHT = -1;

describe('the hand he dribbles with', () => {
  test('a right-handed man starts to the left with his left, and nobody sees him change', () => { const { G, p } = start({ sx: 1 }); run(G, .05); assert.equal(p.sd, LEFT); assert.equal(p.cr, null); });
  test('and a left-handed one to the right with his right', () => { const { G, p } = start({ left: true, sx: -1 }); run(G, .05); assert.equal(p.sd, RIGHT); });
  test('on the run he changes over', () => { const { G, p } = start({ sx: .8, sz: .6, sd: RIGHT }); run(G, .6); assert.ok(p.cr); assert.equal(p.cr.b, LEFT); run(G, .5); assert.equal(p.sd, LEFT); });
  test('left is where he sees it: the other team goes the other way', () => { const { G, p } = start(), q = G.p[5]; put(q, 0, -HOOP + 9); assert.equal(G.moves.sideFor(q, -1, 0), LEFT); assert.equal(G.moves.sideFor(p, 1, 0), LEFT); });
  test('straight at the hoop from the left wing he has it in his left', () => { const { G, p } = start({ x: 5, out: 5 }); assert.equal(G.moves.sideFor(p, -5, 5), LEFT); assert.equal(G.moves.sideFor(p, -5, 1), RIGHT, 'but not when he cuts to the middle'); });
  test('in the middle, close to the hoop and in the back court it is up to him', () => { assert.equal(start().G.moves.sideFor(start().p, 0, 1), 0); for (const out of [2, 16]) { const { G, p } = start({ out }); assert.equal(G.moves.sideFor(p, 1, 0), 0, `${out} m out`); } });
  test('he doesn’t put it into the hands of a defender', () => { const { G, p } = start({ sx: 1, sd: RIGHT }); put(G.p[5], p.x + .9, p.z); assert.equal(G.moves.blocked(p, Math.cos(p.yaw) > 0 ? LEFT : RIGHT), true); put(G.p[5], p.x - .9, p.z); assert.equal(G.moves.blocked(p, LEFT), false); });
  test('what a move has done stands for a moment', () => { const { G, p } = start({ sx: 1, sd: LEFT }); run(G, .4); p.cr = { t: 0, d: .1, a: LEFT, b: RIGHT, k: 'switch' }; run(G, .5); assert.equal(p.sd, RIGHT); assert.equal(p.cr, null); run(G, 1.2); assert.equal(p.sd, LEFT); });
});
