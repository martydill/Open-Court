// The drawn jump shots and each player's own way of shooting, in src/animation/jumpers.js: nothing is forced, the ball stays in his hand and out of his
// face, it is let go as high as ever, and each kind fits the moment.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { ENDS, JUMPERS, KICKS } from '../src/animation/jumpers.js';
import { MOVES, askedMove, chooseMove, suits } from '../src/animation/moves.js';
import { strain } from '../src/animation/joints.js';
import { TEAMS } from '../src/game/league.js';
import { DT, HOOP, empty, put, until } from './helpers.js';

const everyone = TEAMS.flatMap(t => t.roster), DEG = 180 / Math.PI, sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); }, angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(unit(a), unit(b))))) * DEG;
const col = (r, n, j) => { const i = r.L.C[n] * 9; return [r.G[i + j], r.G[i + 3 + j], r.G[i + 6 + j]]; }, turnBy = (r, i, v) => [0, 1, 2].map(k => r.G[i * 9 + k * 3] * v[0] + r.G[i * 9 + k * 3 + 1] * v[1] + r.G[i * 9 + k * 3 + 2] * v[2]), at = (p, n) => p.rig.bone(n, [0, 0, 0]);
// each arm: how far the elbow is bent and what the pose costs the shoulder
function arm(p, i) { const q = i ? 'R' : 'L', U = at(p, q + ' UpperArm'), F = at(p, q + ' Forearm'), H = at(p, q + ' Hand'), r = p.rig; return { elbow: angle(sub(F, U), sub(H, F)), cost: strain(col(r, 'Spine2', 0), col(r, 'Spine2', 1), col(r, 'Spine2', 2), unit(sub(F, U)), unit(sub(H, F)), i ? -1 : 1) }; }
// from the middle of the ball to where it would lie in this hand
function gap(p, i, b) { const r = p.rig, A = r.L.arm[i], h = at(p, (i ? 'R' : 'L') + ' Hand'), n = unit(turnBy(r, A.Ha, A.pn)), f = unit(turnBy(r, A.Ha, A.hd)); return Math.hypot(...h.map((v, k) => v + n[k] * .142 + f[k] * .085 - [b.x, b.y, b.z][k])); }
const shin = (p, q) => Math.abs(Math.asin(dot(unit(sub(at(p, q + ' Foot'), at(p, q + ' Calf'))), col(p.rig, q + ' Thigh', 0)))) * DEG, knee = (p, q) => { const s = unit(sub(at(p, q + ' Foot'), at(p, q + ' Calf'))); return Math.atan2(-dot(s, col(p.rig, q + ' Thigh', 2)), -dot(s, col(p.rig, q + ' Thigh', 1))) * DEG; };
const PLAIN = { one: .5, hi: 0, out: .02, side: 0, flare: 0, dip: .5, tempo: 1, arc: 0, hold: 1, kick: 'still', amt: .7, end: 'guide', turn: 0, back: 0 };
// one shot of this kind; sway: 1 if he drifts to his free hand's side. Calls each(G, p, a) every step until he is done
function shoot(kind, { left = false, man = 0, form = {}, sway = 1 } = {}, each = () => {}) {
  const G = empty({}), p = put(G.p[man], 0, HOOP - 5, { off: false }); p.yaw = 0; p.pl = { ...p.pl, left, form: { ...PLAIN, ...form } }; G.poss = 0; G.give(p, 'hold'); for (let i = 0; i < 20; i++) { G.poseAll(DT); G.flight.step(DT); }
  p.vx = kind === 'drift' ? 2.6 * sway * (left ? -1 : 1) : 0; G.shooting.pick = () => kind; G.shooting.shoot(p); const a = p.act; until(G, () => p.act !== a, 4, () => { if (p.act === a) each(G, p, a); }); return { G, p, a };
}
function sound(kind, form, sway = 1) {
  const kn = kind + ' ' + JSON.stringify(form); let last = null; for (const left of [false, true]) for (const man of [0, 4]) shoot(kind, { left, man, form, sway }, (G, p, a) => {
    const tag = `${kn}, ${left ? 'left' : 'right'}, player ${man}, at ${a.t.toFixed(2)}`, b = G.ball, h = at(p, 'Head'); last = a;
    for (const i of [0, 1]) { const m = arm(p, i), q = i ? 'R' : 'L'; assert.ok(m.elbow < 138, `${tag}: ${q} elbow jammed at ${m.elbow.toFixed(0)}`); if (a.t > .12) assert.ok(m.cost < .6, `${tag}: ${q} shoulder strained by ${m.cost.toFixed(2)}`); assert.ok(shin(p, q) < 15, `${tag}: ${q} shin`); assert.ok(knee(p, q) > -8 && knee(p, q) < 125, `${tag}: ${q} knee at ${knee(p, q).toFixed(0)}`); assert.ok(at(p, q + ' Toe0')[1] > -.02, `${tag}: ${q} foot in the floor`); }
    if (a.done || a.t < .2) return; const g = gap(p, a.hand, b); assert.ok(g < (a.t < .6 ? .075 : .10), `${tag}: ${(g * 100).toFixed(0)} cm from his hand`); if (a.t < .58) assert.ok(gap(p, 1 - a.hand, b) < .13, `${tag}: the free hand is off the ball`); assert.ok(Math.hypot(b.x - h[0], b.y - h[1] - .1, b.z - h[2]) > .25, `${tag}: the ball is in his face`);
  }); assert.ok(last);
}
// everything about how he looks at one moment, from the middle of his chest and the way he faces
const pose = (p, a) => { const o = at(p, 'Pelvis'), c = Math.cos(p.yaw), s = Math.sin(p.yaw), g = a.hand ? -1 : 1; return [o[1], ...['Spine2', 'L Hand', 'R Hand', 'L Foot', 'R Foot'].flatMap(n => { const e = sub(at(p, n), o); return [(c * e[0] - s * e[2]) * g, e[1], s * e[0] + c * e[2]]; })]; };
const moments = (kind, o) => { const out = []; shoot(kind, o, (G, p, a) => { for (const t of [.52, .74, .90]) if (a.t >= t && a.t < t + a.rate * DT) out.push(pose(p, a)); }); return out; }, apart = (a, b) => Math.max(...a.map((v, i) => Math.hypot(...sub(v, b[i]))));

