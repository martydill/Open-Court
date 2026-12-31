import { dunkSkill } from '../game/ratings.js';
// All-Star weekend: the Rising Stars on Friday, the three-point and dunk contests on Saturday and the All-Star game on Sunday.
import { CONF } from '../game/league.js';
import { clamp } from '../math.js';
import { STARS } from './rules.js';
import { worth, per } from './books.js';
import { pack } from './stats.js';
import { bestFive } from './rotation.js';
import { play, side } from './quick.js';
import { english, phrase } from '../i18n.js';
export const NAMED = STARS - 8; // the day the teams are named
// what a man may try, and how much the judges make of it when it comes off
const DUNKS = [[english('a windmill'), 0], [english('a reverse two-hander'), -1], [english('a 360'), 1], [english('a between-the-legs dunk'), 2.5], [english('one off the side of the backboard'), 1.5], [english('a tomahawk from the dotted line'), 1], [english('a take-off from the free-throw line'), 2.5], [english('a double-pump reverse'), .5], [english('a cradle'), -.5], [english('a dunk over a teammate'), 2], [english('an elbow in the rim'), 2], [english('an alley-oop to himself'), 0]];
export class Weekend {
  constructor(L) { this.L = L; }
  get now() { return this.L.s.weekend ||= { host: this.L.dice.int(this.L.s.teams.length), out: [], rising: null, three: null, dunk: null, game: null }; }
  // men who could take part in something
  get pool() { return this.L.people.all.filter(p => p.tid >= 0 && !p.inj && p.st && p.st.gp > 15); }
  night(d) {
    const { L } = this, { s } = L; if (d >= NAMED && d < STARS && !s.stars) { L.books.allStars(); this.now; } if (d === STARS - 1) this.replace(); if (!s.stars || d < STARS || d > STARS + 2) return;
    if (d === STARS) this.rising(); else if (d === STARS + 1) { this.three(); this.dunk(); } else { this.allStar(); L.flag('stars', this.word()); }
  }
  // somebody goes in place of every All-Star who won't be fit in time, and is an All-Star as well
  replace() {
    const { L } = this, { s } = L; for (const c of [0, 1]) for (const id of s.stars[c].slice()) { const p = L.people.get(id); if (!p || !p.inj || p.inj.days <= 3) continue; const q = this.pool.filter(x => L.clubs[x.tid].conf === c && !s.stars[c].includes(x.id)).sort((a, b) => L.books.value(b, .55) - L.books.value(a, .55))[0]; if (!q) continue; this.now.out.push(id); s.stars[c].push(q.id); this.give(q, 'All-Star'); L.news(q.tid === s.user || p.tid === s.user ? 'mine' : 'award', phrase('{name} replaces the injured {other} in the All-Star game.', { name: `${q.first} ${q.name}`, other: `${p.first} ${p.name}` }), [q.tid], [q.id], 70); }
  }
  give(p, what) { p.acc.push(`${what} ${this.L.s.season + 1}`); }
  tell(p, text, weight) { this.L.news(p.tid === this.L.s.user ? 'mine' : 'award', text, [p.tid], [p.id], weight); }
  // --------------------------------------------------------------- the games. Nobody guards anybody very hard
  // a, b: men, the first five starting. first: how long those play
  match(a, b, first, loose) {
    const { L } = this, make = l => { const rest = l.slice(5); return side(l.map((p, i) => ({ p: { ...p, tir: 0, inj: null, mor: 65 }, min: i < 5 ? first : (240 - first * 5) / rest.length, slot: i < 5 ? p.pos : null })), [2, 2, -2, 0, 1], loose); }, r = play(make(a), make(b), L.dice, { neutral: true }), i = r.score[0] > r.score[1] ? 0 : 1, best = r.box[i].reduce((x, y) => worth(y) > worth(x) ? y : x);
    return { score: r.score, ot: r.ot, q: r.quarters, log: pack(r.box), mvp: best.id, line: { pts: best.pts, reb: best.reb, ast: best.ast } };
  }
  // rookies against men in their second year
  rising() { const { L } = this, of = n => { const l = this.pool.filter(p => p.exp === n).sort((a, b) => L.books.value(b, .55) - L.books.value(a, .55)).slice(0, 10), five = bestFive(l).map(id => L.people.get(id)); return [...five, ...l.filter(p => !five.includes(p))]; }, a = of(0), b = of(1); if (a.length < 8 || b.length < 8) return; const x = this.now.rising = this.match(a, b, 24, .05), p = L.people.get(x.mvp); this.give(p, english('Rising Stars MVP')); const v = this.sums(x, p); this.tell(p, x.score[0] > x.score[1] ? phrase('The rookies win the Rising Stars game {score}. {name} is the MVP with {n} points.', v) : phrase('The second-year men win the Rising Stars game {score}. {name} is the MVP with {n} points.', v), 72); }
  sums(x, p) { return { conf: CONF[x.score[0] > x.score[1] ? 0 : 1], score: `${Math.max(...x.score)}-${Math.min(...x.score)}`, name: `${p.first} ${p.name}`, n: x.line.pts }; }
  // whoever has been replaced stays out, even if he is fit again by Sunday
  allStar() { const { L } = this, { s } = L, team = c => s.stars[c].map(id => L.people.get(id)).filter(p => p && !p.inj && !this.now.out.includes(p.id)), x = this.now.game = this.match(team(0), team(1), 25, .085), p = L.people.get(x.mvp); this.give(p, english('All-Star Game MVP')); this.tell(p, phrase('The {conf} Conference wins the All-Star game {score}. {name} is the MVP with {n} points.', this.sums(x, p)), 94); }
  // --------------------------------------------------------------- the contests
  // Five racks of five. The last ball of a rack counts two, on his favourite rack they all do, and two from further out count three: 40 in all
  racks(p, form) { const { dice } = this.L, hit = less => dice.chance(clamp(.53 + (p.a.three - 86) * .011 + form - less, .25, .86)); let n = 0; for (let r = 0; r < 5; r++) for (let i = 0; i < 5; i++) if (hit(0)) n += r === 4 || i === 4 ? 2 : 1; for (let i = 0; i < 2; i++) if (hit(.08)) n += 3; return n; }
  // Eight of the best shooters, and the first three shoot again. Those level at the top then shoot it off
  three() {
    const { L } = this, { dice } = L, men = this.pool.filter(p => p.st.tpa / p.st.gp > 3).sort((a, b) => b.a.three + per(b.st, 'tpm') * 4 - a.a.three - per(a.st, 'tpm') * 4).slice(0, 8); if (men.length < 8) return; const form = new Map(men.map(p => [p.id, dice.norm() * .03])), round = l => l.map(p => ({ id: p.id, n: this.racks(p, form.get(p.id)), x: dice.next() })).sort((a, b) => b.n - a.n || b.x - a.x).map(({ id, n }) => ({ id, n })), by = id => men.find(p => p.id === id);
    const first = round(men), last = round(first.slice(0, 3).map(r => by(r.id))); let top = last.filter(r => r.n === last[0].n); for (let i = 0; top.length > 1 && i < 9; i++) { for (const r of top) r.off = this.racks(by(r.id), 0); const best = Math.max(...top.map(r => r.off)); top = top.filter(r => r.off === best); } last.sort((a, b) => (b === top[0]) - (a === top[0]) || b.n - a.n); const p = by(top[0].id); this.now.three = { first, last, won: p.id }; this.give(p, english('Three-Point Contest winner')); this.tell(p, phrase('{name} wins the Three-Point Contest with {n} in the final round.', { name: `${p.first} ${p.name}`, n: top[0].n }), 78);
  }
  // Four high flyers with two dunks each, and two more for the best two. Five judges give up to ten points each
  dunk() {
    const { L } = this, { dice } = L, men = this.pool.filter(p => p.a.dunk > 75 && dunkSkill(p) > 0).map(p => [p.a.dunk + dice.norm() * 5 - Math.max(0, p.exp - 5) * 2 - Math.max(0, p.ovr - 86) * 1.5, p]).sort((a, b) => b[0] - a[0]).slice(0, 4).map(x => x[1]); if (men.length < 4) return; const did = new Map(men.map(p => [p.id, []]));
    const one = p => { const free = DUNKS.filter(x => !did.get(p.id).includes(x)), k = dice.weighted(free, x => 2 + x[1]), tries = dice.chance(.72) ? 1 : 2; did.get(p.id).push(k); return [k[0], clamp(Math.round(44.5 + (p.a.dunk - 88) * .16 + k[1] + dice.norm() * 1.7 - (tries - 1) * 2.5), 34, 50)]; }, round = l => l.map(p => { const d = [one(p), one(p)]; return { id: p.id, d, n: d[0][1] + d[1][1], x: dice.next() }; }).sort((a, b) => b.n - a.n || b.x - a.x).map(({ id, d, n }) => ({ id, d, n })), by = id => men.find(p => p.id === id);
    const first = round(men); let last; do last = round(first.slice(0, 2).map(r => by(r.id))); while (last[0].n === last[1].n && did.get(last[0].id).length < 8); const p = by(last[0].id), top = last[0].d.reduce((a, b) => b[1] > a[1] ? b : a); this.now.dunk = { first, last, won: p.id }; this.give(p, english('Dunk Contest winner')); this.tell(p, phrase('{name} wins the Dunk Contest. The judges give him {n} for {dunk}.', { name: `${p.first} ${p.name}`, n: top[1], dunk: phrase(top[0]) }), 80);
  }
  word() { const { L } = this, { game: x } = this.now, p = L.people.get(x.mvp); return phrase('The {conf} Conference wins the All-Star game {score}, and {name} is the MVP.', this.sums(x, p)); }
}
