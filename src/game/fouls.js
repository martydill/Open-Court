// Personal and team fouls, and shots waiting to be settled at the line.
// How many fouls put a man out of a single game of `len` seconds. Six, as in a full game, would never come up in a few minutes
import { tr } from '../i18n.js';
export const foulLimit = len => len < 300 ? 3 : len < 720 ? 4 : 6;
export class Fouls {
  // team: fouls by each team in this period. late: the same for the last stretch of each period, when the second one is enough for free throws. pending: a shooting foul { p, e, shot, grade, sc }, until the shot drops or misses; grade is how bad it was, see misconduct.js.
  constructor(G) { this.G = G; this.team = [0, 0]; this.late = [0, 0]; this.period = 1; this.pending = null; }
  onShot(e, p, shot) {
    const G = this.G, before = G.officials.snapshot(e), a = e.act;
    // Keep the takeoff spot. By the time the shot lands he may have moved.
    const vertical = a?.name === 'block' && !p.act?.body && Math.hypot(e.x - a.x, e.z - a.z) < .06 && Math.hypot(p.x - e.x, p.z - e.z) > .88;
    this.charge(e);
    G.log.foul(e, p, true);
    this.pending = { p, e, shot, t: 0, grade: G.misconduct.grade(e, p), sc: G.sc, before, vertical };
    G.emit('whistle');
  }
  // how many team t has in this period, and whether its next one gives free throws even if nobody was shooting
  count(t) { return this.period === this.G.per ? this.team[t] : 0; }
  get limit() { return this.G.per > this.G.quarters ? 4 : 5; }
  get closing() { return this.G.toGo <= Math.min(120, Math.max(24, this.G.o.len * .2)); }
  bonus(t) { return this.count(t) >= this.limit - 1 || this.period === this.G.per && this.closing && this.late[t] >= 1; }
  personal(e) { const G = this.G, n = ++G.bench.line(e.pl).pf; if (!G.o.dq || G.bench.out.has(e.key)) return; if (n >= G.o.dq) { G.bench.out.add(e.key); G.emit('dq', { i: e.id, name: e.name }); } else if (n === G.o.dq - 1) G.emit('trouble', { i: e.id, name: e.name }); }
  charge(e) { const G = this.G; this.personal(e); if (this.period !== G.per) { this.team = [0, 0]; this.late = [0, 0]; this.period = G.per; } if (this.closing) this.late[e.team]++; return ++this.team[e.team]; }
  // loose: nobody had the ball, so it may have been e's side that had it last, and loses it
  reachIn(e, h, loose, intentional = false) { const G = this.G, before = G.officials.snapshot(e), n = this.charge(e), who = { name: e.name }; G.log.foul(e, h, false, loose); if (loose) G.turnovers.to(h.team); if (G.officials.special(e, h, loose, intentional)) return; if (n >= this.limit || this.late[e.team] >= 2) { this.toLine(h, 2, loose ? tr('Loose-ball foul on {name}. Two shots', who) : tr('Foul on {name}. Two shots', who)); G.emit('whistle'); } else G.dead(loose ? tr('Loose-ball foul on {name}', who) : tr('Foul on {name}', who), h.team); G.officials.foulReview(e, h, before); G.misconduct.argue(e); }
  // e pushed p out of the way while nobody had the ball. It counts like any other foul, whichever side had the ball last, and p's side gets it
  loose(e, p) { this.reachIn(e, p, true); }
  // the man with the ball ran over e, who was there first. It counts against him, but not towards free throws
  offensive(p, e) { const G = this.G, X = G.acting; this.personal(p); G.turnovers.has(p); G.log.charge(p, e); G.emit('charge', { by: e.id }); G.dead(tr('Offensive foul on {name}', { name: p.name }), e.team); G.officials.offer(p.team, false); e.stun = .5; X.react(e, X.r() < .5 ? 'pump' : 'clap', .5, 1.5); X.react(p, 'deny', .4, 1.6); G.misconduct.argue(p); }
  // then: what comes after the shots, if they don't end with a live ball. It is a stoppage like G.next
  toLine(p, n, txt, then) { this.pending = null; this.G.next = { ft: { p, n, ...(then ? { then } : {}) } }; this.G.stop(txt, 2.3); }
  settle() { const G = this.G, f = this.pending, b = G.ball; if (!f) return; const s = f.shot, M = G.misconduct; if (f.grade && !f.reviewed) { G.officials.automatic(); f.reviewed = true; } if (s.scored) { if (f.grade) this.toLine(f.p, 1, tr('{foul}. And one, and the ball', { foul: M.flagrant(f.e, f.grade) }), M.keep(f.p.team, s.x, f.sc)); else { this.toLine(f.p, 1, tr('Foul on {name}. And one', { name: f.e.name })); M.argue(f.e); } } else if (b.shot !== s || s.done || (f.t += G.dt) > 4) { G.chart.undo(f.p, s); const three = s.pts === 3; if (f.grade) this.toLine(f.p, s.pts, three ? tr('{foul}. Three shots and the ball', { foul: M.flagrant(f.e, f.grade) }) : tr('{foul}. Two shots and the ball', { foul: M.flagrant(f.e, f.grade) }), M.keep(f.p.team, s.x, f.sc)); else { this.toLine(f.p, s.pts, three ? tr('Foul on {name}. Three shots', { name: f.e.name }) : tr('Foul on {name}. Two shots', { name: f.e.name })); M.argue(f.e); } }
    if (!this.pending && !f.grade) G.officials.shotReview(f);
  }
}
