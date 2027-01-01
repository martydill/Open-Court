// The drawn dribble moves, in src/animation/handles.js: nothing is forced, the ball goes from hand to floor to hand and never through a leg, and each one fits the moment.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { COMBOS, HANDLES } from '../src/animation/handles.js';
import { MOVES, askedMove, chooseMove, offBounce, suits } from '../src/animation/moves.js';
import { strain } from '../src/animation/joints.js';
import { DT, HOOP, empty, game, put, until } from './helpers.js';

const DEG = 180 / Math.PI, BALL = .12, CHANGES = Object.keys(HANDLES).filter(k => MOVES[k].slot === 'change'), sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
const col = (r, n, j) => { const i = r.L.C[n] * 9; return [r.G[i + j], r.G[i + 3 + j], r.G[i + 6 + j]]; }, turnBy = (r, i, v) => [0, 1, 2].map(k => r.G[i * 9 + k * 3] * v[0] + r.G[i * 9 + k * 3 + 1] * v[1] + r.G[i * 9 + k * 3 + 2] * v[2]), at = (p, n) => p.rig.bone(n, [0, 0, 0]);
// each arm: how far the elbow is bent and what the pose costs the shoulder
function arm(p, i) { const q = i ? 'R' : 'L', U = at(p, q + ' UpperArm'), F = at(p, q + ' Forearm'), H = at(p, q + ' Hand'), r = p.rig, u = unit(sub(F, U)), f = unit(sub(H, F)); return { elbow: Math.acos(Math.max(-1, Math.min(1, dot(u, f)))) * DEG, cost: strain(col(r, 'Spine2', 0), col(r, 'Spine2', 1), col(r, 'Spine2', 2), u, f, i ? -1 : 1) }; }
// from the middle of the ball to where it would lie in this hand
function gap(p, i, b) { const r = p.rig, A = r.L.arm[i], h = at(p, (i ? 'R' : 'L') + ' Hand'), n = unit(turnBy(r, A.Ha, A.pn)), f = unit(turnBy(r, A.Ha, A.hd)); return Math.hypot(...h.map((v, k) => v + n[k] * .142 + f[k] * .085 - [b.x, b.y, b.z][k])); }
const knee = (p, q) => { const s = unit(sub(at(p, q + ' Foot'), at(p, q + ' Calf'))); return Math.atan2(-dot(s, col(p.rig, q + ' Thigh', 2)), -dot(s, col(p.rig, q + ' Thigh', 1))) * DEG; };
// from the middle of the ball to the bones of the nearer leg
const off = (p, b) => Math.min(...['L', 'R'].flatMap(q => [['Thigh', 'Calf'], ['Calf', 'Foot'], ['Foot', 'Toe0']].map(([m, n]) => { const a = at(p, `${q} ${m}`), d = sub(at(p, `${q} ${n}`), a), v = sub([b.x, b.y, b.z], a), t = Math.max(0, Math.min(1, dot(v, d) / dot(d, d))); return Math.hypot(...v.map((x, i) => x - d[i] * t)); })));
// makes the move at this speed, from this hand and this far through a bounce, and calls each(G, p, t) every step until it is over
function handle(k, { side = -1, speed = 0, man = 0, phase = 0, yaw = 0 } = {}, each = () => { }) {
  const G = empty({}), p = put(G.p[man], 0, -8, { off: false, sd: side, yaw }), way = [Math.sin(yaw), Math.cos(yaw)]; G.poss = 0; G.give(p, 'drib'); G.movement.wish = () => ({ x: speed ? way[0] : 0, z: speed ? way[1] : 0, face: speed ? null : [p.x + way[0], p.z + way[1]], sprint: false }); G.movement.topSpeed = () => speed; p.vx = way[0] * speed; p.vz = way[1] * speed;
  // Only the handler is in this drill. No need to pose nine bystanders.
  for (const other of G.p) other.off = other !== p;
  const step = () => { G.movement.step(p, DT); G.t += DT; G.flight.step(DT); G.poseAll(DT); }; for (let i = 0; i < 60 || i < 160 && Math.abs(p.drp - phase) > .04; i++) { p.sd = side; step(); }
  p.sd = side; if (MOVES[k].slot === 'pause') G.moves.hesitate(p, k); else if (!MOVES[k].slot) p.cr = { t: 0, d: MOVES[k].d, a: side, b: -side, k }; else { G.moves.cross(p, k); p.cr.go = null; } const q = p.cr || p.hs; G.ev.length = 0; assert.equal(q.k, k); for (let i = 0; i < Math.ceil(q.d / DT) + 2 && (p.cr || p.hs) === q; i++) { step(); if ((p.cr || p.hs) === q) each(G, p, q.t); } return { G, p, q };
}
function speeds(k) {
  const { slot, when } = MOVES[k];
  if (Array.isArray(when?.speed)) return when.speed;
  return [slot === 'pause' || when?.speed ? 1.5 : 0, 5];
}
function everywhere(k, each) { for (const speed of speeds(k)) for (const side of [-1, 1]) for (const man of [0, 4]) for (const phase of [0, .35, .7]) { const tag = `${k}, ${side > 0 ? 'left' : 'right'}, player ${man}, at ${speed} m/s, ${phase} of a bounce`; handle(k, { side, speed, man, phase }, (G, p, t) => each(G, p, t, `${tag}, ${t.toFixed(2)}`, tag)); } }

