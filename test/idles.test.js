// Standing about: the hands get where they are meant to, no arm bends the wrong way, and the ball never leaves the hands it is in.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { TEAMS } from '../src/game/league.js';
import { STANDS, TRICKS, BEAT, EASE, beat, into, juggling, places } from '../src/animation/idles.js';
import { selfToss } from '../src/animation/tosses.js';
import { FOLD } from '../src/animation/joints.js';
import { CT, DT, empty, game, put } from './helpers.js';

const DEG = 180 / Math.PI, sub = (a, b) => a.map((v, i) => v - b[i]), len = a => Math.hypot(...a), angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, a.reduce((s, v, i) => s + v * b[i], 0) / len(a) / len(b)))) * DEG;
const men = TEAMS.flatMap(t => t.roster), most = f => men.reduce((a, b) => f(b) > f(a) ? b : a), girth = q => q.look.b.cz * q.look.b.wz, BODIES = { heaviest: most(girth), slimmest: most(q => -girth(q)), tallest: most(q => q.s), shortest: most(q => -q.s) };
const still = (pl, ball) => { const G = empty(), p = put(G.p[0], 0, 0); p.become(pl, { en: 1, cap: 1 }); G.phase = 'dead'; G.pt = 1e9; G.give(ball ? p : G.p[5], 'hold'); return [G, p]; };
const go = (G, s, each) => { for (let i = 0, n = Math.round(s / DT); i < n; i++) { G.idle(DT); if (each) each(i * DT); } }, bone = (p, n) => p.rig.bone(n, [0, 0, 0]), SIDES = ['L', 'R'];
function sound(p, tag) {
  SIDES.forEach((q, i) => {
    const r = p.rig, [U, F, H] = ['UpperArm', 'Forearm', 'Hand'].map(n => bone(p, `${q} ${n}`)), A = r.L.arm[i], g = A.Ha * 9, hd = [0, 1, 2].map(k => r.G[g + k * 3] * A.hd[0] + r.G[g + k * 3 + 1] * A.hd[1] + r.G[g + k * 3 + 2] * A.hd[2]);
    assert.ok([...U, ...F, ...H].every(Number.isFinite), `${tag}: ${q} arm is nowhere`); assert.ok(angle(sub(F, U), sub(H, F)) < FOLD * DEG + 1, `${tag}: ${q} elbow`); assert.ok(angle(sub(H, F), hd) < 78, `${tag}: ${q} wrist`);
  });
}

describe('nothing at all', () => {
  const stand = (pl, base) => { const [G, p] = still(pl); G.idle(DT); p.A.base = base; p.A.baseT = 1e9; p.A.next = 1e9; return [G, p]; };
  test('his arms hang beside him, no further out than his hips call for and not in them, with the backs of his hands turned forward', () => {
    for (const [who, pl] of Object.entries(BODIES)) for (const base of ['idle', 'idle2', 'idle2~']) {
      const [G, p] = stand(pl, base), r = p.rig, S = p.s; go(G, 3); SIDES.forEach((q, i) => {
        const g = i ? -1 : 1, U = bone(p, `${q} UpperArm`), F = bone(p, `${q} Forearm`), H = bone(p, `${q} Hand`), mid = bone(p, 'Pelvis')[0], out = (H[0] - mid) * g / S, tag = `${who}, ${base}, ${q}`, o = r.L.C[`${q} Hand`] * 9, n = r.L.arm[i].pn, back = -(r.G[o + 6] * n[0] + r.G[o + 7] * n[1] + r.G[o + 8] * n[2]);
        assert.ok(out > .20 && out < .32, `${tag}: his hand is ${out.toFixed(3)} m from the middle`); const bent = angle(sub(F, U), sub(H, F)); assert.ok(bent > 8 && bent < 30, `${tag}: elbow bent by ${bent.toFixed(0)}°`); assert.ok(back > .3, `${tag}: his palm faces his leg, ${back.toFixed(2)}`);
      });
    }
  });
  test('his fingers are half closed, and open again for the ball', () => { const [G, p] = stand(BODIES.tallest, 'idle'); go(G, 2); for (const h of p.rig.sh) assert.ok(h.rest > .95, `${h.rest}`); G.give(p, 'hold'); go(G, 1); for (const h of p.rig.sh) assert.ok(h.rest < .1, `${h.rest}`); });
  test('he moves his weight from one leg to the other, with both feet where they are', () => {
    const [G, p] = stand(BODIES.slimmest, 'idle'); go(G, 2); const feet = SIDES.map(q => bone(p, `${q} Foot`)), x = []; go(G, 12, () => { x.push(bone(p, 'Pelvis')[0]); SIDES.forEach((q, i) => assert.ok(len(sub(bone(p, `${q} Foot`), feet[i])) < .03, `${q} foot moved`)); });
    const far = Math.max(...x) - Math.min(...x); assert.ok(far > .03 && far < .12, `${far}`);
  });
});

