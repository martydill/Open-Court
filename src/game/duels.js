// On-ball contact. One sample per pair per frame, before either player poses.
// The clocks for a shove, a finish and a charge belong to the play itself.
import { give } from './pressure.js';
import { APART, REEL } from '../animation/holds.js';
import { clamp, hyp, mix, sm } from '../math.js';

// Leave room for the gather by leaning back from the driver. Keep that
// angle through first contact, then let the ordinary recoil take over.
const BRACE = .46;
// During a finish the hip and ribs can pass the same hand in a few
// frames. Keep the quicker response through the defender's recoil.
const FINISH_RATE = 78;

export class Duels {
  constructor(G) { this.G = G; this.current = null; }

  impact(kind, p, e, x, z, speed) {
    // Fix the contact side at impact. Neither man's recovery foot should
    // switch sides as they rotate past one another.
    const side = q => Math.sign(x * Math.cos(q.yaw) - z * Math.sin(q.yaw)) || 1;
    const old = this.current;
    const brace = old?.kind === 'contest' && old.p === p && old.e === e ? old.k : 0;
    this.current = { kind, p, e, x, z, speed, t: 0, brace, driver: side(p), defender: -side(e) };
  }

  prepare(dt) {
    const G = this.G, old = this.current, b = G.ball, p = b.own;
    this.current = null;
    if (G.unseen || G.o.solo) return;
    if (old && (old.kind === 'charge' || old.kind === 'finish')) {
      const { kind, p, e } = old;
      if (!p.off && !e.off && !G.holds.pairs.has(e) && (kind === 'charge' ? G.falls.falling(e) : p.act?.body?.e === e) && old.t < .46) {
        old.t += dt;
        this.current = old;
        return;
      }
    }
    if (G.phase !== 'live' || !p || p.off) return;
    const up = p.act?.name === 'layup' && !p.act.done && !p.act.body;
    if (up || (!p.act && !p.sp && !p.hs && !p.bk && !p.cr && b.st === 'drib' && hyp(p.vx, p.vz) > 2.8)) {
      // A set defender sees the gather before the bodies meet.
      let best = 1.38;
      for (const e of G.p) {
        if (e.off || e.team === p.team || e.act || e.rq || e.up && e.up.of !== p || e.reel || e.emo || e.stun > 0 || e.set < .2 || G.holds.pairs.has(e)) continue;
        const x = e.x - p.x, z = e.z - p.z, d = hyp(x, z);
        if (d < .1 || d >= best || x * Math.sin(e.yaw) + z * Math.cos(e.yaw) > -.45 * d) continue;
        if (x * Math.sin(p.yaw) + z * Math.cos(p.yaw) < (up ? .5 : .9) * d) continue;
        this.current = { p, e, x: x / d, z: z / d, kind: up ? 'contest' : 'brace', k: 1 - sm(.63, 1.38, d) };
        best = d;
      }
      if (this.current) return;
    }
    if (p.act || b.st !== 'drib' || p.cr || p.sp || p.hs || p.bk) return;
    const post = p.post, speed = hyp(p.vx, p.vz);
    if (!post && speed < 1.8) return;
    let e, best = APART;
    for (const q of G.p) {
      if (q.off || q.team === p.team || q.act || q.emo || q.rq || q.up || q.reel || G.holds.pairs.has(q)) continue;
      const x = q.x - p.x, z = q.z - p.z, d = hyp(x, z);
      if (d < .1 || d >= best) continue;
      const front = Math.sin(p.yaw) * x + Math.cos(p.yaw) * z;
      if (post ? front > -.2 : front < -.28 || Math.abs(front) > .88 * d) continue;
      e = q; best = d;
    }
    if (!e) return;
    const kind = post ? 'post' : 'drive', x = (e.x - p.x) / best, z = (e.z - p.z) / best;
    const k = 1 - sm(.66, APART, best);
    const t = old?.p === p && old.e === e && old.kind === kind ? old.t + dt : 0;
    // Brace just before the shove and absorb the pressure just after it.
    const beat = post ? sm(.76, 1, post.shove) + 1 - sm(0, .31, post.shove) : sm(0, .15, t) * (1 - sm(.22, .48, t));
    // A glancing drive loads the defender's forearm, then his hip.
    // Keep the pressure through a brief change of direction.
    const closing = (p.vx - e.vx) * x + (p.vz - e.vz) * z;
    const base = G.contact.brace(e, p, -x, -z);
    const pressure = mix(t ? old.pressure : 0, k * (.4 * base + .6 * sm(-.3, 1.7, closing)), 1 - Math.exp(-dt * 16));
    this.current = { kind, p, e, x, z, speed, t, k, beat, pressure };
  }