describe('drawn dribbles', () => {
  test('every one has a place in the table, and its times run forward and fit in the move', () => {
    for (const [k, H] of Object.entries(HANDLES)) {
      const keys = H.touch.flatMap(([, ...K]) => K), M = MOVES[k]; assert.ok(['change', 'pause'].includes(M.slot) || k === 'switch', k); assert.equal(H.floor.length, H.touch.length - 1, `${k}: once off the floor between two touches`);
      for (const l of [keys, H.low, H.bend]) l.forEach((r, i) => assert.ok(!i || r[0] > l[i - 1][0], k)); keys.forEach(r => assert.equal(r.length, 7, k)); assert.ok(keys.at(-1)[0] < M.d, k); assert.ok(H.touch[0][0] === 0 && !!M.same === (H.touch.at(-1)[0] === 0) || M.slot === 'pause', `${k}: ends in the hand the table says`); assert.ok(!M.late || M.late < M.d, k);
    }
  });
  for (const k of Object.keys(HANDLES)) test(`${k}: joints, hand contact, continuous ball path and bounces`, () => {
    let was = null, now = '';
    everywhere(k, (G, p, t, tag, run) => {
      const b = G.ball, pos = [b.x - p.x, b.y, b.z - p.z];
      if (run === now) assert.ok(Math.hypot(...sub(pos, was)) < .25, `${tag}: jumps`);
      was = pos; now = run;
      assert.ok(b.y > BALL - .005, `${tag}: in the floor`);
      for (const i of [0, 1]) { const m = arm(p, i), q = i ? 'R' : 'L'; assert.ok(m.elbow < 137, `${tag}: ${q} elbow jammed at ${m.elbow.toFixed(0)}`); assert.ok(m.cost < .6, `${tag}: ${q} shoulder strained by ${m.cost.toFixed(2)}`); assert.ok(knee(p, q) > -12 && knee(p, q) < 142, `${tag}: ${q} knee at ${knee(p, q).toFixed(0)}`); }
      if (t > .14 && p.dw.touch) { const [x, y, z] = b.drawn || [b.x, b.y, b.z], g = gap(p, p.dw.i, { x, y, z }); assert.ok(g < .06, `${tag}: ${(g * 100).toFixed(0)} cm from his hand`); }
    });
    const { G } = handle(k); assert.equal(G.ev.filter(e => e.n === 'bounce').length, HANDLES[k].floor.length);
  });
  // on the run a knee can come up under the ball, but standing there is no excuse
  for (const k of ['legs', 'double']) test(`${k}: the ball stays clear of his legs`, () => everywhere(k, (G, p, t, tag) => { if (t > .12 && p.vx ** 2 + p.vz ** 2 < 1) assert.ok(off(p, G.ball) > BALL + .035, `${tag}: ${(off(p, G.ball) * 100).toFixed(0)} cm from the bone`); }));
  test('between the legs: it bounces between his feet, the one across from the ball in front', () => {
    for (const side of [-1, 1]) for (const yaw of [0, 2]) {
      let low = null; const { p } = handle('legs', { side, yaw }, (G, p) => { const b = G.ball; if (!low || b.y < low.y) low = { y: b.y, b: G.dribble.local(p, b), f: ['L Foot', 'R Foot'].map(n => { const v = at(p, n); return G.dribble.local(p, { x: v[0], y: v[1], z: v[2] }); }) }; });
      const [front, back] = side < 0 ? low.f : [low.f[1], low.f[0]]; assert.ok(low.y < .2); assert.ok(front[2] - back[2] > .5, `feet ${(front[2] - back[2]).toFixed(2)} m apart`); assert.ok(low.b[2] < front[2] - .1 && low.b[2] > back[2] + .1, 'in front of one and behind the other'); assert.ok(Math.abs(low.b[0]) < .15, 'under him'); assert.equal(p.sd, -side);
    }
  });
  test('he ends with the ball in the right hand', () => { for (const k of CHANGES) for (const side of [-1, 1]) assert.equal(handle(k, { side, speed: speeds(k)[0] }).p.sd, MOVES[k].same ? side : -side, k); });
  test('in and out: it gets to the middle of him and goes back', () => { for (const side of [-1, 1]) { let far = 9; handle('inout', { side, speed: 3 }, (G, p) => { far = Math.min(far, G.dribble.local(p, G.ball)[0] * side); }); assert.ok(far < .06 && far > -.12, `${far}`); } });
  test('push and pull: nothing takes the ball further ahead of him', () => { const ahead = k => { let far = 0; handle(k, { speed: 3 }, (G, p) => { far = Math.max(far, G.dribble.local(p, G.ball)[2]); }); return far; }; assert.ok(ahead('push') > .6); for (const k of ['inout', 'hang']) assert.ok(ahead('push') > ahead(k) + .05, k); });
  test('hung high: above his waist, with no bounce until he goes', () => { let lo = 9; handle('hang', { speed: 4 }, (G, p, t) => { if (t > .2) lo = Math.min(lo, G.ball.y); }); assert.ok(lo > .9, `${lo}`); });
});

