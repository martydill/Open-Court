import { WOMEN } from '../mode.js';
// The record books: results, standings, season totals, leaders and awards.
import { blank, STATS } from './quick.js';
import { called } from './staff.js';
import { pack } from './stats.js';
import { english, phrase } from '../i18n.js';
export const record = () => ({ w: 0, l: 0, hw: 0, hl: 0, aw: 0, al: 0, cw: 0, cl: 0, dw: 0, dl: 0, pf: 0, pa: 0, run: 0, long: 0, ten: [], tot: null, ptot: null }); // long: the longest winning run; tot, ptot: see stats.js
const line = () => ({ gp: 0, gs: 0, ...blank(), cm: 0, cu: 0, cp: 0, cf: 0, cr: 0 }); // the last five are for stats.js
// how good a season or a night was, from a box-score line
export const worth = q => q.pts + q.reb * 1.05 + q.ast * 1.5 + q.stl * 2.4 + q.blk * 2 - q.tov * 1.4 - (q.fga - q.fgm) * .65 - (q.fta - q.ftm) * .45;
// the same season as a voter sees it: points first
const fame = q => q.pts * 1.45 + q.reb * .8 + q.ast * 1.1 + q.stl * 2 + q.blk * 1.8 - q.tov * 1.2 - (q.fga - q.fgm) * .6 - (q.fta - q.ftm) * .4;
export const per = (q, k) => q && q.gp ? q[k] / q.gp : 0;
const many = { pts: n => n ? phrase({ one: '{n} point', other: '{n} points' }, { n }) : phrase('no points'), reb: n => n ? phrase({ one: '{n} rebound', other: '{n} rebounds' }, { n }) : phrase('no rebounds'), ast: n => n ? phrase({ one: '{n} assist', other: '{n} assists' }, { n }) : phrase('no assists') };
export const pct = (m, a) => a ? m / a : 0;
// his honours by name: { 'All-Star': ['2030', '2031'] }
export function tally(acc) { const n = {}; for (const a of acc) { const m = a.match(/^(.*) (\d{4})$/), k = m ? m[1] : a; (n[k] ||= []).push(m ? m[2] : ''); } return n; }
// what each honour counts for with those who choose the Hall of Fame, and how much is enough. About two men a year get in
export const HONOURS = { 'MVP': 5, 'Finals MVP': 3, 'Defensive Player of the Year': 3, 'All-League first team': 2, 'All-League second team': 1.5, 'All-League third team': 1, 'All-Star': 1, 'Sixth Man of the Year': 1, 'All-Star Game MVP': .5, 'All-Defense first team': .75, 'All-Defense second team': .5, 'Champion': .5 }, HALL = 14;
// x: a finished career, { pts, reb, ast, acc }
export const greatness = x => x.acc.reduce((a, k) => a + (HONOURS[k.replace(/ \d{4}$/, '')] || 0), (x.pts + x.reb * 1.2 + x.ast * 1.5) / 6000);
export class Books {
  constructor(L) { this.L = L; }
  // g: the fixture; r: { score: [home, away], ot, quarters, box: [home, away] }
  enter(g, r) {
    if (g.off) { this.exhibition(g, r); return; } const { L } = this, { s } = L, post = !!g.po; Object.assign(g, { hs: r.score[0], as: r.score[1], ot: r.ot || 0 }); if (r.live) g.live = r.live; g.q = r.quarters; if (g.h === s.user || g.a === s.user || post) g.box = r.box; else { g.log = pack(r.box); L.form.boxes.set(g, r.box); } const won = g.hs > g.as;
    if (!post) for (const [t, o, w, home, f, a] of [[s.teams[g.h], g.a, won, true, g.hs, g.as], [s.teams[g.a], g.h, !won, false, g.as, g.hs]]) { const k = w ? 'w' : 'l', same = L.clubs[t.id].conf === L.clubs[o].conf; t[k]++; t[(home ? 'h' : 'a') + k]++; if (same) { t['c' + k]++; if (L.clubs[t.id].div === L.clubs[o].div) t['d' + k]++; } t.pf += f; t.pa += a; t.run = w ? Math.max(1, t.run + 1) : Math.min(-1, t.run - 1); t.long = Math.max(t.long || 0, t.run); L.staff.result(t.id, w); t.ten.push(w ? 1 : 0); if (t.ten.length > 10) t.ten.shift(); }
    const top = [null, null]; r.box.forEach((l, i) => l.forEach(q => { const p = L.people.get(q.id), into = p[post ? 'po' : 'st'] ||= line(); into.gp++; into.gs += q.gs; for (const k of STATS) into[k] += q[k]; if (!post) this.best(p, q, g, i); if (!top[i] || worth(q) > worth(top[i])) top[i] = q; L.medical.tire(p, q.min); })); g.top = top.map(q => q && { id: q.id, pts: q.pts, reb: q.reb, ast: q.ast }); L.stats.enter(g, r); L.charts.enter(g, r); L.records.night(g, r);
    if (!post && (g.h === s.user || g.a === s.user)) L.locker.night(r.box[g.h === s.user ? 0 : 1]);
    for (const t of [g.h, g.a]) { const team = s.teams[t], w = (t === g.h) === won; team.hype += ((w ? 76 : 26) + (L.star(t) - 85) * 2.2 - team.hype) * .035; }
  }
  // A game that is not one of the 82 or of the playoffs: preseason, and the final of the cup. The box score is kept and nothing else, but for what men do in preseason
  exhibition(g, r) {
    Object.assign(g, { hs: r.score[0], as: r.score[1], ot: r.ot || 0, q: r.quarters, log: pack(r.box) }); if (r.live) g.live = r.live; this.L.charts.keep(g, this.L.charts.shots(g, r)); g.top = r.box.map(l => { const q = l.reduce((a, b) => worth(b) > worth(a) ? b : a); return { id: q.id, pts: q.pts, reb: q.reb, ast: q.ast }; }); for (const q of r.box.flat()) { const p = this.L.people.get(q.id); this.L.medical.tire(p, q.min); if (g.pre) { const x = p.pre ||= { gp: 0, ...blank() }; x.gp++; for (const k of STATS) x[k] = +(x[k] + q[k]).toFixed(1); } }
  }
  // career highs, and nights worth telling everybody about
  best(p, q, g, i) { const { L } = this, old = p.hi && !('stl' in p.hi), hi = p.hi ||= { stl: 0, blk: 0, tpm: 0 }; for (const k of old ? ['pts', 'reb', 'ast'] : ['pts', 'reb', 'ast', 'stl', 'blk', 'tpm']) if (q[k] > (hi[k] || 0)) hi[k] = q[k]; const ten = ['pts', 'reb', 'ast', 'stl', 'blk'].filter(k => q[k] >= 10).length; if (ten >= 3) p.td = (p.td || 0) + 1; if (q.pts >= 50 || ten >= 4) L.news('night', phrase('{name} has {points}, {rebounds} and {assists} against the {team}.', { name: `${p.first} ${p.name}`, points: many.pts(q.pts), rebounds: many.reb(q.reb), assists: many.ast(q.ast), team: L.clubs[i ? g.h : g.a].nick }), [p.tid], [p.id], 80); }
  // --------------------------------------------------------------- standings
  // conf: 0, 1 or null for the whole league. Best first: wins, then record in the conference, then points
  table(conf) { return this.L.s.teams.filter(t => conf == null || this.L.clubs[t.id].conf === conf).sort((a, b) => pct(b.w, b.w + b.l) - pct(a.w, a.w + a.l) || b.w - a.w || pct(b.cw, b.cw + b.cl) - pct(a.cw, a.cw + a.cl) || (b.pf - b.pa) - (a.pf - a.pa) || a.id - b.id); }
  behind(top, t) { return ((top.w - t.w) + (t.l - top.l)) / 2; }
  // --------------------------------------------------------------- leaders. what: a stat, a percentage, or one of the figures in stats.js
  leaders(what, n = 10, post = false) {
    const { L } = this, S = p => p[post ? 'po' : 'st'], played = Math.max(...L.s.teams.map(t => t.w + t.l)), least = post ? 3 : Math.max(1, played * .6), deep = ['ts', 'efg', 'usg', 'astp', 'rebp', 'tos', 'net', 'per'].includes(what), shots = ['ts', 'efg'].includes(what), rate = { fg: ['fgm', 'fga', 5], tp: ['tpm', 'tpa', 2.4], ft: ['ftm', 'fta', 1.8] }[what];
    return L.people.all.filter(p => p.tid >= 0 && S(p) && S(p).gp >= least && (!rate || S(p)[rate[1]] >= rate[2] * S(p).gp) && (!deep || S(p).min >= 20 * S(p).gp && (!shots || S(p).fga >= 5 * S(p).gp))).map(p => ({ p, v: deep ? L.stats.figures(S(p), post)[what] : rate ? pct(S(p)[rate[0]], S(p)[rate[1]]) : per(S(p), what) })).filter(x => x.v != null).sort((a, b) => what === 'tos' ? a.v - b.v : b.v - a.v).slice(0, n);
  }
  // the Hall of Fame: retired men, the latest first and then the greatest
  hall() { return this.L.s.legends.map(x => ({ ...x, v: greatness(x) })).filter(x => x.v >= HALL).sort((a, b) => b.y - a.y || b.v - a.v); }
  // --------------------------------------------------------------- awards
  // enough: the share of his club's games a man must have played to be judged on his numbers alone
  value(p, enough = .8) { const q = p.st, t = this.L.s.teams[p.tid]; if (!q || !t) return -99; const n = t.w + t.l || 1; return fame(q) / Math.max(q.gp, 1) * Math.min(1, q.gp / Math.max(1, n * enough)) + (t.w / n) * 13 + (p.ovr - 80) * .8; }
  guard(p) { const q = p.st, t = this.L.s.teams[p.tid]; if (!q || !q.gp) return -99; const n = t.w + t.l || 1; return (p.a.def - 70) * .6 + (p.a.blk - 60) * .12 + per(q, 'stl') * 4 + per(q, 'blk') * 4.5 + per(q, 'reb') * .5 + (113 - t.pa / n) * .5 - (q.gp < n * .72 ? 30 : 0); }
  // teams of five by place: two guards, two forwards and a center, best first
  fives(score, n, pool) { const l = pool.slice().sort((a, b) => score(b) - score(a)), out = []; for (let i = 0; i < n; i++) { const need = { g: 2, f: 2, c: 1 }, five = []; for (const p of l) { const k = p.pos < 2 ? 'g' : p.pos < 4 ? 'f' : 'c'; if (need[k] && !out.flat().includes(p.id)) { need[k]--; five.push(p.id); } if (five.length === 5) break; } out.push(five); } return out; }
  allStars() { const { L } = this, { s } = L, out = []; for (const c of [0, 1]) { const pool = L.people.all.filter(p => p.tid >= 0 && L.clubs[p.tid].conf === c && p.st && p.st.gp > 15), good = p => this.value(p, .55), [first] = this.fives(good, 1, pool), rest = pool.filter(p => !first.includes(p.id)).sort((a, b) => good(b) - good(a)).slice(0, 7).map(p => p.id); out.push([...first, ...rest]); } s.stars = out; for (const id of out.flat()) L.people.get(id).acc.push(`${english('All-Star')} ${s.season + 1}`); L.news('award', phrase('The All-Star teams are named.'), [], out.flat(), 90); const mine = out.flat().filter(id => L.people.get(id).tid === s.user); if (mine.length) L.news('mine', phrase('{names} will play in the All-Star game.', { names: mine.map(id => L.people.get(id).name), n: mine.length }), [s.user], mine); }
  awards() {
    const { L } = this, { s } = L, pool = L.people.all.filter(p => p.tid >= 0 && p.st && p.st.gp > (WOMEN ? 22 : 41)), by = f => pool.slice().sort((a, b) => f(b) - f(a)), y = s.season + 1, give = (p, what) => { if (p) p.acc.push(`${what} ${y}`); return p ? p.id : null; }, last = p => p.hist.find(h => h.y === s.season - 1 && !h.po);
    // the best man of a good team, though voters tire of giving it to the same one
    const prize = p => { const t = s.teams[p.tid], had = p.acc.filter(a => /^MVP /.test(a) && +a.slice(4) > y - 4).length; return this.value(p) + t.w / (t.w + t.l || 1) * 16 - had * 2.5; };
    const better = p => { const h = last(p); return h && h.gp > 30 && p.exp > 1 ? worth(p.st) / p.st.gp - worth(h) / h.gp : -99; }, team = [...s.teams].sort((a, b) => (b.w - b.hope) - (a.w - a.hope))[0], sixth = pool.filter(p => p.st.gs < p.st.gp * .5), rook = pool.filter(p => p.exp === 0), A = {
      mvp: give(by(prize)[0], english('MVP')), dpoy: give(by(p => this.guard(p))[0], english('Defensive Player of the Year')), roy: give(rook.sort((a, b) => this.value(b) - this.value(a))[0], english('Rookie of the Year')), six: give(sixth.sort((a, b) => this.value(b) - this.value(a))[0], english('Sixth Man of the Year')), mip: give(by(better)[0] && better(by(better)[0]) > 0 ? by(better)[0] : null, english('Most Improved Player')), coach: team.id,
      nba: this.fives(p => this.value(p), 3, pool), def: this.fives(p => this.guard(p), 2, pool), rook: [0, 5].map(i => rook.slice(i, i + 5).map(p => p.id)), race: by(prize).slice(0, 5).map(p => p.id) };
    A.nba.forEach((l, i) => l.forEach(id => give(L.people.get(id), [english('All-League first team'), english('All-League second team'), english('All-League third team')][i]))); A.def.forEach((l, i) => l.forEach(id => give(L.people.get(id), [english('All-Defense first team'), english('All-Defense second team')][i]))); A.rook.forEach((l, i) => l.forEach(id => give(L.people.get(id), [english('All-Rookie first team'), english('All-Rookie second team')][i]))); const boss = L.staff.at(team.id, 'coach'); if (boss) boss.acc.push(`${english('Coach of the Year')} ${y}`); A.boss = boss ? { id: boss.id, name: called(boss), t: team.id } : null; s.awards = A; if (A.mvp) { const p = L.people.get(A.mvp); L.news('award', phrase('{name} of the {team} is the Most Valuable Player.', { name: `${p.first} ${p.name}`, team: L.clubs[p.tid].nick }), [p.tid], [p.id], 99); } return A;
  }
  // the year goes into everybody's career
  close() {
    const { L } = this, { s } = L; for (const post of [false, true]) L.stats.league(post); // the averages are worked out before anybody's numbers are put away
    for (const p of L.people.all) { for (const [k, po] of [['st', 0], ['po', 1]]) if (p[k] && p[k].gp) { const h = { y: s.season, t: p.tid >= 0 ? p.tid : p.lastTid ?? -1, o: p.ovr, ...(po ? { po: 1 } : {}) }, v = L.stats.rating(p[k], !!po); for (const q in p[k]) if (q !== 'z') h[q] = Math.round(p[k][q]); if (v != null) h.per = +v.toFixed(1); p.hist.push(h); } p.st = p.po = null; } L.stats.base = [null, null];
  }
  career(p, post = false) { const sum = line(); for (const h of p.hist) if (!!h.po === post) for (const k in sum) sum[k] += h[k] || 0; const now = p[post ? 'po' : 'st']; if (now) for (const k in sum) sum[k] += now[k]; return sum; }
}