describe('stances', () => {
  for (const n of Object.keys(STANDS)) test(`${n}: hands in place on every build, and no joint strained on the way`, () => {
    for (const [who, pl] of Object.entries(BODIES)) for (const side of [0, 1]) {
      const [G, p] = still(pl), tag = `${n}, ${who}, ${side ? 'right' : 'left'}`; go(G, .5); G.acting.strike(p, n, 0, side); go(G, 2.5, t => sound(p, `${tag} at ${t.toFixed(2)}`));
      const c = places(p.rig, p); SIDES.forEach((q, i) => { const h = STANDS[n].hand(c, i, side); if (h) { const d = len(sub(bone(p, `${q} Hand`), h.p)); assert.ok(d < .045, `${tag}: ${q} hand is ${(d * 100).toFixed(1)} cm away`); } });
    }
  });
  test('folded arms are in front of the chest, and hands behind the back are behind it', () => {
    const [G, p] = still(BODIES.heaviest); G.acting.strike(p, 'folded', 0, 0); go(G, 2); for (const q of SIDES) assert.ok(bone(p, `${q} Hand`)[2] > bone(p, 'Spine2')[2] + .15);
    G.acting.strike(p, 'behind', 0, 0); go(G, 2); for (const q of SIDES) assert.ok(bone(p, `${q} Hand`)[2] < bone(p, 'Pelvis')[2] - .12);
  });
  test('crossed arms rest on each other: one forearm above the other, clear of his ribs, the hand on top at the other arm and the lower one tucked in at the top elbow', () => {
    const line = (p, a, b) => { const d = sub(b, a), t = Math.max(0, Math.min(1, sub(p, a).reduce((s, v, i) => s + v * d[i], 0) / len(d) ** 2)); return len(sub(p, a.map((v, i) => v + d[i] * t))); };
    for (const n of ['folded', 'held', 'low']) for (const [who, pl] of Object.entries(BODIES)) for (const side of [0, 1]) {
      const [G, p] = still(pl), tag = `${n}, ${who}, ${side ? 'right' : 'left'} on top`; G.acting.strike(p, n, 0, side); go(G, 2.5); const [top, low] = side ? ['R', 'L'] : ['L', 'R'], g = side ? -1 : 1, S = p.s, at = b => bone(p, b);
      const palmOf = q => { const o = p.rig.L.C[`${q} Hand`] * 9, d = p.rig.L.arm[q === 'L' ? 0 : 1].hd; return at(`${q} Hand`).map((v, k) => v + (p.rig.G[o + k * 3] * d[0] + p.rig.G[o + k * 3 + 1] * d[1] + p.rig.G[o + k * 3 + 2] * d[2]) * .08 * S); }, palm = palmOf(top);
      const d = Math.min(line(palm, at(`${low} UpperArm`), at(`${low} Forearm`)), line(palm, at(`${low} Forearm`), at(`${low} Hand`))); assert.ok(d < .105 * S, `${tag}: the hand on top is ${(d * 100).toFixed(1)} cm from the bone of the other arm`);
      assert.ok(at(`${top} Hand`)[0] * g < at(`${low} Hand`)[0] * g + .03, `${tag}: they do not cross`); assert.ok(at(`${top} Hand`)[1] > at(`${low} Hand`)[1] + .01 * S, `${tag}: the wrong one is on top`); const under = palmOf(low), ahead = places(p.rig, p).turn(0, 0, 1); /* as his chest faces, for he may have turned it */ assert.ok(sub(under, palm).reduce((q, v, k) => q + v * ahead[k], 0) < .02 * S && Math.min(line(under, at(`${top} UpperArm`), at(`${top} Forearm`)), line(under, at(`${top} Forearm`), at(`${top} Hand`))) < .11 * S, `${tag}: the lower hand is not tucked in`);
      for (const q of SIDES) { const o = p.rig.L.C.Spine2 * 9, d = sub(at(`${q} Forearm`), at('Spine2')), [x, z] = [0, 2].map(k => (p.rig.G[o + k] * d[0] + p.rig.G[o + 3 + k] * d[1] + p.rig.G[o + 6 + k] * d[2]) / S), r = Math.hypot(x / p.rig.broad.chest, z / p.rig.broad.deep); assert.ok(r > .206, `${tag}: ${q} elbow is in his ribs, ${r.toFixed(3)} from the middle`); }
    }
  });
  test('the hand at his chin goes with his head, and the other one with the elbow it holds up', () => {
    for (const x of [-9, 0, 9]) { const [G, p] = still(BODIES.tallest); Object.assign(G.p[5], { x, z: 5 }); G.give(G.p[5], 'hold'); G.acting.strike(p, 'chin', 0, 0); go(G, 3, t => sound(p, `looking to ${x} at ${t.toFixed(2)}`)); const c = places(p.rig, p); assert.ok(len(sub(bone(p, 'R Hand'), c.face(0, -.13, .10))) < .13 * p.s, `looking to ${x}`); assert.ok(len(sub(bone(p, 'L Hand'), bone(p, 'R Forearm'))) < .20 * p.s, `looking to ${x}`); }
  });
  test('on a smaller figure with a skeleton of his own, the same places are lower and nearer', () => {
    const [, p] = still(BODIES.tallest), { rig } = p, k = .9, H = Object.fromEntries(Object.entries(rig.L.H).map(([n, v]) => [n, v.map(x => x * k)])), L = Object.assign(Object.create(rig.L), { H, like: rig.L, size: k }), small = Object.assign(Object.create(rig), { L }), from = bone(p, 'Spine2');
    const a = sub(places(rig, p).chest(.1, 1.3, .2), from), b = sub(places(small, p).chest(.1, 1.3, .2), from); a.forEach((v, i) => assert.ok(Math.abs(v * k - b[i]) < 1e-6)); assert.ok(Math.abs(places(small, p).at(0, 1, 0)[1] - k * places(rig, p).at(0, 1, 0)[1]) < 1e-6);
  });
  test('each nod returns smoothly to rest before the next accent', () => {
    for (let n = 1; n <= 8; n++) {
      const t = n / 1.55;
      assert.ok(len(sub(beat(t - .0001), beat(t + .0001))) < .0001);
    }
  });
  test('the arm lifts the ball faster than it lowers it, with a pause at the top', () => {
    const y = t => TRICKS.palm.ball(t, 1, 0, 0, .5)[1];
    assert.ok(y(1.45) - y(.4) > .20);
    assert.ok(Math.abs(y(2.05) - y(1.45)) < .03);
    assert.ok(y(2.95) > y(.4) + .07);
    assert.ok(y(3.9) < y(.4) + .025);
  });
  test('he nods in time, and only so far', () => { const [G, p] = still(BODIES.tallest); G.acting.strike(p, 'bob', 0, 0); let lo = 9, hi = -9; go(G, 5, t => { if (t > 1) { lo = Math.min(lo, p.rig.nod[0]); hi = Math.max(hi, p.rig.nod[0]); } }); assert.ok(hi - lo > .08 && hi < .4 && lo > -.05, `${lo} to ${hi}`); for (let t = 0; t < 4; t += DT) assert.ok(len(sub(beat(t + DT), beat(t))) < .06, 'no jerks'); });
  test('eases in and out, and a hand that waits lets go first', () => { const g = t => ({ t, len: 5 }); assert.equal(into(g(0)), 0); assert.equal(into(g(2)), 1); assert.equal(into(g(5)), 0); assert.ok(into(g(.3), .12) < into(g(.3))); assert.ok(into(g(4.7), .12) < into(g(4.7))); assert.equal(into({ t: 3, len: Infinity }), 1); assert.equal(into({ t: -1, len: Infinity }), 0); });
});

