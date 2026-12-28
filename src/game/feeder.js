// The referee under the basket at free throws: he has the ball first, bounces it to the shooter, and gets it back for the next one.
// The game moves him itself, so that it plays out the same whether or not anybody draws the referees; animation/referees.js has one of the three follow him.
import { clamp, hyp, sm, wrap } from '../math.js';
import { CT, GRAVITY } from './court.js';
import { UP } from './passing.js';
const FEED = [.95, .25], BACK = CT.Z + .67, WAIT = 2, ASIDE = 4.3; // FEED: how far to the side of the hoop and behind it he throws from. BACK: the line he waits on behind the baseline; WAIT and ASIDE: how far across, between two shots and for the last one, when others go for the rebound
const NEAR = { x: 2.1, o: 2.2, z: CT.Z + .9 }, PATIENCE = 2.5; // what he fetches himself, and for how many seconds he tries: anything farther away a player throws him
const HOLD = [1.10, .35], PUSH = [1.14, .60], TAKE = .34, SET = .6, PACE = 8.5, RELEASE = .24, RUN = 3.6, BRAKE = 5.5, ROOM = 1.1; // HOLD and PUSH: the ball up and in front of him; seconds to take it and until he may throw; how fast the ball goes, in m/s; seconds to push it out; m/s; m/s²; metres he keeps from everybody
export class Feeder {
  constructor(G) { this.G = G; }
  // he stands under the basket with the ball
  start(f) { const { G } = this, { p } = f, d = G.dir(p.team), side = d, x = side * FEED[0], z = d * (CT.HZ + FEED[1]); f.ref = { ref: true, x, z, vx: 0, vz: 0, s: 1, side, d, yaw: Math.atan2(p.x - x, p.z - z), has: false, t: 0, push: null, at: null }; this.take(f); this.carry(f.ref, 1); Object.assign(f.ref, { t: -.2, at: [this.G.ball.x, this.G.ball.y, this.G.ball.z] }); }
  // he has it now. It belongs to neither side
  take(f) { const b = this.G.ball, r = f.ref; Object.assign(b, { st: 'ref', own: null, shot: null, pass: null, t: 0, vx: 0, vy: 0, vz: 0, w: 0 }); Object.assign(r, { has: true, t: 0, push: null, at: [b.x, b.y, b.z] }); }
  // whether he gets a ball that is at x, z himself
  mine(r, { x, z }) { return Math.abs(x) < NEAR.x && z * r.d > CT.HZ - NEAR.o && z * r.d < NEAR.z; }
  step(f, dt) {
    const { G } = this, r = f.ref, b = G.ball, { p } = f, feed = [r.side * FEED[0], r.d * (CT.HZ + FEED[1])];
    if (r.has) {
      r.t += dt; this.go(r, feed, [p.x, p.z], dt); if (r.push === null) { if (r.t > SET && !p.act && hyp(feed[0] - r.x, feed[1] - r.z) < .5 && hyp(r.vx, r.vz) < .5 && Math.abs(this.off(r, p.x, p.z)) < .1) r.push = 0; } else r.push += dt;
      this.carry(r); if (r.push >= RELEASE) this.bounce(f); return;
    }
    if (f.due && b.st === 'free' && !f.man) { if (f.w > PATIENCE || !this.mine(r, b) || !this.mine(r, G.ai.land())) f.man = this.fetcher(p); else { this.go(r, b.y > 1.5 ? [G.ai.land().x, G.ai.land().z] : [b.x, b.z], [b.x, b.z], dt); if (hyp(r.x - b.x, r.z - b.z) < .6 && b.y < 1.4 && (b.y > .55 || Math.abs(b.vy) < .6)) this.take(f); return; } } // off a bounce if he can, not off the floor
    this.go(r, f.due && b.st !== 'pass' || b.pass && b.pass.to === r ? feed : [r.side * (f.i + (f.gone ? 0 : 1) < f.n ? WAIT : ASIDE), r.d * BACK], [b.x, b.z], dt);
  }
  // whoever is nearest to the ball, but not the shooter or the man the user has
  fetcher(p) { const { G } = this, l = G.ai.land(); return G.p.filter(q => q !== p && !q.off && !G.mine(q)).reduce((a, q) => hyp(q.x - l.x, q.z - l.z) < hyp(a.x - l.x, a.z - l.z) ? q : a); }
  // how far he would have to turn to look at x, z
  off(r, x, z) { return wrap(Math.atan2(x - r.x, z - r.z) - r.yaw); }
  go(r, [x, z], look, dt) {
    const dx = x - r.x, dz = z - r.z, l = hyp(dx, dz), v = l > .06 ? Math.min(RUN, Math.sqrt(2 * BRAKE * l), l * 5) : 0; let vx = l ? dx / l * v : 0, vz = l ? dz / l * v : 0; for (const q of this.G.p) { if (q.off) continue; const ex = r.x - q.x, ez = r.z - q.z, e = hyp(ex, ez) || 1, k = 2.6 * sm(ROOM, .5, e); vx += ex / e * k; vz += ez / e * k; }
    const k = 1 - Math.exp(-dt * 8); r.vx += (vx - r.vx) * k; r.vz += (vz - r.vz) * k; r.x += r.vx * dt; r.z += r.vz * dt; if (Math.abs(r.x) < 1.1) r.z = clamp(r.z, -BACK - .1, BACK + .1); // not into the basket's base
    const e = hyp(r.vx, r.vz) > 2.3 ? wrap(Math.atan2(r.vx, r.vz) - r.yaw) : this.off(r, ...look); r.yaw = wrap(r.yaw + clamp(e * 9 * dt, -6 * dt, 6 * dt));
  }
  // the ball in both his hands: up from where he took it, and out in front of him as he throws
  carry(r, now = 0) { const b = this.G.ball, k = r.push === null ? 0 : sm(0, RELEASE, r.push), [y, f] = HOLD.map((v, i) => v + (PUSH[i] - v) * k), to = [r.x + Math.sin(r.yaw) * f, y, r.z + Math.cos(r.yaw) * f], w = now || sm(0, TAKE, r.t);[b.x, b.y, b.z] = to.map((v, i) => r.at[i] + (v - r.at[i]) * w); }
  // Off the floor to the shooter, coming up into his hands. It is nobody's pass, and nobody picks it off
  bounce(f) {
    const { G } = this, { p, ref: r } = f, b = G.ball, dx = p.x - b.x, dz = p.z - b.z, T = hyp(dx, dz) / PACE, t = T * .5, u = T - t, vy = (CT.B - b.y + .5 * GRAVITY * t * t) / t, y = CT.B + (GRAVITY * t - vy) * UP * u - .5 * GRAVITY * u * u; r.has = false; r.push = null;
    Object.assign(b, { st: 'pass', t: 0, vx: dx / T, vy, vz: dz / T, w: 9, ax: [dz / T / PACE, 0, -dx / T / PACE], pass: { from: p, to: p, T, t: 0, tried: new Set(G.p.map(q => q.id)), y, ox: 0, oz: 0, floor: UP, safe: 1, ready: false } }); p.catchT = T + .4;
  }
}
