// How men get better and worse while the season goes on: a little every four weeks, from their age and promise, the minutes they play, who teaches them and how hard they work.
// What is left of the year's change comes in the summer (People.grow). Together they make one year, so a league's men are as good as if it all came at once.
// In a player: base, how good he was when the season began; mk, his minutes when progress was last counted; due, the part of a point he has earned and not yet been given.
import { PEAK, FADE, FOCUS, BODY, CRAFT, KEYS, bump, settle } from './people.js';
import { trait, STRONG } from './locker.js';
import { rate, RATINGS } from '../game/league.js';
import { clamp } from '../math.js';
import { phrase, small, tr } from '../i18n.js';
export const WEEKS = 28, TIMES = 6, YOUNG = 26; // days between one count and the next, and how many there are in a season
const SHARE = .6, AGING = .45, NORM = .05, STEP = .75; // how much of a young man's year, and of an older one's, comes during the season; NORM: what mentors give the league all told, taken off everybody young; STEP: how much of a point has to be due before it shows
export class Training {
  constructor(L) { this.L = L; }
  // the leader who plays about where he does and takes him under his wing, and how much that helps, or null
  mentor(p) { const { L } = this; if (p.tid < 0 || L.people.age(p) > 24) return null; let best = null; for (const q of L.roster(p.tid)) { const k = trait(q, 'lead'); if (q === p || k < STRONG || L.people.age(q) < 28 || Math.abs(q.pos - p.pos) > 1) continue; const n = .05 + k * .15; if (!best || n > best.n) best = { q, n }; } return best; }
  // how fast he gets better beside another man of his age: 1 is usual
  pace(p) { const m = this.mentor(p); return clamp(1 + (p.tid >= 0 ? this.L.staff.teach(p.tid) : 0) + trait(p, 'work') * .3 + (m ? m.n : 0) - (this.L.people.age(p) < 25 ? NORM : 0), .5, 1.7); }
  // points a year brings a man of his age, before luck. share: how much he plays, 0 to 1
  year(p, share) { const age = this.L.people.age(p); if (age <= YOUNG) return Math.max(0, p.pot - p.ovr) * (PEAK.find(([a]) => a >= age) || PEAK[PEAK.length - 1])[1] * (.7 + share * .7) * this.pace(p); const d = FADE[Math.min(39, age)] ?? 0; return d < 0 ? d * (1 - trait(p, 'work') * .25) : d; }
  // the part of that left for the summer. A young man who has closed some of the gap already has less of it to close
  summer(p, share) { const y = this.year(p, share); return y * (this.L.people.age(p) <= YOUNG ? (1 - SHARE) * 1.2 : 1 - AGING); }
  // --------------------------------------------------------------- four weeks have gone by
  month() {
    const { L } = this, { s, dice } = L, mine = []; for (const p of L.people.all) {
      if (p.tid < -1) continue; p.base ??= p.ovr; const min = p.st ? p.st.min : 0, share = clamp((min - (p.mk ?? min * (1 - WEEKS / Math.max(WEEKS, s.day)))) * TIMES / 2600, 0, 1); p.mk = Math.round(min); const young = L.people.age(p) <= YOUNG; const hard = clamp((101 - p.ovr) / 16, .25, 1); let d = this.year(p, share) * (young ? SHARE : AGING) / TIMES; if (d > 0) d *= hard; d += dice.norm() * .33 * hard; if (L.career.is(p)) d = Math.min(0, d); if (p.inj && p.inj.days > 10) d = Math.min(0, d); // hard: the last few points are the hardest, and luck counts for less there both ways
      p.due = +((p.due || 0) + d).toFixed(2); if (Math.abs(p.due) < STEP) continue; const k = Math.sign(p.due), was = p.ovr, a = { ...p.a }; p.due = +(p.due - k).toFixed(2); this.step(p, k); if (p.ovr === was) continue; if (p.tid >= 0) L.rotation.dirty(p.tid);
      if (p.tid === s.user && (L.boss >= 0 || L.career.is(p))) mine.push([p, p.ovr - was, a]); else if (p.tid >= 0 && young && p.ovr >= 78 && p.ovr - (p.base ?? p.ovr) === 3 && k > 0) L.news('grow', phrase('{name} of the {team} is having a breakout season.', { name: `${p.first} ${p.name}`, team: L.clubs[p.tid].nick }), [p.tid], [p.id], 75);
    } L.ranks = null; for (const [p, d, a] of mine.sort((x, y) => y[1] - x[1])) { const skills = this.moved(p, a, d), v = { name: `${p.first} ${p.name}`, n: p.ovr, was: p.ovr - d, skills }; L.news('mine', d > 0 ? skills.length ? phrase('{name} is getting better: {n} overall now, up from {was}, mostly in {skills}.', v) : phrase('{name} is getting better: {n} overall now, up from {was}.', v) : skills.length ? phrase('{name} is slipping: {n} overall now, down from {was}, mostly in {skills}.', v) : phrase('{name} is slipping: {n} overall now, down from {was}.', v), [s.user], [p.id], 60); }
  }
  // which of his ratings moved most
  moved(p, a, d) { return RATINGS.filter(([k]) => k !== 'spd').map(([k, n]) => [(p.a[k] - a[k]) * d, n]).filter(x => x[0] > 0).sort((x, y) => y[0] - x[0]).slice(0, 2).map(x => small(phrase(x[1]))); }
  // One point of overall up or down, made of single points in what he works on, or in what age takes first
  step(p, k) {
    const { dice } = this.L, old = this.L.people.age(p) > 28, on = FOCUS[p.focus][1], want = p.ovr + k, weight = q => q === 'dunk' && p.a.dunk === 25 ? 0 : k > 0 ? on.includes(q) ? 4 : old && BODY.includes(q) ? .3 : 1 : old ? BODY.includes(q) ? 3 : CRAFT.includes(q) ? .4 : 1 : on.includes(q) ? .5 : 1; for (let i = 0; i < 90 && (want - rate(p)) * k > 0; i++) bump(p, dice.weighted(KEYS, weight), k); settle(p); p.pot = Math.max(p.pot, p.ovr);
  }
  // a new season: everybody starts counting again
  fresh() { for (const p of this.L.people.all) if (p.tid > -2) { p.base = p.ovr; p.mk = 0; p.due = 0; } }
  since(p) { return p.ovr - (p.base ?? p.ovr); }
  // --------------------------------------------------------------- for the screens
  // the share of a full load he plays now
  share(p) { const n = p.st && p.tid >= 0 ? this.L.s.teams[p.tid].w + this.L.s.teams[p.tid].l : 0; return n > 4 ? clamp(p.st.min / n * 82 / 2600, 0, 1) : clamp(this.L.people.expects(p) * 82 / 2600, 0, 1); }
  outlook(p) { const n = this.year(p, this.share(p)); return n > 2.2 ? [tr('Rising fast'), 'good'] : n > .8 ? [tr('Improving'), 'good'] : n > -.7 ? [tr('Holding steady'), ''] : n > -2 ? [tr('Slipping'), 'warn'] : [tr('Fading fast'), 'bad']; }
  // what makes it go faster or slower than usual: [[text, above 0 when it helps]]
  why(p) {
    const { L } = this, l = [], young = L.people.age(p) <= YOUNG, w = trait(p, 'work'), m = this.mentor(p), t = p.tid >= 0 ? L.staff.teach(p.tid) : 0; if (p.inj && p.inj.days > 10) l.push([tr('Can’t train while he is hurt'), -1]); if (young) { const k = this.share(p); l.push(k > .72 ? [tr('Learns by playing a lot'), 1] : k < .35 ? [tr('Learns less for want of minutes'), -1] : [tr('Gets some minutes to learn from'), 0]); if (Math.abs(t) > .03) l.push(t > 0 ? [tr('Good teachers on the staff'), 1] : [tr('Poor teachers on the staff'), -1]); if (m) l.push([tr('{name} looks after him', { name: `${m.q.first} ${m.q.name}` }), 1]); }
    if (Math.abs(w) > .5) l.push(w > 0 ? [young ? tr('Works harder than most') : tr('Looks after himself'), 1] : [tr('Doesn’t work as hard as he might'), -1]); if (young && p.pot - p.ovr < 2) l.push([tr('Close to as good as he will be'), -1]); if (!young && L.people.age(p) > 29) l.push([tr('Age {n}', { n: L.people.age(p) }), -1]); return l;
  }
}
