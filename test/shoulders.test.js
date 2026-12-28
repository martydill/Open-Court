// Where the shoulders are: a raised arm lifts its shoulder up beside the neck, as a real one does, and doesn't grow out of the ribs. A hanging one leaves it alone, and the game never hears of it.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { TEAMS } from '../src/game/league.js';
import { Take, catalogue, record } from '../src/debug/takes.js';
import { lib } from './helpers.js';

const L = lib(), C = L.C, DEG = 180 / Math.PI, man = TEAMS[0].roster[0], sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), items = re => catalogue(L).filter(t => re.test(t.id));
// one arm, as the chest sees it: how far the upper arm and the hand are over level, how far the collarbone slopes up, all in degrees, and how far the shoulder is over the root of the neck, in metres on a man of the model's size
function side(rig, i) {
  const at = n => rig.bone(n, [0, 0, 0]), q = i ? 'R ' : 'L ', o = C.Spine2 * 9, up = [rig.G[o + 1], rig.G[o + 4], rig.G[o + 7]], slope = (a, b) => { const v = sub(b, a); return Math.asin(dot(v, up) / Math.hypot(...v)) * DEG; }, [K, U, F, W] = ['Clavicle', 'UpperArm', 'Forearm', 'Hand'].map(n => at(q + n));
  return { arm: slope(U, F), hand: slope(U, W), bone: slope(K, U), over: dot(sub(U, at('Neck')), up) / rig.s };
}
// plays it, and calls each(take, [left arm, right arm]) every frame
function play(item, each, plain = false) { const t = new Take(L, man, item, false); if (plain) t.p.rig.plain = true; record(t, () => { if (t.t >= 0) each(t, [0, 1].map(i => side(t.p.rig, i))); return {}; }); }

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
    for (const id of ['dunk-one', 'roll', 'hand-tall']) { const item = catalogue(L).find(t => t.id === id || t.id.endsWith('-' + id)); assert.ok(item, id); const run = plain => { const out = []; play(item, t => { const { x, y, z } = t.G.ball; out.push([x, y, z, t.p.x, t.p.z, ...t.p.rig.shoulder(0), ...t.p.rig.shoulder(1)]); }, plain); return out; }; assert.deepEqual(run(false), run(true), id); }
  });
});
