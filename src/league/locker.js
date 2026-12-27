// What men are like, how well those at a club get on, and what the user has promised them.
// Nobody's character is saved: it comes from his number, so it is always the same for the same man, and men in leagues begun before this have one too.
// In a club: chem, how well its men get on (0-100); sore, what is left of a broken promise. In a player: came, when he joined the club; vow, a promise made to him ({ k, y: season,
// n: games he could have played since, gs: starts, m: minutes }); sour, the season one was broken; plea, when he was last asked to stay. In the league: word, how far the user's men believe what he says.
import { gift } from './quick.js';
import { DAYS, DEADLINE } from './rules.js';
import { clamp } from '../math.js';
import { english, num, phrase, tr } from '../i18n.js';
const YEAR = 365 * 864e5; export const STRONG = .5; // beyond STRONG a trait is worth a name
// key: [number for the dice, what a man with a lot of it is called and what that means, and the same for one with little]
export const TRAITS = {
  work: [20, [english('Hard worker'), english('Improves faster when young and lasts longer when old')], [english('Coasts'), english('Improves more slowly and fades sooner')]],
  loyal: [21, [english('Loyal'), english('Asks his own club for less and is slow to want out')], [english('Follows the money'), english('Cares most about his pay, and leaves for more of it')]],
  team: [22, [english('Team man'), english('Doesn’t mind a smaller role, and is good for the locker room')], [english('Wants the ball'), english('Takes a small role badly. Several of his kind get in each other’s way')]],
  calm: [23, [english('Level-headed'), english('His mood changes slowly')], [english('Hothead'), english('His mood changes fast, and he upsets others')]],
  win: [24, [english('Hates losing'), english('Cares about winning more than most')], [english('Easygoing'), english('Winning and losing matter less to him')]],
  lead: [25, [english('Leader'), english('Brings the men together, and teaches young men who play near his position')], null]
};
// how much of a trait a man has, -1 to 1, most near 0
export const trait = (p, k) => gift(p, TRAITS[k][0]);
// how much of a leader he is by now, 0 to 1: nobody follows a rookie
export const leads = (L, p) => Math.max(0, trait(p, 'lead')) * clamp((L.people.age(p) - 21) / 7, 0, 1);
// the traits worth a name: [[name, what it means, 'good', 'warn' or '']]
export function character(L, p) { return Object.entries(TRAITS).flatMap(([k, [, up, down]]) => { const v = trait(p, k); if (k === 'lead') return v > STRONG && L.people.age(p) > 26 ? [[...up, 'good']] : []; return v > STRONG ? [[...up, k === 'win' ? '' : 'good']] : v < -STRONG ? [[...down, k === 'win' ? '' : 'warn']] : []; }).map(([name, what, kind]) => [tr(name), tr(what), kind]); }
// what can be promised. base: how much it is worth to a man who trusts you, as a share of his pay; done: whether it is being kept, from the vow; so far: how that reads
export const VOWS = {
  start: { name: english('A starting place'), brief: english('To start'), broken: english('{name} says you broke your promise that he will start.'), base: .07, most: 5, rate: v => v.gs / v.n, least: .5, far: v => tr({ one: 'Started {starts} of {n} game', other: 'Started {starts} of {n} games' }, { starts: v.gs, n: v.n }) },
  play: { name: english('Twenty minutes a night'), brief: english('20 minutes'), broken: english('{name} says you broke your promise that he will play twenty minutes a night.'), base: .05, most: 8, rate: v => v.m / v.n / 20, least: .85, far: v => tr('{n} minutes a game', { n: num(v.m / v.n, 1) }) },
  stay: { name: english('You won’t trade or waive him'), brief: english('To stay'), broken: english('{name} says you broke your promise that he will not be traded or waived.'), base: .04, most: 15, rate: () => 1, least: 0, far: () => tr('Kept so far') }
};
const ENOUGH = 12, WAIT = 30 * 864e5; // games before a promise is judged; how long before a man who said no will talk again
export class Locker {
  constructor(L) { this.L = L; }
  // --------------------------------------------------------------- how they get on
  men(t) { return this.L.roster(t).slice().sort((a, b) => b.ovr - a.ovr).slice(0, 10); }
  // years with the club, as far as anybody knows
  here(p) { return p.came == null ? Math.min(p.bird || 0, 4) : (this.L.now() - p.came) / YEAR; }
  chem(t) { return this.L.s.teams[t].chem ?? 50; }
  // what brings them together and what drives them apart: [[text, points]]
  why(t) {
    const { L } = this, men = this.men(t); if (!men.length) return []; const team = L.s.teams[t], l = [], sum = men.reduce((a, _, i) => a + 14 - i, 0), mean = f => men.reduce((a, p, i) => a + f(p) * (14 - i), 0) / sum, know = (mean(p => Math.min(3, this.here(p))) - 1.3) * 10, first = men.map(p => [leads(L, p), p]).sort((a, b) => b[0] - a[0]), lead = first[0][0] * 11 + (first[1] ? first[1][0] : 0) * 5 - 6, ball = men.slice(0, 8).filter(p => trait(p, 'team') < -STRONG).length, kind = men.filter(p => trait(p, 'team') > STRONG).length, hot = men.filter(p => trait(p, 'calm') < -STRONG).length, mood = (mean(p => p.mor) - 70) * .55, boss = L.staff.lead(t) * .5;
    l.push([know > 3 ? tr('They have played together for years') : know < -3 ? tr('They hardly know each other yet') : tr('They are getting to know each other'), know]); l.push(lead > 1 ? [tr('{name} leads by example', { name: `${first[0][1].first} ${first[0][1].name}` }), lead] : [tr('Nobody takes the lead'), lead]); if (ball > 1) l.push([ball === 2 ? tr('Two men want the ball') : ball === 3 ? tr('Three men want the ball') : ball === 4 ? tr('Four men want the ball') : tr('Many men want the ball'), (ball - 1) * -6]); if (kind) l.push([kind > 1 ? tr('Men who put the team first') : tr('A man who puts the team first'), kind * 2.5]); if (hot) l.push([hot > 1 ? tr('Hotheads') : tr('A hothead'), hot * -3]);
    l.push([mood > 0 ? tr('Happy men') : tr('Unhappy men'), mood]); if (Math.abs(boss) > 1) l.push([boss > 0 ? tr('They believe in the coach') : tr('They don’t believe in the coach'), boss]); if (team.sore > 1) l.push([tr('A broken promise'), -team.sore]); return l;
  }
  aim(t) { return clamp(50 + this.why(t).reduce((a, x) => a + x[1], 0), 0, 100); }
  settle(rate) { for (const t of this.L.s.teams) { const a = this.aim(t.id); t.chem = +(t.chem == null ? a : t.chem + (a - t.chem) * rate).toFixed(1); } }
  // What it is worth on the floor, at both ends, added to a club's shots and taken from the other side's. Set against the league's average, as the staff is
  get par() { const { teams } = this.L.s; return teams.reduce((a, t) => a + this.chem(t.id), 0) / teams.length; }
  lift(t) { return clamp((this.chem(t) - this.par) * .00012, -.004, .004); }
  // points in a game, at both ends together
  points(t) { return +(this.lift(t) * 300).toFixed(1); }
  rank(t) { const v = this.chem(t); return 1 + this.L.s.teams.filter(x => this.chem(x.id) > v || this.chem(x.id) === v && x.id < t).length; }
  // once a week in the season
  week() { const { s } = this.L; for (const t of s.teams) if (t.sore) t.sore = t.sore < 1 ? 0 : +(t.sore * .88).toFixed(1); this.settle(.15); this.judge(); }
  // --------------------------------------------------------------- the user's promises
  get word() { return this.L.s.word ?? 60; }
  set word(v) { this.L.s.word = clamp(Math.round(v), 0, 100); }
  // what a promise is worth to him, as a share of his pay
  worth(p, k) { if (!k || !VOWS[k]) return 0; const need = this.L.people.expects(p), sure = k === 'start' && need > 25 || k === 'play' && need > 23 ? .35 : 1, own = k === 'stay' ? 1 + trait(p, 'loyal') * .6 : 1 - trait(p, 'team') * .4; return VOWS[k].base * sure * own * clamp((this.word - 15) / 55, 0, 1.4); }
  // why it can't be promised now, or ''
  bar(k, p) {
    const { s } = this.L, V = VOWS[k], out = Object.entries(s.bids).filter(([id, b]) => b.vow === k && +id !== p.id).length, n = this.L.roster(s.user).filter(q => q !== p && q.vow && q.vow.k === k).length + out; if (!['pre', 'reg', 'fa'].includes(s.phase)) return tr('Not until the summer'); if (s.phase === 'reg' && s.day > (k === 'stay' ? DEADLINE : DAYS - 40)) return tr('Too late in the season'); if (n >= V.most) return tr('You have promised that to {n} men already', { n }); return '';
  }
  give(p, k) { const { L } = this; p.vow = { k, y: L.s.season, n: 0, gs: 0, m: 0 }; p.mor = Math.min(100, p.mor + this.worth(p, k) * 90); }
  // a game of the user's club has been played. line: its box score
  night(line) { for (const p of this.L.roster(this.L.s.user)) if (p.vow && p.vow.k !== 'stay') { const q = line.find(x => x.id === p.id); if (!q && p.inj) continue; p.vow.n++; if (q) { p.vow.gs += q.gs; p.vow.m = Math.round(p.vow.m + q.min); } } }
  // 'broken', 'risk' when it soon will be, or 'kept'
  state(p) { const v = p.vow, V = VOWS[v.k], bad = v.n && V.rate(v) < V.least; return !bad ? 'kept' : v.n >= ENOUGH ? 'broken' : 'risk'; }
  judge() { for (const p of this.L.roster(this.L.s.user)) if (p.vow && this.state(p) === 'broken') this.breach(p); }
  breach(p) { const { L } = this, { s } = L, news = phrase(VOWS[p.vow.k].broken, { name: `${p.first} ${p.name}` }); p.vow = null; p.sour = s.season; p.mor = Math.max(0, p.mor - 14); this.word -= 14; L.mine.sore = (L.mine.sore || 0) + 9; L.news('mine', news, [s.user], [p.id], 85); L.flag('vow', phrase('{news} The others have heard about it.', { news })); }
  // he goes to another club, or to none. Only one promise says he wouldn't
  gone(p) { if (p.vow && p.tid === this.L.s.user && p.vow.k === 'stay') this.breach(p); p.vow = null; p.sour = null; p.plea = null; }
  // the last game has been played: promises kept are remembered
  close() { const { L } = this, { s } = L, l = L.roster(s.user).filter(p => p.vow), good = l.filter(p => p.vow.k === 'stay' || p.vow.n >= ENOUGH && this.state(p) === 'kept'); for (const p of l) p.vow = null; if (!good.length) return; for (const p of good) p.mor = Math.min(100, p.mor + 6); this.word += Math.min(15, good.length * 5); L.news('mine', phrase('You kept your word to {names}.', { names: good.map(p => p.name) }), [s.user], good.map(p => p.id)); }
  // the user takes over another club, where nobody has been promised anything
  start(old) { for (const p of this.L.roster(old)) p.vow = null; this.L.s.word = 60; }
  // --------------------------------------------------------------- a man who has asked for a trade can be asked to stay
  // the day he will talk again, or 0
  waits(p) { return p.plea && p.plea + WAIT > this.L.now() ? p.plea + WAIT : 0; }
  odds(p) { const t = this.L.s.teams[p.tid], n = t.w + t.l; return clamp(.35 + trait(p, 'loyal') * .3 + (this.word - 60) * .006 + (this.chem(p.tid) - 50) * .005 + (n > 7 ? (t.w / n - .5) * .6 : 0) + (p.vow ? .2 : 0), .05, .9); }
  plead(p) { const { L } = this, yes = L.dice.chance(this.odds(p)); p.plea = L.now(); if (yes) { p.asked = false; p.mor = Math.max(p.mor, 50) + 4; L.news('mine', phrase('{name} takes back his request for a trade.', { name: `${p.first} ${p.name}` }), [p.tid], [p.id], 70); } else p.mor = Math.max(0, p.mor - 4); return yes; }
}
export const chemWord = v => v >= 72 ? tr('Very close##chemistry') : v >= 58 ? tr('Good##chemistry') : v >= 43 ? tr('Fair##chemistry') : v >= 28 ? tr('Uneasy') : tr('Falling apart');
export const wordWord = v => v >= 80 ? tr('They trust you completely') : v >= 55 ? tr('They believe you') : v >= 30 ? tr('They have their doubts') : tr('Nobody believes you');
