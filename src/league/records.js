// The best there has been: single games, seasons and careers, for the whole league and for each club.
import { pct, per } from './books.js';
import { shooting, CLUB } from './stats.js';
import { seasonName } from './rules.js';
// what a man can hold a record in. A night: one game's line. A year: an average or a share
export const NIGHT = { pts: 'Points', reb: 'Rebounds', ast: 'Assists', stl: 'Steals', blk: 'Blocks', tpm: 'Threes made', fgm: 'Field goals made', ftm: 'Free throws made' };
export const YEAR = { pts: 'Points a game', reb: 'Rebounds a game', ast: 'Assists a game', stl: 'Steals a game', blk: 'Blocks a game', tpm: 'Threes a game', fg: 'Field goal %', tp: 'Three-point %', ft: 'Free throw %', ts: 'True shooting %', per: 'Efficiency rating' };
export const CAREER = { pts: 'Points', reb: 'Rebounds', ast: 'Assists', stl: 'Steals', blk: 'Blocks', tpm: 'Threes made', gp: 'Games' };
// and a club. low: the smallest number is the record
export const TEAM = { pts: { name: 'Most points' }, few: { name: 'Fewest points', low: true }, by: { name: 'Biggest win' }, tpm: { name: 'Most threes made' } };
export const TEAMYEAR = { w: { name: 'Most wins' }, run: { name: 'Longest winning run' }, off: { name: 'Best offense' }, def: { name: 'Best defense', low: true } };
export const SHARES = ['fg', 'tp', 'ft', 'ts'], ENOUGH = 58; // ENOUGH: games in a season for its averages to count
const RATE = { fg: ['fgm', 'fga', 5], tp: ['tpm', 'tpa', 2.4], ft: ['ftm', 'fta', 1.8] }, KEEP = 10, book = () => ({ night: {}, post: {}, year: {}, team: {}, teamPost: {}, teamYear: {} });
// How the lists look in the saved league. since: the first season in which every game was looked at. all: ten deep for the league; clubs: the record alone for each club.
// An entry is { v, t, o, y, d } and for a man { id, name }: how much, for whom, against whom, in which season and on which day of it
export const empty = since => ({ since, all: book(), clubs: Array.from({ length: 30 }, book) });
export class Records {
  constructor(L) { this.L = L; }
  // A league saved before records were kept: the seasons of the men still playing are known, and their best nights, though not when those were.
  start() { const { L } = this, { s } = L; s.records = empty(s.season); for (const p of L.people.all) { for (const h of p.hist) if (!h.po && h.gp >= ENOUGH) this.season(p, h, h.y, h.t, true); for (const k in p.hi || {}) if (NIGHT[k] && p.hi[k]) this.into(s.records.all.night, k, { v: p.hi[k], id: p.id, name: `${p.first} ${p.name}`, t: null, o: null, y: null, d: null }, KEEP); } }
  // puts it where it belongs in a list. Whoever did it first stays ahead. Returns the record it broke, if it broke one
  into(lists, k, e, most, low = false) { const l = lists[k] ||= [], better = x => low ? e.v < x.v : e.v > x.v, i = l.findIndex(better), at = i < 0 ? l.length : i; if (at >= most) return null; const old = at === 0 ? l[0] : null; l.splice(at, 0, e); if (l.length > most) l.length = most; return old || null; }
  // to the league's list and the club's. say: how the news puts it, given the entry
  enter(kind, k, e, low, say) {
    const { L } = this, { s } = L, R = s.records, last = R.all[kind][k]?.[KEEP - 1], own = e.t != null && R.clubs[e.t][kind][k]?.[0], beats = x => low ? e.v < x.v : e.v > x.v; if (last && !beats(last) && (e.t == null || own && !beats(own))) return;
    const was = this.into(R.all[kind], k, e, KEEP, low), mine = e.t != null ? this.into(R.clubs[e.t][kind], k, e, 1, low) : null; if (!say || s.season <= R.since) return; // in the first season everything is a record
    if (was) L.news(e.t === s.user ? 'mine' : 'night', `${say(e)}, a league record. ${this.before(was, e)}`, [e.t], e.id != null ? [e.id] : [], 97); else if (mine && e.t === s.user) L.news('mine', `${say(e)}, a club record. ${this.before(mine, e)}`, [e.t], e.id != null ? [e.id] : [], 90);
  }
  before(x, { v, id }) { const digits = Number.isInteger(v) && Number.isInteger(x.v) ? 0 : 1, n = v < 1 ? (x.v * 100).toFixed(1) + '%' : x.v.toFixed(digits); return `The old one was ${n}${!x.name ? '' : x.id === id ? ', his own' : `, by ${x.name}`}${x.y != null ? ` in ${seasonName(x.y)}` : ''}.`; }
  // --------------------------------------------------------------- after a game
  night(g, r) {
    const { L } = this, { s } = L, post = !!g.po, kind = post ? 'post' : 'night', where = { y: s.season, d: g.d }, when = post ? ' in a playoff game' : '';
    r.box.forEach((l, i) => { const t = i ? g.a : g.h, o = i ? g.h : g.a, vs = ` against the ${L.clubs[o].nick}`; for (const q of l) for (const k in NIGHT) if (q[k] > 1) this.enter(kind, k, { v: q[k], id: q.id, name: this.name(q.id), t, o, ...where }, false, e => `${e.name} ${/made$/.test(NIGHT[k]) ? 'makes' : 'has'} ${e.v} ${NIGHT[k].toLowerCase().replace(' made', '')}${when}${vs}`);
      const c = post ? 'teamPost' : 'team', say = what => e => `The ${L.clubs[t].nick} ${what(e.v)}${when}${vs}`, pts = r.score[i], by = pts - r.score[1 - i], e = v => ({ v, t, o, ...where }); this.enter(c, 'pts', e(pts), false, say(v => `score ${v}`)); this.enter(c, 'few', e(pts), true, null); if (by > 0) this.enter(c, 'by', e(by), false, say(v => `win by ${v}`)); this.enter(c, 'tpm', e(l.reduce((a, q) => a + q.tpm, 0)), false, say(v => `make ${v} threes`)); });
  }
  name(id) { const p = this.L.people.get(id); return `${p.first} ${p.name}`; }
  // --------------------------------------------------------------- after 82 games
  year() {
    const { L } = this, { s } = L; const men = L.people.all.filter(p => p.tid >= 0 && p.st && p.st.gp >= ENOUGH); for (const k in YEAR) for (const [, p] of men.map(p => [this.figure(p.st, k) || 0, p]).sort((a, b) => b[0] - a[0])) this.season(p, p.st, s.season, p.tid, false, [k]); // the best first, so that only he makes the news
    for (const t of s.teams) { const e = v => ({ v, t: t.id, o: null, y: s.season, d: null }), nick = L.clubs[t.id].nick; this.enter('teamYear', 'w', e(t.w), false, x => `The ${nick} finish with ${x.v} wins`); if (t.long > 1) this.enter('teamYear', 'run', e(t.long), false, x => `The ${nick} won ${x.v} in a row this season`); if (t.tot && t.tot.gp === t.w + t.l) for (const k of ['off', 'def']) this.enter('teamYear', k, e(L.stats.club(t.id, k)), TEAMYEAR[k].low, x => `The ${nick} ${k === 'off' ? 'score' : 'allow'} ${x.v.toFixed(1)} points per 100 possessions`); }
  }
  // one man's season. quiet: it is old news
  season(p, q, y, t, quiet = false, keys = Object.keys(YEAR)) { for (const k of keys) { const v = this.figure(q, k); if (v) this.enter('year', k, { v, id: p.id, name: `${p.first} ${p.name}`, t: t >= 0 ? t : null, o: null, y, d: null }, false, quiet ? null : e => `${e.name} finishes the season with ${SHARES.includes(k) ? `${(v * 100).toFixed(1)}% ${{ fg: 'from the field', tp: 'from three', ft: 'at the line', ts: 'true shooting' }[k]}` : k === 'per' ? `an efficiency rating of ${v.toFixed(1)}` : `${v.toFixed(1)} ${YEAR[k].toLowerCase()}`}`); } }
  // a share only counts for somebody who has tried often enough
  figure(q, k) { const r = RATE[k]; return r ? q[r[1]] >= r[2] * q.gp ? pct(q[r[0]], q[r[1]]) : 0 : k === 'ts' ? q.fga >= RATE.fg[2] * q.gp ? shooting(q).ts : 0 : k === 'per' ? q.min >= 20 * q.gp ? q.per ?? this.L.stats.rating(q, false) : 0 : per(q, k); }
  // --------------------------------------------------------------- careers, of the men still playing and the greats who have retired
  careers(k, n = 10) { const { L } = this; return [...L.people.all.filter(p => p.tid > -2).map(p => ({ v: L.books.career(p)[k], id: p.id, name: `${p.first} ${p.name}`, t: p.tid >= 0 ? p.tid : p.lastTid })), ...L.s.legends.map(x => ({ v: x[k] || 0, name: x.name, t: x.t, gone: true }))].filter(x => x.v > 0).sort((a, b) => b.v - a.v).slice(0, n); }
  // whether a man who retires with these totals is among the first ten in anything
  lasting(p, c) { return Object.keys(CAREER).some(k => { let n = 0; for (const q of this.L.people.all) if (q !== p && this.L.books.career(q)[k] >= c[k] && ++n > 9) return false; return this.L.s.legends.filter(x => (x[k] || 0) >= c[k]).length + n < 10; }); }
  // the league records he holds, in words
  held(id) { const { all } = this.L.s.records, first = l => l && l[0] && l[0].id === id, out = []; for (const [kind, names, how] of [['night', NIGHT, ' in a game'], ['post', NIGHT, ' in a playoff game'], ['year', YEAR, ' over a season']]) for (const k in names) if (first(all[kind][k])) out.push(names[k].toLowerCase() + how); return out; }
}
