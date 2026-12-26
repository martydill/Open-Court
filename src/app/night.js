// Follows a league game while it is played on the floor: who is on for how long, who gets hurt, and what goes in the books.
export class Night {
  // omens: [{ id, at, injury }], who will be hurt and when; see league/live.js
  constructor(app, game, omens) { this.app = app; this.game = game; this.omens = omens; this.hurt = []; this.min = {}; this.clock = null; this.marks = []; this.per = 1; this.ot = 0; this.orb = {}; this.pm = {}; this.on = []; this.was = [0, 0]; } // by player key: min, seconds on the floor; orb, offensive rebounds; pm, plus and minus. marks: the score at each break; on: who was on the floor a moment ago; was: the score then
  watch(G) {
    if (this.clock == null) this.clock = G.clock; const d = this.clock - G.clock; if (d < 0) this.ot++; else if (d > 0) for (const p of G.p) this.min[p.key] = (this.min[p.key] || 0) + d; this.clock = G.clock; if (G.per !== this.per) { this.per = G.per; this.marks.push(G.score.slice()); }
    // points count for the men who were on the floor when they went in, even if somebody came on straight after
    const up = G.score[0] - this.was[0] - (G.score[1] - this.was[1]); if (up) (this.on.length ? this.on : G.p.map(p => p.key)).forEach((key, i) => { this.pm[key] = (this.pm[key] || 0) + (G.p[i].team ? -up : up); }); this.was = G.score.slice(); G.p.forEach((p, i) => { this.on[i] = p.key; });
    for (const e of G.ev) if (e.n === 'rebound' && e.off) { const { key } = G.p[e.by]; this.orb[key] = (this.orb[key] || 0) + 1; }
    for (const e of G.ev) if (e.n === 'dq') { const p = G.p[e.i]; this.app.graphics.strip(p.team, p.name, 'fouled out', 3); }
    if (this.omens.length) { const share = 1 - G.clock / G.o.len; for (const o of this.omens.slice()) if (share >= o.at && G.phase === 'live') { const p = G.p.find(q => q.pl.id === o.id); if (!p) { if (share > o.at + .3) this.drop(o); continue; } this.drop(o); this.hurt.push(o); G.bench.out.add(p.key); G.log.write(p.team, `${p.name} is hurt: ${o.injury.name.toLowerCase()}`, { aside: true }); this.app.graphics.strip(p.team, p.name, `hurt: ${o.injury.name.toLowerCase()}`, 4); } }
  }
  drop(o) { this.omens.splice(this.omens.indexOf(o), 1); }
  // how it went, home club first. share: how much of it was played
  report(G, share) {
    const { host } = this.app, turn = s => host ? [s[1], s[0]] : [s[0], s[1]], box = {}, k = 2880 / G.o.len, last = [0, 0]; for (const key in G.bench.box) { const q = G.bench.box[key]; box[q.pl.id] = { ...q, pl: undefined, orb: this.orb[key] || 0, pm: this.pm[key] || 0, min: (this.min[key] || 0) / 60 * (k < 1.01 ? 1 : k) }; }
    const quarters = [...this.marks, G.score.slice()].map(s => { const d = [s[0] - last[0], s[1] - last[1]]; [last[0], last[1]] = s; return turn(d); }); return { score: turn(G.score), box, len: G.o.len, share, ot: this.ot, quarters, hurt: this.hurt, spots: G.chart.list.map(({ pl, x, o, pts, made }) => ({ id: pl.id, x, o, pts, made })) };
  }
}
