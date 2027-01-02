// The drawn passes and catches, in src/animation/passes.js: nothing is forced, his hands are on the ball while he has it, and it never jumps on its way out or in.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { TEAMS } from '../src/game/league.js';
import { PASSES, CATCHES, chooseCatch } from '../src/animation/passes.js';
import { strain } from '../src/animation/joints.js';
import { Take, catalogue, record } from '../src/debug/takes.js';
import { DT, empty, game, lib, put } from './helpers.js';

const DEG = 180 / Math.PI, L = lib(), LIST = catalogue(L), GUARD = TEAMS[0].roster[0], CENTER = TEAMS[3].roster[4], sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
const col = (r, n, j) => { const i = r.L.C[n] * 9; return [r.G[i + j], r.G[i + 3 + j], r.G[i + 6 + j]]; }, turnBy = (r, i, v) => [0, 1, 2].map(k => r.G[i * 9 + k * 3] * v[0] + r.G[i * 9 + k * 3 + 1] * v[1] + r.G[i * 9 + k * 3 + 2] * v[2]), at = (p, n) => p.rig.bone(n, [0, 0, 0]);
function arm(p, i) { const q = i ? 'R' : 'L', U = at(p, q + ' UpperArm'), F = at(p, q + ' Forearm'), H = at(p, q + ' Hand'), r = p.rig, u = unit(sub(F, U)), f = unit(sub(H, F)); return { elbow: Math.acos(Math.max(-1, Math.min(1, dot(u, f)))) * DEG, cost: strain(col(r, 'Spine2', 0), col(r, 'Spine2', 1), col(r, 'Spine2', 2), u, f, i ? -1 : 1) }; }
// from the middle of the ball to where it would lie in this hand
function gap(p, i, b) { const r = p.rig, A = r.L.arm[i], h = at(p, (i ? 'R' : 'L') + ' Hand'), n = unit(turnBy(r, A.Ha, A.pn)), f = unit(turnBy(r, A.Ha, A.hd)); return Math.hypot(...h.map((v, k) => v + n[k] * .142 + f[k] * .085 - [b.x, b.y, b.z][k])); }
// plays it with a small man and a big one, with either hand, and calls each(take, player, tag) every frame
function everybody(id, each) { for (const [n, man] of [['guard', GUARD], ['center', CENTER]]) for (const mirror of [false, true]) { const t = new Take(L, man, LIST.find(i => i.id === id), mirror); record(t, () => each(t, t.p, `${id}, ${n}${mirror ? ', mirrored' : ''}, ${t.note}`)); } }

describe('the tables', () => {
  test('times run forward and fit', () => {
    for (const [k, D] of Object.entries(PASSES)) { assert.ok(D.rel < D.end, k); for (const f of ['ball', 'palm', 'free', 'elbow', 'twist', 'lean', 'bend', 'sink']) if (D[f]) { D[f].forEach((r, i) => assert.ok(!i || r[0] > D[f][i - 1][0], `${k}: ${f}`)); assert.ok(D[f].at(-1)[0] <= D.end + 1e-9, `${k}: ${f} runs on`); } assert.ok(D.two || D.free && D.way, `${k}: one hand, so the other needs a place`); assert.ok(!D.floor || D.safe < .6, `${k}: off the floor is the safe way`); }
  });
  test('a catch goes by where the ball comes', () => {
    const c = (u, l = 0, more = {}) => chooseCatch({ u, l, ...more }); assert.equal(c(1.3), 'chest'); assert.equal(c(.8), 'low'); assert.equal(c(1.8), 'high'); for (const l of [-.3, .3]) assert.equal(c(1.3, l), 'wide'); assert.equal(c(1.3, .37), 'wide'); assert.equal(c(1.3, .37, { hands: true }), 'one'); assert.equal(c(1.3, 0, { ready: true }), 'ready'); assert.equal(c(1.8, 0, { ready: true }), 'high');
  });
});

