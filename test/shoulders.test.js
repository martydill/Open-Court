// Where the shoulders are: a raised arm lifts its shoulder up beside the neck, as a real one does, and doesn't grow out of the ribs. A hanging one leaves it alone, and the game never hears of it.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { TEAMS } from '../src/game/league.js';
import { Take, catalogue, record } from '../src/debug/takes.js';
import { unpack } from '../src/animation/anim.js';
import { carve, shoulders } from '../src/characters/neck.js';
import { Flesh } from '../src/characters/flesh.js';
import { lib, motionJson } from './helpers.js';

const L = lib(), C = L.C, DEG = 180 / Math.PI, man = TEAMS[0].roster[0], sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), items = re => catalogue(L).filter(t => re.test(t.id));
// one arm, as the chest sees it: how far the upper arm and the hand are over level, how far the collarbone slopes up, all in degrees, and how far the shoulder is over the root of the neck, in metres on a man of the model's size
function side(rig, i) {
  const at = n => rig.bone(n, [0, 0, 0]), q = i ? 'R ' : 'L ', o = C.Spine2 * 9, up = [rig.G[o + 1], rig.G[o + 4], rig.G[o + 7]], slope = (a, b) => { const v = sub(b, a); return Math.asin(dot(v, up) / Math.hypot(...v)) * DEG; }, [K, U, F, W] = ['Clavicle', 'UpperArm', 'Forearm', 'Hand'].map(n => at(q + n));
  return { arm: slope(U, F), hand: slope(U, W), bone: slope(K, U), over: dot(sub(U, at('Neck')), up) / rig.s };
}
// plays it, and calls each(take, [left arm, right arm]) every frame
// still: on the rim he only hangs there. Otherwise he may do a chin-up, which bends his arms, as it should
function play(item, each, { plain = false, still = false } = {}) { const t = new Take(L, man, item, false); if (plain) t.p.rig.plain = true; if (still) t.G.antics.hanging = () => null; record(t, () => { if (t.t >= 0) each(t, [0, 1].map(i => side(t.p.rig, i))); return {}; }); }

describe('shoulders', () => {
  test('come up beside the neck in every dunk, and while he hangs on the rim', () => {
    const all = items(/^(dunk|hang)-/); assert.ok(all.length > 30); for (const item of all) { let top = null; play(item, (t, arms) => { for (const a of arms) if (a.arm > 60 && a.hand > 60 && !(top && top.over >= a.over)) top = a; }); assert.ok(top, `${item.id}: no arm goes up`); assert.ok(top.bone > 8 && top.over > -.05, `${item.id}: collarbone ${top.bone.toFixed(0)}° up, shoulder ${(top.over * 100).toFixed(1)} cm from the neck`); }
  });
  test('stay where they are under a hanging arm', () => {
    let n = 0; for (const item of items(/^(stand|walk|run|jog)/)) play(item, (t, arms) => arms.forEach((a, i) => { if (a.arm < -40) { n++; assert.ok(Math.hypot(...t.p.rig.risen(i)) < .03, `${item.id} at ${t.t.toFixed(2)}`); } })); assert.ok(n > 100, `${n} frames`);
  });
  test('never jump from one frame to the next', () => {
    for (const item of items(/^(dunk|hang|hand|contest|rebound|roll|stretch)/)) { let was = null; play(item, t => { const now = [0, 1].map(i => t.p.rig.risen(i)); if (was) now.forEach((v, i) => { const d = Math.hypot(...sub(v, was[i])) / t.p.s; assert.ok(d < .05, `${item.id} at ${t.t.toFixed(2)}: ${(d * 100).toFixed(1)} cm`); }); was = now; }); }
  });
  test('the game goes by the shoulder as it was, and the ball flies the same way', () => {
    for (const id of ['dunk-one', 'roll', 'hand-tall']) { const item = catalogue(L).find(t => t.id === id || t.id.endsWith('-' + id)); assert.ok(item, id); const run = plain => { const out = []; play(item, t => { const { x, y, z } = t.G.ball; out.push([x, y, z, t.p.x, t.p.z, ...t.p.rig.shoulder(0), ...t.p.rig.shoulder(1)]); }, { plain }); return out; }; assert.deepEqual(run(false), run(true), id); }
  });
});

