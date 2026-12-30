// Decides what everybody the user isn't controlling wants to do.
import { clamp, hyp } from '../math.js';
import { CT, EDGE, PRESS } from './court.js';
const HANDS = .5; // how near a loose ball he has to be to pick it up, in metres, to be sure of it
const SEAL = .7; // how far from his man, towards the ball, somebody who boxes him out stands, in metres
export class AI {
  constructor(G) { this.G = G; this.spot = null; this.spotAt = null; } // where the loose ball will land, worked out once a step
  // head for a spot: slows down from `slow` metres out, stops within `stop`
  go(p, x, z, o = {}) { const dx = x - p.x, dz = z - p.z, d = hyp(dx, dz), k = clamp(d / (o.slow || 1.1), 0, 1); if (d < (o.stop || .18)) return { x: 0, z: 0, face: o.face || null, sprint: false }; return { x: dx / d * k, z: dz / d * k, face: o.face || null, sprint: !!o.sprint && d > 1.3 }; }
  // where and when the loose ball comes down to rebounding height
  land() {
    const G = this.G, { x, y, z, vx, vy, vz } = G.ball; if (this.spotAt === G.t) return this.spot; this.spotAt = G.t; const s = { x, y, z, vx, vy, vz }, st = 1 / 60; let t = 0;
    while (t < 2.2) { G.flight.integrate(s, st, true); t += st; if (s.y < 2.25 && s.vy < 0 && !(hyp(s.x, Math.abs(s.z) - CT.HZ) < .3 && s.y > 2.4)) break; if (s.y < .3) break; } return this.spot = { x: clamp(s.x, EDGE.stay - CT.X, CT.X - EDGE.stay), z: clamp(s.z, EDGE.stay - CT.Z, CT.Z - EDGE.stay), t };
  }
  // after a basket the ball may roll out behind the baseline, and whoever fetches it goes over the line for it
  fetches(p) { const { G } = this, b = G.ball; return G.phase === 'made' && b.st === 'free' && p.team === G.poss && !G.mine(p) && Math.abs(b.z) > CT.Z - EDGE.stay - HANDS; }
  // how far he can go for it: not into the stand of the basket or the photographers
  verge(x) { return Math.abs(x) < 1.1 ? 14.8 : PRESS.z - .4; }
  // it lies where nobody gets to it
  get gone() { const { x, z } = this.G.ball; return Math.abs(z) > this.verge(x) + HANDS; }
  think(p, dt, user) {
    const G = this.G, b = G.ball, h = b.own; if (G.o.solo && b.st !== 'pass') return { x: 0, z: 0, face: [b.x, b.z] }; if (G.scramble.tie) return { x: 0, z: 0, face: [b.x, b.z] }; if (!h && b.st === 'free') return this.loose(p, dt, user);
    if (b.st === 'pass') { if (p === b.pass.to) return this.meet(p); return p.team === b.pass.to.team ? G.offense.offBall(p, dt) : G.defense.think(p, b.pass.to); }
    if (!h) return null; if (h === p) return G.offense.handler(p, dt); return h.team === p.team ? G.offense.offBall(p, dt) : G.defense.think(p, h);
  }
  // go to the pass
  meet(p) { const G = this.G, b = G.ball, T = Math.max(.01, b.pass.T - b.pass.t), x = b.x + b.vx * T - (b.pass.ox || 0), z = b.z + b.vz * T - (b.pass.oz || 0); return this.go(p, x, z, { slow: .5, stop: .1, sprint: hyp(x - p.x, z - p.z) > 1.5, face: [b.x, b.z] }); }
  // nobody has it: the closest few go after it, the rest take their places
  loose(p, dt, user) {
    const G = this.G, b = G.ball, t = p.team, made = G.phase === 'made', late = G.goaltending.late; if (late && late.q === p) return this.go(p, late.x, late.z, { slow: .5, stop: .25, face: [b.x, b.z] }); const L = this.fetches(p) ? { x: b.x, z: clamp(b.z, -this.verge(b.x), this.verge(b.x)) } : this.land(), miss = b.shot && !b.shot.done, d = hyp(L.x - p.x, L.z - p.z); if (made && t !== G.poss) return G.defense.think(p, null);
    if (miss && this.boxes(p, d)) { const m = G.man(p), e = hyp(L.x - m.x, L.z - m.z) || 1, k = Math.min(e, SEAL) / e; return this.go(p, m.x + (L.x - m.x) * k, m.z + (L.z - m.z) * k, { sprint: false, slow: .5, stop: .06, face: [b.x, b.z] }); }
    const ahead = this.ahead(p, L, d), few = miss ? (t === b.shot.team ? 2 + (G.C[t][3] > .45) - (G.C[t][3] < -.35) : 3) : 2; if (ahead < few && !(miss && b.vy > 0 && b.t < .45)) {
      if (b.shot && !p.act && d < 1.0 && p.jc <= 0 && !this.fetches(p) && b.y > 2.35 && b.y < 3.5 && b.vy < 0 && b.t > .5 && G.rnd() < dt * 9 * (p.a.reb / 65) && !user) G.defense.jump(p); return this.go(p, L.x * (ahead === 0 ? 1 : .9), L.z, { sprint: d > 1.4, slow: .7, face: d < 2.6 ? [b.x, b.z] : null, stop: .12 });
    }
    if (made) { const [x, o] = G.offense.place(p); return this.go(p, x * G.dir(t), G.hoop(t) - G.dir(t) * o, { sprint: G.out(p) > 14, slow: 1.4 }); } return b.shot && t !== b.shot.team || G.poss !== t ? G.defense.think(p, null) : G.offense.offBall(p, dt);
  }
  // With his man near the basket he stands between him and where the ball will come down, and leaves it to the others, unless it comes down right beside him. d: how far away that is
  boxes(p, d) { const G = this.G, s = G.ball.shot; return s.team !== p.team && !G.mine(p) && d > .7 && G.dh(G.man(p)) < 5; }
  // how many teammates are better placed to get it. Good rebounders count as a little nearer, whoever is boxing out not at all, and the user only when he is close.
  ahead(p, L, d) { const G = this.G, shot = G.ball.shot, k = q => shot ? 1.06 - q.a.reb / 1000 : 1; return G.team(p.team).filter(q => { if (q === p) return false; const e = hyp(L.x - q.x, L.z - q.z); return !(shot && !shot.done && this.boxes(q, e)) && !(G.mine(q) && (G.phase === 'made' || e > 1.5)) && e * k(q) < d * k(p) - .1; }).length; }
}
