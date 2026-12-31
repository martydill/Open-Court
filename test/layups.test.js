// The drawn ways to finish at the rim, in src/animation/layups.js: nothing is forced, the ball stays in his hand and out of the rim, and each one fits the moment.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { LAYUPS } from '../src/animation/layups.js';
import { MOVES, chooseMove, moveOf, suits } from '../src/animation/moves.js';
import { strain } from '../src/animation/joints.js';
import { DT, HOOP, empty, put, until } from './helpers.js';

const DEG = 180 / Math.PI, RIM = .2286, BALL = .12, TOP = 3.048, sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); }, angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(unit(a), unit(b))))) * DEG;
const col = (r, n, j) => { const i = r.L.C[n] * 9; return [r.G[i + j], r.G[i + 3 + j], r.G[i + 6 + j]]; }, turnBy = (r, i, v) => [0, 1, 2].map(k => r.G[i * 9 + k * 3] * v[0] + r.G[i * 9 + k * 3 + 1] * v[1] + r.G[i * 9 + k * 3 + 2] * v[2]), at = (p, n) => p.rig.bone(n, [0, 0, 0]);
// each arm: how far the elbow is bent and what the pose costs the shoulder
function arm(p, i) { const q = i ? 'R' : 'L', U = at(p, q + ' UpperArm'), F = at(p, q + ' Forearm'), H = at(p, q + ' Hand'), r = p.rig; return { elbow: angle(sub(F, U), sub(H, F)), cost: strain(col(r, 'Spine2', 0), col(r, 'Spine2', 1), col(r, 'Spine2', 2), unit(sub(F, U)), unit(sub(H, F)), i ? -1 : 1) }; }
// from the middle of the ball to where it would lie in this hand
function gap(p, i, b) { const r = p.rig, A = r.L.arm[i], h = at(p, (i ? 'R' : 'L') + ' Hand'), n = unit(turnBy(r, A.Ha, A.pn)), f = unit(turnBy(r, A.Ha, A.hd)); return Math.hypot(...h.map((v, k) => v + n[k] * .142 + f[k] * .085 - [b.x, b.y, b.z][k])); }
// the ball as it is seen, which goes up with his shoulder
const seen = b => { const [x, y, z] = b.drawn || [b.x, b.y, b.z]; return { x, y, z }; };
const shin = (p, q) => Math.abs(Math.asin(dot(unit(sub(at(p, q + ' Foot'), at(p, q + ' Calf'))), col(p.rig, q + ' Thigh', 0)))) * DEG, knee = (p, q) => { const s = unit(sub(at(p, q + ' Foot'), at(p, q + ' Calf'))); return Math.atan2(-dot(s, col(p.rig, q + ' Thigh', 2)), -dot(s, col(p.rig, q + ' Thigh', 1))) * DEG; };
// goes in for one from (x, d in front of the hoop) and calls each(G, p, a) every step until he is down
function finish(k, d, x, { left = false, man = 0 } = {}, each = () => {}) {
  const G = empty({}), p = put(G.p[man], x, HOOP - d), l = Math.hypot(x, d), v = k === 'power' ? 1.5 : 4.4; p.yaw = Math.atan2(-x, d); G.poss = 0; G.give(p, 'hold'); G.poseAll(DT); G.flight.step(DT); p.vx = -x / l * v; p.vz = d / l * v;
  G.shooting.handed = () => left; G.shooting.layup(p, { k, side: left ? 1 : -1 }); const a = p.act; until(G, () => p.act !== a, 4, () => { if (p.act === a) each(G, p, a); }); return { G, p, a };
}
// from everywhere it is used, with either hand, by a guard and a center
function everywhere(k, each) {
  const from = k === 'reverse' ? [[1, 2.6], [1.6, 2.2], [2.4, 2.7]].flatMap(([d, x]) => [[d, x], [d, -x]]) : k === 'power' ? [[1.2, 0], [1.8, .6], [1.5, -.9]] : [[2.4, 0], [3.4, 1.5], [3.4, -1.5], [4.4, 0]];
  for (const [d, x] of from) for (const left of [false, true]) for (const man of [0, 4]) finish(k, d, x, { left, man }, (G, p, a) => each(G, p, a, `${k}, ${left ? 'left' : 'right'}, player ${man}, from ${x}, ${d} at ${a.t.toFixed(2)}`));
}

