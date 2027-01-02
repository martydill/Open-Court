import { WOMEN } from '../mode.js';
// Dunks: the take-off and the ball on its drawn path to the rim.
import { traffic } from './rim-contact.js';
import { clamp, sm, mix, hyp, wrap } from '../math.js';
import { CT, GRAVITY } from './court.js';
import { liftAt } from './jumps.js';
import { DUNKS, HANGS, curve, chooseDunk } from '../animation/dunks.js';
// Extra height over the reach needed for a dunk, in metres. A two-foot jump from rest has less lift.
function clearance(jump, standing) {
  const power = clamp(jump / 100, 0, 1);
  return .11 + .20 * power * power * power - (standing ? .065 : 0);
}
// The throw-down that ends every dunk, however he wound up for it: his arm swings over like a hammer, long at the top and shorter as he pulls it down.
// ARM: how far the ball gets from his shoulders, in metres; LONG: how much of the time his arm stays that long; ABOVE: how high over the ring he lets go
const ARM = .80, LONG = .50, ABOVE = .11;
const CLEAR = .05; // let go this much higher on a miss, before the ball touches the iron
export const SHORT = .50; // how far in front of the middle of the hoop his hips are when he lets go, in metres, unless the dunk says otherwise
const HANG = .14; // how far below the ring, in metres, his arms leave his hands to hold it: the rim bends and he swings
export class Dunking {
  constructor(G) { this.G = G; this.last = null; } // last: the latest style, so it isn't repeated
  start(p, stand, lob) {
    const G = this.G;
    p.act = this.build(p, stand, lob);
    // The play can release the screen as soon as the shot starts.
    const { ex, ez } = p.act;
    p.act.screen = G.p.find(q => q !== p && !q.off && hyp(q.x - ex, q.z - ez) < 2.1 && G.picks.stands(q));
    if (!lob) G.ball.st = 'act';
    G.emit('squeak', { x: p.x, z: p.z });
  }
  // the whole dunk, before he starts it. lob: the style, when he is going up for a ball in the air instead of taking it with him
  build(p, stand, lob) {
    // A two-handed reverse can turn either way without changing the plant foot.
    // On a lob or putback the catching hand determines where he can meet the ball.
    const G = this.G, A = G.acting, h = G.hoop(p.team), d = G.dh(p), side = G.shooting.handed(p, .15), left = stand || lob ? side : G.shooting.handed(p, 0); let free = 9; for (const e of G.p) if (e.team !== p.team && !e.off) { const ex = e.x - p.x, ez = e.z - p.z, l = hyp(ex, ez) || 1, ahead = (ex * -p.x + ez * (h - p.z)) / (l * (d || 1)); free = Math.min(free, l + (ahead > .35 ? 0 : ahead > -.2 ? .7 : 1.7) + (e.stun > .15 ? 1.2 : 0), hyp(e.x, e.z - h) + .7); }
    const st = lob || G.o.dunk || (WOMEN && !stand ? 'one' : chooseDunk(A.r, { free, d, big: p.role > 2, stand, last: this.last, jmp: p.a.jmp, dunk: p.a.dunk, side: Math.abs(Math.atan2(p.x, G.out(p))) })), D = DUNKS[st]; this.last = st; const base = D.base || 'layup', clip = left && base !== 'shot' ? base + '~' : base, ang = Math.atan2(-p.x, h - p.z), t0 = D.t0 ?? (d > 4.2 ? .08 : d > 2.6 ? .28 : .50), rr = G.L.root(clip, D.rel, [0, 0, 0]), arc = D.arc || [.62, 1.40], u = clamp((D.rel - arc[0]) / (arc[1] - arc[0]), 0, 1);
    const high = clearance(p.a.jmp, base === 'shot'), hips = extra => CT.RIM + extra - (1.27 + .62 * (p.rig.armL - 1)) * p.s;
    const liftFor = extra => (hips(extra) - p.rig.lift(rr[1]) * p.s) / (4 * u * (1 - u));
    // The clip times the catch and swing from a full jump. Keep that clock independent of how high he gets.
    const descent = { arc, lift: clamp(liftFor(.32), .1, .95), start: hips(.32) };
    const lift = clamp(liftFor(high), -.35, .95), off = D.stand || SHORT; let hang = 0; if (!G.mine(p)) hang = A.r() < (free > 2.6 ? .5 : .16) * (D.hang ?? 1) ? .45 + A.r() * .6 : 0;
    return { name: 'layup', drib: G.ball.st === 'drib', clip, style: st, D, hand: left ? 0 : 1, two: !!D.two, t: t0, t0, rate: 1.12, air: D.air || .76, off0: D.off || .64, rel: D.rel, end: D.end || 1.5, land: D.land || 1.36, yaw: ang, y0: ang, sdir: (D.two ? side : left) ? -1 : 1, back: !!D.spin && D.spin[2] % 2 === 1, x: p.x, z: p.z, ex: -Math.sin(ang) * off, ez: h - Math.cos(ang) * off, ux: Math.sin(ang), uz: Math.cos(ang), dunk: true, done: false, fade: .12, lift, high, descent, reach: p.s * p.rig.armL, arc, d, user: G.mine(p), let: 0, hang, hung: Object.keys(HANGS)[Math.floor(A.r() * Object.keys(HANGS).length)], hg: 0, th: 0 };
  }
  // Project the final stride onto the approach. The derivative of the
  // approach curve at the ring is .88, in clip time. Convert to m/s.
  speed(a) {
    const run = (a.ex - a.x) * a.ux + (a.ez - a.z) * a.uz;
    return Math.max(0, .88 * run * a.air / (a.rel - a.t0));
  }
  // A running finish with room above the ring drives the ball harder.
  // Contact costs power even when the shooter finishes through it.
  power(a) {
    const hit = a.body ? sm(1.5, 5, a.body.v) * (1 - a.body.k) : 0;
    return clamp(.76 + .22 * sm(0, 4, this.speed(a)) + .14 * sm(.08, .31, a.high)
      + (a.two ? .065 : 0) - .22 * hit, .65, 1.18);
  }
  // A late grab can go straight into the swing or spend a few frames
  // with bent elbows. Both start with the speed left in free flight.
  catchSpeed(a) {
    if (a.freeSpeed == null) return a.gripSpeed ?? this.speed(a);
    const speed = a.freeSpeed;
    a.freeSpeed = null;
    a.coast = 0;
    a.regrip = true;
    return speed;
  }
  // The hands reach the rim before the arms straighten. Keep travelling
  // through that interval, shedding speed as the shoulders take the load.
  // Integrate only the part of this frame after ball release.
  grip(p, a, dt) {
    const prev = a.t - a.advance;
    if (prev < a.rel) { p.x = a.ex; p.z = a.ez; }
    const step = Math.min(dt, (a.t - a.rel) / a.air);
    const entry = this.speed(a), speed = this.catchSpeed(a);
    const carry = Math.min(speed, Math.min(1.05, entry * .32) * (a.back ? .84 : 1));
    const rate = 16, decay = Math.exp(-rate * step);
    const distance = carry * step + (speed - carry) * (1 - decay) / rate;
    a.gripSpeed = carry + (speed - carry) * decay;
    p.x += a.ux * distance; p.z += a.uz * distance;
    a.th = this.gripAngle(p, a);
  }
  gripAngle(p, a) {
    // The hips start to lead the chest as they pass under the hands.
    // Project the hand placement in Hands.onRim onto the approach.
    const bar = (CT.R + .009) * Math.cos(a.two ? .47 : .34);
    const fromBar = p.x * a.ux + (p.z - this.G.hoop(p.team)) * a.uz + bar;
    return Math.asin(clamp(fromBar / (1.19 * p.s), 0, .38));
  }
  // Freeze the jump at full reach. A grip catches the descent, never
  // the ascent. Delay a requested drop only while clearing the landing.
  hang(p, a, dt) {
    const G = this.G;
    // A block is decided before the shooting hand reaches the iron.
    // Only a clean strip leaves him free to catch it on the way past.
    if (a.lost && a.denied && a.t >= a.rel && a.t - a.advance < a.rel &&
        !a.back && !a.down && !a.miss && a.denied.load < .65 &&
        G.dh(p) < .66 && this.speed(a) > 1.5) {
      if (!a.user && a.two && !a.hang) a.hang = .38;
      if (a.user ? G.controls.held : a.hang > 0) {
        a.lost = false; // The rim is within reach. The ball stays loose.
        a.rim = a.two ? null : { k: 'solo', t: 0 };
      }
    }
    traffic(G, p, a, dt);
    if (a.D.spin) a.yaw = this.facing(a, a.t);
    if (!a.done || a.lost) return false;
    if (a.dropped) {
      a.th *= Math.exp(-dt * 7);
      return false;
    }
    const hips = t => p.rig.lift(G.L.root(a.clip, t, [0, 0, 0])[1]) * p.s + liftAt(a.descent, t);
    const top = CT.RIM - (a.back ? HANG - .03 : HANG) - (1.2 + .62 * (p.rig.armL - 1)) * p.s;
    a.descent.top = top;
    const held = a.protect || (!a.exit && (a.user ? G.controls.held && a.hg < 1.7 : a.hg < a.hang));
    if (!a.hg) {
      const lo0 = a.t - (a.advance ?? dt * a.air);
      if (hips(a.t) < top - .05 && (!held || hips(lo0) < top)) a.late = true;
      if (a.late) { a.protect = false; return false; }
      if (!held || hips(a.t) > top + .001) return false;
      let lo = lo0, hi = a.t;
      if (hips(lo) > top) {
        for (let i = 0; i < 12; i++) {
          const m = (lo + hi) / 2;
          if (hips(m) > top) lo = m; else hi = m;
        }
        a.t = hi;
      }
      // Start the pendulum at the current position and tangent. A late
      // catch can arrive straight from a free descent.
      if (a.freeSpeed != null) a.th = this.gripAngle(p, a);
      const speed = this.catchSpeed(a);
      const length = 1.19 * p.s, offset = length * Math.sin(a.th);
      a.hx = p.x - a.ux * offset; a.hz = p.z - a.uz * offset;
      a.swing = { length, omega: speed / (length * Math.cos(a.th)), speed };
      G.emit('hang', { by: p.id });
    } else if (!held) {
      // Project the tangent at release onto the court and the vertical.
      // Solve the flight time to the landing pose with gravity in m/s².
      const { length, omega, speed } = a.swing;
      const vy = length * omega * Math.sin(a.th);
      const height = Math.max(.15, top - hips(a.land));
      const duration = (vy + Math.sqrt(vy * vy + 2 * GRAVITY * height)) / GRAVITY;
      a.fall = { start: a.t, speed, vy, duration };
      a.dropped = true; a.dt = 0;
      G.emit('drop', { by: p.id });
      return false;
    }
    a.hg += dt;
    G.misconduct.hanging(p);
    this.swing(a, dt);
    return true;
  }
  swing(a, dt) {
    const q = a.swing, gravity = GRAVITY / (.68 * q.length);
    // Short symplectic steps keep the grip stable across frame rates.
    const steps = Math.max(1, Math.ceil(dt * 240)), h = dt / steps;
    const drag = Math.exp(-(a.two ? 2.45 : 2.15) * h);
    for (let i = 0; i < steps; i++) {
      q.omega = (q.omega - gravity * Math.sin(a.th) * h) * drag;
      a.th += q.omega * h;
    }
    q.offset = q.length * Math.sin(a.th);
    q.speed = q.length * q.omega * Math.cos(a.th);
  }
  // A lower jumper has less distance to fall to the same grip. Below it everyone drops from the rim.
  rimLift(p, a) {
    const { descent } = a, full = liftAt(descent, a.t), y = p.rig.lift(this.G.L.root(a.clip, a.t, [0, 0, 0])[1]) * p.s + full;
    return mix(full, liftAt(a), clamp((y - descent.top) / (descent.start - descent.top), 0, 1));
  }
  // One impulse on the throw-down. Once the grip holds, the hinge
  // carries body weight and the extra tension at the bottom of the arc.
  bendRim(p, a, dt) {
    const G = this.G, R = G.hoops.rim[G.hoops.at(G.hoop(p.team))];
    a.rt = (a.rt || 0) + dt;
    const mass = clamp((p.pl.lb || 215) / 215, .65, 1.45);
    if (a.hg && !a.dropped) {
      const { length, omega } = a.swing;
      const tension = Math.cos(a.th) + length * omega ** 2 / GRAVITY;
      R.load = mass * clamp(tension, .65, 1.5);
    }
    // The empty grip loads the hinge without a ball striking the rim.
    if (a.blocked) return;
    if (!a.hg && a.rt < .10 && !a.dropped) R.load = .6 * mass * this.power(a);
    if (!a.hitR && a.rt > .035) {
      a.hitR = 1;
      const hit = (a.two ? 4.4 : 3.4) * Math.sqrt(mass) * this.power(a);
      R.v += hit;
      G.emit('rim', { v: hit });
    }
  }
  // seconds from the start of the dunk to time t in its clip
  seconds(a, t) { const u = Math.max(a.t0, a.off0); return t <= u ? (t - a.t0) / a.rate : (u - a.t0) / a.rate + (t - u) / a.air; }
  // the drawn place of the ball at time t in the clip, with him at (x, z), and the middle of his shoulders. k: read the ball's keys at another time
  drawn(p, a, t, x, z, yaw, k = t) {
    const D = a.D, K = D.ball, S = p.s, hipY = this.G.L.root(a.clip, t, [0, 0, 0])[1] * S + liftAt(a, t), ln = curve(D.lean, t, 1), sy = hipY + .57 * S * Math.cos(ln * .7), sf = .57 * S * Math.sin(ln * .7), l = curve(K, k, 1) * (a.hand ? -1 : 1) * S, f = sf + curve(K, k, 3) * S, c = Math.cos(yaw), s = Math.sin(yaw);
    const b = [x + c * l + s * f, sy + curve(K, k, 2) * S, z - s * l + c * f];
    // Absorb the falling ball through the elbows. Both the hands and
    // the ball use this path, which rejoins the finish before release.
    if (a.incoming && k > D.meet) {
      const duration = Math.min(.12, (K[K.length - 1][0] - D.meet) / a.air);
      const age = (k - D.meet) / a.air;
      if (age < duration) {
        const give = age * (1 - age / duration) ** 2;
        for (let i = 0; i < 3; i++) b[i] += clamp(a.incoming[i], -3.8, 3.8) * give;
      }
    }
    return { b, sh: [x + s * sf, sy, z + c * sf] };
  }
  // A reverse lob arrives part way through the turn.
  facing(a, t) { const spin = a.D.spin; return spin ? a.y0 + Math.PI * spin[2] * a.sdir * sm(spin[0], spin[1], t) : a.y0; }
  // where his hand meets a ball that is in the air: a lob, or his own throw off the glass
  meeting(p, a) { const [x, z] = this.G.movement.along(a, a.D.meet); return this.drawn(p, a, a.D.meet, x, z, this.facing(a, a.D.meet)).b; }
  // where the ball will be at time t of a dunk, for whoever goes up to stop it
  ahead(p, a, t) {
    const [x, z] = this.G.movement.along(a, t), { b: [bx, by, bz], sh } = this.drawn(p, a, t, x, z, p.yaw), b = { x: bx, y: by, z: bz }, K = a.D.ball, e = K[K.length - 1][0]; if (t > e) this.throwDown({ ...a, sh }, b, clamp((t - e) / (a.rel - e), 0, 1), this.G.hoop(p.team)); return [b.x, b.y, b.z];
  }
  // the ball during a dunk: drawn path, then through the rim
  carry(p, a, b) {
    const G = this.G, D = a.D, K = D.ball, t = a.t, q = this.drawn(p, a, t, p.x, p.z, p.yaw), h = G.hoop(p.team); a.sh = q.sh;
    if (D.toss && t >= D.toss && t < D.meet) { this.offGlass(p, a, b); return; }
    const w = D.meet ? sm(D.meet - .001, D.meet, t) : sm(Math.max(a.t0, K[0][0] - .14), Math.max(a.t0 + .08, K[0][0]), t); b.x = mix(b.x, q.b[0], w); b.y = mix(b.y, q.b[1], w); b.z = mix(b.z, q.b[2], w);
    const e = K[K.length - 1][0];
    if (t > e) {
      // Only the outcome is needed now. Leave the spin of a make and the
      // foul check at release. A block or a lost lob never gets this far.
      if (a.make == null) {
        a.make = G.shooting.onTarget(G.shooting.chance(p, a, G.defense.contest(p).c, false) * G.shooting.through(p, a), true);
        if (!a.make) a.miss = G.shooting.aim(p, false);
      }
      this.throwDown(a, b, clamp((t - e) / (a.rel - e), 0, 1), h);
    }
    // Keep the standing gather at the launch spot. Move the drawn ball
    // and shoulders with the hips without changing the game's approach.
    if (D.base === 'shot' && t < .64) {
      const w = 1 - sm(.32, .64, t);
      b.lead = [(a.x - p.x) * w, 0, (a.z - p.z) * w];
      a.sh = q.sh.map((v, i) => v + b.lead[i]);
    }
  }
  // Strike the outside shoulder of the near iron. Vary both the angle round
  // the hoop and how squarely he hits it. Flight.integrate supplies the rebound.
  short(a) {
    const G = this.G, side = (a.hand ? -1 : 1) * (a.back ? -1 : 1);
    const angle = side * (G.rnd() - .35) * 1.65, r = CT.R + .04 + .036 * G.rnd();
    const out = r * Math.cos(angle), across = r * Math.sin(angle);
    return { make: false, x: -a.ux * out + a.uz * across, z: -a.uz * out - a.ux * across };
  }
  reject(a, x, z) {
    const G = this.G, b = G.ball;
    a.lost = true; // no grip, rim load or swish
    Object.assign(b, { x, y: CT.RIM + ABOVE + CLEAR, z, vx: a.ux * .9, vy: -6.4 - G.rnd() * 1.8, vz: a.uz * .9 });
    b.ax = [a.uz, 0, -a.ux];
    G.emit('shot', { by: b.shot.by.id });
    if (!a.down) a.balance = G.rnd();
  }
  // Only the first live rim strike can knock him off balance. Project the ball's
  // rebound along and across the approach. A sideways kick turns one hip out,
  // a hard kick straight back carries him past his heels and onto his back.
  rebound(a, vx, vz) {
    if (!a?.miss || !a.done || a.down?.entry) return;
    const back = -(vx * a.ux + vz * a.uz), side = vx * a.uz - vz * a.ux;
    const kick = Math.max(0, back) + .35 * Math.abs(side); // m/s
    const risk = a.body ? .55 : a.D.base === 'shot' ? .12 : .30;
    if (!a.down && a.balance >= risk * sm(1.8, 4.6, kick) * 1.5) return;
    // Preserve the direction and type of a fall already forced by a foul.
    const facing = this.facing(a, a.land);
    const kind = a.down?.kind || (!a.back && back > 3.65 ? 'flat' : 'seat');
    const angle = a.down ? wrap(Math.atan2(-a.down.x, -a.down.z) - facing) : -Math.atan2(side, Math.max(1, back));
    const turn = clamp(angle, -.62, .62), yaw = facing + turn;
    a.down = { x: -Math.sin(yaw), z: -Math.cos(yaw), kind, turn,
      side: turn > 0 ? -1 : 1, entry: kind === 'flat' ? .24 : .21 };
  }
  // From where he has it cocked, over the front of the ring with a long arm, then hard down through the middle. u: how much of that is done, from 0 to 1
  throwDown(a, b, u, h) {
    const f = (b.x - a.sh[0]) * a.ux + (b.z - a.sh[2]) * a.uz, y = b.y - a.sh[1], l = (b.x - a.sh[0]) * a.uz - (b.z - a.sh[2]) * a.ux, F = -a.sh[0] * a.ux + (h - a.sh[2]) * a.uz, Y = CT.RIM + ABOVE - a.sh[1], S = -a.sh[0] * a.uz - (h - a.sh[2]) * a.ux; // forward, up and to the side of his shoulders: now, and where it has to go
    const k = Math.pow(u, 1.5), an = mix(Math.atan2(y, f), Math.atan2(Y, F), k), r = mix(mix(Math.hypot(f, y), ARM * a.reach, sm(0, .45, u)), Math.hypot(F, Y), sm(LONG, 1, u)), q = r * Math.cos(an), s = mix(l, S, sm(0, .8, u)); b.x = a.sh[0] + a.ux * q + a.uz * s; b.y = a.sh[1] + r * Math.sin(an); b.z = a.sh[2] + a.uz * q - a.ux * s;
    // On a lower jump he must extend up before turning the ball down over the front iron.
    // Short swings start the downward stroke sooner so he is still holding it as it descends.
    const short = sm(.10, .055, a.rel - a.D.ball.at(-1)[0]);
    const peak = mix(.56, .40, short), down = Math.max(0, (u - peak) / (1 - peak));
    const over = CT.RIM + ABOVE + .18 * (1 - Math.pow(down, mix(2, 1.3, short)));
    b.y = mix(b.y, Math.max(b.y, over), sm(0, peak, u));
    if (a.miss) {
      const w = sm(0, .92, u);
      b.x += a.miss.x * w;
      b.z += a.miss.z * w;
      b.y += CLEAR * w;
    }
  }
  // his own pass: up off the backboard, over the rim both ways, and back to his hand
  offGlass(p, a, b) {
    const G = this.G, h = G.hoop(p.team), sg = Math.sign(h), to = this.meeting(p, a), f = a.toss || (a.toss = { at: [b.px, b.py, b.pz], t: 0 }), t = f.t += G.dt, all = t + this.seconds(a, a.D.meet) - this.seconds(a, a.t), wall = [clamp(to[0] * .8, -.7, .7), 3.52, h + sg * (.381 - CT.B)], T1 = all * .62, back = t > T1;
    const [A, B, u, T] = back ? [wall, to, t - T1, all - T1] : [f.at, wall, t, T1], k = u / T; b.x = mix(A[0], B[0], k); b.z = mix(A[2], B[2], k); b.y = mix(A[1], B[1], k) + .5 * GRAVITY * u * (T - u); if (back && !f.hit) { f.hit = true; G.emit('glass'); }
  }
}
