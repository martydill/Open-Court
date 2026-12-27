// What the box scores add up to beyond averages: a club's totals for and against, how efficient a man is, how much of the play goes through him, and his games one by one.
import { blank, STATS } from './quick.js';
import { pct } from './books.js';
import { english } from '../i18n.js';
// A box score as text, to keep a whole season of them: a man's numbers with commas, men with semicolons, the home side first and then the visitors.
const FIELDS = ['id', 'gs', ...STATS];
export const pack = box => box.map(l => l.map(q => FIELDS.map(k => +(q[k] || 0).toFixed(1)).join()).join(';')).join('|');
export const unpack = text => text.split('|').map(l => l ? l.split(';').map(m => Object.fromEntries(m.split(',').map((v, i) => [FIELDS[i], +v]))) : []);
const add = (a, b) => { for (const k of STATS) a[k] += b[k] || 0; return a; };
// times he, or his side, ended a trip up the floor with a shot, two free throws or a turnover
export const plays = q => q.fga + q.fta * .44 + q.tov;
const trips = (a, b) => (plays(a) - a.orb + plays(b) - b.orb) / 2; // possessions, which are the same for both sides
export const shooting = q => ({ ts: q.fga || q.fta ? q.pts / (2 * (q.fga + q.fta * .44)) : null, efg: q.fga ? (q.fgm + q.tpm * .5) / q.fga : null });
// What a club can be ranked by. of: the figure from its totals, u its own and o its opponents'. low: small is good
const each = k => ({ u, gp }) => u[k] / gp, rate = (m, a) => ({ u }) => pct(u[m], u[a]), share = q => plays(q) ? q.tov / plays(q) : 0;
export const CLUB = {
  off: { name: english('Offense'), tip: english('Points scored per 100 possessions'), of: x => x.u.pts / x.n * 100 }, def: { name: english('Defense'), tip: english('Points allowed per 100 possessions'), of: x => x.o.pts / x.n * 100, low: true }, net: { name: english('Net'), tip: english('Offense less defense'), of: x => (x.u.pts - x.o.pts) / x.n * 100 }, pace: { name: english('Pace'), tip: english('Possessions in 48 minutes'), of: x => x.n / (x.u.min / 240) },
  efg: { name: english('eFG%'), tip: english('Field goals, with a three counted as one and a half'), pc: true, of: x => shooting(x.u).efg || 0 }, tos: { name: english('TO%'), tip: english('Turnovers per 100 plays'), pc: true, low: true, of: x => share(x.u) }, orbs: { name: english('ORB%'), tip: english('Share of their own misses they get back'), pc: true, of: x => pct(x.u.orb, x.u.orb + x.o.reb - x.o.orb) }, ftr: { name: english('FT rate'), tip: english('Free throws made for every 100 shots'), pc: true, of: x => pct(x.u.ftm, x.u.fga) },
  oefg: { name: english('Opp eFG%'), tip: english('The same for their opponents’ shots'), pc: true, low: true, of: x => shooting(x.o).efg || 0 }, otos: { name: english('Opp TO%'), tip: english('Turnovers they force per 100 plays'), pc: true, of: x => share(x.o) },
  pts: { name: english('Pts'), of: each('pts') }, reb: { name: english('Reb'), of: each('reb') }, ast: { name: english('Ast'), of: each('ast') }, stl: { name: english('Stl'), of: each('stl') }, blk: { name: english('Blk'), of: each('blk') }, tov: { name: english('TO'), low: true, of: each('tov') }, tpm: { name: english('3PM'), tip: english('Threes made'), of: each('tpm') }, fg: { name: english('FG%'), pc: true, of: rate('fgm', 'fga') }, tp: { name: english('3P%'), pc: true, of: rate('tpm', 'tpa') }, ft: { name: english('FT%'), pc: true, of: rate('ftm', 'fta') }
};
export class Stats {
  constructor(L) { this.L = L; this.base = [null, null]; } // base: what the average man did, in the season and in the playoffs
  // the season the fixtures belong to. In July the new one has begun, but the games are still last season's
  get year() { const { s } = this.L; return s.phase === 'fa' ? s.season - 1 : s.season; }
  // A game is over and in everybody's totals. What his side did while a man was on is taken from his share of the minutes, and counted in his own line,
  // so that it stays right when he is traded: cm minutes counted, cu plays, cp possessions, cf field goals, cr rebounds there were to be had.
  enter(g, r) {
    const { L } = this, post = !!g.po, key = post ? 'ptot' : 'tot', sides = r.box.map(l => l.reduce(add, blank())), n = trips(...sides), boards = sides[0].reb + sides[1].reb; this.base[+post] = null;
    [g.h, g.a].forEach((t, i) => { const team = L.s.teams[t], x = team[key] ||= { gp: 0, u: blank(), o: blank() }, us = sides[i]; x.gp++; add(x.u, us); add(x.o, sides[1 - i]); for (const q of r.box[i]) { const p = L.people.get(q.id)[post ? 'po' : 'st'], part = us.min ? q.min / (us.min / 5) : 0; for (const [k, v] of [['cm', q.min], ['cu', plays(us) * part], ['cp', n * part], ['cf', us.fgm * part], ['cr', boards * part]]) p[k] = (p[k] || 0) + v; } });
  }
  // --------------------------------------------------------------- a man
  // Everything beyond the averages, from a season's line: true shooting, effective field goals, shares of the plays, assists, rebounds and turnovers, points his side
  // gained per 100 possessions while he was on, and the efficiency rating. Null where there is nothing to go by.
  figures(q, post = false) {
    const k = q.cm > 0 ? q.min / q.cm : 0, of = (a, b) => k && b > 0 ? a / b : null; // k: games from before this was counted are taken to have gone like the rest
    return { ...shooting(q), usg: of(plays(q), q.cu * k), astp: of(q.ast, q.cf * k - q.fgm), rebp: of(q.reb, q.cr * k), tos: plays(q) ? q.tov / plays(q) : null, net: of(q.pm * 100, q.cp * k), per: q.per ?? this.rating(q, post) };
  }
  // the efficiency rating: all the good he does in a minute less the harm, at the pace of the league, where the average man is 15
  rating(q, post) { const b = this.league(post); return b && q.min ? b.raw(q) / q.min * b.pace(q) * 15 / b.mean : null; }
  league(post) {
    const i = +post; if (this.base[i]) return this.base[i]; const men = this.L.people.all.map(p => p[post ? 'po' : 'st']).filter(q => q && q.min > 0), z = men.reduce((a, q) => { add(a, q); a.cm += q.cm || 0; a.cp += q.cp || 0; return a; }, { ...blank(), cm: 0, cp: 0 }); if (!z.fgm || !z.reb || !z.pf || !z.ftm) return null;
    const pass = z.ast / z.fgm, w = 2 / 3 - .5 * pass / (2 * z.fgm / z.ftm), v = z.pts / (plays(z) - z.orb), d = (z.reb - z.orb) / z.reb, b = {
      raw: q => q.tpm + 2 / 3 * q.ast + (2 - w * pass) * q.fgm + q.ftm * .5 * (1 + (1 - pass) + 2 / 3 * pass) - v * q.tov - v * d * (q.fga - q.fgm) - v * .44 * (.44 + .56 * d) * (q.fta - q.ftm) + v * (1 - d) * (q.reb - q.orb) + v * d * q.orb + v * q.stl + v * d * q.blk - q.pf * (z.ftm / z.pf - .44 * z.fta / z.pf * v),
      pace: q => q.cp > 0 && q.cm > 0 ? z.cp / z.cm / (q.cp / q.cm) : 1 }; b.mean = men.reduce((a, q) => a + b.raw(q) * b.pace(q), 0) / z.min; return this.base[i] = b.mean > 0 ? b : null;
  }
  // over a career the rating is the average of his seasons, by minutes
  career(p, post = false) { const now = p[post ? 'po' : 'st'], rows = [...p.hist.filter(h => !!h.po === post), ...(now && now.gp ? [now] : [])].map(q => [q.min, q.per ?? (q === now ? this.rating(q, post) : null)]).filter(x => x[1] != null), min = rows.reduce((a, x) => a + x[0], 0); return this.figures({ ...this.L.books.career(p, post), per: min ? rows.reduce((a, x) => a + x[0] * x[1], 0) / min : null }, post); }
  // his games this season, the latest first: [{ g, i: 0 at home and 1 away, q: his line }]
  log(p) { const out = [], mark = new RegExp(`(^|[;|])${p.id},`); for (const g of this.L.s.games) { if (g.hs == null || !g.box && !(g.log && mark.test(g.log))) continue; this.box(g).forEach((l, i) => { const q = l.find(m => m.id === p.id); if (q) out.push({ g, i, q }); }); } return out.sort((a, b) => b.g.d - a.g.d); }
  // the full box score, or null for a game from before they were all kept
  box(g) { return g.box || (g.log ? unpack(g.log) : null); }
  // --------------------------------------------------------------- the clubs
  // a club's figure in one of the things above, or null before it has played
  club(t, k, post = false) { const x = this.L.s.teams[t][post ? 'ptot' : 'tot']; return x && x.gp ? CLUB[k].of({ ...x, n: trips(x.u, x.o) }) : null; }
  // its place among those who have played, 1 the best
  rank(t, k, post = false) { const mine = this.club(t, k, post), sign = CLUB[k].low ? -1 : 1; return mine == null ? null : 1 + this.L.s.teams.filter(x => { const v = this.club(x.id, k, post); return v != null && (v - mine) * sign > 1e-9; }).length; }
}
