// Celebrations and taunts, in src/animation/celebrations.js and src/game/antics.js: who does one and when, that his hands get where they are meant to, that nothing jerks, and that none of it changes the game.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { CELEBRATIONS, IN, NAMES, ON_RIM, OUT, along, choose, handOf, taste, trunk, within } from '../src/animation/celebrations.js';
import { CT } from '../src/game/court.js';
import { TEAMS } from '../src/game/league.js';
import { HANGS } from '../src/animation/dunks.js';
import { STEP, Take, catalogue } from '../src/debug/takes.js';
import { MEN } from './solid.js';
import { DT, HALF, empty, game, lib, put } from './helpers.js';

const KINDS = ['block', 'dunk', 'three', 'two'], list = catalogue(lib()), get = id => list.find(i => i.id === id), at = (p, n) => p.rig.bone(n, [0, 0, 0]), far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])), hand = i => i ? 'R Hand' : 'L Hand';
// a man alone, standing still, who has just made a big play
function scene(more) { const G = empty(more), p = G.p[2]; put(p, 0, 0, { yaw: 0 }); G.phase = 'dead'; G.pt = 1e9; G.next = null; G.antics.r = HALF; return { G, p }; }
const go = (G, s, each) => { for (let i = 0; i < s / DT; i++) { G.step(DT); G.ev.length = 0; if (each) each(); } };

describe('the table', () => {
  test('each one has a name, a time and a reason, and something for a hand to do', () => { for (const [k, D] of Object.entries(CELEBRATIONS)) { assert.ok(D.name && D.len > IN + OUT + .5 && D.len < 3.5, k); assert.ok(KINDS.some(n => D.on[n] > 0), `${k} is never done`); assert.ok(D.lead || D.both, k); if (D.run) assert.ok(D.lead, `${k} takes both arms`); if (D.shout) assert.ok(D.shout[0] < D.shout[1] && D.shout[1] <= D.len, k); } });
  test('no two have the same name', () => assert.equal(new Set(Object.values(CELEBRATIONS).map(D => D.name)).size, NAMES.length));
  test('there are several to choose from for every kind of play', () => { for (const k of KINDS) assert.ok(NAMES.filter(n => CELEBRATIONS[n].on[k] > 0).length >= 5, k); });
  test('hands and trunk move without a jump', () => { for (const [k, D] of Object.entries(CELEBRATIONS)) { let was = null; for (let t = 0; t <= D.len; t += DT) { const now = [...[0, 1].flatMap(i => { const h = handOf(D, i, 1); return h ? along(h, t).slice(0, 3).map(v => v * within({ t, len: D.len }, h.late)) : []; }), ...trunk(D, t)]; if (was) now.forEach((v, i) => assert.ok(Math.abs(v - was[i]) < .11, `${k}: number ${i} jumps at ${t.toFixed(2)} s`)); was = now; } } });
  test('it begins and ends with nothing', () => { for (const q of [{ t: 0, len: 2 }, { t: 2, len: 2 }]) assert.equal(within(q), 0); assert.equal(within({ t: 1, len: 2 }), 1); for (const D of Object.values(ON_RIM)) for (const t of [0, D.len]) { assert.ok(Math.abs(D.up(t)) < 1e-9); assert.ok(Math.abs(D.slap(t)) < 1e-9); } });
});

describe('who likes what', () => {
  const men = TEAMS.flatMap(t => t.roster);
  test('goes by his name, so it is always the same', () => assert.deepEqual(taste(men[3]), taste({ ...men[3] })));
  test('differs from man to man', () => { const best = men.map(p => { const { likes } = taste(p); return NAMES.reduce((a, b) => likes[b] > likes[a] ? b : a); }); assert.ok(new Set(best).size > NAMES.length * .7); const f = men.map(p => taste(p).flash); assert.ok(Math.min(...f) < .6 && Math.max(...f) > 1.3); });
  test('and what is chosen goes with the play', () => { const { likes } = taste(men[0]); for (const kind of KINDS) for (let u = 0; u < 1; u += .01) assert.ok(CELEBRATIONS[choose(kind, likes, null, () => u)].on[kind] > 0, kind); });
  test('nothing that takes both arms for a man who has to run', () => { for (const kind of KINDS) for (let u = 0; u < 1; u += .01) assert.ok(CELEBRATIONS[choose(kind, {}, null, () => u, 0)].run, kind); });
});

