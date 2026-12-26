// Energy: what running and jumping cost, and what being tired does.
import { clamp, sm, hyp } from '../math.js';
import { wear } from './ratings.js';
export class Fatigue {
  constructor(G) { this.G = G; }
  tired(p) { return this.G.o.fat ? 1 - sm(.05, .5, p.en) : 0; }
  spend(p, c) { if (this.G.o.fat) p.en = Math.max(0, p.en - c * wear(p)); }
  step(p, dt) { const G = this.G; if (!G.o.fat) return; const v = hyp(p.vx, p.vz), user = G.mine(p), own = G.ball.own === p; if (v > 4.1 && G.coaching.now == null) { p.cap = Math.max(.55, p.cap - dt * 1.0 * wear(p) / G.o.len); p.en -= dt * (own ? .080 : .062) * wear(p) * 1.12; } else p.en += dt * (.55 + p.a.end / 165) * (v > 2.4 ? .038 : .095) * (G.phase === 'live' ? 1 : 1.5); p.en = clamp(p.en, 0, p.cap); if (p.en < (user ? .04 : .16)) p.wind = true; else if (p.en > (user ? .16 : .36)) p.wind = false; }
}