  // Keep a contesting arm outside the other jersey. Leave the ball hand
  // and both hands of a finisher or a player falling to their own clips.
  against(p) {
    // A jumper can pass a second defender, or the set defender can
    // leave his feet. Keep sight of the shooter through the release.
    const b = this.G.ball;
    const landing = !p.act && p.down?.t < .22 && p.down.swat;
    const shooter = b.own || b.shot?.by || (p.act?.hit && p.act.on) || landing;
    if (shooter && shooter.team !== p.team && !shooter.off && (shooter.act?.name === 'layup' || shooter.act?.name === 'shot') &&
        (!p.act || p.act.name === 'block') && !p.emo && !p.reel && !p.board && this.G.phase === 'live' && (!this.G.o.solo || landing)) {
      const d = hyp(p.x - shooter.x, p.z - shooter.z);
      if (d < 1.22) {
        const a = p.act;
        // The swatting arm has its own path round the ball and shooting arm.
        const skip = a && (a.goes || a.hit) ? (a.show?.side > 0 ? 0 : 1) : null;
        return { rig: shooter.rig, x: shooter.x, z: shooter.z, k: 1 - sm(.88, 1.22, d), paired: true, raised: true, rate: FINISH_RATE, skip };
      }
    }
    const a = this.current;
    if (!a || p !== a.e && p !== a.p || p.act || p === a.p && a.kind !== 'drive') return null;
    const other = p === a.p ? a.e : a.p;
    return { rig: other.rig, x: other.x, z: other.z, k: 1, paired: true, raised: a.kind === 'finish' || a.kind === 'contest', rate: a.kind === 'finish' ? FINISH_RATE : 52, skip: p === a.p ? p.dw?.i : null };
  }

