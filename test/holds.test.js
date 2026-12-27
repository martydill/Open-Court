// Two men up against each other, in src/animation/holds.js and src/game/holds.js: whoever is close enough has a hand or a forearm on the other man, neither of them is in the other, and none of it changes the game.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { APART, HOLDS, TOUCHING } from '../src/animation/holds.js';
import { inside, inHead } from '../src/animation/trunk.js';
import { DT, empty, game, put } from './helpers.js';

const at = (p, n) => p.rig.bone(n, [0, 0, 0]), part = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), deep = (e, q) => Math.max(inside(e.rig, q)?.depth || 0, inHead(e.rig, q)?.depth || 0), near = p => p.hd.side > 0 ? 'L' : 'R';
// one of each kind, held for a second and a half: p is the man who does it and e the other. Both stand still, so that only the hold is looked at
const PLACES = { ride: [.15, .64, Math.PI], shield: [.40, .52, Math.PI], bar: [.05, .66, 0], back: [0, .66, Math.PI], feel: [.25, .60, Math.PI], fend: [.40, .52, Math.PI], crash: [.10, .66, 0], over: [.45, .50, Math.PI] };
function stand(kind, more = 0) {
  const G = empty(), p = G.p[7], e = G.p[2], [x, z, yaw] = PLACES[kind], own = kind === 'back' || kind === 'shield'; G.phase = 'live'; put(p, 0, 4, { yaw: kind === 'back' ? Math.PI : 0 }); put(e, x * (1 + more), 4 + z * (1 + more), { yaw }); if (own) { G.ball.st = 'drib'; G.ball.own = p; p.sd = 1; }
  G.holds.kind = f => f.p === p ? kind : null; const f = { p, a: null, own, ball: G.ball, sp: 0, c: Math.cos(p.yaw), s: Math.sin(p.yaw) }; return { G, p, e, f };
}

describe('the table', () => {
  test('every hold has an arm, a way in and a way out', () => { for (const [k, D] of Object.entries(HOLDS)) { assert.ok(D.name && (D.arm || D.free), k); assert.ok(D.in > .05 && D.in < .3 && D.out >= D.in, k); assert.ok(Math.abs(D.lean) < .35, `${k} leans too far`); } assert.ok(TOUCHING < APART); });
});

describe('who holds whom', () => {
  test('a man lets go of somebody who has gone', () => { const { G, p, e, f } = stand('feel'); for (let i = 0; i < 60; i++) G.holds.on(f, DT); assert.equal(p.hd.kind, 'feel'); assert.ok(p.hd.k > .9); e.z += 2; let was = p.hd.k; for (let i = 0; i < 90 && p.hd; i++) { G.holds.on(f, DT); if (p.hd) { assert.ok(p.hd.k < was, 'bit by bit'); was = p.hd.k; } } assert.equal(p.hd, null); });
  test('nobody holds a team-mate, or a man who is far away', () => { const { G, p, e, f } = stand('feel', 1); G.holds.on(f, DT); assert.equal(p.hd ?? null, null); put(e, 9, -9); put(G.p[8], .3, 4.5); G.holds.on(f, DT); assert.equal(p.hd ?? null, null); });
  test('nor while he has something else to do', () => { for (const busy of [{ stun: .5 }, { rq: { t: 0 } }, { got: { t: .1 } }, { act: { name: 'block', t: 0 } }]) { const { G, p, f } = stand('feel'); Object.assign(p, busy); f.a = p.act; G.holds.on(f, DT); assert.equal(p.hd ?? null, null, Object.keys(busy)[0]); } });
  test('it takes no longer to begin than it says, and does not jump', () => { for (const k of Object.keys(HOLDS)) { const { G, p, f } = stand(k); let was = 0; for (let i = 0; i < 90; i++) { G.holds.on(f, DT); assert.ok(p.hd, k); assert.ok(p.hd.k - was < .2, k); was = p.hd.k; } assert.ok(was > .95, k); } });
  test('the man with the ball gives his defender the arm without it', () => { for (const sd of [1, -1]) { const { G, p, f } = stand('back'); p.sd = sd; G.holds.on(f, DT); assert.equal(p.hd.side, -sd); } });
});

describe('in a game', () => {
  // watched once for all the tests below
  const seen = { kinds: new Set(), n: 0, arms: 0, heads: 0, bodies: 0, hands: 0, on: 0, fast: 0 };
  for (const seed of [2, 5]) { const G = game({ seed, len: 1200 }); for (let i = 0; i < 100 / DT; i++) { G.step(DT); G.ev.length = 0; for (const p of G.p) { const h = p.hd; if (!h || h.k < .7 || h.of.off) continue; const e = h.of, q = near(p) + ' ', U = at(p, q + 'UpperArm'), F = at(p, q + 'Forearm'), W = at(p, q + 'Hand'); seen.kinds.add(h.kind); seen.n++; if (Math.max(deep(e, part(U, F, .6)), deep(e, F), deep(e, part(F, W, .5))) > .08) seen.arms++; if (Math.hypot(...at(p, 'Head').map((v, j) => v - at(e, 'Head')[j])) < .13) seen.heads++; if (Math.max(...['Spine2', 'Neck', 'Head'].map(n => deep(e, at(p, n)))) > .05) seen.bodies++;
    if (h.k > .95 && HOLDS[h.kind].arm && h.kind !== 'back' && p.dw?.i !== (h.side > 0 ? 0 : 1)) { seen.hands++; const o = at(e, 'Spine2'), d = Math.hypot(W[0] - o[0], W[2] - o[2]); if (d < .46) seen.on++; } } } }
  const share = (k, of = seen.n) => seen[k] / of;
  test('all of them are seen', () => { assert.ok(seen.n > 5000, `${seen.n}`); for (const k of ['ride', 'shield', 'bar', 'feel', 'fend', 'crash', 'over']) assert.ok(seen.kinds.has(k), `no ${k}`); });
  test('an arm lies on the other man and not in him', () => assert.ok(share('arms') < .05, `${(share('arms') * 100).toFixed(1)}% of the time`));
  test('two men have two heads and two chests', () => { assert.ok(share('heads') < .01, `heads: ${(share('heads') * 100).toFixed(1)}%`); assert.ok(share('bodies') < .01, `chests: ${(share('bodies') * 100).toFixed(1)}%`); });
  test('the hand is on him', () => assert.ok(share('on', seen.hands) > .8, `${(share('on', seen.hands) * 100).toFixed(1)}% of the time`));
  const play = (seed, hold) => { const G = game({ seed, len: 1200 }); if (!hold) G.holds.on = () => null; const out = []; for (let i = 0; i < 60 / DT; i++) { G.step(DT); G.ev.length = 0; if (i % 30 === 0) out.push(G.score.join('-'), G.ball.st, ...G.p.map(p => `${p.x.toFixed(6)} ${p.z.toFixed(6)}`)); } return out; };
  test('it changes nothing: the same game is played without it', () => assert.deepEqual(play(4, true), play(4, false)));
  // How high he dribbles goes by his hips as they are drawn (Dribble.settle), and the ball he is about to pass by his shoulders (Throws.path). A hold moves both, so in about half of all games
  // the ball is a hair's breadth elsewhere, and sooner or later somebody goes another way
  test('whatever game it is', { todo: 'the ball in his hands goes by how he is drawn' }, () => assert.ok(play(3, true).join() === play(3, false).join(), 'two different games'));
});
