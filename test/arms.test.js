// Contests, rebounds, box-outs and steals, in src/animation/contests.js, boards.js and steals.js: nothing is forced, hands get where they are going, and each is used when it fits.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { TEAMS } from '../src/game/league.js';
import { CONTESTS, HANDS_UP, chooseContest, chooseHandsUp } from '../src/animation/contests.js';
import { BOARDS, DOWN, WAITING, chooseBoard } from '../src/animation/boards.js';
import { REACHES, chooseReach } from '../src/animation/steals.js';
import { strain } from '../src/animation/joints.js';
import { Take, catalogue, record } from '../src/debug/takes.js';
import { DT, HOOP, empty, game, lib, put } from './helpers.js';

const DEG = 180 / Math.PI, L = lib(), LIST = catalogue(L), GUARD = TEAMS[0].roster[0], CENTER = TEAMS[3].roster[4], sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
const col = (r, n, j) => { const i = r.L.C[n] * 9; return [r.G[i + j], r.G[i + 3 + j], r.G[i + 6 + j]]; }, turnBy = (r, i, v) => [0, 1, 2].map(k => r.G[i * 9 + k * 3] * v[0] + r.G[i * 9 + k * 3 + 1] * v[1] + r.G[i * 9 + k * 3 + 2] * v[2]), at = (p, n) => p.rig.bone(n, [0, 0, 0]);
function arm(p, i) { const q = i ? 'R' : 'L', U = at(p, q + ' UpperArm'), F = at(p, q + ' Forearm'), H = at(p, q + ' Hand'), r = p.rig, u = unit(sub(F, U)), f = unit(sub(H, F)); return { elbow: Math.acos(Math.max(-1, Math.min(1, dot(u, f)))) * DEG, cost: strain(col(r, 'Spine2', 0), col(r, 'Spine2', 1), col(r, 'Spine2', 2), u, f, i ? -1 : 1) }; }
const knee = (p, i) => { const q = i ? 'R ' : 'L ', s = unit(sub(at(p, q + 'Foot'), at(p, q + 'Calf'))); return Math.atan2(-dot(s, col(p.rig, q + 'Thigh', 2)), -dot(s, col(p.rig, q + 'Thigh', 1))) * DEG; };
function gap(p, i, b) { const r = p.rig, A = r.L.arm[i], h = at(p, (i ? 'R' : 'L') + ' Hand'), n = unit(turnBy(r, A.Ha, A.pn)), f = unit(turnBy(r, A.Ha, A.hd)); return Math.hypot(...h.map((v, k) => v + n[k] * .142 + f[k] * .085 - [b.x, b.y, b.z][k])); }
// plays it with a small man and a big one, to either side, and calls each(take, player, tag) every frame
function everybody(id, each) { for (const [n, man] of [['guard', GUARD], ['center', CENTER]]) for (const mirror of [false, true]) { const t = new Take(L, man, LIST.find(i => i.id === id), mirror); let first = true; record(t, () => { each(t, t.p, `${id}, ${n}${mirror ? ', mirrored' : ''}, ${t.note} at ${t.t.toFixed(2)}`, first); first = false; }); } }
// his joints hold, and his hands never go faster than a man's can
function sound(id, most = 3) { let was = null; everybody(id, (t, p, tag, first) => { if (first) was = null; if (t.t < 0) return; const h = [0, 1].map(i => sub(at(p, (i ? 'R' : 'L') + ' Hand'), [p.x, 0, p.z])); for (const i of [0, 1]) { const m = arm(p, i), k = knee(p, i); assert.ok(m.elbow < 143.5, `${tag}: elbow jammed at ${m.elbow.toFixed(0)}`); assert.ok(m.cost < most, `${tag}: shoulder strained by ${m.cost.toFixed(2)}`); assert.ok(k > 1 && k < 130, `${tag}: knee at ${k.toFixed(0)}`); if (was) { const v = Math.hypot(...sub(h[i], was[i])) * 60; assert.ok(v < 17, `${tag}: a hand goes ${v.toFixed(0)} m a second`); } } was = h; }); }
const often = (choose, c) => { const n = {}; for (let i = 0; i < 1000; i++) { const k = choose(c, () => (i + .5) / 1000); n[k] = (n[k] || 0) + 1; } return n; };

