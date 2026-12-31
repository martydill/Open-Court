import { WOMEN } from '../mode.js';
// The draft: next summer's prospects, scouting them, the lottery and the picks.
import { LOTTERY, rookieScale, minimum } from './rules.js';
import { clamp } from '../math.js';
import { english, phrase } from '../i18n.js';
const YEARS = [english('Freshman'), english('Sophomore'), english('Junior'), english('Senior')], SIZE = WOMEN ? 36 : 72;
export const LOOKS = 3; // the most scouting trips worth making to one man. How many there are in a year is up to the head scout
export class Draft {
  constructor(L) { this.L = L; }
  get d() { return this.L.s.draft; }
  prospects() { return this.d.class.map(id => this.L.people.get(id)).filter(p => p && p.tid === -2); }
  // --------------------------------------------------------------- the class, made as the season starts so there is time to look at it
  open() {
    const { L } = this, { s, dice, people } = L, list = [], drift = clamp((s.level0 - this.level()) * .6, -2, 2), best = clamp((this.best() - s.best0) * .6, -2, 2); // keeps the league as good as it was, over many years
    const luck = dice.norm() * 1.1; for (let i = 0; i < SIZE; i++) {
      const age = dice.weighted([19, 20, 21, 22], a => i < 14 ? [6, 3, 1.4, .6][a - 19] : [2, 2.4, 2.4, 3][a - 19]), pot = clamp(90.4 - 4.4 * Math.log(i + 1.5) + dice.norm() * 2.6 + luck + drift - best * Math.max(0, 1 - i / 24), 64, 98), gap = [15, 12.5, 10, 7.5][age - 19] * (.75 + pot / 330) + dice.norm() * 1.8, p = people.create(dice.int(5), age, clamp(pot - gap, 58, 84), pot, { tid: -2, exp: -1 });
      p.fog = [dice.norm() * 2.6, dice.norm() * 4.6]; p.looks = 0; p.from = YEARS[Math.min(3, age - 19)]; list.push(p);
    }
    s.draft = { season: s.season + 1, class: list.map(p => p.id), order: null, at: 0, trips: L.staff.trips(s.user), log: [] };
  }
  // how much better the best sixty are than when the league began; prices allow for it
  best() { const l = this.L.people.all.filter(p => p.tid >= 0).map(p => p.ovr).sort((a, b) => b - a).slice(0, 2 * this.L.s.teams.length); return l.reduce((a, b) => a + b, 0) / l.length; }
  level() { const l = this.L.people.all.filter(p => p.tid >= 0).map(p => p.ovr).sort((a, b) => b - a).slice(0, 8 * this.L.s.teams.length); return l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0; }
  // --------------------------------------------------------------- what the user's scouts believe: [lowest, highest] now and at his best
  view(p) { const { L } = this, k = [1, .55, .28, .08][p.looks || 0] * L.staff.blur(L.s.user), [a, b] = p.fog || [0, 0], w = [3.4, 5.6].map(x => Math.max(.6, x * k)), o = p.ovr + a * k, t = Math.max(o, p.pot + b * k); return { now: [Math.round(o - w[0]), Math.round(o + w[0])], best: [Math.round(Math.max(o, t - w[1])), Math.min(99, Math.round(t + w[1]))], mid: o * .35 + t * .65 }; }
  board() { return this.prospects().sort((a, b) => this.view(b).mid - this.view(a).mid); }
  scout(p) { const { d } = this; if (d.trips < 1 || p.looks >= LOOKS) return false; d.trips--; p.looks++; return true; }
  // --------------------------------------------------------------- the lottery. Clubs out of the playoffs draw for the first four picks
  lottery() {
    const { L, d } = this, { s, dice } = L, ups = L.books.table(null).reverse().map(t => t.id), made = new Set(L.playoffs.po.series.filter(x => x.r === 1).flatMap(x => [x.hi, x.lo])), out = ups.filter(t => !made.has(t)), top = []; while (top.length < 4) { const t = dice.weighted(out, x => top.includes(x) ? 0 : LOTTERY[out.indexOf(x)]); if (!top.includes(t)) top.push(t); }
    const first = [...top, ...out.filter(t => !top.includes(t)), ...ups.filter(t => made.has(t))]; d.slots = out.map((t, i) => ({ t, was: i + 1, now: first.indexOf(t) + 1 })); const pick = (t, r) => s.picks.find(k => k.y === d.season && k.r === r && k.from === t); d.order = [...first.map(t => pick(t, 1)), ...ups.map(t => pick(t, 2))].map((k, i) => ({ id: k.id, n: i + 1 })); d.at = 0; L.picks.settle(d.order);
  }
  get now() { const { d } = this, o = d.order && d.order[d.at]; return o ? { ...o, k: this.L.s.picks.find(k => k.id === o.id) } : null; }
  get done() { return !!this.d.order && this.d.at >= this.d.order.length; }
  // --------------------------------------------------------------- the picks
  // how much club t wants him. Clubs believe much of what the user's scouts first believe, so a man can be overrated by everybody, and each club sees something slightly different
  rate(p, t) { const { L } = this, eye = ((p.id * 7919 + t * 104729) % 1000 / 1000 - .5) * 5, need = L.roster(t).filter(q => q.pos === p.pos && q.ovr > 76).length; const [a, b] = (p.fog || [0, 0]).map(x => x * L.staff.blur(t)); return (p.ovr + a * .6) * .33 + (p.pot + b * .8) * .67 + eye - need * .7; }
  choose() { const o = this.now, t = o.k.own; return this.take(this.prospects().reduce((a, b) => this.rate(b, t) > this.rate(a, t) ? b : a)); }
  take(p) {
    const { L, d } = this, { s } = L, o = this.now, t = o.k.own, y = d.season, first = o.n <= s.teams.length, pay = first ? rookieScale(o.n, s.cap) : [0, 1].map(i => minimum(i, s.cap)); o.k.used = true; p.exp = 0; p.draft = { y, n: o.n, t }; p.con = { from: y, y: pay, opt: first ? 'team' : null, optAt: first ? 2 : 1, rookie: first, kind: first ? 'rookie' : 'min' }; p.fog = null; p.bird = 0; L.move(p, t); d.log.push({ n: o.n, t, id: p.id, via: o.k.from }); d.at++;
    if (o.n <= 5 || t === s.user) L.news(t === s.user ? 'mine' : 'draft', phrase('With pick {n} the {team} take {name}.', { n: o.n, team: L.clubs[t].nick, name: `${p.first} ${p.name}` }), [t], [p.id], 85); s.offers = s.offers.filter(x => L.trades.valid(x.deal)); if (!this.done) L.trades.clock(); return p;
  }
  // everything up to the user's next pick, or to the end
  run(all) { while (!this.done && (all || this.now.k.own !== this.L.boss)) this.choose(); return !this.done; }
  // whoever wasn't taken becomes a free agent
  close() { for (const p of this.prospects()) { p.tid = -1; p.exp = 0; p.fog = null; p.con = null; } const { s } = this.L; for (const k of s.picks) if (k.y === this.d.season) k.used = true; }
}
