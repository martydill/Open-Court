import { WOMEN } from '../mode.js';
// Preseason: four games for every club in the two weeks before opening night. They count for nothing, and everybody plays.
import { TEAMS } from '../game/league.js';
import { PRESEASON } from './rules.js';
import { Dice } from './dice.js';
export class Preseason {
  constructor(L) { this.L = L; }
  // The fixtures, two at home and two away for each club, against others from its own part of the country as often as not.
  // They have dice of their own, so that the season itself is the same with or without them
  open() {
    const { s } = this.L, dice = new Dice({ rng: s.rng ^ 0x5eed }), order = dice.shuffle(TEAMS.map(t => t.id)); s.extra = [];
    if (WOMEN) {
      // A cycle in each pair of weeks gives every club two home and two
      // road games. Split the cycle over three dates for the odd team.
      for (const step of [1, 2]) for (let i = 0; i < order.length; i++) {
        const d = PRESEASON[2 * (step - 1)] + (i === order.length - 1 ? 5 : i % 2 * 3);
        s.extra.push({ i: `p${s.extra.length}`, d, h: order[i * step % order.length], a: order[(i + 1) * step % order.length], pre: 1, off: 1 });
      }
    } else PRESEASON.forEach((d, r) => { for (let i = 0; i < 15; i++) { const a = order[i], b = order[15 + (i + r * 4) % 15], [h, v] = r % 2 ? [b, a] : [a, b]; s.extra.push({ i: `p${s.extra.length}`, d: d + (i % 2), h, a: v, pre: 1, off: 1 }); } }); for (const p of this.L.people.all) delete p.pre;
  }
  get left() { const { s } = this.L; return s.phase === 'pre' && s.extra.some(g => g.pre && g.hs == null); }
  // whatever is still to be played is simulated. Returns why it can't be, or ''
  finish() { const { L } = this; while (this.left) { const { why } = L.playDay(); if (why) return why; } return ''; }
}
