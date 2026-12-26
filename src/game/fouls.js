// Personal and team fouls, and shots waiting to be settled at the line.
// How many fouls put a man out of a single game of `len` seconds. Six, as in a full game, would never come up in a few minutes
export const foulLimit = len => len < 300 ? 3 : len < 720 ? 4 : 6;
export class Fouls {
  // team: fouls by each team in this period. late: the same for the last stretch of the game, when the second one is enough for free throws. pending: a shooting foul { p, e, shot, grade, sc }, until the shot drops or misses; grade is how bad it was, see misconduct.js.
  constructor(G) { this.G = G; this.team = [0, 0]; this.late = [0, 0]; this.period = 1; this.pending = null; }
  onShot(e, p, shot) { this.charge(e); this.G.log.foul(e, p, true); this.pending = { p, e, shot, t: 0, grade: this.G.misconduct.grade(e, p), sc: this.G.sc }; this.G.emit('whistle'); }
  // how many team t has in this period, and whether its next one gives free throws even if nobody was shooting
  count(t) { return this.period === this.G.per ? this.team[t] : 0; }
  bonus(t) { return this.count(t) >= 4 || this.late[t] + (this.G.tactics.late ? 1 : 0) >= 2; }
  personal(e) { const G = this.G, n = ++G.bench.line(e.pl).pf; if (!G.o.dq || G.bench.out.has(e.key)) return; if (n >= G.o.dq) { G.bench.out.add(e.key); G.emit('dq', { i: e.id, name: e.name }); } else if (n === G.o.dq - 1) G.emit('trouble', { i: e.id, name: e.name }); }
  charge(e) { const G = this.G; this.personal(e); if (G.tactics.late) this.late[e.team]++; if (this.period !== G.per) { this.team = [0, 0]; this.period = G.per; } return ++this.team[e.team]; }
  reachIn(e, h) { const G = this.G, n = this.charge(e); G.log.foul(e, h); if (n >= 5 || this.late[e.team] >= 2) { this.toLine(h, 2, `Foul on ${e.name}. Two shots`); G.emit('whistle'); } else G.dead(`Foul on ${e.name}`, h.team); G.misconduct.argue(e); }
  // the man with the ball ran over e, who was there first. It counts against him, but not towards free throws
  offensive(p, e) { const G = this.G, X = G.acting; this.personal(p); G.turnovers.has(p); G.log.charge(p, e); G.emit('charge', { by: e.id }); G.dead(`Offensive foul on ${p.name}`, e.team); e.stun = .5; X.react(e, X.r() < .5 ? 'pump' : 'clap', .5, 1.5); X.react(p, 'deny', .4, 1.6); G.misconduct.argue(p); }
  // then: what comes after the shots, if they don't end with a live ball. It is a stoppage like G.next
  toLine(p, n, txt, then) { this.pending = null; this.G.next = { ft: { p, n, ...(then ? { then } : {}) } }; this.G.stop(txt, 2.3); }
  settle() { const G = this.G, f = this.pending, b = G.ball; if (!f) return; const s = f.shot, M = G.misconduct; if (s.scored) { if (f.grade) this.toLine(f.p, 1, `${M.flagrant(f.e, f.grade)}. And one, and the ball`, M.keep(f.p.team, s.x, f.sc)); else { this.toLine(f.p, 1, 'And one'); M.argue(f.e); } } else if (b.shot !== s || s.done || (f.t += G.dt) > 4) { G.chart.undo(f.p, s); const n = `${s.pts === 3 ? 'Three' : 'Two'} shots`; if (f.grade) this.toLine(f.p, s.pts, `${M.flagrant(f.e, f.grade)}. ${n} and the ball`, M.keep(f.p.team, s.x, f.sc)); else { this.toLine(f.p, s.pts, `Foul on ${f.e.name}. ${n}`); M.argue(f.e); } } }
}
