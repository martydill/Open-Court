// The rosters: who is on the floor, who sits, how rested the bench is, and everybody's line in the box score.
// The coach's habits, as shares of the whole game. In a short game the first two are at least LEAST seconds, or men would come and go all the time.
const SPELL = .17, REST = .09, CLOSE = .12, LEAST = [80, 60], RISK = .25; // how long a starter stays on before he is due a rest, how long he then sits, and how long before the end the starters come back. RISK: until this much is left, a man who is one foul from going out sits
const SHIFT = .05, TIRED = .35; // a reserve the user plays: how far, as a share of the game, he may be ahead of or behind the minutes his coach means to give him, and how little wind sends him to the bench at once
export class Bench {
  constructor(G) {
    this.G = G; const lines = G.o.line || []; this.pool = G.T.map((t, k) => (lines[k] || t.roster).slice()); this.starters = this.pool.map(l => l.slice(0, 5));
    this.box = {}; this.fuel = {}; // both by player key; fuel holds the energy of men who have sat down
    this.played = 0; this.since = {}; // seconds of play so far, and when each man last came on or off
    this.time = {}; // seconds each man has been on the floor, by the clock
    this.out = new Set(); // keys of men who take no further part: hurt, or fouled out
    this.asked = new Map(); // the changes the user wants at the next stoppage: the key of the man who comes off, and who comes on for him
  }
  line(pl) { return this.box[pl.key] || (this.box[pl.key] = { pl, pts: 0, reb: 0, ast: 0, stl: 0, blk: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0, tov: 0, pf: 0 }); }
  on(pl) { return this.G.p.find(p => p.key === pl.key); }
  energy(pl) { const p = this.on(pl); return p ? p.en : this.fuel[pl.key] ? this.fuel[pl.key].en : 1; }
  bring(p, pl) { if (p.key === pl.key || this.on(pl) || this.out.has(pl.key)) return false; this.fuel[p.key] = { en: p.en, cap: p.cap }; this.since[p.key] = this.since[pl.key] = this.played; this.G.log.sub(p.team, pl, p.pl); p.become(pl, this.fuel[pl.key] || { en: 1, cap: 1 }); p.st = this.line(pl); this.G.emit('sub', { i: p.id }); if (this.G.o.lock) { this.G.find(); if (p.team === 0) this.G.controls.clear(); } return true; }
  tick(s) { for (const p of this.G.p) this.time[p.key] = (this.time[p.key] || 0) + s; }
  // the user wants `pl` on for `p`. It waits for a stoppage, so that a shot in the air, a pass or a foul still belongs to whoever it was
  ask(p, pl) { if (p.key === pl.key || this.on(pl) || this.out.has(pl.key)) return false; this.forget(pl); this.asked.set(p.key, pl); return true; }
  // never mind the change he is part of, whether he comes on or off
  forget(pl) { for (const [k, q] of this.asked) if (k === pl.key || q === pl) this.asked.delete(k); }
  // the user's changes, now that play has stopped. Whoever is about to shoot free throws or jump for the ball stays on and is changed at the next one, unless he can't go on. Says who came and went
  carryOut(...stay) {
    const moved = new Set(); for (const [k, pl] of [...this.asked]) { const p = this.G.p.find(q => q.key === k); if (p && stay.includes(p) && !this.out.has(k)) continue; this.asked.delete(k); if (p && this.bring(p, pl)) moved.add(k).add(pl.key); } return moved;
  }
  // how long he has been on, or off, as a share of the game
  spell(pl) { return (this.played - (this.since[pl.key] || 0)) / this.G.o.len; }
  rest(dt) { if (this.G.phase === 'live') this.played += dt; for (const k in this.fuel) { const f = this.fuel[k]; if (!this.G.p.some(p => p.key === k)) { f.cap = Math.min(1, f.cap + dt * .012); f.en = Math.min(f.cap, f.en + dt * .035); } } }
  // a break between quarters, or halftime. e0 remembers how tired each man came off, for rotate.
  recover(half) { for (const p of this.G.p) { p.e0 = p.en; p.breathe(half ? .26 : .12, half ? .18 : .07); } for (const k in this.fuel) { const f = this.fuel[k]; f.cap = Math.min(1, f.cap + .3); f.en = Math.min(f.cap, f.en + .5); } }
  // who sits and who comes back at a stoppage; at a break the whole five is reconsidered. stay: men who are about to jump for the ball, and have to do it themselves
  rotate(brk, stay = []) { const G = this.G, moved = this.carryOut(...stay); for (const p of stay) moved.add(p.key); this.helpOff(); if (!G.o.solo) for (const t of [0, 1]) if (G.coaching.bot(t) || G.o.auto) this.rotateTeam(t, brk, moved); }
  // whoever is out leaves the floor at the first stoppage, if there is anybody to take his place
  helpOff() { if (this.out.size) for (const p of this.G.p) if (this.out.has(p.key)) { const sub = this.reserve(p.team, p) || this.pool[p.team].find(q => !this.on(q) && !this.out.has(q.key)); if (sub) this.bring(p, sub); } }
  // moved: men the user has just changed, whom the coach leaves alone this time
  rotateTeam(t, brk, moved) { for (const [p, pl] of this.changes(t, brk)) if (!moved.has(p.key) && !moved.has(pl.key)) this.bring(p, pl); }
  // one more foul and he is out
  atRisk(pl) { const { dq } = this.G.o, q = this.box[pl.key]; return !!dq && !!q && q.pf >= dq - 1; }
  // who would sit down if the ball were dead now, and who would come on for him: [[player, reserve], ...]
  changes(t, brk) {
    const l = this.usual(t, brk), { lock } = this.G.o; if (!lock || t || this.out.has(lock)) return l; const own = this.pool[0].find(q => q.key === lock); return !own || this.starters[0].includes(own) ? l : this.shift(l, own);
  }
  // The man the user plays comes off the bench: he is on the floor for the minutes his coach means to give him, in a few long turns. l: what the coach would do without him
  shift(l, pl) {
    const { G } = this, { len, mins = .3 } = G.o, me = this.on(pl), { gone } = G, owed = mins * gone - (this.time[pl.key] || 0) / len, rest = l.filter(([p, q]) => p !== me && q !== pl), taken = q => rest.some(c => c[1] === q);
    if (me) { const mine = l.find(([p]) => p === me), start = this.starters[0][me.role], sub = mine && mine[1] || [start, this.reserve(0, me)].find(q => q && !this.on(q) && !this.out.has(q.key) && !taken(q)); return sub && !taken(sub) && (me.en < TIRED || owed < -SHIFT && this.spell(pl) * len >= LEAST[1]) ? [...rest, [me, sub]] : rest; }
    // In a short overtime a full minute of rest would cost him the entire period.
    const overtime = G.per > G.quarters, minRest = overtime ? Math.min(LEAST[1], G.extra / 2) : LEAST[1];
    // In overtime bring him in once he falls behind his target. Waiting for
    // the usual half-shift deficit can leave no stoppage to get him back in.
    const behind = overtime ? owed >= 0 : owed >= SHIFT * .5;
    const needed = mins * (gone * len + G.clock) - (this.time[pl.key] || 0);
    if (mins <= 0 || gone < .1 && mins < .5 || this.energy(pl) < .6 || !behind && needed < G.clock * .9 || this.spell(pl) * len < minRest && this.time[pl.key]) return rest;
    const off = G.team(0).slice().sort((a, b) => Math.abs(a.pl.pos - pl.pos) - Math.abs(b.pl.pos - pl.pos) || a.en - b.en)[0]; return [...rest.filter(([p]) => p !== off), [off, pl]];
  }
  usual(t, brk) {
    const { G } = this, start = this.starters[t], left = G.clock / G.o.len, [stay, sit] = [SPELL, REST].map((v, i) => Math.max(v, LEAST[i] / G.o.len)), back = brk && G.per === 3 || G.per > G.quarters || G.clock < Math.max(30, G.o.len * CLOSE), save = pl => left > RISK && G.per <= G.quarters && this.atRisk(pl), team = G.team(t), l = [], sits = pl => l.some(([p]) => p.key === pl.key) || !this.on(pl) && !l.some(c => c[1].key === pl.key); // back: the starters return for the second half, to finish the game and for overtime; sits: once those already on the list have changed places
    for (const p of team) { const own = start[p.role]; if (p.key !== own.key && sits(own) && !this.out.has(own.key) && !save(own) && (back || this.energy(own) > .86 && this.spell(own) >= sit)) l.push([p, own]); }
    if (back) return l;
    const low = brk ? team.slice().sort((a, b) => (a.e0 ?? 1) - (b.e0 ?? 1)).filter((p, i) => i < 2 || (p.e0 ?? 1) < .5).slice(0, 3) : [], spent = p => brk ? low.includes(p) : p.en < .42, due = p => { const over = this.spell(p.pl) - stay; return G.o.fat && over >= 0 && left + over > CLOSE + sit; }, order = p => (save(p.pl) ? 4 : 0) + (p.en < .42 ? 2 : 0) + (due(p) ? 1 + this.spell(p.pl) : 0); // spent: he can hardly go on; save: he is kept out of trouble for the finish; due: he has been on long enough, and when that came there was time for him to rest before the finish; order: those a foul from going out go first, then the exhausted, then whoever has been on longest, then the men with the least wind
    const tired = team.filter(p => p.key === start[p.role].key && (save(p.pl) || spent(p) || due(p))).sort((a, b) => order(b) - order(a) || a.a.end - b.a.end); let n = Math.min(brk ? 3 : 2, 3 - start.filter(pl => sits(pl) && !this.out.has(pl.key)).length); // two starters always stay on
    for (const p of tired) { const sub = this.reserve(t, p, q => sits(q) && !this.on(q)); if (n > 0 && sub && (save(p.pl) || this.energy(sub) > (due(p) ? .7 : p.en + .02))) { n--; l.push([p, sub]); } }
    return l;
  }
  // those who will come on at the next stoppage, as far as anybody can tell: the user's changes, for whoever is out, and the coach's changes. The user makes his own unless he has left them to the coach
  due(t) {
    const { G } = this; if (G.o.solo || G.over) return []; const mine = t ? [] : [...this.asked.values()], free = p => t === 1 || !this.asked.has(p.key), sits = q => !this.on(q) && !mine.includes(q), l = G.team(t).filter(p => this.out.has(p.key) && free(p)).map(p => this.reserve(t, p, sits)).filter(Boolean);
    return [...mine, ...(l.length ? l : G.coaching.bot(t) || G.o.auto ? this.changes(t, !!G.brk).filter(c => free(c[0]) && !mine.includes(c[1])).map(c => c[1]) : [])];
  }
  // the man on the bench who would replace him: the same position if there is one
  reserve(t, p, sits = q => !this.on(q)) { const l = this.pool[t].filter(q => sits(q) && !this.out.has(q.key) && q.key !== this.G.o.lock && !this.starters[t].includes(q)); return l.find(q => q.pos === p.pl.pos) || l[p.role % 5]; }
}
