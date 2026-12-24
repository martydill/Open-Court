// While the ball is dead, a look at the man of the moment: a free-throw shooter, or the leader at a break.
import { bestOnFloor } from './stars.js';
export class Cutaway {
  constructor(app) { this.app = app; this.shot = null; } // shot: who it shows and for how long already
  clear() { this.shot = null; }
  step(dt) {
    const { G, director, broadcast } = this.app; if (G.phase !== 'dead' || G.over || G.o.solo || !broadcast) { if (this.shot && this.shot.on) director.snap = true; this.shot = null; return; }
    if (!this.shot) this.shot = this.choose(G); const s = this.shot; if (!s.p) return; s.t += dt; if (s.t < .55 || G.pt < .03) return; s.on = true; director.portrait(s.p, s.t - .55, { a: s.side * .55, w: -s.side * .16, r: 1.75, y: .02, d: -.10 });
  }
  choose(G) {
    const { graphics } = this.app, ft = G.next && G.next.ft, shot = { p: null, t: 0, side: Math.random() < .5 ? -1 : 1 }; if (ft) { const p = shot.p = ft.p, q = G.bench.box[p.pl.key]; if (q.fta) graphics.strip(p.team, p.name, `${q.ftm} of ${q.fta} from the line`, 2.2); return shot; }
    const top = G.brk && bestOnFloor(G); if (top) { const [q, p] = top; shot.p = p; graphics.strip(p.team, p.name, `${q.pts} pts, ${q.reb} reb`, 2.6); } return shot;
  }
}
