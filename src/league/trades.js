// Trades: whether the rules allow one, whether the other club wants it, and what clubs come up with on their own.
// A deal is { t: [club, club], men: [[ids], [ids]], picks: [[ids], [ids]] }: what each of the two sends to the other.
import { takeBack, money, DEADLINE, TRADEABLE, ROSTER } from './rules.js';
import { clamp } from '../math.js';
export class Trades {
  constructor(L) { this.L = L; }
  get open() { const { s } = this.L; return s.phase === 'pre' || s.phase === 'reg' && s.day <= DEADLINE || s.phase === 'draft' || s.phase === 'opts' || s.phase === 'fa'; }
  picksOf(t) { const { s } = this.L; return s.picks.filter(k => k.own === t && !k.used).sort((a, b) => a.y - b.y || a.r - b.r); }
  // why this man can't be traded now, or ''
  barred(p) {
    const { s, contracts } = this.L; if ((s.phase === 'draft' || s.phase === 'opts') && contracts.left(p) <= 1 && p.con.from <= s.season) return 'His contract is ending';
    const g = p.signed; if (!g || g.season !== s.season || p.con && p.con.rookie) return ''; if (s.phase === 'fa' || s.phase === 'pre' || g.phase !== 'reg' && s.day < TRADEABLE) return 'Just signed: can be traded from 15 December'; if (g.phase === 'reg' && s.day < Math.max(TRADEABLE, g.day + 90)) return 'Just signed: cannot be traded for three months'; return '';
  }
  // --------------------------------------------------------------- the rules
  // { ok, sides: [{ out, back, after, errors, hard }] }
  check(deal) {
    const { L } = this, { s, contracts } = L, l = contracts.lines, sides = [0, 1].map(i => {
      const t = deal.t[i], go = deal.men[i].map(id => L.people.get(id)), come = deal.men[1 - i].map(id => L.people.get(id)), sum = a => a.reduce((n, p) => n + contracts.salary(p), 0), out = sum(go), back = sum(come), after = contracts.payroll(t) - out + back, errors = [], name = L.clubs[t].nick; let hard = null;
      for (const p of go) { const why = this.barred(p); if (why) errors.push(`${p.name}: ${why.toLowerCase()}.`); if (p.tid !== t) errors.push(`${p.name} is no longer with the ${name}.`); }
      const free = contracts.figure(t) - out + back <= l.cap; if (!free && back > 0) {
        if (after > l.apron1) { if (back > out) errors.push(`The ${name} would be over the first apron, so they can't take back more salary than they send.`); } else if (back > takeBack(out, s.cap)) errors.push(`The ${name} can take back at most ${money(takeBack(out, s.cap))} for what they send.`); else if (back > out) hard = 'apron1';
        if (after > l.apron2 && go.length > 1) { const gone = go.map(p => contracts.salary(p)).sort((a, b) => b - a), got = come.map(p => contracts.salary(p)).sort((a, b) => b - a); if (got.some((v, k) => v > (gone[k] ?? 0))) errors.push(`The ${name} would be over the second apron, so they can't add salaries together to match.`); }
      }
      if (after > contracts.ceiling(t) && back > out) errors.push(`The ${name} are hard-capped and would go over their apron.`); const size = L.roster(t).length - go.length + come.length, max = s.phase === 'reg' || s.phase === 'post' ? ROSTER.max : ROSTER.camp; if (size > max && (t === s.user || size > max + 2)) errors.push(`The ${name} would have ${size} players. The limit is ${max}.`);
      const gap = this.stepien(t, deal.picks[i], deal.picks[1 - i]); if (gap) errors.push(`The ${name} would have no first-round pick in ${gap} or ${gap + 1}. A club must keep one in every two years.`); return { t, out, back, after, errors, hard, size };
    }), empty = !deal.men[0].length && !deal.picks[0].length || !deal.men[1].length && !deal.picks[1].length; return { ok: !empty && this.open && sides.every(x => !x.errors.length), empty, sides };
  }
  // the first of two drafts in a row without a first-round pick, or null
  stepien(t, go, come) { const { s } = this.L, have = new Set(s.picks.filter(k => !k.used && k.r === 1 && (k.own === t && !go.includes(k.id) || come.includes(k.id))).map(k => k.y)); if (!go.some(id => s.picks.find(k => k.id === id).r === 1)) return null; const ys = [...new Set(s.picks.filter(k => !k.used).map(k => k.y))].sort(); for (let i = 1; i < ys.length; i++) if (!have.has(ys[i]) && !have.has(ys[i - 1])) return ys[i - 1] + 1; return null; }
  // --------------------------------------------------------------- what a club thinks of it
  // memo keeps values while many deals are compared. Returns { ok, got, gave, mood }: mood 1 is exactly enough
  judge(deal, i, memo = new Map(), t = deal.t[i]) {
    const { L } = this, { s, market } = L, of = (key, f) => { const k = t + key; if (!memo.has(k)) memo.set(k, f()); return memo.get(k); }, man = id => of('p' + id, () => market.value(L.people.get(id), t)), pick = id => of('k' + id, () => market.pick(s.picks.find(k => k.id === id), t));
    const sum = j => { const v = [...deal.men[j].map(man), ...deal.picks[j].map(pick)].sort((a, b) => b - a); return v.reduce((a, x, n) => a + (x > 0 && n > 2 ? x * .8 : x), 0); }, got = sum(1 - i), top = l => Math.max(0, ...l.map(id => L.people.get(id)).map(p => p.ovr)), mine = top(deal.men[i]), his = top(deal.men[1 - i]);
    let gave = sum(i); if (mine > his && mine >= 81 && deal.men[i].length) gave *= 1 + Math.min(.16, (mine - his) * .022 + .03); // nobody gives up the best man in a deal for the sum of its parts
    const crowd = Math.max(0, deal.men[1 - i].length - deal.men[i].length) * .22, need = gave + crowd; const ok = got >= need * 1.02 + .06; return { ok, got, gave: need, gap: need * 1.02 + .06 - got, mood: clamp(need > .05 ? got / (need * 1.02 + .06) : got > 0 ? 1.5 : 0, 0, 2) };
  }
  // --------------------------------------------------------------- doing it
  make(deal) {
    const { L } = this, { s } = L, { sides } = this.check(deal), said = [0, 1].map(i => [...deal.men[i].map(id => { const p = L.people.get(id); return `${p.first} ${p.name}`; }), ...deal.picks[i].map(id => 'a ' + L.pickName(s.picks.find(k => k.id === id)))]); for (const i of [0, 1]) if (sides[i].hard && !s.teams[deal.t[i]].hard) s.teams[deal.t[i]].hard = sides[i].hard;
    const top = Math.max(0, ...deal.men.flat().map(id => L.people.get(id).ovr)); for (const i of [0, 1]) { for (const id of deal.men[i]) { const p = L.people.get(id); p.asked = false; p.mor = clamp(p.mor * .4 + 38, 0, 100); p.block = false; L.move(p, deal.t[1 - i]); } for (const id of deal.picks[i]) s.picks.find(k => k.id === id).own = deal.t[1 - i]; }
    const list = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1] : l[0] || 'nothing'; L.news('trade', `The ${L.clubs[deal.t[0]].nick} send ${list(said[0])} to the ${L.clubs[deal.t[1]].nick} for ${list(said[1])}.`, deal.t.slice(), deal.men.flat(), top); s.offers = s.offers.filter(o => this.valid(o.deal)); if (s.phase === 'reg') for (const t of deal.t) if (t !== s.user) L.cut(t);
  }
  valid(d) { const { s } = this.L; return [0, 1].every(i => d.men[i].every(id => { const p = this.L.people.get(id); return p && p.tid === d.t[i]; }) && d.picks[i].every(id => { const k = s.picks.find(x => x.id === id); return k && !k.used && k.own === d.t[i]; })); }
  // --------------------------------------------------------------- finding deals
  // What club t would send club u for these men: the packages both the rules and club t accept, best for u first.
  offersFrom(t, u, ids, { memo = new Map(), picks = true, keep = 1, eye = null } = {}) {
    const { L } = this, { market } = L, found = [], pool = L.roster(t).filter(p => !this.barred(p) && !this.laidUp(p)).sort((a, b) => b.ovr - a.ovr), sets = [[]]; pool.forEach((p, i) => { sets.push([p.id]); for (let j = i + 1; j < pool.length; j++) sets.push([p.id, pool[j].id]); }); const mine = this.picksOf(t).filter(k => picks && k.y - L.s.season < 5), sent = ids.map(id => L.people.get(id));
    const want = ids.reduce((a, id) => a + market.value(L.people.get(id), eye), 0); for (const men of sets) {
      const d = { t: [u, t], men: [ids, men], picks: [[], []] }; let j = this.judge(d, 1, memo); if (!j.ok && men.length) continue; if (men.some(id => { const p = L.people.get(id); return p.ovr >= sent[0].ovr + 3 && p.ovr > 80; }) && ids.length < 2) continue; if (!this.legal(d)) continue;
      for (const k of mine) { if (d.picks[1].length > 2) break; d.picks[1].push(k.id); if (!(j = this.judge(d, 1, memo)).ok || this.stepien(t, d.picks[1], [])) d.picks[1].pop(); } if (!d.men[1].length && !d.picks[1].length || !this.judge(d, 1, memo).ok) continue;
      const gain = men.reduce((a, id) => a + market.value(L.people.get(id), eye), 0) + d.picks[1].reduce((a, id) => a + market.pick(L.s.picks.find(k => k.id === id), eye), 0); found.push({ deal: d, gain: gain - want, worth: gain });
    } return found.sort((a, b) => b.gain - a.gain).slice(0, keep);
  }
  legal(d) { return this.check(d).ok; }
  // Every club's best offer for one of the user's men, best first.
  shop(ids) { const { s } = this.L, memo = new Map(); if (!this.open) return []; return s.teams.map(t => t.id).filter(t => t !== s.user).flatMap(t => this.offersFrom(t, s.user, ids, { memo })).sort((a, b) => b.gain - a.gain).slice(0, 8); }
  // What else club i=1 would want from the user to say yes: the smallest addition that makes the deal work.
  ask(deal) {
    const { L } = this, u = deal.t[0], memo = new Map(), add = [...this.picksOf(u).filter(k => !deal.picks[0].includes(k.id)).map(k => ({ pick: k.id })), ...L.roster(u).filter(p => !deal.men[0].includes(p.id) && !this.barred(p)).map(p => ({ man: p.id }))], put = l => ({ ...deal, men: [[...deal.men[0], ...l.filter(x => x.man).map(x => x.man)], deal.men[1]], picks: [[...deal.picks[0], ...l.filter(x => x.pick).map(x => x.pick)], deal.picks[1]] });
    const cost = l => l.reduce((a, x) => a + (x.man ? L.market.value(L.people.get(x.man)) : L.market.pick(L.s.picks.find(k => k.id === x.pick))), 0); let best = null; const look = l => { const d = put(l), c = cost(l); if ((!best || c < best.c) && this.judge(d, 1, memo).ok && this.legal(d)) best = { d, c }; }; if (this.legal(deal) && this.judge(deal, 1, memo).ok) return null;
    for (const x of add) look([x]); if (!best) for (let i = 0; i < add.length; i++) for (let j = i + 1; j < add.length; j++) look([add[i], add[j]]); return best && best.d;
  }
  // --------------------------------------------------------------- the other clubs' own ideas, once a day
  day() {
    const { L } = this, { s, dice } = L; if (!this.open || s.phase === 'reg' && s.day < 20) return; const late = s.phase === 'reg' ? clamp((s.day - DEADLINE + 16) / 16, 0, 1) : 0, rate = s.phase === 'reg' ? .28 + late * .6 : s.phase === 'fa' ? .55 : 0; if (dice.chance(rate)) this.between(); for (let i = 0; i < late * 3; i++) this.between(); if (dice.chance(s.phase === 'reg' ? .06 + late * .3 : .12)) this.approach();
  }
  // nobody goes looking for a man who will be out for months
  laidUp(p) { return !!p.inj && p.inj.days > 45; }
  // take back whatever club 1 put in that club 0 doesn't need to say yes
  shave(d, memo) { for (const l of [d.picks[1], d.men[1]]) for (let i = l.length - 1; i >= 0; i--) { const [x] = l.splice(i, 1); if (!d.men[1].length && !d.picks[1].length || !this.legal(d) || !this.judge(d, 0, memo).ok || !this.judge(d, 1, memo).ok) l.splice(i, 0, x); } }
  // two other clubs. In the summer there is time to fill their empty places; in the season there isn't
  between() {
    const { L } = this, { s, dice, market } = L, clubs = s.teams.map(t => t.id).filter(t => t !== s.user), sells = clubs.filter(t => market.mode(t) <= 0), buys = clubs.filter(t => market.mode(t) >= 0); if (!sells.length || !buys.length) return; const wants = sells.filter(t => L.roster(t).some(p => p.asked && !this.barred(p) && !this.laidUp(p))), t = dice.pick(wants.length && dice.chance(.4) ? wants : sells), men = L.roster(t).filter(p => !this.barred(p) && !this.laidUp(p) && p.ovr >= 75 && (p.asked || L.people.age(p) >= 26 || L.contracts.left(p) === 1)); if (!men.length) return; const p = dice.weighted(men, q => q.asked ? 12 : 1), memo = new Map();
    for (const u of dice.shuffle(buys.filter(b => b !== t)).slice(0, 7)) { const o = this.offersFrom(u, t, [p.id], { memo, eye: t, keep: 3 }).find(x => x.worth >= market.value(p, t) * 1.0 && this.judge(x.deal, 0, memo).ok); if (o) { this.shave(o.deal, memo); this.make(o.deal); if (s.phase === 'reg') for (const c of o.deal.t) L.market.fill(c, L.fewest(c)); return o.deal; } }
  }
  // somebody calls the user
  approach() {
    const { L } = this, { s, dice, market } = L, men = L.roster(s.user).filter(p => !this.barred(p) && p.ovr > 72); if (!men.length || s.offers.length > 3) return; const p = dice.weighted(men, q => q.block ? 9 : q.asked ? 5 : 1), memo = new Map(), clubs = dice.shuffle(s.teams.map(t => t.id).filter(t => t !== s.user && !s.offers.some(o => o.deal.t[1] === t))).slice(0, 10), l = clubs.flatMap(t => this.offersFrom(t, s.user, [p.id], { memo })).filter(o => o.gain > -market.value(p) * .12 - .1).sort((a, b) => b.gain - a.gain); if (!l.length) return;
    const o = l[Math.min(l.length - 1, dice.int(3))]; s.offers.push({ id: s.nextId++, deal: o.deal, until: L.now() + 4 * 864e5 }); L.news('offer', `The ${L.clubs[o.deal.t[1]].nick} call about ${p.first} ${p.name}.`, [o.deal.t[1]], [p.id]); L.flag('offer', `The ${L.clubs[o.deal.t[1]].nick} have made you a trade offer.`);
  }
}
