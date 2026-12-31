// Two men up against each other, in src/animation/holds.js and src/game/holds.js: whoever is close enough has a hand or a forearm on the other man, neither of them is in the other, and none of it changes the game.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { APART, HOLDS, TOUCHING } from '../src/animation/holds.js';
import { DT, empty, put } from './helpers.js';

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
  test('off the ball he braces when face to face and eases forward with room', () => {
    for (const kind of ['feel', 'fend']) {
      const { G, p, e, f } = stand(kind);
      const lean = distance => {
        put(e, p.x, p.z + distance);
        let pose;
        for (let i = 0; i < 60; i++) pose = G.holds.on(f, DT);
        return pose.body.lean;
      };
      assert.ok(lean(.64) < 0, kind);
      assert.ok(lean(.88) > 0, kind);
    }
  });
  test('a man lets go of somebody who has gone', () => { const { G, p, e, f } = stand('feel'); for (let i = 0; i < 60; i++) G.holds.on(f, DT); assert.equal(p.hd.kind, 'feel'); assert.ok(p.hd.k > .9); e.z += 2; let was = p.hd.k; for (let i = 0; i < 90 && p.hd; i++) { G.holds.on(f, DT); if (p.hd) { assert.ok(p.hd.k < was, 'bit by bit'); was = p.hd.k; } } assert.equal(p.hd, null); });
  test('nobody holds a team-mate, or a man who is far away', () => { const { G, p, e, f } = stand('feel', 1); G.holds.on(f, DT); assert.equal(p.hd ?? null, null); put(e, 9, -9); put(G.p[8], .3, 4.5); G.holds.on(f, DT); assert.equal(p.hd ?? null, null); });
  test('nor while he has something else to do', () => { for (const busy of [{ stun: .5 }, { rq: { t: 0 } }, { got: { t: .1 } }, { act: { name: 'block', t: 0 } }]) { const { G, p, f } = stand('feel'); Object.assign(p, busy); f.a = p.act; G.holds.on(f, DT); assert.equal(p.hd ?? null, null, Object.keys(busy)[0]); } });
  test('it takes no longer to begin than it says, and does not jump', () => { for (const k of Object.keys(HOLDS)) { const { G, p, f } = stand(k); let was = 0; for (let i = 0; i < 90; i++) { G.holds.on(f, DT); assert.ok(p.hd, k); assert.ok(p.hd.k - was < .2, k); was = p.hd.k; } assert.ok(was > .95, k); } });
  test('the man with the ball gives his defender the arm without it', () => { for (const sd of [1, -1]) { const { G, p, f } = stand('back'); p.sd = sd; G.holds.on(f, DT); assert.equal(p.hd.side, -sd); } });
});
