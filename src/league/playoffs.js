import { WOMEN } from '../mode.js';
// The play-in and the playoffs: who meets whom, the games of a series and the champion.
import { PLAYIN, PLAYOFFS } from './rules.js';
import { worth } from './books.js';
import { english, phrase } from '../i18n.js';
export const ROUNDS = [english('Play-in'), english('First round'), english('Conference semifinals'), WOMEN ? english('Semifinals') : english('Conference finals'), english('Finals')], HOME = [1, 1, 0, 0, 1, 0, 1]; // whether the better club is at home
const PLACES = [english('You finish first in the conference and go straight to the playoffs.'), english('You finish second in the conference and go straight to the playoffs.'), english('You finish third in the conference and go straight to the playoffs.'), english('You finish fourth in the conference and go straight to the playoffs.'), english('You finish fifth in the conference and go straight to the playoffs.'), english('You finish sixth in the conference and go straight to the playoffs.')];
const BEAT = [, english('The {team} beat the {other} {score} in the first round.'), english('The {team} beat the {other} {score} in the conference semifinals.'), WOMEN ? english('The {team} beat the {other} {score} in the semifinals.') : english('The {team} beat the {other} {score} in the conference finals.'), english('The {team} beat the {other} {score} and are champions.')];
export class Playoffs {
  constructor(L) { this.L = L; }
  get po() { return this.L.s.playoffs; }
  series(id) { return this.po.series.find(x => x.id === id); }
  // hi: the better club, by place in the table. need: games to win
  add(r, conf, hi, lo, d, need = 4, tag = '') { const { s } = this.L, x = { id: s.nextId++, r, conf, hi, lo, w: [0, 0], need, tag }; this.po.series.push(x); this.game(x, d); return x; }
  game(x, d) { const { s } = this.L, n = x.w[0] + x.w[1], home = x.need === 2 ? n !== 1 : x.need === 1 ? 1 : HOME[n], g = { i: s.games.length, d, h: home ? x.hi : x.lo, a: home ? x.lo : x.hi, po: x.id, n: n + 1 }; s.games.push(g); this.L.index(g); }
  start() {
    if (WOMEN) {
      const { L } = this, seeds = L.books.table(null).slice(0, 8).map(t => t.id);
      L.s.playoffs = { round: 1, seeds: [seeds], series: [], champion: null };
      for (const i of [0, 3, 1, 2]) this.add(1, null, seeds[i], seeds[7 - i], PLAYIN + i % 2, 2);
      L.news('mine', seeds.includes(L.s.user) ? phrase('You made the playoffs.') : phrase('Your season is over. You missed the playoffs.'), [L.s.user], []);
      return;
    }
    const { L } = this, { s } = L; s.playoffs = { round: 0, seeds: [0, 1].map(c => L.books.table(c).map(t => t.id)), series: [], champion: null }; for (const c of [0, 1]) { const k = this.po.seeds[c]; this.add(0, c, k[6], k[7], PLAYIN + c, 1, '7'); this.add(0, c, k[8], k[9], PLAYIN + c, 1, '9'); }
    const at = this.po.seeds.flat().indexOf(s.user) % 15; L.news('mine', at < 6 ? phrase(PLACES[at]) : at < 10 ? phrase('You are in the play-in. Win and the playoffs are still on.') : phrase('Your season is over. You missed the playoffs.'), [s.user], []);
  }
  // a result has come in
  result(g) {
    const { L } = this, x = this.series(g.po), won = g.hs > g.as ? g.h : g.a; x.w[won === x.hi ? 0 : 1]++; const over = Math.max(...x.w) >= x.need; if (!over) { this.game(x, g.d + 2); return; } x.won = won; x.lost = won === x.hi ? x.lo : x.hi; x.end = g.d;
    if (x.r > 0) L.news(won === L.s.user || x.lost === L.s.user ? 'mine' : 'series', phrase(BEAT[x.r], { team: L.clubs[won].nick, other: L.clubs[x.lost].nick, score: `${Math.max(...x.w)}-${Math.min(...x.w)}` }), [won, x.lost], [], 90);
  }
  // once a day: the next round, when this one is done. True when there is a champion.
  next(d) {
    const { po } = this, r = po.round, l = po.series.filter(x => x.r === r); if (!l.length || l.some(x => x.won == null)) return false;
    if (WOMEN && r < 4) {
      // Keep the final at round 4 for the season review and awards.
      po.round = r === 1 ? 3 : 4;
      for (let i = 0; i < l.length; i += 2) {
        const [hi, lo] = [l[i].won, l[i + 1].won].sort((a, b) => po.seeds[0].indexOf(a) - po.seeds[0].indexOf(b));
        this.add(po.round, null, hi, lo, d + 2, po.round);
      }
      return false;
    }
    if (r === 0) { let more = false; for (const c of [0, 1]) { const mine = l.filter(x => x.conf === c), a = mine.find(x => x.tag === '7'), b = mine.find(x => x.tag === '9'), last = mine.find(x => x.tag === '8'); if (!last) { this.add(0, c, a.lost, b.won, Math.max(d + 1, PLAYIN + 3), 1, '8'); more = true; } else { po.seeds[c] = [...po.seeds[c].slice(0, 6), a.won, last.won]; } } if (more) return false; }
    if (r === 4) { po.champion = l[0].won; this.crown(l[0]); return true; } po.round++; const day = r === 0 ? PLAYOFFS : d + 2;
    if (r === 0) for (const c of [0, 1]) for (const [i, j] of [[0, 7], [3, 4], [2, 5], [1, 6]]) this.add(1, c, po.seeds[c][i], po.seeds[c][j], day + (i % 2), 4); else if (r < 3) for (const c of [0, 1]) { const w = l.filter(x => x.conf === c).map(x => x.won); for (let i = 0; i < w.length; i += 2) this.pair(r + 1, c, w[i], w[i + 1], day + c); } else this.pair(4, null, l[0].won, l[1].won, day + 1); return false;
  }
  pair(r, c, a, b, d) { const { s } = this.L, rank = t => c != null ? this.po.seeds[c].indexOf(t) : -s.teams[t].w * 1000 - (s.teams[t].pf - s.teams[t].pa); const first = rank(a) <= rank(b); this.add(r, c, first ? a : b, first ? b : a, d); }
  crown(x) {
    const { L } = this, { s } = L, men = L.roster(x.won), tot = {}; for (const g of s.games) if (g.po === x.id && g.box) for (const q of g.box[g.h === x.won ? 0 : 1]) tot[q.id] = (tot[q.id] || 0) + worth(q); const best = Object.keys(tot).sort((a, b) => tot[b] - tot[a])[0], p = L.people.get(best); this.po.mvp = p ? p.id : null; if (p) { p.acc.push(`${english('Finals MVP')} ${s.season + 1}`); L.news('award', phrase('{name} is the Finals MVP.', { name: `${p.first} ${p.name}` }), [x.won], [p.id], 98); } for (const q of men) q.acc.push(`${english('Champion')} ${s.season + 1}`);
  }
  // No scheduled game yet: a bye, or waiting for the rest of the round.
  waiting(t) {
    const po = this.po;
    if (!po || po.champion != null) return false;
    const last = po.series.filter(x => x.hi === t || x.lo === t).at(-1);
    if (!last) return po.seeds.some(l => l.slice(0, 6).includes(t));
    return last.won === t || last.tag === '7' && last.lost === t;
  }
  // The playoff seeds replace the standings after the play-in. Its opening
  // matchups still record the original seventh through tenth places.
  seed(x, t) {
    if (WOMEN) return this.po.seeds[0].indexOf(t) + 1;
    if (x.conf == null) return '';
    if (x.r !== 0) return this.po.seeds[x.conf].indexOf(t) + 1;
    const first = this.po.series.find(q => q.conf === x.conf && q.r === 0 && (q.hi === t || q.lo === t));
    return +first.tag + (first.lo === t ? 1 : 0);
  }
  alive(t) { return !!this.po && this.po.series.some(x => x.won == null && (x.hi === t || x.lo === t)); }
  // how far a club got: 0 missed, 1 lost in the first round, ... 4 lost the finals, 5 champions; .5 for the play-in
  reached(t) { if (!this.po) return 0; if (this.po.champion === t) return 5; const l = this.po.series.filter(x => x.hi === t || x.lo === t); return l.length ? Math.max(.5, ...l.map(x => x.r)) : 0; }
  round(t) { return [english('Missed the playoffs'), english('Lost in the first round'), english('Lost in the semifinals'), WOMEN ? english('Lost in the semifinals') : english('Lost the conference finals'), english('Lost the finals'), english('Champions')][Math.floor(this.reached(t))]; }
}
