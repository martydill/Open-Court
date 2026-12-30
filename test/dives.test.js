// Going to the floor, in src/animation/dives.js: nothing is forced or goes through the floor, his hands get to the ball, and he is on his feet again at the end.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { TEAMS } from '../src/game/league.js';
import { DIVES, DOWN, FALLS, LIE, MEET, SEAT, SITS, STANDS, UP, fallen, lying, tug } from '../src/animation/dives.js';
import { strain } from '../src/animation/joints.js';
import { Take, catalogue, record } from '../src/debug/takes.js';
import { DT, empty, lib, put } from './helpers.js';

const DEG = 180 / Math.PI, L = lib(), LIST = catalogue(L), GUARD = TEAMS[0].roster[0], CENTER = TEAMS[3].roster[4], sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
const at = (p, n) => p.rig.bone(n, [0, 0, 0]), col = (r, n, j) => { const i = r.L.C[n] * 9; return [r.G[i + j], r.G[i + 3 + j], r.G[i + 6 + j]]; };
const arm = (p, i) => { const q = i ? 'R' : 'L', U = at(p, q + ' UpperArm'), F = at(p, q + ' Forearm'), u = unit(sub(F, U)), f = unit(sub(at(p, q + ' Hand'), F)); return { elbow: Math.acos(Math.max(-1, Math.min(1, dot(u, f)))) * DEG, cost: strain(...[0, 1, 2].map(j => col(p.rig, 'Spine2', j)), u, f, i ? -1 : 1) }; };
const knee = (p, i) => { const q = i ? 'R ' : 'L ', s = unit(sub(at(p, q + 'Foot'), at(p, q + 'Calf'))); return Math.atan2(-dot(s, col(p.rig, q + 'Thigh', 2)), -dot(s, col(p.rig, q + 'Thigh', 1))) * DEG; };
// a small man and a big one, to either side
function everybody(id, each) { for (const [n, man] of [['guard', GUARD], ['center', CENTER]]) for (const mirror of [false, true]) { const t = new Take(L, man, LIST.find(i => i.id === id), mirror); record(t, () => each(t, t.p, `${id}, ${n}${mirror ? ', mirrored' : ''}, at ${t.t.toFixed(2)}`)); } }
function sound(id) { everybody(id, (t, p, tag) => { if (t.t < 0) return; for (const i of [0, 1]) { const m = arm(p, i), k = knee(p, i); assert.ok(m.elbow < 143.5, `${tag}: elbow jammed at ${m.elbow.toFixed(0)}`); assert.ok(m.cost < 5, `${tag}: shoulder strained by ${m.cost.toFixed(2)}`); assert.ok(k > -1 && k < 142, `${tag}: knee at ${k.toFixed(0)}`); } for (const n of ['Head', 'Pelvis', 'Spine2', 'L Calf', 'R Calf', 'L Hand', 'R Hand', 'L Forearm', 'R Forearm']) assert.ok(at(p, n)[1] > .015, `${tag}: ${n} at ${at(p, n)[1].toFixed(3)} m`); }); }