describe('post dribble', () => {
  function practice(who, side) {
    const G = game({ user: true, solo: true, who }), p = put(G.ctrl, 0, HOOP - 6);
    G.give(p, 'drib');
    p.sd = side;
    assert.ok(G.post.start(p));
    return G;
  }
  const visible = b => b.drawn || [b.x, b.y, b.z];
  for (const side of [-1, 1]) for (const who of [0, 4]) {
    test(`the elbow stays tucked through the bounce, ${who ? 'center' : 'guard'}, ${side > 0 ? 'left' : 'right'} hand`, () => {
      const G = practice(who, side), p = G.ctrl, i = side > 0 ? 0 : 1;
      const q = i ? 'R ' : 'L ';
      for (const push of [0, 1]) {
        G.controls.stick = { x: 0, z: push, sprint: false };
        let low = Infinity, high = 0;
        for (let n = 0; n < 1.5 / DT; n++) {
          G.step(DT);
          if (n * DT < .5) continue;
          assert.ok(p.post);
          assert.equal(p.dw.i, i);
          const { elbow } = arm(p, i), [x, y, z] = visible(G.ball);
          assert.ok(elbow > 25 && elbow < 125, `elbow bent ${elbow.toFixed(1)} degrees`);
          const [dx, , dz] = sub(at(p, q + 'Forearm'), at(p, q + 'UpperArm'));
          const out = side * (dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw)) / p.s;
          assert.ok(out < .17, `elbow ${out.toFixed(2)} m outside the shoulder`);
          if (p.dw.touch) assert.ok(gap(p, i, { x, y, z }) < .05, 'palm lost the ball');
          low = Math.min(low, y);
          high = Math.max(high, y);
        }
        assert.ok(low < .2 && high > .8 * p.s);
      }
    });
  }
  for (const move of ['shoot', 'move']) test(`a ${move === 'shoot' ? 'shot' : 'drop step'} starts from the visible top of the bounce`, () => {
    const G = practice(0, -1), p = G.ctrl;
    until(G, () => p.post.t > .6 && p.drp < .03, 1);
    const from = visible(G.ball);
    G.controls.press(move);
    G.step(DT);
    assert.ok(move === 'shoot' ? p.act?.name === 'shot' : p.sp?.half != null);
    assert.ok(Math.hypot(...sub(visible(G.ball), from)) < .12);
  });
});

