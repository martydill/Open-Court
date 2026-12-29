// Blocked shots in real games: his hand gets to the ball on a long arm, the ball goes off hard, and his arm doesn't go through the shooter's on its way down.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { game, DT } from './helpers.js';
import { apart } from './solid.js';

const sub = (a, b) => a.map((v, i) => v - b[i]), len = v => Math.hypot(...v);
const at = (p, n) => p.rig.bone(n, [0, 0, 0]), middle = l => [...l].sort((a, b) => a - b)[l.length >> 1], share = (l, f) => l.filter(f).length / l.length;
const elbow = (p, s) => { const [U, F, H] = ['UpperArm', 'Forearm', 'Hand'].map(n => at(p, s + n)), a = sub(U, F), b = sub(H, F); return Math.acos(a.reduce((n, v, j) => n + v * b[j], 0) / len(a) / len(b)) * 180 / Math.PI; };
// from the elbow to the wrist, and on to the fingertips, with how thick each is
const lower = (p, s) => { const F = at(p, s + 'Forearm'), H = at(p, s + 'Hand'), A = p.rig.L.arm[s === 'R ' ? 1 : 0], g = A.Ha * 9, d = [0, 1, 2].map(k => p.rig.G[g + k * 3] * A.hd[0] + p.rig.G[g + k * 3 + 1] * A.hd[1] + p.rig.G[g + k * 3 + 2] * A.hd[2]), l = len(d); return [[F, H, .04], [H, H.map((v, j) => v + d[j] / l * .15 * p.s), .025]]; };
const blocks = [];

before(() => {
  for (let seed = 1; blocks.length < 24 && seed < 20; seed++) {
    const G = game({ seed, len: 240 }), D = G.defense, own = D.stopper.bind(D); let now = null, busy = -9; D.stopper = (...x) => { const r = G.rnd; G.rnd = () => r() / 8; try { return own(...x); } finally { G.rnd = r; } }; // blocks are rare, so here most shots in reach are
    for (let i = 0; i < 90 * 60; i++) {
      if (G.ball.st === 'act' || G.p.some(p => p.act)) busy = G.t; G.unseen = G.t > busy + 1; G.step(DT); const e = G.ev.find(e => e.n === 'block'); if (e) { const p = G.p[e.by], b = G.ball; now = { p, q: G.p[e.on], s: p.act.show.side > 0 ? 'L ' : 'R ', t: G.t, elbow: elbow(p, p.act.show.side > 0 ? 'L ' : 'R '), gap: 9, deep: 0, v: Math.hypot(b.vx, b.vz) }; } G.ev.length = 0; if (!now) continue;
      const u = G.t - now.t, { p, q, s } = now; if (u > .36) { blocks.push(now); now = null; continue; } if (u < .05) now.gap = Math.min(now.gap, len(sub(G.ball.drawn || [G.ball.x, G.ball.y, G.ball.z], G.arms.palm(p, s === 'R ' ? 1 : 0))));
      for (const [a, b, r] of lower(p, s)) for (const o of ['L ', 'R ']) for (const [c, d, k] of lower(q, o)) now.deep = Math.max(now.deep, r + k - apart(a, b, c, d));
    }
  }
});
test('there is something to look at', () => assert.ok(blocks.length >= 24, `${blocks.length} blocks`));
test('his palm is on the ball', () => assert.ok(share(blocks, b => b.gap < .08) > .75, blocks.map(b => b.gap.toFixed(2)).join(' ')));
test('he meets it with a long arm', () => { const l = blocks.map(b => b.elbow); assert.ok(middle(l) > 145 && share(l, v => v < 130) < .2, l.map(v => v.toFixed(0)).join(' ')); });
test('the ball goes off hard', () => { const l = blocks.map(b => b.v); assert.ok(middle(l) > 6.5 && Math.min(...l) > 4, l.map(v => v.toFixed(1)).join(' ')); });
test("his arm slides along the shooter's and not through them", () => { const l = blocks.map(b => b.deep); assert.ok(middle(l) < .02 && share(l, v => v > .05) < .2, l.map(v => v.toFixed(2)).join(' ')); });