describe('rim hangs', () => {
  test('every hang can be picked in a game, and only one-handed dunks leave a hand free', () => {
    const { G, p } = scene(), A = G.antics;
    for (const two of [false, true]) {
      const seen = new Set();
      for (let i = 0; i < 500; i++) {
        let rolls = 0; A.r = () => rolls++ ? i / 500 : 0;
        const a = { two, hang: 1 }, q = A.hanging(p, a);
        assert.equal(A.hanging(p, a), q); assert.equal(rolls, 2);
        seen.add(q.k);
      }
      assert.deepEqual(seen, new Set(Object.keys(ON_RIM).filter(k => !two || ON_RIM[k].two)));
    }
    A.r = () => 0;
    assert.equal(A.hanging(p, { back: true, hang: 1 }), null);
    assert.equal(A.hanging(p, { hang: .2 }), null);
    assert.ok(A.hanging(p, { user: true, hang: 0 }));
  });
  test('the free hand stays down through the swing, on either side', () => {
    for (const k of ['solo', 'flare']) for (const mirror of [false, true]) {
      const T = new Take(lib(), MEN.guard, get('rim-' + k), mirror);
      let n = 0, wide = 0;
      while (!T.ended) {
        T.step(); const { p } = T, a = p.act; if (!a?.hg || a.dropped) continue;
        const free = at(p, hand(1 - a.hand)), held = at(p, hand(a.hand));
        assert.ok(held[1] - free[1] > .4, k);
        wide = Math.max(wide, (free[0] - p.x) * (a.hand ? 1 : -1)); n++;
      }
      assert.ok(n > 60 && wide > .5, k);
    }
  });
  test('he twists both ways under fixed hands and can release at the peak', () => {
    for (const [k, sign] of [['left', 1], ['right', -1]]) {
      const T = new Take(lib(), MEN.guard, get('rim-' + k)), { p, G } = T;
      let grip, peak = 0, landed = false;
      while (!T.ended) {
        T.step(); const a = p.act; if (!a?.hg) continue;
        if (a.dropped) { if (a.ld) landed = true; continue; }
        if (a.hg < .2) continue;
        grip ||= [at(p, hand(0)), at(p, hand(1))];
        grip.forEach((v, i) => assert.ok(far(at(p, hand(i)), v) < .05, k));
        const j = p.rig.L.C.Pelvis * 9;
        peak = Math.max(peak, sign * Math.atan2(p.rig.G[j + 2], p.rig.G[j + 8]));
        if (a.hg >= .43) G.controls.held = false;
        assert.ok(a.hg < .5);
      }
      assert.ok(peak > .5 && landed, k);
    }
  });
  test('the high hold keeps his hips and heels up above a low hang', () => {
    const pose = k => {
      const T = new Take(lib(), MEN.guard, get('rim-' + k)), heights = [];
      while (!T.ended) {
        T.step(); const { p } = T, a = p.act;
        if (a?.hg > .5 && a.hg < 1.1) heights.push(['Pelvis', 'L Foot', 'R Foot'].map(n => at(p, n)[1]));
      }
      return heights;
    };
    const low = pose('low'), high = pose('high');
    assert.ok(low.length > 30 && low.length === high.length);
    high.forEach((v, i) => v.forEach((y, j) => assert.ok(y - low[i][j] > (j ? .45 : .2))));
  });
});

describe('when', () => {
  const shot = more => ({ pts: 2, ...more }), begins = (s, more) => { const { G, p } = scene(more); G.antics.r = () => .2; G.antics.scored(p, s); return p.due?.kind ?? null; };
  test('after a dunk or a three, but not after any two or a free throw', () => { assert.equal(begins(shot({ dunk: true })), 'dunk'); G3(); assert.equal(begins(shot()), null); assert.equal(begins(shot({ pts: 1, ft: true })), null); function G3() { const { G, p } = scene(); G.antics.r = () => .1; G.antics.scored(p, shot({ pts: 3 })); assert.equal(p.due.kind, 'three'); } });
  test('after any shot with a foul on top, or as the clock runs out', () => { assert.equal(begins(shot({ fouled: true })), 'two'); const { G, p } = scene(); G.clock = 0; assert.ok(G.toGo <= 0); G.antics.r = () => .45; G.antics.scored(p, shot()); assert.equal(p.due.kind, 'two'); });
  test('it starts once he is back on the floor, and ends by itself', () => { const { G, p } = scene(); G.antics.start(p, 'dunk'); p.act = { name: 'layup', clip: 'layup', t: 0, rate: 0, end: 9, x: 0, z: 0, ex: 0, ez: 0 }; assert.ok(G.antics.busy({ p, a: p.act, ball: G.ball })); p.act = null; let seen = 0; go(G, 4, () => { if (p.cel) seen++; }); assert.ok(seen * DT > 1.5); assert.equal(p.cel, null); });
  test('not if he can’t for too long', () => { const { G, p } = scene(); G.antics.start(p, 'three'); p.stun = 5; go(G, 2.5); p.stun = 0; go(G, 1); assert.ok(!p.cel && !p.due); });
  test('the ball puts an end to it at once', () => { const { G, p } = scene(); G.antics.strike(p, 'flex'); go(G, .8); assert.ok(p.cel); G.give(p, 'hold'); G.step(DT); assert.equal(p.cel, null); });
  test('so does a sprint, if it takes both arms', () => { for (const [k, on] of [['goggles', false], ['three', true]]) { const { G, p } = scene(); G.antics.strike(p, k); const { len } = p.cel, f = { p, a: null, own: false, ball: G.ball, sp: 7, near: 9, def: false }; for (let i = 0; i < 40; i++) G.antics.step(f, DT); assert.equal(!!p.cel && p.cel.len === len, on, k); } });
  test('the men who sub in don’t finish it for him', () => { const { G, p } = scene(); G.antics.strike(p, 'flex'); p.halt(); assert.equal(p.cel, null); });
  test('a slap on the glass is heard once', () => { const T = new Take(lib(), MEN.guard, get('rim-slap')); while (!T.ended) T.step(); assert.equal(T.G.antics.hits.length, 1); });
});