describe('when he makes them', () => {
  const now = (o = {}) => ({ near: 1.5, speed: 3, han: 90, sprint: false, toward: 0, still: 0, ...o }), open = c => Object.keys(MOVES).filter(k => MOVES[k].slot === 'change' && suits(MOVES[k], c));
  test('only a good handler has them, and the best has the most', () => { assert.deepEqual(open(now({ han: 60 })), ['cross']); assert.ok(open(now({ han: 90 })).length > open(now({ han: 70 })).length); });
  test('between the legs when he is all but standing, on the run the others', () => { assert.ok(open(now({ speed: 0 })).includes('legs')); assert.ok(!open(now({ speed: 0 })).includes('inout')); assert.ok(!open(now()).includes('legs')); assert.ok(open(now()).includes('inout') && open(now()).includes('push')); });
  test('one that keeps the ball in the same hand is no use for going the other way', () => { for (const k of ['inout', 'double']) for (const speed of [0, 2, 4]) assert.ok(!open(now({ toward: -1, speed })).includes(k), k); });
  test('the user gets them from where he pushes the stick', () => {
    assert.equal(askedMove('change', now({ still: 1, speed: 0 })), 'legs'); assert.equal(askedMove('change', now({ still: 1, speed: 0, near: 6 })), 'cross'); assert.equal(askedMove('change', now({ toward: 1 })), 'inout'); assert.equal(askedMove('change', now({ toward: 1, speed: 1 })), 'double'); assert.equal(askedMove('change', now({ toward: -1 })), 'cross');
    assert.equal(askedMove('change', now({ toward: -1, sprint: true })), 'push'); assert.equal(askedMove('change', now({ toward: -1, sprint: true, near: 6 })), 'behind'); assert.equal(askedMove('change', now({ sprint: true })), 'behind'); assert.equal(askedMove('change', now({ toward: 1, han: 50 })), 'cross');
  });
  test('the computer uses them all without a second roll or a change of family', () => {
    const seen = new Set();
    for (const slot of ['change', 'pause']) for (const speed of [0, 2, 3]) {
      for (let i = 0; i < 1000; i++) {
        let rolls = 0;
        const r = () => { rolls++; return (i + .5) / 1000; };
        const basic = chooseMove(slot, now({ speed, ready: false }), r);
        const move = chooseMove(slot, now({ speed, ready: true }), r);
        assert.equal(rolls, 2);
        assert.equal(COMBOS[move]?.parent || move, basic);
        seen.add(move);
      }
    }
    for (const k of Object.keys(HANDLES)) if (MOVES[k].slot) assert.ok(seen.has(k), k);
  });
  test('he goes when the move is done, not before, and the way the user pushes by then', () => {
    const G = empty({ user: true }), p = put(G.p[0], 0, -8, { yaw: 0, sd: -1 }); G.poss = 0; G.give(p, 'drib'); G.poseAll(DT); G.moves.cross(p, 'legs'); assert.equal(p.vx, 0); assert.ok(!p.burst); G.controls.stick = { x: -1, z: 0, sprint: false }; until(G, () => p.burst > 0, 1); assert.ok(p.vx < -1.5); assert.ok(p.cr && p.cr.t >= MOVES.legs.late);
  });
  test('he goes nowhere if he has lost the ball, or gone up with it, by then', () => { for (const f of [G => G.give(G.p[1], 'hold'), (G, p) => { p.act = { name: 'shot', t: 0 }; }]) { const G = empty({}), p = put(G.p[0], 0, 5, { yaw: 0 }); G.poss = 0; G.give(p, 'drib'); G.moves.cross(p, 'inout'); p.cr.t = MOVES.inout.late; f(G, p); G.moves.go(p); assert.equal(p.vx, 0); assert.equal(p.cr.go, null); assert.ok(!p.burst); } });
  test('whoever falls for it does so as he goes', () => { const G = empty({}), p = put(G.p[0], 0, 5, { yaw: 0 }), e = put(G.p[5], 0, 6); G.poss = 0; G.give(p, 'drib'); G.rnd = () => 0; G.moves.cross(p, 'inout'); assert.ok(!(e.stun > 0)); p.cr.t = MOVES.inout.late; G.moves.go(p); assert.ok(e.stun >= MOVES.inout.bite[2]); });
});