describe('with the ball', () => {
  test('in practice he keeps the ball against his hip and stays planted as he takes it in both hands', () => {
    const G = game({ solo: true, user: true }), p = G.practice.man, b = G.ball;
    let feet, hip = 0, both = 0;
    for (let i = 0; i < 15 / DT; i++) {
      G.step(DT);
      if (G.t < 1) continue;
      const at = b.drawn || [b.x, b.y, b.z], hips = bone(p, 'Pelvis'), wrist = bone(p, 'L Hand');
      const ankles = SIDES.map(q => bone(p, q + ' Foot')), width = (ankles[0][0] - ankles[1][0]) / p.s;
      feet ??= ankles;
      assert.ok(width > .34 && width < .50, `ankles ${width.toFixed(2)} m apart`);
      ankles.forEach((a, j) => {
        const toe = sub(bone(p, SIDES[j] + ' Toe0'), a);
        assert.ok(len(sub(a, feet[j])) < .02, `${SIDES[j]} foot moved`);
        assert.ok(toe[2] > 2 * Math.abs(toe[0]), `${SIDES[j]} foot turned sideways`);
      });
      assert.ok(angle(sub(bone(p, 'Head'), hips), [0, 1, 0]) < 10, 'leans over the ball');
      assert.ok(len(sub(wrist, at)) < .19, 'left hand lost the ball');
      if (p.A.grip === 'hip~') {
        hip++;
        const elbow = bone(p, 'L Forearm'), shoulder = bone(p, 'L UpperArm');
        assert.ok(angle(sub(elbow, shoulder), sub(wrist, elbow)) < 55, 'left elbow folds out');
        assert.ok(len(sub(at, hips)) < .33 * p.s, 'ball drifts away from the hip');
      } else if (p.A.pose === 'low' && len(sub(bone(p, 'R Hand'), at)) < .19) both++;
    }
    assert.ok(hip > 1 / DT && both > 1 / DT, 'saw both holds');
  });
  for (const n of Object.keys(TRICKS)) test(`${n}: the ball moves smoothly and stays with his hands`, () => {
    for (const [who, pl] of Object.entries(BODIES)) for (const side of [0, 1]) {
      const [G, p] = still(pl, true), b = G.ball, tag = `${n}, ${who}, ${side ? 'right' : 'left'}`; go(G, .5); let was = [b.x, b.y, b.z]; G.acting.strike(p, n, 0, side); p.A.g.len = 6; go(G, 6.5, t => {
        const at = [b.x, b.y, b.z], T = `${tag} at ${t.toFixed(2)}`; assert.ok(len(sub(at, was)) < .075, `${T}: the ball jumps ${(len(sub(at, was)) * 100).toFixed(1)} cm`); was = at; sound(p, T);
        if (n === 'tuck' && t > 1 && t < 5) {
          const ball = b.drawn || at, [arm, elbow, wrist] = ['UpperArm', 'Forearm', 'Hand'].map(part => bone(p, SIDES[side] + ' ' + part));
          assert.ok(len(sub(ball, bone(p, 'Pelvis'))) < .34 * p.s, `${T}: the ball leaves his hip`);
          assert.ok(angle(sub(elbow, arm), sub(wrist, elbow)) < 60, `${T}: the elbow folds out`);
          assert.ok(len(sub(wrist, ball)) < .19, `${T}: the carrying hand leaves the ball`);
        }
        if (n !== 'finger' && t > 1 && t < 5) {
          const gripping = n === 'juggle' ? SIDES.filter((q, i) => juggling(i, p.A.g.handT, side ? -1 : 1, p.A.seed, p.s).held) : SIDES;
          if (!gripping.length) return;
          const d = Math.min(...gripping.map(q => len(sub(bone(p, `${q} Hand`), at))));
          assert.ok(d < .20, `${T}: the holding hand is ${d.toFixed(2)} m from the middle of the ball`);
        }
      }); assert.equal(p.A.g?.n === n, false, `${tag}: over`);
    }
  });
  test('it spins on the very tip of his finger, about an upright axis', () => {
    for (const [who, pl] of Object.entries(BODIES)) for (const side of [0, 1]) {
      const [G, p] = still(pl, true), b = G.ball; G.acting.strike(p, 'finger', 0, side); go(G, 2); const spin = b.spin; go(G, 1, () => {
        const r = p.rig, A = r.L.arm[side], [along, out, across] = r.L.tip[side], x = [A.hd[1] * A.pn[2] - A.hd[2] * A.pn[1], A.hd[2] * A.pn[0] - A.hd[0] * A.pn[2], A.hd[0] * A.pn[1] - A.hd[1] * A.pn[0]], v = [0, 1, 2].map(k => A.hd[k] * along + A.pn[k] * out + x[k] * across), g = A.Ha * 9, H = bone(p, `${SIDES[side]} Hand`), tip = H.map((h, k) => h + (r.G[g + k * 3] * v[0] + r.G[g + k * 3 + 1] * v[1] + r.G[g + k * 3 + 2] * v[2]) * p.s);
        const d = len(sub(tip, [b.x, b.y - CT.B, b.z])); assert.ok(d < .03, `${who}: ${(d * 100).toFixed(1)} cm from the bottom of the ball`);
      }); assert.ok(b.upright); assert.ok(Math.abs(b.spin - spin) > 6); G.acting.strike(p, 'palm'); go(G, .1); assert.ok(!b.upright);
    }
  });
  test('he slaps the ball on his finger with all of him, over feet that stay put, and is never quite still', () => {
    const reach = l => Math.hypot(...[0, 1, 2].map(k => Math.max(...l.map(v => v[k])) - Math.min(...l.map(v => v[k]))));
    for (const [who, pl] of Object.entries(BODIES)) for (const side of [0, 1]) {
      const [G, p] = still(pl, true), tag = `${who}, ${side ? 'right' : 'left'}`, free = `${SIDES[1 - side]} Hand`, slaps = [], rest = [], chest = () => { const i = p.rig.L.C.Spine2 * 9, M = p.rig.G; return Math.atan2(M[i + 2], M[i + 8]) * DEG * (side ? -1 : 1); }; go(G, .5); G.acting.strike(p, 'finger', 0, side); p.A.g.len = 11; go(G, 1.2);
      go(G, 7, () => { const q = G.acting.since(p), at = { q, turn: chest(), hand: bone(p, free), foot: SIDES.map(s => bone(p, `${s} Foot`)), hips: bone(p, 'Pelvis') }; if (q > -.3 && q < .5) { if (!slaps.length || q < slaps.at(-1).at(-1).q) slaps.push([]); slaps.at(-1).push(at); } else rest.push(at); });
      const whole = slaps.filter(l => l[0].q < -.2 && l.at(-1).q > .4); assert.ok(whole.length >= 2, `${tag}: ${whole.length} slaps`);
      for (const l of whole) { const back = l.reduce((a, b) => b.turn < a.turn ? b : a), round = l.reduce((a, b) => b.turn > a.turn ? b : a); assert.ok(round.turn - back.turn > 9, `${tag}: his chest turns only ${(round.turn - back.turn).toFixed(1)} degrees`); assert.ok(back.q < round.q, `${tag}: he turns to it before he winds up`); assert.ok(reach(l.map(v => v.hips)) > .02, `${tag}: his hips stay where they are`); }
      for (let i = 0; i + 30 < rest.length; i += 30) if (rest[i + 29].q - rest[i].q > .3) assert.ok(reach(rest.slice(i, i + 30).map(v => v.hand)) > .002, `${tag}: the hand that waits is nailed to the air`);
      for (const k of [0, 1]) assert.ok(reach([...slaps.flat(), ...rest].map(v => v.foot[k])) < .02, `${tag}: a foot slides`);
    }
  });
  test('each toss has its own timing, with the same gravity for every build and no jolt at contact', () => {
    for (const [seed, size] of [[.12, .9], [.81, 1.1]]) {
      const at = t => TRICKS.juggle.ball(t, 1, 0, 0, seed, size);
      const hand = (i, t) => juggling(i, t, 1, seed, size);
      const h = .001, durations = [];
      let start = 0, held = false;
      for (let j = 1; j < 4 * BEAT / h; j++) {
        const t = j * h, a = at(t - h), b = at(t), c = at(t + h);
        const catching = [0, 1].find(i => hand(i, t).held);
        const change = sub(sub(c, b), sub(b, a));
        assert.ok(len(change) / h < .06, `velocity jumps at ${t}`);
        if (catching !== undefined && !held) {
          assert.equal(catching, 1 - durations.length % 2);
          durations.push(t - start);
          assert.ok(at(t + .09)[1] < b[1] - .06, 'the palm gives under the catch');
        } else if (catching === undefined && held) start = t;
        else if (catching === undefined && t > start + .002 && t < start + .32) {
          assert.ok(Math.abs(size * change[1] / (h * h) + 9.81) < .01);
        }
        held = catching !== undefined;
      }
      assert.equal(durations.length, 4);
      assert.ok(Math.max(...durations) - Math.min(...durations) > .03);
    }
  });
  test('both hands push through a self-toss, open in flight and cushion each catch', () => {
    for (const size of [.9, 1.1]) {
      const height = t => { const h = selfToss(t, size); return size * (h.y + h.air); };
      let last = selfToss(0, size), throws = 0;
      for (let j = 1; j < 1500; j++) {
        const t = j / 1000, now = selfToss(t, size);
        if (now.air && !last.air) {
          throws++;
          assert.ok(now.y > selfToss(t - .09, size).y + .08);
          assert.ok(selfToss(t + .18, size).open > .9);
        }
        if (!now.air && last.air) assert.ok(selfToss(t + .09, size).y < now.y - .06);
        if (now.air > .04) assert.ok(Math.abs((height(t - .001) + height(t + .001) - 2 * height(t)) * 1e6 + 9.81) < .01);
        last = now;
      }
      assert.equal(throws, 2);
      assert.equal(last.air, 0);
    }
  });
});

