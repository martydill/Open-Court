// Pushing off: how somebody running changes his way, and how he gets going from a stand. Neither has a clip. One foot goes down out beyond the spot where he turns, he sinks over it and leans the way he means to
// go, and drives off it. Where and when follows from how fast he is and how hard he pulls (movement.js), so the step fits the way he really goes. It only shows what is going on, so a game plays out the same.
import { clamp, sm, mix, hyp } from '../math.js';
import { drawn } from './dribble.js';
import { PUSH } from '../animation/push.js';
export class Footwork {
  constructor(G) { this.G = G; }
  // f.cut: { n, t, k, on, off, x, z, stay }: which step it is, seconds since he began, which foot (1: the right one), when it lands and lets go, and where; stay: it is down already. f.push: how much of the sinking he is doing, f.tip: how far he leans, in radians, and f.way where to
  step(f, dt) {
    this.exit(f, dt);
    const { p } = f, q = p.cut2 || (p.cut2 = { n: 0, t: 9, k: 0, on: 0, off: 0, swing: 0, room: 0, x: 0, z: 0, ax: 0, az: 1, w: 0, stay: false }), dx = (p.tox || 0) - p.vx, dz = (p.toz || 0) - p.vz, D = hyp(dx, dz); q.t += dt; f.push = f.tip = 0; f.way = q;
    if (f.a || p.sp || p.bk || p.hs || p.post || p.emo || p.off || p.stun > 0 || p.halts || f.stop > .05 || f.own && drawn(p) || p.reel) { q.t = 9; return; }
    if (q.t > q.off + PUSH.again && this.turns(f, D, dx, dz)) { q.n++; q.t = dt; q.stay = f.sp < .6; this.plan(f, q, D, dx, dz, true); if (q.t > 1) return; } else if (!q.stay && q.t < q.on - .03) { if (D < 1.2) { q.t = 9; return; } this.plan(f, q, D, dx, dz, false); } // he may think better of it before the foot is down
    const { lean, out } = q.stay ? PUSH.start : PUSH; if (q.t > q.off + out) return; f.push = q.w * sm(0, .09, q.t) * (1 - sm(q.off - .02, q.off + PUSH.out, q.t)); f.tip = q.w * lean * sm(0, .26, q.t) * (1 - sm(q.off, q.off + out, q.t)); if (q.t <= q.off) f.cut = q;
  }
  // Keep the push after the last touch until the next stride or gather.
  // A new dribble move can take over while the first one is still settling.
  exit(f, dt) {
    const { p, own, ball, a } = f;
    if (!own || p.post || p.sp || p.off || p.stun > 0 || (a ? a.name !== 'shot' : ball.st !== 'drib')) {
      p.A.exit = null;
      return;
    }
    const q = !a && (p.bk || p.hs || p.cr);
    let last = p.A.exit;
    if (q && q.k !== 'switch' && q.t >= q.d - .12) {
      last = p.A.exit ??= {};
      last.age = q.t - q.d;
      last.back = !!p.bk;
      last.pause = !!p.hs;
      last.side = q.b ?? p.sd;
    } else if (last) {
      last.age += dt;
      if (last.age > .30) p.A.exit = last = null;
    }
    if (!last) return;
    const speed = last.back || a ? 1 : sm(.55, 2.8, f.sp);
    const k = speed * sm(-.12, .025, last.age) * (1 - sm(.045, .30, last.age));
    if (k > 0) f.exit = { back: last.back, side: last.side, k, leavingPause: last.pause && last.age <= dt };
  }
  // does he mean to go another way, or to set off, sharply enough for a step of its own?
  turns({ p, sp }, D, dx, dz) { const to = hyp(p.tox || 0, p.toz || 0); if (to < 1.5 || D < PUSH.least) return false; return sp < .6 || sp > 1.6 && (p.tox * p.vx + p.toz * p.vz) / (to * sp) < PUSH.sharp; }
  plan(f, q, D, dx, dz, first) {
    const { p, c, s } = f, S = p.s, ax = dx / D, az = dz / D, acc = p.strideRate ?? (p.tox * p.vx + p.toz * p.vz < 0 ? 17 : 12.5), out = -(p.vx * ax + p.vz * az), apex = Math.max(0, out) / acc, by = hyp(p.vx + ax * out, p.vz + az * out), half = Math.min(PUSH.half, PUSH.past / Math.max(by, .1)), side = -(c * ax - s * az); // apex: when he is furthest out; side: how far to his left the foot belongs
    // A full reversal has to pivot over the planted shoe. A runner who
    // carries speed across it has room to move the hips into the new lane.
    if (first) q.room = q.stay ? 1 : sm(.15, 1.6, by);
    q.ax = ax; q.az = az; const F = p.rig.ft; if (first) { q.w = sm(PUSH.least - 1, 5.5, D); const ph = p.rig.phase; q.k = Math.abs(side) > .3 ? side > 0 ? 0 : 1 : ph > .2 && ph < .7 ? 1 : 0; if (q.stay) { if (F && F[0].ex != null && Math.abs(side) <= .3) { const back = F.map(e => -(e.ex - p.x) * ax - (e.ez - p.z) * az); if (Math.abs(back[0] - back[1]) > .04) q.k = back[0] > back[1] ? 0 : 1; } q.on = 0; q.off = PUSH.first; return; } }
    if (first) q.swing = PUSH.swing;
    q.on = Math.max(q.swing, q.t + apex - half); q.off = Math.max(q.on + PUSH.down, q.t + apex + half); const wide = PUSH.wide * mix(.8, 1.1, q.w) * S, g = (q.k ? -1 : 1) * (1 - Math.abs(side)) * .11 * S, far = apex + clamp(q.on - q.t - apex, 0, .1) * .5;
    q.x = p.x + p.vx * far + .5 * acc * ax * far * far - ax * wide + c * g; q.z = p.z + p.vz * far + .5 * acc * az * far * far - az * wide - s * g;
    if (first && F && F[q.k].ex != null) {
      // A trailing foot can land later if it still beats the turn and has time to push off.
      // Keep that much swing time when the target is recalculated on the next frame.
      const travel = hyp(q.x - F[q.k].ex, q.z - F[q.k].ez) / PUSH.fast;
      if (travel > q.on) {
        if (travel > q.t + apex || travel + PUSH.down > q.off) q.t = 9;
        else q.on = q.swing = travel;
      }
    }
  }
}