const OWN = ['euro', 'under']; // these two are never picked from the slot: he does the one to get round a man, and the other after a fake

describe('drawn layups', () => {
  test('every one has a place in the table, and paths that run forward in time', () => {
    for (const [k, D] of Object.entries(LAYUPS)) {
      if (!OWN.includes(k)) assert.equal(MOVES[k].slot, 'finish', k); assert.equal(moveOf({ name: 'layup', kind: k }), MOVES[k]); for (const f of ['ball', 'free', 'turn', 'lean', 'bend', 'legs', 'go']) if (D[f]) D[f].forEach((r, i) => { assert.ok(!i || r[0] > D[f][i - 1][0], `${k}: ${f}`); assert.equal(r.length, { ball: 6, free: 5, legs: 5 }[f] || 2, `${k}: ${f}`); });
      assert.ok(D.ball.at(-1)[0] > MOVES[k].rel && D.off < MOVES[k].rel, `${k}: one hand lets it go, and follows through`);
    }
  });
  for (const k of OWN) test(`${k}: the shooting knee stays up through release and comes down for landing`, () => {
    for (const left of [false, true]) for (const man of [0, 4]) {
      let drive = 0, landing = false;
      finish(k, 3, 0, { left, man }, (G, p, a) => {
        const rise = (at(p, left ? 'L Calf' : 'R Calf')[1] - at(p, left ? 'R Calf' : 'L Calf')[1]) / p.s;
        if (a.t >= a.rel - .13 && a.t <= a.rel) { assert.ok(rise > .13, `${k} at ${a.t}: knee lead ${rise}`); drive++; }
        if (a.t >= MOVES[k].land && !landing) { assert.ok(Math.abs(rise) < .08); landing = true; }
      });
      assert.ok(drive && landing);
    }
  });
  test('the finger roll keeps the knee high and lets the free arm swing back past the chest', () => {
    for (const left of [false, true]) {
      let reach = false, follow = false;
      finish('roll', 3, 0, { left }, (G, p, a) => {
        const hand = at(p, left ? 'R Hand' : 'L Hand'), chest = at(p, 'Spine2');
        const ahead = (hand[0] - chest[0]) * Math.sin(p.yaw) + (hand[2] - chest[2]) * Math.cos(p.yaw);
        if (a.t > .73 && a.t < .82 && ahead > .20 * p.s) reach = true;
        if (a.t >= a.rel && a.t < a.rel + .08) {
          const knee = at(p, left ? 'L Calf' : 'R Calf'), other = at(p, left ? 'R Calf' : 'L Calf');
          if (reach && ahead < 0 && knee[1] > other[1] + .15 * p.s) follow = true;
        }
      });
      assert.ok(follow);
    }
  });
  for (const k of Object.keys(LAYUPS)) test(`${k}: no joint is forced, and the ball never leaves his hand until he lets it go`, () => {
    everywhere(k, (G, p, a, tag) => {
      for (const i of [0, 1]) { const m = arm(p, i), q = i ? 'R' : 'L'; assert.ok(m.elbow < 136, `${tag}: ${q} elbow jammed at ${m.elbow.toFixed(0)}`); if (a.t > a.t0 + .15) assert.ok(m.cost < .6, `${tag}: ${q} shoulder strained by ${m.cost.toFixed(2)}`); assert.ok(shin(p, q) < 20, `${tag}: ${q} shin`); assert.ok(knee(p, q) > -12 && knee(p, q) < 135, `${tag}: ${q} knee`); }
      if (!a.done && a.t > a.t0 + .22) { const g = gap(p, a.hand, seen(G.ball)); assert.ok(g < .045, `${tag}: ${(g * 100).toFixed(0)} cm from his hand`); }
    });
  });
  for (const k of Object.keys(LAYUPS)) test(`${k}: ball and head stay clear of the rim, the net and the board`, () => {
    everywhere(k, (G, p, a, tag) => {
      const b = seen(G.ball), h = at(p, 'Head'); if (!a.done) { assert.ok(Math.hypot(Math.hypot(b.x, b.z - HOOP) - RIM, b.y - TOP) > BALL + .02, `${tag}: the ball is in the rim`); assert.ok(Math.hypot(b.x - h[0], b.y - h[1] - .1, b.z - h[2]) > BALL + .11, `${tag}: the ball is in his face`); }
      if (h[1] + .22 > 2.55) assert.ok(Math.hypot(h[0], h[2] - HOOP) > RIM + .12, `${tag}: his head is in the net`); assert.ok(h[2] < HOOP + .38 || h[1] + .22 < 2.9, `${tag}: his head is in the board`);
    });
  });
  test('he lets it go beside the hoop, and past it in a reverse', () => {
    for (const [k, D] of Object.entries(LAYUPS)) for (const x of [-1.6, 1.6]) { let out = null; finish(k, k === 'power' ? 1.2 : 2.6, x, {}, (G, p, a) => { if (!a.done) out = [G.ball.x, G.ball.y, HOOP - G.ball.z]; }); assert.ok(Math.hypot(out[0], out[2]) < .95, `${k} from ${Math.hypot(out[0], out[2]).toFixed(2)} m`); assert.ok(out[1] > 2.4, `${k} at ${out[1].toFixed(2)} m`); assert.equal(Math.sign(out[0]), D.across ? -Math.sign(x) : Math.sign(x), k); }
  });
  test('they look different: at the top, no two have the ball and the legs in the same place', () => {
    const pose = {}; for (const k in LAYUPS) finish(k, k === 'power' ? 1.5 : 3, k === 'reverse' ? 2 : 0, {}, (G, p, a) => { if (!pose[k] && a.t >= a.rel - .10) { const o = at(p, 'Spine2'), c = Math.cos(p.yaw), s = Math.sin(p.yaw), g = a.hand ? -1 : 1, rel = v => { const e = sub(v, o); return [(c * e[0] - s * e[2]) * g, e[1], s * e[0] + c * e[2]]; }; pose[k] = [[G.ball.x, G.ball.y, G.ball.z], ...['Hand', 'Foot'].flatMap(n => (a.hand ? ['R', 'L'] : ['L', 'R']).map(q => at(p, `${q} ${n}`)))].flatMap(rel); } });
    const K = Object.keys(pose); for (const i of K) for (const j of K) if (i < j) { const far = Math.hypot(...sub(pose[i], pose[j])); assert.ok(far > .25, `${i} and ${j} are ${far.toFixed(2)} m apart`); }
  });
});