describe('when', () => {
  test('a stance taken up for the introductions lasts, and the others keep still', () => {
    const [G, p] = still(BODIES.tallest); G.acting.strike(p, 'folded', 2, 0); go(G, 12); assert.equal(p.A.g.n, 'folded'); assert.equal(G.p[1].A.g, null);
  });
  test('a trick ends with the ball', () => { const [G, p] = still(BODIES.tallest, true); G.acting.strike(p, 'juggle', 1, 0); go(G, 1); assert.equal(p.A.g.n, 'juggle'); G.give(G.p[5], 'hold'); go(G, .1); assert.equal(p.A.g, null); });
  test('when play resumes mid-toss, he finishes the catch without throwing again', () => {
    // G.idle clears the home team's gestures as soon as they are no longer set.
    const G = empty(), p = put(G.p[5], 0, 0);
    G.phase = 'dead';
    G.pt = 1e9;
    G.give(p, 'hold');
    G.acting.strike(p, 'juggle', 0, 0);
    go(G, EASE + .12);
    const receiving = () => juggling(1, p.A.g.handT, 1, p.A.seed, p.s).held;
    assert.ok(!receiving());
    G.acting.stop(p, true);
    let caught = false;
    go(G, EASE - DT, () => {
      if (caught) assert.ok(receiving(), 'threw it back');
      caught ||= receiving();
    });
    assert.ok(caught);
    go(G, .25);
    assert.equal(p.A.g, null);
    for (const q of SIDES) assert.ok(len(sub(bone(p, q + ' Hand'), [G.ball.x, G.ball.y, G.ball.z])) < .19);
  });
  test('broken off, he takes the ball back in both hands first', () => { const [G, p] = still(BODIES.tallest, true); G.acting.strike(p, 'finger', 0, 0); go(G, 2); G.acting.stop(p, true); assert.ok(p.A.g); go(G, EASE + .1); assert.equal(p.A.g, null); go(G, .5); for (const q of SIDES) assert.ok(len(sub(bone(p, `${q} Hand`), [G.ball.x, G.ball.y, G.ball.z])) < .19); });
  test('nobody stands like a statue: hips and chest move in every stance and trick, over feet that stay put, and no two men keep time', () => {
    const reach = l => Math.hypot(...[0, 1, 2].map(k => Math.max(...l.map(v => v[k])) - Math.min(...l.map(v => v[k]))));
    for (const n of [...Object.keys(STANDS), ...Object.keys(TRICKS)]) {
      const paths = [.15, .8].map(seed => { const [G, p] = still(BODIES.tallest, n in TRICKS), at = { Pelvis: [], Spine2: [], 'L Foot': [], 'R Foot': [] }, shift = []; p.A.seed = seed; go(G, .5); G.acting.strike(p, n, 0, 0); go(G, 1.2); go(G, 9, () => { for (const b in at) at[b].push(bone(p, b)); shift.push(p.rig.shf); }); for (const b of ['Pelvis', 'Spine2']) assert.ok(reach(at[b]) > .03, `${n}: ${b} moves only ${(reach(at[b]) * 100).toFixed(1)} cm`); for (const b of ['L Foot', 'R Foot']) assert.ok(reach(at[b]) < .03, `${n}: ${b} slides ${(reach(at[b]) * 100).toFixed(1)} cm`); return shift; });
      if (['folded', 'behind', 'hips', 'tuck'].includes(n)) assert.ok(Math.max(...paths[0].map((v, i) => Math.abs(v - paths[1][i]))) > .02, `${n}: two men in step`);
    }
  });
  test('hands go to his hips even if he has never reached for a steal', () => { const [G, p] = still(BODIES.tallest); assert.equal(p.rt, undefined); G.acting.strike(p, 'hips', 0, 0); go(G, 1); assert.ok(p.rig.ik[0] > .9 && p.rig.ik[1] > .9); });
  test('men do these at a stoppage by themselves, with and without the ball, but never the one you control', () => {
    const G = empty({ user: true }), seen = new Set(); G.phase = 'dead'; G.pt = 1e9; G.give(G.p[7], 'hold'); for (const p of G.p) p.A.log = []; go(G, 0); for (let i = 0; i < 90 / DT; i++) { G.step(DT); G.ev.length = 0; if (G.ctrl.A.g) assert.fail('he did something by himself'); }
    for (const p of G.p) for (const [, , n] of p.A.log) seen.add(n); assert.ok(['folded', 'held', 'low', 'chin'].some(n => seen.has(n)), 'arms folded'); for (const n of ['behind', 'one', 'hips', 'juggle']) assert.ok(seen.has(n), n);
  });
});
test('a man too tired to stand up straight drops what he was doing and puts his hands on his knees', () => { const [G, p] = still(men[0]); go(G, .5); G.acting.strike(p, 'hips', 0, 1); go(G, 1); assert.ok(p.A.g); G.fatigue.tired = () => 1; go(G, 1); assert.ok(p.rest); assert.equal(p.A.g, null); sound(p, 'tired'); });