// where the ball is drawn: its hands go by how he stands, but the game doesn't, see lead() in src/game/flight.js
const seen = b => { const [x, y, z] = b.drawn || [b.x, b.y, b.z]; return { x, y, z }; };

describe('passes', () => {
  test('the baseball pass starts from the visible hip hold on either side', () => {
    let last, starts = 0;
    everybody('pass-baseball', (t, p, tag) => {
      const b = t.G.ball, offset = seen(b).x - b.x;
      if (!p.act && b.own === p) last = offset;
      if (p.act?.name !== 'pass' || last == null) return;
      assert.ok(Math.abs(offset - last) < .015, `${tag}: lateral offset jumped from ${last} to ${offset}`);
      last = null;
      starts++;
    });
    assert.equal(starts, 4);
  });
  test('bounce pass follow-through points both hands forward and down', () => {
    let frames = 0;
    everybody('pass-bounce', (t, p, tag) => {
      const a = p.act;
      if (!a || a.name !== 'pass' || a.t < a.rel + .12 || a.t > a.rel + .16) return;
      for (const A of p.rig.L.arm) {
        const f = turnBy(p.rig, A.Ha, A.hd);
        assert.ok(f[1] < -.25 && f[0] * Math.sin(p.yaw) + f[2] * Math.cos(p.yaw) > .45, tag);
      }
      frames++;
    });
    assert.ok(frames);
  });
  for (const [k, D] of Object.entries(PASSES)) test(`${k}: no joint is forced, his hand is on the ball, and it goes when it should`, () => {
    let was = null, now = null, left = 0; everybody('pass-' + k, (t, p, tag) => {
      const a = p.act, b = t.G.ball; if (!a || a.name !== 'pass') { was = null; return; } assert.equal(a.kind, k); if (a !== now) { now = a; was = null; }
      for (const i of [0, 1]) { const m = arm(p, i), q = i ? 'R' : 'L'; assert.ok(m.elbow < 143.5, `${tag}: ${q} elbow jammed at ${m.elbow.toFixed(0)}`); assert.ok(m.cost < .6, `${tag}: ${q} shoulder strained by ${m.cost.toFixed(2)}`); }
      if (b.own === p) { if (a.t > .10) for (const i of D.two ? [0, 1] : [a.hand]) { const g = gap(p, i, seen(b)); assert.ok(g < .12, `${tag}: the ball is ${(g * 100).toFixed(0)} cm from his ${i ? 'right' : 'left'} hand`); } assert.ok(a.t < D.rel + .02, tag); } else left++;
      const h = [b.x, b.y, b.z]; if (was) assert.ok(Math.hypot(...sub(h, was)) < .36, `${tag}: the ball jumps ${Math.hypot(...sub(h, was)).toFixed(2)} m`); was = h;
    }); assert.ok(left > 0);
  });
  test('each looks like its name', () => {
    const go = (k, man = GUARD) => { const t = new Take(L, man, LIST.find(i => i.id === 'pass-' + k)); let r = null; record(t, () => { const a = t.p.act, b = t.G.ball; if (b.st === 'pass' && !r) { const c = Math.cos(t.p.yaw), s = Math.sin(t.p.yaw), x = b.x - t.p.x, z = b.z - t.p.z; r = { l: (c * x - s * z) * a.side, u: b.y, f: s * x + c * z }; } }); return r; };
    const all = Object.fromEntries(Object.keys(PASSES).map(k => [k, go(k)])); for (const k of ['over', 'baseball', 'hook']) assert.ok(all[k].u > 1.8, `${k} leaves him at ${all[k].u.toFixed(2)} m`); for (const k of ['bounce', 'dump', 'behind']) assert.ok(all[k].u < 1.25, `${k} leaves him at ${all[k].u.toFixed(2)} m`); assert.ok(all.behind.f < -.1, 'behind his back'); assert.ok(all.wrap.l > .5, 'well out to one side');
  });
});

