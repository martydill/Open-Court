// Where each player's hands go: on the ball, on the rim, up in a shooter's face or on his own knees.
// f is the pose being built (see posing.js). f.H holds a target per hand, left then right: p where the wrist goes, f along the fingers,
// n out of the palm, w how strongly, pole where the elbow points, on how he holds it if there is something in it, wrap how far the fingers have closed round a bar, c where the middle of the ball is that his fingers lie on, if on doesn't say, rate how fast, and exact that the way there has been drawn and the rig is not to smooth it, join that he may be somewhere else when it begins, and has to get there first, begin that this is where it does, and quick how fast he gets there, if there is no time to lose, and up how much of the way it goes up with his shoulder as that rises, if it was measured from there. f.F opens the fingers and f.GR closes them.
import { clamp, sm, mix, hyp, TAU } from '../math.js';
import { airY } from './jumps.js';
import { curve } from '../animation/dunks.js';
import { endOf } from '../animation/jumpers.js';
import { RIM_GRIP } from '../animation/anim.js';
import { STANDS, WIND, into, juggling, places } from '../animation/idles.js';
import { CT } from './court.js';
import { DRIBBLE_GRIP } from './dribble.js';
const TUCK = [.4, -1, -.5];
const WINDMILL = [.30, -.31, -.81]; // keep the elbow behind the wrist as the ball rises beside the body
const OVER = [.70, .55, .10]; // where the elbow points as he throws a dunk down: out and up, so that his forearm comes over the ring and not through it
const GRIP = [.142, .085], BOTH = [0, 1], sign = i => i ? -1 : 1;
// f and n as unit vectors, and n square to f, as the rig will have it: only then is the ball where GRIP says it is
const squared = (f, n) => { const l = Math.hypot(...f) || 1, u = f.map(v => v / l), d = n[0] * u[0] + n[1] * u[1] + n[2] * u[2], q = n.map((v, k) => v - u[k] * d), m = Math.hypot(...q) || 1; return [u, q.map(v => v / m)]; };
// Turn the palm under the ball as it reaches the hip. In an upright stance
// the hand can cup it further underneath, letting the elbow drop.
function hipGrip(dir, g, k, upright) {
  return {
    f: dir(-g * mix(.15, .72, k), mix(-.70, upright ? -.50 : -.68, k), mix(.70, .10, k)),
    n: dir(-g * mix(.9, .68, k), mix(.30, .72, k), mix(.05, -.40, k)),
    pole: [mix(.6, .90, k), mix(-.2, -.30, k), mix(-.75, -.32, k)]
  };
}
export class Hands {
  constructor(G) { this.G = G; }
  // the first of these that applies
  place(f) {
    const G = this.G, { p, a, ball: b } = f, h = b.own; if (a && (a.name === 'tie' || a.name === 'dive' || a.name === 'fall')) { G.sprawl.hands(f); return; }
    if (a?.heave && a.k && a.out == null) this.heave(f);
    else if (f.own) { if (b.st === 'drib') { if (p.dw && p.dw.w) this.dribbling(f); } else if (G.throws.of(p)) G.throws.hands(f); else if (b.st === 'hold' || b.st === 'pact') { this.holding(f); if (f.arm) G.arms.hands(f); if (f.take) G.throws.settle(f); if (f.idle) this.playing(f); } else if (a) this.shooting(f); }
    else if (a && a.D && a.name === 'layup' && !a.dunk) { const q = G.finishing.ball(p, a), up = p.rig.risen(a.hand); this.finishing(f, { sh: q.sh, b: q.b.map((v, i) => v + up[i]) }); }
    else if (a?.denied && a.lost) this.blocked(f);
    else if (a?.miss && a.done) this.recoil(f);
    else if (G.throws.of(p)) G.throws.hands(f); else if (a && a.out != null) this.afterPass(f); else if (a && a.k && !a.dunk) this.followThrough(f); else if (a && a.dunk && !a.done && !a.lost && a.D.meet && a.sh) this.dunking(f, [b.x, b.y, b.z]); else if (a && a.dunk && a.done && !a.lost) this.onRim(f); else if (a && a.name === 'block' && a.one != null) this.rebounding(f); else if (f.arm) G.arms.hands(f);
    else if (f.take) G.throws.receive(f); else if (!a && f.def && h) { const d = hyp(h.x - p.x, h.z - p.z); if (d < 2.9 && G.guard(h) === p || p === G.ctrl && d < 3.2) this.guarding(f); }
    if (!a && !f.own && !f.arm && !f.hold && !f.take && !f.ag && !f.screen && !f.cel) {
      this.counter(f);
      if (!f.def && !f.work && p.A.ctx === 'offReady') this.offer(f);
    }
    if (f.hold) G.holds.hands(f); if (f.screen) this.screening(f); if (f.cel) G.antics.hands(f); if (f.ag && !a && !f.own && !f.arm && !f.hold && !p.emo && !(p.rt > 0) && !(b.st === 'pass' && b.pass.to === p)) this.gesture(f);
    // Tuck the near elbow under the ball through a contested catch and
    // the transition from the landing pose to the ordinary hold.
    const board = a ? a.show : f.own && b.st === 'hold' && p.board?.a?.show;
    if (board?.rival) {
      const h = f.H[board.rival > 0 ? 0 : 1];
      const tuck = a ? sm(.58, .84, a.t) : 1 - sm(1, 1.30, p.board.t);
      if (tuck && h?.pole) h.pole = h.pole.map((v, j) => mix(v, TUCK[j], tuck));
    }
    if (a && a.name !== 'block' || f.own && (p.cr || f.arm)) for (const h of f.H) if (h) h.exact = h.join = true;
  }
  // Show the passer one hand on the way out of a cut. Bring the other
  // hand up on the stop, leaving actual catches to the pass animation.
  offer(f) {
    const { p, c, s, ball, near, stop, push, sp } = f;
    const side = (c * (ball.x - p.x) - s * (ball.z - p.z)) / (near || 1);
    const set = stop * (1 - sm(.34, .64, p.hl?.t || 0));
    const run = Math.max(push, p.cut ? sm(1, 3, sp) : 0);
    const k = Math.max(set, run) * sm(.8, 2, near);
    if (!k) return;
    f.offer = { side, k, set };
    for (const i of BOTH) {
      const show = k * Math.max(set, sm(-.14, .55, sign(i) * side));
      if (show < .05 || f.H[i]?.w > show) continue;
      const open = 1 - set;
      this.G.arms.arm(f, i, [.26 + .22 * open, -.12 + .18 * open, .44 - .10 * open],
        [.51, -.70, -.24], .9 * show, 17, [-.28, .14, .92]);
      f.F[i] = .95;
    }
  }
  // Open the outside arm during a cut. On a hard stop both arms come
  // forward for balance and fold back in as the knees straighten.
  counter(f) {
    const { cut, stop, p, H } = f;
    if (cut && !cut.stay && !H[cut.k]) {
      const k = cut.w * sm(0, cut.on, cut.t) * (1 - sm(cut.on, cut.off, cut.t));
      this.G.arms.arm(f, cut.k, [.62, -.32, .12], [.62, -.68, -.40], .85 * k, 19);
    } else if (stop) {
      const k = stop * (1 - sm(.23, .48, p.hl.t));
      for (const i of BOTH) if (!H[i]) this.G.arms.arm(f, i, [.42, -.29, .38], [.48, -.65, -.40], .72 * k, 14);
    }
  }
  // --------------------------------------------------------------- with the ball
  // one hand on the ball, the other out to the side or up against a defender
  dribbling(f) {
    const { p, W, dv, H, F } = f, A = p.A, D = p.dw, i = D.i, j = 1 - i, g = sign(j);
    const wrist = W(...D.w), fingers = dv(...D.f), palm = dv(...D.n);
    let on = D.touch ? DRIBBLE_GRIP : null, roll = 0;
    if (D.grip) {
      // The bounce moves from the palm to the pads. As the wrist tips
      // over, leave room for the knuckles and keep the ball on its path.
      const [out, along] = D.grip;
      // On a smaller hand move the wrist forward and lift the palm a
      // little, keeping the last push within reach of the shorter fingers.
      const forward = Math.max(0, along - .16 * p.s);
      const space = Math.max(0, .139 + .5 * forward - out);
      for (let k = 0; k < 3; k++) wrist[k] += fingers[k] * forward - palm[k] * space;
      if (D.touch) on = [out + space, along - forward];
      roll = sm(.115, .16, along);
    }
    // A guarded bounce is lower. Keep the elbow outside the ribs as
    // the wrist follows through under the shoulder.
    const elbow = .05 + (D.grip ? .12 * A.gk : 0);
    H[i] = { p: wrist, f: fingers, n: palm, w: 1, on, roll, pole: [elbow, -.30, -.95], rate: 26 };
    // Spread the fingers while the ball is still on the way up.
    F[i] = D.touch ? 1 : D.grip ? mix(.45, 1, sm(.45, .63, p.drp)) : .45;
    if (D.o) { const o = D.o; H[j] = { p: W(...o.w), f: dv(...o.f), n: dv(...o.n), w: o.k, pole: [.05, -.30, -.95], rate: 18 }; F[j] = .45; return; } if (p.cr) return;
    if (f.firstBounce) {
      // Peel the guide hand off the catch and take it across the first
      // stride as a shield, without following the dribble to the floor.
      const out = sm(.03, .20, A.ds);
      this.G.arms.arm(f, j, [.20 + .22 * out, -.20 - .065 * out, .35 + .12 * out],
        [.58, -.70, -.29], .94 * f.firstBounce, 18, [-.5, -.68, .53]);
      // Carry the wrist's catch velocity into the shield even if this
      // is its first smoothed target and there is no earlier sample.
      H[j].begin = A.ds <= this.G.dt;
      return;
    }
    if (f.exit && !f.exit.back && !p.hs) {
      // The old dribble hand guards the new lane for the first stride.
      this.G.arms.arm(f, j, [.38, -.28, .39], [.54, -.70, -.30], f.exit.k * .86, 17);
      // After a hesitation that arm is still low at his side.
      H[j].begin = f.exit.leavingPause;
      return;
    }
    if (A.gk > .25) { const shield = Math.cos((p.drp - .25) * TAU); H[j] = { p: W(g * (.36 + .045 * shield), (1.22 - .16 * A.gk - .055 * shield) * p.s, .46 + .04 * shield), f: dv(-g * .80, .12, .55), n: dv(-g * .10, -.35, .95), w: sm(.25, .7, A.gk) * .9, pole: [.42, -.60, -.15], rate: 7 }; return; }
    const lo = 1 - sm(2.2, 4.2, hyp(p.vx, p.vz)), bob = Math.cos((p.drp - .1) * TAU) * (.035 + .03 * (1 - sm(1, 2.7, Math.abs(f.vl)))); H[j] = { p: W(g * .37, (1.03 + bob) * p.s, .20 + bob * .8), f: dv(-g * .22, .06, .97), n: dv(-g * .45, -.85, .1), w: .72 * lo, pole: [.18, -.40, -.85], rate: 7 };
  }
  // both hands on it, or one while he plays with it
  holding(f) {
    const { p, H, F, ball: b, practiceHold } = f, A = p.A, y = p.yaw + A.tw, c = Math.cos(y), s = Math.sin(y), dir = (l, u, f) => [c * l + s * f, u, -s * l + c * f];
    const roll = A.g?.n === 'twirl' ? A.g.roll : 0;
    const toss = A.g?.n === 'toss' && A.g.shown, base = [b.x, b.y - (toss?.air || 0) * p.s, b.z], one = A.grip ? (A.grip === 'hip' ? 1 : 0) : -1, line = this.G.freeThrows.shooter(p);
    for (const i of BOTH) {
      const g = sign(i); if (one >= 0 && i !== one) continue; const sh = p.rig.shoulder(i), up = mix(mix(.42, -.60, sm(.12, .42, (sh[1] - base[1]) / p.s)), -.05, A.cup); // the fingers follow the forearm: down when the ball is low, up when it is high
      // Turning while the ball is still in front snaps the wrist across it.
      const hip = one >= 0 && hipGrip(dir, g, sm(.16, .30, g * A.bp[0]), practiceHold);
      const [f, n] = hip ? squared(hip.f, hip.n) : squared(dir(-g * .12, up + (toss?.flick || 0) + g * roll * .45, .9), dir(-g, .02 + A.cup * .75 + g * roll, .06));
      const pole = hip ? hip.pole : line ? [.15, -.8, -.6] : [.55 + .35 * A.gk, -.5, -.45 + .45 * A.gk];
      if (toss?.air > 0) {
        const spread = dir(g * .066 * toss.open, 0, -.025 * toss.open);
        H[i] = { p: base.map((v, j) => v + spread[j] - n[j] * GRIP[0] - f[j] * GRIP[1]), f, n, w: 1, pole, rate: 24 };
        F[i] = 1 - .35 * toss.open;
        continue;
      }
      H[i] = { p: [0, 1, 2].map(k => base[k] - n[k] * .142 - f[k] * .085), f, n, w: 1, c: base, on: GRIP, pole, rate: 14 }; F[i] = 1; // guarded, he leans over it: elbows wide, clear of his chest
    }
  }
  // Keep both palms on the dip. A one-handed throw releases the guide
  // early enough to counter the wind-up. On a shove both wrists roll together.
  heave(f) {
    const { a, H, p, dv, ball, own } = f, { t, heave: D } = a;
    const bp = own ? [ball.x, ball.y, ball.z] : a.k.ball;
    const angle = curve(D.ball, a.k.time, 4) * Math.PI / 180, snap = sm(a.rel, a.rel + .15, t);
    f.F = [0, 0];
    for (const i of BOTH) {
      const side = sign(i), guide = D.free && i !== a.hand;
      const off = guide ? sm(D.off, D.off + .15, t) : 0;
      const inward = guide ? .96 : mix(.92, D.free ? .12 : .74, sm(.14, .42, t));
      const r = Math.sqrt(1 - inward * inward), th = guide ? angle * .4 : angle;
      const n = dv(-side * inward, r * Math.sin(th), r * Math.cos(th));
      const dir = dv(0, Math.cos(th), -Math.sin(th));
      const spread = dv(side * (D.free ? 0 : .16 * snap), 0, 0);
      const wrist = bp.map((v, j) => v - n[j] * GRIP[0] - dir[j] * GRIP[1] + spread[j]);
      if (off) {
        const [x, y, z] = [1, 2, 3].map(j => curve(D.free, t, j) * p.s);
        const reach = dv(side * x, y, z), fingers = dv(side * .28, -.32, .90), palm = dv(-side * .85, -.50, .10);
        for (let j = 0; j < 3; j++) {
          wrist[j] = mix(wrist[j], a.k.sh[j] + reach[j], off);
          dir[j] = mix(dir[j], fingers[j], off);
          n[j] = mix(n[j], palm[j], off);
        }
      }
      const held = own && !off;
      H[i] = { p: wrist, f: dir, n, on: held ? GRIP : null, w: 1 - sm(a.land, a.end, t),
        pole: [.58, -.65, -.18], rate: held ? 40 : 26 };
      f.F[i] = held ? 1 : !guide && t < a.land ? 2 : 0;
    }
  }
  shooting(f) {
    const { a, H, ball: b } = f, bp = [b.x, b.y, b.z]; f.F = [1, 1];
    if (a.k) {
      const k = a.k, o = 1 - a.hand;
      // Let the ball roll off the pads during the final wrist snap.
      // Only move the hand. The release and the shot forecast share
      // the same ball path in Shooting.motion.
      const roll = a.kind === 'hook' || a.fake ? 0 : sm(a.rel - .11, a.rel, a.t);
      const on = [GRIP[0], GRIP[1] + .048 * roll];
      H[a.hand] = { p: bp.map((v, i) => v - k.n[i] * on[0] - k.h[i] * on[1]),
        f: k.h, n: k.n, w: 1, on, roll, pole: k.pole, rate: 34 };
      H[o] = { p: [0, 1, 2].map(i => bp[i] + k.go[i]), f: k.gh, n: k.gn, w: 1 - .4 * sm(a.rel - .05, a.rel, a.t), c: a.kind === 'hook' || a.t > a.rel - .04 ? null : bp, pole: [.50, -.80, .30], rate: 26 }; const { p } = f, h = H[o]; a.guide = { p: [h.p[0] - p.x, h.p[1], h.p[2] - p.z], f: h.f, n: h.n, w: h.w, pole: h.pole };
    }
    if (a.dunk) this.dunking(f, bp); else if (a.D) this.finishing(f, { b: bp, sh: a.sh }); else if (a.name === 'layup') this.layupGuide(f, bp);
  }
  // As the shooting arm goes up, the guide hand peels off in front of the
  // chest. Let the captured downswing take over again by release.
  layupGuide(frame, b) {
    const { p, a, H, dv } = frame, i = 1 - a.hand, side = sign(i);
    if (a.t >= a.rel) return;
    this.gather(frame, b);
    const h = H[i], off = sm(.55, .73, a.t);
    if (!h || !off) return;
    const float = a.kind === 'float', wide = float ? .16 : .25;
    const down = float ? .53 * sm(.79, a.rel, a.t) : sm(.73, a.rel, a.t);
    const shoulder = p.rig.shoulder(i), reach = dv(side * wide, .04 - .36 * down, .42 - .20 * down);
    const blend = (from, to) => from.map((v, j) => mix(v, to[j], off));
    h.p = blend(h.p, shoulder.map((v, j) => v + reach[j] * p.s));
    [h.f, h.n] = squared(blend(h.f, dv(side * .35, -.6 * down, 1)), blend(h.n, dv(-side * .6, -.8, .1)));
    h.w *= 1 - sm(.77, a.rel, a.t);
    h.on = null;
  }
  // Keep the other hand on the side of the ball through the gather.
  gather({ p, a, dv, H }, b) {
    // Let a low bounce come up into reach before the guide hand joins it.
    const age = a.t - a.t0, reach = a.pickup ? sm(.04, .13, age) : sm(0, .10, age);
    const i = 1 - a.hand, w = a.D?.base === 'shot' ? 1 : reach; if (w <= 0) return; const l = p.rig.shoulder(i), n = dv(-sign(i) * .92, .25, .10), d = b.map((v, k) => v - l[k]), m = Math.hypot(...n), c = d.reduce((s, v, k) => s + v * n[k], 0) / m / m, f = d.map((v, k) => v - n[k] * c), q = Math.hypot(...f) || 1;
    H[i] = { p: b.map((v, k) => v - n[k] / m * GRIP[0] - f[k] / q * GRIP[1]), f: f.map(v => v / q), n: n.map(v => v / m), w, on: GRIP, pole: [.60, -.60, -.15], rate: 34 };
  }
  // A drawn layup. One hand under or behind the ball all the way, and on along its path once it has gone; the other on the side of it until he goes up,
  // then out for balance or up between him and a blocker. b: the ball, or where it would be, and sh the middle of his shoulders
  finishing({ p, a, dv, H, F }, { b, sh }) {
    const D = a.D, K = D.ball, t = a.t, g = sign(a.hand), first = K[0][0], w = sm(Math.max(a.t0, first - .22), Math.max(a.t0 + .08, first - .08), t) * (1 - sm(a.rel + .16, a.land - .02, t)); if (w <= 0 || !sh) return; const joint = i => p.rig.shoulder(i), dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2], unit = v => { const l = Math.hypot(...v) || 1; return v.map(q => q / l); }, flat = (v, n) => unit(v.map((q, k) => q - n[k] * dot(v, n)));
    { const i = a.hand, an = curve(K, t, 4) * Math.PI / 180, up = clamp(curve(K, t, 2) / .5, 0, 1), under = sm(30, 80, curve(K, t, 4)), n = unit(dv(-g * curve(K, t, 5), Math.sin(an), Math.cos(an))), f = flat(unit(b.map((v, k) => v - joint(i)[k])).map((v, k) => v + dv(0, .1, .25)[k]), n); H[i] = { p: b.map((v, k) => v - n[k] * GRIP[0] - f[k] * GRIP[1]), f, n, w, on: GRIP, pole: [mix(mix(.45, .60, up), mix(.30, .12, up), under), mix(-.75, -.20, up), mix(mix(-.30, .25, up), mix(-.10, .60, up), under)], rate: 40 }; F[i] = a.done ? 2 : 1; }
    const i = 1 - a.hand, e = -g, q = this.G.finishing.at(p, sh, p.yaw, 0, 0, 0).map((v, k) => v + dv(e * curve(D.free, t, 1), curve(D.free, t, 2), curve(D.free, t, 3))[k] * p.s), off = sm(D.off, D.off + .16, t), an = curve(D.free, t, 4) * Math.PI / 180, arm = unit(q.map((v, k) => v - joint(i)[k])), n1 = unit(dv(-e * .35, Math.sin(an), Math.cos(an))), f1 = flat(arm, n1), n0 = unit(dv(-e * .92, .25, .10)), f0 = flat(unit(b.map((v, k) => v - joint(i)[k])), n0), on = b.map((v, k) => v - n0[k] * GRIP[0] - f0[k] * GRIP[1]);
    const n = unit(n0.map((v, k) => mix(v, n1[k], off))); H[i] = { p: on.map((v, k) => mix(v, q[k], off)), f: flat(f0.map((v, k) => mix(v, f1[k], off)), n), n, w, up: off, pole: [.60, -.60, -.15], rate: mix(34, 18, off) }; F[i] = 1 - .65 * off;
  }
  // the arm reaches from the shoulder through the ball, and the palm turns over it on the way to the rim
  dunking({ p, a, c, s, dv, H }, at) {
    // A new gather can be posed before the first ball update supplies the shoulders.
    a.sh ??= this.G.dunks.drawn(p, a, a.t, p.x, p.z, p.yaw).sh;
    const D = a.D, K = D.ball, end = K[K.length - 1][0], t = a.t, fly = D.meet && t < D.meet && (!D.toss || a.toss), w = fly ? Math.max(sm(D.meet - .34, D.meet - .10, t), D.toss ? 1 - sm(D.toss + .02, D.toss + .20, t) : 0) : D.toss && t < D.toss ? 0 : sm(K[0][0] - .13, K[0][0], t + (a.t0 > K[0][0] - .1 ? .1 : 0)), ph = curve(K, t, 4) * Math.PI / 180, u = clamp((t - end) / (a.rel - end), 0, 1), rim = a.back ? -1.9 : -1.45, snap = sm(.30, 1, u), palm = ph * (1 - snap) + (rim + Math.round((ph - rim) / (2 * Math.PI)) * 2 * Math.PI) * snap, m = sm(-.3, .3, curve(K, t, 2));
    if (D.toss && !fly && t < D.toss) return;
    // Reach for the catch point. The lob can still be beside the drawn
    // path for a frame as he catches it.
    const held = fly ? this.reachFor(D.toss ? at : this.G.dunks.drawn(p, a, t, p.x, p.z, p.yaw, D.meet).b, a.sh, .74 * p.s)
      : D.meet && t < end ? this.G.dunks.drawn(p, a, t, p.x, p.z, p.yaw).b : at;
    const start = D.free?.[0][0];
    const free = a.two ? 0 : D.swap ? sm(D.swap, D.swap + .14, t) : sm(start - .10, start + .10, t);
    if (!a.two && !D.swap && !D.meet && free < 1) this.gather({ p, a, dv, H }, at);
    for (const i of BOTH) if (a.two || i === a.hand || D.swap) {
      // The receiving hand waits at the transfer point. The passing hand
      // leaves from that same point as the ball goes up.
      const passing = i !== a.hand;
      if (D.swap && passing && free === 1) continue;
      const on = D.swap && !passing ? sm(D.swap - .22, D.swap - .02, t) : 1;
      if (on <= 0) continue;
      const wait = D.swap && (passing ? t > D.swap : t < D.swap);
      const bp = wait ? this.G.dunks.drawn(p, a, t, p.x, p.z, p.yaw, D.swap).b : held;
      const g = sign(i), f = [bp[0] - a.sh[0] - c * g * .22, bp[1] - a.sh[1], bp[2] - a.sh[2] + s * g * .22], fl = Math.hypot(...f) || 1; for (let q = 0; q < 3; q++) f[q] /= fl; let n = a.two ? dv(-g * mix(.80, .45, snap), mix(.6, .9, snap) * Math.sin(palm), mix(.6, .9, snap) * Math.cos(palm)) : dv(-g * .10, Math.sin(palm), Math.cos(palm));
      // Receive the transfer from the side. Reaching under the thigh palm up
      // would force the wrist to flip over as the arm swings out.
      if (D.swap && i === a.hand) {
        const side = dv(-g, .2, .2);
        n = n.map((v, j) => mix(side[j], v, sm(D.swap + .01, D.swap + .14, t)));
      }
      // Roll the palm behind the ball as the elbow rises.
      if (D.roll && t < D.roll + .19) {
        const start = D.roll, side = dv(-g, .15, .2);
        n = n.map((v, j) => mix(side[j], v, sm(start, start + .19, t)));
      }
      const fd = n[0] * f[0] + n[1] * f[1] + n[2] * f[2]; n = n.map((v, q) => v - f[q] * fd); const nl = Math.hypot(...n) || 1; n = n.map(v => v / nl);
      H[i] = { p: [0, 1, 2].map(q => bp[q] - n[q] * .142 - f[q] * .085), f, n, w: w * on, on: GRIP, dunk: true, arc: !!D.swap, pole: (a.two ? [.7 - .2 * m, .1 * m - .45 * (1 - m), .5 * m] : [.35 + .3 * m, mix(-.45, .25, m), .35 * m - .65 * (1 - m)]).map((v, q) => mix(v, a.back ? v : OVER[q], snap)), rate: 40 };
      if ((D.finish || a.style) === 'windmill') {
        const k = clamp((t - .57) / .12, 0, 1) * clamp((.90 - t) / .085, 0, 1);
        H[i].pole = H[i].pole.map((v, j) => mix(v, WINDMILL[j], k));
      }
      (a.lastH || (a.lastH = []))[i] = { p: [...H[i].p], f: [...f], n: [...n] };
    }
    if (free) this.balance(H, a, p, dv, free);
  }
  // Keep the guide hand under control throughout the change of targets.
  // Fading the arm itself here would bring back the captured layup swing.
  balance(H, a, p, dv, on = 1) {
    const { D, t } = a, K = D.free;
    const i = 1 - a.hand, g = sign(i), was = H[i];
    const sh = D.base === 'shot' && !a.done ? a.sh : this.G.dunks.drawn(p, a, t, p.x, p.z, p.yaw).sh;
    const x = curve(K, t, 1), y = curve(K, t, 2), z = curve(K, t, 3);
    const d = dv(g * x, y, z);
    const [f, n] = squared(dv(g * (x - .20), y, z), dv(-g * .55, -.65, .45));
    const blend = (key, to) => was && on < 1 ? to.map((v, j) => mix(was[key][j], v, on)) : to;
    H[i] = { p: blend('p', sh.map((v, j) => v + d[j] * p.s)), f: blend('f', f), n: blend('n', n),
      pole: blend('pole', [.38, -.52, -.78]), rate: 14, arc: true,
      w: mix(was?.w ?? 0, 1, on) * (1 - sm(a.land - .12, a.land + .08, t)) };
  }
  // a ball still out of reach: as far toward it as the arm goes
  reachFor(b, sh, l) { const d = [0, 1, 2].map(k => b[k] - sh[k]), m = Math.min(1, l / (Math.hypot(...d) || 1)); return sh.map((v, k) => v + d[k] * m); }
  // --------------------------------------------------------------- the ball has just gone. Passes that aren't out of a shot are in throws.js
  afterPass({ p, a, W, dv, H }) { const k = 1 - sm(.09, .29, a.out); for (const i of BOTH) { const g = sign(i); H[i] = { p: W(g * .13, 1.30 * p.s, .66), f: dv(g * .12, -.05, 1), n: dv(g * .7, -.6, .2), w: k, pole: [.55, -.4, 0], rate: 20 }; } }
  // the shooting hand as the captured one goes, and the free hand in one of a few ways: see ENDS in animation/jumpers.js
  followThrough(f) {
    const { p, a, W, dv, H } = f, k = a.k, l = a.hand ? 1 : -1, o = 1 - a.hand, e = a.end, t = a.t - a.rel, up = airY(a), end = a.kind === 'hook' ? 'guide' : endOf(a), w = sm(.02, .17, t) * (1 - sm(e - .20, e, a.t)), dn = end === 'high' ? sm(.34, .57, t) : sm(.20, .46, t), hi = a.f.hi * (1 - dn); f.F = [0, 0]; f.F[a.hand] = a.t < a.land + .03 && !(end === 'snap' && t > .26) ? 2 : 0;
    if (end === 'wide') { const q = sm(-.02, .12, t), z = sm(.18, .50, t); H[o] = { p: W(l * mix(mix(.20, .35, q), .29, z), (mix(mix(2.02, 1.76, q), 1.14, z) + a.f.hi * (1 - q)) * p.s + up, mix(.24, .32, z)), f: dv(l * mix(.10, .26, q), mix(.95, .25, z), mix(.18, .85, z)), n: dv(l * mix(-.95, -.55, q), mix(0, -.45, z), mix(.2, .75, q)), w: sm(-.02, .06, t) * (1 - sm(e - .20, e, a.t)), pole: [.55, -.75, .10], rate: 22 }; }
    else H[o] = { p: W(l * (mix(.17, .24, dn) + .09 * Math.sin(Math.PI * dn)), (mix(2.02, 1.24, dn) + hi) * p.s + up, mix(.22, .33, dn) + .17 * Math.sin(Math.PI * dn)), f: dv(l * mix(.06, -.05, dn), mix(.98, .30, dn), mix(.15, .85, dn)), n: dv(l * mix(-.95, -.70, dn), .0, mix(.2, -.2, dn)), w, pole: [.45, -.80, .15], rate: 13 };
    if (a.guide && t < .16) { const u = sm(-.02, .16, t), q = a.guide, h = H[o], to = (v, x) => v.map((y, i) => mix(y, x[i], u)); H[o] = { ...h, p: to([q.p[0] + p.x, q.p[1], q.p[2] + p.z], h.p), f: to(q.f, h.f), n: to(q.n, h.n), pole: to(q.pole, h.pole), w: Math.max(h.w, q.w * (1 - u)) }; } // on from where it lay on the ball
    H[a.hand] = { p: k.q, f: k.h, n: k.n, w: k.fade, up: a.kind === 'hook' ? 0 : sm(0, .20, t) * (1 - sm(a.land - .10, a.land + .10, a.t)), pole: k.pole, rate: 30 }; if (end !== 'snap') { const z = sm(a.land - .035, a.land + .26, a.t), h = H[a.hand], to = (v, q) => v.map((x, i) => mix(x, q[i], z)); if (z > 0) { h.p = to(h.p, W(-l * .24, 1.08 * p.s, .30)).map((v, i) => v + dv(0, 0, (a.kind === 'hook' ? .15 : .33) * Math.sin(Math.PI * z))[i]); h.f = to(h.f, dv(l * .05, -.35, .92)); h.n = to(h.n, dv(l * .60, -.78, -.15)); h.pole = [.40, -.60, -.45].map((v, i) => mix(k.pole[i], v, z)); h.w = 1 - sm(e - .26, e, a.t); } return; } // down in front of his shoulder once he has landed, and out round it, with his elbow no more than half bent
    const z = sm(.12, .42, t), h = H[a.hand], to = (v, q) => v.map((x, i) => mix(x, q[i], z)); h.p = to(h.p, W(-l * .30, 1.12 * p.s + up, .30)); h.p = h.p.map((v, i) => v + dv(0, 0, (a.kind === 'hook' ? .16 : .33) * Math.sin(Math.PI * z))[i]); h.f = to(h.f, dv(l * .10, -.25, .95)); h.n = to(h.n, dv(l * .25, -.95, -.15)); h.w = Math.max(h.w, z); h.pole = [.55, -.55, -.35]; // down in front of him, not through his chest
  }
  // After a clean block the hand is empty, but the shoulder still
  // drives the wrist over the front iron. A body hit cuts the arc short.
  blocked({ p, a, H, F, dv }) {
    const q = a.denied, t = (a.t - q.start) / a.air;
    const through = sm(q.start, a.rel + .02, a.t);
    const hit = sm(.65, 2.7, q.load);
    const lower = sm(a.rel + .015, a.land, a.t);
    const drop = mix(lower, sm(.035, .36, t), hit);
    const hoop = this.G.hoop(p.team);
    for (const i of BOTH) {
      const g = sign(i), main = a.two || i === a.hand, start = main ? a.lastH?.[i] : null;
      const sh = p.rig.shoulder(i), w = main ? through : sm(0, .21, t);
      const reach = [g * (a.two ? .15 : .08), CT.RIM + .14, hoop - Math.sign(hoop) * .17];
      // Release the world-space target as he passes the hoop. Sweep
      // around the shoulder so the elbow never has to fold through it.
      const angle = mix(main ? mix(.20, .54, hit) : 1.77, a.down ? 2.69 : 2.74, drop);
      const out = Math.sin(angle) * .56, forward = main ? 1 - hit : 0;
      const arc = dv(g * out * (.86 - .24 * forward), .57 * Math.cos(angle),
        mix(out * (.53 + .29 * forward), a.down ? -.06 : .11, drop ** 3));
      const release = main ? mix(sm(a.rel, a.rel + .12, a.t), 1, hit) : 1;
      // Even in a collision a cocked arm has to come up over the
      // shoulder before it can open out to brace for the floor.
      // On a wide windmill the wrist is still swinging up outside the
      // elbow. Carry it over the elbow before turning toward the hoop.
      const lateral = start && a.sh ? (start.p[0] - a.sh[0]) * a.uz - (start.p[2] - a.sh[2]) * a.ux : 0;
      const wide = sm(.36, .48, g * lateral / p.s) * (1 - hit);
      const sweep = dv(0, (a.two ? .18 : .22) * hit + .28 * wide, (a.two ? 0 : .28) * hit + .08 * wide);
      const bow = start ? 4 * w * (1 - w) * p.s : 0;
      const wrist = sh.map((x, j) => {
        const target = mix(reach[j], x + arc[j] * p.s, release);
        return mix(start?.p[j] ?? target, target, w) + sweep[j] * bow;
      });
      const [f, n] = squared(dv(g * .36, .2 - .86 * drop, .8), dv(-g * .45, -.82, -.18));
      const rotate = (key, v) => start ? v.map((x, j) => mix(start[key][j], x, w)) : v;
      H[i] = { p: wrist, f: rotate('f', f), n: rotate('n', n), pole: [.68, -.26 - .60 * hit, -.28 - .24 * hit],
        w: (main ? 1 : w) * (a.down ? 1 : 1 - sm(a.land - .11, a.land + .05, a.t)), rate: 26 };
      if (!main) q.free = { f: H[i].f, n: H[i].n, p: wrist.map((v, j) => v - sh[j]) };
      F[i] = .68 * (1 - lower);
    }
  }
  // The ball kicks back up. Pull the wrists apart, then drop the arms
  // out wide for balance. Keep them out longer if his feet will slip.
  recoil({ p, a, H, F, dv }) {
    const t = (a.t - a.rel) / a.air, drop = sm(.06, .38, t);
    for (const i of BOTH) {
      const g = sign(i), main = a.two || i === a.hand;
      if (!main && t < .24) this.balance(H, a, p, dv);
      const start = main ? a.lastH?.[i] : H[i];
      const open = sm(0, main ? .13 : .24, t), sh = p.rig.shoulder(i);
      const reach = dv(g * mix(.31, a.down ? .54 : .23, drop), (main ? .46 : .03) - (main ? .78 : .42) * drop, .28 - .14 * drop);
      const q = sh.map((v, j) => v + reach[j]);
      const [f, n] = squared(dv(g * .65, -.18 - .65 * drop, .56), dv(-g * .3, -.9, .18));
      const from = (key, to) => start?.[key] ? to.map((v, j) => mix(start[key][j], v, open)) : to;
      H[i] = { p: from('p', q), f: from('f', f), n: from('n', n), w: (start ? 1 : open) * (a.down?.entry ? 1 : 1 - sm(a.down ? .38 : .24, .53, t)), pole: from('pole', [.68, -.35, -.25]), rate: 30 };
      if (a.down?.entry) {
        const brace = sm(a.rel + .10, a.land, a.t);
        const behind = dv(g * .45, -.48, -.15);
        H[i].p = H[i].p.map((v, j) => mix(v, sh[j] + behind[j], brace));
        if (brace > 0) H[i].soft = 36;
      }
      F[i] = .7;
    }
  }
  // Only the dunking hand takes his weight. Carry the free arm out from the finish,
  // swing it from the shoulder and give it back to the landing clip as he drops.
  freeOnRim({ p, a, dv, H, rim }, i, T) {
    const g = sign(i), K = rim.D.free, at = j => curve(K, rim.t, j);
    const d = dv(g * at(1), at(2), at(3)), S = p.s * p.rig.armL, sh = p.rig.shoulder(i);
    const [f, n] = squared(d, dv(-g * .4, -.6, .75)), to = sh.map((v, j) => v + d[j] * S);
    const enter = sm(0, .26, T), leave = a.dropped ? sm(0, .26, a.dt) : 0;
    if (enter < 1 && a.denied?.free) {
      const free = a.denied.free;
      H[i] = { ...free, p: free.p.map((v, j) => v + sh[j]) };
    } else if (a.D.free && enter < 1) this.balance(H, a, p, dv);
    const from = H[i], blend = (key, v) => from ? v.map((x, j) => mix(from[key][j], x, enter)) : v;
    H[i] = { p: blend('p', to), f: blend('f', f), n: blend('n', n), w: (from ? 1 : enter) * (1 - leave), pole: [.70, -.45, -.30], rate: 16, arc: true };
  }
  // On down after the ball, with the wrist broken over the front of the ring; then back until the fingers hook round it, or off it and away
  onRim(pose) {
    const { p, a, dv, H, F, rim } = pose, G = this.G, h = G.hoop(p.team), T = (a.rt || 0) + G.dt, keep = !a.dropped && !a.late && (a.hg || a.protect || a.hang > 0 || a.user && G.controls.held), lv = dv(1, 0, 0), bar = [0, 0, 0]; a.kp = keep;
    // The off hand only starts reaching when the player asks for the rim.
    // On a late grab the dunking hand is already there, but the other arm
    // can still be at his hip or swinging out for balance.
    if (!keep && !a.hg) a.reachAt = T;
    const elapsed = T - (a.reachAt || 0);
    // A hand still in the captured stride needs more time to come up
    // than one already extended for balance. Curl only as it arrives.
    const reach = a.reachAt ? (a.D.free ? .19 : .24) : .34;
    const joined = sm(0, reach, elapsed);
    for (const i of BOTH) {
      const g = sign(i), main = a.two || i === a.hand;
      if (!main && rim?.D.free && (keep || a.hg)) { this.freeOnRim(pose, i, elapsed); continue; }
      if (!main && !keep && !a.hg) {
        this.balance(H, a, p, dv);
        continue;
      } const phi = g * (a.two ? .47 : main ? .34 : .50), cp = Math.cos(phi), sp = Math.sin(phi); G.hoops.rimAt(h, a.ux, a.uz, lv[0], lv[2], phi, bar); const ix = cp * a.ux - sp * lv[0], iz = cp * a.uz - sp * lv[2], sh = p.rig.shoulder(i), hz = (bar[0] - sh[0]) * ix + (bar[2] - sh[2]) * iz, el = clamp(Math.atan2(bar[1] - sh[1], hz), .5, 1.75), [out, gb] = RIM_GRIP.map(v => v * p.s);
      const e = main ? mix(mix(-.95, .10, sm(.045, .15, T)), el, sm(.13, .30, T)) : el, cc = main ? mix(.035, gb, sm(.04, .16, T)) : gb, f = [ix * Math.cos(e), Math.sin(e), iz * Math.cos(e)], n = [ix * Math.sin(e), -Math.cos(e), iz * Math.sin(e)]; let P = [0, 1, 2].map(k => bar[k] - f[k] * cc - n[k] * out), w = main ? 1 : joined, grip = main ? sm(.13, .24, T) * (keep || a.hg ? 1 : .4) : sm(reach - .08, reach + .02, elapsed);
      const deep = main && !a.blocked ? 1 - sm(.06, .15, T) : 0; if (deep > 0) { const at = [bar[0] + ix * .09, bar[1] + .105 * p.s, bar[2] + iz * .09], ff = [ix * .42, -.91, iz * .42], nn = [-ix * .91, -.42, -iz * .91]; P = P.map((v, m) => mix(v, at[m], deep)); for (let m = 0; m < 3; m++) { f[m] = mix(f[m], ff[m], deep); n[m] = mix(n[m], nn[m], deep); } }
      // As the shoulders travel forward, drive the wrist deeper through the hoop.
      if (deep && !keep && !a.hg) {
        const reach = Math.min(.14, Math.max(0, (p.x - a.ex) * a.ux + (p.z - a.ez) * a.uz));
        // From a standing jump there is little forward carry. Finish
        // the downward stroke with the wrist as the ring starts to give.
        const follow = a.D.base === 'shot' ? .029 * sm(.015, .078, T) : 0;
        P[0] += a.ux * reach * deep; P[1] -= (.03 + follow) * deep; P[2] += a.uz * reach * deep;
      }
      if (!a.lastH) a.lastH = []; if (main && a.lastH[i] && !a.lastH[i].left) { a.lastH[i].left = true; a.lastH[i].p = p.rig.bone(i ? 'R Hand' : 'L Hand', [0, 0, 0]); } /* where it really was, which may be short of the place it was sent to */ if (main && T < .06 && a.lastH[i]) { const k = 1 - Math.pow(1 - T / .06, 1.6), q = a.lastH[i]; P = P.map((v, m) => mix(q.p[m], v, k)); for (let m = 0; m < 3; m++) { f[m] = mix(q.f[m], f[m], k); n[m] = mix(q.n[m], n[m], k); } } // on from where the dunk left it
      if (!main && a.D.free) {
        const k = joined;
        this.balance(H, a, p, dv);
        const q = H[i];
        if (k < 1) {
          // Keep the wrist out past the midpoint of the reach, while
          // the shoulders swing under the rim and the elbow folds.
          const swing = 4 * k * (1 - k) * p.s * (.65 + .70 * k);
          const arc = dv(g * .22 * swing, 0, .36 * swing);
          P = P.map((v, m) => mix(q.p[m], v, k) + arc[m]);
          for (let m = 0; m < 3; m++) { f[m] = mix(q.f[m], f[m], k); n[m] = mix(q.n[m], n[m], k); }
        }
        w = 1;
      }
      // While he can still grab the bar, let the wrists trail above
      // the shoulders. Otherwise a late catch starts down at his chest.
      const release = a.user && !a.lost && !a.miss && !a.hg ? .21 : .12;
      const go = a.dropped ? a.dt : keep ? 0 : Math.max(0, T - release);
      if (a.dropped) {
        // After the fingers open the wrists descend with the shoulders.
        // Bring the arms down in front while he still has room to land.
        const u = sm(0, .30, go), d = dv(g * .10, .65 - .75 * u, .48 * Math.sin(2 * u));
        const leave = sm(0, a.regrip ? .08 : .04, go);
        P = P.map((v, k) => mix(v, sh[k] + d[k] * p.s, leave));
        grip *= 1 - sm(0, .07, go);
        w *= 1 - sm(.16, .36, go);
      } else if (go > 0) { const u = sm(0, .26, go), d = dv(g * .10, 0, .40), rs = [sh[0] + d[0], sh[1] - .02, sh[2] + d[2]], md = [bar[0] - ix * .24, bar[1] - .10, bar[2] - iz * .24], v1 = (1 - u) * (1 - u), v2 = 2 * u * (1 - u), v3 = u * u; P = P.map((v, m) => v * v1 + md[m] * v2 + rs[m] * v3); grip *= 1 - sm(0, .07, go); w *= 1 - sm(.24, .52, go); } // let go: back over the rim and down
      H[i] = { p: P, f, n, w, on: a.dropped ? null : [out, cc], released: go > 0, wrap: grip, quick: main && a.regrip && keep ? 55 : 0, arc: true, pole: a.back ? [.8, -.1, .3] : [.55, -.25, .42].map((v, m) => mix(v, OVER[m], deep)), rate: main ? 45 : 20 }; F[i] = .35; if (!main && rim && rim.slap > 0) G.antics.slap(pose, i, rim);
    }
  }
  // --------------------------------------------------------------- without the ball
  // straight up, and to the ball once it is near: to catch it, or to tip it back. Only one hand (a.one) for a jump ball or a late swat, with its fingertips
  rebounding({ p, a, W, dv, H, F, ball: b }) {
    const k = sm(.08, .36, a.t) * (1 - sm(.62, .90, a.t)), up = (1.44 + .62) * p.s + airY(a), m = W(0, up, .24), to = b.st === 'free' && !b.own ? 1 - sm(.55, 1.15, Math.hypot(b.x - m[0], b.y - m[1], b.z - m[2])) : 0, side = dv(1, 0, 0), exact = to > 0 && Math.abs(to - (a.near || 0)) < .4; a.near = to; // exact: the ball comes to him and his hands go up to meet it, unless it has only just come loose
    for (const i of a.one != null ? [a.one] : BOTH) { const g = a.one != null ? 0 : sign(i), q = W(sign(i) * .16, up, .24), at = [b.x + side[0] * g * .12, b.y - (g ? .12 : .24), b.z + side[2] * g * .12]; H[i] = { p: q.map((v, j) => mix(v, at[j], to)), f: dv(0, 1, .1), n: dv(-g * .5, .1, .85), w: Math.max(k, to * sm(.08, .2, a.t) * (1 - sm(.7, .9, a.t))), pole: [.4, -.2, .5], rate: 20 + 25 * to, exact }; F[i] = 1; }
  }
  // one hand low by the ball and the other out in the lane, in front of his shoulders, which are well ahead of his hips when he is low
  guarding(f) {
    const G = this.G, { p, c, s, W, dv, H, F, ball: b } = f, z = Math.max(.34, G.throws.mid(p)[2] + .28 * p.s);
    const h = b.own, side = c * (b.x - h.x) - s * (b.z - h.z);
    const lift = sm(1.08, 1.70, b.y / h.s), slide = clamp(f.vl / 3, -1, 1);
    // Give the arms back to the running stride during a chase.
    const ready = 1 - sm(2.7, 5, f.vf);
    for (const i of BOTH) {
      const g = sign(i), o = Math.sin(G.t * (2.1 + p.A.seed) + p.id + i * 2) * .035 + Math.sin(G.t * 4.7 + i * 3 + p.id) * .015;
      // Trade roles gradually as the ball crosses the handler's body.
      // The low hand guards the lane, then rises with a gather.
      const near = sm(-.28, .28, side * g), reach = near * (1 - lift);
      const high = mix(1.40, .86, reach) + lift * (.12 + .28 * near);
      H[i] = { p: W(g * (.57 - .13 * near) + o + .055 * slide, high * p.s + o, z + .16 * near - .045),
        f: dv(g * (.48 - .28 * near), .66 - .9 * reach, .72), n: dv(-g * .18, -.12, 1),
        w: .85 * ready, pole: [.7, -.5, -.1], rate: 7, soft: 6, calm: true };
      F[i] = .5;
    }
  }
  folded({ p, W }, i) { return W(-sign(i) * .07, (i ? 1.13 : 1.21) * p.s, .27 + i * .035); }
  screening(f) { const { dv, H, F } = f; for (const i of BOTH) { const g = sign(i); H[i] = { p: this.folded(f, i), f: dv(-g * .92, .18, .12), n: dv(0, -.12, -1), w: 1, pole: [.72, -.45, .05], rate: 10 }; F[i] = 1; } }
  // the small movements that are not in the captured clips
  gesture(f) {
    const { p, ag, c, s, W, dv } = f;
    if (ag.clip) f.H = [null, null];
    const u = ag.t / ag.len, k = sm(.02, .27, u) * (1 - sm(.66, .97, u));
    if (STANDS[ag.n]) this.standing(f, STANDS[ag.n]);
    else if (ag.n === 'call') {
      // Keep the same hand up if the defender crosses in front of him.
      const who = p.A.who;
      ag.hand ??= who ? (c * (who.x - p.x) - s * (who.z - p.z) > 0 ? 1 : 0) : ag.side;
      const i = ag.hand, g = sign(i), wave = sm(.24, .39, u) - 1.6 * sm(.39, .56, u) + .6 * sm(.56, .71, u);
      const lift = sm(.05, .32, u) * (1 - sm(.63, .90, u));
      f.H[i] = { p: W(g * (.36 - .06 * lift + .055 * wave), (1.47 + .46 * lift + .035 * wave) * p.s, .35 - .14 * lift),
        f: dv(g * (.16 * wave), lift, 1 - .85 * lift), n: dv(-g * .15, -.95 + .85 * lift, lift),
        w: k, pole: [.6, -.2, .1], rate: 14 };
      f.F[i] = k;
    } else if (ag.n === 'point') this.pointing(f, k);
  }
  // Out he goes with the arm on that side, and a finger, at the man he guards; at the ball if that man is behind him, where no arm goes. ag.at: which of them, settled as he begins
  pointing({ p, ag, c, s, H, dv }, k) {
    const G = this.G, to = q => Math.atan2(c * (q.x - p.x) - s * (q.z - p.z), s * (q.x - p.x) + c * (q.z - p.z)); if (!ag.at) { const m = G.man(p); ag.at = Math.abs(to(m)) < 1.6 ? m : G.ball; ag.hand = to(ag.at) > 0 ? 0 : 1; }
    const i = ag.hand, g = sign(i), a = g * clamp(g * to(ag.at), -.35, 1.6), u = ag.t / ag.len;
    const reach = sm(.09, .33, u) * (1 - sm(.66, .91, u));
    const d = dv(Math.sin(a), .04 - .44 * (1 - reach), Math.cos(a)), sh = p.rig.shoulder(i);
    H[i] = { p: sh.map((v, j) => v + d[j] * (.32 + .24 * reach) * p.s),
      f: d, n: dv(0, -1, .1), w: k, pole: [.5, -.6, -.2], rate: 12, tip: k };
  }
  // arms folded, behind him, on his hips: see animation/idles.js
  standing({ p, ag, H, GR }, S) {
    const c = places(p.rig, p);
    for (const i of BOTH) {
      const h = S.hand(c, i, ag.side);
      if (!h) continue;
      const w = into(ag, h.late);
      if (h.clear) {
        // Pass above the lower forearm on the way in and out.
        const d = c.dir(0, (h.over || 0) * 4 * w * (1 - w), h.clear * (1 - w));
        h.p = h.p.map((v, k) => v + d[k]);
      }
      H[i] = { ...h, w, rate: 30 };
      GR[i] = h.fold * w;
    }
  }
  // Something to do with the ball in his hands: it goes where acting.js has put it, and they go with it. f.H already has both of them holding it.
  playing(f) {
    const { G } = this, { p, ag, H, F, GR, ball: b, dv, W } = f, A = p.A, a = ag.side, g = sign(a), k = A.play, S = p.s, B = [b.x, b.y, b.z], was = [H[0], H[1]], put = (i, h, open = 1) => {
      const [f, n] = squared(h.f, h.n), at = h.p || (h.c || B).map((v, j) => v - n[j] * .142 - f[j] * .085), q = was[i] && !h.free ? was[i] : null, w = h.w ?? 1; if (h.free) { H[i] = { p: at, f, n, w: k * w, pole: h.pole, rate: 20 }; F[i] = open * k; return; }
      H[i] = { p: at.map((v, j) => q ? mix(q.p[j], v, k) : v), f: f.map((v, j) => q ? mix(q.f[j], v, k) : v), n: n.map((v, j) => q ? mix(q.n[j], v, k) : v), w: q ? mix(q.w, w, k) : w, on: h.on && k > .9 ? GRIP : null, c: h.on || h.tip ? B : null, pole: h.pole.map((v, j) => q ? mix(q.pole[j], v, k) : v), tip: (h.tip || 0) * k, rate: 24 }; F[i] = mix(1, open, k);
    };
    if (ag.n === 'juggle') for (const i of BOTH) {
      const s = sign(i), q = juggling(i, ag.handT, g, A.seed, S);
      const c = q.held ? B : W(q.at[0], q.at[1] * S, q.at[2]);
      put(i, { c, on: q.held, f: dv(-s * q.in, q.up, 1 - .4 * q.in),
        n: dv(-s * Math.sin(q.roll), Math.cos(q.roll), .02), pole: [.45, -.75, -.45] }, q.open);
      GR[i] = .30 * (1 - q.open) * k;
    }
    else if (ag.n === 'palm') { const o = 1 - a, up = clamp((b.y / S - .90) / .23, 0, 1); put(a, { on: 1, f: dv(-g * .10, mix(-.62, .02, up), mix(.75, .98, up)), n: dv(-g * mix(.25, .12, up), -.90, mix(-.30, .10, up)), pole: [.55, -.35, -.75] }); put(o, { p: W(-g * .29, .92 * S, .06), f: dv(0, -.95, .25), n: dv(g * .95, 0, -.2), w: .02, pole: [.4, -.3, -.8] }, 0); GR[o] = .16 * k; }
    else if (ag.n === 'tuck') { const o = 1 - a, h = STANDS.hips.hand(places(p.rig, p), o); put(a, { on: 1, ...hipGrip(dv, g, 1, true) }); put(o, h, 0); GR[o] = h.fold * k; }
    else if (ag.n === 'finger') {
      // the ball sits on his fingertip; now and then the other hand brushes its side to keep it going. In between it hangs in the air in front of him, going with his chest, and draws back before it goes up
      const o = 1 - a, T = p.rig.L.tip[a], fd = dv(g * .02, .87, .49), n0 = dv(-g * .72, 0, -.69), d = n0.reduce((s, v, j) => s + v * fd[j], 0), l = Math.hypot(...fd), fu = fd.map(v => v / l), nn = n0.map((v, j) => v - fu[j] * d / l), m = Math.hypot(...nn), n = nn.map(v => v / m), x = [fu[1] * n[2] - fu[2] * n[1], fu[2] * n[0] - fu[0] * n[2], fu[0] * n[1] - fu[1] * n[0]];
      put(a, { p: B.map((v, j) => v - (j === 1 ? CT.B + .004 : 0) - (fu[j] * T[0] + n[j] * T[1] + x[j] * T[2]) * S), f: fu, n, tip: 1, pole: [.45, -.85, .10] }, 0);
      const q = G.acting.since(p), s = A.slap, y = sm(0, .44, s) * (1 - sm(.56, 1, s)), side = dv(-g, 0, 0), wipe = dv(0, 0, mix(-.13, .15, s)), back = sm(-WIND, -.12, q) * (1 - sm(-.05, .15, q)), low = places(p.rig, p).chest(-g * (.24 + .05 * back), 1.10 - .06 * back, .27 - .05 * back), hi = B.map((v, j) => v + side[j] * .165 + wipe[j] - (j === 1 ? .10 : 0)); put(o, { p: low.map((v, j) => mix(v, hi[j], y)), f: dv(g * mix(.35, .12, y), mix(.05, .85, y), mix(.94, .45, y)), n: dv(g * mix(.55, .97, y), mix(-.75, .1, y), 0), pole: [.55, -.60, -.35] }, .5);
    }
  }
  // bent over with his hands on his knees
  onKnees({ p, dv, H, GR }) { for (const i of BOTH) { const g = sign(i), q = i ? 'R ' : 'L ', k = p.rig.bone(q + 'Calf', [0, 0, 0]), h = p.rig.bone(q + 'Thigh', [0, 0, 0]), at = k.map((v, j) => mix(v, h[j], .27) + dv(g * .02, .02, .085)[j] * p.s); H[i] = { p: at, f: dv(-g * .10, -.90, .42), n: dv(-g * .12, -.42, -.90), w: 1, pole: [.7, .15, -.35], rate: 6 }; GR[i] = .3; } }
  // hands with nothing to do close a little, more when he runs
  relax({ H, GR, sp }) { for (const i of BOTH) if (!H[i] || H[i].w < .2) GR[i] = Math.max(GR[i], .16 + .40 * sm(2.2, 5, sp)); }
}