describe('his hands', () => {
  // where his hands were sent to and where they are, once he is well into it
  const reach = (k, who, mirror) => { const T = new Take(lib(), MEN[who], get('cheer-' + k), mirror), { antics } = T.G, place = antics.hands; let H; antics.hands = f => { place.call(antics, f); H = f.H; }; const l = []; while (!T.ended) { H = null; T.step(); const q = T.p.cel; if (q && H && q.t > IN + .25 && q.t < q.len - OUT - .1) for (const i of [0, 1]) if (H[i] && H[i].shape) l.push(far(at(T.p, hand(i)), H[i].p.map((v, j) => v + H[i].up * T.p.rig.risen(i)[j])) / T.p.s); } return l; };
  for (const who of ['guard', 'tallest', 'thickest', 'thinnest']) test(`get there, whichever leads: ${who}`, () => { for (const k of NAMES) for (const mirror of [false, true]) { const l = reach(k, who, mirror), off = l.sort((a, b) => a - b)[Math.floor(l.length * .9)]; assert.ok(l.length > 20 && off < .035, `${k}: ${(off * 100).toFixed(1)} cm off`); } });
  // how far each upper arm is raised, seen from his chest, which leans and turns as he runs, and how far up the biceps points, which lies on the side the forearm bends to
  const raised = rig => { const c = rig.L.C.Spine2 * 9; return ['L ', 'R '].map(q => { const [U, F] = ['UpperArm', 'Forearm'].map(n => rig.bone(q + n, [0, 0, 0])), d = F.map((v, k) => v - U[k]), up = [0, 1, 2].reduce((n, k) => n + d[k] * rig.G[c + k * 3 + 1], 0); return Math.asin(up / Math.hypot(...d)) * 180 / Math.PI; }); }, domes = rig => ['L ', 'R '].map(q => { const [U, F, H] = ['UpperArm', 'Forearm', 'Hand'].map(n => rig.bone(q + n, [0, 0, 0])), d = F.map((v, k) => v - U[k]), f = H.map((v, k) => v - F[k]), k = d.reduce((n, v, j) => n + v * f[j], 0) / d.reduce((n, v) => n + v * v, 0), o = f.map((v, j) => v - d[j] * k); return Math.asin(o[1] / Math.hypot(...o)) * 180 / Math.PI; });
  for (const who in MEN) test(`flexed arms match, no elbow is thrown up and the biceps stands on top, at a run too: ${who}`, () => { for (const id of ['cheer-flex', 'cheer-flex-run']) for (const mirror of [false, true]) { const T = new Take(lib(), MEN[who], get(id), mirror); let apart = 0, high = -90, dome = 0, n = 0; while (!T.ended) { T.step(); const q = T.p.cel; if (!q || q.t < .9 || q.t > 2) continue; const [l, r] = raised(T.p.rig); n++; apart = Math.max(apart, Math.abs(l - r)); high = Math.max(high, l, r); dome += Math.min(...domes(T.p.rig)); } assert.ok(n > 30 && apart < 15 && high < 15, `${id}: ${apart.toFixed()}° apart, up to ${high.toFixed()}°`); assert.ok(dome / n > 60, `${id}: the biceps points up by ${(dome / n).toFixed()}°`); } });
  test('the slap lands on the glass and not in it', () => { for (const who in MEN) { const T = new Take(lib(), MEN[who], get('rim-slap')), h = CT.HZ + .381; let near = 9; while (!T.ended) { T.step(); const { p } = T, a = p.act; if (!a || !a.rim || a.dropped) continue; const i = 1 - a.hand, A = p.rig.L.arm[i], g = A.Ha * 9, w = at(p, hand(i)), z = w[2] + .165 * p.s * (p.rig.G[g + 6] * A.hd[0] + p.rig.G[g + 7] * A.hd[1] + p.rig.G[g + 8] * A.hd[2]); near = Math.min(near, h - z); } assert.ok(near < .06, `${who} is ${(near * 100).toFixed(0)} cm short`); assert.ok(near > -.03, `${who} goes through it`); } });
  test('a chin-up lifts him, and his hands stay on the ring', () => { const T = new Take(lib(), MEN.guard, get('rim-chin')); let low = 9, high = 0, off = 0; const grip = []; while (!T.ended) { T.step(); const { p } = T, a = p.act; if (!a || !(a.hg > .2) || a.dropped) continue; const y = at(p, 'Head')[1]; low = Math.min(low, y); high = Math.max(high, y); grip.push([0, 1].map(i => at(p, hand(i))[1])); } for (const g of grip) for (const v of g) off = Math.max(off, Math.abs(v - grip[0][0])); assert.ok(high - low > .28, `${(high - low).toFixed(2)} m`); assert.ok(high < CT.RIM, 'his head is under the ring'); assert.ok(off < .10, `a hand moves ${off.toFixed(2)} m`); });
});