describe('catches', () => {
  for (const k of Object.keys(CATCHES)) test(`${k}: his hands are there before the ball, and bring it in`, () => {
    let was = null, own = false; const kinds = new Set(); everybody('catch-' + k, (t, p, tag) => {
      const b = { ...t.G.ball, ...seen(t.G.ball) }, h = [b.x, b.y, b.z], mine = b.own === p; if (!mine) own = false; if (!mine && !(b.st === 'pass' && b.pass.to === p)) { was = null; return; } for (const i of [0, 1]) { const m = arm(p, i); assert.ok(m.elbow < 143.5 && m.cost < .6, `${tag}: ${m.elbow.toFixed(0)} ${m.cost.toFixed(2)}`); }
      if (mine) { kinds.add(p.got.kind); if (!own) { const near = p.got.at[0] >= 0 ? 0 : 1; for (const i of k === 'one' ? [near] : [0, 1]) assert.ok(gap(p, i, b) < .16, `${tag}: ${(gap(p, i, b) * 100).toFixed(0)} cm away as he catches it`); } if (was) assert.ok(Math.hypot(...sub(h, was)) < .26, `${tag}: it jumps ${Math.hypot(...sub(h, was)).toFixed(2)} m`); own = true; } was = h;
    }); assert.deepEqual([...kinds], [k]);
  });
  test('low he goes down for it, and high he reaches up', () => { const go = k => { const t = new Take(L, GUARD, LIST.find(i => i.id === 'catch-' + k)); let r = null; record(t, () => { if (!r && t.G.ball.own === t.p) r = { hip: at(t.p, 'Pelvis')[1], hand: at(t.p, 'L Hand')[1] }; }); return r; }, low = go('low'), chest = go('chest'), high = go('high'); assert.ok(low.hip < chest.hip - .05); assert.ok(low.hand < chest.hand - .25 && high.hand > chest.hand + .3); });
  // how far a hand is in front of its shoulder, as his chest is turned and tipped
  const ahead = (p, i) => { const q = i ? 'R' : 'L'; return dot(sub(at(p, q + ' Hand'), at(p, q + ' UpperArm')), col(p.rig, 'Spine2', 2)) / p.s; };
  test('he takes it in front of his chest or beside it, from wherever it comes and however he stands', () => {
    for (const [pose, v, more] of [['upright', 0, {}], ['crouched', 0, { sp: 1 }], ['running', 6, {}], ['backing off', -3, {}], ['sliding', 0, { vx: 3.5 }]]) for (const yaw of [0, 2]) {
      const G = empty(), p = put(G.p[0], 0, 3, { yaw, vx: Math.sin(yaw) * v, vz: Math.cos(yaw) * v, ...more }), hold = { ...p }; for (let i = 0; i < 40; i++) { Object.assign(p, { yaw, vx: hold.vx, vz: hold.vz }); G.poseAll(DT); }
      const m = G.throws.mid(p), z = col(p.rig, 'Spine2', 2), c = Math.cos(p.yaw), s = Math.sin(p.yaw), chest = [c * z[0] - s * z[2], z[1], s * z[0] + c * z[2]];
      for (const kind of Object.keys(CATCHES)) for (const up of [.5, 1, 1.4, 1.9]) for (let a = -180; a < 180; a += 30) for (const far of [.05, .4, 1]) { const q = G.throws.before(p, [Math.sin(a / DEG) * far, up * p.s, Math.cos(a / DEG) * far], kind), d = dot(sub(q, m), chest) / p.s, tag = `${kind}, ${pose}, ${a} degrees, ${far} m off at ${up}`; assert.ok(d > -.02 || up > 1.6 && d > -.1, `${tag}: ${d.toFixed(2)} m in front of him`); assert.equal(q[1], up * p.s); assert.ok(Math.hypot(...sub(q, m).filter((_, k) => k !== 1)) < 1.05 * p.s, `${tag}: out of reach`); }
    }
  });
  test('and in a game no arm goes behind him for it', () => {
    let n = 0, takes = 0; const bad = []; for (const seed of [1, 2, 3, 4]) { const G = game({ seed, len: 240 }); let last = null; for (let i = 0; i < 70 / DT; i++) { G.step(DT); G.ev.length = 0; const b = G.ball, p = b.st === 'pass' && b.pass.take ? b.pass.to : b.own && b.own.got && b.own.got.t < .2 ? b.own : null; if (!p || p.off) { last = null; continue; } if (last !== p) { takes++; last = p; }
      for (const k of [0, 1]) { if (p.rig.ik[k] < .9) continue; n++; const z = ahead(p, k), { cost } = arm(p, k); if (z < -.15 || cost > 1.5) bad.push(`seed ${seed}, player ${p.id} at ${G.t.toFixed(2)}: ${z.toFixed(2)} m, strained by ${cost.toFixed(1)}`); }
    } } assert.ok(takes > 50 && n > 1500, `only ${takes} catches, ${n} arms`); assert.ok(bad.length < n * .002, `${bad.length} times in ${n}:\n${bad.slice(0, 12).join('\n')}`);
  });
  test('and he straightens up for a high one', () => { const tip = up => { const G = empty(), p = put(G.p[0], 0, 3), u = p.rig, s = { x: 0, z: 3, yaw: 0, vf: 0, vl: 0, mode: 'stance', pitch: .7, tall: up }; for (let i = 0; i < 60; i++) u.update({ ...s }, DT); return Math.asin(-col(u, 'Spine2', 2)[1]) * DEG; }; assert.ok(tip(0) > 35, `${tip(0)}`); assert.ok(tip(1) < 25, `${tip(1)}`); });
});

