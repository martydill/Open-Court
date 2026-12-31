import { WOMEN } from '../mode.js';
// The user's own changes to the men in league.js: those who have moved, been edited or been made up, and those without a club.
// The clubs and their men are changed where they stand, so everything that shows or plays them sees the changes. What is saved is only how they differ from the originals.
import { TEAMS, HEADS, INKED, NEUTRAL, POS, RATINGS, STYLES, five, migrateDunk, newcomer, quick, rate, regear, show } from './league.js';
import { TENDENCIES } from './traits.js';
import { BODIES, TYPES, heft, inches, remake, scale, typical } from './physique.js';
import { clamp } from '../math.js';
import { clubWords, tr } from '../i18n.js';
export const SIZE = { least: 8, most: 15 }, TALL = WOMEN ? [63, 84] : [69, 90], RANGE = [25, 99], AGES = [19, 42], FACES = Object.values(HEADS).flat(); // TALL: inches. AGES: how old the user can say he is
// How long each cut can be, in metres
export const HAIR = { crop: [.002, .014], fade: [.002, .012], twist: [.012, .044], top: [.012, .048], fro: [.016, .064], braids: [.012, .012], swept: [.009, .034] };
// What he can wear, as metres from the shoulder or above the floor
export const ARMS = { bare: ['Bare'], sleeve: ['Sleeve', .145, .575], wrist: ['Wristband', .535, .592], pad: ['Elbow pad', .245, .395] }, LEGS = { bare: ['Bare'], knee: ['Knee sleeves', .45, .665], calf: ['Calf sleeves', .17, .50], tights: ['Tights', .17, .72] };
export const wearing = (o, x) => x ? Object.keys(o).slice(1).sort((a, b) => Math.hypot(o[a][1] - x[0], o[a][2] - x[1]) - Math.hypot(o[b][1] - x[0], o[b][2] - x[1]))[0] : 'bare', wear = (o, k, c) => k === 'bare' ? null : [o[k][1], o[k][2], c];
// age, pot: how old he is and how good he may become in a league, if the user has said so. lean: his tendencies, those the user has set
// been: how many seasons he has played before this one. deal: the contract he has when a league begins, { y: [thousands of dollars, season by season from this one], opt: 'player' | 'team', last: how many of the last seasons the option covers, if not one, rookie: true on a first-round pick's first contract }
const PLAIN = ['first', 'name', 'num', 'pos', 'arch', 's', 'lb', 'type', 'left', 'age', 'pot', 'lean', 'been', 'deal'], LOOK = ['head', 'h2', 'mix', 'tint', 'hair', 'ink', 'who'], GEAR = ['band', 'arm', 'leg', 'shoe'];
const copy = x => structuredClone(x), same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null), differ = (keys, a, b) => Object.fromEntries(keys.filter(k => !same(a[k], b[k])).map(k => [k, a[k] ?? null]));
// Names end up on shirts and in the page's markup, so only letters, spaces, hyphens, full stops and apostrophes are let through
export const tidy = (s, most = 20) => [...String(s ?? '').normalize('NFC').replace(/[^\p{L}\p{M} .'’-]/gu, '').replace(/\s+/g, ' ').trimStart()].slice(0, most).join('');
export const number = s => String(s ?? '').replace(/\D/g, '').slice(0, 2);
export const pale = head => HEADS.light.includes(head) || HEADS.east.includes(head), tints = head => pale(head) ? [.80, 1.06] : [.40, 1.32]; // how dark and how light a head can be painted
let stamp = 0; const touch = p => { p.rev = ++stamp; p.ovr = rate(p); return p; }; // rev: tells the models that he has to be dressed again
// ----------------------------------------------------------------- one man, while he is being edited. d: a draft from Rosters.draft, from: what he was
// his bones and flesh for the height, weight and build in the draft. Always worked out from the same start, so going back and forth leaves nothing behind
function body(d, from) {
  const { b, w } = from.look, v = d.look.w; if (d.s === from.s && v.lb === w.lb && v.fat === w.fat) return copy(b);
  const up = d.s - from.s, r = x => +x.toFixed(3); return remake({ ...d, look: { ...d.look, b: { ...b, leg: r(b.leg + up * .22), hd: r(b.hd - up * .28) } } }); // tall men are longer in the leg and have smaller heads for their height
}
export function shape(d, from, { tall, lb, type }) {
  if (tall != null) { const s = d.s; d.s = Math.round(inches(from.s)) === tall ? from.s : scale(clamp(tall, ...TALL)); lb = d.lb * (d.s / s) ** 2; } // just as stout as he was
  if (type != null) { d.type = type; lb = type === from.type && d.s === from.s ? from.lb : typical(d, type); } d.lb = Math.round(clamp(lb, ...heft(d.s)));
  d.look.w = { ...d.look.w, lb: d.lb, type: d.type, fat: d.type === from.type ? from.look.w.fat : TYPES[d.type].fat }; d.look.b = body(d, from); return d;
}
export function setRating(d, k, v) { if (show(d, k) !== v) d.a[k] = k === 'spd' ? quick(v) : v; d.ovr = rate(d); }
export function setPosition(d, pos) { d.pos = pos; if (!STYLES[pos].includes(d.arch)) d.arch = STYLES[pos][0]; d.ovr = rate(d); }
export function setFace(d, head) { d.look.head = head; d.look.tint = clamp(d.look.tint, ...tints(head)); }
// v: 0 to 100, or null to leave it to his ratings again
export function setTendency(d, k, v) { d.lean = { ...d.lean, [k]: v }; leans(d); }
function leans(p) { const l = Object.keys(TENDENCIES).filter(k => p.lean?.[k] != null && Number.isFinite(+p.lean[k])).map(k => [k, clamp(Math.round(+p.lean[k]), 0, 100)]); if (l.length) p.lean = Object.fromEntries(l); else delete p.lean; }
export const BEEN = [0, 23], LONGEST = 6, PAY = [1, 200000];
// deal: as above, or null to leave it to the league
export function setDeal(d, deal) { d.deal = deal; deals(d); }
function deals(p) {
  const { y, opt, last, rookie } = p.deal || {}, all = Array.isArray(y) ? y.map(Number) : [], end = all.findIndex(v => !(v > 0 && v < Infinity)), pay = all.slice(0, end < 0 ? LONGEST : Math.min(end, LONGEST)).map(v => clamp(Math.round(v), ...PAY)), n = clamp(Math.round(+last || 1), 1, Math.max(1, pay.length - 1));
  if (pay.length) p.deal = { y: pay, ...(pay.length > 1 && ['player', 'team'].includes(opt) ? { opt, ...(n > 1 ? { last: n } : {}) } : {}), ...(rookie === true && pay.length <= 4 ? { rookie } : {}) }; else delete p.deal;
}
// ----------------------------------------------------------------- everybody
export class Rosters {
  // first: every man as he came, by key. men: the same men now, and any made up. free: men without a club. made: how many have been made up, which gives the next his key. turn: goes up with every change
  // cut: keys of men who came with the game but aren't in the league any more, because a league file brought others. shades: each club's colours as the men in `first` wear them, and birth: how they looked in the clubs' first colours
  constructor() { this.home = TEAMS.map(t => t.roster.map(p => p.key)); this.men = new Map(TEAMS.flatMap(t => t.roster).map(p => [p.key, p])); this.first = new Map([...this.men].map(([k, p]) => [k, copy(p)])); this.birth = new Map([...this.first].map(([k, p]) => [k, copy(p.look)])); this.shades = TEAMS.map(t => t.col); this.cut = new Set(); this.free = []; this.made = 0; this.turn = 0; }
  club(p) { return TEAMS.findIndex(t => t.roster.includes(p)); }
  origin(p) { return this.first.get(p.key) || null; }
  // the colours he is wearing: his club's, or those of the last one he had
  dress(p) { return p.wears !== undefined ? p.wears : this.first.has(p.key) ? +p.key.split('-')[0] : null; }
  colours(p) { const t = this.dress(p); return t == null ? NEUTRAL : TEAMS[t].col; }
  get changed() { return this.free.length + this.cut.size > 0 || TEAMS.some((t, i) => !same(t.roster.map(p => p.key), this.home[i])) || [...this.first].some(([k, b]) => this.difference(this.men.get(k), b)); }
  // whether somebody's ratings or position were set by the user
  rated(p) { const b = this.origin(p); return !b || p.pos !== b.pos || !same(p.a, b.a); }
  // whether there is anything to undo for him. A number or colours that came with a move don't count
  edited(p) { const b = this.origin(p), d = b && this.difference(p, b), moved = b && this.club(p) !== +p.key.split('-')[0]; if (!d) return false; if (moved) { delete d.num; if (d.look) for (const k of GEAR) delete d.look[k]; if (d.look && !Object.keys(d.look).length) delete d.look; } return Object.keys(d).length > 0; }
  // --------------------------------------------------------------- rules. Each returns why something can't be done, or ''
  leave(p) { const t = TEAMS[this.club(p)]; return t && t.roster.length <= SIZE.least ? tr('The {team} need at least {n} players.', { ...clubWords(t), n: SIZE.least }) : ''; }
  join(t) { return TEAMS[t].roster.length >= SIZE.most ? tr('The {team} already have {n} players.', { ...clubWords(TEAMS[t]), n: SIZE.most }) : ''; }
  wrong(d, t) { if (!d.first.trim() || !d.name.trim()) return tr('He needs a first and a last name.'); if (!/^\d{1,2}$/.test(d.num)) return tr('He needs a number from 0 to 99.'); const o = t >= 0 && TEAMS[t].roster.find(q => q.num === d.num && q.key !== d.key); return o ? tr('{name} already wears number {n}.', { name: `${o.first} ${o.name}`, n: d.num }) : ''; }
  // --------------------------------------------------------------- moving men
  done(...clubs) { for (const t of clubs) if (t >= 0) TEAMS[t].ovr = five(TEAMS[t].roster); this.turn++; }
  // he puts on a club's colours, and another number if somebody there has his
  suit(p, t) { p.look = regear(p.look, this.colours(p), TEAMS[t].col); p.wears = t; const worn = new Set(TEAMS[t].roster.filter(q => q !== p).map(q => q.num)); for (let n = +p.num, i = 0; worn.has(p.num) && i < 100; i++) p.num = String((n + i + 1) % 100); touch(p); }
  // out of his club. If he started, the best man on the bench at his position, or the best of all, takes his place
  pull(p) {
    const t = this.club(p); if (t < 0) { this.free = this.free.filter(q => q !== p); return t; } const r = TEAMS[t].roster.slice(), i = r.indexOf(p), bench = r.slice(5).sort((a, b) => (b.pos === p.pos) - (a.pos === p.pos) || b.ovr - a.ovr)[0];
    if (i < 5 && bench) { r[i] = bench; r.splice(r.lastIndexOf(bench), 1); } else r.splice(i, 1); TEAMS[t].roster = r; return t;
  }
  // to another club, or to one from the free agents
  send(p, t) { const why = this.join(t) || this.leave(p); if (why) return why; const from = this.pull(p); TEAMS[t].roster = [...TEAMS[t].roster, p]; this.suit(p, t); this.done(from, t); return ''; }
  release(p) { const why = this.leave(p); if (why) return why; const t = this.club(p); if (t < 0) return ''; p.wears = t; this.pull(p); this.free = [...this.free, p]; this.done(t); return ''; }
  // A club has changed its colours, so what its men wear changes too, and so does what they came in: it isn't an edit to any of them. home: back to its first colours, where some wear a shade that isn't quite the club's
  recolour(t, col) {
    const team = TEAMS[t], was = team.col, home = same(col, this.shades[t]), own = this.home[t], gear = l => GEAR.map(k => l[k]), usual = new Set(own.filter(k => same(gear(this.men.get(k).look), gear(this.first.get(k).look)))); team.col = col; for (const k of own) { const b = this.first.get(k); b.look = { ...b.look, ...Object.fromEntries(Object.entries(home ? copy(this.birth.get(k)) : regear(copy(this.birth.get(k)), this.shades[t], col)).filter(([n]) => GEAR.includes(n))) }; }
    for (const p of this.men.values()) if (+(this.dress(p) ?? -1) === t) { p.look = usual.has(p.key) ? { ...p.look, ...copy(Object.fromEntries(GEAR.map(k => [k, this.first.get(p.key).look[k]]))) } : regear(p.look, was, col); touch(p); }
  }
  // one man for another, each into the other's place
  trade(p, q) { const a = this.club(p), b = this.club(q); if (a === b) return ''; for (const [t, x, y] of [[a, p, q], [b, q, p]]) if (t < 0) this.free = this.free.map(z => z === x ? y : z); else TEAMS[t].roster = TEAMS[t].roster.map(z => z === x ? y : z); for (const [t, x, was] of [[a, q, b], [b, p, a]]) if (t >= 0) this.suit(x, t); else x.wears = was; this.done(a, b); return ''; }
  // two men of one club change places in its line-up
  exchange(p, q) { const t = this.club(p); TEAMS[t].roster = TEAMS[t].roster.map(z => z === p ? q : z === q ? p : z); this.done(t); }
  // --------------------------------------------------------------- editing men
  // a copy to try things on. who: the name his skin, frame and shoes were thrown from, so a new name leaves them alone
  draft(p) { const d = copy(p); d.look.who ||= [p.first, p.name]; return d; }
  save(p, d) { d = copy(d); for (const k of ['first', 'name']) d[k] = d[k].trim(); if (same(d.look.who, [d.first, d.name])) delete d.look.who; for (const k of [...PLAIN, 'a', 'look']) p[k] = d[k]; touch(p); this.done(this.club(p)); }
  // as he came, but at the club where he is now
  undo(p) { const b = this.origin(p), t = this.club(p); if (!b) return; const { num } = p, wears = p.wears; for (const k of [...PLAIN, 'a', 'look']) p[k] = copy(b[k]); if (t >= 0) { p.wears = undefined; this.suit(p, t); } else if (wears != null) { p.look = regear(p.look, TEAMS[+p.key.split('-')[0]].col, TEAMS[wears].col); p.num = num; touch(p); } this.done(t); }
  // somebody new, who isn't on any list until he is added. t: whose colours he wears, or -1
  create(t, pos, r = Math.random) { const names = new Set([...this.men.values()].map(p => p.first + ' ' + p.name)), p = newcomer(r, 'n' + ++this.made, pos + 5, 74, t < 0 ? NEUTRAL : TEAMS[t].col, (f, n) => names.has(f + ' ' + n)); p.wears = t < 0 ? null : t; if (t >= 0) this.suit(p, t); return p; }
  add(p, t) { const why = t < 0 ? '' : this.join(t); if (why) return why; this.men.set(p.key, p); if (t < 0) this.free = [...this.free, p]; else TEAMS[t].roster = [...TEAMS[t].roster, p]; touch(p); this.done(t); return ''; }
  // only somebody the user made up can go for good
  remove(p) { const why = this.origin(p) ? tr('Only players you created or imported can be deleted.') : this.leave(p); if (why) return why; const t = this.pull(p); this.men.delete(p.key); this.done(t); return ''; }
  // A club gets these men in place of all it had, and `free` those who are without a club. The ones who came with the game are kept out of the way until a reset; the others are gone
  replace(t, men) {
    const was = t < 0 ? this.free : TEAMS[t].roster; for (const p of was) if (this.origin(p)) this.cut.add(p.key); else this.men.delete(p.key); for (const p of men) { p.key = 'n' + ++this.made; p.wears = t < 0 ? null : t; this.men.set(p.key, touch(p)); }
    if (t < 0) this.free = men; else TEAMS[t].roster = men; this.done(t);
  }
  // --------------------------------------------------------------- saving and loading
  difference(p, b) { const o = differ(PLAIN, p, b), a = differ(Object.keys(b.a), p.a, b.a), look = differ([...LOOK, ...GEAR], p.look, b.look); if (Object.keys(a).length) o.a = a; if (Object.keys(look).length) o.look = look; if (p.look.w.fat !== b.look.w.fat) o.fat = p.look.w.fat; return Object.keys(o).length ? o : null; }
  pack() {
    if (!this.changed) return null; const men = {}, clubs = {}, made = {}; for (const [k, p] of this.men) { const b = this.first.get(k), d = b && this.difference(p, b); if (d) men[k] = d; else if (!b) { const { rev, ...m } = p; made[k] = m; } }
    TEAMS.forEach((t, i) => { const l = t.roster.map(p => p.key); if (!same(l, this.home[i])) clubs[i] = l; }); return copy({ v: 1, bodies: BODIES, count: this.made, men, made, clubs, free: this.free.map(p => [p.key, p.wears ?? null]), cut: [...this.cut] });
  }
  // everything as it came
  reset() { const men = this.men; this.men = new Map([...this.first].map(([k, b]) => { const p = men.get(k); for (const n of [...PLAIN, 'a', 'look', 'form', 'ovr']) p[n] = copy(b[n]); delete p.wears; p.rev = ++stamp; return [k, p]; })); TEAMS.forEach((t, i) => { t.roster = this.home[i].map(k => this.men.get(k)); }); this.free = []; this.cut.clear(); this.made = 0; this.done(...TEAMS.keys()); }
  // Back to what pack() gave. False, and everything as it came, when that can't be read
  load(d) {
    this.reset(); if (!d) return true; try {
      if (d.v !== 1) throw new Error('unknown kind of roster file'); for (const [k, o] of Object.entries(d.men || {})) if (this.first.has(k)) this.alter(this.men.get(k), this.first.get(k), o);
      for (const [k, m] of Object.entries(d.made || {})) { const p = check(copy(m)); p.key = k; if (d.bodies !== BODIES) p.look.b = remake(p); this.men.set(k, touch(p)); } this.made = Math.max(0, d.count | 0, ...Object.keys(d.made || {}).map(k => parseInt(k.slice(1)) || 0));
      this.cut = new Set((d.cut || []).filter(k => this.first.has(k))); const left = new Set([...this.men.keys()].filter(k => !this.cut.has(k))), take = l => l.filter(k => left.delete(k)).map(k => this.men.get(k)), lists = {}; for (const [i, l] of Object.entries(d.clubs || {})) lists[i] = take(l); TEAMS.forEach((t, i) => { t.roster = lists[i] || take(this.home[i]); for (const p of t.roster) p.wears = i; if (t.roster.length < SIZE.least || t.roster.length > SIZE.most) throw new Error(`${t.nick}: ${t.roster.length} players`); });
      const last = new Map(d.free || []); this.free = take([...last.keys(), ...left]); for (const p of this.free) p.wears = last.get(p.key) ?? this.dress(p); /* older files don't always say */ this.done(...TEAMS.keys()); return true;
    } catch (e) { console.warn(e); this.reset(); return false; }
  }
  alter(p, b, o) { const { a, look, fat, ...rest } = o, w = { ...b.look.w, lb: rest.lb ?? b.lb, type: rest.type ?? b.type, fat: fat ?? b.look.w.fat }; Object.assign(p, copy(rest)); p.a = { ...b.a, ...a }; p.look = { ...copy(b.look), ...copy(look || {}), w }; if (!p.look.who) delete p.look.who; check(p); p.look.b = body(p, b); touch(p); }
}
// what the rest of the game takes for granted about a man
export function check(p) {
  for (const [k, lo, hi] of [['age', ...AGES], ['pot', ...RANGE], ['been', ...BEEN]]) if (p[k] == null) delete p[k]; else p[k] = clamp(Math.round(+p[k] || 0), lo, hi); leans(p); deals(p);
  for (const k of ['first', 'name']) p[k] = tidy(p[k]); p.num = number(p.num); if (!p.first || !p.name || !p.num || !POS[p.pos] || !TYPES[p.type] || !FACES.includes(p.look.head) || p.look.hair && !Object.hasOwn(HAIR, p.look.hair[0]) || !(p.s > (WOMEN ? .8 : .85) && p.s < 1.2) || !(p.lb > 100 && p.lb < 400)) throw new Error(`${p.key} is not a player`);
  migrateDunk(p.a); if (!INKED.includes(p.look.ink)) delete p.look.ink; if (!STYLES[p.pos].includes(p.arch)) p.arch = STYLES[p.pos][0]; for (const [k] of RATINGS) { const v = show(p, k); if (!Number.isFinite(v)) throw new Error(`${p.key}: ${k}`); if (k !== 'spd') p.a[k] = clamp(Math.round(v), ...RANGE); } return p;
}
export const rosters = new Rosters();
