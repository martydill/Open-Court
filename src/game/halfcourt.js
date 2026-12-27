// The half-way line: eight seconds to bring the ball over it, and no going back.
import { tr } from '../i18n.js';
export const EIGHT = 8;
const LINE = .1; // metres past the line before it counts, so nobody is caught for standing on it
export class Halfcourt {
  // team has the ball. front: they have brought it into the front court; t: seconds they have spent on the way
  constructor(G) { this.G = G; this.team = null; this.front = false; this.t = 0; }
  reset() { this.team = this.G.poss; this.front = false; this.t = 0; }
  step(dt) {
    const G = this.G, b = G.ball, p = b.own; if (G.o.solo) return; if (G.phase !== 'live' || G.poss !== this.team) this.reset(); if (G.phase !== 'live') return;
    if (b.st === 'free') { if (b.shot) this.reset(); else if (b.last !== G.poss) this.front = false; return; } // after a shot or a defender's touch they may fetch it from anywhere
    if (p && b.st !== 'act') { const d = G.dir(G.poss), at = p.z * d, ball = b.z * d; if (at > LINE && ball > 0) { this.front = true; this.t = 0; } else if (this.front && at < -LINE && ball < 0) { this.call(tr('Over and back')); return; } }
    if (!this.front && (this.t += dt) > EIGHT) this.call(tr('8 second violation'));
  }
  call(txt) { this.G.log.write(this.G.poss, txt); this.G.dead(txt, 1 - this.G.poss); this.reset(); }
}
