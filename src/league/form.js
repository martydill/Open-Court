import { WOMEN } from '../mode.js';
// The players of the week and of the month in each conference, the rookies and the coaches of the month.
import { TEAMS } from '../game/league.js';
import { worth } from './books.js';
import { called } from './staff.js';
import { DAYS, opening } from './rules.js';
import { english, phrase } from '../i18n.js';
const DAY = 864e5, month = (season, d) => new Date(opening(season) + d * DAY).getUTCMonth(), NAMES = { 10: english('October and November'), 11: english('December'), 0: english('January'), 1: english('February'), 3: english('March and April') };
export class Form {
  constructor(L) { this.L = L; this.boxes = new WeakMap(); } // boxes: this month's box scores by game, so that they needn't be read back from text
  get kept() { return this.L.s.form ||= { weeks: [], months: [] }; }
  // October is too short to stand alone and goes with November, and April with March
  night(d) { const { s } = this.L; if (d % 7 === 6) this.week(d); const m = month(s.season, d); const over = d === DAYS - 1 ? 3 : m !== month(s.season, d + 1) && m !== 9 && m !== 2 ? m : null; if (over != null) { this.month(d, NAMES[over]); this.boxes = new WeakMap(); } }
  // What everybody and every club did from one day to another: men by id with { gp, n: what it was worth, pts, reb, ast }, clubs with { w, l }.
  // Null when some of the box scores are gone, as they are in a league saved before they were all kept
  span(from, to) {
    const { L } = this, men = new Map(), clubs = TEAMS.map(() => ({ w: 0, l: 0 })); for (let d = from; d <= to; d++) for (const g of L.on(d)) { if (g.hs == null || g.off) continue; const box = this.boxes.get(g) || L.stats.box(g); if (!box) return null; clubs[g.hs > g.as ? g.h : g.a].w++; clubs[g.hs > g.as ? g.a : g.h].l++; for (const q of box.flat()) { if (!men.has(q.id)) men.set(q.id, { id: q.id, gp: 0, n: 0, pts: 0, reb: 0, ast: 0 }); const x = men.get(q.id); x.gp++; x.n += worth(q); for (const k of ['pts', 'reb', 'ast']) x[k] += q[k]; } } return { men, clubs };
  }
  // The best man of a conference: his numbers first, then what his club won. okay: who may have it
  best(z, c, okay = () => true) { const { L } = this; let top = null, most = -1e9; for (const x of z.men.values()) { const p = L.people.get(x.id); if (!p || p.tid < 0 || L.clubs[p.tid].conf !== c || !okay(p)) continue; const { w, l } = z.clubs[p.tid], v = x.n / x.gp + w / (w + l || 1) * 9; if (x.gp < Math.max(2, (w + l) * .7) || v <= most) continue; most = v; top = { id: p.id, t: p.tid, gp: x.gp, pts: +(x.pts / x.gp).toFixed(1), reb: +(x.reb / x.gp).toFixed(1), ast: +(x.ast / x.gp).toFixed(1), w, l }; } return top; }
  // men: one from each conference, or null. what: the line for one of them and for two; month: which, if it says so
  tell(men, what, weight, month) { const { L } = this, { s } = L, l = men.filter(Boolean); if (!l.length) return; const name = x => { const p = L.people.get(x.id); return `${p.first} ${p.name}`; }; L.news('award', phrase(what, { names: l.map(name), n: l.length, ...(month ? { month: phrase(month) } : {}) }), l.map(x => x.t).sort((a, b) => (b === s.user) - (a === s.user)), l.map(x => x.id), weight); }
  week(d) { const z = this.span(d - 6, d); if (!z) return; const p = [0, 1].map(c => this.best(z, c)); if (!p[0] && !p[1]) return; this.kept.weeks.push({ d, p }); for (const x of p) if (x) this.count(x.id, 'week'); this.tell(p, { one: '{names} is the player of the week.', other: english('{names} are the players of the week.') }, 40); }
  month(d, name) {
    const { L } = this; let from = d; while (from > 0 && (name === NAMES[10] || month(L.s.season, from - 1) === month(L.s.season, d) || name === NAMES[3] && month(L.s.season, from - 1) >= 2 && month(L.s.season, from - 1) < 9)) from--; const z = this.span(from, d); if (!z) return; const p = [0, 1].map(c => this.best(z, c)), r = [0, 1].map(c => this.best(z, c, q => q.exp === 0)), boss = [0, 1].map(c => this.coach(z, c));
    this.kept.months.push({ d, name, p, r, c: boss }); for (const x of p) if (x) this.count(x.id, 'month'); for (const x of r) if (x) this.count(x.id, 'rookie'); this.tell(p, { one: '{names} is the player of the month for {month}.', other: english('{names} are the players of the month for {month}.') }, 74, name); this.tell(r, { one: '{names} is the rookie of the month for {month}.', other: english('{names} are the rookies of the month for {month}.') }, 60, name);
  }
  // whoever's club did best, measured against what was expected of it
  coach(z, c) { const { L } = this, t = L.clubs.filter(x => x.conf === c).map(x => x.id).sort((a, b) => { const v = i => { const { w, l } = z.clubs[i]; return w / (w + l || 1) - L.s.teams[i].hope / (WOMEN ? 44 : 82) * .55; }; return v(b) - v(a); })[0], p = L.staff.at(t, 'coach'), { w, l } = z.clubs[t]; return p ? { id: p.id, name: called(p), t, w, l } : null; }
  // how often he has had each, over his career. These are too many to list among his honours one by one
  count(id, what) { const p = this.L.people.get(id), n = p.named ||= { week: 0, month: 0, rookie: 0 }; n[what]++; }
}
