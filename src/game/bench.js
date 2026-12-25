// The rosters: who is on the floor, who sits, how rested the bench is, and everybody's line in the box score.
export class Bench {
  constructor(G) {
    this.G = G; const lines = G.o.line || []; this.pool = G.T.map((t, k) => (lines[k] || t.roster).slice()); this.starters = this.pool.map(l => l.slice(0, 5));
    this.box = {}; this.fuel = {}; // both by player key; fuel holds the energy of men who have sat down
    this.out = new Set(); // keys of men who take no further part: hurt, or fouled out
  }
  line(pl) { return this.box[pl.key] || (this.box[pl.key] = { pl, pts: 0, reb: 0, ast: 0, stl: 0, blk: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0, pf: 0 }); }
  on(pl) { return this.G.p.find(p => p.key === pl.key); }
  energy(pl) { const p = this.on(pl); return p ? p.en : this.fuel[pl.key] ? this.fuel[pl.key].en : 1; }
  bring(p, pl) { if (p.key === pl.key || this.on(pl) || this.out.has(pl.key)) return false; this.fuel[p.key] = { en: p.en, cap: p.cap }; p.become(pl, this.fuel[pl.key] || { en: 1, cap: 1 }); p.st = this.line(pl); this.G.emit('sub', { i: p.id }); return true; }
  rest(dt) { for (const k in this.fuel) { const f = this.fuel[k]; if (!this.G.p.some(p => p.key === k)) { f.cap = Math.min(1, f.cap + dt * .012); f.en = Math.min(f.cap, f.en + dt * .035); } } }
  // a break between quarters, or halftime. e0 remembers how tired each man came off, for rotate.
  recover(half) { for (const p of this.G.p) { p.e0 = p.en; p.breathe(half ? .26 : .12, half ? .18 : .07); } for (const k in this.fuel) { const f = this.fuel[k]; f.cap = Math.min(1, f.cap + .3); f.en = Math.min(f.cap, f.en + .5); } }
  // who sits and who comes back at a stoppage; at a break the whole five is reconsidered
  rotate(brk) { const G = this.G; this.helpOff(); if (!G.o.solo) for (const t of [0, 1]) if (t === 1 || !G.o.user || G.o.auto) this.rotateTeam(t, brk); }
  // whoever is out leaves the floor at the first stoppage, if there is anybody to take his place
  helpOff() { if (this.out.size) for (const p of this.G.p) if (this.out.has(p.key)) { const sub = this.reserve(p.team, p) || this.pool[p.team].find(q => !this.on(q) && !this.out.has(q.key)); if (sub) this.bring(p, sub); } }
  rotateTeam(t, brk) { for (const [p, pl] of this.changes(t, brk)) this.bring(p, pl); }
  // who would sit down if the ball were dead now, and who would come on for him: [[player, reserve], ...]
  changes(t, brk) {
    const G = this.G, start = this.starters[t], back = brk && G.per === 3 || G.clock < 30, low = G.team(t).slice().sort((a, b) => (a.e0 ?? 1) - (b.e0 ?? 1)).filter((p, i) => i < 2 || (p.e0 ?? 1) < .5).slice(0, 3), l = [], sits = pl => l.some(([p]) => p.key === pl.key) || !this.on(pl) && !l.some(c => c[1].key === pl.key); let n = 0; // back: the starters return for the second half and the last half minute; low: the most tired; sits: once those already on the list have changed places
    for (const p of G.team(t)) {
      const own = start[p.role], sub = this.reserve(t, p, sits); if (p.key !== own.key && sits(own) && !this.out.has(own.key) && (back || this.energy(own) > .86)) { l.push([p, own]); continue; }
      if (!back && sub && p.key === own.key && (brk ? low.includes(p) : p.en < .42) && this.energy(sub) > p.en + .02 && n < (brk ? 3 : 1)) { n++; l.push([p, sub]); }
    } return l;
  }
  // those who will come on at the next stoppage, as far as anybody can tell: for whoever is out, and the coach's changes. The user makes his own unless he has left them to the coach
  due(t) { const { G } = this; if (G.o.solo || G.over) return []; const l = G.team(t).filter(p => this.out.has(p.key)).map(p => this.reserve(t, p)).filter(Boolean); return l.length ? l : t === 1 || !G.o.user || G.o.auto ? this.changes(t, !!G.brk).map(c => c[1]) : []; }
  // the man on the bench who would replace him: the same position if there is one
  reserve(t, p, sits = q => !this.on(q)) { const l = this.pool[t].filter(q => sits(q) && !this.out.has(q.key) && !this.starters[t].includes(q)); return l.find(q => q.pos === p.pl.pos) || l[p.role % 5]; }
}