describe('passing from a dribble and taking the return', () => {
  test('a firm pass takes the elbows farther back but leaves the game ball alone', () => {
    const G = game(), p = G.p[0];
    function hold(speed, t, cut = false, run = 0) {
      p.got = { at: [0, 1.5, .45], h: [0, 1.5, .45], speed, t, cut, run };
      const b = G.ball;
      b.x = p.x; b.y = 1.3; b.z = p.z; b.lead = null;
      G.throws.bring(p, b, (x, y, z) => { b.x = p.x + x; b.y = y; b.z = p.z + z; });
      return [[b.x, b.y, b.z], Math.hypot(...b.lead)];
    }
    const soft = hold(4, .06), hard = hold(14, .06);
    assert.deepEqual(soft[0], hard[0]);
    assert.ok(hard[1] > soft[1] + .04);
    assert.ok(hold(14, .06, false, 1)[1] < hard[1]);
    assert.equal(hold(14, .18)[1], 0);
    assert.equal(hold(14, .06, true)[1], 0);
  });

  test('the fingers close as the ball arrives in both open hands', () => {
    const G = game(), p = G.p[0];
    function target(left) {
      const f = G.posing.frame(p);
      f.take = { kind: 'chest', at: [0, 1.5, .5], k: 1, left };
      G.throws.receive(f);
      return f.H;
    }
    for (const i of [0, 1]) {
      const a = target(.15)[i], b = target(.06)[i], c = target(0)[i];
      assert.equal(a.cup, 0);
      assert.ok(a.cup < b.cup && b.cup < c.cup);
      assert.equal(c.cup, 1);
      assert.deepEqual(a.p, c.p);
    }
  });
});

test('the last bounce eases into the pass without moving the release', () => {
  const G = game(), p = G.p[0], b = { x: 0, y: 1.3, z: .42, drawn: [0, .97, .32] };
  p.vx = p.vz = 0;
  p.act = { name: 'pass', kind: 'push', t: .02, rel: .13 };
  G.flight.windup(b, p, DT);
  assert.deepEqual([b.x, b.y, b.z], [0, 1.3, .42]);
  assert.ok(b.lead[1] < 0 && b.lead[1] > -.21);
  p.act.t = p.act.rel;
  b.lead = [0, .02, 0];
  G.flight.windup(b, p, DT);
  assert.deepEqual(b.lead, [0, .02, 0]);
});