describe('in motion', () => {
  test('his legs go smoothly from any way of hanging into it and out again', () => { for (const k in ON_RIM) for (const hung in HANGS) for (const mirror of [false, true]) { const T = new Take(lib(), MEN.guard, get('rim-' + k), mirror); let was = null, seen = 0; while (!T.ended) { const a = T.p.act; if (a) a.hung = hung; T.step(); const o = at(T.p, 'Pelvis'), f = ['L Foot', 'R Foot'].map(n => at(T.p, n).map((v, j) => v - o[j])); if (was && a && a.hg) { seen++; f.forEach((v, i) => assert.ok(far(v, was[i]) < 9 * STEP, `${k}, ${hung}: a foot at ${(far(v, was[i]) / STEP).toFixed(1)} m/s, ${a.hg.toFixed(2)} s in`)); } was = f; } assert.ok(seen > 40, `${k}, ${hung}`); } });
  // an arm that swings as he runs is jerked about more than that without any celebration
  test('no hand moves faster than one does in a gesture, and none jerks', () => { for (const it of list.filter(i => i.id.startsWith('cheer-'))) { const T = new Take(lib(), MEN.guard, it); let was = null, v0 = null, top = 0, jerk = 0; while (!T.ended) { T.step(); if (T.t < .1) continue; const o = at(T.p, 'Pelvis'), now = [0, 1].map(i => at(T.p, hand(i)).map((v, j) => v - o[j])), v = was && now.map((q, i) => q.map((x, j) => (x - was[i][j]) / STEP)); if (v) for (const i of [0, 1]) { top = Math.max(top, Math.hypot(...v[i])); if (v0 && T.p.cel) jerk = Math.max(jerk, far(v[i], v0[i]) / STEP); } was = now; v0 = v; } assert.ok(top < 9, `${it.id}: ${top.toFixed(1)} m/s`); if (it.id !== 'cheer-run') assert.ok(jerk < 160, `${it.id}: ${jerk.toFixed(0)} m/s²`); } });
  test('his feet stay put while he stands', () => { for (const k of NAMES) { const T = new Take(lib(), MEN.guard, get('cheer-' + k)); let on = null, slid = 0; while (!T.ended) { T.step(); const q = T.p.cel; if (!q || q.t < 1 || q.t > q.len - .5) { on = null; continue; } const now = ['L Foot', 'R Foot'].map(n => at(T.p, n)); if (on) slid = Math.max(slid, ...now.map((f, i) => Math.hypot(f[0] - on[i][0], f[2] - on[i][2]))); else on = now; } assert.ok(slid < .06, `${k}: ${(slid * 100).toFixed(1)} cm`); } });
});

describe('in a game', () => {
  const play = (seed, mute) => { const G = game({ seed, len: 300 }), A = G.antics; if (mute) { A.start = () => { }; A.hanging = () => null; } const seen = new Set(), out = []; let done = 0, most = 0; const strike = A.strike; A.strike = (...a) => { strike.apply(A, a); done++; seen.add(a[1]); }; for (let i = 0; i < 80 / DT; i++) { G.step(DT); G.ev.length = 0; most = Math.max(most, G.p.filter(p => p.cel).length); if (i % 30 === 0) out.push(G.score.join('-'), G.ball.st, ...G.p.map(p => `${p.x.toFixed(6)} ${p.z.toFixed(6)}`)); } return { out, done, seen, most }; };
  // Seed 1 celebrates a three with goggles. Seed 9 wags a finger after a block.
  test('they do happen, and the same game is played without them', () => { for (const seed of [1, 9]) { const a = play(seed), b = play(seed, true); assert.deepEqual(a.out, b.out, `seed ${seed}`); assert.equal(b.done, 0); assert.ok(a.most <= 3); assert.ok(a.done > 0, `no celebration in seed ${seed}`); } });
});
