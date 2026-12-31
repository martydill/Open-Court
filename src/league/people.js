// The men themselves: making them, how they grow and fade, what they are worth and how they feel.
// A player is a roster entry the game on the floor understands (ratings a, look, form, ovr) with a career added to it:
// id, tid (club, or -1 for a free agent, -2 for a draft prospect), born, exp, pot (the best he will be), dur (how well his body holds up),
// con (contract, see contracts.js), bird (seasons with the club), inj, mor (morale 0-100), tir (tiredness 0-100), st and po (this season's totals), hist, acc.
import { TEAMS, NEUTRAL, newcomer, rate, regear, RATINGS } from '../game/league.js';
import { rosters } from '../game/rosters.js';
import { trait } from './locker.js';
import { clamp } from '../math.js';
import { english, tr } from '../i18n.js';
const NUMBERS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 17, 18, 19, 20, 21, 22, 23, 24, 25, 27, 28, 30, 31, 32, 33, 34, 35, 40, 41, 42, 43, 44, 45, 50, 51, 52, 55].map(String);
const known = () => [...TEAMS.flatMap(t => t.roster), ...rosters.free].map(p => p.first + ' ' + p.name); // the clubs' own men, who may not have joined the league yet when somebody is named
export const KEYS = RATINGS.map(r => r[0]), BODY = ['spd', 'jmp', 'end'], CRAFT = ['three', 'mid', 'ft', 'iq', 'han'], LOW = 25, HIGH = 99;
const SPD = .024; // metres a second in one point of speed
export const FOCUS = { balanced: [english('Balanced'), []], shooting: [english('Shooting'), ['three', 'mid', 'ft']], inside: [english('Finishing'), ['fin', 'jmp', 'dunk']], playmaking: [english('Playmaking'), ['han', 'iq']], defense: [english('Defense'), ['def', 'blk', 'reb']], body: [english('Conditioning'), ['end', 'spd', 'jmp']] };
export const bump = (p, k, n) => { p.a[k] = k === 'spd' ? +clamp(p.a.spd + n * SPD, 5.2, 7.05).toFixed(3) : clamp(Math.round(p.a[k] + n), LOW, HIGH); };
// shift every rating together until the overall comes out at `want`
export function tune(p, want) { for (let i = 0; i < 60; i++) { const d = Math.round(want) - rate(p); if (!d) break; for (const k of KEYS) if (k !== 'dunk' || p.a.dunk > LOW) bump(p, k, Math.sign(d)); } settle(p); }
export function settle(p) { p.ovr = rate(p); }
// by age: how much of what he still lacks a young man gains in a year, and the points an older one gains or loses
export const PEAK = [[19, .20], [20, .24], [21, .27], [22, .29], [23, .30], [24, .34], [25, .38], [26, .42]], FADE = { 27: .4, 28: .25, 29: 0, 30: -.4, 31: -.85, 32: -1.35, 33: -1.85, 34: -2.4, 35: -2.9, 36: -3.4, 37: -4, 38: -4.8, 39: -5.6 };
export class People {
  constructor(L) { this.L = L; }
  get all() { return Object.values(this.L.s.players); }
  get(id) { return this.L.s.players[id]; }
  age(p, season = this.L.s.season) { return season - p.born; }
  // --------------------------------------------------------------- making one
  adopt(p, more) { const s = this.L.s, id = s.nextId++, q = { ...p, a: { ...p.a }, id, key: 'L' + id, tid: -1, exp: 0, dur: Math.round(clamp(72 + this.L.dice.norm() * 13, 30, 99)), bird: 0, con: null, inj: null, mor: 65, tir: 0, focus: 'balanced', st: null, po: null, hist: [], acc: [], ...more }; s.players[id] = q; return q; }
  // slot: his position plus 5; ovr and pot: how good he is and may become
  create(pos, age, ovr, pot, more) {
    const { L } = this, names = new Set([...known(), ...this.all.map(p => p.first + ' ' + p.name)]), p = newcomer(() => L.dice.next(), 'new', pos + 5, 74, NEUTRAL, (f, n) => names.has(f + ' ' + n)); delete p.key; const q = this.adopt(p, { born: L.s.season - age, ...more }); tune(q, ovr); q.pot = Math.max(q.ovr, Math.round(pot)); return q;
  }
  // A number nobody at the club wears, and the club's colours on whatever he has on his arms and legs.
  suitUp(p, t) {
    const L = this.L, worn = new Set(L.roster(t).filter(q => q !== p).map(q => q.num)); if (worn.has(p.num)) p.num = L.dice.pick(NUMBERS.filter(n => !worn.has(n))); const { col } = L.clubs[t]; p.look = regear(p.look, p.gear || NEUTRAL, col); p.gear = col.slice();
  }
  // everybody in his club's colours, when the user has changed them since the league was last open
  redress() { for (const p of this.all) { const col = p.tid >= 0 && p.gear && this.L.clubs[p.tid].col; if (col && col.join() !== p.gear.join()) { p.look = regear(p.look, p.gear, col); p.gear = col.slice(); } } }
  // --------------------------------------------------------------- a year older
  // called once a summer, for what the season didn't bring (see training.js). share: how much of the season he played, 0 to 1. lean: points held back from (or given to) good men, so that
  // a rating means the same after many years
  grow(p, share = .4, lean = 0) {
    const { dice, training } = this.L, pace = training.pace(p), age = this.age(p), was = p.ovr, before = { ...p.a }, wobble = dice.norm(); let d;
    if (age <= 26) { p.pot = clamp(p.pot + dice.norm() * (age < 23 ? 2.2 : 1.2) + (share - .35) * 1.2 - Math.max(0, p.pot - 86) * .11, 45, 97); d = training.summer(p, share) + wobble * .65; } else { d = training.summer(p, share) + wobble * .6 + (age < 31 ? (p.pot - p.ovr) * .12 : 0); }
    d += p.due || 0; p.due = 0; d -= lean * clamp((p.ovr - 72) / 10, 0, 1); if (d > 0) d *= clamp((101 - p.ovr) / 16, .25, 1); // the last few points are the hardest
    const want = clamp(p.ovr + d, 40, 98); for (const k of KEYS) { if (k === 'dunk' && p.a.dunk === LOW) continue; let n = d + dice.norm() * 1.6; if (BODY.includes(k)) n -= Math.max(0, age - 28) * .35; if (CRAFT.includes(k)) n += age > 28 ? .6 : 0; if (FOCUS[p.focus][1].includes(k)) n += (age < 29 ? 2.2 : 1.1) * pace; bump(p, k, n); }
    settle(p); tune(p, want); if (age > 26) p.pot = Math.max(p.ovr, Math.round(p.pot - 1)); p.pot = Math.round(Math.max(p.pot, p.ovr)); p.was = { ovr: was, a: before }; return p.ovr - was;
  }
  // what a bad injury leaves behind: points of speed and jumping
  harm(p, n) { bump(p, 'spd', -n); bump(p, 'jmp', -n * 1.3); if (p.a.dunk > LOW) bump(p, 'dunk', -n); p.ovr = rate(p); p.pot = Math.max(p.ovr, Math.round(p.pot - n * .35)); }
  // nobody walks away from a year's pay
  retires(p) { if (this.L.career.is(p)) return false; const age = this.age(p), { dice } = this.L; if (p.tid >= 0 && p.con && this.L.contracts.left(p) > 1 && age < 40) return false; if (age < 32) return p.tid === -1 && p.ovr < 66 && dice.chance(age < 24 ? .1 : .4); return dice.chance(clamp((age - 33) * .09 + Math.max(0, age - 37) * .1 + (74 - p.ovr) * .05 + (p.tid === -1 ? .25 : 0), 0, .97)); }
  // --------------------------------------------------------------- how he feels about it
  // minutes a man of his quality expects
  expects(p) { return clamp((p.ovr - 71) * 2.35, 4, 34); }
  mood(p) {
    const { s } = this.L, t = s.teams[p.tid]; if (!t) return []; const n = t.w + t.l, l = [], st = p.st; if (n > 7) { const w = (t.w / n - .5) * 60 * (p.ovr >= 83 && t.w < t.l ? 1.7 : 1) * (1 + trait(p, 'win') * .4); // the best take losing hardest
      l.push([w > 5 ? tr('Winning') : w < -5 ? tr('Losing') : tr('Middling results'), w]); }
    if (st && st.gp > 4 && !p.inj) { const m = st.min / st.gp - this.expects(p); l.push([m < -4 ? tr('Wants more minutes') : m > 3 ? tr('Happy with his role') : tr('Role is about right'), clamp(m * 2.2, -38, 14) * (m < 0 ? 1 - trait(p, 'team') * .4 : 1)]); }
    if (p.con) { const pay = this.L.contracts.salary(p) - this.L.market.price(p); if (!p.con.rookie && !p.con.next) l.push([pay < -4000 ? tr('Feels underpaid') : tr('Paid fairly'), clamp(pay / 700, -14, 5) * (1 - trait(p, 'loyal') * .6)]); } const c = this.L.staff.at(p.tid, 'coach'), lead = this.L.staff.lead(p.tid); if (c && Math.abs(lead) > 1) l.push([lead > 0 ? tr('Likes playing for the coach') : tr('Doesn’t get on with the coach'), lead]); const { locker } = this.L, chem = (locker.chem(p.tid) - 50) * .2; if (Math.abs(chem) > 1) l.push([chem > 0 ? tr('Likes the locker room') : tr('Doesn’t like the locker room'), chem]); if (p.vow) l.push([tr('Trusts your promise'), locker.worth(p, p.vow.k) * 110]); if (p.sour === s.season) l.push([tr('You broke a promise to him'), -18]); if (p.asked) l.push([tr('Asked for a trade'), -12]); return l;
  }
  stir() { for (const p of this.all) if (p.tid >= 0) { const aim = clamp(62 + this.mood(p).reduce((a, m) => a + m[1], 0), 0, 100); p.mor += (aim - p.mor) * .16 * (1 - trait(p, 'calm') * .4); } }
}
// How a prospect's or a young man's ceiling is put into words.
export const grade = v => v >= 92 ? 'A+' : v >= 89 ? 'A' : v >= 86 ? 'A-' : v >= 84 ? 'B+' : v >= 82 ? 'B' : v >= 80 ? 'B-' : v >= 78 ? 'C+' : v >= 76 ? 'C' : v >= 74 ? 'C-' : v >= 71 ? 'D' : 'F';