describe('the tables', () => {
  test('times run forward, and one hand never leaves the other without a place', () => { for (const [k, D] of Object.entries({ ...CONTESTS, ...BOARDS })) { for (const f of ['arm', 'far', 'off', 'legs', 'twist', 'lean', 'bend']) if (D[f]) D[f].forEach((r, i) => assert.ok(!i || r[0] > D[f][i - 1][0], `${k}: ${f}`)); assert.ok(D.two || D.off, k); } for (const [k, D] of Object.entries({ ...HANDS_UP, ...REACHES })) assert.ok(D.two || D.off, k); });
});
test('a fast block is drawn at the palm before the ball travels away', () => {
  const G = empty(), p = G.p[5], b = G.ball;
  G.poseAll(DT);
  p.act = { name: 'block', show: { side: 1 } };
  const [x, y, z] = G.arms.palm(p, 0);
  Object.assign(b, { x: x + .07, y, z, vx: 9, t: 0 });
  G.arms.hit(p, b);
  b.x += b.vx * DT;
  b.t = DT;
  const flight = [b.x, b.y, b.z];
  G.arms.leaves(b);
  assert.ok(Math.hypot(...sub(b.drawn, [x, y, z])) < .01);
  assert.deepEqual([b.x, b.y, b.z], flight);
  b.t = .2;
  b.x += b.vx * (.2 - DT);
  G.arms.leaves(b);
  assert.deepEqual(b.drawn, [b.x, b.y, b.z]);
});

describe('defensive footwork', () => {
  for (const id of ['guard-left', 'guard-right']) test(id + ' keeps a low, open stance throughout the slide', () => {
    everybody(id, (t, p, tag) => {
      if (t.t < 0) return;
      const d = sub(at(p, 'L Foot'), at(p, 'R Foot'));
      const width = (Math.cos(p.yaw) * d[0] - Math.sin(p.yaw) * d[2]) / p.s;
      assert.ok(width > .15, tag + ': feet together or crossed');
      assert.ok(Math.min(p.rig.sole('L'), p.rig.sole('R')) < .04 * p.s, tag + ': both feet up');
      assert.ok(at(p, 'Pelvis')[1] < .95 * p.s, tag + ': standing too tall');
    });
  });
  for (const id of ['contest-straight', 'rebound-two']) test(id + ' lands under the hips and bends both knees', () => {
    let frames = 0;
    everybody(id, (t, p, tag) => {
      const a = p.board?.a || p.act;
      if (!a || a.name !== 'block' || a.t < .89 || a.t > .94) return;
      const hips = at(p, 'Pelvis');
      for (const [i, q] of ['L', 'R'].entries()) {
        const d = sub(at(p, q + ' Foot'), hips);
        assert.ok(Math.abs(Math.sin(p.yaw) * d[0] + Math.cos(p.yaw) * d[2]) < .12 * p.s, tag + ': ankle behind hips');
        assert.ok(knee(p, i) > 55, tag + ': stiff knee');
      }
      frames++;
    });
    assert.ok(frames >= 4);
  });
});

