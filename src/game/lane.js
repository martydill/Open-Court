// Three seconds: nobody may stand in the painted lane under the basket for longer than that, on either side.
import { hyp } from '../math.js';
import { CT, LANE } from './court.js';
import { tr } from '../i18n.js';
export const THREE = 3;
const NEAR = 1.5, NOTICE = 1.2; // how near an opponent he must be to count as guarding him, in metres; when a computer player starts to think about the count, in seconds
export class Lane {
  // p.lane is how long a man has been standing in there, and p.heed whether he has noticed. was: whom the user had a moment ago
  constructor(G) { this.G = G; this.was = null; this.clear(); }
  clear() { for (const p of this.G.p || []) this.out(p); }
  out(p) { p.lane = 0; p.heed = null; }
  // is he in the lane that team t attacks?
  holds(p, t) { const o = this.G.out(p, t); return Math.abs(p.x) < LANE.x && o < LANE.o && o > CT.HZ - CT.Z; }
  // The man with the ball is let off while he is on his way to the basket
  going(p) { const { G } = this, d = G.dh(p) || 1; return (p.vx * -p.x + p.vz * (G.hoop(p.team) - p.z)) / d > .15; }
  guards(p) { return this.G.team(1 - p.team).some(q => !q.off && hyp(q.x - p.x, q.z - p.z) < NEAR); }
  // --------------------------------------------------------------- the count
  // Only while a team has the ball in its front court. A shot in the air starts it again, and one on its way up holds it
  step(dt) {
    const { G } = this, b = G.ball, h = b.own, t = G.poss; if (G.o.solo || G.phase !== 'live' || !G.halfcourt.front || b.st === 'free') { this.clear(); return; } if (b.st === 'act') return;
    if (G.o.user && G.ctrl !== this.was) { this.was = G.ctrl; G.ctrl.lane = Math.min(G.ctrl.lane, 1); } // time to see where he is, when the user has just been given him
    const low = !!h && this.holds(h, t); for (const p of G.p) { if (p.off || !this.holds(p, t) || p.team !== t && (low || this.guards(p))) this.out(p); else if (p !== h || !this.going(p)) p.lane += dt; }
    const p = h && b.st !== 'pact' && G.p.find(p => p.lane > THREE); if (!p) return; this.clear(); if (p.team === t) { G.turnovers.has(p); G.log.write(t, tr('3 seconds on {name}', { name: p.name })); G.dead(tr('3 seconds on {name}', { name: p.name }), 1 - t); } else G.misconduct.camping(p);
  }
  // the user has to be told
  warns(p) { return this.G.phase === 'live' && p.lane > 1.6; }
  // --------------------------------------------------------------- the computer's players
  // how likely he is to lose count: a clever player less, and a defender more, since he has a man and the ball to watch as well. In a zone he stands there all the time and has learned to count
  forgets(p) { return Math.max(.02, .25 - p.a.iq * .0024) * (p.team === this.G.poss ? 1 : this.G.zone.on(p.team) ? .4 : 4); }
  // Where to go when it is time to step out, by the shortest way. Null if there is no hurry, or he hasn't noticed
  leave(p) {
    const { G } = this, t = G.poss; if (!(p.lane > NOTICE)) return null; if (p.heed == null) p.heed = G.rnd() >= this.forgets(p); if (!p.heed) return null;
    const o = G.out(p, t), side = LANE.x - Math.abs(p.x), top = LANE.o - o, up = top < side; if (THREE - p.lane > Math.min(side, top) / 3 + .5) return null;
    return G.ai.go(p, up ? p.x : (p.x < 0 ? -1 : 1) * (LANE.x + .5), up ? G.hoop(t) - G.dir(t) * (LANE.o + .5) : p.z, { slow: .4, stop: .05, sprint: true, face: [G.ball.x, G.ball.z] });
  }
}
