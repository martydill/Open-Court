// Where everybody shoots from. A game played on the floor knows that; for the others every shot is given a place that goes with what kind it was and who took it.
// A man's line and a club's totals keep how many went in from each area (see areas.js): z, and for a club also zo, what its opponents did.
import { dice, digest } from '../math.js';
import { AREAS, ARC, SIDE, CORNER, areaOf, none, count, plus } from '../game/areas.js';
import { gift } from './quick.js';
// --------------------------------------------------------------- places for shots nobody saw
const CORNERS = [.15, .24, .33, .33, .18]; // how many of his threes a man of each position takes from the corners
// kind: r, m or t, as in quick.js. R: dice. Corner threes, and shots right at the rim, go in more often than the others of their kind
export function place(kind, made, p, R) {
  const lean = gift(p, 5) * .3 + (p.left ? -.05 : .05), side = () => R() < .5 + lean ? 1 : -1; // the side of the floor he likes
  if (kind === 't') {
    if (R() < CORNERS[p.pos] * (1 + gift(p, 6) * .7) * (made ? 1.08 : .95)) return [side() * (SIDE + .12 + R() * .6), CORNER - .1 - R() * R() * 3.4];
    const a = side() * Math.pow(R(), p.pos === 4 ? 1.5 : 1.1) * 1.12, d = Math.min(ARC + .1 + R() * R() * 1.5, 7.45 / Math.abs(Math.sin(a) || 1)); return [Math.sin(a) * d, Math.cos(a) * d];
  }
  if (kind === 'r' && R() < (made ? .76 : .52)) { const a = side() * R() * 1.7, d = .35 + R() * 1.1; return [Math.sin(a) * d, Math.cos(a) * d]; }
  for (let i = 0; i < 40; i++) { const a = side() * R() * (kind === 'r' ? 2 : 1.7), d = kind === 'r' ? 1.55 + R() * 2.9 : 3 + R() * 3.9, x = Math.sin(a) * d, o = Math.cos(a) * d; if (o > -1.2 && (areaOf(x, o, false) === 1) === (kind === 'r') && (Math.abs(x) < SIDE - .1)) return [x, o]; }
  return kind === 'r' ? [0, 2.5] : [0, 5];
}
// --------------------------------------------------------------- shots as text
// three letters for each: the place to 8 cm, whether it was a three, and whether it went in
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', N = 190, STEP = .08, X0 = -7.6, O0 = -1.6, at = (v, from) => Math.max(0, Math.min(N - 1, Math.round((v - from) / STEP)));
const write = s => { let n = (at(s.x, X0) * N + at(s.o, O0)) * 4 + (s.pts === 3 ? 2 : 0) + (s.made ? 1 : 0), t = ''; for (let i = 0; i < 3; i++) { t = ABC[n % 64] + t; n = Math.floor(n / 64); } return t; };
const read = t => { let n = 0; for (const c of t) n = n * 64 + ABC.indexOf(c); const q = Math.floor(n / 4); return { x: +(Math.floor(q / N) * STEP + X0).toFixed(2), o: +(q % N * STEP + O0).toFixed(2), pts: n & 2 ? 3 : 2, made: !!(n & 1) }; };
// both sides: 'id:shots;id:shots|id:shots'
export const pack = sides => sides.map(l => { const men = new Map(); for (const s of l) men.set(s.id, (men.get(s.id) || '') + write(s)); return [...men].map(m => m.join(':')).join(';'); }).join('|');
export const unpack = text => text.split('|').map(l => l ? l.split(';').flatMap(m => { const [id, t] = m.split(':'); return t.match(/.{3}/g).map(c => ({ id: +id, ...read(c) })); }) : []);
export class Charts {
  constructor(L) { this.L = L; }
  // every shot of a game that has just ended, the home side's first: [{ id, x, o, pts, made }]. r: see quick.js and live.js
  shots(g, r) {
    const { L } = this, home = r.box.map(l => new Set(l.map(q => q.id))), of = l => home.map(s => l.filter(x => s.has(x.id))); if (r.spots) return of(r.spots); if (!r.tries) return [[], []];
    const R = dice(parseInt(digest([L.s.season, g.d, g.h, g.a, ...r.score, ...r.tries.flat(2)].join()), 36) % 2147483646 + 1), seen = of(r.seen || []); // dice of its own, so that nothing else in the league depends on it
    return r.tries.map((l, i) => l.flatMap(([id, t]) => { const p = L.people.get(id), mine = seen[i].filter(s => s.id === id); return [...t].map(c => { const kind = c.toLowerCase(), made = c !== kind, pts = kind === 't' ? 3 : 2, k = mine.findIndex(s => s.pts === pts && s.made === made); if (k >= 0) return mine.splice(k, 1)[0]; const [x, o] = place(kind, made, p, R); return { id, x, o, pts, made }; }); })); // seen: what he did on the floor in a short game stays where it was
  }
  // the shots themselves are kept for the user's games, the playoffs and the finals of the cup
  keep(g, sides) { const { user } = this.L.s; if ((g.h === user || g.a === user || g.po || g.off && !g.pre) && sides.some(l => l.length)) g.sh = pack(sides); }
  enter(g, r) {
    const { L } = this, post = !!g.po, sides = this.shots(g, r); this.keep(g, sides); const sums = sides.map(l => { const z = none(); for (const s of l) { const a = areaOf(s.x, s.o, s.pts === 3); count(z, a, s.made); count(L.people.get(s.id)[post ? 'po' : 'st'].z ||= none(), a, s.made); } return z; });
    [g.h, g.a].forEach((t, i) => { const x = L.s.teams[t][post ? 'ptot' : 'tot']; plus(x.z ||= none(), sums[i]); plus(x.zo ||= none(), sums[1 - i]); });
  }
  // the shots of a game, or null when they were not kept
  of(g) { return g.sh ? unpack(g.sh) : null; }
  // what the whole league has done from each area this season
  league(post = false) { return this.L.s.teams.reduce((z, t) => { const x = t[post ? 'ptot' : 'tot']; return x && x.z ? plus(z, x.z) : z; }, none()); }
}
