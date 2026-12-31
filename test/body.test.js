// How he carries himself: stopping, giving ground, resting, pointing and following through, as seen in the animation viewer's takes and in a game.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { TEAMS } from '../src/game/league.js';
import { STEP, Take, catalogue, record } from '../src/debug/takes.js';
import { DT, game, lib } from './helpers.js';

const L = lib(), LIST = catalogue(L), MEN = [[TEAMS[0].roster[0], false], [TEAMS[3].roster[4], true]];
const bone = (p, n) => p.rig.bone(n, [0, 0, 0]), far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])), DEG = 180 / Math.PI;
// forward lean from hips to neck, and how far a knee is bent, in degrees
const lean = p => { const n = bone(p, 'Neck'), h = bone(p, 'Pelvis'); return Math.atan2(Math.sin(p.yaw) * (n[0] - h[0]) + Math.cos(p.yaw) * (n[2] - h[2]), n[1] - h[1]) * DEG; };
const bend = (p, q) => { const [a, b, c] = ['Thigh', 'Calf', 'Foot'].map(n => bone(p, `${q} ${n}`)), u = a.map((v, i) => v - b[i]), w = c.map((v, i) => v - b[i]); return 180 - Math.acos(u.reduce((s, v, i) => s + v * w[i], 0) / Math.hypot(...u) / Math.hypot(...w)) * DEG; };
const local = (p, v) => { const c = Math.cos(p.yaw), s = Math.sin(p.yaw), x = v[0] - p.x, z = v[2] - p.z; return [c * x - s * z, v[1], s * x + c * z]; };
// plays a take and notes something down at every frame
const watch = (id, see, [man, mirror] = MEN[0]) => { const t = new Take(L, man, LIST.find(i => i.id === id), mirror); return record(t, () => see(t.p, t.G, t)); };

describe('pulling up', () => {
  for (const m of MEN) test(`he plants a foot ahead of him and sits back over it (${m[0].name})`, () => {
    const f = watch('stop', p => ({ v: Math.hypot(p.vx, p.vz), feet: ['L', 'R'].map(q => bone(p, `${q} Foot`)), ahead: ['L', 'R'].map(q => local(p, bone(p, `${q} Foot`))[2] / p.s), knee: Math.max(bend(p, 'L'), bend(p, 'R')), hips: bone(p, 'Pelvis')[1] / p.s }), m);
    const i = f.findIndex((q, k) => k > 20 && q.v < .05), s = f[i + 8], end = f.at(-1); assert.ok(i > 0, 'he never stops'); assert.ok(Math.max(...s.ahead) > .25, `foot ${s.ahead}`); assert.ok(Math.max(...s.ahead) - Math.min(...s.ahead) > .3, 'his feet are side by side'); assert.ok(s.knee > 35, `knee ${s.knee}`); assert.ok(end.hips > s.hips + .06, 'he never stands up again'); assert.ok(end.knee < 25, `knee ${end.knee} at the end`);
    const foot = s.ahead[0] > s.ahead[1] ? 0 : 1; for (let k = i + 2; k < i + 10; k++) assert.ok(far(f[k].feet[foot], f[i + 2].feet[foot]) < .02, 'the planted foot slides');
  });
});

describe('low when he has to be', () => {
  for (const m of MEN) test(`giving ground, he leans as he does on guard (${m[0].name})`, () => { for (const q of watch('guard-back', p => ({ a: lean(p), k: Math.max(bend(p, 'L'), bend(p, 'R')) }), m)) { assert.ok(q.a > 16, `leans ${q.a}`); assert.ok(q.k > 30, `knee ${q.k}`); } });
  for (const m of MEN) test(`hands on his knees, not on his thighs (${m[0].name})`, () => {
    for (const q of watch('knees', p => ({ a: lean(p), d: ['L', 'R'].map(i => far(bone(p, `${i} Hand`), bone(p, `${i} Calf`)) / p.s) }), m)) { assert.ok(q.a > 42, `leans ${q.a}`); for (const d of q.d) assert.ok(d < .24, `hand ${d} m from the knee`); }
  });
  test('a jog back up the floor is still upright', () => { for (const a of watch('back', p => lean(p))) assert.ok(a < 16, `leans ${a}`); });
});

