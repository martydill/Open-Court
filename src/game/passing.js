// Choosing a receiver and throwing him the ball.
import { clamp, hyp } from '../math.js';
import { GRAVITY } from './court.js';
export class Passing {
  // last: the latest pass { from, to, t }, for assists
  constructor(G) { this.G = G; this.last = null; }
  // the teammate a pass would go to now: whoever is nearest the way the stick points, or with the stick at rest whoever is best placed.
  // When it points, being open or near only decides between men in much the same direction.
  // In a set play it is the man who gets it next, unless he clearly points at somebody else. While he runs to his own place the stick says nothing about the pass
  best(c) {
    const G = this.G, i = G.controls.stick, m = hyp(i.x, i.z); let best = null, bs = -1e9;
    for (const q of G.team(c.team)) {
      if (q === c || q.ob) continue; const dx = q.x - c.x, dz = q.z - c.z, d = hyp(dx, dz) || 1; let s = G.spacing.openness(q) * .8 - Math.abs(d - 6) * .06 - G.spacing.laneRisk(c, q) * 1.6; if (G.lobs.open(c, q)) s += 1.5; if (G.coaching.target(c.team) === q) s += 1; const next = G.plays.next(c.team) === q;
      if (m > .25) s = s * .3 - 6 * Math.acos(clamp((dx * i.x + dz * i.z) / (d * m), -1, 1)) + (next ? G.plays.spot ? 20 : 3.6 : 0); else s += (next ? 5 : 0) + (G.dh(c) > G.dh(q) ? .4 : 0) - (G.halfcourt.front && q.z * G.dir(c.team) < 0 ? 9 : 0); if (s > bs) { bs = s; best = q; }
    } return best;
  }
  pass(p, q) { const G = this.G; if (!q || G.ball.own !== p || p.act || G.phase === 'inb' && G.inbounds.cur.p === p && !G.inbounds.cur.ready) return; p.sp = p.bk = p.hs = null; const b = G.ball, d = hyp(q.x - p.x, q.z - p.z); p.act = { name: 'pass', t: 0, rate: 1, rel: .13, end: .42, to: q, d, yaw: Math.atan2(q.x - p.x, q.z - p.z), overlay: true }; b.st = 'pact'; q.catchT = 1.2; }
  // To a man running at the rim it goes up as an alley-oop. back: only to a shooter at the line for his next one, which doesn't count as a pass and which nobody picks off
  release(p, a = p.act) { if (a.back) { this.toHands(p, a.to, a); this.G.p.forEach(e => this.G.ball.pass.tried.add(e.id)); return; } const q = a.to, up = this.G.lobs.open(p, q); this.thrown(p, q); if (up) this.G.lobs.throw(p, q); else this.toHands(p, q, a); }
  toHands(p, q, a) { const G = this.G, b = G.ball, sp = clamp(9.2 + a.d * .42, 9.5, 14.5); let T = a.d / sp; for (let i = 0; i < 3; i++) T = hyp(q.x + q.vx * T * .8 - b.x, q.z + q.vz * T * .8 - b.z) / sp; T = Math.max(.12, T); const lob = G.spacing.laneRisk(p, q) > .55 && a.d > 5 ? 1.7 : 1.28, tx = clamp(q.x + q.vx * T * .8, -7.2, 7.2), tz = clamp(q.z + q.vz * T * .8, -13.9, 13.9), T2 = lob > 1.5 ? T * 1.35 : T; b.vx = (tx - b.x) / T2; b.vz = (tz - b.z) / T2; b.vy = (lob - b.y + .5 * GRAVITY * T2 * T2) / T2; b.st = 'pass'; b.own = null; b.pass = { from: p, to: q, T: T2, t: 0, tried: new Set(), y: lob }; b.t = 0; b.last = p.team; b.w = 9; b.ax = [b.vz / sp, 0, -b.vx / sp]; q.catchT = T2 + .4; }
  thrown(p, q) { const G = this.G; if (q.team === 0 && G.o.user) { G.ctrl = q; q.cool = 0; } this.last = { from: p, to: q, t: G.t }; G.emit('pass', { by: p.id }); }
}