describe('drawn jump shots', () => {
  test('every one has a place in the table, and keys that run forward in time', () => {
    for (const [k, J] of Object.entries(JUMPERS)) { assert.equal(MOVES[k].slot, 'jumper', k); for (const [f, n] of [['lean', 2], ['bend', 2], ['tip', 2], ['turn', 2], ['legs', 5], ['set', 4]]) if (J[f]) J[f].forEach((r, i) => { assert.ok(!i || r[0] > J[f][i - 1][0], `${k}: ${f}`); assert.equal(r.length, n, `${k}: ${f}`); }); }
  });
  test('they let it go when a plain one does, so the user’s timing is the same', () => { for (const k in JUMPERS) assert.equal(MOVES[k].rel, MOVES.jumper.rel, k); });
  for (const k of Object.keys(JUMPERS)) test(`${k}: no joint is forced, and the ball stays in his hands and out of his face`, () => { sound(k, {}); if (JUMPERS[k].sway) sound(k, {}, -1); });
  test('no two look the same', () => { const all = [null, 'fade', ...Object.keys(JUMPERS)].map(k => [k || 'jumper', moments(k || 'jumper')]); for (const [a, x] of all) for (const [b, y] of all) if (a < b) assert.ok(apart(x, y) > .15, `${a} and ${b} are ${apart(x, y).toFixed(2)} m apart`); });
  test('the ball leaves about as high as from a plain one', () => { const top = k => { let y = 0; shoot(k, {}, (G, p, a) => { if (!a.done) y = G.ball.y; }); return y; }, y = top('jumper'); for (const k in JUMPERS) assert.ok(Math.abs(top(k) - y) < (k === 'quick' ? .25 : .12), `${k}: ${top(k).toFixed(2)} and ${y.toFixed(2)}`); });
  test('where they carry him: on with his run, to the side, at his man, or away', () => {
    const go = (k, o) => { const { p } = shoot(k, o); return [p.x, p.z - (HOOP - 5)]; }; assert.ok(go('leaner')[1] > .25); assert.ok(go('onefoot')[1] < -.4); assert.ok(Math.abs(go('over')[1] - go('jumper')[1]) < .05); assert.ok(go('drift')[0] > .5); assert.ok(go('drift', { sway: -1 })[0] < -.5);
  });
  test('off one foot, the knee on his shooting side is up and the other leg hangs', () => { for (const left of [false, true]) shoot('onefoot', { left }, (G, p, a) => { if (a.t < .6 || a.t > .7) return; const [up, dn] = left ? ['L', 'R'] : ['R', 'L']; assert.ok(at(p, up + ' Calf')[1] > at(p, dn + ' Calf')[1] + .25); }); });
});

