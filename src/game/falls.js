// Men who are knocked off their feet: whoever took a charge, a man fouled hard on his way to the basket, or one who was in the way of a dunk. What it looks like is in animation/dives.js.
import { clamp, wrap } from '../math.js';
import { CT } from './court.js';
import { FALLS, SEAT, STANDS } from '../animation/dives.js';
const UP = .2; // seconds into a jump his feet leave the floor
const ROUND = .7; // how far from straight back he can go, in radians
export class Falls {
  constructor(G) { this.G = G; }
  falling(p) { return !!p.act && p.act.name === 'fall'; }
  // p goes down, away from whatever hit him along (x, z). In the air he comes down first; see land()
  start(p, x, z, kind = 'flat') {
    const { G } = this, a = p.act; if (p.off || this.falling(p) || G.ball.own === p || G.scramble.diving(p)) return false; if (a && a.land && a.t < a.land && a.t > UP) { a.down = { x, z, kind }; return true; }
    const back = wrap(p.yaw + Math.PI), way = back + clamp(wrap(Math.atan2(x, z) - back), -ROUND, ROUND); p.sp = p.bk = p.hs = p.cr = null;
    p.act = { name: 'fall', kind, t: 0, rate: 1, end: STANDS, seen: true, yaw: wrap(way + Math.PI), ux: Math.sin(way), uz: Math.cos(way), go: FALLS[kind].slide }; p.stun = 0; G.emit('fall', { by: p.id, x: p.x, z: p.z }); return true;
  }
  // his feet have come down after a jump: did somebody hit him up there?
  land(p, a) {
    const d = a.down; if (!d) return;
    p.act = null;
    if (this.start(p, d.x, d.z, d.kind) && d.entry) {
      // The first part of the fall already played during the jump.
      // Skip the regular landing sound and play the floor impact at SEAT.
      p.act.t = d.entry;
      p.act.side = d.side;
      // Keep his facing for the fall, but let the slide follow the approach.
      p.act.ux = a.ux; p.act.uz = a.uz;
      p.act.entry = d.entry;
      p.act.speed = Math.max(0, p.vx * a.ux + p.vz * a.uz);
      if (a.blocked || a.stride) {
        // Keep the lateral deflection too when the heels start to skid.
        p.act.blocked = !!a.blocked;
        p.act.speed = Math.hypot(p.vx, p.vz);
        if (p.act.speed > 0) {
          p.act.ux = p.vx / p.act.speed; p.act.uz = p.vz / p.act.speed;
        }
      }
    }
  }
  gone(a, t = a.t) {
    if (!a.entry) return a.go * (1 - Math.exp(-t / .28));
    // Coast until the first heel catches. Friction slows the slide through
    // hip contact and brings him to rest just after it.
    const heel = SEAT - .14, brake = .28;
    const skid = clamp(t - heel, 0, brake);
    return a.speed * (Math.min(t, heel) - a.entry + skid * (1 - skid / (2 * brake)));
  }
  move(p, a, dt) {
    const was = this.gone(a), x = p.x, z = p.z; a.t += dt; const d = this.gone(a) - was; p.x = clamp(p.x + a.ux * d, -CT.X - 1, CT.X + 1); p.z = clamp(p.z + a.uz * d, -CT.Z - 1, CT.Z + 1); p.vx = (p.x - x) / dt; p.vz = (p.z - z) / dt; p.yaw = wrap(p.yaw + clamp(wrap(a.yaw - p.yaw), -9 * dt, 9 * dt));
    if (!a.hit && a.t >= SEAT) { a.hit = true; this.G.emit('land', { x: p.x, z: p.z, floor: true }); } if (a.t >= a.end) { p.act = null; p.jc = .35; }
  }
}