  pose(f) {
    const a = this.current;
    if (!a || f.p !== a.p && f.p !== a.e) return;
    const { p, c, s } = f, { kind, x, z, t } = a, attack = p === a.p;
    const side = (attack ? a.driver : a.defender) ?? (Math.sign((x * c - z * s) * (attack ? 1 : -1)) || 1);
    if (kind === 'contest' || kind === 'brace') {
      if (attack && kind === 'brace' && p.dw) {
        this.G.arms.arm(f, 1 - p.dw.i, [.38, -.34, .03], [.5, -.72, -.35], a.k, 22);
      }
      if (attack || f.arm && f.arm.hands !== 'raised' || p.act) return;
      const k = a.k, high = kind === 'contest';
      if (high) f.recoil = [BRACE * k * x, BRACE * k * z];
      f.work = { lean: -.14 * k, twist: 0, bend: 0, shrug: .25 * k, seat: high ? .22 * k : 0, sink: (high ? .035 : .10) * k, bow: 0, feet: { wide: .52, stag: .06 } };
      for (const i of [0, 1]) this.G.arms.arm(f, i, high ? [.38, .55, .16] : [.11, -.31, .20], [.65, -.42, -.32], k, 24);
      return;
    }
    if (kind === 'finish' || kind === 'charge') {
      // The shoulders take the hit first. The head follows and the trunk
      // comes back through upright as the players separate.
      // How much each player yields follows the same matchup that
      // decided the collision. Keep the ball and the shot clock untouched.
      const win = a.p.act?.body?.k ?? .5;
      const strength = clamp(a.speed / 3, .5, 1) * (1 + (attack ? .5 - win : win - .5) * .6);
      const k = sm(0, .085, t) * (1 - sm(.14, .39, t)) * strength;
      const recover = sm(.17, .32, t) * (1 - sm(.32, .46, t)) * strength;
      f.impact = [(.15 * k - .10 * recover) * (attack ? 1 : -1), -.12 * side * k, 0];
      if (attack) {
        // Keep the shooting hand on its target while the ribs give way.
        const force = (kind === 'charge' ? -.34 : -.18) * k + .067 * recover;
        f.recoil = [x * force, z * force];
        if (kind === 'charge' && !p.act) {
          const brake = sm(.05, .19, t) * (1 - sm(.22, .44, t)) * strength;
          f.work = {
            lean: -.12 * k, bend: -.13 * side * brake, twist: side * (.18 * recover - .28 * k),
            sink: .12 * k + .085 * brake, seat: .14 * brake, shift: -.09 * side * brake,
            bow: .09 * k + .15 * recover, shrug: .4 * k
          };
        } else if (kind === 'finish') {
          f.bump = { side, strength, t };
        }
      } else if (kind === 'finish' && !p.act && !f.own && (!f.arm || f.arm.hands === 'raised') && !p.rq) {
        if (p.reel) {
          p.reel.step = -side;
          p.reel.force = clamp(strength * give(p, a.p), .62, 1.12);
        }
        // Hands stay high as the driver goes by. No swipe through the ball.
        const lower = sm(.15, .43, t);
        for (const i of [0, 1]) {
          const up = [.38, (i === 0 ? side > 0 : side < 0) ? .59 : .47, .16];
          this.G.arms.arm(f, i, up.map((v, j) => mix(v, REEL.arms[j], lower)), [.55, -.45, -.42], mix(1, f.hold?.reel || 0, lower), 18);
        }
        const brace = a.brace * (1 - sm(0, .18, t));
        if (brace && f.work) f.work.seat = (f.work.seat || 0) + .31 * brace;
        const back = BRACE * brace + .15 * k - .06 * recover;
        f.recoil = [back * x, back * z];
      }
      return;
    }
    if (f.hold?.q?.of !== (attack ? a.e : a.p) || f.work !== f.hold.body) return;
    const w = f.work, k = a.k * f.hold.q.k, push = k * a.beat;
    if (kind === 'post') {
      w.shift = side * (attack ? .034 : -.048) * push;
      w.sink += .05 * k + .044 * push;
      w.seat = attack ? .105 * k + .045 * push : .07 * push;
      w.lean += attack ? -.17 * push : .19 * k - .29 * push;
      // The shooting model subtracts the lean borrowed from a hold.
      f.lent = w.lean;
      w.twist -= side * (.14 * k + .12 * push);
      if (!attack) w.feet = { wide: .58, stag: .23 * side };
    } else {
      // A driver dips the inside shoulder. The defender yields sideways
      // and lowers the hips before taking the recovery step.
      const load = push * sm(.3, 3.8, a.speed) * give(p, attack ? a.e : a.p);
      // The near shoulder is driven back first, followed by the pelvis.
      const roll = sm(0, .075, t) * (1 - sm(.11, .30, t)) * k;
      w.twist -= side * (attack ? .16 : .26) * roll;
      w.shift = side * (attack ? -.045 : -.107) * load;
      w.seat = attack ? -.037 * load : .066 * load + .24 * k;
      w.bow += (attack ? .135 : .055) * load;
      w.sink += .064 * k + (attack ? .038 : .055) * load;
      w.twist -= side * (attack ? .35 : .20) * k;
      w.bend += side * (attack ? .14 * k : -.21 * push);
      w.shrug = .38 * push + .18 * roll;
      const press = a.pressure * f.hold.q.k;
      w.seat += (attack ? .028 : .07) * press;
      w.shift += side * (attack ? -.034 : .053) * press;
      w.sink += (attack ? .025 : .05) * press;
      // As the shoulder clears, the defender pushes back into the lane
      // a beat after the driver starts to straighten.
      const release = sm(.23, .45, t) * (1 - sm(.45, .70, t)) * k;
      w.shift += side * (attack ? .035 : .075) * release;
      w.twist += side * (attack ? .18 : .21) * release;
      w.bow += (attack ? .06 : .08) * release;
    }
    if (attack && kind === 'post' && p.dw) {
      this.G.arms.arm(f, 1 - p.dw.i, [.42, -.36, .26], [.55, -.68, -.28], f.hold.q.k, 20);
    }
    if (attack && kind === 'drive') {
      const arm = side > 0 ? 0 : 1;
      if (arm !== p.dw?.i && !f.H[arm]?.on) this.G.arms.arm(f, arm, [.18, -.15, .46], [.32, -.76, .35], f.hold.q.k, 20);
    }
    if (!attack) {
      const free = f.hold.q.side > 0 ? 1 : 0;
      this.G.arms.arm(f, free, [.42, .19 + .24 * k, .18], [.62, -.38, -.5], f.hold.q.k, 16);
      f.H[free].calm = true;
    }
  }
}