describe('a player’s own way of shooting', () => {
  for (const kick in KICKS) test(`legs, ${kick}: nothing is forced`, () => sound('jumper', { kick, amt: 1 }));
  for (const end of ENDS) test(`follow-through, ${end}: nothing is forced`, () => sound('jumper', { end }));
  test('nor when he turns his body or takes the ball back over his head, however he shoots otherwise', () => { for (const one of [0, 1]) for (const f of [{ turn: .4, back: 1 }, { back: 1, out: -.045, hi: -.085 }, { back: 1, out: .105, hi: .065, side: -.045 }]) sound('jumper', { one, ...f }); });
  test('how far back he takes it shows', () => { assert.ok(apart(moments('jumper', { form: { one: 0 } }), moments('jumper', { form: { one: 0, back: 1 } })) > .06); });
  test('no two ways of using his legs or of following through look the same', () => { for (const [f, l] of [['kick', Object.keys(KICKS)], ['end', ENDS]]) { const all = l.map(k => moments('jumper', { form: { amt: 1, [f]: k } })); for (let i = 0; i < l.length; i++) for (let j = 0; j < i; j++) assert.ok(apart(all[i], all[j]) > .06, `${l[i]} and ${l[j]} are ${apart(all[i], all[j]).toFixed(2)} m apart`); } });
  test('every one of them is used by somebody', () => { for (const k in KICKS) assert.ok(everyone.some(p => p.form.kick === k), k); for (const k of ENDS) assert.ok(everyone.some(p => p.form.end === k), k); assert.ok(new Set(everyone.map(p => `${p.form.kick} ${p.form.end}`)).size > 20); });
  test('a player from an old file, without the newer parts, still shoots', () => { const G = empty({}), p = put(G.p[0], 0, HOOP - 5), { end, turn, back, ...old } = p.pl.form; p.pl = { ...p.pl, form: old }; G.poss = 0; G.give(p, 'hold'); G.shooting.shoot(p); const a = p.act; until(G, () => p.act !== a, 4); assert.ok([...p.rig.P].every(Number.isFinite)); });
});

