// Plays every animation in the viewer and looks for a joint that jumps: one that goes or turns another way from one frame to the next by more than a body could. The eye sees even one such frame as a jerk.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TEAMS } from '../src/game/league.js';
import { STEP, Take, catalogue, grouped, record } from '../src/debug/takes.js';
import { lib } from './helpers.js';

// bone: [the bone its turning is measured against, how much its speed may change in one frame, seen from him, in metres a second, and how much its turning may, in radians a second]. A hand used to turn over at 238, and his hips to drop at 8
const MOST = { Head: ['Neck', 5, 10], Neck: ['Spine2', 5, 12], Pelvis: [null, 6.5, 15], 'L Hand': ['L Forearm', 21, 85], 'R Hand': ['R Forearm', 21, 85] };
const L = lib(), men = [[TEAMS[0].roster[0], false], [TEAMS[3].roster[4], true]], gap = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
// how a bone is turned against another, and the turn from one such to the next as a vector, in radians a second
const against = (G, i, j) => Array.from({ length: 9 }, (_, n) => j < 0 ? G[i * 9 + n] : [0, 1, 2].reduce((s, k) => s + G[j * 9 + k * 3 + (n / 3 | 0)] * G[i * 9 + k * 3 + n % 3], 0));
function turn(a, b) { const m = Array.from({ length: 9 }, (_, n) => [0, 1, 2].reduce((s, k) => s + b[(n / 3 | 0) * 3 + k] * a[n % 3 * 3 + k], 0)), t = Math.acos(Math.max(-1, Math.min(1, (m[0] + m[4] + m[8] - 1) / 2))), k = (t < 1e-5 ? .5 : t / 2 / Math.sin(t)) / STEP; return [m[7] - m[5], m[2] - m[6], m[3] - m[1]].map(v => v * k); }

for (const [group, items] of grouped(catalogue(L))) test(`no joint jumps: ${group}`, () => {
  const bad = []; for (const item of items) for (const [man, mirror] of men) {
    const t = new Take(L, man, item, mirror), { p } = t, was = {}, worst = {};
    record(t, () => {
      const r = p.rig, hips = r.bone('Pelvis', [0, 0, 0]); for (const b in MOST) {
        const [to, speed, spin] = MOST[b], at = r.bone(b, [0, 0, 0]).map((v, k) => v - (to ? hips[k] : [p.x, 0, p.z][k])), g = against(r.G, L.C[b], to ? L.C[to] : -1), o = was[b], n = was[b] = { at, g, v: null, w: null }; if (!o) continue;
        n.v = at.map((v, k) => (v - o.at[k]) / STEP); n.w = turn(o.g, g); if (!o.v || t.t < .05) continue; for (const [what, much, most] of [['goes', gap(n.v, o.v), speed], ['turns', gap(n.w, o.w), spin]]) if (much > most && !(worst[b + what]?.much > much)) worst[b + what] = { much, say: `${item.id}${mirror ? ', mirrored' : ''}: ${b} ${what} ${much.toFixed(1)} faster at ${t.t.toFixed(2)} s, and ${most} is the most` };
      }
    }); bad.push(...Object.values(worst).map(w => w.say));
  } assert.equal(bad.length, 0, bad.join('\n'));
});