describe('hands', () => {
  test('nobody points behind his back', () => {
    let n = 0; for (const seed of [1, 2]) { const G = game({ seed, len: 720 }); for (let i = 0; i < 100 / DT; i++) { G.step(DT); G.ev.length = 0; for (const p of G.p) { const g = p.A.g; if (!g || g.n !== 'point' || !g.at || Math.abs(g.t - g.len / 2) > .2) continue; n++; const h = local(p, bone(p, g.hand ? 'R Hand' : 'L Hand')), s = local(p, bone(p, g.hand ? 'R UpperArm' : 'L UpperArm')); assert.ok(Math.abs(Math.atan2(h[0] - s[0], h[2] - s[2])) * DEG < 105, `${Math.atan2(h[0] - s[0], h[2] - s[2]) * DEG} degrees round`); } } }
    assert.ok(n > 20, `${n} frames of pointing`);
  });
  test('he points at his man if he can see him', () => { const f = watch('point', (p, G) => { const g = p.A.g; return g && g.at === G.man(p) && Math.abs(g.t - .75) < .1 ? { h: local(p, bone(p, 'R Hand')), s: local(p, bone(p, 'R UpperArm')), m: local(p, [G.man(p).x, 1, G.man(p).z]) } : null; }).filter(Boolean); assert.ok(f.length > 5); for (const { h, s, m } of f) assert.ok(Math.abs(Math.atan2(h[0] - s[0], h[2] - s[2]) - Math.atan2(m[0], m[2])) < .25); });
  test('the guide hand stays up with the shooting hand for a moment', () => { let rel = null; const f = watch('jumper', (p, G, t) => { if (rel == null && G.ball.st === 'free') rel = t.t; return [t.t, Math.min(...['L', 'R'].map(q => bone(p, `${q} Hand`)[1])) - bone(p, 'Head')[1]]; }), at = f.find(([t]) => t >= rel + .25); assert.ok(at[1] > .05, `${at[1]} m from his eyes`); });
});

describe('dribbling on the move in the viewer', () => {
  for (const id of ['drib-walk', 'drib-jog', 'drib-sprint', 'cross-run', 'behind']) test(id, () => { const y = watch(id, (p, G) => G.ball.st === 'drib' ? G.ball.y : 9); assert.ok(Math.max(...y) < 9, 'he carries it'); assert.ok(Math.min(...y) < .25 && y.length * STEP > .9, `never lower than ${Math.min(...y)}`); });
});

describe('receiving on the run and planting', () => {
  for (const mirror of [false, true]) {
    const player = [TEAMS[0].roster[0], mirror];
    test(`the hips stay low and the guide arm protects the first bounce, mirror ${mirror}`, () => {
      const frames = watch('catch-drive', (p, G) => ({
        caught: p.got?.t, bounce: G.ball.st === 'drib' && p.drp,
        hips: bone(p, 'Pelvis')[1], hands: Math.min(...['L', 'R'].map(q => local(p, bone(p, q + ' Hand'))[2]))
      }), player);
      const caught = frames.find(f => f.caught === 0);
      const push = frames.filter(f => f.caught < .4 && f.bounce > .20 && f.bounce < .34);
      assert.ok(caught && push.length >= 4);
      assert.ok(push.every(f => f.hips < caught.hips + .015 && f.hands > .32));
    });

    test(`both shoes settle between the last bounce and takeoff, mirror ${mirror}`, () => {
      const plant = watch('catch-pullup', p => ({
        t: p.act?.t, feet: ['L', 'R'].map(q => bone(p, q + ' Toe0'))
      }), player).filter(f => f.t >= .25 && f.t <= .32);
      assert.ok(plant.length >= 4);
      for (const f of plant) for (const [i, toe] of f.feet.entries()) {
        assert.ok(toe[1] < .025 && far(toe, plant[0].feet[i]) < .02);
      }
    });

    test(`the pivot stays on one forefoot while the other swings clear, mirror ${mirror}`, () => {
      const turn = watch('pivot', p => {
        const g = p.A.g, fixed = g?.n === 'pivot' ? 'L' : 'R';
        return { u: g && g.t / g.len, toe: bone(p, fixed + ' Toe0'), up: p.rig.sole(fixed === 'L' ? 'R' : 'L') };
      }, player).filter(f => f.u > .27 && f.u < .85);
      assert.ok(turn.length > 40 && turn.some(f => f.up > .10));
      assert.ok(turn.every(f => far(f.toe, turn[0].toe) < .025));
    });
  }
});

