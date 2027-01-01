// Which plays are worth another look, besides the dunks. Plain rules over the game's own events, so nothing here needs a page.
// A block, a steal or a man left standing is remembered for a moment. If it leads to a basket the replay shows both; a block is also shown by itself when play stops right after it, because nobody may cut away from a live ball.
import { hyp } from '../math.js';
export const LEAD = { block: 3.6, steal: 3.6, ankle: 3 }; // seconds within which the basket has to come
const STOPPED = 3, REST = 25, HEAVE = 7; // seconds from a block to the whistle, seconds of play between two replays that aren't of a dunk, and how many metres out a shot needs to be for a longer look at its flight
const copy = q => ({ ...q });
export class Highlights {
  constructor() { this.clear(); }
  clear() { this.play = null; this.last = -Infinity; } // play: the block, steal or fake that may lead to something. last: when a basket or a block was last picked
  // an event of the game that isn't a basket. Returns what to show, if play has stopped for it
  note(G, e) {
    if (e.n === 'review' && G.phase === 'dead' && G.p[e.by] && e.at != null && G.t - e.at < 5) {
      const p = G.p[e.by];
      this.play = null;
      const clip = this.scene({ kind: 'review', team: p.team, id: p.id, by: p.pl, box: copy(p.st), t: e.at, x: e.x, z: e.z });
      clip.a = Math.max(0, e.at - 1.4); clip.sp = .4;
      return { team: p.team, clips: [clip] };
    }
    if (LEAD[e.n]) { const p = G.p[e.by]; this.play = { kind: e.n, team: p.team, id: p.id, by: p.pl, box: copy(G.bench.box[p.pl.key]), t: G.t, x: p.x, z: p.z }; return null; }
    const m = this.play; if (e.n !== 'whistle') return null; this.play = null; if (!m || m.kind !== 'block' || G.phase !== 'dead' || G.brk || G.over || G.t - m.t > STOPPED || G.t - this.last < REST) return null; this.last = G.t; return { team: m.team, clips: [this.scene(m)] };
  }
  // a basket: the parts to show, or null. won: it decided the game for the user
  basket(G, e, won) {
    const s = G.ball.shot, m = this.play; this.play = null; if (!s || !s.by || (e.ft || e.given && !e.dunk) && !won) return null; const led = m && m.team === e.team && G.t - m.t < LEAD[m.kind] && (m.kind !== 'ankle' || m.by === s.by.pl), due = G.t - this.last >= REST; if (!e.dunk && !won && !e.beat && !(led && due)) return null;
    this.last = G.t; const at = { kind: e.dunk ? 'dunk' : 'shot', team: e.team, id: s.by.id, by: s.by.pl, box: copy(G.bench.box[s.by.pl.key]), t: G.t, x: s.x, z: s.z, side: s.x > 0 ? -1 : 1 }, lead = led ? [this.scene(m)] : []; if (e.dunk) return { team: e.team, clips: [...lead, ...(led ? [] : [{ ...at, v: 0, a: G.t - 1.45, b: G.t + .30, sp: .8 }]), { ...at, v: 'dunk', a: G.t - .62, b: G.t + .75, sp: .36 }] };
    const far = hyp(s.x, G.hoop(e.team) - s.z) > HEAVE; return { team: e.team, clips: [...lead, { ...at, v: 9, a: G.t - (led ? 1.1 : far ? 1.9 : 1.45), b: G.t + .6, sp: .5 }] };
  }
  // the play that led to it, seen from the middle of the floor
  scene(m) { return { ...m, side: m.x > 0 ? -1 : 1, v: 10, a: m.t - .75, b: m.t + .55, sp: .5 }; }
}
