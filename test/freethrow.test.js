// How a man stands at the free-throw line: the same way every time, with the foot on his shooting side ahead and his elbows in, and still so when he shoots.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DT, game, run, until } from './helpers.js';

const at = (p, n) => { const b = p.rig.bone(n, [0, 0, 0]), x = b[0] - p.x, z = b[2] - p.z, c = Math.cos(p.yaw), s = Math.sin(p.yaw); return [(c * x - s * z) / p.s, b[1] / p.s, (s * x + c * z) / p.s]; }; // to his left, up and in front of him

for (const left of [false, true]) for (const who of [0, 3, 6]) test(`${left ? 'left' : 'right'}-handed, player ${who}`, () => {
  for (const base of ['ready', 'ready~', 'holdB', 'holdB~', 'idle2']) {
    const G = game({ user: true, seed: 3 }), p = G.p[who], [near, far] = left ? ['L Foot', 'R Foot'] : ['R Foot', 'L Foot'], shoot = G.freeThrows.shoot; p.pl = { ...p.pl, left }; G.freeThrows.shoot = () => { }; G.freeThrows.setup({ p, n: 2 });
    const ahead = when => { const d = at(p, near)[2] - at(p, far)[2]; assert.ok(d > .03 && d < .2, `${base}, ${when}: his shooting foot is ${d.toFixed(2)} m ahead`); };
    until(G, () => G.ball.own === p && !G.freeThrows.cur.due, 12); for (let i = 0; i < 60; i++) { Object.assign(p.A, { base, baseT: 9 }); G.step(DT); if (i > 20) ahead('waiting'); }
    for (const [q, g] of [['L', 1], ['R', -1]]) { const out = g * (at(p, q + ' Forearm')[0] - at(p, q + ' UpperArm')[0]); assert.ok(out < .12, `${base}: his ${q} elbow is ${out.toFixed(2)} m outside his shoulder`); }
    const was = [near, far].map(n => at(p, n)); shoot.call(G.freeThrows, p); run(G, .25); ahead('shooting'); for (const [i, n] of [near, far].entries()) { const q = at(p, n); assert.ok(Math.hypot(q[0] - was[i][0], q[2] - was[i][2]) < .06, `${base}: his ${n} moves as he shoots`); }
  }
});