test('the table: times run forward, everything starts and ends on his feet', () => { for (const [k, D] of Object.entries(DIVES)) { for (const f of ['body', 'legs']) { D[f].forEach((r, i) => assert.ok(!i || r[0] > D[f][i - 1][0], `${k}: ${f}`)); assert.equal(D[f].at(-1)[0], UP); } const e = lying({ kind: k, t: UP }), d = lying({ kind: k, t: LIE }); assert.ok(Math.abs(e.tip) < .01 && e.air === 0, k); assert.ok(d.tip * DEG > 75 && d.air === 0, k); } assert.ok(DOWN < MEET && MEET < LIE && LIE < UP); });
describe('on the floor', () => {
  for (const k of [...Object.keys(DIVES), 'pass']) test(`${k}: joints hold and nothing goes through the floor`, () => sound('dive-' + k));
  for (const k of Object.keys(DIVES)) test(`${k}: flat on the floor, then up again`, () => {
    let low = 9, last = 0; everybody('dive-' + k, (t, p) => { const a = p.act, y = at(p, 'Pelvis')[1]; if (a && a.name === 'dive' && a.t > .5 && a.t < LIE) { low = Math.min(low, y); assert.ok(y < .55, `hips at ${y.toFixed(2)}`); assert.ok(at(p, 'Head')[1] < .75); } last = y; }); assert.ok(low < .4, `${low.toFixed(2)}`); assert.ok(last > .8, `${last.toFixed(2)}`);
  });
  test('he doesn\'t jump from one place to another', () => { for (const k of Object.keys(DIVES)) { let was = null, tag0 = ''; everybody('dive-' + k, (t, p, tag) => { const h = at(p, 'Pelvis'), who = tag.split(', at')[0]; if (who === tag0 && was) assert.ok(Math.hypot(...sub(h, was)) < .135, `${tag}: ${Math.hypot(...sub(h, was)).toFixed(2)} m`); was = h; tag0 = who; }); } });
  test('his hands are on the ball while he has it', () => { let n = 0; everybody('dive-pass', (t, p, tag) => { const b = t.G.ball; if (!t.G.scramble.down(p) || p.act.held < .3) return; n++; for (const q of ['L Hand', 'R Hand']) { const d = Math.hypot(...sub(at(p, q), [b.x, b.y, b.z])); assert.ok(d < .24, `${tag}: ${q} ${d.toFixed(2)} m from it`); } }); assert.ok(n > 60); });
});
describe('knocked down', () => {
  test('the table: times run forward, everything starts and ends on his feet', () => { for (const [k, D] of Object.entries(FALLS)) { for (const f of ['body', 'legs']) { D[f].forEach((r, i) => assert.ok(!i || r[0] > D[f][i - 1][0], `${k}: ${f}`)); assert.equal(D[f].at(-1)[0], STANDS); } const e = fallen({ kind: k, t: STANDS }); assert.ok(Math.abs(e.tip) < .01 && e.air === 0, k); assert.ok(fallen({ kind: k, t: SEAT }).tip < -.7, `${k}: backwards`); } });
  for (const k of Object.keys(FALLS)) test(`${k}: joints hold and nothing goes through the floor`, () => sound('fall-' + k));
  for (const k of Object.keys(FALLS)) test(`${k}: he sits on the floor, his feet in front of him, and gets up`, () => { let n = 0, last = 0; everybody('fall-' + k, (t, p, tag) => { const a = p.act, y = at(p, 'Pelvis')[1]; if (a && a.name === 'fall' && a.t > SEAT + .05 && a.t < SITS) { n++; assert.ok(y < .3, `${tag}: hips at ${y.toFixed(2)}`); assert.ok(at(p, 'Head')[1] > .25, `${tag}: his head hits the floor`); } last = y; }); assert.ok(n > 200); assert.ok(last > .8, `${last.toFixed(2)}`); });
  for (const k of [...Object.keys(FALLS).map(k => 'fall-' + k), ...Object.keys(DIVES).map(k => 'dive-' + k)]) test(`${k}: he leans on his palms and not on the backs of his hands`, () => {
    let n = 0; everybody(k, (t, p, tag) => { const a = p.act, fall = a && a.name === 'fall'; if (!a || (fall ? a.t < SEAT + .1 || a.t > SITS : a.name !== 'dive' || a.t < .5 || a.t > LIE)) return; for (const i of [0, 1]) { if (at(p, i ? 'R Hand' : 'L Hand')[1] > .1) continue; n++; const A = p.rig.L.arm[i], down = dot([3, 4, 5].map(j => p.rig.G[A.Ha * 9 + j]), Array.from(A.pn)); assert.ok(down < -.85, `${tag}: the palm looks ${down.toFixed(2)} up`); } }); assert.ok(n > 100, `${n}`);
  });
});
describe('a held ball', () => {
  test('the low tie follows the ball where it is drawn', () => {
    let seen = 0;
    everybody('held-low', (t, p, tag) => {
      const { ball, scramble } = t.G;
      if (!scramble.tie || scramble.tie.t < .45 || !ball.drawn) return;
      for (const q of ['L Hand', 'R Hand']) {
        const d = Math.hypot(...sub(at(p, q), ball.drawn));
        assert.ok(d < .21, `${tag}: ${q} is ${d.toFixed(2)} m from the visible ball`);
      }
      seen++;
    });
    assert.ok(seen > 10);
  });
  for (const k of ['held', 'held-low']) test(`${k}: joints hold`, () => sound(k));
  for (const low of [false, true]) test(low ? 'all four hands are on it with one of them on the floor' : 'all four hands are on it, and the two keep their heads apart', () => {
    const G = empty(), a = put(G.p[0], 0, -.6), c = put(G.p[5], 0, .6); G.phase = 'live'; Object.assign(G.ball, { x: 0, y: low ? .12 : 1.1, z: 0 }); if (low) { a.z = -1.9; assert.ok(G.scramble.dive(a, 'flat')); G.scramble.touch = () => false; for (let i = 0; i < 27; i++) G.step(DT); }
    G.scramble.grab(a, c); for (let i = 0; i < 42; i++) { G.step(DT); if (i < 24) continue; const b = G.ball; for (const p of [a, c]) for (const q of ['L Hand', 'R Hand']) { const d = Math.hypot(...sub(at(p, q), [b.x, b.y, b.z])); assert.ok(d < .26, `${p === a ? 'first' : 'second'} man, ${q}: ${d.toFixed(2)} m`); } assert.ok(Math.hypot(...sub(at(a, 'Head'), at(c, 'Head'))) > (low ? .3 : .24), 'their heads touch'); }
  });
  test('they pull against each other', () => { const w = [0, 1, 2, 3, 4, 5].map(i => .4 + i * .07); assert.ok(w.some(t => Math.abs(tug(t, false, 1).twist) > .05)); for (const t of w) assert.ok(Math.abs(tug(t, false, 1).twist + tug(t, false, -1).twist) < 1e-9); });
});
