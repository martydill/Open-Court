// Personal and team fouls, and shots waiting to be settled at the line.
export class Fouls {
  // team: fouls by each team in this period. pending: a shooting foul { p, e, shot }, until the shot drops or misses.
  constructor(G) { this.G = G; this.team = [0, 0]; this.period = 1; this.pending = null; }
  onShot(e, p, shot) { this.charge(e); this.pending = { p, e, shot, t: 0 }; this.G.emit('whistle'); }
  charge(e) { const G = this.G; const n = ++G.bench.line(e.pl).pf; if (G.o.dq && n >= G.o.dq && !G.bench.out.has(e.key)) { G.bench.out.add(e.key); G.emit('dq', { i: e.id }); } if (this.period !== G.per) { this.team = [0, 0]; this.period = G.per; } return ++this.team[e.team]; }
  reachIn(e, h) { const G = this.G, n = this.charge(e); if (n >= 5) { this.toLine(h, 2, `Foul on ${e.name}. Two shots`); G.emit('whistle'); return; } G.dead(`Foul on ${e.name}`, h.team); }
  toLine(p, n, txt) { this.pending = null; this.G.next = { ft: { p, n } }; this.G.stop(txt, 2.3); }
  settle() { const G = this.G, f = this.pending, b = G.ball; if (!f) return; const s = f.shot; if (s.scored) this.toLine(f.p, 1, 'And one'); else if (b.shot !== s || s.done || (f.t += G.dt) > 4) { f.p.st.fga--; if (s.pts === 3) f.p.st.tpa--; this.toLine(f.p, s.pts, `Foul on ${f.e.name}. ${s.pts === 3 ? 'Three' : 'Two'} shots`); } }
}