describe('linked dribbles', () => {
  test('the second and third changes start with a real catch and stay live until the push', () => {
    for (const side of [-1, 1]) {
      const seen = [], H = HANDLES.tripleCross;
      const { p } = handle('tripleCross', { side }, (G, p, t) => {
        if (t < H.touch[0][1][0]) return;
        const holding = H.touch.findIndex(([, first, ...rest], i) => t >= first[0] && (i === H.touch.length - 1 || t <= rest.at(-1)[0]));
        assert.equal(G.moves.busy(p), holding < 0);
        assert.equal(p.dw.touch, holding >= 0);
        if (holding >= 0 && seen.at(-1) !== p.sd) seen.push(p.sd);
      });
      assert.deepEqual(seen, [side, -side, side, -side]);
      assert.equal(p.sd, -side);
    }
  });
  test('the ball goes through the split, then across the front of the lead foot', () => {
    for (const side of [-1, 1]) {
      const hits = [];
      handle('legsCross', { side }, (G, p) => {
        if (G.ev.filter(e => e.n === 'bounce').length === hits.length) return;
        const foot = at(p, (side < 0 ? 'L' : 'R') + ' Foot');
        hits.push(G.dribble.local(p, G.ball)[2] - G.dribble.local(p, { x: foot[0], y: foot[1], z: foot[2] })[2]);
      });
      assert.equal(hits.length, 2);
      assert.ok(hits[0] < -.08 && hits[1] > .08, hits.join(', '));
    }
  });
  test('the V in front runs across the chest, the one at the side runs along the hip', () => {
    for (const k of ['frontV', 'sideV']) {
      const x = [], z = [];
      handle(k, { side: 1, speed: 1.5 }, (G, p, t) => {
        if (t < .12 || t > HANDLES[k].touch.at(-1).at(-1)[0]) return;
        const [out, , forward] = G.dribble.local(p, G.ball);
        x.push(out); z.push(forward);
        assert.equal(p.sd, 1);
      });
      const span = a => Math.max(...a) - Math.min(...a);
      if (k === 'frontV') assert.ok(span(x) > .38 && span(z) < .24);
      else assert.ok(span(z) > .34 && span(x) < .20);
    }
  });
  test('the stick and a rising bounce can reach every combination', () => {
    const seen = new Set();
    for (const speed of [0, 2, 3]) for (const toward of [-1, 0, 1]) for (const sprint of [false, true]) {
      const c = { speed, toward, sprint, near: 1.7, han: 95, still: !speed && !toward };
      for (const k of [askedMove('change', c), 'hesitate', 'hang']) {
        assert.equal(offBounce(k, c, .38), k);
        assert.equal(offBounce(k, { ...c, near: .9 }, .75), k);
        for (let i = 66; i < 100; i++) seen.add(offBounce(k, c, i / 100));
      }
    }
    for (const k in COMBOS) assert.ok(seen.has(k), k);
  });
  test('the computer skips the setup bounce when a defender is closing', () => {
    const choose = vz => {
      const G = empty(), p = put(G.p[0], 0, 0, { vx: 2 });
      put(G.p[5], 0, 1.6, { vz });
      G.poss = 0; G.give(p, 'drib'); G.rnd = () => .5;
      p.a = { ...p.a, han: 90 }; p.drp = .75; p.want = { x: p.sd, z: 0 };
      G.moves.cross(p);
      return p.cr.k;
    };
    assert.equal(choose(0), 'poundOut');
    assert.equal(choose(-1), 'inout');
  });
  test('Move from a hold or during free flight keeps the plain crossover', () => {
    for (const [st, phase, key] of [['hold', .76, 'cross'], ['drib', .4, 'cross'], ['drib', .76, 'poundCross']]) {
      const G = empty({ user: true }), p = put(G.p[0], 0, -8, { yaw: 0, sd: -1, vz: 2 });
      G.poss = 0; G.ctrl = p; G.give(p, st);
      p.a = { ...p.a, han: 97 }; p.drp = phase;
      G.controls.stick = { x: 1, z: 0 };
      G.moves.cross(p);
      assert.equal(p.cr.k, key);
    }
  });
});
