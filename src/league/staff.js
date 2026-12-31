// Coaches and staff: the four people each club has behind its team, what they do for it, and how clubs hire them and let them go.
// Somebody on the staff is { id, post, first, name, look: { model, head }, born, r: { skill: 0-99 }, ovr, style, rest, tid (-1 for nobody's), last, con: { until, pay }, w, l, titles, acc, idle, past }.
// Every skill is measured against what the clubs have on average, so the league as a whole neither gains nor loses by who works in it.
import { WOMEN as womenLeague } from '../mode.js';
import { TEAMS, STYLE, FIRST, LAST } from '../game/league.js';
import { clamp } from '../math.js';
import { english, num, phrase, small, tr } from '../i18n.js';
// wage: what the least and the most able are paid a year, at a cap of 165 million. skills: [name, how much it counts towards the whole]. spare: how many are kept looking for work
export const POSTS = {
  coach: { name: english('Head coach'), wage: [2600, 12500], spare: 10, skills: { off: [english('Offense'), .32], def: [english('Defense'), .32], teach: [english('Teaching'), .16], lead: [english('Leadership'), .2] } },
  assistant: { name: english('Assistant coach'), wage: [500, 2600], spare: 7, skills: { teach: [english('Teaching'), 1] } },
  trainer: { name: english('Trainer'), wage: [400, 1900], spare: 7, skills: { care: [english('Prevention'), .55], heal: [english('Recovery'), .45] } },
  scout: { name: english('Head scout'), wage: [400, 1900], spare: 7, skills: { eye: [english('Judgement'), .6], reach: [english('Contacts'), .4] } }
};
export const KEYS = Object.keys(POSTS), FILLIN = 52, TRIPS = 24; // FILLIN: how good whoever fills in is while a post is empty; TRIPS: scouting trips a year with an average scout
const WOMEN = `Adaeze Alma Beatriz Bridget Camille Carmen Cora Dalia Delphine Edith Elena Esther Fatima Freya Greta Hana Helena Imani Irene Jocelyn June Katya Leila Lena Lorraine Lucia Maren Marisol Miriam Naomi Nell Noor Opal Paloma Renata Rosalind Ruth Simone Sylvie Talia Vera Winifred Yolanda Zora`.split(' ');
const LOOKS = TEAMS.map(t => ({ model: t.coach.model, head: t.coach.head })), her = l => l.model[0] === 'f';
export const whole = p => Math.round(Object.entries(POSTS[p.post].skills).reduce((a, [k, [, w]]) => a + p.r[k] * w, 0));
export const called = p => `${p.first} ${p.name}`;
// what so many points of a skill above the league's average come to, for the game and for the screens that explain it
const DO = {
  off: g => g * .00022, def: g => g * .00022, // added to every shot, or taken from the other side's
  tell: g => g * .0075, show: g => g * .004, // how much faster men get better, from the assistant and from the head coach: .1 is a tenth
  lead: g => clamp(g * .32, -9, 9), // points of morale
  care: g => clamp(1 - g * .007, .75, 1.25), heal: g => clamp(1 + g * .007, .75, 1.25), // how often men are hurt, and how fast they mend
  eye: g => clamp(1 - g * .009, .65, 1.35), reach: g => clamp(TRIPS + Math.round(g * .35), 14, 34) // how far off the reports are, and trips a year
};
const LATE = ['post', 'end', 'draft', 'opts']; // from the playoffs on, clubs hire for the season to come
export class Staff {
  constructor(L) { this.L = L; this.pars = {}; }
  get all() { return Object.values(this.L.s.staff.people); }
  get(id) { return id == null ? null : this.L.s.staff.people[id] || null; }
  at(t, post) { return this.get(this.L.s.teams[t].staff[post]); }
  free(post) { return this.all.filter(p => p.tid === -1 && p.post === post).sort((a, b) => b.ovr - a.ovr || (a.id < b.id ? -1 : 1)); }
  empty(t) { return KEYS.filter(k => !this.at(t, k)); }
  age(p) { return this.L.s.season - p.born; }
  title(post) { return small(phrase(POSTS[post].name)); } // the post in the middle of a sentence, to save
  // the season a contract signed today begins in
  get year() { const { s } = this.L; return LATE.includes(s.phase) ? s.season + 1 : s.season; }
  // --------------------------------------------------------------- making them
  make(post, q, more = {}) {
    const { s, dice } = this.L, look = more.look || dice.pick(LOOKS), names = new Set(this.all.map(called)); let first, name; do { first = dice.pick(her(look) ? WOMEN : FIRST); name = dice.pick(LAST); } while (names.has(`${first} ${name}`));
    const p = { id: `S${s.staff.next++}`, post, first, name, look: { ...look }, born: s.season - 34 - dice.int(26), r: Object.fromEntries(Object.keys(POSTS[post].skills).map(k => [k, Math.round(clamp(q + dice.norm() * 6.5, 35, 97))])), tid: -1, last: null, con: null, w: 0, l: 0, titles: 0, acc: [], idle: 0, past: '', ...(post === 'coach' ? { style: dice.pick(Object.keys(STYLE)), rest: +dice.range(.4, 1.6).toFixed(2) } : {}), ...more }; p.ovr = whole(p); return s.staff.people[p.id] = p;
  }
  // everybody's staff when a league begins, or when one saved before there was any is opened. The head coaches are the clubs' own
  found() {
    const { L } = this, { s, dice } = L; s.staff = { next: 1, people: {} }; for (const t of s.teams) { t.staff = {}; t.owed = []; t.heat = 0; for (const post of KEYS) { const c = TEAMS[t.id].coach, [first, ...rest] = c.name.split(' '), p = this.make(post, 70 + dice.norm() * 7, post === 'coach' ? { first, name: rest.join(' '), look: { model: c.model, head: c.head }, style: c.style } : {}); Object.assign(p, { tid: t.id, con: { until: s.season + dice.int(4), pay: Math.round(this.price(p) * dice.range(.85, 1.08) / 50) * 50 } }); t.staff[post] = p.id; } const k = this.budget(t.id) / this.wages(t.id, s.season); if (k < 1) for (const post of KEYS) { const { con } = this.at(t.id, post); con.pay = Math.floor(con.pay * k / 50) * 50; } } this.restock();
  }
  restock() { const { dice } = this.L; for (const post of KEYS) for (let n = this.free(post).length; n < POSTS[post].spare; n++) this.make(post, 65 + dice.norm() * 8); }
  // a clever man who has stopped playing may stay in the game
  join(p, c) {
    const { L } = this, { dice } = L; if (p.a.iq < 80 || p.exp < 6 || !dice.chance(.22)) return null; const post = dice.weighted(['coach', 'assistant', 'scout'], k => ({ coach: 3, assistant: 4, scout: 2 })[k]), t = p.tid >= 0 ? p.tid : p.lastTid, look = dice.pick(LOOKS.filter(l => her(l) === womenLeague));
    const q = this.make(post, 62 + (p.a.iq - 80) * .45 + dice.norm() * 6, { first: p.first, name: p.name, born: p.born, look, past: t >= 0 ? phrase('Played for the {team}', { team: L.clubs[t].nick }) : phrase('Played in the league') }); if (c.pts > 8000) L.news('staff', phrase({ coach: english('{name} has stopped playing and is looking for work as a head coach.'), assistant: english('{name} has stopped playing and is looking for work as an assistant coach.'), scout: english('{name} has stopped playing and is looking for work as a scout.') }[post], { name: called(q) }), t >= 0 ? [t] : [], [], 60); return q;
  }
  // --------------------------------------------------------------- what they do for a club
  skill(t, post, k) { const p = this.at(t, post); return p ? p.r[k] : FILLIN; }
  par(post, k) { return this.pars[post + k] ??= this.L.s.teams.reduce((a, t) => a + this.skill(t.id, post, k), 0) / TEAMS.length; }
  gain(t, post, k) { return this.skill(t, post, k) - this.par(post, k); }
  // Added to a club's shots, and taken from the other side's. A coach gets a little less out of a way of playing that isn't his own
  attack(t) { return DO.off(this.gain(t, 'coach', 'off')) - (this.strange(t) ? .002 : 0); }
  guard(t) { return DO.def(this.gain(t, 'coach', 'def')); }
  edge(t, u) { return this.attack(t) - this.guard(u); }
  strange(t) { const c = this.at(t, 'coach'); return !!c && c.style !== this.L.s.teams[t].style; }
  teach(t) { return clamp(DO.tell(this.gain(t, 'assistant', 'teach')) + DO.show(this.gain(t, 'coach', 'teach')), -.35, .35); }
  lead(t) { return DO.lead(this.gain(t, 'coach', 'lead')); }
  care(t) { return DO.care(this.gain(t, 'trainer', 'care')); }
  heal(t) { return DO.heal(this.gain(t, 'trainer', 'heal')); }
  blur(t) { return DO.eye(this.gain(t, 'scout', 'eye')); }
  trips(t) { return DO.reach(this.gain(t, 'scout', 'reach')); }
  rest(t) { const c = this.at(t, 'coach'); return c ? c.rest : 1; } // how readily tired men are spared
  // What somebody would do for a club beside an average one, or whoever fills in if p is null: [[what, how much, above 0 when it is good]]
  worth(post, p) {
    const g = k => (p ? p.r[k] : FILLIN) - this.par(post, k), sign = (v, n = 0) => { const x = +v.toFixed(n); return `${x > 0 ? '+' : ''}${num(x || 0, n)}`; }, pc = v => tr('{share}%', { share: sign(v * 100) }), pts = v => +(v * 150).toFixed(1); // 150: from a shot's chance to points in a game
    return { coach: () => [[tr('Points scored a game'), sign(pts(DO.off(g('off'))), 1), pts(DO.off(g('off')))], [tr('Points allowed a game'), sign(-pts(DO.def(g('def'))), 1), pts(DO.def(g('def')))], [tr('Players’ improvement'), pc(DO.show(g('teach'))), g('teach')], [tr('Morale'), sign(DO.lead(g('lead'))), g('lead')]], assistant: () => [[tr('Players’ improvement'), pc(DO.tell(g('teach'))), g('teach')]], trainer: () => [[tr('Injuries'), pc(DO.care(g('care')) - 1), g('care')], [tr('Speed of recovery'), pc(DO.heal(g('heal')) - 1), g('heal')]], scout: () => [[tr('Errors in reports'), pc(DO.eye(g('eye')) - 1), g('eye')], [tr('Scouting trips a year'), String(DO.reach(g('reach'))), g('reach')]] }[post]();
  }
  // who stands at the touchline: the head coach, or the assistant while there is none
  bench(t) { return this.at(t, 'coach') || this.at(t, 'assistant'); }
  // --------------------------------------------------------------- money
  get k() { return this.L.s.cap / 165000; }
  price(p) { const [low, high] = POSTS[p.post].wage; return Math.round((low + (high - low) * clamp((p.ovr - 50) / 42, 0, 1.1) ** 1.9) * this.k); }
  // good clubs are easier to work for, and somebody out of work for years asks for less
  ask(p, t) { const { L } = this, pull = clamp((L.power(t) - L.averagePower()) / 9 + (L.s.teams[t].hype - 50) / 110, -1, 1); return Math.max(50, Math.round(this.price(p) * (1 - pull * .12) * (p.tid === -1 ? Math.max(.7, .93 ** p.idle) : 1) / 50) * 50); }
  // what the owner allows for the staff in a season, and what is promised already, to those who work here and to those who were let go
  budget(t) { const { s } = this.L; return Math.round((7500 + s.teams[t].hype * 80 + (t === this.L.boss ? s.trust : 60) * 20) * this.k / 50) * 50; }
  owed(t, y = this.year) { return this.L.s.teams[t].owed.filter(o => o.until >= y).reduce((a, o) => a + o.pay, 0); }
  wages(t, y = this.year) { return KEYS.map(k => this.at(t, k)).filter(p => p && p.con.until >= y).reduce((a, p) => a + p.con.pay, 0) + this.owed(t, y); }
  left(t, y = this.year) { return this.budget(t) - this.wages(t, y); }
  // --------------------------------------------------------------- hiring and firing
  // what it would leave him owed from the season hired for now
  due(p) { return Math.max(0, p.con.until - this.year + 1) * p.con.pay; }
  // put somebody in a post, or null to empty it
  seat(t, post, p) {
    const { L } = this, { s } = L, mine = t === s.user && post === 'scout' && s.draft, had = mine ? this.trips(t) : 0; s.teams[t].staff[post] = p ? p.id : null; this.pars = {}; if (post === 'coach') { s.teams[t].heat = 0; if (p) s.teams[t].style = p.style; L.rotation.dirty(t); } if (mine) s.draft.trips += this.trips(t) - had; // below nothing if more were made than this scout would have had
  }
  // why this club can't have him, or ''. Whoever has the post now makes way. Nobody just let go comes back, or a contract could be made cheaper by ending it and offering another
  bar(p, t) { const now = this.at(t, p.post), y = this.year; if (p.tid !== -1) return tr('{name} already has a job.', { name: called(p) }); if (this.L.s.teams[t].owed.some(o => o.id === p.id)) return tr('You have only just let {name} go.', { name: called(p) }); return this.ask(p, t) > this.left(t) ? now && now.con.until >= y ? tr('That is more than the owner allows while the last one is still being paid.') : tr('That is more than the owner allows for the staff.') : ''; }
  hire(p, t, years) {
    const { L } = this, { s } = L, why = this.bar(p, t); if (why) return { why }; const pay = this.ask(p, t); if (this.at(t, p.post)) this.fire(t, p.post); for (const x of s.teams) x.owed = x.owed.filter(o => o.id !== p.id); // whoever finds new work is off the old club's books
    Object.assign(p, { tid: t, idle: 0, con: { until: this.year + years - 1, pay }, since: this.year }); this.seat(t, p.post, p); if (t === s.user || p.post === 'coach') L.news(t === s.user ? 'mine' : 'staff', phrase('The {team} hire {name} as {post}.', { team: L.clubs[t].nick, name: called(p), post: this.title(p.post) }), [t], [], p.post === 'coach' ? 82 : 50); return { done: true, pay };
  }
  part(p) { const t = p.tid; p.tid = -1; p.last = t; p.idle = 0; p.con = null; this.seat(t, p.post, null); }
  // he goes, and is paid until his contract would have ended unless somebody else takes him on
  fire(t, post) { const { L } = this, { s } = L, p = this.at(t, post); if (!p) return 0; const due = this.due(p), { until, pay } = p.con; if (until >= s.season) s.teams[t].owed.push({ id: p.id, name: called(p), post, until, pay }); this.part(p); if (t === s.user || post === 'coach') L.news(t === s.user ? 'mine' : 'staff', phrase('The {team} let {name} go.', { team: L.clubs[t].nick, name: called(p) }), [t], [], post === 'coach' ? 80 : 50); return due; }
  // a new contract, in the last year of the old one
  closing(p) { return p.tid >= 0 && p.con.until <= this.L.s.season; }
  extend(p, years) { const { L } = this, { s } = L, t = p.tid, pay = this.ask(p, t); if (!this.closing(p)) return { why: tr('Not until the last year of the contract.') }; if (pay > this.left(t, s.season + 1)) return { why: tr('That is more than the owner allows for the staff.') }; p.con = { until: s.season + years, pay }; if (t === s.user) L.news('mine', phrase('{name} stays on as {post} until {year}.', { name: called(p), post: this.title(p.post), year: s.season + years + 1 }), [t]); return { done: true, pay }; }
  // --------------------------------------------------------------- the year
  result(t, won) { const p = this.at(t, 'coach'); if (p) p[won ? 'w' : 'l']++; }
  runs(t) { const { s } = this.L; return t !== this.L.boss || !!s.settings.gm; } // clubs that look after themselves
  // once a week in the season: a club having a terrible year may not wait for the summer
  week() { const { L } = this, { s, dice } = L; if (s.day < 35 || s.day > 130) return; for (const t of s.teams) { const p = this.at(t.id, 'coach'), n = t.w + t.l; if (t.id === L.boss || !p || p.since === s.season || t.w / n * (womenLeague ? 44 : 82) > t.hope - (womenLeague ? 9 : 17) || !dice.chance(.07)) continue; this.fire(t.id, 'coach'); this.fill(t.id, 'coach'); } }
  // the last game has been played: the old retire, clubs decide who has done well enough, and new faces look for work
  verdicts() {
    const { L } = this, { s, dice } = L; for (const p of this.all) { const age = this.age(p); if (p.tid === -1) { if (++p.idle > 3 || age > 67) delete s.staff.people[p.id]; continue; } if (age < 64 || !dice.chance((age - 62) * .07)) continue; const t = p.tid; this.part(p); delete s.staff.people[p.id]; if (t === s.user || p.post === 'coach') L.news(t === s.user ? 'mine' : 'staff', phrase('{name}, {post} of the {team}, retires at {n}.', { name: called(p), post: this.title(p.post), team: L.clubs[t].nick, n: age + 1 }), [t], [], 66); }
    for (const t of s.teams) {
      const got = L.playoffs.reached(t.id), c = this.at(t.id, 'coach'); t.heat = (t.heat || 0) * .5 + (t.hope - t.w) / 4 - (got > 4 ? 7 : got > 3 ? 4 : got > 2 ? 2 : got > 1 ? .7 : 0); if (t.id !== L.boss && c && t.heat > (c.since === s.season ? 3.6 : 1.7) + dice.norm() * .7) this.fire(t.id, 'coach');
      for (const post of KEYS) { const p = this.at(t.id, post); if (!p || !this.closing(p)) continue; if (!this.runs(t.id)) { L.news('mine', phrase('The contract of {name}, your {post}, ends on 30 June.', { name: called(p), post: this.title(post) }), [t.id]); continue; } if (dice.chance(post !== 'coach' ? .78 : t.heat < .5 ? .93 : .5) && this.extend(p, 2 + dice.int(2)).done) continue; this.part(p); if (post === 'coach') L.news('staff', phrase('{name} and the {team} go their separate ways.', { name: called(p), team: L.clubs[t.id].nick }), [t.id], [], 78); }
    } this.restock();
  }
  // the best the club can afford, as it sees them. With other places empty it keeps something back for them
  fill(t, post) {
    const { L } = this, { dice } = L, keep = this.empty(t).filter(k => k !== post).reduce((a, k) => a + POSTS[k].wage[0] * 1.6 * this.k, 0), eye = p => p.ovr + dice.norm() * 3.5, l = this.free(post).filter(p => p.last !== t && !this.bar(p, t) && this.ask(p, t) <= this.left(t) - keep).map(p => [eye(p), p]).sort((a, b) => b[0] - a[0]);
    const p = l.length ? l[0][1] : this.make(post, 54); if (!this.hire(p, t, post === 'coach' ? 3 + dice.int(2) : 2 + dice.int(2)).done && l.length === 0) { Object.assign(p, { tid: t, con: { until: this.year, pay: this.ask(p, t) }, since: this.year }); this.seat(t, post, p); } // somebody has to do it
  }
  // clubs with places to fill go looking, the best first. share: how many get round to it now
  search(share = 1) { const { L } = this, { s, dice } = L; for (const t of [...s.teams].sort((a, b) => L.power(b.id) - L.power(a.id))) if (this.runs(t.id)) for (const post of this.empty(t.id)) if (dice.chance(share)) this.fill(t.id, post); this.restock(); }
  // 1 July: contracts that have run out end, the user's too
  expire() { const { L } = this, { s } = L; for (const t of s.teams) { t.owed = t.owed.filter(o => o.until >= s.season); for (const post of KEYS) { const p = this.at(t.id, post); if (!p || p.con.until >= s.season) continue; this.part(p); if (t.id === L.boss) L.news('mine', phrase('{name}’s contract is up. You need a new {post}.', { name: called(p), post: this.title(post) }), [t.id]); } } this.search(); }
  // a year older: the young learn and the old begin to slip
  grow() { const { dice } = this.L; for (const p of this.all) { const age = this.age(p), d = age < 46 ? .7 : age > 60 ? -.9 : 0; for (const k in p.r) p.r[k] = Math.round(clamp(p.r[k] + d + dice.norm() * 1.5, 35, 97)); p.ovr = whole(p); } this.pars = {}; }
}