// In photographs of real shooters the chest is close to square and the legs hang nearly straight; in measurements of them, the knees bend by 65 to 70 degrees on average before the jump
describe('as real shooters stand', () => {
  const way = (p, q) => { const v = sub(at(p, 'L ' + q), at(p, 'R ' + q)); return Math.abs(Math.atan2(-v[2], v[0])) * DEG; }, both = p => [knee(p, 'L'), knee(p, 'R')];
  const look = (kind, o) => { const l = []; for (const left of [false, true]) shoot(kind, { left, ...o }, (G, p, a) => l.push({ t: a.t - a.ph, knees: both(p), hips: way(p, 'Thigh'), chest: way(p, 'UpperArm') })); return l; }, most = (l, a, b, f) => Math.max(...l.filter(m => m.t >= a && m.t <= b).map(f));
  test('square to the hoop from the floor to the landing', () => { for (const [form, d] of [[{}, 0], [{ turn: .4 }, 14]]) { const l = look('jumper', { form }); assert.ok(most(l, 0, 1.2, m => m.chest) < 12 + d, 'chest'); assert.ok(most(l, 0, 1.2, m => m.hips) < 22 + d, 'hips'); } });
  test('neither too low before it nor after it', () => { const l = look('jumper'), low = most(l, 0, .35, m => Math.max(...m.knees)); assert.ok(low > 50 && low < 68, `${low.toFixed(0)} degrees`); assert.ok(most(l, .98, 1.2, m => Math.max(...m.knees)) < 58); });
  test('legs nearly straight in the air', () => { for (const k of ['jumper', 'over', 'quick']) assert.ok(most(look(k), .62, .85, m => Math.max(...m.knees)) < 32, k); });
  test('and no heel kicked up high on a pull-up', () => { assert.ok(most(look('pullup'), .5, .9, m => Math.max(...m.knees)) < 45); });
  test('a bent leg goes back behind him, not out to the side', () => {
    const aside = (kind, o) => { let n = 0; for (const left of [false, true]) shoot(kind, { left, ...o }, (G, p, a) => { const t = a.t - a.ph, c = Math.cos(p.yaw), s = Math.sin(p.yaw); if (t < .6 || t > .85) return; for (const q of ['L', 'R']) { const e = unit(sub(at(p, q + ' Foot'), at(p, q + ' Calf'))); n = Math.max(n, Math.abs(Math.asin(c * e[0] - s * e[2])) * DEG); } }); return n; };
    for (const k of ['jumper', 'fade', ...Object.keys(JUMPERS)]) assert.ok(aside(k) < (JUMPERS[k]?.point ? 22 : 12), `${k}: ${aside(k).toFixed(0)} degrees`); for (const kick in KICKS) assert.ok(aside('jumper', { form: { kick, amt: 1 } }) < 12, kick);
  });
  // In photographs of good shooters the ball waits over the forehead, and then the arm goes up steeply beside the head and stays there. The captured one was pushed out ahead of him, off to the side and only half as high
  const reach = (kind, form = {}) => { const l = []; for (const left of [false, true]) for (const man of [0, 4]) shoot(kind, { left, man, form }, (G, p, a) => { const c = Math.cos(p.yaw), s = Math.sin(p.yaw), g = a.hand ? -1 : 1, q = a.hand ? 'R' : 'L', from = (v, o) => { const d = sub(v, o); return [g * (c * d[0] - s * d[2]) / p.s, d[1] / p.s, (s * d[0] + c * d[2]) / p.s]; }, [U, F, H, N] = ['UpperArm', 'Forearm', 'Hand'].map(n => at(p, `${q} ${n}`)).concat([at(p, 'Head')]), w = from(H, U), b = G.ball; l.push({ t: a.t, done: a.done, land: a.land, up: Math.asin(w[1] / Math.hypot(...w)) * DEG, side: from(H, N)[0], elbow: arm(p, a.hand).elbow, upper: from(F, U)[1], ball: from([b.x, b.y, b.z], N) }); }); return l; };
  test('jump shot follow-through reaches forward as the wrist folds', () => {
    for (const left of [false, true]) {
      let frames = 0;
      shoot('jumper', { left }, (G, p, a) => {
        if (a.t < .76 || a.t > .82) return;
        const q = left ? 'L' : 'R', arm = sub(at(p, q + ' Hand'), at(p, q + ' UpperArm'));
        assert.ok(arm[2] > .26 * p.s);
        frames++;
      });
      assert.ok(frames);
    }
  });
  test('the ball waits over his forehead, with his elbow up under it', () => { const l = reach('jumper').filter(m => m.t > .50 && m.t < .54); assert.ok(l.length); for (const m of l) { const [x, y, z] = m.ball.map(v => v * 100); assert.ok(x > 5 && x < 22 && y > 33 && y < 50 && z > 8 && z < 26, `${x.toFixed(0)}, ${y.toFixed(0)}, ${z.toFixed(0)} cm from his head`); assert.ok(m.upper > 0, 'elbow under his shoulder'); } });
  for (const [k, form] of [['jumper', {}], ['jumper', { out: .105, side: .045, hi: -.085, one: 1 }], ['jumper', { out: .105, side: .045, hi: .065, one: 0, flare: 1 }], ['pullup', {}], ['over', {}], ['quick', {}]]) test(`${k} ${JSON.stringify(form)}: he lets go with his arm up beside his head, and leaves it there until he lands`, () => {
    let n = 0; for (const m of reach(k, form)) if (m.t > .63 && m.t < m.land - .12) { n++; const tag = `at ${m.t.toFixed(2)}`; assert.ok(m.up > 58 && m.up < 82, `arm ${m.up.toFixed(0)} degrees up ${tag}`); assert.ok(m.side > .08 && m.side < .26, `hand ${(m.side * 100).toFixed(0)} cm to the side of his head ${tag}`); if (m.done && m.t > .68) assert.ok(m.elbow < 32, `elbow bent ${m.elbow.toFixed(0)} degrees ${tag}`); } assert.ok(n > 30);
  });
  test('his hips come down smoothly when he breaks a shot off', () => { const G = empty({}), p = put(G.p[0], 0, HOOP - 5); p.pl = { ...p.pl, form: PLAIN }; G.poss = 0; G.give(p, 'hold'); G.shooting.shoot(p); while (p.act.t < .24) G.step(DT); p.act = null; G.give(p, 'hold'); let y = at(p, 'Pelvis')[1]; for (let i = 0; i < 20; i++) { G.poseAll(DT); const n = at(p, 'Pelvis')[1]; assert.ok(Math.abs(n - y) < .02, `${((n - y) * 100).toFixed(1)} cm in a frame`); y = n; } });
});

