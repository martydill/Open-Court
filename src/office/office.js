// Running a club: the frame around the office screens, the calendar buttons, saved leagues, and the way to the game on the floor and back.
import { $, announce, wait } from '../dom.js';
import { sound, isOn } from '../audio.js';
import { TEAMS, CONF, DIVS } from '../game/league.js';
import { depth, founders, strength } from '../league/founders.js';
import { rung } from '../league/owner.js';
import { Franchise, SUMMER } from '../league/franchise.js';
import { DEADLINE, STARS, DAYS, CUP, dayText, fullDate, seasonName } from '../league/rules.js';
import { squadFor, omens } from '../league/live.js';
import { ours } from '../game/leaguefile.js';
import { Night } from '../app/night.js';
import { saves } from '../app/saves.js';
import { h, btn, tint, logo, full, portrait } from './parts.js';
import { home } from './home.js';
import { roster, rotation } from './squad.js';
import { players } from './players.js';
import { sheet } from './player.js';
import { schedule, standings, boxScore } from './season.js';
import { sheetOf } from '../app/logview.js';
import { staff } from './staff.js';
import { trade } from './trade.js';
import { market, negotiate } from './market.js';
import { draft } from './draft.js';
import { world, club } from './world.js';
import { finance, settings } from './finance.js';
import { contract, create, progress, quit, report, self, squad, start } from './career.js';
import { nth } from '../game/log.js';
import { english, language, phrase, small, told, tr } from '../i18n.js';
const PAGES = [['home', english('Home##page'), home], ['roster', english('Roster'), roster], ['rotation', english('Rotation'), rotation], ['staff', english('Staff'), staff], ['players', english('All players'), players], ['schedule', english('Schedule'), schedule], ['standings', english('Standings'), standings], ['trade', english('Trades'), trade], ['market', english('Free agents'), market], ['draft', english('Draft'), draft], ['world', english('League'), world], ['finance', english('Finances'), finance], ['settings', english('Settings'), settings]];
const CAREER = [['home', english('Home##page'), start], ['me', english('My player'), self], ['contract', english('Contract'), contract], ['roster', english('Team'), squad], ['players', english('All players'), players], ['schedule', english('Schedule'), schedule], ['standings', english('Standings'), standings], ['world', english('League'), world], ['settings', english('Settings'), settings]]; // for one of the players, see career.js
const STAGE = { pre: english('Training camp'), reg: english('Regular season'), post: english('Playoffs'), end: english('Season review'), draft: english('Draft'), opts: english('Contract options'), fa: english('Free agency') };
const LOOK_FOR = { injury: 'stopInjury', offer: 'stopOffer', cup: 'stopEvent', stars: 'stopEvent' }; // what the user may choose not to be stopped for
// what is said of a club before the user takes it over, one for each of the owner's goals, best first
const OUTLOOK = [[english('Contender'), english('The owner expects a deep playoff run.')], [english('Contender'), english('The owner expects to win a playoff series.')], [english('Playoff club'), english('Good enough for the playoffs. Now take the next step.')], [english('On the edge'), english('A few moves away from the playoffs.')], [english('Rebuilding'), english('Low expectations, high picks and time to do it your way.')]];
export class Office {
  constructor(app) { this.app = app; this.L = null; this.id = null; this.kind = 'league'; this.page = 'home'; this.view = {}; this.running = false; this.root = $('office'); $('league').onclick = () => this.enter('league'); $('career').onclick = () => this.enter('career'); $('simrest').onclick = () => this.confirm(tr('Simulate the rest of the game?'), tr('The computer plays it out from here, and there is no way back into it.'), tr('Simulate'), () => this.simulateRest()); this.dialogs = []; this.told = null; } // told: the play-by-play of the last game on the floor, { g, sheet }. It isn't saved. kind: league, to run a club, or career, to be a player
  // --------------------------------------------------------------- in and out
  async enter(kind = this.kind) { const { app } = this; this.kind = kind; this.hush(); app.mode = 'office'; app.demo = true; app.match.show('office'); app.markers.hide(); if (this.L) { this.draw(); return; } await this.lobby(); }
  leave() { this.save(); this.shut(); this.app.portraits.forget(); this.app.portraits.close(); this.L = this.told = null; document.querySelector('.note1')?.remove(); this.root.replaceChildren(); this.app.match.menu(); }
  // the leagues there are, and the way to a new one
  async lobby() {
    let list = []; try { await this.writing; list = (await saves.all()).filter(r => !!r.head?.me === this.solo || !r.head); } catch (e) { console.warn(e); } const drop = (r, which) => btn(tr('Delete'), async e => { if (e.target.dataset.sure) { await saves.remove(r.id); this.lobby(); } else { e.target.dataset.sure = 1; e.target.textContent = tr('Delete for good?'); e.target.setAttribute('aria-label', tr('Delete for good? {what}', { what: which })); } }, 'quiet', { 'aria-label': tr('Delete {what}', { what: which }) }), time = r => new Date(r.at).toLocaleString(language()), at = r => h('small', null, tr('Saved {time}', { time: time(r) }));
    // one that is no good must not keep him from the others
    const card = r => { const t = Number.isInteger(r.head?.user) && TEAMS[r.head.user]; if (!t) return h('div', { class: 'slot lost' }, h('span', null, h('b', null, tr('This league can’t be opened')), at(r)), drop(r, tr('the league that can’t be opened, saved {time}', { time: time(r) }))); return h('div', { class: 'slot', ...tint(t) }, h('button', { type: 'button', class: 'pickup', onclick: () => this.load(r.id) }, logo(t, 64), h('span', null, h('b', null, r.head.me ? r.head.me.name : `${t.city} ${t.nick}`), h('small', null, `${r.head.me ? `${t.nick}. ${tr('Rated {n}', { n: r.head.me.ovr })}. ` : ''}${r.head.season}, ${small(tr(Object.values(STAGE).find(x => x.toLowerCase() === r.head.stage) || r.head.stage))}. ${r.head.record}`), at(r))), drop(r, `${r.head.me ? r.head.me.name : `${t.city} ${t.nick}`}, ${r.head.season}`)); };
    const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: e => { const [f] = e.target.files; e.target.value = ''; if (f) this.bring(f); } }); this.root.replaceChildren(h('div', { class: 'lobby' }, h('header', null, h('h1', null, this.solo ? tr('Career') : tr('League')), btn(tr('Main menu'), () => this.leaveLobby(), 'quiet', { 'data-back': true })), h('p', { class: 'lead' }, this.solo ? tr('Be one player: get drafted, earn your minutes, grow and see how far you come. You play only him, and the coach decides when.') : tr('Take over a club and run it: the roster, the rotation, the salary cap, trades, the draft and free agency. Play your games on the floor or simulate them.')),
      list.length ? h('div', { class: 'slots' }, list.map(card)) : null, h('div', { class: 'row' }, this.solo ? btn(tr('Start a new career'), () => create(this), 'go') : btn(tr('Start a new league'), () => this.choose(), 'go'), btn(tr('Load from a file'), () => file.click()), file)));
  }
  // whether the user is one of the players
  get solo() { return this.kind === 'career'; }
  leaveLobby() { this.root.replaceChildren(); this.app.match.menu(); }
  // which club? The strength shown is this league's own, before anything is made
  choose() {
    const pick = { t: null }, detail = h('aside', { class: 'choice' }, h('p', { class: 'none' }, tr('Pick a club to see what you would be taking on.'))), rank = founders().map((men, id) => ({ id, v: depth(men) })).sort((a, b) => b.v - a.v).map(r => r.id), word = t => OUTLOOK[rung(rank.indexOf(t.id) + 1)].map(l => tr(l)); // ranked as the owner ranks them, so that this agrees with the goal he sets
    const show = (t, b) => { pick.t = t; grid.querySelectorAll('.tm').forEach(x => x.setAttribute('aria-pressed', String(x === b))); const [a, c] = word(t), best = founders()[t.id].slice().sort((x, y) => y.ovr - x.ovr)[0]; detail.replaceChildren(h('div', { class: 'cover', ...tint(t) }, logo(t, 96), h('div', null, h('small', null, tr('{conf} Conference, {div} Division', { conf: CONF[t.conf], div: DIVS[t.conf][t.div] })), h('h2', null, `${t.city} ${t.nick}`))), h('dl', { class: 'pairs' }, h('dt', null, tr('Outlook')), h('dd', null, a), h('dt', null, tr('Best player')), h('dd', null, `${full(best)}, ${best.ovr}`), h('dt', null, tr('Coach')), h('dd', null, `${t.coach.name}, ${small(tr(t.coach.style))}`), h('dt', null, tr('Arena')), h('dd', null, t.arena.name)), h('p', null, c), btn(tr('Run the {team}', { team: t.nick }), () => this.found(t.id), 'go')); detail.scrollIntoView({ block: 'nearest' }); };
    const grid = h('div', { class: 'clubs' }, [0, 1].map(c => [h('h3', null, tr('{conf} Conference', { conf: CONF[c] })), h('div', { class: 'gr' }, TEAMS.filter(t => t.conf === c).map(t => { const b = h('button', { type: 'button', class: 'tm', 'aria-pressed': 'false' }, logo(t, 54), h('span', null, h('small', null, t.city), t.nick), h('i', null, String(strength(t.id)))); b.onclick = () => show(t, b); return b; }))])); this.root.replaceChildren(h('div', { class: 'lobby wide' }, h('header', null, h('h1', null, tr('Choose your club')), btn(tr('Back'), () => this.lobby(), 'quiet', { 'data-back': true })), h('div', { class: 'choosing' }, grid, detail))); this.root.scrollTop = 0;
  }
  async found(t) { await this.busy(tr('Drawing up contracts')); this.id = 'L' + Date.now().toString(36); this.L = Franchise.create({ user: t }); this.page = 'home'; this.view = {}; this.L.news('mine', phrase('Welcome to {city}. {goal} and the owner will be happy.', { city: TEAMS[t].city, goal: this.L.owner.goal().text }), [t]); this.changed(); }
  // man: the player he has made. start, club: see Career.begin
  async begin(man, start, club) { await this.busy(tr('Drawing up contracts')); this.id = 'L' + Date.now().toString(36); this.L = Franchise.create({ career: { man, start, club } }); this.page = 'home'; this.view = {}; this.changed(); }
  async load(id) { await this.busy(tr('Opening your league')); try { const r = await saves.read(id); this.id = id; this.L = new Franchise(r.state); this.page = 'home'; this.view = {}; this.draw(); } catch (e) { console.error(e); this.L = null; this.say(tr('That league could not be opened.')); this.lobby(); } }
  // a league from a file. It is only kept once it has been shown, so a bad one leaves nothing behind
  async bring(f) { try { const s = JSON.parse(await f.text(), (k, v) => typeof v === 'string' ? v.replace(/[<>]/g, '') : v); if (ours(s?.format)) { this.say(tr('That file has teams and players, not a saved league. Import it from Edit on the main menu.')); return; } this.L = new Franchise(Franchise.check(s)); this.kind = s.me ? 'career' : 'league'; this.id = 'L' + Date.now().toString(36); this.page = 'home'; this.view = {}; this.draw(); this.save(); } catch (e) { console.warn(e); this.L = null; this.say(tr('That file is not a saved league.')); } }
  exportFile() { const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(this.L.s)], { type: 'application/json' })), download: `open-court-${TEAMS[this.L.s.user].abbr}-${this.L.s.season}.json` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
  // --------------------------------------------------------------- saving
  head(L) { const { s } = L, t = L.mine; const p = s.me && (s.me.over ? s.me.over.p : L.career.p); return { user: s.user, ...(p ? { me: { name: full(p), ovr: p.ovr } } : null), season: seasonName(s.season), stage: STAGE[s.phase].toLowerCase(), record: `${t.w}-${t.l}` }; }
  // One write at a time. What changes meanwhile waits in `due`, which outlasts leaving the league, and the promise covers it too.
  save() {
    if (this.L) this.due = { id: this.id, L: this.L }; if (this.writing || !this.due) return this.writing;
    const put = async () => { while (this.due) { const { id, L } = this.due; this.due = null; try { await saves.write({ id, at: Date.now(), head: this.head(L), state: L.s }); this.unsaved = false; } catch (e) { console.warn(e); if (!this.unsaved) this.say(tr('This browser is not saving your league. Export it from Settings to keep it.')); this.unsaved = true; } } };
    return this.writing = put().finally(() => { this.writing = null; });
  }
  // something was done: keep it, and show it
  changed() { this.save(); this.draw(); }
  // --------------------------------------------------------------- the frame
  go(page, view) { this.page = page; if (view) this.view[page] = { ...this.view[page], ...view }; this.shut(); this.draw(); this.root.querySelector('.main')?.scrollTo(0, 0); if (page === 'schedule') this.root.querySelector('.next')?.scrollIntoView({ block: 'center' }); }
  // what this page remembers between drawings
  state(page = this.page) { return this.view[page] ||= {}; }
  draw() {
    const { L, app } = this; if (!L) return; const { s } = L, t = TEAMS[s.user], team = L.mine, main = this.root.querySelector('.main'), top = main && this.drawn === this.page ? main.scrollTop : 0, across = this.root.querySelector('nav')?.scrollLeft || 0, waiting = s.me ? { contract: s.me.offers.length + !!s.me.extension } : { trade: s.offers.filter(o => L.trades.valid(o.deal)).length, market: L.market.agents().filter(p => p.sheet).length, staff: L.staff.empty(s.user).length }, pages = s.me ? CAREER : PAGES; app.portraits.forget(); const page = pages.find(p => p[0] === this.page) || pages[0], conf = L.standing(L.clubs[s.user].conf).findIndex(x => x.id === s.user) + 1; if (s.fired) { this.root.replaceChildren(this.dismissed()); return; }
    this.root.replaceChildren(h('div', { class: 'desk', ...tint(t) }, h('aside', { class: 'side' }, h('div', { class: 'who' }, logo(t, 58), h('div', null, h('small', null, t.city), h('b', null, t.nick), h('span', null, `${team.w}-${team.l}${team.w + team.l ? `. ${tr('{nth} place', { nth: nth(conf), n: conf })}` : ''}`))), h('nav', { 'aria-label': tr('Office') }, pages.map(([id, name]) => h('button', { type: 'button', 'aria-current': id === page[0] ? 'page' : null, onclick: () => this.go(id) }, tr(name), waiting[id] ? h('i', null, String(waiting[id])) : null)))),
      h('div', { class: 'body' }, h('header', { class: 'top' }, h('div', null, h('b', null, fullDate(L.now())), h('span', null, `${seasonName(s.season)}. ${tr(STAGE[s.phase])}`)), h('div', { class: 'acts' }, this.actions())), h('main', { class: 'main' }, page[2](this, L)))));
    this.root.querySelector('.main').scrollTop = top; this.root.querySelector('nav').scrollLeft = across; this.drawn = this.page; if (!top) this.root.querySelector('nav [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  // the buttons that move the calendar on, wherever you are
  actions() {
    const { L } = this, { s } = L, g = L.today(); if (s.me && !['pre', 'reg', 'post'].includes(s.phase)) return this.paths(); if (s.phase === 'pre') return [g ? [this.ready ? btn(tr('Play'), () => this.play(), 'go') : null, btn(tr('Simulate'), () => this.sim(1, true))] : L.nextGame()?.pre ? btn(tr('To your next game'), () => this.sim(() => !!L.today()), 'go') : btn(tr('Start the season'), () => this.start(), 'go')]; if (s.phase === 'reg' || s.phase === 'post') return [g ? [this.ready ? btn(tr('Play'), () => this.play(), 'go') : null, btn(tr('Simulate'), () => this.sim(1, true))] : btn(L.nextGame() ? tr('To your next game') : s.phase === 'post' ? tr('Simulate a day') : tr('Next day'), () => L.nextGame() ? this.sim(() => !!L.today()) : this.sim(1), 'go'), btn(tr('Simulate to'), () => this.simMenu())];
    if (s.phase === 'end') return [btn(tr('On to the draft'), () => { L.toDraft(); this.page = 'draft'; this.changed(); }, 'go')]; if (s.phase === 'draft') return [L.draft.done ? btn(tr('Contract options'), () => { L.toOptions(); this.page = 'market'; this.changed(); }, 'go') : this.page === 'draft' ? null : btn(tr('Go to the draft'), () => this.go('draft'), 'go')]; if (s.phase === 'opts') return [btn(tr('Open free agency'), () => { L.toFreeAgency(); this.page = 'market'; this.changed(); }, 'go')];
    return [btn(tr('Next day'), () => this.summer(1), 'go'), btn(tr('Finish the summer'), () => this.confirm(tr('Finish the summer?'), tr('The rest of free agency goes by. Your open offers stay on the table, and you can still sign men in training camp.'), tr('Finish'), () => this.summer(SUMMER)))];
  }
  // the summer of a career: no draft and no contracts but his own
  paths() {
    const { L } = this, { s } = L; if (s.me.over) return [btn(tr('Main menu'), () => this.leave())]; if (s.phase === 'end') return [L.career.old ? btn(tr('Retire'), () => quit(this, L), 'go') : btn(tr('On to the summer'), () => this.rest(), 'go')]; if (s.phase !== 'fa') return [btn(tr('On to free agency'), () => this.free(), 'go')];
    return [btn(tr('Next day'), () => this.summer(1), 'go'), btn(tr('Finish the summer'), () => { const go = () => this.summer(SUMMER); if (L.career.free) this.confirm(tr('Finish the summer?'), tr('You have no club yet. If you wait until training camp, you take the best that is left.'), tr('Finish'), go); else go(); })];
  }
  // the season is over: the draft goes by, and he hears about his contract if there is anything to decide
  rest() { const { L } = this, { me } = L.s; L.toDraft(); if (!me.over) { L.toOptions(); if (!me.option && !me.extension) L.toFreeAgency(); } L.flags.length = 0; this.page = me.over ? 'home' : 'contract'; this.changed(); }
  free() { this.L.toFreeAgency(); this.page = 'contract'; this.changed(); }
  // whether there is anything for him to play: a club has its men, but a player can be hurt or left out
  get ready() { const { L } = this; return !L.s.me || L.career.minutes >= 1; }
  simMenu() {
    const { L } = this, { s } = L, reg = s.phase === 'reg', to = (name, note, until) => h('button', { type: 'button', class: 'line', onclick: () => { this.shut(); this.sim(until); } }, h('b', null, name), h('span', null, note)), day = d => dayText(L.now() + (d - s.day) * 864e5); this.dialog(tr('Simulate to'), h('p', { class: 'note' }, this.L.s.me ? tr('Games you don’t play yourself count too. The coach judges those by what the simulation makes of you.') : tr('Your own games on the way are simulated too.')), h('div', { class: 'lines' }, reg ? [to(tr('A week from now'), day(s.day + 7), 7), to(tr('A month from now'), day(s.day + 30), 30), s.day < DEADLINE ? to(tr('The trade deadline'), day(DEADLINE), () => s.day >= DEADLINE) : null, s.cup && s.day < CUP.quarters ? to(tr('The Cup quarterfinals'), day(CUP.quarters), () => s.day >= CUP.quarters) : null, s.day < STARS ? to(tr('The All-Star break'), day(STARS), () => s.day >= STARS) : null, to(tr('The end of the regular season'), day(DAYS - 1), () => s.phase !== 'reg')] : [to(tr('A week from now'), day(s.day + 7), 7), to(tr('The end of this round'), '', this.roundEnds()), to(tr('The end of the playoffs'), '', () => s.phase !== 'post')]));
  }
  roundEnds() { const { s } = this.L, r = s.playoffs.round; return () => s.phase !== 'post' || s.playoffs.round !== r; }
  async start() { let why = this.L.illegal(); if (!why && this.L.preseason.left) await this.busy(tr('Playing out the preseason')); why ||= this.L.open(); if (why) { this.draw(); this.blocked(told(why)); return; } this.L.flags.length = 0; this.page = 'home'; this.changed(); this.say(tr('The season is under way.')); }
  // the roster breaks the rules
  blocked(why) { this.dialog(tr('Your roster needs attention'), h('p', null, why), h('div', { class: 'row' }, btn(tr('Go to the roster'), () => this.go('roster'), 'go'), btn(tr('Let the front office fix it'), () => { this.L.tidy(); this.shut(); this.changed(); }))); }
  // --------------------------------------------------------------- letting days go by
  // until: a number of days, or a function that says when to stop
  async sim(until, once) {
    const { L } = this, { s } = L; if (this.running) return; if (typeof until === 'number') { const day = s.day + until; until = () => s.day >= day; } const why = L.today() && L.barred(); if (why) { this.blocked(why); return; } this.running = true; L.flags.length = 0; const from = L.now(); let days = 0, last = null, stop = null, halt = false; const done = until;
    const date = h('h2', null, dayText(L.now())), scores = h('div', { class: 'ticker' }), veil = once ? null : h('div', { class: 'veil', role: 'status' }, date, scores, btn(tr('Stop'), () => { halt = true; }, '', { 'data-back': true })); if (veil) this.root.append(veil);
    while (!done() && !halt && !stop && L.moving) { const t0 = performance.now(); do { const r = L.playDay(); if (r.why) { stop = { kind: 'roster', text: r.why }; break; } days++; if (r.mine) last = r.mine; if (veil && r.mine) { scores.prepend(this.result(r.mine)); if (scores.childElementCount > 6) scores.lastChild.remove(); } stop = this.heed(); } while (!done() && !stop && L.moving && performance.now() - t0 < 14); date.textContent = dayText(L.now()); await new Promise(requestAnimationFrame); if (veil) await wait(26); }
    if (veil) veil.remove(); this.running = false; this.changed(); if (once && last) { this.wrote(last); this.after = stop; } else if (stop) this.tell(stop, done() ? null : until); else if (days && L.now() > from + 864e5) this.say(tr('{n} days simulated.', { n: days }));
  }
  // the first thing worth stopping for
  heed() { const { L } = this, l = L.flags.splice(0).filter(f => !LOOK_FOR[f.kind] || L.s.settings[LOOK_FOR[f.kind]]); return l.sort((a, b) => (a.kind === 'end') - (b.kind === 'end') || 0).pop() || null; }
  // then: where the days were heading when this came up, so they can go on
  tell(f, then) { if (f.kind === 'roster') { this.blocked(f.text); return; } const [name, page, view] = { injury: this.L.s.me ? [tr('Fine'), 'home'] : [tr('See the roster'), 'roster'], me: [tr('See your team'), 'roster'], ask: [tr('See the roster'), 'roster'], vow: [tr('See the roster'), 'roster'], offer: [tr('Look at the offer'), 'trade'], deadline: [tr('Trades'), 'trade'], post: [tr('See the bracket'), 'standings'], round: [tr('See the bracket'), 'standings'], cup: [tr('See the Cup'), 'standings', { mode: 'cup' }], stars: [tr('See the weekend'), 'world', { mode: 'stars' }], sheet: [tr('Free agents'), 'market'], end: [tr('Season review'), 'home'] }[f.kind] || [tr('Fine'), this.page]; this.dialog({ injury: tr('Injury'), me: tr('A new club'), offer: tr('Trade offer'), deadline: tr('Trade deadline'), post: tr('Playoffs'), round: tr('Playoffs'), cup: tr('The League Cup'), stars: tr('All-Star weekend'), ask: tr('Trade request'), vow: tr('A broken promise'), sheet: tr('Offer sheet'), end: tr('Season over') }[f.kind], h('p', null, told(f.text)), h('div', { class: 'row' }, btn(name, () => this.go(page, view), 'go'), btn(tr('Carry on'), () => { this.shut(); if (then && this.L.moving) this.sim(then); }))); }
  result(g) { const { L } = this, home = g.h === L.s.user, won = home === g.hs > g.as, o = TEAMS[home ? g.a : g.h]; return h('div', { class: won ? 'won' : 'lost' }, h('b', null, won ? tr('W') : tr('L')), logo(o, 26), h('span', null, home ? o.nick : tr('at {team}', { team: o.nick })), h('em', null, `${Math.max(g.hs, g.as)}-${Math.min(g.hs, g.as)}`)); }
  async summer(n) { const { L } = this, { s } = L; if (this.running) return; this.running = true; await this.busy(n > 1 ? tr('The summer goes by') : ''); let sheet = null; for (let i = 0; i < n && s.phase === 'fa' && !sheet; i++) { L.flags.length = 0; const open = L.market.agents().find(p => p.sheet); if (n > 1 && open) { sheet = { kind: 'sheet', text: tr('You have an offer sheet to match.') }; break; } L.summerDay(); sheet = L.flags.find(f => f.kind === 'sheet') || null; } this.running = false; if (s.phase === 'pre') this.page = 'home'; this.changed(); if (sheet) this.tell(sheet); }
  // --------------------------------------------------------------- the game on the floor
  terms() { const o = this.L.s.settings; const { career } = this.L; return { len: o.len, fat: o.fat, diff: o.diff, auto: o.auto, dq: 6, ...(career.me ? { lock: career.p.key, mins: career.minutes / 48 } : null) }; }
  async play() {
    const { L, app } = this, { s } = L, g = L.today(); if (!g) return; const why = L.barred(); if (why) { this.blocked(why); return; } await this.save(); this.shut(); const them = g.h === s.user ? g.a : g.h; this.fixture = g; app.portraits.close(); app.portraits.forget(); app.booked = { id: `${s.season}/${g.i}`, me: s.user, op: them, home: g.h === s.user, kit: { me: 'auto', op: 'auto' }, teams: [squadFor(L, s.user), squadFor(L, them)] }; app.night = new Night(app, g, omens(L, g));
    document.body.classList.add('career'); await app.match.play(); if (app.mode === 'office') { app.booked = app.night = null; document.body.classList.remove('career', 'locked'); } // it did not load
  }
  // what the coach asked for, on the pause screen
  remind() { const { L, app } = this, on = !!(app.booked && L?.s.me); $('asks').hidden = !on; if (on) $('asks').replaceChildren(...progress(L, app.G).map(([what, ok]) => h('li', null, h('span', null, what), ok ? h('b', { class: 'good' }, tr('Done##ask')) : null))); }
  // called as the ball goes up
  tipOff(G) { G.p.forEach(p => { const k = 1 - Math.min(60, p.pl.tir || 0) / 100 * .5; p.en = p.cap = k; }); }
  // walk out: the game goes back on the schedule as if it had not begun
  abandon() { this.quitFloor(); this.page = 'home'; this.draw(); }
  hush() { if (isOn()) sound(false); }
  quitFloor() { this.hush(); const { app } = this; app.booked = app.night = null; document.body.classList.remove('career', 'locked'); app.graphics.hideLower(); app.graphics.hideStrip(); app.newGame(); app.demo = true; app.mode = 'office'; app.markers.hide(); app.match.show('office'); }
  simulateRest() { const { app } = this, { G } = app; const share = Math.min(.99, Math.max(.01, G.gone)); app.replay.clear(); this.close(app.night.report(G, share)); }
  fullTime() { const { app } = this; this.close(app.night.report(app.G, 1)); }
  // the game is over: into the books, along with everybody else's
  close(live) {
    const { app, L } = this, g = this.fixture; live.hurt = [...live.hurt, ...app.night.omens.filter(() => live.share < 1)]; this.told = { g, sheet: sheetOf(app.G) }; this.quitFloor(); L.flags.length = 0; L.playDay(live); this.page = 'home'; const f = this.heed(); this.changed(); this.wrote(g); if (f) this.after = f;
  }
  // a game of his has gone into the books
  wrote(g) { if (this.L.s.me) report(this, this.L, g); else boxScore(this, g); }
  // --------------------------------------------------------------- the sack
  dismissed() { const { L } = this, { s } = L; return h('div', { class: 'lobby' }, h('h1', null, tr('You have been let go')), h('p', { class: 'lead' }, tr('The {team} have lost patience. These clubs would have you.', { team: TEAMS[s.user].nick })), h('div', { class: 'slots' }, L.owner.offers().map(t => h('div', { class: 'slot', ...tint(TEAMS[t]) }, h('button', { type: 'button', class: 'pickup', onclick: () => { L.takeOver(t); this.changed(); } }, logo(TEAMS[t], 64), h('span', null, h('b', null, `${TEAMS[t].city} ${TEAMS[t].nick}`), h('small', null, tr('{record} last season', { record: `${s.teams[t].w}-${s.teams[t].l}` }))))))), btn(tr('Leave the league'), () => this.leave(), 'quiet')); }
  // --------------------------------------------------------------- dialogs and messages
  // One over another if need be: the newest closes first
  dialog(title, ...kids) { const d = h('dialog', { class: 'dlg', 'aria-label': title }, h('header', null, h('h2', null, title), btn(tr('Close'), () => d.close(), 'quiet', { 'data-back': true })), h('div', { class: 'in2' }, ...kids), h('p', { class: 'sr', role: 'status' })); d.style.cssText = Object.entries(this.L ? tint(TEAMS[this.L.s.user]) : {}).map(x => x.join(':')).join(';'); d.onclose = () => { d.remove(); this.dialogs = this.dialogs.filter(x => x !== d); if (!this.dialogs.length && this.after) { const f = this.after; this.after = null; this.tell(f); } }; d.onclick = e => { if (e.target === d) d.close(); }; document.body.append(d); this.dialogs.push(d); d.showModal(); return d; }
  shut() { this.after = null; for (const d of this.dialogs.splice(0)) { d.onclose = null; d.close(); d.remove(); } }
  confirm(title, text, yes, fn, kind = 'go') { const d = this.dialog(title, h('p', null, text), h('div', { class: 'row' }, btn(yes, () => { d.close(); fn(); }, kind), btn(tr('Cancel'), () => d.close(), '', { 'data-start': true }))); }
  // a message stays for as long as it takes to read
  say(text) { const e = h('div', { class: 'note1', 'aria-hidden': 'true' }, text), d = this.dialogs.filter(d => d.open).pop(); document.querySelector('.note1')?.remove(); (d || document.body).append(e); announce(text, d?.querySelector('.sr') || undefined); setTimeout(() => e.remove(), Math.max(5000, text.length * 90)); }
  // what comes after the wait is another screen, so nobody's place on this one counts there
  async busy(text) { if (text) { announce(text); this.app.padMenu?.memory.delete(this.root); this.root.replaceChildren(h('div', { class: 'veil solid' }, h('h2', null, text))); } await new Promise(r => requestAnimationFrame(() => setTimeout(r, 20))); }
  player(p) { if (p) sheet(this, this.L, p); }
  box(g) { boxScore(this, g); }
  deal(p) { negotiate(this, this.L, p); }
  club(t) { if (t === this.L.s.user) this.go('roster'); else club(this, this.L, t); }
  // --------------------------------------------------------------- small things many pages use
  face(p, px = 40) {
    const player = Number.isFinite(p.born) ? { ...p, age: this.L.people.age(p) } : p;
    return portrait(this.app, player, TEAMS[p.tid >= 0 ? p.tid : p.lastTid ?? this.L.s.user], px);
  }
  name(p, more) { return h('button', { type: 'button', class: 'nm1', onclick: () => this.player(p) }, this.face(p, 38), h('span', null, full(p), more != null ? h('small', null, more) : null)); }
  team(t, px = 26, text) { const T = TEAMS[t]; return h('button', { type: 'button', class: 'tm1', onclick: () => this.club(t) }, logo(T, px), h('span', null, text ?? T.nick)); }
}
