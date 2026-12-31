import { WOMEN } from '../mode.js';
// What can hang on a first-round pick besides who owns it: protection, and the right to swap.
// On a pick: prot, how many of the first places are protected (a club may only protect its own pick). If it lands there the club keeps it, and gives next year's instead, whatever that turns out to be.
// swap, the club that may take this pick for its own of the same year. While either is open, the other pick it may cost can't be traded.
import { phrase, tr } from '../i18n.js';
export const TOPS = WOMEN ? [2, 4, 7] : [4, 8, 14]; // a protection on 14 covers the whole lottery
export const guardName = n => n === TOPS.at(-1) ? phrase('lottery protected') : phrase('top {n} protected', { n });
export class Picks {
  constructor(L) { this.L = L; }
  first(t, y) { return this.L.s.picks.find(k => k.r === 1 && k.y === y && k.from === t && !k.used) || null; }
  // the order for that year has been drawn, so there is nothing left to guess at
  drawn(k) { const { draft } = this.L.s; return !!draft && !!draft.order && draft.season === k.y; }
  // why a pick can't be traded because of an older deal, or ''
  tied(k) {
    if (k.r !== 1 || k.own !== k.from) return ''; const { clubs, s } = this.L; if (k.swap != null) return tr('The {team} may swap for it', { team: clubs[k.swap].nick });
    for (const x of s.picks) { if (x.used || x.r !== 1) continue; if (x.swap === k.from && x.y === k.y) return tr('Part of a swap with the {team}', { team: clubs[x.from].nick }); if (x.from === k.from && x.y === k.y - 1 && x.prot && x.own !== x.from) return tr('May be owed to the {team}', { team: clubs[x.own].nick }); } return '';
  }
  // The terms on which club t may give pick k to club u: none, how many places are protected, or 'swap'. gone: the ids of picks that change hands in the same deal
  terms(k, t, u, gone = []) {
    if (k.r !== 1 || k.from !== t || k.own !== t || this.drawn(k)) return [null]; const ready = x => x && x.own === x.from && !gone.includes(x.id) && !this.tied(x); return [null, ...(ready(this.first(t, k.y + 1)) ? TOPS : []), ...(ready(this.first(u, k.y)) ? ['swap'] : [])];
  }
  // --------------------------------------------------------------- the order is drawn: who keeps what. order: [{ id, n }]
  settle(order) {
    const { L } = this, { s, clubs } = L, at = new Map(order.map(o => [o.id, o.n])), now = s.picks.filter(k => at.has(k.id) && k.r === 1), tell = (text, teams) => L.news(teams.includes(s.user) ? 'mine' : 'draft', text, teams, [], 72);
    for (const k of now) {
      if (!k.prot) continue; const n = at.get(k.id), who = k.own, safe = who !== k.from && n <= k.prot; delete k.prot; if (who === k.from) continue; const next = safe && this.first(k.from, k.y + 1);
      if (next) { k.own = k.from; next.own = who; tell(phrase('The {team} keep pick {n}, which was protected. The {other} get their {year} first-round pick instead.', { team: clubs[k.from].nick, n, other: clubs[who].nick, year: next.y }), [k.from, who]); } else tell(phrase('The {team} lose pick {n} to the {other}. It fell outside its protection.', { team: clubs[k.from].nick, n, other: clubs[who].nick }), [who, k.from]);
    }
    for (const k of now) {
      if (k.swap == null) continue; const u = k.swap, own = now.find(x => x.from === u && x.own === u); delete k.swap; if (!own || at.get(own.id) < at.get(k.id)) continue; k.own = u; own.own = k.from; tell(phrase('The {team} swap pick {n} for pick {m} of the {other}.', { team: clubs[u].nick, n: at.get(own.id), m: at.get(k.id), other: clubs[k.from].nick }), [u, k.from]);
    }
  }
}