describe('ground contact between moves', () => {
  for (const m of MEN) {
    test(`${m[0].name} gets a shoe down while braking and gathering`, () => {
      for (const id of ['stop', 'pullup', 'stepback-shot', 'catch-pullup']) {
        const frames = watch(id, p => {
          const a = p.act, t = id === 'stop' ? p.hl.t : a?.t;
          return { t, air: Math.min(p.rig.sole('L'), p.rig.sole('R')) / p.s };
        }, m).filter(f => f.t >= .14 && f.t <= .23);
        assert.ok(frames.length >= 4 && frames.every(f => f.air < .018), id);
      }
    });
    test(`${m[0].name} swings the takeoff foot clear of the floor before the plant`, () => {
      for (const id of ['layup', 'stretch', 'dunk-one']) {
        const heights = watch(id, p => {
          const a = p.act;
          if (!a || a.t < .36 || a.t > .40) return null;
          return p.rig.sole(a.clip === 'layup~' ? 'R' : 'L') / p.s;
        }, m).filter(h => h != null);
        assert.ok(heights.length >= 2 && Math.max(...heights) > .07, `${id} clearance ${heights}`);
      }
    });
    for (const id of ['layup', 'dunk-one']) test(`${m[0].name} plants before takeoff in ${id}`, () => {
      const steps = watch(id, p => {
        const q = p.act?.clip === 'layup~' ? 'R' : 'L';
        return { t: p.act?.t, toe: bone(p, q + ' Toe0'), height: p.rig.sole(q) };
      }, m).filter(f => f.t >= .49 && f.t <= .56);
      assert.ok(steps.length >= 3);
      for (const f of steps) {
        assert.ok(Math.abs(f.height) < .015, `sole height ${f.height}`);
        assert.ok(far(f.toe, steps[0].toe) < .025, 'takeoff foot moved');
      }
    });
  }
});

for (const m of MEN) {
  test(`${m[0].name} cushions a chest pass on contact`, () => {
    const depth = watch('catch-chest', (p, { ball: b }) => {
      if (!p.got || b.own !== p) return null;
      return local(p, b.drawn || [b.x, b.y, b.z])[2] / p.s;
    }, m).filter(x => x != null);
    const give = depth[0] - depth[3];
    assert.ok(give > .02 && give < .10, `ball came in ${give} m in the first 50 ms`);
  });
  // At 60 Hz, compare each joint with where its previous velocity would take it.
  for (const [id, joint, limit] of [
    ['about', 'Foot', .13], ['pullup', 'Hand', .11], ['legs', 'Hand', .11],
    ['push', 'Hand', .16], ['rebound-side', 'Hand', .14], ['layup', 'Foot', .14],
    ['pass-blind', 'Forearm', .16], ['pass-baseball', 'Hand', .13], ['catch-low', 'Hand', .04],
    ['steal-across', 'Hand', .11], ['steal-pass', 'Hand', .16], ['hand-tall', 'Hand', .15]
  ]) {
    test(`${m[0].name} changes direction smoothly in ${id} (${joint})`, () => {
      const frames = watch(id, p => ['L', 'R'].map(side => bone(p, side + ' ' + joint)), m);
      for (let i = 2; i < frames.length; i++) {
        frames[i].forEach((at, j) => {
          const next = frames[i - 1][j].map((x, k) => 2 * x - frames[i - 2][j][k]);
          assert.ok(far(at, next) < limit, `${joint} ${j} jumped ${far(at, next)} m at frame ${i}`);
        });
      }
    });
  }
}

test('a cut can interrupt a sprint stop without snapping upright', () => {
  for (const frame of [38, 41, 44, 47, 50]) {
    const t = new Take(L, MEN[0][0], LIST.find(i => i.id === 'stop'), false);
    t.after(frame * STEP, () => { t.want.x = 1; t.want.sprint = true; });
    const rows = record(t, () => ['Pelvis', 'L Toe0', 'R Toe0'].map(n => bone(t.p, n)));
    for (let i = frame; i < frame + 12; i++) {
      rows[i].forEach((at, j) => {
        const next = rows[i - 1][j].map((x, k) => 2 * x - rows[i - 2][j][k]);
        assert.ok(far(at, next) < (j ? .13 : .04), `stop interrupted at ${frame}, joint ${j} jumped at ${i}`);
      });
    }
  }
});