describe('which one', () => {
  const now = (o = {}) => ({ d: 3.4, con: 0, near: 3, speed: 4, side: .2, fin: 80, jmp: 80, big: 0, ...o }), open = s => Object.keys(LAYUPS).filter(k => MOVES[k].slot && suits(MOVES[k], s)), share = (k, s) => { let n = 0; for (let i = 0; i < 200; i++) if (chooseMove('finish', s, () => (i + .5) / 200) === k) n++; return n / 200; };
  test('a plain one is always there', () => { assert.equal(Object.values(MOVES).find(m => m.slot === 'finish'), MOVES.layup); assert.equal(MOVES.layup.when, undefined); assert.equal(chooseMove('finish', now({ fin: 30, jmp: 30, d: 3.4 }), () => .99), 'layup'); });
  test('round or away from a blocker only when there is one', () => { for (const k of ['scoop', 'clutch']) { assert.ok(!open(now()).includes(k), k); assert.ok(open(now({ con: .6 })).includes(k), k); } assert.ok(share('roll', now()) > share('roll', now({ con: .7 }))); });
  test('a reverse only from the side', () => { assert.ok(!open(now()).includes('reverse')); assert.ok(open(now({ side: 1.2 })).includes('reverse')); assert.ok(share('reverse', now({ side: 1.3 })) > .25); });
  test('off two feet only close in and slow, and more often for a big man', () => { assert.ok(!open(now()).includes('power')); const s = { d: 1.4, speed: 1 }; assert.ok(open(now(s)).includes('power')); assert.ok(share('power', now({ ...s, big: 1 })) > share('power', now(s))); });
  test('in a game, he takes one that fits', () => { const G = empty({}), p = put(G.p[0], 0, HOOP - 3.4); G.give(p, 'hold'); const s = G.finishing.situation(p, 3.4, 4, .1, 3); for (const f of ['d', 'speed', 'con', 'near', 'side', 'fin', 'jmp', 'big']) assert.ok(Number.isFinite(s[f]), f); G.acting.r = () => 0; assert.equal(G.shooting.finish(p, s), null, 'a plain one'); G.acting.r = () => .6; const f = G.shooting.finish(p, s); assert.ok(f && suits(MOVES[f.k], s)); });
});
