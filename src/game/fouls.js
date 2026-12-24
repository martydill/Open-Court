// Personal and team fouls, and shots waiting to be settled at the line.
export class Fouls {
  // team: fouls by each team in this period. late: the same for the last stretch of the game, when the second one is enough for free throws. pending: a shooting foul { p, e, shot }, until the shot drops or misses.
  constructor(G) { this.G = G; this.team = [0, 0]; this.late = [0, 0]; this.period = 1; this.pending = null; }
  onShot(e, p, shot) { this.charge(e); this.pending = { p, e, shot, t: 0 }; this.G.emit('whistle'); }
  personal(e) { const G = this.G, n = ++G.bench.line(e.pl).pf; if (G.o.dq && n >= G.o.dq && !G.bench.out.has(e.key)) { G.bench.out.add(e.key); G.emit('dq', { i: e.id }); } }
  charge(e) { const G = this.G; this.personal(e); if (G.tactics.late) this.late[e.team]++; if (this.period !== G.per) { this.team = [0, 0]; this.period = G.per; } return ++this.team[e.team]; }
  reachIn(e, h) { const G = this.G, n = this.charge(e); if (n >= 5 || this.late[e.team] >= 2) { this.toLine(h, 2, `Foul on ${e.name}. Two shots`); G.emit('whistle'); return; } G.dead(`Foul on ${e.name}`, h.team); }
  // the man with the ball ran over e, who was there first. It counts against him, but not towards free throws
  offensive(p, e) { const G = this.G, X = G.acting; this.personal(p); G.emit('charge', { by: e.id }); G.dead(`Offensive foul on ${p.name}`, e.team); e.stun = .5; X.react(e, X.r() < .5 ? 'pump' : 'clap', .5, 1.5); X.react(p, 'deny', .4, 1.6); }
  toLine(p, n, txt) { this.pending = null; this.G.next = { ft: { p, n } }; this.G.stop(txt, 2.3); }
  settle() { const G = this.G, f = this.pending, b = G.ball; if (!f) return; const s = f.shot; if (s.scored) this.toLine(f.p, 1, 'And one'); else if (b.shot !== s || s.done || (f.t += G.dt) > 4) { f.p.st.fga--; if (s.pts === 3) f.p.st.tpa--; this.toLine(f.p, s.pts, `Foul on ${f.e.name}. ${s.pts === 3 ? 'Three' : 'Two'} shots`); } }
}
