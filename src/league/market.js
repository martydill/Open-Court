import { WOMEN } from '../mode.js';
// What a man is worth: the salary he can command, and what a club would give for him in a trade. Also free agency and the waiver wire.
import { clamp } from '../math.js';
import { trait } from './locker.js';
import { minimum, maximum, ROSTER } from './rules.js';
import { phrase, small, tr } from '../i18n.js';
// [overall, share of the cap]
const PRICE = [[66, .0082], [71, .0125], [73, .019], [75, .032], [77, .053], [79, .083], [81, .122], [83, .168], [85, .222], [87, .285], [89, .345], [92, .42]];
const share = v => { if (v <= PRICE[0][0]) return PRICE[0][1]; for (let i = 1; i < PRICE.length; i++) if (v <= PRICE[i][0]) { const [a, x] = PRICE[i - 1], [b, y] = PRICE[i]; return x + (y - x) * (v - a) / (b - a); } return PRICE[PRICE.length - 1][1]; };
export class Market {
  constructor(L) { this.L = L; }
  // --------------------------------------------------------------- price
  // the yearly salary an open market would give him: youth and promise add, age takes away
  price(p) { const { s, people } = this.L, age = people.age(p), v = p.ovr - (s.tide || 0) + (age < 25 ? clamp(p.pot - p.ovr, 0, 10) * .22 : 0) - Math.max(0, age - 32) * .8 - (p.inj && p.inj.days > 120 ? 1.5 : 0); return Math.round(clamp(s.cap * share(v), minimum(p.exp, s.cap), maximum(p.exp, s.cap))); }
  years(p) { const age = this.L.people.age(p); return age < 29 ? 4 : age < 32 ? 3 : age < 35 ? 2 : 1; }
  // what he asks for now. In free agency the ask comes down as the days pass and offers don't come.
  ask(p, t) {
    const { s } = this.L, base = this.price(p), least = p.tid >= 0 ? minimum(p.exp + 1, s.cap) : this.L.contracts.least(p), late = p.tid >= 0 ? 1.05 : s.phase === 'fa' ? clamp(1.08 - s.day * .012, .7, 1.08) * Math.max(p.ovr - (s.tide || 0) >= 81 ? .8 : .3, .92 ** (p.cold || 0)) : s.phase === 'pre' ? .6 : s.phase === 'reg' ? .5 : 1; let k = late;
    if (t != null) { const own = p.rights === t || p.tid === t; k *= 1 - this.pull(p, t) * .10 * (1 + trait(p, 'loyal') * .5); if (own) k *= 1 - (p.mor - 60) * .0022 - trait(p, 'loyal') * .05; } const pay = base * k; return Math.round(clamp(pay < least * 1.12 ? least : pay, least, maximum(p.exp, s.cap)));
  }
  // how much he would like to play for a club, -1 to 1: winning, and minutes to be had
  pull(p, t) { const { L } = this, win = (L.power(t) - L.averagePower()) / 5, rivals = L.roster(t).filter(q => q !== p && Math.abs(q.pos - p.pos) < 1 && q.ovr >= p.ovr).length, hype = (L.s.teams[t].hype - 50) / 120; return clamp(win * (L.people.age(p) > 30 ? .8 : .5) + hype + (rivals === 0 ? .25 : rivals === 1 ? 0 : -.35), -1, 1); }
  // How an offer looks to him, 0 to 1 and beyond; at 1 he signs. Returns { score, why: [[text, good?]] }
  weigh(p, t, { pay, years, opt, vow }) {
    const ask = this.ask(p, t), want = this.years(p), why = [], pull = this.pull(p, t); let score = pay / ask; why.push([pay >= ask * 1.03 ? tr('Likes the money') : pay >= ask * .97 ? tr('The money is about right') : tr('Wants more money'), pay >= ask * .97]); const least = this.L.contracts.least(p) * 1.2 >= ask;
    if (!least) { const d = years - want; score -= d < 0 ? -d * (this.L.people.age(p) > 27 ? .035 : .015) : d > 1 && this.L.people.age(p) < 27 ? .03 : 0; if (d < 0) why.push([tr({ one: 'Would like {n} year', other: 'Would like {n} years' }, { n: want }), false]); if (opt === 'player') { score += .035; why.push([tr('Likes the player option'), true]); } if (opt === 'team') { score -= .05; why.push([tr('Dislikes the team option'), false]); } }
    if (pull > .3) why.push([tr('Wants to play here'), true]); else if (pull < -.3) why.push([tr('Not keen on the club'), false]); if (p.tid === t || p.rights === t) { if (p.mor > 72) why.push([tr('Happy here'), true]); else if (p.mor < 40) { why.push([tr('Unhappy here'), false]); score -= (40 - p.mor) * .006; } } const word = t === this.L.boss ? this.L.locker.worth(p, vow) : 0; if (vow) { score += word; why.push(word > .012 ? [tr('Likes your promise'), true] : [tr('Your promise means little to him'), false]); } return { score, why, ask };
  }
  // --------------------------------------------------------------- trade value: a very good player is worth far more than two good ones
  talent(v) { return Math.exp((v - 76) / 4.4); }
  // mode: 1 a club going for it now, 0 neither, -1 one building for later. null: what the league as a whole thinks
  // con: the contract to judge him on, when it isn't the one he has
  value(p, t = null, con = p.con) {
    const { s, people } = this.L, mode = t == null ? 0 : this.mode(t), age = people.age(p), now = this.talent(p.ovr), best = age < 27 ? this.talent(p.ovr + (p.pot - p.ovr) * (age < 21 ? .52 : .66)) : now, keep = age < 27 ? 1.12 : clamp(1.12 - (age - 27) * .075, .28, 1.12), wNow = mode > 0 ? .68 : mode < 0 ? .30 : .5; let v = (now * wNow + best * (1 - wNow)) * (mode > 0 ? 1 - (1 - keep) * .45 : mode < 0 ? keep * keep : keep);
    if (p.inj) v *= clamp(1 - p.inj.days / (mode > 0 ? 420 : 700), .4, 1); // and what his contract saves or wastes
    const pay = con ? con.y.slice(Math.max(0, s.season - con.from)) : [], years = pay.length; let gain = 0; pay.forEach((y, i) => { const fade = age + i > 30 ? 1 - (age + i - 30) * .11 : 1; gain += (this.price(p) * clamp(fade, .1, 1) * 1.04 ** i - y) / s.cap * .82 ** i; }); if (years) v += gain * (gain > 0 ? 9 : 11); if (years === 1 && mode < 0) v *= .82; if (p.asked) v *= .9; return v;
  }
  // Good men who play where he does make him worth less to a club, and he is worth more where there is nobody. men: the roster as it would be. on: he is coming, not going. A star is welcome anywhere
  fit(p, men, on, t) { const k = clamp((89 - p.ovr) / 10, .15, 1) * (p.ovr < 73 ? .4 : 1) * (this.mode(t) < 0 ? .6 : 1); let n = 0; for (const q of men) if (q !== p && q.pos === p.pos && q.ovr >= p.ovr - 1) n++; return on ? 1 + k * [.1, 0, -.12, -.2][Math.min(3, n)] : n ? 1 : 1 + k * .06; }
  // the positions where a club has nobody good, and those where it has more than it can use
  needs(t) { const n = [0, 0, 0, 0, 0]; for (const p of this.L.roster(t)) if (p.ovr >= 77) n[p.pos]++; return { short: [0, 1, 2, 3, 4].filter(i => !n[i]), full: [0, 1, 2, 3, 4].filter(i => n[i] > 2) }; }
  // money, in the same terms: all a club may send in a season buys a second-round pick
  cash(n) { return n / this.L.s.cap * 8; }
  // A draft pick, by where it will probably fall. term: how many places are protected, or 'swap', when it is on offer on those terms to club u (see picks.js)
  pick(k, t = null, term = null, u = null) {
    const { s, picks } = this.L, mode = t == null ? 0 : this.mode(t), years = k.y - s.season, n = this.lands(k), on = picks.drawn(k), full = this.slot(k, n), prot = term ?? (k.own !== k.from ? k.prot : null); let v = full;
    if (term === 'swap') { const own = picks.first(u, k.y), d = own ? full - this.slot(own, this.lands(own)) : 0, wide = .3 + .1 * years; v = own ? Math.min(full * .8, wide * Math.log(1 + Math.exp(d / wide))) : 0; } // it can only turn out well, and the further off the more it may
    else if (prot && !on) { const next = picks.first(k.from, k.y + 1), out = 1 / (1 + Math.exp((prot + .5 - n) / (1.8 + 1.2 * years))); v = Math.min(full * .98, out * this.slot(k, Math.max(n, prot + 1)) + (1 - out) * (next ? this.slot(next, this.lands(next)) * .93 : 0)); }
    return Math.max(.1, v) * (on ? 1 : .96 ** years) * (mode < 0 ? 1.18 : mode > 0 ? .85 : 1);
  }
  slot(k, n) { return k.r === 2 && !this.L.picks.drawn(k) ? .24 : n <= this.L.s.teams.length ? .75 + 6.4 * Math.exp(-(n - 1) / 6.5) : .34 - (n - this.L.s.teams.length) * .006; }
  // the number it will probably be, or is
  lands(k) {
    const { s } = this.L, on = this.L.picks.drawn(k) && s.draft.order.find(o => o.id === k.id), years = k.y - s.season; if (on) return on.n; let n; const rank = this.L.powerRank(k.from), size = s.teams.length, mid = (size + 1) / 2; n = size + .5 - rank; n = mid + (n - mid) * [.95, .6, .35, .2][Math.min(3, years)] * (this.known(k) ? 1.05 : 1); return clamp(n, 1, size) + (k.r - 1) * size;
  }
  known(k) { const t = this.L.s.teams[k.from]; return k.y === this.L.s.season && t.w + t.l > (WOMEN ? 16 : 30); }
  // is the club going for it, or rebuilding?
  mode(t) { const memo = this.modes ||= {}, { s } = this.L, key = `${s.season}|${s.phase}|${Math.floor(s.day / 14)}`, had = memo[t]; if (had && had.key === key) return had.v; const rank = this.L.powerRank(t), team = s.teams[t], n = team.w + team.l, w = n > (WOMEN ? 11 : 20) ? team.w / n : null; let v = rank <= (WOMEN ? 6 : 11) ? 1 : rank >= (WOMEN ? 11 : 22) ? -1 : 0; if (w != null) { if (w > .6) v = 1; else if (w < .34) v = -1; else if (w > .45 && v < 0) v = 0; else if (w < .42 && v > 0) v = 0; } memo[t] = { key, v }; return v; }
  // --------------------------------------------------------------- extensions: a new contract before the old one runs out
  // why he can't have one, or ''
  extendable(p) { const { s, contracts } = this.L, c = p.con; if (!c || contracts.left(p) !== 1 || c.from > s.season) return tr('Only in the last year of a contract'); if (s.phase === 'fa') return tr('Not until the season starts'); if (c.opt) return tr('His option comes first'); if (!p.bird) return tr('He has to finish a season with the club first'); return ''; }
  extensionMax(p) { const { s, contracts } = this.L, top = maximum(p.exp + 1, s.cap); return p.con.rookie ? top : Math.round(Math.min(top, Math.max(contracts.salary(p) * 1.4, contracts.lines.average * 1.4))); }
  extend(p, deal) {
    const { L } = this, why = this.extendable(p); if (why) return { why }; if (deal.pay > this.extensionMax(p) + 1) return { why: tr('That is over the most an extension may start at.') }; const look = this.weigh(p, p.tid, deal); if (look.score < 1) { p.mor = Math.max(0, p.mor - (look.score < .85 ? 5 : 1)); return { look }; } this.prolong(p, deal); return { done: true, look };
  }
  // it is agreed: the new years follow the old ones
  prolong(p, deal) {
    const { L } = this, c = p.con, n = c.y.length; c.y.push(...L.contracts.spread(deal.pay, deal.years, .08)); Object.assign(c, { rookie: false, kind: 'ext', next: n, opt: deal.years > 1 ? deal.opt : null, optAt: n + deal.years - 1 }); p.mor = Math.min(100, p.mor + 10); if (deal.vow) L.locker.give(p, deal.vow); L.news(p.tid === L.s.user ? 'mine' : 'sign', phrase('{name} signs an extension with the {team}: {deal}.', { name: `${p.first} ${p.name}`, team: L.clubs[p.tid].nick, deal: L.pact({ ...deal, raise: .08 }) }), [p.tid], [p.id], p.ovr);
  }
  // --------------------------------------------------------------- waivers
  // the first club, worst record first, that would take on a waived man's contract
  claim(p) { const { L } = this, { s } = L, pay = L.contracts.salary(p); if (s.phase === 'fa' || s.phase === 'opts' || !p.con) return null; const good = this.price(p) >= pay * 1.05 && p.ovr >= 73; if (!good) return null; return L.standing(null).reverse().find(t => t.id !== p.tid && t.id !== L.boss && L.roster(t.id).length < ROSTER.max && L.contracts.payroll(t.id) + pay <= L.contracts.ceiling(t.id) && (L.contracts.room(t.id) >= pay || p.con.kind === 'min')) || null; }
  // --------------------------------------------------------------- how the other clubs go about free agency
  // the man of the user's own career isn't among them: he chooses for himself
  agents() { return this.L.people.all.filter(p => p.tid === -1 && !this.L.career.is(p)).sort((a, b) => b.ovr - a.ovr); }
  // the best this club would and could offer him, or null
  bid(t, p) {
    const { L } = this, { s } = L, { contracts } = L, men = L.roster(t); if (men.length >= (s.phase !== 'fa' ? ROSTER.max : p.ovr >= 80 ? ROSTER.camp + 1 : p.ovr >= 77 ? 19 : s.day > 9 ? ROSTER.max : 12)) return null; // places are kept for good men first, and somebody can always make way for a very good one
    const own = p.rights === t, mode = this.mode(t), same = men.filter(q => q.pos === p.pos).sort((a, b) => b.ovr - a.ovr), depth = same.filter(q => q.ovr >= p.ovr - 1).length, all = men.filter(q => q.ovr > p.ovr).length, age = L.people.age(p);
    let k = 1 + (depth === 0 ? .12 : depth === 1 ? 0 : -.22) + (own ? .08 : 0) + (mode < 0 && age > 30 ? -.25 : mode > 0 && age > 28 ? .06 : 0) + (all > 8 ? -.15 : 0) + clamp(.9 - contracts.payroll(t) / s.cap, 0, .25) * .8 + ((p.id * 31 + t * 17 + s.season * 7) % 21 - 10) / 100; const late = s.day > 7 && p.cold > 4, like = Math.min(this.ask(p) * clamp(k, .5, 1.3), maximum(p.exp, s.cap)), pay = contracts.payroll(t), l = contracts.lines, least = contracts.least(p); // each club has its own eye for him
    if (like > least * 1.3 && pay + like > (own && p.ovr - (s.tide || 0) >= 86 ? l.apron2 * 1.2 : own && p.ovr >= 83 ? l.apron2 * 1.1 : own && p.ovr >= 78 || mode > 0 ? l.apron2 : l.tax * 1.02)) return null; if (p.ovr < 70 && men.length >= 14 && p.pot < 76) return null;
    // an apron it may not cross has to leave room for its own better men, who haven't signed yet
    const saved = s.phase === 'fa' ? contracts.holds(t).filter(q => q !== p && q.ovr >= 80 && q.ovr > p.ovr).reduce((a, q) => a + this.price(q), 0) : 0;
    const ways = contracts.ways(t, p).filter(w => pay + saved + Math.max(least, Math.min(w.max, like)) + contracts.keep(t) <= Math.min(w.hard ? l[w.hard] : Infinity, contracts.ceiling(t))), order = ['min', 'bird', 'space', 'room', 'tmle', 'bae', 'mle'], able = ways.filter(w => w.max >= like * .82).sort((a, b) => order.indexOf(a.how) - order.indexOf(b.how))[0] || (late ? ways.sort((a, b) => b.max - a.max)[0] : null); if (!able) return null; // late in the summer he listens to anybody
    // a man who has to settle for far less than he is worth tries again next summer
    const amount = Math.round(clamp(like, least, able.max)), years = amount <= least * 1.05 || amount < this.price(p) * .6 ? 1 : Math.min(able.years, this.years(p)); return { t, pay: amount, years, opt: years > 2 && p.ovr > 82 ? 'player' : null, way: able };
  }
  // what the offer is worth to him: money first, then the club
  appeal(p, b) { const total = b.pay * (1 + Math.min(b.years, 4) * .025); return total * (1 + this.pull(p, b.t) * .10 * (1 + trait(p, 'loyal') * .5) + (p.rights === b.t ? (p.mor - 55) * .002 + trait(p, 'loyal') * .05 : 0) + (b.t === this.L.s.user ? this.L.locker.worth(p, b.vow) : 0)); }
  // A star nobody has room for: the club he likes best that can send enough contracts away to make room does so, and signs him.
  makeRoom(p) {
    const { L } = this, { s, contracts: C, trades: T } = L, clubs = s.teams.map(t => t.id).filter(t => t !== L.boss && (this.mode(t) >= 0 || L.people.age(p) < 29) && L.roster(t).length < 21).sort((a, b) => this.pull(p, b) - this.pull(p, a)), most = s.day > 7 ? Math.min(4, this.value(p) * .25) : 2; // most: how good a man they would let go to have him
    for (const t of clubs) {
      const ask = this.ask(p, t), deals = []; let need = ask - C.room(t), n = L.roster(t).length + C.holds(t).length;
      if (need > 0) for (const x of L.roster(t).filter(q => C.salary(q) > s.cap * .03 && q.ovr < p.ovr - 3 && this.value(q, t) < most && !T.barred(q)).sort((a, b) => this.value(a, t) - this.value(b, t))) { const d = this.dump(x, t, deals); if (d) { deals.push(d); if ((need -= C.salary(x) - (n-- > 12 ? 0 : minimum(0, s.cap))) <= 0 || deals.length > 2) break; } }
      if (need > 0 || this.matches(p, { pay: ask, years: this.years(p) })) continue; for (const d of deals) if (T.legal(d) && T.judge(d, 1).ok) T.make(d);
      const fit = C.how(t, p, ask, this.years(p)); if (fit.way) { this.agree(p, t, { pay: ask, years: this.years(p), opt: 'player' }, fit.way); return true; } if (deals.length) return false;
    } return false;
  }
  // a trade that sends man x of club t, who is no great loss, to somebody with room for him, with as many first-round picks as that takes. deals: those it means to make as well
  dump(x, t, deals) {
    const { L } = this, { s, contracts: C, trades: T } = L, sent = deals.flatMap(d => d.picks[0]), mine = T.loose(t).filter(k => k.r === 1 && !sent.includes(k.id)).slice(0, 5), legal = d => T.legal(d) && !T.stepien(t, [...sent, ...d.picks[0]], []);
    for (const { id: u } of s.teams) { if (u === t || u === L.boss || deals.some(d => d.t[1] === u) || C.room(u) < C.salary(x) || L.roster(u).length > 16) continue; const back = T.picksOf(u).find(k => k.r === 2); if (!back) continue; const d = { t: [t, u], men: [[x.id], []], picks: [[], [back.id]] }; if (legal(d) && T.judge(d, 1).ok) return d; for (const k of mine) { d.picks[0].push(k.id); if (!legal(d)) d.picks[0].pop(); else if (T.judge(d, 1).ok) return d; else if (d.picks[0].length > 1) break; } } return null;
  }
  // the days a man takes to hear everybody out before he signs anywhere
  wait(p) { return p.ovr >= 80 ? 2 : p.ovr >= 76 ? 1 : 0; }
  // One day of free agency. The user's offers are in s.bids: { id: { pay, years, opt } }. Returns what the user has to settle.
  day() {
    const { L } = this, { s, dice, contracts } = L, clubs = dice.shuffle(s.teams.map(t => t.id).filter(t => t !== L.boss || s.settings.gm)); let deals = 0;
    // while stars are still to be had, a club with room for one keeps it. hopes: what each of them asks
    const big = q => q.tid === -1 && !q.sheet && this.price(q) > s.cap * .16, hopes = s.day < 9 ? this.agents().filter(big) : [];
    for (const p of this.agents()) {
      if (p.tid !== -1) continue; const mine = s.bids[p.id]; if (p.sheet) continue; const ready = s.day >= this.wait(p) && dice.chance(s.day > 9 ? .75 : p.ovr >= 80 ? .45 : .33); if (!ready) continue; // he hears everybody out first
      let best = null; const lesser = hopes.length && !big(p); for (const t of clubs) { const b = this.bid(t, p); if (b && lesser && b.way.how === 'space' && p.rights !== t) { const room = contracts.room(t); if (hopes.some(q => { const ask = q.tid === -1 && !q.sheet ? this.price(q) * .95 : Infinity; return room >= ask && room - b.pay < ask; })) continue; } if (b && (b.pay >= this.ask(p, t) * .90 || s.day > 7 && p.cold > 4)) { b.v = this.appeal(p, b); if (!best || b.v > best.v) best = b; } }
      if (mine) { const look = this.weigh(p, s.user, mine), fit = contracts.how(s.user, p, mine.pay, mine.years); if (!fit.way) { delete s.bids[p.id]; L.news('mine', phrase('Your offer to {name} is off: {why}', { name: `${p.first} ${p.name}`, why: small(fit.why) }), [s.user], [p.id]); } else { const v = this.appeal(p, { ...mine, t: s.user }); if (look.score >= .97 && (!best || v >= best.v * .985)) { this.agree(p, s.user, mine, fit.way); continue; } if (!best) continue; } }
      if (best) { this.agree(p, best.t, best, best.way); deals++; } else p.cold = (p.cold || 0) + 1; // nobody came near his price, so it falls
    }
    for (const p of this.agents()) if (s.day >= (p.rfa ? 7 : 3) && !p.sheet && !s.bids[p.id] && p.cold > 1 && this.price(p) > s.cap * .16) this.makeRoom(p); return deals;
  }
  // He says yes. A restricted free agent's old club may match, and then he stays.
  // how a restricted man's own club would match an offer to him, or null. The user's club speaks for itself
  matches(p, deal) { const { contracts: C } = this.L, own = p.rights; if (!p.rfa || own == null || own === this.L.boss) return null; const ok = C.how(own, p, deal.pay, Math.min(deal.years, 4)); return ok.way && deal.pay <= this.price(p) * 1.12 && C.payroll(own) + deal.pay < C.lines.apron2 && this.L.roster(own).length < 17 ? ok.way : null; }
  agree(p, t, deal, way) {
    const { L } = this, { s, contracts } = L; if (p.rfa && p.rights !== t && p.rights != null) { const own = p.rights; if (own === L.boss) { p.sheet = { t, pay: deal.pay, years: deal.years, opt: deal.opt, raise: way.raise, day: s.day }; L.news('mine', phrase('{name} has signed an offer sheet with the {team}. You have two days to match it.', { name: `${p.first} ${p.name}`, team: L.clubs[t].nick }), [t, own], [p.id]); return; }
      const ok = this.matches(p, deal); if (ok) { contracts.sign(p, own, deal, { ...ok, raise: way.raise }); delete s.bids[p.id]; L.news('sign', phrase('The {team} match the {other}’s offer and keep {name}.', { team: L.clubs[own].nick, other: L.clubs[t].nick, name: `${p.first} ${p.name}` }), [own, t], [p.id]); return; } }
    this.close(p, t, deal, way);
  }
  close(p, t, deal, way) { const { L } = this, { s } = L; if (t !== L.boss) this.trim(t, ROSTER.camp - 1); const had = s.bids[p.id], stays = p.rights === t, v = { name: `${p.first} ${p.name}`, team: L.clubs[t].nick, deal: L.pact({ ...deal, raise: way.raise }) }, news = stays ? phrase('{name} stays with the {team}: {deal}.', v) : phrase('{name} signs with the {team}: {deal}.', v); delete s.bids[p.id]; delete p.sheet; L.contracts.sign(p, t, deal, way); if (deal.vow && t === s.user) L.locker.give(p, deal.vow); L.news(t === s.user || had ? 'mine' : 'sign', had && t !== s.user ? phrase('{news} He turned you down.', { news }) : news, [t], [p.id], p.ovr); }
  // an offer sheet for the user's restricted free agent: match it or let him go
  answer(p, match) { const { L } = this, { s, contracts } = L, o = p.sheet; if (!o) return { why: phrase('There is no offer to match.') }; if (match) { const fit = contracts.how(s.user, p, o.pay, Math.min(4, o.years)); if (!fit.way) return fit; this.close(p, s.user, o, { ...fit.way, raise: o.raise ?? .05 }); return {}; } const w = contracts.how(o.t, p, o.pay, o.years).way; if (w) this.close(p, o.t, o, w); else { delete p.sheet; p.rfa = false; } return {}; }
  // --------------------------------------------------------------- keeping the other clubs' rosters legal
  // the man a club would miss least
  spare(t) { return this.L.roster(t).reduce((a, b) => this.worth(b) < this.worth(a) ? b : a); }
  // the more he is still owed, the dearer it is to let him go
  worth(p) { return this.talent(p.ovr) + (this.L.people.age(p) < 24 ? this.talent(p.pot) * .5 : 0) + (p.con ? this.L.contracts.sure(p, Math.max(this.L.s.season, p.con.from)).reduce((a, y) => a + y, 0) : 0) / this.L.s.cap * 7 + (p.vow && p.vow.k === 'stay' ? 99 : 0) + (this.L.career.is(p) ? 999 : 0); } // the front office keeps the user's promises
  trim(t, max) { while (this.L.roster(t).length > max) this.L.contracts.waive(this.spare(t)); }
  // Fill the roster up to so many. Under a hard cap that may take a newcomer, who costs least
  fill(t, min) { const { L } = this; for (let i = 0; L.roster(t).length < min && i < 20; i++) { const men = L.roster(t); const l = this.agents().filter(p => !p.inj && !p.sheet && !L.s.bids[p.id] && L.contracts.payroll(t) + L.contracts.least(p) <= L.contracts.ceiling(t)).slice(0, 40); if (!l.length) { if (men.length >= L.fewest(t) && L.rotation.fit(t).length >= ROSTER.dress) break; const p = L.people.create(L.dice.int(5), 22 + L.dice.int(3), 67 + L.dice.int(4), 70); p.exp = 0; l.push(p); } const need = p => p.ovr - men.filter(q => q.pos === p.pos).length * 1.6, p = l.reduce((a, b) => need(b) > need(a) ? b : a); this.hire(p, t); L.news('sign', phrase('The {team} sign {name}.', { team: L.clubs[t].nick, name: `${p.first} ${p.name}` }), [t], [p.id], p.ovr); } }
  // The good men nobody has signed by camp: whichever club they would help most and that can pay them takes them for a year
  invite() { const { L } = this, { s, contracts: C } = L; for (const p of this.agents()) { if (p.ovr < 76 || p.sheet || s.bids[p.id]) continue; const t = L.dice.shuffle(s.teams.filter(x => x.id !== L.boss && x.men.length < 17 && C.payroll(x.id) + this.ask(p, x.id) < C.lines.tax && C.ways(x.id, p).some(w => !w.hard && w.max >= this.ask(p, x.id) || w.hard && w.max >= this.ask(p, x.id) && C.payroll(x.id) + this.ask(p, x.id) < Math.min(C.lines[w.hard], C.ceiling(x.id))))).sort((a, b) => L.roster(a.id).filter(q => q.pos === p.pos && q.ovr >= p.ovr).length - L.roster(b.id).filter(q => q.pos === p.pos && q.ovr >= p.ovr).length)[0]; if (t) { this.hire(p, t.id); L.news('sign', phrase('{name} signs with the {team} for the season.', { name: `${p.first} ${p.name}`, team: L.clubs[t.id].nick }), [t.id], [p.id], p.ovr); } } }
  // one season for a man still without a club: what he asks, or as near to it as the rules let the club go
  hire(p, t) { const { contracts: C } = this.L, pay = C.payroll(t), l = C.lines, least = C.least(p), ask = this.ask(p, t), w = C.ways(t, p).filter(x => pay + Math.min(ask, x.max) + C.keep(t) <= Math.min(x.hard ? l[x.hard] : Infinity, C.ceiling(t))).sort((a, b) => Math.min(b.max, ask) - Math.min(a.max, ask))[0]; const min = { how: 'min', raise: .05 }; if (!w || ask <= least * 1.05 || pay + ask > l.tax) C.sign(p, t, { pay: least, years: 1 }, min); else C.sign(p, t, { pay: Math.round(Math.max(least, Math.min(ask, w.max))), years: 1 }, w); }
}
