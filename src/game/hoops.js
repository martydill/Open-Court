// Both baskets: rims that bend under a dunk, and when a ball last came through.
import { clamp } from '../math.js';
import { CT } from './court.js';
export class Hoops {
  // rim[0] and through[0] belong to the +z hoop, the others to the -z one
  constructor() { this.rim = [0, 1].map(() => ({ a: 0, v: 0, load: 0 })); this.through = [-9, -9]; this.entry = [null, null]; }
  at(z) { return z > 0 ? 0 : 1; }
  // Keep the incoming velocity before the net slows the ball. A replay
  // can keep this snapshot even after the ball has moved on.
  swish(k, t, b) {
    this.through[k] = t;
    this.entry[k] = { x: b.x, z: b.z - (k ? -CT.HZ : CT.HZ), vx: b.vx, vy: b.vy, vz: b.vz };
  }
  // the rim is hinged at the backboard: a is how far the front has tipped down, in radians
  step(dt) {
    for (const r of this.rim) {
      if (!r.load && !r.a && !r.v) continue;
      // Exact damped spring over a step of constant load. The hinge
      // dissipates more energy while a player is holding the ring.
      const w = 27, decay = w * (r.load ? .34 : .085);
      // Resolve the hard stops on the same short intervals as the swing.
      // Otherwise a long frame can hold the rim at a stop for too long.
      const steps = Math.max(1, Math.ceil(dt * 240)), h = dt / steps;
      const f = Math.sqrt(w * w - decay * decay), k = Math.exp(-decay * h);
      const c = Math.cos(f * h), s = Math.sin(f * h) / f, target = r.load * .165;
      for (let i = 0; i < steps; i++) {
        const x = r.a - target;
        const angle = target + k * (x * c + (r.v + decay * x) * s);
        r.a = clamp(angle, -.05, .40);
        r.v = angle === r.a ? k * (r.v * c - (w * w * x + decay * r.v) * s) : 0;
      }
      if (!r.load && Math.abs(r.a) < 2e-4 && Math.abs(r.v) < .004) r.a = r.v = 0;
      r.load = 0;
    }
  }
  // a point on the ring, seen from direction (ux,uz) toward the hoop, phi round to the player's left
  rimAt(h, ux, uz, lx, lz, phi, o) { const R = CT.R + .009, c = Math.cos(phi), s = Math.sin(phi), sg = h > 0 ? 1 : -1, r = this.rim[this.at(h)], x = -R * (c * ux - s * lx), z = h - R * (c * uz - s * lz), q = (h + sg * .36 - z) * sg, ca = Math.cos(r.a), sa = Math.sin(r.a); o[0] = x; o[1] = 3.0 + (CT.RIM - 3.0) * ca - q * sa; o[2] = h + sg * .36 - sg * (q * ca + (CT.RIM - 3.0) * sa); return o; }
}
