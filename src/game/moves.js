// Moves off the dribble, and whether the defender bites.
import { hyp } from '../math.js';
export class Moves {
  constructor(G) { this.G = G; }
  cross(p) { const G = this.G; if (p.act || p.cr || p.sp || p.bk || p.hs || G.ball.own !== p) return; if (G.ball.st === 'hold') { G.ball.st = 'drib'; } p.cr = { t: 0, d: .40, a: p.sd, b: -p.sd }; p.side = -p.sd; const ct = G.fatigue.tired(p); G.fatigue.spend(p, .05); const i = G.mine(p) ? G.controls.stick : p.want || { x: 0, z: 0 }, m = hyp(i.x, i.z); const lx = Math.cos(p.yaw) * -p.sd, lz = Math.sin(p.yaw) * p.sd; const ux = m > .3 ? i.x / m : lx, uz = m > .3 ? i.z / m : lz; p.vx += ux * 2.6; p.vz += uz * 2.6; p.burst = .45; G.emit('squeak', { x: p.x });
    for (const e of G.p) if (e.team !== p.team && !e.act && hyp(e.x - p.x, e.z - p.z) < 1.9 && G.rnd() < .46 * (1 - .4 * ct) * (1 + .4 * G.fatigue.tired(e)) * p.a.han / e.a.def * (1.32 - e.a.iq / 235) * (e === G.ctrl ? .6 : 1)) { e.stun = .32 + G.rnd() * .34; if (e.stun > .6) G.emit('ankle', { by: p.id }); } }
  free(p) { const G = this.G; return !p.act && !p.sp && !p.bk && !p.hs && G.ball.own === p && (G.phase === 'live' || G.phase === 'made'); }
  // does the man guarding him bite?
  bite(p, r, k, lo, hi) { const G = this.G; for (const e of G.p) if (e.team !== p.team && !e.act && !e.off && hyp(e.x - p.x, e.z - p.z) < r && G.rnd() < k * (1 - .4 * G.fatigue.tired(p)) * (1 + .4 * G.fatigue.tired(e)) * p.a.han / e.a.def * (1.32 - e.a.iq / 235) * (G.mine(e) ? .6 : 1)) { e.stun = Math.max(e.stun, lo + G.rnd() * (hi - lo)); if (e.stun > .6) G.emit('ankle', { by: p.id }); } }
  putDown(p) { const G = this.G; if (G.ball.st === 'hold') { G.ball.st = 'drib'; p.drp = 0; } p.cr = null; }
  stepback(p) { const G = this.G; if (!this.free(p)) return; this.putDown(p); G.fatigue.spend(p, .06); const h = G.hoop(p.team), d = G.dh(p) || 1; p.bk = { t: 0, d: .36, x: p.x / d, z: -(h - p.z) / d }; p.vx = p.bk.x * 3.2; p.vz = p.bk.z * 3.2; p.sbT = 1.15; G.contact.jolt(p, -p.bk.x, -p.bk.z, 2.2); G.emit('squeak', { x: p.x }); this.bite(p, 2.0, .62, .26, .58); }
  spin(p) { const G = this.G; if (!this.free(p)) return; this.putDown(p); G.fatigue.spend(p, .07); const c = Math.cos(p.yaw), s = Math.sin(p.yaw), [nd, e] = G.acting.nearest(p); let g = p.sd > 0 ? -1 : 1; if (e && nd < 2.4) { const l = c * (e.x - p.x) - s * (e.z - p.z); if (Math.abs(l) > .12) g = l > 0 ? 1 : -1; } p.sp = { t: 0, d: .56, g, y0: p.yaw, a: p.sd }; p.burst = .75; G.emit('squeak', { x: p.x }); this.bite(p, 1.7, .50, .24, .52); }
  hesitate(p) { const G = this.G; if (!this.free(p)) return; this.putDown(p); G.fatigue.spend(p, .05); p.hs = { t: 0, d: .30 }; G.contact.jolt(p, -p.vx * .3, -p.vz * .3, 1.4); G.emit('squeak', { x: p.x }); this.bite(p, 2.3, .56, .24, .50); }
}
