import { WOMEN } from '../mode.js';
// One man's career. The league is like any other, but the user is one of its players and not the head of a club: nobody decides anything for his club but its own front office (Franchise.boss is -1).
// Everything about it is in s.me: { id, trust: how far the coach believes in him, 0 to 100, points: what he has earned to spend on his ratings, plan: what he does with his free days, asks: what the coach wants from the next game,
// last: how the last game went, log: the last few games, coach: the id of the coach who knows him, to: the club he has asked to be traded to (-1 for any, null when he hasn't asked), offers: from other clubs in the summer,
// told: clubs that have been asked for more, option: a choice he has about his contract, extension: a longer one his club offers, paid: what he has earned, up: how far he has raised each rating, since: his first season, over: { y, p } once he has retired }.
// s.user is the club he plays for, and goes with him when he moves. It has no page, like everything in this folder. Its rolls come from the league's dice, but only when there is a career.
import { rate } from '../game/league.js';
import { KEYS, BODY, bump, settle } from './people.js';
import { ROSTER, minimum, rookieScale } from './rules.js';
import { until } from './contracts.js';
import { worth } from './books.js';
import { trait } from './locker.js';
import { clamp } from '../math.js';
import { english, phrase, tr } from '../i18n.js';
// How he comes into the league: the picks he may go with, how good he is on his first day and how good he may become
export const STARTS = { top: [english('A top pick'), [1, 3], 76, 95], first: [english('A first-round pick'), WOMEN ? [6, 14] : [12, 26], 73, 92], second: [english('A second-round pick'), WOMEN ? [17, 28] : [36, 55], 70, 89] }, ROOKIE = 19;
// What he does with his free days. points: what a week of it brings; the rest is in week()
export const PLANS = { skill: [english('Work on your game'), english('The most points for your ratings, but it tires you')], film: [english('Watch film with the coach'), english('Fewer points, and the coach trusts you more')], team: [english('Spend time with the team'), english('Fewer points, and the team gets on better')], rest: [english('Rest'), english('No points, but you play fresh')] };
const POINTS = { skill: 4, film: 2, team: 2, rest: 0 }, SUMMER = 45; // SUMMER: what a whole summer of practice brings
// What the coach asks for, on the two nights out of three when he does: [words, how much of it is asked, given what the man usually does in as many minutes, whether he did it]
export const ASKS = {
  pts: [{ one: 'Score {n} point', other: english('Score {n} points') }, u => Math.max(2, u.pts * 1.05), (q, n) => q.pts >= n], reb: [{ one: 'Get {n} rebound', other: english('Get {n} rebounds') }, u => Math.max(1, u.reb * 1.1), (q, n) => q.reb >= n], ast: [{ one: 'Get {n} assist', other: english('Get {n} assists') }, u => Math.max(1, u.ast * 1.1), (q, n) => q.ast >= n],
  stops: [{ one: 'Get {n} steal or block', other: english('Get {n} steals and blocks') }, u => Math.max(1, u.stops * 1.1), (q, n) => q.stl + q.blk >= n], care: [{ one: 'Lose the ball no more than {n} time', other: english('Lose the ball no more than {n} times') }, u => Math.max(1, u.tov), (q, n) => q.tov <= n], eye: [english('Make at least half your shots'), () => 1, q => q.fga > 0 && q.fgm * 2 >= q.fga],
  edge: [english('Outscore them while you are on the floor'), () => 1, q => q.pm > 0], win: [english('Win the game'), () => 1, (q, n, won) => won]
};
const WANT = .5, TRIES = .35, LOW = 14, AFTER = 3; // WANT: how often a club agrees to pay a little more; TRIES: how often in a week a trade he asked for comes about, if anybody will do one; LOW: with less trust than this his club looks for a trade by itself; AFTER: days of free agency before clubs stop holding out
export const LAST = 43; // nobody plays on at this age
// what the league's men do in 36 minutes, by how good they are and where they play. Measured over whole seasons, see test/league/career.test.js
const PLACE = [1.1, -2.4, 0, 1.3, .2], fair = (ovr, pos) => .737 * ovr - 31.3 + PLACE[pos], swing = min => 1.6 * Math.sqrt(Math.max(4, min));
// how far a game was from what a man like him does, and a little from what he himself does this season, in standard deviations
export function judge(p, q) { const own = p.st && p.st.min > 300 ? worth(p.st) / p.st.min * 36 : null, due = fair(p.ovr, p.pos); return (worth(q) - (own == null ? due : due * .7 + own * .3) * q.min / 36) / swing(q.min); }
// a mark for a game, by that
const MARKS = [[1.6, 'A+'], [1.15, 'A'], [.8, 'A-'], [.5, 'B+'], [.2, 'B'], [-.1, 'B-'], [-.4, 'C+'], [-.7, 'C'], [-1, 'C-'], [-1.5, 'D']];
export const mark = z => (MARKS.find(([n]) => z >= n) || [0, 'F'])[1];
export const trustWord = v => v >= 82 ? tr('He builds the team around you') : v >= 64 ? tr('He trusts you completely') : v >= 46 ? tr('He believes in you') : v >= 28 ? tr('He isn’t sure about you') : tr('He doesn’t trust you');
export const roleWord = (min, starts) => starts ? min >= 33 ? tr('Star') : tr('Starter') : min >= 20 ? tr('Sixth man') : min >= 11 ? tr('Rotation player') : tr('End of the bench');
export class Career {
  constructor(L) { this.L = L; }
  get me() { return this.L.s.me; }
  get p() { const { me } = this; return me && !me.over ? this.L.people.get(me.id) : null; }
  is(p) { const { me } = this; return !!me && p.id === me.id; }
  // what a saved league has to have to be a career
  static check(s) { const { me } = s; return me == null || typeof me === 'object' && [me.trust, me.points].every(Number.isFinite) && Object.hasOwn(PLANS, me.plan) && ['log', 'offers', 'told'].every(k => Array.isArray(me[k])) && !!me.up && typeof me.up === 'object' && (me.over ? !!me.over.p : Object.hasOwn(s.players, me.id)); }
  // --------------------------------------------------------------- the beginning
  // man: the player he has made, as the clubs' rosters have them. start: one of STARTS. club: where he goes, or null for wherever the draft takes him
  begin(man, start = 'first', club = null) {
    const { L } = this, { s, dice, people } = L, [, [lo, hi], ovr, pot] = STARTS[start], n = lo + dice.int(hi - lo + 1), first = n <= s.teams.length, t = club ?? dice.weighted(s.teams.map(x => x.id), x => (L.powerRank(x) / s.teams.length) ** (start === 'top' ? 4 : 1)), { key, ...look } = man;
    for (const k of ['age', 'been', 'deal', 'rev', 'wears', 'base']) delete look[k]; const p = people.adopt(look, { born: s.season - ROOKIE, exp: 0, dur: 82, mor: 70 }); this.level(p, ovr); p.pot = pot; p.draft = { y: s.season, n, t }; p.base = p.ovr; p.mk = 0; p.due = 0;
    p.con = { from: s.season, y: first ? rookieScale(n, s.cap) : [0, 1].map(i => minimum(i, s.cap)), opt: first ? 'team' : null, optAt: first ? 2 : 1, rookie: first, kind: first ? 'rookie' : 'min' };
    for (const q of L.roster(t).sort((a, b) => L.market.worth(a) - L.market.worth(b)).slice(0, Math.max(0, L.roster(t).length + 1 - ROSTER.max))) { q.con = null; q.rights = null; L.move(q, -1); } // somebody makes way, and costs the club nothing
    s.me = { id: p.id, trust: { top: 55, first: 42, second: 34 }[start], points: 10, plan: 'skill', asks: null, last: null, log: [], coach: L.staff.at(t, 'coach')?.id ?? null, to: null, offers: [], told: [], option: null, extension: null, paid: 0, up: {}, since: s.season, over: null };
    s.user = t; L.move(p, t); s.goal = L.owner.goal(); L.locker.settle(1); L.news('mine', phrase('With pick {n} the {team} took {name}. Your career begins.', { n, team: L.clubs[t].nick, name: `${p.first} ${p.name}` }), [t], [p.id], 99); this.brief(); return p;
  }
  // every rating moves together until he is this good
  level(p, want) { for (let i = 0; i < 80 && rate(p) !== want; i++) { const d = Math.sign(want - rate(p)); for (const k of KEYS) if (k !== 'dunk' || p.a.dunk > 25) bump(p, k, d); } settle(p); }
  // --------------------------------------------------------------- the coach
  // how much better or worse the coach thinks he is than his rating
  lift(p) { const { me } = this; return me && p.id === me.id ? (me.trust - 50) * .14 : 0; }
  // the least he plays, whoever else there is: somebody who is trusted is always used
  least(playoffs) { const { trust } = this.me; return playoffs ? 2 + trust * .10 : 7 + trust * .11; }
  // the minutes he can expect tonight, or 0 when he can't play
  get minutes() { const { L, p } = this; return p && p.tid >= 0 ? L.rotation.of(p.tid).min[p.id] || 0 : 0; }
  get starts() { const { L, p } = this; return !!p && p.tid >= 0 && L.rotation.of(p.tid).five.includes(p.id); }
  trusted(d) { const { me, L } = this, was = me.trust; me.trust = +clamp(me.trust + d, 0, 100).toFixed(1); L.rotation.dirty(L.s.user); return me.trust - was; }
  // what he usually does in so many minutes: this season's average once there is enough of it, or what men like him do
  usual(min = this.minutes) {
    const { p } = this, k = min / 36, x = p.st && p.st.min > 200 ? p.st : null, of = (key, n) => (x ? x[key] / x.min * 36 : n) * k; return { pts: of('pts', .48 * p.ovr - 20.7), reb: of('reb', .119 * p.a.reb - .5), ast: of('ast', Math.max(1, .0857 * (p.a.han + p.a.iq) - 8.4)), tov: of('tov', 2.2), stops: (x ? (x.stl + x.blk) / x.min * 36 : 1.9) * k };
  }
  // what the coach would like to see tonight: two different things, chosen by what kind of player he is
  brief() {
    const { L, me, p } = this, { dice } = L; if (!me) return; me.asks = null; const min = this.minutes; if (!p || min < 4 || !L.nextGame()) return; const big = p.pos > 2, u = this.usual(min), odds = { pts: 2.4, reb: big ? 2.4 : .8, ast: p.pos === 0 ? 2.4 : p.pos === 4 ? .5 : 1.1, stops: 1, care: 1, eye: 1, edge: 1, win: .8 }, l = [];
    for (let i = 0; i < 2; i++) { const k = dice.weighted(Object.keys(ASKS).filter(x => !l.some(a => a.k === x)), x => odds[x]); l.push({ k, n: Math.round(ASKS[k][1](u)) }); } me.asks = l;
  }
  // how much of it is due in a game of len seconds on the floor
  static due({ k, n }, len) { const f = clamp(len / 2880, 0, 1); return ['eye', 'edge', 'win'].includes(k) ? n : Math.max(1, Math.round(n * f)); }
  static done({ k }, n, q, won) { return !!q && ASKS[k][2](q, n, won); }
  // --------------------------------------------------------------- a game of his club is over
  // r: the result as it went into the books. live: how it went on the floor, if he played it himself
  played(g, r, live) {
    const { L, me, p } = this, { s } = L; if (!p || p.tid !== s.user) return; const i = g.h === s.user ? 0 : 1, won = (r.score[0] > r.score[1]) === (i === 0), q = r.box[i].find(x => x.id === p.id), foe = i ? g.h : g.a, last = { at: L.now(), g: g.i, t: foe, home: !i, won, score: i ? [r.score[1], r.score[0]] : r.score.slice(), pre: g.pre ? 1 : 0, trust: 0, points: 0, asks: [], live: live ? 1 : 0 };
    if (!q || q.min < 1) { last.out = 1; me.last = last; this.brief(); return; }
    const z = judge(p, q) + clamp(q.pm / 20, -1, 1) * .25, part = clamp(q.min / 20, .35, 1) * (g.pre ? .5 : 1), line = live ? live.box[p.id] : q, kept = (me.asks || []).map(a => { const n = live ? Career.due(a, live.len) : a.n; return { k: a.k, n, ok: Career.done(a, n, line, won) }; });
    const good = kept.filter(a => a.ok).length; last.asks = kept; last.z = +z.toFixed(2); last.mark = mark(z); last.line = Object.fromEntries(['min', 'pts', 'reb', 'ast', 'stl', 'blk', 'tov', 'fgm', 'fga', 'tpm', 'tpa', 'ftm', 'fta', 'pm'].map(k => [k, Math.round(q[k])]));
    last.trust = +this.trusted(clamp(z * 1.5, -3.5, 3.5) * part + (good * 1.1 - (kept.length - good) * .5) * (g.pre ? .5 : 1) + (won ? .25 : -.15) - (me.trust - 52) * .025).toFixed(1); last.points = +((q.min / 36 * .9 + Math.max(0, z) * .9 + good * .8 + (won ? .25 : 0)) * (g.pre ? .5 : 1)).toFixed(1); me.points = +(me.points + last.points).toFixed(1);
    me.last = last; me.log.unshift({ at: last.at, t: foe, home: last.home, won, mark: last.mark, trust: me.trust, pts: last.line.pts, reb: last.line.reb, ast: last.line.ast }); if (me.log.length > 12) me.log.length = 12; this.brief();
  }
  // A short game on the floor is turned into a full one by simulating it, see live.js. His own line should still be what he did, so single baskets, rebounds and so on
  // change hands between him and his teammates until it is about that. The team's line, and the score, stay as they were. r: that full game, live: the one on the floor
  square(g, r, live) {
    const { L, p } = this; if (!p) return r; const i = g.h === p.tid ? 0 : 1, did = live.box[p.id], team = r.box[i], q = team && team.find(x => x.id === p.id); if (!q || !did || live.len >= 2880 && live.share >= 1) return r; const long = 2880 / live.len, k = clamp(Math.sqrt(did.min / 10), 0, 1), rest = 1 - live.share * k, mates = team.filter(x => x !== q && x.min > 0);
    const more = { two: x => x.fgm - x.tpm, twoOff: x => x.fga - x.tpa - (x.fgm - x.tpm), three: x => x.tpm, threeOff: x => x.tpa - x.tpm, ft: x => x.ftm, ftOff: x => x.fta - x.ftm, orb: x => x.orb, drb: x => x.reb - x.orb, ast: x => x.ast, stl: x => x.stl, blk: x => x.blk, tov: x => x.tov }, put = { two: { fgm: 1, fga: 1, pts: 2 }, twoOff: { fga: 1 }, three: { fgm: 1, fga: 1, tpm: 1, tpa: 1, pts: 3 }, threeOff: { fga: 1, tpa: 1 }, ft: { ftm: 1, fta: 1, pts: 1 }, ftOff: { fta: 1 }, orb: { orb: 1, reb: 1 }, drb: { reb: 1 }, ast: { ast: 1 }, stl: { stl: 1 }, blk: { blk: 1 }, tov: { tov: 1 } }, most = { stl: 8, blk: 8, tov: 9, orb: 10, drb: 18, ast: 20 };
    // Move the corresponding shot on the chart along with its box-score credit.
    const tries = new Map(r.tries?.[i]), kinds = { two: /[RM]/, twoOff: /[rm]/, three: /T/, threeOff: /t/ };
    const pass = (from, to, what) => {
      if (r.tries && kinds[what]) {
        const shots = tries.get(from.id), at = shots.search(kinds[what]);
        tries.set(from.id, shots.slice(0, at) + shots.slice(at + 1));
        tries.set(to.id, (tries.get(to.id) || '') + shots[at]);
      }
      for (const key in put[what]) { from[key] -= put[what][key]; to[key] += put[what][key]; } }; for (const what in more) { const have = more[what](q), want = Math.min(most[what] ?? 40, Math.round(have * rest + more[what]({ orb: 0, ...did }) * long ** .93 * k)); for (let n = Math.abs(want - have); n > 0; n--) { if (want > have) { const from = mates.filter(x => more[what](x) > 0).sort((a, b) => more[what](b) - more[what](a) || b.min - a.min)[0]; if (!from) break; pass(from, q, what); } else { const to = mates.slice().sort((a, b) => more[what](a) / a.min - more[what](b) / b.min)[0]; if (!to) break; pass(q, to, what); } } }
    if (r.tries) r.tries[i] = [...tries].filter(([, shots]) => shots);
    return r;
  }
  // --------------------------------------------------------------- what he makes of himself
  // points a rating costs to raise by one: the higher the dearer, more for speed, wind and the like, more beyond what he was born to, and more for an older man
  cost(k) { const { L, p } = this, v = k === 'spd' ? Math.round((p.a.spd - 5.6) * 42 + 55) : p.a[k]; return Math.round((v < 60 ? 5 : v < 70 ? 8 : v < 80 ? 12 : v < 90 ? 18 : 28) * (BODY.includes(k) ? 1.4 : 1) * (p.ovr >= p.pot ? 2 : 1) * (L.people.age(p) > 30 ? 1.4 : 1)); }
  full(k) { const { a } = this.p; return k === 'spd' ? a.spd >= 6.62 : a[k] >= 99; }
  raise(k) { const { L, me, p } = this, n = p && !this.full(k) ? this.cost(k) : Infinity; if (!(me.points >= n)) return false; me.points = +(me.points - n).toFixed(1); bump(p, k, 1); me.up[k] = (me.up[k] || 0) + 1; this.changed(); return true; }
  changed() { const { L, p } = this; settle(p); L.ranks = null; if (p.tid >= 0) L.rotation.dirty(p.tid); }
  // what a point in this rating does for how good he is overall
  use(k) { const { p } = this, q = { ...p, a: { ...p.a } }; for (let i = 0; i < 20; i++) bump(q, k, -1); return (rate(p) - rate(q)) / 20; }
  // The points go where they do the most good, but not all into the same few ratings: a man who can do only one thing plays worse than he is rated. Returns what went up: { rating: how much }
  spend() { const { me } = this, up = {}, use = Object.fromEntries(KEYS.map(k => [k, this.use(k)])), good = k => (Math.max(0, use[k]) + .06) / this.cost(k) / (1 + (me.up[k] || 0) * .15); for (let i = 0; i < 300; i++) { const l = KEYS.filter(k => !this.full(k) && this.cost(k) <= me.points).sort((a, b) => good(b) - good(a)); if (!l.length || !this.raise(l[0])) break; up[l[0]] = (up[l[0]] || 0) + 1; } return up; }
  // A summer goes by. Nothing gets better by itself, but age still takes what it takes. Returns how much better or worse he is
  grow(p, share) { const { L, me } = this, was = p.ovr, d = Math.min(0, L.training.summer(p, share) + (p.due || 0)); p.due = 0; if (L.people.age(p) > 27) p.pot = Math.max(p.ovr, p.pot - 1); if (me.plan !== 'rest') me.points = +(me.points + SUMMER * POINTS[me.plan] / POINTS.skill).toFixed(1); for (let i = Math.round(-d); i > 0; i--) L.training.step(p, -1); p.was = { ovr: was, a: { ...p.a } }; return p.ovr - was; }
  // --------------------------------------------------------------- week by week
  week() {
    const { L, me, p } = this, { s, dice } = L; if (!p || p.tid < 0) return; if (!p.inj) { me.points = +(me.points + POINTS[me.plan] * (1 + trait(p, 'work') * .2 + L.staff.teach(p.tid))).toFixed(1); if (me.plan === 'skill') p.tir = Math.min(100, p.tir + 3); } if (me.plan === 'rest') p.tir = Math.max(0, p.tir - 16); if (me.plan === 'film') this.trusted(.8); if (me.plan === 'team') { this.trusted(.3); const t = L.mine; t.chem = clamp((t.chem ?? 50) + .8, 0, 100); }
    if (!L.trades.open || p.inj && p.inj.days > 45) return; if (me.to != null ? dice.chance(TRIES) : me.trust < LOW && s.day > 30 && dice.chance(.12)) this.shop();
  }
  // a new coach doesn't know him yet
  meet() { const { L, me, p } = this; if (!p || p.tid < 0) return; const c = L.staff.at(p.tid, 'coach'); if (!c || c.id === me.coach) return; if (me.coach != null) { this.trusted((48 - me.trust) * .5); L.news('mine', phrase('A new coach takes over, and you have to win him over.'), [p.tid], [], 60); } me.coach = c.id; }
  // --------------------------------------------------------------- moving on
  // whether his club wouldn't dream of trading him
  stays() { const { me } = this; return me.to == null && me.trust >= LOW; }
  // t: a club, or -1 for any
  ask(t) { const { L, me, p } = this; if (me.to == null) this.trusted(-7); me.to = t; p.asked = true; L.news('mine', t < 0 ? phrase('You have asked for a trade.') : phrase('You have asked to be traded to the {team}.', { team: L.clubs[t].nick }), [L.s.user], [p.id], 70); }
  takeBack() { const { me, p } = this; if (me.to == null) return; me.to = null; p.asked = false; this.trusted(3); }
  // his club looks for somebody who will have him. Returns whether it found anybody
  shop() {
    const { L, me, p } = this, { s, dice, trades: T } = L, from = p.tid, memo = new Map(), clubs = me.to != null && me.to >= 0 ? [me.to] : dice.shuffle(s.teams.map(t => t.id).filter(t => t !== from)).slice(0, 12); let best = null;
    for (const t of clubs) for (const o of T.offersFrom(t, from, [p.id], { memo, eye: from, keep: 3 })) if ((!best || o.gain > best.gain) && (T.judge(o.deal, 0, memo).ok || o.gain > -.6)) best = o; if (!best) return false; T.make(best.deal); if (s.phase === 'reg') for (const t of best.deal.t) L.market.fill(t, L.fewest(t)); return true;
  }
  // he has a new club
  moved(t) { const { L, me } = this, { s } = L; if (s.user === t) return; s.user = t; me.to = null; me.trust = 50; me.coach = L.staff.at(t, 'coach')?.id ?? null; me.asks = null; s.goal = L.owner.goal(); L.flag('me', phrase('You are a player of the {city} {team} now.', { city: L.clubs[t].city, team: L.clubs[t].nick })); }
  // --------------------------------------------------------------- his contract
  // the summer's choices, after the draft: an option of his own, one of his club's, and a longer contract if the club wants to keep him
  options() {
    const { L, me, p } = this, { s, contracts: C, market: M } = L, c = p?.con, y = s.season + 1; if (!p) return; me.option = me.extension = null; if (!c || p.tid < 0 || c.from > s.season) return; const i = y - c.from, team = L.clubs[p.tid].nick;
    if (c.opt === 'player' && i === c.optAt) me.option = { pay: c.y[i], take: M.price(p) <= c.y[i] * 1.06 }; else if (c.opt === 'team' && i >= c.optAt && i < c.y.length) { const keep = M.price(p) + Math.max(0, p.pot - p.ovr) * s.cap * .004 >= c.y[i] * .85 || me.trust > 60; L.option(p, keep); L.news('mine', keep ? phrase('The {team} take up their option on you.', { team }) : phrase('The {team} turn down their option. You will be a free agent.', { team }), [p.tid], [p.id], 90); }
    if (until(c) === s.season && !c.opt) { if (c.rookie || p.exp <= 3) p.tender = M.price(p) >= L.qualifying(p) * .8 && me.trust > 20; if (me.trust >= 40 && !M.extendable(p)) { const pay = Math.round(clamp(M.price(p) * (.88 + me.trust * .0022), minimum(p.exp + 1, s.cap), M.extensionMax(p))); if (C.payroll(p.tid, y) + pay < C.lines.apron2 * 1.05) me.extension = { pay, years: Math.min(4, M.years(p)), opt: p.ovr > 82 ? 'player' : null }; } }
  }
  // take: whether he plays on under his old contract
  decide(take) { this.me.option.take = take; }
  extend() { const { L, me, p } = this, x = me.extension; if (!x) return; L.market.prolong(p, x); me.extension = null; }
  // the old season is closed: what he was paid, and what he has decided
  close() { const { L, me, p } = this, { s } = L; if (!p) return; me.paid += L.contracts.salary(p); if (me.option) { const c = p.con; if (!me.option.take) c.y.length = s.season + 1 - c.from; c.opt = null; } me.option = me.extension = null; me.offers = []; me.told = []; }
  // free without a club: he can sign
  get free() { const { p } = this; return !!p && p.tid === -1; }
  // A day of the summer: which clubs would have him, and for what. An offer stands for as long as the club can still pay it
  hear() {
    const { L, me, p } = this, { s, market: M, contracts: C } = L; if (!this.free) return; me.offers = me.offers.filter(o => C.how(o.t, p, o.pay, o.years).way && L.roster(o.t).length < ROSTER.camp); if (p.rights === s.user && me.trust < 22) { p.rights = null; p.rfa = false; }
    for (const t of s.teams) { if (me.offers.some(o => o.t === t.id) || t.id === s.user && me.trust < 22) continue; const b = M.bid(t.id, p); if (b && (b.pay >= M.ask(p, t.id) * .8 || s.day > AFTER)) me.offers.push({ t: t.id, pay: b.pay, years: b.years, opt: b.opt }); } me.offers.sort((a, b) => M.appeal(p, b) - M.appeal(p, a)); if (!me.offers.length) p.cold = (p.cold || 0) + 1;
  }
  // He asks a club for a little more, once. Returns 1 when it gives more, 0 when it stands by its offer and -1 when it has had enough of him
  haggle(o) { const { L, me, p } = this, { dice, contracts: C } = L; if (me.told.includes(o.t)) return 0; me.told.push(o.t); if (dice.chance(WANT)) { const pay = Math.round(o.pay * dice.range(1.04, 1.12)); if (C.how(o.t, p, pay, o.years).way) { o.pay = pay; return 1; } return 0; } if (dice.chance(.3)) { me.offers = me.offers.filter(x => x !== o); return -1; } return 0; }
  // He signs. His old club may match it if he is a restricted free agent. Returns { why } if it can't be done any more
  sign(o) { const { L, me, p } = this, { way, why } = L.contracts.how(o.t, p, o.pay, o.years); if (!way) { me.offers = me.offers.filter(x => x !== o); return { why }; } L.market.agree(p, o.t, { pay: o.pay, years: o.years, opt: o.opt }, way); me.offers = []; this.brief(); return { t: p.tid, matched: p.tid !== o.t }; }
  // camp opens: whoever still has no club takes the best there is, or goes where they have need of a man
  land() { const { L, me, p } = this, { s, dice } = L; if (!this.free) return; for (const o of me.offers.slice()) if (!this.sign(o).why) return; const l = dice.shuffle(s.teams.map(t => t.id)).sort((a, b) => L.roster(a).length - L.roster(b).length); L.market.hire(p, l[0]); L.news('mine', phrase('The {team} give you a place for a season.', { team: L.clubs[p.tid].nick }), [p.tid], [p.id], 90); me.offers = []; }
  // --------------------------------------------------------------- the end of a season, and of it all
  review() { const { L, me, p } = this, { s } = L, y = s.season + 1, won = p.acc.filter(a => a.endsWith(` ${y}`)); return { won, w: L.mine.w, l: L.mine.l, got: L.playoffs.reached(s.user), trust: me.trust }; }
  // he has to stop once he is this old
  get old() { const { L, p } = this; return !!p && L.people.age(p) + 1 >= LAST; }
  retire() { const { L, me, p } = this, { s } = L; if (!p) return; const q = structuredClone(p); me.paid += L.contracts.salary(p); me.over = { y: s.season, p: q, t: p.tid >= 0 ? p.tid : s.user }; L.retire(p); me.asks = null; me.offers = []; }
}