describe('which one', () => {
  const now = (o = {}) => ({ d: 5, con: 0, mid: 85, back: 0, post: 0, fond: 0, run: 0, cross: 0, spot: 0, one: .5, ...o }), open = s => Object.keys(MOVES).filter(k => MOVES[k].slot === 'jumper' && suits(MOVES[k], s)), share = (k, s) => { let n = 0; for (let i = 0; i < 200; i++) if (chooseMove('jumper', s, () => (i + .5) / 200) === k) n++; return n / 200; };
  test('standing still and open, a plain one', () => { assert.ok(share('jumper', now()) > .9); });
  test('on the run a pull-up, across the floor a drift', () => { assert.ok(share('pullup', now({ run: 3 })) > .7); assert.ok(share('drift', now({ cross: 3 })) > .7); assert.ok(!open(now()).includes('pullup') && !open(now()).includes('drift')); });
  test('over or into a defender only when there is one', () => { for (const k of ['over', 'leaner']) { assert.ok(!open(now()).includes(k), k); assert.ok(share(k, now({ con: .6 })) > .05, k); } assert.equal(share('onefoot', now()), 0); assert.ok(share('onefoot', now({ con: .7 })) > .05); assert.equal(share('onefoot', now({ con: .7, mid: 70 })), 0); });
  test('a quick one from far out, on the catch, and more often for a man whose shot is one motion', () => { const s = { d: 7.5, spot: 1 }; assert.ok(!open(now({ d: 7.5 })).includes('quick')); assert.ok(share('quick', now({ ...s, one: .9 })) > share('quick', now({ ...s, one: .2 }))); });
  test('the user gets the one his run and his stick call for', () => {
    for (const [s, k] of [[{}, 'jumper'], [{ run: 3 }, 'pullup'], [{ cross: 3 }, 'drift'], [{ back: .9 }, 'fade'], [{ back: .9, post: 1 }, 'onefoot'], [{ back: .9, post: 1, mid: 70 }, 'fade'], [{ back: -.9, con: .5 }, 'leaner'], [{ con: .8 }, 'over'], [{ d: 7.5, spot: 1, one: .9 }, 'quick']]) assert.equal(askedMove('jumper', now(s)), k, JSON.stringify(s));
  });
});
