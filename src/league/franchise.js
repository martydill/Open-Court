import { WOMEN } from '../mode.js';
// A league you run a club in. Franchise holds the saved state (s, plain data that can be stored as it is) and moves it through the year:
// pre (camp and preseason) -> reg (the season) -> post (playoffs) -> end (the season in review) -> draft -> opts (options) -> fa (free agency) -> pre again.
// The rules of each area live in the parts it is made of: L.contracts, L.market, L.trades and so on.
import { TEAMS, STYLE, migrateDunk } from '../game/league.js';
import { USUAL, gameOf } from '../game/lengths.js';
import { BODIES, remake } from '../game/physique.js';
import { clamp } from '../math.js';
import { Dice } from './dice.js';
import { CAP, ROSTER, DAYS, DEADLINE, TRADEABLE, PLAYIN, CAMP, cost, dateOf, minimum, maximum, rookieScale, seasonName } from './rules.js';
import { schedule } from './schedule.js';
import { People } from './people.js';
import { depth, founders, unsigned } from './founders.js';
import { Contracts, until } from './contracts.js';
import { Market } from './market.js';
import { Trades } from './trades.js';
import { Picks, guardName } from './picks.js';
import { Medical } from './medical.js';
import { Rotation } from './rotation.js';
import { Books, record, greatness, HALL } from './books.js';
import { Stats } from './stats.js';
import { Charts } from './charts.js';
import { Records, empty } from './records.js';
import { Playoffs } from './playoffs.js';
import { Preseason } from './preseason.js';
import { Cup } from './cup.js';
import { Weekend } from './weekend.js';
import { Form } from './form.js';
import { Draft } from './draft.js';
import { Owner } from './owner.js';
import { Staff } from './staff.js';
import { Locker, trait } from './locker.js';
import { Training, WEEKS } from './training.js';
import { Career } from './career.js';
import { simulate, settle } from './live.js';
import { english, phrase, small, told, tr } from '../i18n.js';
export const VERSION = 1, FIRST = 2026, AHEAD = 7, SUMMER = 21; // SUMMER: days of free agency that are played out
const PHASES = ['pre', 'reg', 'post', 'end', 'draft', 'opts', 'fa'];
export class Franchise {
  // What a saved league can't be without. Throws when something is wrong. What is missing only because a league was saved long ago is put right below
  static check(s) {
    const object = x => !!x && typeof x === 'object' && !Array.isArray(x), bad = what => { throw new Error(`not a league: ${what}`); }; if (!object(s) || !object(s.players) || !Object.values(s.players).every(object)) bad('players'); if (!Array.isArray(s.teams) || s.teams.length !== TEAMS.length) bad('teams'); if (!s.teams.every((t, i) => object(t) && t.id === i && Array.isArray(t.men) && t.men.every(id => Object.hasOwn(s.players, id)))) bad('rosters');
    if (!Number.isInteger(s.user) || !TEAMS[s.user]) bad('whose it is'); if (!PHASES.includes(s.phase) || !Number.isInteger(s.season) || !Number.isInteger(s.day)) bad('the date'); if (!object(s.settings)) bad('settings'); if (!Career.check(s)) bad('the career'); return s;
  }
  constructor(state) {
    for (const p of Object.values(state.players)) { migrateDunk(p.a); if (p.was?.a) migrateDunk(p.was.a); }
    if (state.bodies !== BODIES) { for (const p of Object.values(state.players)) p.look.b = remake(p); state.bodies = BODIES; } // saved with bodies of an older kind
    state.extra ||= []; state.settings.stopEvent ??= true; // saved before there was a cup
    if (state.settings.len === 180) state.settings.len = gameOf(1); else if (state.settings.len === 300) state.settings.len = gameOf(USUAL); // saved when the choice was the length of the whole game: 3 minutes, or 5 unless the user had changed it
    state.map ||= TEAMS.map(t => [Math.floor(t.id / 15), Math.floor(t.id / 5) % 3]); // or before the user could move clubs to other divisions
    this.s = state; this.align(); this.dice = new Dice(state); this.flags = []; this.ranks = null; // flags: things the user should hear about before more days go by
    this.people = new People(this); this.contracts = new Contracts(this); this.market = new Market(this); this.trades = new Trades(this); this.picks = new Picks(this); this.medical = new Medical(this); this.rotation = new Rotation(this); this.books = new Books(this); this.stats = new Stats(this); this.charts = new Charts(this); this.records = new Records(this); this.playoffs = new Playoffs(this); this.preseason = new Preseason(this); this.cup = new Cup(this); this.weekend = new Weekend(this); this.form = new Form(this); this.draft = new Draft(this); this.owner = new Owner(this); this.staff = new Staff(this); this.locker = new Locker(this); this.training = new Training(this); this.career = new Career(this); this.people.redress(); this.reindex(); if (!state.staff && state.teams[0].men.length) this.staff.found(); // saved before clubs had staff
    if (state.teams[0].men.length && state.teams[0].chem == null) this.locker.settle(1); // or before anybody asked how men get on
    if (!state.records) this.records.start(); // or before there were records
  }
  // The clubs as TEAMS has them, but each in the conference and division it is in here. The user may move clubs about while a season is on, and this league goes along with that when the next one begins
  align() { this.clubs = TEAMS.map((t, i) => Object.create(t, { conf: { value: this.s.map[i][0], enumerable: true }, div: { value: this.s.map[i][1], enumerable: true } })); }
  // --------------------------------------------------------------- looking things up
  roster(t) { return this.s.teams[t].men.map(id => this.s.players[id]); }
  get mine() { return this.s.teams[this.s.user]; }
  // the club the user makes the decisions for: his own, or none (-1) when he is one of its players; see career.js
  get boss() { return this.s.me ? -1 : this.s.user; }
  style(t) { return STYLE[this.s.teams[t].style]; }
  now() { return dateOf(this.s); }
  star(t) { return Math.max(60, ...this.roster(t).map(p => p.ovr)); }
  // what a contract comes to and what a pick is called: pact and picked as lines to save, the others in words
  pact({ pay, years, opt, raise = .05 }) { const deal = phrase({ one: '{sum} over {n} year', other: '{sum} over {n} years' }, { sum: cost(this.contracts.spread(pay, years, raise).reduce((a, b) => a + b, 0)), n: years }); return opt === 'player' ? phrase('{deal}, player option', { deal }) : opt ? phrase('{deal}, team option', { deal }) : deal; }
  terms(o) { return told(this.pact(o)); }
  // term: how many places are protected, or 'swap', when it is changing hands on those terms
  picked(k, term) {
    const prot = term ?? (k.own !== k.from ? k.prot : null), from = k.from !== k.own && this.clubs[k.from].abbr, guard = typeof prot === 'number' && guardName(prot), year = k.y; if (term === 'swap') return phrase('{year} first-round swap', { year }); const pick = k.r === 1 ? phrase('{year} first-round pick', { year }) : phrase('{year} second-round pick', { year });
    return from && guard ? phrase('{pick} ({from}, {guard})', { pick, from, guard }) : from || guard ? phrase('{pick} ({more})', { pick, more: from || guard }) : pick;
  }
  pickName(k, term) { return told(this.picked(k, term)); }
  // how strong a club is with everybody fit, on the ratings scale
  power(t) { return this.powers()[t]; }
  powers() { if (!this.ranks) this.ranks = this.s.teams.map(t => depth(this.roster(t.id))); return this.ranks; }
  averagePower() { return this.powers().reduce((a, b) => a + b, 0) / TEAMS.length; }
  powerRank(t) { const l = this.powers(), v = l[t]; return 1 + l.filter((x, i) => x > v || x === v && i < t).length; } // 1 is the best
  standing(conf) { return this.books.table(conf); }
  // --------------------------------------------------------------- fixtures by day and by club
  reindex() { this.byDay = new Map(); for (const g of [...this.s.games || [], ...this.s.extra]) this.index(g); }
  index(g) { if (!this.byDay.has(g.d)) this.byDay.set(g.d, []); this.byDay.get(g.d).push(g); }
  on(d) { return this.byDay.get(d) || []; }
  // the user's game today, if it hasn't been played
  today() { const { s } = this; return ['pre', 'reg', 'post'].includes(s.phase) ? this.on(s.day).find(g => g.hs == null && (g.h === s.user || g.a === s.user)) || null : null; }
  nextGame() { const { s } = this; let best = null; for (const g of [...s.extra, ...s.games]) if (g.hs == null && (g.h === s.user || g.a === s.user) && (!best || g.d < best.d)) best = g; return best; }
  // whether there are games to let days go by for
  get moving() { const { s } = this; return s.phase === 'reg' || s.phase === 'post' || this.preseason.left; }
  // --------------------------------------------------------------- news. kind: mine, offer, injury, trade, sign, waive, draft, award, night, series
  news(kind, text, teams = [], people = [], weight = 0) { const { s } = this; s.news.unshift({ id: s.nextId++, at: this.now(), kind, text, teams, people, weight }); if (s.news.length > 420) s.news.length = 420; }
  flag(kind, text) { this.flags.push({ kind, text }); }
  // --------------------------------------------------------------- moving a man to a club, or to nobody (-1)
  move(p, t) {
    const { s } = this; if (p.tid >= 0) { const old = s.teams[p.tid]; old.men = old.men.filter(id => id !== p.id); this.rotation.dirty(p.tid); p.lastTid = p.tid; if (p.tid !== t) this.locker.gone(p); } if (p.tid !== t && p.tid !== -1) p.block = false; p.tid = t; this.ranks = null; if (t < 0) return; if (p.home !== t || p.came == null) { p.home = t; p.came = this.now(); } s.teams[t].men.push(p.id); if (p.inj) p.inj.play = false; this.rotation.dirty(t); this.people.suitUp(p, t); delete s.bids[p.id]; if (this.career.is(p)) this.career.moved(t);
  }
  // --------------------------------------------------------------- a day of the season
  // live: how the user's game on the floor went, if he played it (see live.js); otherwise it is simulated like the rest. Returns the day's games.
  playDay(live) {
    const { s } = this, mine = this.today(), games = this.on(s.day).filter(g => g.hs == null); if (mine) { const why = this.barred(); if (why) return { why }; }
    for (const g of games) { for (const t of [g.h, g.a]) if (t !== this.boss) this.cut(t); for (const t of [g.h, g.a]) if (t !== this.boss && (this.roster(t).length < this.fewest(t) || this.rotation.fit(t).length < ROSTER.dress)) this.cover(t); const own = g === mine && live, r = own ? this.career.square(g, settle(this, g, live), live) : simulate(this, g); this.books.enter(g, r); if (own) this.hurt(live.hurt || []); else this.injuries(r, g.pre ? .5 : 1); if (g === mine) this.career.played(g, r, own); this.owner.gate(g); if (g.po) this.playoffs.result(g); }
    this.night(); return { games, mine };
  }
  // risk: how hard they went at it
  injuries(r, risk) { for (const q of r.box.flat()) this.tell(this.people.get(q.id), this.medical.roll(this.people.get(q.id), q.min * risk)); }
  hurt(list) { for (const o of list) { const p = this.people.get(o.id); this.tell(p, this.medical.hurt(p, o.injury)); } }
  tell(p, j) { if (j && this.boss < 0) { if (this.career.is(p)) this.flag('injury', phrase('You are hurt: {what}, {out}.', { what: small(phrase(j.name)), out: this.medical.away(j) })); return; } if (j && p.tid === this.s.user && this.rotation.auto && (p.ovr >= 78 && j.days > 3 || p.ovr >= 72 && j.days > 14)) this.flag('injury', phrase('{name}: {what}, {out}.', { name: `${p.first} ${p.name}`, what: small(phrase(j.name)), out: this.medical.away(j) })); }
  // how many men a club may have: one more for each man who can't play beyond the sixth, as many as three
  places(t) { return ROSTER.max + clamp(this.roster(t).length - this.rotation.fit(t).length - 6, 0, 3); }
  // and how few: one less for a hard-capped club that can't pay even a newcomer the minimum
  fewest(t) { const { contracts: C } = this; return C.payroll(t) + C.least({ exp: 0 }) > C.ceiling(t) ? ROSTER.min - 1 : ROSTER.min; }
  // down to that many. Letting an injured man go may cost the place he was the reason for, so it counts again each time
  cut(t) { while (this.roster(t).length > this.places(t)) this.market.trim(t, this.roster(t).length - 1); }
  // a club short of men signs whoever is about
  cover(t) {
    if (this.roster(t).length < this.fewest(t)) this.market.fill(t, this.fewest(t));
    // with no place free, the injured man who would be missed least makes way for one who can play
    for (let i = 0; i < 12 && this.rotation.fit(t).length < ROSTER.dress; i++) { while (this.roster(t).length >= this.places(t)) { const hurt = this.roster(t).filter(p => p.inj).sort((a, b) => this.market.worth(a) - this.market.worth(b))[0]; if (!hurt) return; this.contracts.waive(hurt); } this.market.fill(t, this.roster(t).length + 1); }
  }
  // after the last game of the day
  night() {
    const { s } = this; this.medical.pass(1); s.offers = s.offers.filter(o => o.until > this.now()); if (s.phase === 'reg') {
      if (s.day % 7 === 6) { this.people.stir(); this.locker.week(); this.restless(); this.staff.week(); this.career.meet(); this.career.week(); } if (s.day % WEEKS === WEEKS - 1) this.training.month(); if (s.day % 3 === 0) this.pickUps(); this.trades.day(); this.cup.night(s.day); this.weekend.night(s.day); this.form.night(s.day); if (s.day === DEADLINE - 1 && this.boss >= 0) this.flag('deadline', phrase('Today is the last day for trades.')); if (s.day === DEADLINE) { s.offers = []; this.news('mine', phrase('The trade deadline has passed.'), []); }
      if (s.day === TRADEABLE - 1) this.news('sign', phrase('Men who signed in the summer can now be traded.'), []); if (++s.day >= DAYS) { this.books.awards(); this.records.year(); s.phase = 'post'; s.day = PLAYIN; s.offers = []; this.playoffs.start(); this.flag('post', phrase('The regular season is over.')); }
    } else if (s.phase === 'pre') s.day++; else if (s.phase === 'post') { const inIt = this.playoffs.alive(s.user), champion = this.playoffs.next(s.day); s.day++; if (champion) this.finish(); else if (!inIt && this.playoffs.alive(s.user)) this.flag('round', phrase('The next round is set.')); }
  }
  // a man unhappy enough asks out
  restless() { for (const p of this.people.all) if (p.tid >= 0 && p.ovr >= 78 && p.mor < 47 - trait(p, 'loyal') * 7 && !p.asked && !this.career.is(p) && this.s.day < DEADLINE - 5 && this.dice.chance(.02 + Math.max(0, 47 - p.mor) * .012)) { p.asked = true; const mine = p.tid === this.s.user; this.news(mine ? 'mine' : 'trade', phrase('{name} has asked the {team} for a trade.', { name: `${p.first} ${p.name}`, team: this.clubs[p.tid].nick }), [p.tid], [p.id], 88); if (mine && this.boss >= 0) this.flag('ask', phrase('{name} has asked for a trade.', { name: `${p.first} ${p.name}` })); } }
  // good men without a club don't stay that way
  pickUps() { const { s } = this, p = this.market.agents().find(q => !q.inj && !s.bids[q.id] && q.ovr >= 71); if (!p || !this.dice.chance(.5)) return; const t = this.dice.shuffle(s.teams.filter(x => x.id !== this.boss && x.men.length < ROSTER.max)).find(x => { const l = this.roster(x.id).sort((a, b) => a.ovr - b.ovr); return l[Math.min(4, l.length - 1)].ovr < p.ovr && this.contracts.payroll(x.id) + this.contracts.least(p) < this.contracts.ceiling(x.id); }); if (!t) return; this.market.hire(p, t.id); this.news('sign', phrase('The {team} sign {name} for the rest of the season.', { team: this.clubs[t.id].nick, name: `${p.first} ${p.name}` }), [t.id], [p.id], p.ovr); }
  // why the user can't play a game with the roster he has, or ''
  illegal() { if (this.boss < 0) return ''; const n = this.mine.men.length, most = this.places(this.s.user), least = this.fewest(this.s.user), fit = this.rotation.fit(this.s.user).length; return n > most ? tr('You have {n} players. Waive or trade {over} to get down to {most}.', { n, over: n - most, most }) : n < least ? tr('You have {n} players and need at least {least}. Sign {more} more.', { n, least, more: least - n }) : this.unfit(fit); }
  unfit(n) { return n < ROSTER.dress ? tr('Only {n} of your men are fit to play. You need {least}.', { n, least: ROSTER.dress }) : ''; }
  // the same for a game today. In preseason the roster may still be too long or too short
  barred() { if (this.boss < 0) return ''; const fit = this.rotation.fit(this.s.user).length; return this.s.phase !== 'pre' ? this.illegal() : this.unfit(fit); }
  // the front office puts the roster right by itself
  tidy() { const { s } = this, t = s.user; if (s.phase === 'fa') this.market.trim(t, ROSTER.camp); else this.cut(t); this.market.fill(t, this.fewest(t)); if (this.rotation.fit(t).length < ROSTER.dress) this.cover(t); }
  // --------------------------------------------------------------- through the year
  open() { const { s } = this; if (s.phase !== 'pre') return ''; const why = this.illegal() || this.preseason.finish() || this.illegal(); if (why) return why; for (const t of s.teams) if (t.id !== this.boss) { this.market.trim(t.id, ROSTER.max); this.market.fill(t.id, this.fewest(t.id)); } this.pass('reg', 0); for (const t of s.teams) t.hope = this.hope(t.id); s.goal = this.owner.goal(); this.career.brief(); return ''; }
  hope(t) { return Math.round(clamp(41 + (this.power(t) - this.averagePower()) * 4.5, 16, 64) * (WOMEN ? 44 / 82 : 1)); }
  // the calendar jumps to another part of the year, and the injured get that much better
  pass(phase, day = 0) { const { s } = this, was = this.now(); s.phase = phase; s.day = day; const n = (this.now() - was) / 864e5; if (n > 0) this.medical.pass(n); this.rotation.memo.clear(); }
  finish() {
    const { s } = this, P = s.playoffs, last = P.series.find(x => x.r === 4), t = this.mine, boss = this.staff.at(P.champion, 'coach'); if (boss) { boss.titles++; boss.acc.push(`${english('Champion')} ${s.season + 1}`); } this.pass('end'); s.review = this.boss < 0 ? this.career.review() : this.owner.review(); s.history.push({ y: s.season, champ: P.champion, second: last.lost, score: `${Math.max(...last.w)}-${Math.min(...last.w)}`, fmvp: this.named(P.mvp), mvp: this.named(s.awards.mvp), dpoy: this.named(s.awards.dpoy), roy: this.named(s.awards.roy), six: this.named(s.awards.six), mip: this.named(s.awards.mip), coach: s.awards.boss, cup: s.cup && s.cup.champ, cmvp: s.cup && this.named(s.cup.mvp), amvp: s.weekend && s.weekend.game ? this.named(s.weekend.game.mvp) : null, user: s.user, w: t.w, l: t.l, got: this.playoffs.round(s.user) }); this.locker.close(); this.staff.verdicts(); this.flag('end', phrase('The {team} are champions.', { team: this.clubs[P.champion].nick }));
  }
  named(id) { const p = this.people.get(id); return p ? { id: p.id, name: `${p.first} ${p.name}`, t: p.tid >= 0 ? p.tid : p.lastTid } : null; }
  toDraft() { const { s } = this; if (s.phase !== 'end') return; if (this.career.old) this.career.retire(); for (const p of this.people.all) if (p.tid >= -1 && this.people.retires(p)) this.retire(p); this.staff.search(.5); this.pass('draft'); this.draft.lottery(); this.trades.eve(); if (!this.draft.done) this.trades.clock(); if (this.boss < 0) this.draft.run(true); }
  retire(p) { const { s } = this, c = this.books.career(p), hall = greatness({ ...c, acc: p.acc }) >= HALL; if (hall || p.ovr > 77 || c.pts > 8000) this.news('award', hall ? phrase('{name} retires at {n} and goes into the Hall of Fame.', { name: `${p.first} ${p.name}`, n: this.people.age(p) + 1 }) : phrase('{name} retires at {n}.', { name: `${p.first} ${p.name}`, n: this.people.age(p) + 1 }), p.tid >= 0 ? [p.tid] : [], [], hall ? 95 : 70); if (c.pts > 6000 || p.acc.length > 2 || this.records.lasting(p, c)) s.legends.push({ name: `${p.first} ${p.name}`, pos: p.pos, y: s.season, t: p.tid >= 0 ? p.tid : p.lastTid, gp: c.gp, pts: c.pts, reb: c.reb, ast: c.ast, stl: c.stl, blk: c.blk, tpm: c.tpm, acc: p.acc.slice() }); this.staff.join(p, c); this.move(p, -1); delete s.players[p.id]; s.offers = []; }
  // options and offers to keep restricted free agents
  toOptions() {
    const { s } = this; if (s.phase !== 'draft' || !this.draft.done) return; this.staff.search(.5); this.draft.close(); this.pass('opts'); s.todo = []; const y = s.season + 1; for (const p of this.people.all) {
      if (p.tender) p.tender = false; // last year's qualifying offer, if he signed for longer instead
      const c = p.con; if (!c || p.tid < 0 || c.from > s.season || this.career.is(p)) continue; const i = y - c.from, mine = p.tid === this.boss; if (c.opt === 'player' && i === c.optAt) { const out = this.market.price(p) > c.y[i] * 1.06 && this.dice.chance(.9); if (out) c.y.length = i; c.opt = null; if (mine || p.ovr > 82) this.news(mine ? 'mine' : 'sign', out ? phrase('{name} turns down his option and will be a free agent.', { name: `${p.first} ${p.name}` }) : phrase('{name} takes up his player option.', { name: `${p.first} ${p.name}` }), [p.tid], [p.id], p.ovr); }
      else if (c.opt === 'team' && i >= c.optAt && i < c.y.length) { const keep = this.market.price(p) + (this.people.age(p) < 24 ? (p.pot - p.ovr) * s.cap * .006 : 0) >= c.y[i] * .92; if (mine) s.todo.push({ id: p.id, kind: 'option', pay: c.y[i], take: keep }); else this.option(p, keep); }
      if (until(c) === s.season && !(c.opt === 'team') && (c.rookie || p.exp <= 3) && p.exp >= 1) { const pay = this.qualifying(p), keep = this.market.price(p) >= pay * .9; if (mine) s.todo.push({ id: p.id, kind: 'qualify', pay, take: keep }); else p.tender = keep; }
    }
    for (const p of this.people.all) if (p.tid >= 0 && p.tid !== this.boss && !this.career.is(p) && !this.market.extendable(p) && p.ovr >= 77 && this.dice.chance(p.mor > 55 ? .6 : .2)) { const t = p.tid, pay = Math.min(this.market.ask(p, t), this.market.extensionMax(p)), years = this.market.years(p); if (pay >= this.market.ask(p, t) * .99 && this.contracts.payroll(t, y) + pay < this.contracts.lines.apron2 * 1.03) this.market.extend(p, { pay: Math.round(pay * 1.05), years: Math.min(4, years), opt: p.ovr > 84 ? 'player' : null }); }
    this.career.options();
  }
  qualifying(p) { return Math.round(Math.max(this.contracts.salary(p) * 1.3, minimum(p.exp + 1, this.s.cap) * 1.25)); }
  option(p, keep) { const c = p.con, i = this.s.season + 1 - c.from; if (keep) { c.optAt = i + 1; if (c.optAt >= c.y.length) c.opt = null; } else { c.y.length = i; c.opt = null; } }
  // 1 July: contracts end, the cap moves and everybody without a club is free to talk
  toFreeAgency() {
    const { s } = this; if (s.phase !== 'opts') return; for (const o of s.todo) { const p = this.people.get(o.id); if (p.tid !== s.user) continue; if (o.kind === 'option') this.option(p, o.take); else p.tender = o.take; } s.todo = []; this.career.close(); this.books.close(); s.season++; this.raiseCap(); s.tide = (this.draft.best() - s.best0) * .5; this.pass('fa', 0); s.bids = {}; s.news = s.news.filter(n => n.kind === 'mine' || n.at > this.now() - 40 * 864e5);
    for (const t of s.teams) { t.used = {}; t.hard = null; t.usedSpace = false; t.dead = t.dead.filter(d => d.from + d.y.length > s.season); }
    // Undrafted free agents belong to the incoming class too. Second-round
    // minimum deals were drawn up before the new salary cap was known.
    const rookies = new Set(s.draft.class);
    for (const id of rookies) {
      const p = this.people.get(id);
      if (p?.draft?.n > TEAMS.length && p.con?.kind === 'min' && p.con.from === s.season)
        p.con.y = p.con.y.map((pay, i) => Math.max(pay, minimum(i, s.cap)));
    }
    for (const p of this.people.all) { if (p.tid < -1) continue; if (!rookies.has(p.id) && p.draft?.y !== s.season) p.exp++; if (p.tid < 0) { p.bird = 0; p.rights = null; continue; } p.bird++; const c = p.con; if (until(c) >= s.season) { if (c.next && c.from + c.next <= s.season) c.next = null; continue; } const t = p.tid; p.last = c.y[c.y.length - 1]; p.con = null; p.rfa = !!p.tender; p.tender = false; this.move(p, -1); p.rights = t; }
    // the other clubs give up their rights to men they won't pay
    for (const t of s.teams) if (t.id !== this.boss || s.settings.gm) for (const p of this.contracts.holds(t.id)) if (p.ovr < 74 || this.market.price(p) < this.contracts.hold(p) * .55) { p.rights = null; p.rfa = false; } this.owner.newYear(); this.staff.expire(); this.career.hear();
  }
  raiseCap() { this.s.cap = Math.round(this.s.cap * (1 + this.dice.range(.025, .085)) / 100) * 100; }
  renounce(p) { p.rights = null; p.rfa = false; }
  summerDay() {
    const { s } = this; if (s.phase !== 'fa') return; const gone = []; for (const p of this.market.agents()) if (p.sheet && s.day - p.sheet.day >= 2) this.market.answer(p, false);
    if (s.day >= 3) for (const t of s.teams) if (t.id !== this.boss || s.settings.gm) { const held = this.contracts.holds(t.id); if (held.length && this.contracts.room(t.id) + held.reduce((a, p) => a + this.contracts.hold(p), 0) > this.contracts.lines.mle * 1.6) for (const p of held) if (p.ovr < 80) this.renounce(p); }
    this.market.day(); if (s.day >= 14) for (const p of this.market.agents()) if (p.rfa && !p.sheet && p.rights != null && this.dice.chance(.4)) { const w = this.contracts.how(p.rights, p, Math.max(this.contracts.least(p), Math.round(p.last * 1.3)), 1).way; if (w && this.roster(p.rights).length < 17) { delete s.bids[p.id]; this.market.close(p, p.rights, { pay: Math.max(this.contracts.least(p), Math.round(p.last * 1.3)), years: 1 }, w); } }
    this.trades.day(); this.pass('fa', s.day + 1); this.career.hear(); s.offers = s.offers.filter(o => o.until > this.now()); if (this.market.agents().some(p => p.sheet)) this.flag('sheet', phrase('You have an offer sheet to match.')); if (s.day >= SUMMER) this.camp(); return gone;
  }
  // training camp: a year older, better or worse, and a new season to look forward to
  camp() {
    const { s } = this; this.career.land(); for (const p of this.market.agents()) if (p.sheet) this.market.answer(p, false); for (const t of s.teams) if (t.id !== this.boss) this.market.fill(t.id, this.fewest(t.id)); this.market.invite(); s.bids = {}; this.staff.grow(); const report = [], lean = clamp((this.draft.best() - s.best0) * .45, -.9, .9);
    for (const p of this.people.all) { if (p.tid === -2) continue; p.rights = null; p.rfa = false; p.cold = 0; const last = p.hist.filter(h => h.y === s.season - 1 && !h.po)[0], d = (this.career.is(p) ? this.career : this.people).grow(p, last ? clamp(last.min / 2600, 0, 1) : .15, lean); if (p.tid === s.user) report.push({ id: p.id, d }); p.asked = false; p.mor += (62 - p.mor) * .5; p.tir = 0; }
    for (const p of this.market.agents().slice(75)) delete s.players[p.id]; // the rest find work in another league
    s.report = report; for (let y = s.season + 1; y <= s.season + AHEAD; y++) this.makePicks(y); s.picks = s.picks.filter(k => k.y > s.season);
    this.pass('pre', -CAMP); this.fresh(); this.locker.settle(.5); const free = this.market.agents().length; for (let i = free; i < 2 * TEAMS.length; i++) this.spareMan(); for (const t of s.teams) if (t.id !== this.boss && t.men.length > ROSTER.max) this.market.trim(t.id, ROSTER.max); this.news('mine', phrase('Training camp opens for the {season} season.', { season: seasonName(s.season) }), [s.user]); this.career.brief();
  }
  // records, fixtures and the next draft class
  fresh() { const { s } = this; s.map = TEAMS.map(t => [t.conf, t.div]); this.align(); for (const t of s.teams) { Object.assign(t, record(), { hope: this.hope(t.id) }); } s.games = schedule(s.season, this.dice, this.cup.draw().map(g => g.clubs), this.clubs); this.preseason.open(); s.weekend = null; s.form = null; s.playoffs = null; s.awards = null; s.stars = null; s.review = null; s.offers = []; this.reindex(); this.ranks = null; this.market.modes = null; this.draft.open(); s.goal = this.owner.goal(); this.rotation.memo.clear(); this.training.fresh(); }
  makePicks(y) { const { s } = this; if (s.picks.some(k => k.y === y)) return; for (const t of s.teams) for (const r of [1, 2]) s.picks.push({ id: s.nextId++, y, r, from: t.id, own: t.id }); }
  spareMan() { const { dice } = this, age = 21 + dice.int(12), ovr = clamp(66 + dice.norm() * 3, 58, 73); return this.people.create(dice.int(5), age, ovr, age < 25 ? ovr + dice.next() * 8 : ovr, { exp: Math.max(0, age - 21 - dice.int(2)) }); }
  // the user is let go, or walks away, and takes over another club. The one he leaves goes back to its coach's rotation
  takeOver(t) { const { s } = this; this.locker.start(s.user); this.mine.plan = null; this.rotation.dirty(s.user); s.user = t; s.fired = false; s.trust = 55; s.offers = []; s.bids = {}; s.goal = this.owner.goal(); this.news('mine', phrase('You take charge of the {city} {team}.', { city: this.clubs[t].city, team: this.clubs[t].nick }), [t]); }
  // --------------------------------------------------------------- a new league
  // career: { man, start, club }, when the user is to be one of the players; see Career.begin
  static create({ user = 0, seed = Math.floor(Math.random() * 2 ** 31), name = '', settings = {}, career = null } = {}) {
    const s = { v: VERSION, bodies: BODIES, name, rng: seed | 0, nextId: 1, season: FIRST, phase: 'pre', day: -CAMP, user, cap: CAP, players: {}, teams: TEAMS.map(t => ({ id: t.id, men: [], plan: null, style: t.coach.style, dead: (t.owed || []).map(o => ({ id: null, name: o.name, from: FIRST, y: o.y.slice() })), used: {}, usedSpace: false, hard: null, hype: 50, books: { gate: 0 }, ...record() })), picks: [], map: TEAMS.map(t => [t.conf, t.div]), games: [], extra: [], news: [], offers: [], bids: {}, todo: [], history: [], legends: [], records: empty(FIRST), playoffs: null, awards: null, stars: null, report: null, draft: null, trust: 60, goal: null, level0: 0, settings: { len: gameOf(USUAL), diff: 'Pro', fat: true, auto: true, stopInjury: true, stopOffer: true, stopEvent: true, ...settings } }, L = new Franchise(s); L.founding(); if (career) L.career.begin(career.man, career.start, career.club); return L;
  }
  founding() {
    const { s, dice, people } = this; for (const t of TEAMS) {
      // least: a star has been around for a while, unless the user says how old he is
      const col = t.col, add = (p, age, late) => { const least = Math.min(p.ovr > 85 ? 3 : p.ovr > 82 ? 2 : p.ovr > 78 ? 1 : 0, p.age ? p.age - 19 : 9), deal = p.deal; let exp = clamp(Math.max((p.age || age) - 19 - dice.int(4), least), 0, 18); if (p.been != null || deal?.rookie) exp = p.been ?? 4 - deal.y.length; age = p.age || Math.max(age, 19 + (p.been ?? least)); const pot = Math.round(age < 27 ? clamp(p.ovr + (27 - age) * dice.range(0, late ? 1.4 : .8), p.ovr, 97) : p.ovr); Object.assign(p, { born: s.season - age, exp, pot: Math.max(p.ovr, !late && p.pot || pot), bird: Math.min(exp, 1 + dice.int(4)), gear: col.slice() }); delete p.age; delete p.been; this.move(p, t.id); this.firstDeal(p); };
      founders()[t.id].forEach((q, i) => { const { key, ...p } = q, young = i > 4 ? dice.chance(.36) : dice.chance(p.ovr < 81 ? .3 : .14); add(people.adopt({ ...p, gear: col.slice() }), young ? 20 + dice.int(4) : i > 4 ? 25 + dice.int(11) : clamp(Math.round(28.6 + dice.norm() * 3.8), 23, Math.round(37 - Math.max(0, p.ovr - 78) * .35))); });
      for (let i = 0, n = ROSTER.max - founders()[t.id].length; i < n; i++) { const young = i < 3, age = young ? 19 + dice.int(4) : 26 + dice.int(9), ovr = 71 - i * .8 + dice.norm() * 1.6; add(people.create(dice.int(5), age, ovr, ovr), age, true); }
      // Contracts the user has given stay as they are.
      const ours = new Set(this.roster(t.id).filter(p => p.deal)); for (const p of ours) delete p.deal;
      // payrolls begin near the cap. A club with half its men on rookie contracts would be far under it, so the best of them have already signed their second ones
      const { contracts: C, market } = this, least = (1.02 + dice.next() * .12) * s.cap, most = 1.32 * s.cap, sum = () => C.payroll(t.id); for (const p of this.roster(t.id).filter(q => q.con.rookie && q.exp > 0 && !ours.has(q)).sort((a, b) => market.price(b) - market.price(a))) if (sum() * 1.2 < least) p.con = { from: s.season, y: C.spread(market.price(p), 2 + dice.int(3), .05), opt: null, optAt: 0, kind: 'std' };
      const free = this.roster(t.id).filter(p => !p.con.rookie && p.con.kind !== 'min' && !ours.has(p)), goal = clamp(sum(), least, most) - sum(), base = free.reduce((a, p) => a + C.salary(p), 0); if (base) for (const p of free) p.con.y = p.con.y.map(y => Math.round(clamp(y * clamp(1 + goal / base, .7, 1.55), minimum(p.exp, s.cap), maximum(p.exp, s.cap) * 1.1)));
      // a poor club isn't a cheap one: its older men are still on the deals they got in better days, which end soon
      const goalLow = (.84 + dice.next() * .1) * s.cap; for (const p of this.roster(t.id).filter(q => !q.con.rookie && people.age(q) > 26 && !ours.has(q)).sort((a, b) => b.ovr - a.ovr).slice(0, 6)) { const gap = goalLow - sum(), was = C.salary(p); if (gap < s.cap * .01) break; const pay = Math.round(Math.min(was + gap, Math.max(was, s.cap * dice.range(.08, .16)), maximum(p.exp, s.cap))); if (pay > was) p.con = { from: s.season, y: C.spread(pay, 1 + dice.int(2), .05), opt: null, optAt: 0, kind: 'std' }; }
    }
    for (let i = 0; i < 3 * TEAMS.length; i++) this.spareMan(); for (const { key, age: known, been, deal, ...p } of unsigned()) { const age = Math.max(24 + dice.int(9), 19 + (been || 0)), is = known || age; people.adopt(p, { born: s.season - is, exp: been ?? Math.max(0, is - 21), pot: Math.max(p.ovr, p.pot || 0) }); }
    for (let y = s.season + 1; y <= s.season + AHEAD; y++) this.makePicks(y); this.staff.found(); s.level0 = this.draft.level(); s.best0 = this.draft.best(); for (const t of s.teams) t.hype = clamp(50 + (this.power(t.id) - this.averagePower()) * 7, 20, 85); this.owner.newYear(); for (const p of people.all) if (p.tid >= 0) p.came = this.now() - (p.bird + dice.range(-.7, .3)) * 365 * 864e5; this.fresh(); this.locker.settle(1);
  }
  // The contract the user or a league file gave him. Salaries within one contract change by 8% a year at most, so a bigger step is where an extension begins.
  given(p, { y, opt = null, last = 1, rookie = false }) {
    const { s, dice } = this, { cap } = s, i = Math.min(p.exp, 3), next = rookie ? -1 : y.findIndex((v, k) => k && Math.abs(v / y[k - 1] - 1) > .13), least = y[0] <= minimum(p.exp, cap) * 1.02; p.con = { from: s.season, y: y.slice(), opt, optAt: y.length - last, rookie, kind: rookie ? 'rookie' : next > 0 ? 'ext' : least ? 'min' : 'std', ...(next > 0 ? { next } : {}) }; if (rookie) p.bird = i;
    // a first-round pick was taken about where the scale pays what he gets
    const off = n => Math.abs(rookieScale(n, cap * .95 ** i)[i] - y[0]), n = rookie ? Array.from({ length: TEAMS.length }, (_, k) => k + 1).sort((a, b) => off(a) - off(b))[0] : 1 + dice.int(2 * TEAMS.length); if (rookie || p.exp > 2) p.draft = { y: s.season - p.exp, n, t: p.tid };
  }
  // the contracts everybody starts with
  firstDeal(p) {
    const { s, dice } = this, { cap } = s; if (p.deal) { this.given(p, p.deal); return; } if (p.exp < 4 && dice.chance(.8)) { const n = clamp(Math.round(33 - (p.pot - 76) * 2.4 + dice.norm() * 5), 1, TEAMS.length), y = rookieScale(n, cap * .95 ** p.exp), i = p.exp; p.con = { from: s.season - i, y, opt: i < 3 ? 'team' : null, optAt: Math.max(2, i + 1), rookie: true, kind: 'rookie' }; p.draft = { y: s.season - i, n, t: p.tid }; p.bird = i; return; }
    const pay = this.market.price(p) * dice.range(.82, 1.14), low = minimum(p.exp, cap), left = 1 + dice.int(this.people.age(p) > 32 ? 2 : 4), small = pay < low * 1.3; p.con = { from: s.season, y: this.contracts.spread(small ? low : Math.min(pay, maximum(p.exp, cap)), small ? Math.min(2, left) : left, .05), opt: !small && left > 2 && dice.chance(.3) ? 'player' : null, optAt: left - 1, kind: small ? 'min' : 'std' }; if (p.exp > 2) p.draft = { y: s.season - p.exp, n: 1 + dice.int(2 * TEAMS.length), t: p.tid };
  }
}
