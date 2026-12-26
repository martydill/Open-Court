// Moves off the dribble, and whether the defender bites.
import { hyp } from '../math.js';
import { MOVES, askedMove, chooseMove } from '../animation/moves.js';
export class Moves {
  constructor(G) { this.G = G; }
  cross(p, ask) { const G = this.G; if (p.act || p.cr || p.sp || p.bk || p.hs || p.used || G.ball.own !== p) return; if (G.ball.st === 'hold') { G.ball.st = 'drib'; } const me = G.mine(p), i = me ? G.controls.stick : p.want || { x: 0, z: 0 }, m = hyp(i.x, i.z), left = m > .3 ? (Math.cos(p.yaw) * i.x - Math.sin(p.yaw) * i.z) / m : 0, c = { near: G.acting.nearest(p)[0], speed: hyp(p.vx, p.vz), han: p.a.han, sprint: me && G.controls.stick.sprint, toward: left * p.sd, still: m > .3 ? 0 : 1 }, k = ask || (me ? askedMove('change', c) : chooseMove('change', c, () => G.rnd())), M = MOVES[k]; const to = M.same ? p.sd : -p.sd; p.cr = { t: 0, d: M.d, a: p.sd, b: to, k }; p.side = to; G.fatigue.spend(p, M.cost); const lx = Math.cos(p.yaw) * to, lz = -Math.sin(p.yaw) * to; const ux = m > .3 ? i.x / m : lx, uz = m > .3 ? i.z / m : lz; p.cr.go = [ux, uz]; if (!M.late) this.go(p);
  }
  // off he goes, out of a change of hands, and whoever fell for it is left behind
  go(p) {
    const G = this.G, M = MOVES[p.cr.k], ct = G.fatigue.tired(p), i = G.controls.stick, m = G.mine(p) ? hyp(i.x, i.z) : 0, [x, z] = m > .3 ? [i.x / m, i.z / m] : p.cr.go; p.cr.go = null; if (G.ball.own !== p || p.act) return; // he lost it, or thought better of it
    p.vx += x * M.kick; p.vz += z * M.kick; p.burst = .45; G.emit('squeak', { x: p.x, z: p.z });
    for (const e of G.p) if (e.team !== p.team && !e.act && hyp(e.x - p.x, e.z - p.z) < M.bite[0] && G.rnd() < M.bite[1] * (1 - .4 * ct) * (1 + .4 * G.fatigue.tired(e)) * this.guile(p) / e.a.def * (1.32 - e.a.iq / 235) * (e === G.ctrl ? .6 : 1)) { e.stun = M.bite[2] + G.rnd() * (M.bite[3] - M.bite[2]); if (e.stun > .6) G.emit('ankle', { by: p.id }); } }
  // how good he is at sending a man the wrong way
  guile(p) { return p.a.han * (p.has.ankles ? 1.25 : 1); }
  // the ball is somewhere he can't shoot or pass it from, such as behind his back
  busy(p) { const q = p.cr, b = q && !p.act && MOVES[q.k || 'cross'].busy; return !!b && q.t > b[0] * q.d && q.t < b[1] * q.d; }
  free(p) { const G = this.G; return !p.act && !p.sp && !p.bk && !p.hs && !p.used && G.ball.own === p && (G.phase === 'live' || G.phase === 'made'); }
  // does the man guarding him bite?
  bite(p, r, k, lo, hi) { const G = this.G; for (const e of G.p) if (e.team !== p.team && !e.act && !e.off && hyp(e.x - p.x, e.z - p.z) < r && G.rnd() < k * (1 - .4 * G.fatigue.tired(p)) * (1 + .4 * G.fatigue.tired(e)) * this.guile(p) / e.a.def * (1.32 - e.a.iq / 235) * (G.mine(e) ? .6 : 1)) { e.stun = Math.max(e.stun, lo + G.rnd() * (hi - lo)); if (e.stun > .6) G.emit('ankle', { by: p.id }); } }
  putDown(p) { const G = this.G; if (G.ball.st === 'hold') { G.ball.st = 'drib'; p.drp = 0; } p.cr = null; }
  stepback(p) { const G = this.G, m = MOVES.stepback; if (!this.free(p)) return; this.putDown(p); G.fatigue.spend(p, m.cost); const h = G.hoop(p.team), d = G.dh(p) || 1; p.bk = { t: 0, d: m.d, x: p.x / d, z: -(h - p.z) / d }; p.vx = p.bk.x * 3.2; p.vz = p.bk.z * 3.2; p.sbT = 1.15; G.contact.jolt(p, -p.bk.x, -p.bk.z, 2.2); G.emit('squeak', { x: p.x, z: p.z }); this.bite(p, ...m.bite); }
  spin(p) { const G = this.G, m = MOVES.spin; if (!this.free(p)) return; this.putDown(p); G.fatigue.spend(p, m.cost); const c = Math.cos(p.yaw), s = Math.sin(p.yaw), [nd, e] = G.acting.nearest(p); let g = p.sd > 0 ? -1 : 1; if (e && nd < 2.4) { const l = c * (e.x - p.x) - s * (e.z - p.z); if (Math.abs(l) > .12) g = l > 0 ? 1 : -1; } p.sp = { t: 0, d: m.d, g, y0: p.yaw, a: p.sd }; p.burst = .75; G.emit('squeak', { x: p.x, z: p.z }); this.bite(p, ...m.bite); }
  hesitate(p, ask) { const G = this.G; if (!this.free(p)) return; const k = ask || chooseMove('pause', { near: G.acting.nearest(p)[0], han: p.a.han }, G.acting.r), m = MOVES[k]; this.putDown(p); G.fatigue.spend(p, m.cost); p.hs = { t: 0, d: m.d, k, a: p.sd, b: p.sd }; G.contact.jolt(p, -p.vx * .3, -p.vz * .3, 1.4); G.emit('squeak', { x: p.x, z: p.z }); this.bite(p, ...m.bite); }
}
