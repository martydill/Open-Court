// Every shot of the game and where it was taken from. It also counts them in the box score, so the two always agree.
import { CT } from './court.js';
export class Chart {
  constructor(G) { this.G = G; this.list = []; } // list: [{ pl, team, x, o, pts, made }], in the order they were taken; x and o as in areas.js
  // p shoots from (x, z). Free throws are not in here
  take(p, x, z, pts) { const { G } = this, d = G.dir(p.team), s = { pl: p.pl, team: p.team, x: -x * d || 0, o: CT.HZ - z * d, pts, made: false }; G.turnovers.clear(); p.st.fga++; if (pts === 3) p.st.tpa++; if (!G.o.solo) this.list.push(s); return s; }
  // he was fouled and missed, so it was no shot after all. shot: as the ball has it, with what take() gave as its mark
  undo(p, shot) { const l = shot.line || p.st; l.fga--; if (shot.pts === 3) l.tpa--; const i = this.list.lastIndexOf(shot.mark); if (i >= 0) this.list.splice(i, 1); }
}
