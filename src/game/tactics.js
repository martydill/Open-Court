// What the score and the clock ask of the computer near the end: when to wait, when to hurry and when to foul.
import { clamp } from '../math.js';
const SLOW = 13; // told to slow down, they don't look for a shot before this much is left of the 24 seconds
const CALM = { wait: 0, keep: false, hurry: false, two: 1, three: 1 };
export class Tactics {
  constructor(G) { this.G = G; }
  // The last stretch: two minutes of a full game, less of a short one
  get late() { const { o, clock } = this.G; return !o.solo && clock < clamp(o.len * .2, 24, 120); }
  lead(t) { const { score } = this.G; return score[t] - score[1 - t]; }
  // seconds this possession can last
  get left() { return Math.min(this.G.sc, this.G.toGo); }
  // the last trip before a break
  get closing() { const { G } = this, { o } = G; return !o.solo && G.per < G.quarters && G.toGo < Math.min(G.sc, clamp(o.len / G.quarters * .2, 6, 24)); }
  // Is this trip the last one that counts for team t: before a break, or at the end of a game that one basket can turn? need: how many points it has to bring then, 0 if any will do
  last(t) { const { clock, sc } = this.G, lead = this.lead(t); return this.closing || this.late && clock <= sc && lead <= 0 && lead >= -3; }
  need(t) { const lead = this.late ? this.lead(t) : 0; return lead > -1 ? 0 : lead < -2 ? 3 : 2; }
  // With the ball. wait: don't shoot while more than this many seconds are left. keep: don't shoot at all, the clock will run out.
  // hurry: no time to lose. two and three: what a basket is worth to them now, against what it says on the board
  plan(t) {
    if (!this.late) return this.closing ? { ...CALM, wait: 6.5 } : this.G.coaching.calls[t].pace === 'slow' && this.left > SLOW ? { ...CALM, wait: SLOW } : CALM; const { clock, sc } = this.G, lead = this.lead(t), last = clock <= sc; if (lead > 0) return last ? { ...CALM, keep: true } : { ...CALM, wait: 7 };
    if (lead > -3) return last ? { ...CALM, wait: lead ? 9 : 7, three: .85 } : CALM; const trips = 1 + Math.floor(clock / 8), need = -lead / trips; // points they need each time down the floor
    return { wait: 0, keep: false, hurry: true, two: clamp(1 - (need - 2) * .9, .1, 1), three: need > 2 ? 1.15 : 1 };
  }
  // Without it. Behind, with too little time to wait for a miss: foul, unless it is hopeless. Never for the user, who can decide for himself.
  mustFoul(t) {
    const { G } = this, { clock, sc, o } = G, behind = -this.lead(t); if (!this.late || behind <= 0 || !G.coaching.bot(t) || G.phase !== 'live' || clock < .4) return false;
    return behind <= 3 * (1 + clock / 6) && (clock <= sc + 1 || behind > 3 && clock < clamp(o.len * .1, 14, 40));
  }
  // only a three can hurt them
  guardArc(t) { return this.late && this.lead(t) >= 3 && this.plan(1 - t).two < .5; }
}
