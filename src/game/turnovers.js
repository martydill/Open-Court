// Turnovers: a team had the ball and the other one gets it, without a shot in between. It counts against whoever had it last, also when the whole team let the clock run out.
export class Turnovers {
  // had: the last man with the ball since the last shot or stoppage, as { team, line, at }. The line in the box score is his even if somebody else comes on in his place. at: how long the play-by-play was then
  constructor(G) { this.G = G; this.had = null; }
  clear() { this.had = null; }
  // p has it. At the free-throw line there is nothing to lose
  has(p) { this.had = this.G.phase === 'ft' ? null : { team: p.team, line: p.st, at: this.G.log.list.length }; }
  // Team t gets the ball. Whoever fetches it after a basket has won nothing. A steal or a whistle is in the play-by-play already
  to(t) { const { G, had } = this; if (had && had.team !== t && (G.phase === 'live' || G.phase === 'inb')) { had.line.tov++; if (G.log.list.length === had.at) G.log.loose(had.team, had.line); } this.had = null; }
}