describe('raised arms', () => {
  const bend = (rig, i) => { const [U, F, W] = ['UpperArm', 'Forearm', 'Hand'].map(n => rig.bone((i ? 'R ' : 'L ') + n, [0, 0, 0])), u = sub(F, U), v = sub(W, F); return Math.acos(dot(u, v) / Math.hypot(...u) / Math.hypot(...v)) * DEG; };
  test('are all but straight while he only hangs on the rim, and he drops from there without a jump', () => {
    for (const item of items(/^hang-/)) for (const still of [true, false]) { let n = 0, was = null; play(item, t => { const { p } = t, a = p.act, y = p.rig.bone('Pelvis', [0, 0, 0])[1]; if (!a || !a.hg) return; if (was !== null) assert.ok(Math.abs(y - was) < .11, `${item.id} at ${t.t.toFixed(2)}: hips go ${((y - was) * 100).toFixed(1)} cm`); was = y; if (a.dropped || a.hg < .3) return; n++; if (still) for (const i of [0, 1]) assert.ok(bend(p.rig, i) < 45, `${item.id} at ${t.t.toFixed(2)}: elbow bent by ${bend(p.rig, i).toFixed(0)}°`); }, { still }); assert.ok(n > 30, `${item.id}: ${n}`); }
  });
  test('and with both hands up in front of a shot', () => { let n = 0; play(items(/^hand-tall$/)[0], (t, arms) => { if (t.t < .8 || t.t > 1.2) return; n++; for (const i of [0, 1]) { assert.ok(bend(t.p.rig, i) < 45, `${bend(t.p.rig, i).toFixed(0)}° at ${t.t.toFixed(2)}`); assert.ok(arms[i].hand > 60); } }); assert.ok(n > 10); });
  test('are thick at the shoulder from every side, where the skin would cave in', () => {
    const g = motionJson(), M = g.geo.meta, u = n => unpack(g.geo.data[n], g.geo.shape[n]).slice(), ix = u('idx'), N = u('nor'), si = u('si'), sw = u('sw'), S = []; M.groups.reduce((o, n) => { S.push([o, o + n]); return o + n; }, 0); const P = Float32Array.from(u('pos'), v => M.pos[0] + v / 65535 * M.pos[1]); carve(P, N); shoulders(P, N); const flesh = new Flesh(P, si, sw, ix, S, g.bones, g.H);
    // the area of a cut across his upper arm, that far from the shoulder to the elbow, in square centimetres
    const areas = ({ rig, pl }, i, shares, flat = []) => {
      const q = P.slice(), bm = new Float32Array(g.bones.length * 16), put = new Map(); flesh.apply(q, new Int8Array(N), pl.look.b); rig.write(bm); const skin = v => { if (!put.has(v)) { const o = [0, 0, 0]; for (let k = 0; k < 4; k++) { const w = sw[v * 4 + k] / 255, e = si[v * 4 + k] * 16; for (let j = 0; j < 3; j++) o[j] += w * (bm[e + j] * q[v * 3] + bm[e + 4 + j] * q[v * 3 + 1] + bm[e + 8 + j] * q[v * 3 + 2] + bm[e + 12 + j]); } put.set(v, o); } return put.get(v); };
      const [A, B] = ['UpperArm', 'Forearm'].map(n => rig.bone((i ? 'R ' : 'L ') + n, [0, 0, 0])), l = Math.hypot(...sub(B, A)), e = sub(B, A).map(v => v / l), x = [e[1], -e[0], 0], n = Math.hypot(...x), X = x.map(v => v / n), Y = [e[1] * X[2] - e[2] * X[1], e[2] * X[0] - e[0] * X[2], e[0] * X[1] - e[1] * X[0]];
      return shares.map(f => { const c = A.map((v, k) => v + e[k] * l * f), far = new Float32Array(24); for (let k = S[1][0]; k < S[1][1]; k++) { const a = sub(skin(ix[k]), c), b = sub(skin(ix[(k - S[1][0]) % 3 === 2 ? k - 2 : k + 1]), c), s = dot(a, e), t = dot(b, e); if (s < 0 === t < 0) continue; const m = a.map((v, j) => v + (b[j] - v) * s / (s - t)); if (Math.hypot(...m) < .12) for (let j = 0; j < 24; j++) far[j] = Math.max(far[j], dot(m, X) * Math.cos(j / 12 * Math.PI) + dot(m, Y) * Math.sin(j / 12 * Math.PI)); } const wide = far.map((v, j) => v + far[(j + 12) % 24]), w = wide.reduce((s, v) => s + v, 0) / 24, area = Math.PI * w * w / 4 * 1e4; flat.push(Math.min(...wide) / Math.max(...wide)); return area; }); // as thick as a round arm of the same width, on average over all sides
    };
    for (const [id, at] of [['hand-tall', 1], ['hang-two', 2.2]]) { let done = false; play(items(new RegExp(`^${id}$`))[0], t => { if (done || t.t < at) return; done = true; for (const i of [0, 1]) { const flat = [], [root, high, mid, low] = areas(t.p, i, [.15, .3, .5, .8], flat), all = [root, high, mid, low].map(v => v.toFixed(0)).join(', '); assert.ok(high > mid && root > mid * .85 && root > low, `${id}: ${all}`); assert.ok(high < mid * 1.35, `${id}: ${all}`); assert.ok(flat[0] > .72 && flat[1] > .72, `${id}: its narrow side is ${flat.map(v => v.toFixed(2)).join(', ')} of the broad one`); } }, { still: true }); assert.ok(done, id); }
  });
});
