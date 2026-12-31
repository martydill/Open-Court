import { WOMEN } from '../mode.js';
// The League Cup, played inside the season: groups of five on five Fridays, then quarterfinals, semifinals and a final in December.
// Every game but the final is also a regular season game, so for the knockout rounds a game the two clubs still have to play is brought forward.
import { CONF } from '../game/league.js';
import { CUP } from './rules.js';
import { worth } from './books.js';
import { english, phrase } from '../i18n.js';
export const CUPROUNDS = [, english('Group stage'), english('Quarterfinals'), english('Semifinals'), english('Final##round')], FINAL = 4;
const better = (a, b) => b.w - a.w || (b.pf - b.pa) - (a.pf - a.pa) || b.pf - a.pf || a.t - b.t;
export class Cup {
  constructor(L) { this.L = L; }
  // three groups in each conference. The clubs are drawn from pots of three, so that the strong ones are kept apart
  draw() {
    if (WOMEN) {
      const { L } = this, groups = ['A', 'B', 'C'].map(name => ({ name, conf: null, clubs: [] }));
      const ids = L.clubs.map(t => t.id).sort((a, b) => L.powerRank(a) - L.powerRank(b));
      while (ids.length) L.dice.shuffle(ids.splice(0, 3)).forEach((t, i) => groups[i].clubs.push(t));
      L.s.cup = { groups, ties: [], champ: null, second: null, mvp: null };
      return groups;
    }
    const { L } = this, { s } = L, groups = [0, 1].flatMap(c => { const l = L.clubs.filter(t => t.conf === c).map(t => t.id).sort((a, b) => L.powerRank(a) - L.powerRank(b)), g = ['A', 'B', 'C'].map(n => ({ name: `${CONF[c]} ${n}`, conf: c, clubs: [] })); for (let i = 0; i < 15; i += 3) L.dice.shuffle(l.slice(i, i + 3)).forEach((t, k) => g[k].clubs.push(t)); return g; });
    s.cup = { groups, ties: [], champ: null, second: null, mvp: null }; return groups;
  }
  group(t) { return this.L.s.cup.groups.find(g => g.clubs.includes(t)); }
  games(r) { const { s } = this.L; return [...s.games, ...s.extra].filter(g => g.cup && (r == null || g.cup === r)); }
  // what each club has done in the cup: { t, w, l, pf, pa }
  line(t, r) { const x = { t, w: 0, l: 0, pf: 0, pa: 0 }; for (const g of this.games(r)) { if (g.hs == null || g.h !== t && g.a !== t) continue; const [f, a] = g.h === t ? [g.hs, g.as] : [g.as, g.hs]; x[f > a ? 'w' : 'l']++; x.pf += f; x.pa += a; } return x; }
  // a group from the top: wins, then the games between those who are level, then points
  table(group) { const l = group.clubs.map(t => this.line(t, 1)), beat = (t, u) => this.games(1).some(g => g.hs != null && (g.hs > g.as ? g.h === t && g.a === u : g.a === t && g.h === u)); for (const x of l) x.among = l.filter(y => y !== x && y.w === x.w && beat(x.t, y.t)).length; return l.sort((a, b) => b.w - a.w || b.among - a.among || better(a, b)); }
  // --------------------------------------------------------------- after a day's games
  night(d) {
    const { s } = this.L; if (!s.cup) return; if (d === CUP.nights[CUP.nights.length - 1]) this.knockout(); else if (d === CUP.quarters) { this.settle(2); for (const c of [0, 1]) this.tie(3, c, ...this.through(2, c)); } else if (d === CUP.semis) { this.settle(3); this.tie(FINAL, null, ...this.through(3)); } else if (d === CUP.final) { this.settle(FINAL); this.crown(); }
  }
  // the group winners go through, and the best of those who came second. The best winner meets that one, unless they have come from the same group
  knockout() {
    const { L } = this, { s } = L;
    if (WOMEN) {
      const tables = s.cup.groups.map(g => this.table(g));
      const eight = [...tables.flatMap(l => l.slice(0, 2)), ...tables.map(l => l[2]).sort(better).slice(0, 2)].sort(better);
      for (const i of [0, 1, 2, 3]) this.tie(2, +(i === 1 || i === 2), eight[i].t, eight[7 - i].t);
    } else for (const c of [0, 1]) {
      const tables = s.cup.groups.filter(g => g.conf === c).map(g => this.table(g)), [a, b, x] = tables.map(l => l[0]).sort(better).map(l => l.t), wild = tables.map(l => l[1]).sort(better)[0].t, met = this.group(wild) === this.group(a); this.tie(2, c, a, met ? x : wild); this.tie(2, c, b, met ? wild : x);
    }
    const mine = this.of(s.user, 2); L.news('mine', mine ? mine.hi === s.user ? phrase('You are through to the Cup quarterfinals, at home to the {team}.', { team: L.clubs[mine.lo].nick }) : phrase('You are through to the Cup quarterfinals, away to the {team}.', { team: L.clubs[mine.hi].nick }) : phrase('You are out of the Cup. The knockout rounds go on without you.'), [s.user]); if (mine) L.flag('cup', phrase('You are through to the Cup quarterfinals.'));
  }
  of(t, r) { return this.L.s.cup.ties.find(x => x.r === r && (x.hi === t || x.lo === t)); }
  // hi is at home. For the final, and if two clubs should have nothing left to play each other, it is a game outside the standings
  tie(r, conf, hi, lo) {
    const { L } = this, { s } = L, d = [, , CUP.quarters, CUP.semis, CUP.final][r], left = r === FINAL ? [] : s.games.filter(g => g.hs == null && !g.cup && g.d > s.day && (g.h === hi && g.a === lo || g.h === lo && g.a === hi)), old = left.find(g => g.h === hi) || left[0], g = old || { i: `c${s.extra.length}`, h: hi, a: lo, off: 1 };
    g.d = d; g.cup = r; if (!old) s.extra.push(g); L.reindex(); s.cup.ties.push({ r, conf, hi: g.h, lo: g.a, g: g.i, won: null });
  }
  game(x) { return this.games(x.r).find(g => g.i === x.g); }
  settle(r) { const { L } = this, { s } = L; for (const x of s.cup.ties) if (x.r === r) { const g = this.game(x); x.won = g.hs > g.as ? g.h : g.a; const out = x.won === x.hi ? x.lo : x.hi; if (r === FINAL) continue; const mine = [x.won, out].includes(s.user), v = { team: L.clubs[x.won].nick, other: L.clubs[out].nick, score: `${Math.max(g.hs, g.as)}-${Math.min(g.hs, g.as)}` }; L.news(mine ? 'mine' : 'series', r === 2 ? phrase('The {team} beat the {other} {score} in the Cup quarterfinals.', v) : phrase('The {team} beat the {other} {score} in the Cup semifinals.', v), [x.won, out], [], 82); if (mine) L.flag('cup', x.won === s.user ? r === 2 ? phrase('You are through to the Cup semifinals.') : phrase('You are through to the Cup final.') : r === 2 ? phrase('You are out of the Cup, beaten in the quarterfinals.') : phrase('You are out of the Cup, beaten in the semifinals.')); } }
  // who won in a round, the club with the better cup behind it first
  through(r, conf = null) { return this.L.s.cup.ties.filter(x => x.r === r && (conf == null || x.conf === conf)).map(x => this.line(x.won)).sort(better).map(l => l.t); }
  crown() {
    const { L } = this, { s } = L, x = s.cup.ties.find(q => q.r === FINAL), g = this.game(x), t = x.won, o = t === x.hi ? x.lo : x.hi, tot = {}, y = s.season + 1; for (const q of this.games()) { const i = q.h === t ? 0 : q.a === t ? 1 : -1, box = i >= 0 && L.stats.box(q); if (box) for (const l of box[i]) tot[l.id] = (tot[l.id] || 0) + worth(l) * (q.cup > 1 ? 1.5 : 1); }
    const men = L.roster(t), best = men.slice().sort((a, b) => (tot[b.id] || 0) - (tot[a.id] || 0))[0]; Object.assign(s.cup, { champ: t, second: o, mvp: best.id, score: `${Math.max(g.hs, g.as)}-${Math.min(g.hs, g.as)}` }); for (const p of men) { p.acc.push(`${english('Cup winner')} ${y}`); p.mor = Math.min(99, p.mor + 5); } best.acc.push(`${english('Cup MVP')} ${y}`); s.teams[t].hype = Math.min(99, s.teams[t].hype + 4);
    const mine = t === s.user || o === s.user; L.news(mine ? 'mine' : 'award', phrase('The {team} win the League Cup, {score} against the {other}. {name} is the Cup MVP.', { team: L.clubs[t].nick, score: s.cup.score, other: L.clubs[o].nick, name: `${best.first} ${best.name}` }), [t, o], [best.id], 96); if (mine) L.flag('cup', t === s.user ? phrase('You have won the League Cup.') : phrase('You lost the Cup final.'));
  }
  // the round a club got to: 1 for the groups up to 4 for the final, and 5 for winning it. 0 when there was no cup
  reached(t) { const { cup } = this.L.s; return !cup ? 0 : cup.champ === t ? 5 : Math.max(1, ...cup.ties.filter(x => x.hi === t || x.lo === t).map(x => x.r)); }
}
