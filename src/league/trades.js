// Trades: whether the rules allow one, whether the other clubs want it, and what clubs come up with on their own.
// A deal is { t: [club, club], men: [[ids], [ids]], picks: [[ids], [ids]] }: what each club sends. With three clubs each list has three. It may also hold
// to: { id: which of the clubs it goes to } (needed only with three; 'cash0' for the money the first club sends), terms: { pick: places protected, or 'swap' } (see picks.js),
// cash: [money each sends], and sign: { man: { pay, years, opt } } for free agents who sign with their old club only to be sent on.
import { takeBack, cost, money, DEADLINE, TRADEABLE, ROSTER } from './rules.js';
import { clamp } from '../math.js';
import { english, phrase, small, tr } from '../i18n.js';
export const copy = d => JSON.parse(JSON.stringify(d));
// which of the clubs gets what club i sends
export const goes = (d, i, id) => d.to?.[id] ?? (i ? 0 : 1);
const cashTo = (d, i) => goes(d, i, `cash${i}`), cashOf = (d, i) => d.cash?.[i] || 0;
// what club i gets: { men, picks, cash }
export function gets(d, i) { const from = l => l.flatMap((ids, j) => j === i ? [] : ids.filter(id => goes(d, j, id) === i)); return { men: from(d.men), picks: from(d.picks), cash: d.t.reduce((a, _, j) => a + (j !== i && cashOf(d, j) && cashTo(d, j) === i ? cashOf(d, j) : 0), 0) }; }
const SOLD = .5, SPARE = .12, LEAVING = .3; // what a free agent is worth in a sign-and-trade: to a club that needs one to get him, to a club that could sign him anyway, and to the club he is leaving
const NEED = [english('They need a point guard like {name}'), english('They need a shooting guard like {name}'), english('They need a small forward like {name}'), english('They need a power forward like {name}'), english('They need a center like {name}')];
const ENOUGH = [english('They have enough point guards without {name}'), english('They have enough shooting guards without {name}'), english('They have enough small forwards without {name}'), english('They have enough power forwards without {name}'), english('They have enough centers without {name}')];
export class Trades {
  constructor(L) { this.L = L; }
  get open() { const { s } = this.L; return s.phase === 'pre' || s.phase === 'reg' && s.day <= DEADLINE || s.phase === 'draft' || s.phase === 'opts' || s.phase === 'fa'; }
  pick(id) { const { picks } = this.L.s; if (this.had !== picks || this.byId.size !== picks.length) { this.had = picks; this.byId = new Map(picks.map(k => [k.id, k])); } return this.byId.get(id); }
  picksOf(t) { const { s } = this.L; return s.picks.filter(k => k.own === t && !k.used).sort((a, b) => a.y - b.y || a.r - b.r); }
  // those no older deal has a claim on
  loose(t) { return this.picksOf(t).filter(k => !this.L.picks.tied(k)); }
  // why this man can't be traded now, or ''
  barred(p) {
    const { s, contracts, career } = this.L; if (career.is(p) && career.stays()) return tr('His club won’t hear of it'); if ((s.phase === 'draft' || s.phase === 'opts') && contracts.left(p) <= 1 && p.con.from <= s.season) return tr('His contract is ending');
    const g = p.signed; if (!g || g.season !== s.season || p.con && p.con.rookie) return ''; if (s.phase === 'fa' || s.phase === 'pre' || g.phase !== 'reg' && s.day < TRADEABLE) return tr('Just signed: can be traded from 15 December'); if (g.phase === 'reg' && s.day < Math.max(TRADEABLE, g.day + 90)) return tr('Just signed: cannot be traded for three months'); return '';
  }
  // what a club may still send in cash this season
  cashLeft(t) { return Math.max(0, this.L.contracts.lines.cash - (this.L.s.teams[t].used.cash || 0)); }
  // --------------------------------------------------------------- signing a man and trading him at once
  // the most his old club could pay him, or 0 when it has no such right
  signMax(p) { const { s, contracts } = this.L, w = p.tid === -1 && p.rights != null && contracts.ways(p.rights, p).find(x => x.how === 'bird'); return s.phase === 'fa' && !p.sheet && w ? w.max : 0; }
  // why free agent p can't sign with club t and go to club u on this contract, or ''. The best men listen to everybody first
  unsigned(p, t, u, c) {
    const { L } = this, { s, contracts: C } = L, name = p.name; if (s.phase !== 'fa' || p.tid !== -1 || p.rights !== t || p.sheet) return tr('{name} is not the {team}’s free agent to trade.', { name, team: L.clubs[t].nick }); const wait = L.market.wait(p); if (s.day < wait) return tr({ one: '{name} wants to hear from other clubs first. Ask again in a day.', other: '{name} wants to hear from other clubs first. Ask again in {n} days.' }, { name, n: wait - s.day });
    if (c.years < 3 || c.years > 4) return tr('{name} has to sign for three or four years.', { name }); if (c.pay < C.least(p) || c.pay > this.signMax(p) + 1) return tr('The {team} can pay {name} between {low} and {high}.', { team: L.clubs[t].nick, name, low: money(C.least(p)), high: money(this.signMax(p)) });
    const look = L.market.weigh(p, u, c); if (look.score < 1) return tr('{name} won’t sign with the {team} for that: {why}.', { name, team: L.clubs[u].nick, why: c.pay < look.ask ? tr('he asks for about {pay}', { pay: money(look.ask) }) : small(look.why.find(x => !x[1])?.[0] || tr('Wants more money')) }); return '';
  }
  // --------------------------------------------------------------- the rules
  // { ok, sides: [{ out, back, after, errors, hard }] }
  check(deal) {
    const { L } = this, { s, contracts } = L, l = contracts.lines, sign = deal.sign || {}, moved = deal.picks.flat(), sides = deal.t.map((t, i) => {
      const come = gets(deal, i), go = deal.men[i].map(id => L.people.get(id)), pay = p => sign[p.id] ? sign[p.id].pay : contracts.salary(p), sum = a => a.reduce((n, p) => n + pay(p), 0), old = go.filter(p => !sign[p.id]), new1 = go.filter(p => sign[p.id]), men = come.men.map(id => L.people.get(id)), out = sum(go), back = sum(men), after = contracts.payroll(t) - sum(old) + back, errors = [], team = L.clubs[t].nick; let hard = null;
      for (const p of old) { if (p.tid !== t) { errors.push(tr('{name} is no longer with the {team}.', { name: p.name, team })); continue; } const why = this.barred(p); if (why) errors.push(tr('{name}: {why}.', { name: p.name, why: small(why) })); }
      for (const p of new1) { const why = this.unsigned(p, t, deal.t[goes(deal, i, p.id)], sign[p.id]); if (why) errors.push(why); }
      const free = contracts.figure(t) - sum(old) - new1.reduce((a, p) => a + contracts.hold(p), 0) + back <= l.cap; if (!free && back > 0) {
        if (after > l.apron1) { if (back > out) errors.push(tr('The {team} would be over the first apron, so they can’t take back more salary than they send.', { team })); } else if (back > takeBack(out, s.cap)) errors.push(tr('The {team} can take back at most {sum} for what they send.', { team, sum: money(takeBack(out, s.cap)) })); else if (back > out) hard = 'apron1';
        if (after > l.apron2 && go.length > 1) { const gone = go.map(pay).sort((a, b) => b - a), got = men.map(pay).sort((a, b) => b - a); if (got.some((v, k) => v > (gone[k] ?? 0))) errors.push(tr('The {team} would be over the second apron, so they can’t add salaries together to match.', { team })); }
      }
      if (men.some(p => sign[p.id])) { hard = 'apron1'; if (after > l.apron1) errors.push(tr('The {team} would be over the first apron, so they can’t take a man who signs only to be traded.', { team })); }
      const cash = cashOf(deal, i); if (cash) { if (cash > this.cashLeft(t)) errors.push(tr('The {team} can send {sum} more in cash this season.', { team, sum: money(this.cashLeft(t)) })); if (after > l.apron2) errors.push(tr('The {team} would be over the second apron, so they can’t send cash.', { team })); }
      if (after > contracts.ceiling(t) && back > out) errors.push(tr('The {team} are hard-capped and would go over their apron.', { team })); const size = L.roster(t).length - old.length + men.length, max = s.phase === 'reg' || s.phase === 'post' ? ROSTER.max : ROSTER.camp; if (size > max && (t === L.boss || size > max + 2)) errors.push(tr('The {team} would have {n} players. The limit is {most}.', { team, n: size, most: max }));
      for (const id of deal.picks[i]) { const k = this.pick(id), tied = L.picks.tied(k), term = deal.terms?.[id] ?? null; if (tied) errors.push(tr('The {team} can’t trade their {year} first-round pick. {why}.', { team, year: k.y, why: tied })); else if (term && !L.picks.terms(k, t, deal.t[goes(deal, i, id)], moved).includes(term)) errors.push(term === 'swap' ? tr('There are no two free first-round picks of {year} to swap.', { year: k.y }) : tr('The {team} can’t protect their {year} pick, because next year’s isn’t free to stand in for it.', { team, year: k.y })); }
      const gap = this.stepien(t, deal.picks[i], come.picks, deal.terms); if (gap) errors.push(tr('The {team} would have no first-round pick in {year} or {next}. A club must keep one in every two years.', { team, year: gap, next: gap + 1 })); return { t, out, back, after, errors, hard, size };
    }), empty = deal.t.some((_, i) => { const g = gets(deal, i); return !deal.men[i].length && !deal.picks[i].length && !cashOf(deal, i) || !g.men.length && !g.picks.length && !g.cash; }); return { ok: !empty && this.open && sides.every(x => !x.errors.length), empty, sides };
  }
  // The first of two drafts in a row without a first-round pick, or null. A protected pick may not arrive, so it doesn't count for whoever is owed it. For the club that owes it, one of the two years is gone but never both
  stepien(t, go, come, terms = {}) {
    const { s } = this.L; if (!go.some(id => this.pick(id).r === 1 && terms[id] !== 'swap')) return null; const n = {}, owes = []; for (const k of s.picks) {
      if (k.used || k.r !== 1) continue; n[k.y] ??= 0; const term = terms[k.id], gone = term !== 'swap' && go.includes(k.id), here = k.own === t ? !gone : term !== 'swap' && come.includes(k.id), prot = gone ? term : k.prot || (here && k.own !== t ? term : null), back = k.from === t; if (here && (!prot || back)) n[k.y]++; if (!here && back && prot) owes.push(k.y);
    }
    for (const y of owes) if (n[y + 1]) n[y + 1]--; const ys = Object.keys(n).map(Number).sort((a, b) => a - b); for (let i = 1; i < ys.length; i++) if (!n[ys[i]] && !n[ys[i - 1]] && !owes.includes(ys[i - 1])) return ys[i - 1]; return null;
  }
  // --------------------------------------------------------------- what a club thinks of it
  // memo keeps values while many deals are compared. Returns { ok, got, gave, mood }: mood 1 is exactly enough
  judge(deal, i, memo = new Map(), t = deal.t[i]) {
    const { L } = this, { market } = L, come = gets(deal, i), sign = deal.sign || {}, of = (key, f) => { const k = t + key; if (!memo.has(k)) memo.set(k, f()); return memo.get(k); }, man = id => sign[id] ? this.signed(id, sign[id], t) : of('p' + id, () => market.value(L.people.get(id), t));
    const pick = (id, u) => { const term = deal.terms?.[id] ?? null; return of(`k${id}/${term}${term === 'swap' ? u : ''}`, () => market.pick(this.pick(id), t, term, u)); }, get = id => L.people.get(id), after = [...L.roster(t).filter(p => !deal.men[i].includes(p.id)), ...come.men.map(get)], fit = (id, v, on) => v > 0 ? v * market.fit(get(id), after, on, t) : v; // how well he suits them depends on who else will be there
    const sum = l => l.sort((a, b) => b - a).reduce((a, x, n) => a + (x > 0 && n > 2 ? x * .8 : x), 0), top = l => Math.max(0, ...l.map(id => get(id).ovr)), old = deal.men[i].filter(id => !sign[id]), mine = top(old), his = top(come.men), eager = this.eager(deal, i, come, t, of);
    const got = sum([...come.men.map(id => fit(id, man(id), true)), ...come.picks.map(id => pick(id, t) * eager), come.cash ? market.cash(come.cash) : 0]); let gave = sum([...deal.men[i].map(id => fit(id, man(id), false)), ...deal.picks[i].map(id => pick(id, deal.t[goes(deal, i, id)])), cashOf(deal, i) ? market.cash(cashOf(deal, i)) : 0]);
    if (mine > his && mine >= 81) gave *= 1 + Math.min(.16, (mine - his) * .022 + .03); // nobody gives up the best man in a deal for the sum of its parts
    const crowd = Math.max(0, come.men.length - deal.men[i].length) * .22, need = gave + crowd; const ok = got >= need * 1.02 + .06; return { ok, got, gave: need, gap: need * 1.02 + .06 - got, mood: clamp(need > .05 ? got / (need * 1.02 + .06) : got > 0 ? 1.5 : 0, 0, 2) };
  }
  // A free agent in a sign-and-trade. The club he leaves loses little, unless it could and would have kept him; the one he goes to doesn't pay full price for a man who could go anywhere
  signed(id, c, t) {
    const { L } = this, { contracts: C } = L, p = L.people.get(id), v = L.market.value(p, t, { from: L.s.season, y: C.spread(c.pay, c.years, .05) }); if (p.rights === t) return Math.max(0, v) * (p.rfa || L.market.bid(t, p) ? 1 : LEAVING); return v > 0 ? v * (C.how(t, p, c.pay, c.years).way ? SPARE : SOLD) : v;
  }
  // on draft night a club may be in love with somebody who won't last until its own turn, and pays a little over the odds to move up
  eager(deal, i, come, t, of) { const { draft } = this.L, now = this.L.s.phase === 'draft' && draft.now; if (!now || !come.picks.includes(now.id)) return 1; return of('love', () => { const l = draft.prospects().map(p => draft.rate(p, t)).sort((a, b) => b - a); return l.length > 1 ? 1 + clamp((l[0] - l[1]) * .07, 0, .22) : 1; }); }
  // what the men on offer do for the places club i has to fill: [[text, good?]]
  notes(deal, i) { const { L } = this, t = deal.t[i], come = gets(deal, i).men.map(id => L.people.get(id)), after = [...L.roster(t).filter(p => !deal.men[i].includes(p.id)), ...come], name = p => ({ name: p.name }); return come.flatMap(p => { const f = L.market.fit(p, after, true, t); return f > 1.02 ? [[tr(NEED[p.pos], name(p)), true]] : f < .97 ? [[tr(ENOUGH[p.pos], name(p)), false]] : []; }); }
  // --------------------------------------------------------------- doing it
  // one thing a club sends, as it goes in the news
  what(deal, id) { const { L } = this, k = this.pick(id), p = !k && L.people.get(id), term = deal.terms?.[id]; return p ? `${p.first} ${p.name}` : term === 'swap' ? phrase('the right to swap first-round picks in {year}', { year: k.y }) : L.picks.drawn(k) ? phrase('pick {n}', { n: L.market.lands(k) }) : phrase('a {pick}', { pick: L.picked(k, term) }); }
  make(deal) {
    const { L } = this, { s } = L, { sides } = this.check(deal), n = deal.t.length, nick = i => L.clubs[deal.t[i]].nick, list = l => l.length ? l : phrase('nothing'), sent = (i, j) => { const l = [...deal.men[i], ...deal.picks[i]].filter(id => goes(deal, i, id) === j).map(id => this.what(deal, id)); if (cashOf(deal, i) && cashTo(deal, i) === j) l.push(phrase('{sum} in cash', { sum: cost(cashOf(deal, i)) })); return l; };
    const get = j => phrase('The {team} get {what}.', { team: nick(j), what: list(deal.t.flatMap((_, i) => i === j ? [] : sent(i, j))) }), text = n === 2 ? phrase('The {team} send {what} to the {other} for {back}.', { team: nick(0), what: list(sent(0, 1)), other: nick(1), back: list(sent(1, 0)) }) : phrase('Three clubs make a trade. {first} {second} {third}', { first: get(0), second: get(1), third: get(2) });
    deal.t.forEach((t, i) => { if (sides[i].hard && !s.teams[t].hard) s.teams[t].hard = sides[i].hard; }); const top = Math.max(0, ...deal.men.flat().map(id => L.people.get(id).ovr)); deal.t.forEach((t, i) => {
      for (const id of deal.men[i]) { const p = L.people.get(id), to = deal.t[goes(deal, i, id)], c = deal.sign?.[id]; if (c) { L.contracts.sign(p, to, c, { how: 'sent', raise: .05 }); continue; } p.asked = false; p.mor = clamp(p.mor * .4 + 38, 0, 100); p.block = false; L.move(p, to); }
      for (const id of deal.picks[i]) { const k = this.pick(id), to = deal.t[goes(deal, i, id)], term = deal.terms?.[id]; if (term === 'swap') { k.swap = to; continue; } k.own = to; if (term) k.prot = term; if (k.own === k.from) delete k.prot; }
      const cash = cashOf(deal, i); if (cash) { const team = s.teams[t], to = s.teams[deal.t[cashTo(deal, i)]]; team.used.cash = (team.used.cash || 0) + cash; team.books.cash = (team.books.cash || 0) - cash; to.books.cash = (to.books.cash || 0) + cash; }
    });
    L.news('trade', text, deal.t.slice(), deal.men.flat(), top); s.offers = s.offers.filter(o => this.valid(o.deal)); if (s.phase === 'reg') for (const t of deal.t) if (t !== L.boss) L.cut(t);
  }
  valid(d) { const { L } = this; return d.t.every((t, i) => d.men[i].every(id => { const p = L.people.get(id); return p && (d.sign?.[id] ? p.tid === -1 && p.rights === t && !p.sheet && L.s.phase === 'fa' : p.tid === t); }) && d.picks[i].every(id => { const k = this.pick(id); return k && !k.used && k.own === t && !L.picks.tied(k); })); }
  // --------------------------------------------------------------- finding deals
  // What club t would send club u for these men: the packages both the rules and club t accept, best for u first. fine: what makes a deal legal, when it is to be part of a larger one
  offersFrom(t, u, ids, { memo = new Map(), picks = true, keep = 1, eye = null, fine = d => this.legal(d) } = {}) {
    const { L } = this, { market } = L, found = [], pool = L.roster(t).filter(p => !this.barred(p) && !this.laidUp(p)).sort((a, b) => b.ovr - a.ovr), sets = [[]]; pool.forEach((p, i) => { sets.push([p.id]); for (let j = i + 1; j < pool.length; j++) sets.push([p.id, pool[j].id]); }); const mine = this.loose(t).filter(k => picks && k.y - L.s.season < 5), sent = ids.map(id => L.people.get(id));
    const want = ids.reduce((a, id) => a + market.value(L.people.get(id), eye), 0), worth = new Map([...ids, ...pool.map(p => p.id)].map(id => [id, market.value(L.people.get(id), t)])), most = ids.reduce((a, id) => a + Math.max(worth.get(id), worth.get(id) * 1.1), 0); for (const men of sets) {
      if (men.length && most < men.reduce((a, id) => a + worth.get(id), 0) * 1.02 + .06) continue; // far too much, however well the men suit them
      const d = { t: [u, t], men: [ids, men], picks: [[], []], terms: {} }; let j = this.judge(d, 1, memo); if (!j.ok && men.length) continue; if (men.some(id => { const p = L.people.get(id); return p.ovr >= sent[0].ovr + 3 && p.ovr > 80; }) && ids.length < 2) continue; if (men.length && !fine(d)) continue;
      // every pick they can afford to add. One that is too much as it is may do with protection
      for (const k of mine) { if (d.picks[1].length > 2) break; d.picks[1].push(k.id); let ok = false; for (const term of k.r === 1 && k.from === t && j.gap < -.3 ? L.picks.terms(k, t, u, d.picks[1]).filter(x => x !== 'swap') : [null]) { if (term) d.terms[k.id] = term; if (ok = this.judge(d, 1, memo).ok && !this.stepien(t, d.picks[1], [], d.terms)) break; } if (ok) j = this.judge(d, 1, memo); else { d.picks[1].pop(); delete d.terms[k.id]; } }
      if (!d.men[1].length && (!d.picks[1].length || !fine(d)) || !this.judge(d, 1, memo).ok) continue;
      const gain = men.reduce((a, id) => a + market.value(L.people.get(id), eye), 0) + d.picks[1].reduce((a, id) => a + market.pick(this.pick(id), eye, d.terms[id] ?? null), 0); found.push({ deal: d, gain: gain - want, worth: gain });
    } return found.sort((a, b) => b.gain - a.gain).slice(0, keep);
  }
  legal(d) { return this.check(d).ok; }
  // Every club's best offer for one of the user's men, best first.
  shop(ids) { const { s } = this.L, memo = new Map(); if (!this.open) return []; return s.teams.map(t => t.id).filter(t => t !== s.user).flatMap(t => this.offersFrom(t, s.user, ids, { memo })).sort((a, b) => b.gain - a.gain).slice(0, 8); }
  // What else club i=1 would want from the user to say yes: the smallest addition that makes the deal work.
  ask(deal) {
    const { L } = this, [u, t] = deal.t, memo = new Map(), gone = deal.picks.flat(), add = [...this.loose(u).filter(k => !deal.picks[0].includes(k.id)).flatMap(k => L.picks.terms(k, u, t, gone).filter(x => x !== 4).map(term => ({ pick: k.id, term }))), ...L.roster(u).filter(p => !deal.men[0].includes(p.id) && !this.barred(p)).map(p => ({ man: p.id }))];
    const put = l => ({ ...deal, men: [[...deal.men[0], ...l.filter(x => x.man).map(x => x.man)], deal.men[1]], picks: [[...deal.picks[0], ...l.filter(x => x.pick).map(x => x.pick)], deal.picks[1]], terms: { ...deal.terms, ...Object.fromEntries(l.filter(x => x.term).map(x => [x.pick, x.term])) } });
    const cost = new Map(add.map(x => [x, x.man ? L.market.value(L.people.get(x.man)) : L.market.pick(this.pick(x.pick), null, x.term, t)])); let best = null; const look = l => { const c = l.reduce((a, x) => a + cost.get(x), 0); if (best && c >= best.c) return; const d = put(l); if (this.judge(d, 1, memo).ok && this.legal(d)) best = { d, c }; }; if (this.legal(deal) && this.judge(deal, 1, memo).ok) return null;
    for (const x of add) look([x]); if (!best) for (let i = 0; i < add.length; i++) for (let j = i + 1; j < add.length; j++) if (!add[i].pick || add[i].pick !== add[j].pick) look([add[i], add[j]]); return best && best.d;
  }
  // Two clubs can't agree because the second doesn't want the first one's men, or can't take their pay. Third clubs that would have them, and send the second something it does want: [deals], cheapest for the first club first
  third(deal, keep = 4, most = 30) {
    const { L } = this, { s, dice } = L, [a, b] = deal.t, ids = deal.men[0], found = []; if (!this.open || !ids.length || !deal.men[1].length && !deal.picks[1].length || deal.sign && Object.keys(deal.sign).length || this.check(deal).sides[0].errors.length) return found;
    let clubs = s.teams.map(t => t.id).filter(t => t !== a && t !== b && t !== L.boss); if (most < clubs.length) clubs = dice.shuffle(clubs).slice(0, most); const memo = new Map(), price = (id, term) => L.market.pick(this.pick(id), null, term ?? null, b);
    // x: what the third club would send, as a deal between it and the first
    const join = x => { const to = {}, set = (l, j) => { for (const id of l) to[id] = j; }; set(ids, 2); set(deal.picks[0], 1); set([...deal.men[1], ...deal.picks[1]], 0); set([...x.men[1], ...x.picks[1]], 1); to.cash0 = 1; to.cash1 = 0; return { t: [a, b, x.t[1]], men: [ids.slice(), deal.men[1].slice(), x.men[1].slice()], picks: [deal.picks[0].slice(), deal.picks[1].slice(), x.picks[1].slice()], to, terms: { ...deal.terms, ...x.terms }, cash: [cashOf(deal, 0), cashOf(deal, 1), 0] }; };
    // what the user could add to win the second club over. Other clubs aren't asked for more
    const more = a !== L.boss ? [] : this.loose(a).filter(k => !deal.picks[0].includes(k.id)).flatMap(k => L.picks.terms(k, a, b, deal.picks.flat()).filter(x => x !== 4).map(term => ({ id: k.id, term, c: price(k.id, term) }))).sort((x, y) => x.c - y.c);
    for (const c of clubs) for (const o of this.offersFrom(c, a, ids, { memo, eye: b, keep: 3, fine: x => this.legal(join(x)) })) {
      const d = join(o.deal), happy = () => this.judge(d, 1, memo).ok, fine = () => happy() && this.legal(d) && this.judge(d, 2, memo).ok; if (!happy()) for (const m of more) { d.picks[0].push(m.id); d.to[m.id] = 1; if (m.term) d.terms[m.id] = m.term; if (fine()) break; d.picks[0].pop(); delete d.to[m.id]; delete d.terms[m.id]; }
      if (!fine()) continue; for (let i = d.picks[0].length - 1; i >= 0; i--) { const [x] = d.picks[0].splice(i, 1); if (!fine()) d.picks[0].splice(i, 0, x); } found.push([d.picks[0].reduce((n, id) => n + price(id, d.terms[id]), 0), d]); break; // with a third club in it the first may not need to add so much
    } return found.sort((x, y) => x[0] - y[0]).slice(0, keep).map(x => x[1]);
  }
  // --------------------------------------------------------------- the other clubs' own ideas, once a day
  day() {
    const { L } = this, { s, dice } = L; if (!this.open || s.phase === 'reg' && s.day < 20) return; const late = s.phase === 'reg' ? clamp((s.day - DEADLINE + 16) / 16, 0, 1) : 0, rate = s.phase === 'reg' ? .28 + late * .6 : s.phase === 'fa' ? .55 : 0; if (dice.chance(rate)) this.between(); for (let i = 0; i < late * 3; i++) this.between(); if (dice.chance(s.phase === 'reg' ? .06 + late * .3 : .12)) this.approach();
  }
  // the terms club i=1 may put on a pick, with no more than one swap to a deal
  strings(d, k) { const l = this.L.picks.terms(k, d.t[1], d.t[0], d.picks.flat()); return Object.entries(d.terms).some(([id, x]) => x === 'swap' && +id !== k.id) ? l.filter(x => x !== 'swap') : l; }
  // nobody goes looking for a man who will be out for months
  laidUp(p) { return !!p.inj && p.inj.days > 45; }
  // Take back whatever club 1 put in that club 0 doesn't need to say yes, and protect the picks that stay as far as it will stand for
  shave(d, memo) {
    const fine = () => this.legal(d) && this.judge(d, 0, memo).ok && this.judge(d, 1, memo).ok; d.terms ||= {}; for (const l of [d.picks[1], d.men[1]]) for (let i = l.length - 1; i >= 0; i--) { const [x] = l.splice(i, 1); if (!d.men[1].length && !d.picks[1].length || !fine()) l.splice(i, 0, x); }
    for (const id of d.picks[1]) { const was = d.terms[id]; for (const term of this.strings(d, this.pick(id)).slice(1).reverse()) { if (typeof was === 'number' && term !== 'swap' && term <= was) break; d.terms[id] = term; if (fine()) break; if (was) d.terms[id] = was; else delete d.terms[id]; } }
  }
  // two other clubs, or three when two can't agree. In the summer there is time to fill their empty places; in the season there isn't
  between() {
    const { L } = this, { s, dice, market } = L, clubs = s.teams.map(t => t.id).filter(t => t !== L.boss), sells = clubs.filter(t => market.mode(t) <= 0), buys = clubs.filter(t => market.mode(t) >= 0); if (!sells.length || !buys.length) return; const wants = sells.filter(t => L.roster(t).some(p => p.asked && !this.barred(p) && !this.laidUp(p))), t = dice.pick(wants.length && dice.chance(.4) ? wants : sells), men = L.roster(t).filter(p => !this.barred(p) && !this.laidUp(p) && p.ovr >= 75 && (p.asked || L.people.age(p) >= 26 || L.contracts.left(p) === 1)); if (!men.length) return; const p = dice.weighted(men, q => q.asked ? 12 : 1), memo = new Map(); let near = null;
    const done = d => { this.make(d); if (s.phase === 'reg') for (const c of d.t) L.market.fill(c, L.fewest(c)); return d; };
    for (const u of dice.shuffle(buys.filter(b => b !== t)).slice(0, 7)) { const l = this.offersFrom(u, t, [p.id], { memo, eye: t, keep: 3 }), o = l.find(x => x.worth >= market.value(p, t) && this.judge(x.deal, 0, memo).ok); if (o) { this.shave(o.deal, memo); return done(o.deal); } if (!near && l[0] && l[0].deal.men[1].length) near = l[0].deal; }
    if (!near || !dice.chance(.5)) return; const d = { t: [near.t[1], t], men: [near.men[1], near.men[0]], picks: [near.picks[1], []], terms: near.terms }, [three] = this.third(d, 1, 9); if (three) return done(three);
  }
  // somebody calls the user
  approach() {
    if (this.L.boss < 0) return; const { L } = this, { s, dice, market } = L, men = L.roster(s.user).filter(p => !this.barred(p) && p.ovr > 72); if (!men.length || s.offers.length > 3) return; const p = dice.weighted(men, q => q.block ? 9 : q.asked ? 5 : 1), memo = new Map(), clubs = dice.shuffle(s.teams.map(t => t.id).filter(t => t !== s.user && !s.offers.some(o => o.deal.t[1] === t))).slice(0, 10), l = clubs.flatMap(t => this.offersFrom(t, s.user, [p.id], { memo })).filter(o => o.gain > -market.value(p) * .12 - .1).sort((a, b) => b.gain - a.gain); if (!l.length) return;
    const { deal } = l[Math.min(l.length - 1, dice.int(3))]; this.offer(deal, phrase('The {team} call about {name}.', { team: L.clubs[deal.t[1]].nick, name: `${p.first} ${p.name}` }), [p.id]);
  }
  // news: how the news puts it
  offer(deal, news, people = []) { const { L } = this, { s } = L, t = deal.t[1]; s.offers.push({ id: s.nextId++, deal, until: L.now() + 4 * 864e5 }); L.news('offer', news, [t], people); L.flag('offer', phrase('The {team} have made you a trade offer.', { team: L.clubs[t].nick })); }
  // --------------------------------------------------------------- draft night
  // before the first pick is made: some clubs would rather have a man who can play now, or a pick
  eve() { for (let i = 0; i < 4; i++) this.between(); if (this.L.dice.chance(.6)) this.approach(); }
  // What a club further down would give the one on the clock to choose in its place, or null: its own pick tonight and whatever else that takes
  climb() {
    const { L } = this, { s, dice, draft } = L, now = draft.now, t = now.k.own, memo = new Map(), seen = new Set([t, L.boss]); for (const o of dice.shuffle(s.draft.order.slice(s.draft.at + 2, s.draft.at + 10))) {
      const k = this.pick(o.id), u = k.own; if (seen.has(u)) continue; seen.add(u); const d = { t: [t, u], men: [[], []], picks: [[now.id], [k.id]], terms: {} }, more = this.loose(u).filter(x => x !== k && x.y - s.season < 5).map(x => [L.market.pick(x), x]).sort((a, b) => b[0] - a[0]);
      for (const [, x] of more) { if (this.judge(d, 0, memo).ok || d.picks[1].length > 3) break; d.picks[1].push(x.id); let ok = false; for (const term of this.strings(d, x)) { if (term) d.terms[x.id] = term; if (ok = this.judge(d, 1, memo).ok) break; } if (!ok) { d.picks[1].pop(); delete d.terms[x.id]; } } if (!this.judge(d, 0, memo).ok || !this.judge(d, 1, memo).ok || !this.legal(d)) continue; this.shave(d, memo); if (d.picks[1].includes(k.id)) return d;
    } return null;
  }
  // late in the second round a club that pays a lot already would sooner have the money
  sell() { const { L } = this, { s, dice, contracts: C, draft } = L, { k } = draft.now, t = k.own; if (C.payroll(t) < C.lines.tax) return; const d = { t: [t, dice.pick(s.teams.map(x => x.id).filter(x => x !== t && x !== L.boss))], men: [[], []], picks: [[k.id], []], cash: [0, Math.round(C.lines.cash * dice.range(.6, 1))] }; if (this.legal(d) && this.judge(d, 0).ok) this.make(d); }
  // somebody is on the clock. Another club may do a deal for his pick; the user is asked first
  clock() { const { L } = this, { s, dice, draft } = L, { now } = draft, mine = now.k.own === L.boss; if (now.n > L.s.teams.length) { if (!mine && dice.chance(.12)) this.sell(); return; } if (!dice.chance(mine ? .5 : .2)) return; const d = this.climb(); if (!d) return; if (mine) this.offer(d, phrase('The {team} call about pick {n}.', { team: L.clubs[d.t[1]].nick, n: now.n })); else this.make(d); }
}
