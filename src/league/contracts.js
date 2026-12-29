// Contracts and the salary cap: what each club is paying, and what the rules let it pay.
// A contract is { from, y: [salary by season], opt: 'team' | 'player' | null, optAt, rookie, kind }.
// from is the season it starts; opt says who may end it early and optAt which season is the first they may refuse (a rookie's last two).
import { ROSTER, limits, minimum, maximum, taxBill } from './rules.js';
import { clamp } from '../math.js';
import { english, phrase, tr } from '../i18n.js';
export const until = c => c.from + c.y.length - 1; // the last season of a contract
export class Contracts {
  constructor(L) { this.L = L; }
  get lines() { return limits(this.L.s.cap); }
  // --------------------------------------------------------------- what is owed
  salary(p, season = this.L.s.season) { return p.con ? p.con.y[season - p.con.from] ?? 0 : 0; }
  left(p) { return p.con ? until(p.con) - Math.max(this.L.s.season, p.con.from) + 1 : 0; } // seasons still to run
  dead(t, season = this.L.s.season) { return this.L.s.teams[t].dead.reduce((a, d) => a + (d.y[season - d.from] ?? 0), 0); }
  // the salaries he is certain to get from a season on: a team option not taken up yet costs nothing
  sure(p, from) { const c = p.con, i = from - c.from; return c.y.slice(i, c.opt === 'team' && c.optAt > i ? c.optAt : undefined); }
  // what counts against the tax and the aprons
  payroll(t, season) { return this.L.roster(t).reduce((a, p) => a + this.salary(p, season), 0) + this.dead(t, season); }
  // In the summer a club's own free agents go on counting against the cap until they sign or are let go, and so do empty places on the roster.
  hold(p) { const { s } = this.L, was = p.last || 0, max = maximum(p.exp, s.cap), avg = this.lines.average, k = p.rfa ? 2.5 : p.bird >= 3 ? was > avg ? 1.5 : 1.9 : p.bird === 2 ? 1.3 : 1.2; return was <= minimum(p.exp, s.cap) * 1.15 ? minimum(2, s.cap) : Math.round(Math.min(max, was * k)); }
  holds(t) { return this.L.people.all.filter(p => p.tid === -1 && p.rights === t); }
  figure(t) { const { s } = this.L, held = s.phase === 'fa' ? this.holds(t) : [], n = this.L.roster(t).length + held.length; return this.payroll(t) + held.reduce((a, p) => a + this.hold(p), 0) + Math.max(0, 12 - n) * minimum(0, s.cap); }
  room(t) { return this.lines.cap - this.figure(t); }
  tax(t) { return taxBill(this.payroll(t), this.L.s.cap); }
  // the line this club may not cross for the rest of the season, because of how it signed or traded for somebody
  ceiling(t) { const h = this.L.s.teams[t].hard; return h ? this.lines[h] : Infinity; }
  // what a club with fewer than the least number of men must keep back to fill its places
  keep(t, n = this.L.s.teams[t].men.length + 1) { return Math.max(0, ROSTER.min - n) * minimum(2, this.L.s.cap); }
  status(t) { const p = this.payroll(t), l = this.lines; return p > l.apron2 ? [tr('Over the second apron'), 'bad'] : p > l.apron1 ? [tr('Over the first apron'), 'bad'] : p > l.tax ? [tr('Paying luxury tax'), 'warn'] : this.figure(t) > l.cap ? [tr('Over the cap'), 'mid'] : [tr('Under the cap'), 'good']; }
  // --------------------------------------------------------------- ways to sign a man: [{ how, name, max, years, raise, hard }], cheapest first
  ways(t, p) {
    const { s } = this.L, l = this.lines, team = s.teams[t], used = team.used, top = maximum(p.exp, s.cap), pay = this.payroll(t), least = this.least(p), own = p.rights === t, out = [];
    out.push({ how: 'min', name: english('Minimum contract'), max: least, years: 2, raise: .05 });
    if (own) { const was = p.last || 0; out.push({ how: 'bird', name: p.bird >= 3 ? english('Bird rights') : p.bird === 2 ? english('Early Bird rights') : english('Non-Bird rights'), max: Math.max(least, Math.round(Math.min(top, p.bird >= 3 ? top : p.bird === 2 ? Math.max(was * 1.75, l.average * 1.05) : was * 1.2))), years: p.bird >= 3 ? 5 : 4, raise: p.bird >= 2 ? .08 : .05 }); }
    const room = this.room(t) + (own && s.phase === 'fa' ? this.hold(p) : 0); if (room > least) out.push({ how: 'space', name: english('Cap space'), max: Math.min(top, room), years: 4, raise: .05 });
    else if (team.usedSpace) out.push({ how: 'room', name: english('Room exception'), max: l.room - (used.room || 0), years: 3, raise: .05 });
    else { if (pay < l.apron1 && !used.tmle) { out.push({ how: 'bae', name: english('Bi-annual exception'), max: used.bae ? 0 : l.bae, years: 2, raise: .05, hard: 'apron1' }, { how: 'mle', name: english('Mid-level exception'), max: l.mle - (used.mle || 0), years: 4, raise: .05, hard: 'apron1' }); } if (pay < l.apron2 && !used.mle && !used.bae) out.push({ how: 'tmle', name: english('Taxpayer mid-level'), max: l.tmle - (used.tmle || 0), years: 2, raise: .05, hard: 'apron2' }); }
    return out.filter(w => w.how === 'min' || w.max > least).map(w => ({ ...w, max: Math.min(top, w.max) }));
  }
  // The least a man with his experience may be paid this season; in mid-season only for the days that are left.
  least(p) { const { s } = this.L, m = minimum(p.exp, s.cap); return s.phase === 'reg' ? Math.round(m * clamp((174 - s.day) / 174, .05, 1)) : m; }
  // the way to pay this much for this long, or why there is none, as a line to save
  how(t, p, pay, years) {
    const { s } = this.L, l = this.lines, ways = this.ways(t, p), least = this.least(p); if (pay < least) return { why: phrase('That is below the minimum salary.') }; if (pay > maximum(p.exp, s.cap)) return { why: phrase('That is over the most he may be paid.') };
    const order = ['min', 'bird', 'space', 'room', 'tmle', 'bae', 'mle'], fits = ways.filter(w => pay <= w.max + 1 && years <= w.years).sort((a, b) => order.indexOf(a.how) - order.indexOf(b.how)); if (!fits.length) return { why: ways.some(w => pay <= w.max + 1) ? phrase('The rules do not allow that many years at that price.') : phrase('You have neither the cap space nor an exception for that.') };
    // a club with too few men to go on may always sign one for the minimum
    const after = this.payroll(t) + pay, short = this.L.roster(t).length < ROSTER.min - 1, ok = fits.find(w => short && w.how === 'min' || after <= (w.hard ? Math.min(l[w.hard], this.ceiling(t)) : this.ceiling(t))); return ok ? { way: ok } : { why: phrase('That would take you over an apron you may not cross this season.') };
  }
  // salaries year by year
  spread(pay, years, raise) { return Array.from({ length: years }, (_, i) => Math.round(pay * (1 + raise * i))); }
  // put him under contract. deal: { pay, years, opt }
  sign(p, t, { pay, years, opt = null }, way) {
    const { s } = this.L, team = s.teams[t], back = p.rights === t || p.lastTid === t && s.phase === 'fa'; p.con = { from: s.season, y: this.spread(pay, years, way.raise), opt: years > 1 ? opt : null, optAt: years - 1, kind: way.how }; if (!back) p.bird = 0; if (['mle', 'tmle', 'room', 'bae'].includes(way.how)) team.used[way.how] = (team.used[way.how] || 0) + pay; if (way.how === 'space') team.usedSpace = true;
    if (way.hard && team.hard !== 'apron1') team.hard = way.hard; p.rights = null; p.rfa = false; p.asked = false; p.cold = 0; p.signed = { season: s.season, day: s.phase === 'reg' ? s.day : 0, phase: s.phase }; this.L.move(p, t);
  }
  // what a man is owed if he is let go today: the season it begins in, and the salaries. After the draft the season that has just ended is paid for
  owes(p) { const { s } = this.L, from = Math.max(s.season + (s.phase === 'opts' ? 1 : 0), p.con.from); return { from, y: this.sure(p, from) }; }
  // Let a man go. stretch: pay what is left over twice the years plus one.
  waive(p, stretch) {
    const L = this.L, { s } = L, t = p.tid, { from: yr, y: rest } = this.owes(p), out = L.market.claim(p); let owed = 0;
    if (!out && rest.length) { let y = rest; if (stretch) { const now = s.phase === 'reg' || s.phase === 'post' ? [rest[0]] : [], sum = rest.slice(now.length).reduce((a, b) => a + b, 0), n = (rest.length - now.length) * 2 + 1; if (sum) y = [...now, ...Array(n).fill(Math.round(sum / n))]; } owed = y.reduce((a, b) => a + b, 0); s.teams[t].dead.push({ id: p.id, name: `${p.first} ${p.name}`, from: yr, y }); }
    p.last = this.salary(p); if (out) { p.bird = 0; L.move(p, out.id); } else { p.con = null; p.rights = null; p.rfa = false; p.bird = 0; L.move(p, -1); } L.news('waive', out ? phrase('{team} waive {name}. The {other} claim him and his contract.', { team: L.clubs[t].nick, name: `${p.first} ${p.name}`, other: L.clubs[out.id].nick }) : phrase('{team} waive {name}.', { team: L.clubs[t].nick, name: `${p.first} ${p.name}` }), [t], [p.id]); return { claimed: out, owed };
  }
}