describe('contests', () => {
  for (const k of Object.keys(CONTESTS)) test(`${k}: sound, and up over his head`, () => { sound('contest-' + k); let top = 0; everybody('contest-' + k, (t, p) => { top = Math.max(top, at(p, 'L Hand')[1] - at(p, 'Head')[1], at(p, 'R Hand')[1] - at(p, 'Head')[1]); }); assert.ok(top > .25, `${top.toFixed(2)} m over his head`); });
  for (const k of [...Object.keys(CONTESTS), 'swat']) test(`${k}: no hand turns over on the way down, and the free arm is not tucked up`, () => {
    const D = CONTESTS[k] || CONTESTS.high; let was = null; everybody('contest-' + k, (t, p, tag, first) => {
      const r = p.rig, now = [0, 1].map(i => Array.from(r.G.slice(r.L.arm[i].Ha * 9, r.L.arm[i].Ha * 9 + 9))); if (first) was = null; if (was && t.t > 0) now.forEach((m, i) => { const turn = Math.acos(Math.max(-1, Math.min(1, (dot(m, was[i]) - 1) / 2))) * DEG / DT; assert.ok(turn < 1800, `${tag}: a hand turns at ${turn.toFixed(0)} degrees a second`); }); was = now;
      const a = p.act; if (!a || D.two || a.t < .30 || a.t > .60) return; const q = a.show.side > 0 ? 'R' : 'L', far = Math.hypot(...sub(at(p, q + ' Hand'), at(p, q + ' UpperArm'))) / p.s; assert.ok(far > .46, `${tag}: his free hand is only ${far.toFixed(2)} m from the shoulder`);
    });
  });
  for (const k of Object.keys(HANDS_UP)) test(`on his feet, ${k}: sound, and he stays on them`, () => { sound('hand-' + k, 5); everybody('hand-' + k, (t, p, tag) => assert.ok(!p.act, tag)); });
  test('he comes down with his chest to the shot', () => { everybody('contest-high', (t, p, tag) => { if (!p.act) return; const [a, b] = ['L UpperArm', 'R UpperArm'].map(n => at(p, n)), side = Math.atan2(-(a[2] - b[2]), a[0] - b[0]) - p.yaw; assert.ok(Math.abs(Math.atan2(Math.sin(side), Math.cos(side))) < 1, `${tag}: ${side.toFixed(2)}`); }); });
  test('which one goes by where he is', () => { const c = { d: 1, front: .9, wide: 0, lay: 0, chasing: 0 }; assert.ok(often(chooseContest, { ...c, chasing: 1, front: -.8 }).chase > 700); assert.equal(often(chooseContest, c).chase, undefined); assert.equal(often(chooseContest, c).across, undefined); assert.ok(often(chooseContest, { ...c, wide: .4 }).across > 300); assert.ok(often(chooseContest, { ...c, lay: 1 }).straight > often(chooseContest, c).straight); assert.equal(often(chooseContest, { ...c, front: -.5 }).straight, undefined); });
  test('and so does a hand up', () => { assert.deepEqual(Object.keys(often(chooseHandsUp, { d: 2, rim: 0 })), ['late']); assert.ok(often(chooseHandsUp, { d: .8, rim: 1 }).tall > 400); assert.ok(often(chooseHandsUp, { d: 1.2, rim: 0 }).face > 900); });
  test('a hand on the shot meets the ball and goes on down through it', () => { sound('contest-swat'); for (const mirror of [false, true]) { const t = new Take(L, GUARD, LIST.find(i => i.id === 'contest-swat'), mirror); let near = 9, up = 0, down = 9; record(t, () => { const { p, G: { ball: b } } = t, a = p.act; if (!a || !a.hit) return; const h = at(p, (a.show.side > 0 ? 'L' : 'R') + ' Hand'), u = a.t - a.hit.t; if (u < .06) { near = Math.min(near, Math.hypot(h[0] - b.x, h[1] - b.y, h[2] - b.z)); up = Math.max(up, h[1] - at(p, 'Head')[1]); } if (u < .24) down = h[1] - at(p, 'Head')[1]; }); assert.ok(near < .35, `${near.toFixed(2)} m from the ball`); assert.ok(up > .25 && down < up - .25, `${up.toFixed(2)} to ${down.toFixed(2)}`); } });
});
describe('rebounds', () => {
  for (const [k, D] of Object.entries(BOARDS)) test(`${k}: sound, with his hands on the ball all the way down`, () => {
    sound('rebound-' + k); let was = null, had = 0; everybody('rebound-' + k, (t, p, tag, first) => { const b = t.G.ball, h = [b.x, b.y, b.z]; if (first) was = null; if (b.own !== p) { was = b.st === 'free' && !t.hidden ? h : null; return; } had++; const q = p.board; if (was) assert.ok(Math.hypot(...sub(h, was)) < .24, `${tag}: it jumps ${Math.hypot(...sub(h, was)).toFixed(2)} m`); was = h; if (q.t > .08) for (const i of [0, 1]) if (D.two || q.t > DOWN.join + .04 || i === (q.a.show.side > 0 ? 0 : 1)) assert.ok(gap(p, i, b) < .1, `${tag}: ${(gap(p, i, b) * 100).toFixed(0)} cm from the ball`); }); assert.ok(had > 100);
  });
  test('he is still in the air when he has it, comes down with it under his chin, and his elbows are out', () => { const t = new Take(L, CENTER, LIST.find(i => i.id === 'rebound-two')); let air = 0, wide = 0; record(t, () => { const { p, G } = t; if (G.ball.own !== p) return; const foot = Math.min(at(p, 'L Toe0')[1], at(p, 'R Toe0')[1]); if (p.board.t < .1 && foot > .12) air++; if (Math.abs(p.board.t - .36) < .02) wide = Math.hypot(...sub(at(p, 'L Forearm'), at(p, 'R Forearm'))); }); assert.ok(air > 2); assert.ok(wide > .55, `elbows ${wide.toFixed(2)} m apart`); });
  test('which one goes by where the ball comes and who is near', () => { const c = { wide: 0, behind: -.2, near: 3 }; assert.ok(often(chooseBoard, c).two > 700); assert.ok(often(chooseBoard, { ...c, near: .6 }).one > 500); assert.ok(often(chooseBoard, { ...c, behind: .15 }).back > 500); assert.ok(often(chooseBoard, { ...c, wide: .3 }).side > 300); assert.equal(often(chooseBoard, c).side, undefined); });
  for (const k of Object.keys(WAITING)) test(`${k}: sound`, () => sound('wait-' + k));
  test('he boxes out a man behind him, and only waits with nobody there', () => { const f = z => { const G = empty(), p = put(G.p[5], 0, HOOP - 3); G.poss = 0; if (z) put(G.p[0], 0, HOOP - 3 - z); Object.assign(G.ball, { st: 'free', own: null, x: 0, y: 4, z: HOOP - .5, t: .5, shot: { by: G.p[1], pts: 2, team: 0 } }); const F = G.posing.frame(p); G.arms.body(F, DT); return F.arm && F.arm.D.name; }; assert.equal(f(.7), WAITING.box.name); assert.equal(f(0), WAITING.ready.name); assert.equal(f(2), WAITING.ready.name); });
});
describe('steals', () => {
  for (const k of Object.keys(REACHES)) test(`${k}: sound, and his hand gets to where the ball is as he goes for it`, () => {
    sound('steal-' + k); const best = {}; everybody('steal-' + k, (t, p, tag) => { const q = p.rq; if (!q || !q.at || q.t < .13) return; const c = Math.cos(p.yaw), s = Math.sin(p.yaw), [l, u, w] = q.at, b = [p.x + c * l + s * w, u, p.z - s * l + c * w], id = tag.split(', ' + t.note)[0], near = Math.min(...[0, 1].map(i => Math.hypot(...sub(at(p, (i ? 'R' : 'L') + ' Hand'), b)))); best[id] = Math.min(best[id] ?? 9, near); });
    assert.equal(Object.keys(best).length, 4); for (const [id, d] of Object.entries(best)) assert.ok(d < .36, `${id}: no nearer than ${d.toFixed(2)} m`);
  });
  test('which one goes by where he is', () => { const c = { d: 1, held: 0, cross: 0, behind: 0 }; assert.deepEqual(Object.keys(often(chooseReach, c)), ['poke']); assert.ok(often(chooseReach, { ...c, behind: 1 }).behind > 700); assert.ok(often(chooseReach, { ...c, cross: .25 }).across > 500); const h = often(chooseReach, { ...c, held: 1, d: .8 }); assert.ok(h.slap > 200 && h.dig > 150); });
  test('a pass on its way by draws an arm out, and comes in from where he caught it', () => { sound('steal-pass', 12); const t = new Take(L, GUARD, LIST.find(i => i.id === 'steal-pass')); let out = 0, step = 0, was = null; record(t, () => { const { p, G } = t, b = G.ball; if (b.st === 'pass') { const h = at(p, 'L Hand'), k = at(p, 'R Hand'); out = Math.max(out, Math.hypot(h[0] - p.x, h[2] - p.z), Math.hypot(k[0] - p.x, k[2] - p.z)); } if (b.own === p) { if (was) step = Math.max(step, Math.hypot(b.x - was[0], b.y - was[1], b.z - was[2])); was = [b.x, b.y, b.z]; } }); assert.ok(out > .45, `${out}`); assert.ok(was && step < .2, `${step}`); });
});
test('choosing and drawing them rolls no dice of the game and moves nobody, nor the ball', () => {
  const G = game({ seed: 3, len: 30 }), kinds = new Set(); let rolls = 0, inside = false; const count = r => () => { if (inside) rolls++; return r(); }; G.rnd = count(G.rnd); G.acting.r = count(G.acting.r);
  const state = () => JSON.stringify([G.score, G.t, G.ball.st, G.ball.x, G.ball.y, G.ball.z, G.p.map(p => [p.x, p.z, p.yaw, p.stun, p.rt])]);
  for (const k of ['body', 'hands']) { const own = G.arms[k].bind(G.arms); G.arms[k] = (f, dt) => { const was = state(); inside = true; const r = own(f, dt); inside = false; assert.equal(state(), was, k); if (f.arm) kinds.add(f.arm.hands); return r; }; }
  for (let i = 0; i < 80 / DT && !G.over; i++) { G.step(DT); G.ev.length = 0; } assert.equal(rolls, 0); assert.ok(kinds.size >= 5, [...kinds].join());
});
