// Who starts, who comes off the bench and for how long.
import { clamp } from '../math.js';
const MINUTES = [34.5, 33.5, 32, 30.5, 28.5, 25, 20, 16, 12, 8], PLAYOFF = [40, 38, 37, 35, 32, 23, 17, 11, 6, 1];
// how much of a man's game is lost away from his own position
export const misfit = (pos, slot) => [0, 1.2, 4, 9, 15][Math.abs(pos - slot)];
// The best five for the five places, by trying every way of filling them. list: players; returns their ids, point guard first.
export function bestFive(list, value = p => p.ovr) {
  const n = Math.min(list.length, 11), men = list.slice().sort((a, b) => value(b) - value(a)).slice(0, n), size = 1 << n, bits = Array.from({ length: size }, (_, m) => { let c = 0; while (m) { c += m & 1; m >>= 1; } return c; }), best = new Float64Array(size).fill(-1e9), from = new Int8Array(size); best[0] = 0; let top = -1, sum = -1e9;
  for (let m = 0; m < size; m++) { const k = bits[m]; if (best[m] < -1e8) continue; if (k === 5) { if (best[m] > sum) { sum = best[m]; top = m; } continue; } for (let i = 0; i < n; i++) if (!(m >> i & 1)) { const v = best[m] + value(men[i]) - misfit(men[i].pos, k), to = m | 1 << i; if (v > best[to]) { best[to] = v; from[to] = i; } } }
  const five = Array(5); for (let k = 4; k >= 0; k--) { const i = from[top]; five[k] = men[i].id; top &= ~(1 << i); } return five;
}
// the share of his minutes a tired man is spared: nothing after a day or two off, an eighth on most second nights in a row, a quarter when he is worn out
export const ease = p => clamp(((p.tir || 0) - 6) * .016, 0, .28);
export class Rotation {
  constructor(L) { this.L = L; this.memo = new Map(); }
  dirty(t) { this.memo.delete(t); }
  // men who can play tonight. Someone doubtful plays only if told to.
  fit(t) { return this.L.roster(t).filter(p => !p.inj || p.inj.dtd && p.inj.play); }
  // { five: ids by position, bench: ids in order, min: minutes by id }, always adding up to 240
  of(t, playoffs = this.L.s.phase === 'post') {
    const { L } = this, { s } = L, team = s.teams[t], key = [playoffs, ...team.men.map(id => L.people.get(id).mor)].join(); let had = this.memo.get(t); if (!had || had.key !== key) this.memo.set(t, had = { key, plan: team.plan ? this.repair(t, team.plan) : this.auto(t, playoffs), day: null, tonight: null });
    if (team.plan || playoffs) return had.plan; if (had.day !== s.day) { had.day = s.day; had.tonight = { ...had.plan, min: this.spare(had.plan.min, L.staff.rest(t)) }; } return had.tonight; // the user's own minutes are left alone, and in the playoffs nobody is spared
  }
  // In preseason everybody gets a game: { five, bench, min } with the minutes spread over as many as fifteen men
  trial(t) { const { five, bench } = this.of(t, false), min = {}; [...five, ...bench].forEach((id, i) => { min[id] = i < 5 ? 21 : i < 10 ? 17 : i < 15 ? 13 : 0; }); return { five, bench, min: even(min) }; }
  // A coach gives tired men less to do tonight, and the fresh ones make it up. rest: how much this one believes in it, 1 being usual
  spare(min, rest = 1) { return even(Object.fromEntries(Object.entries(min).map(([id, m]) => [id, m * (1 - ease(this.L.people.get(id)) * rest)]))); }
  auto(t, playoffs) {
    const { career } = this.L, men = this.fit(t), value = p => p.ovr + (p.mor - 60) * .012 + career.lift(p), me = men.find(p => career.is(p)), five = bestFive(men, value), by = id => men.find(p => p.id === id), first = five.slice().sort((a, b) => value(by(b)) - value(by(a))), table = playoffs ? PLAYOFF : MINUTES, min = {}, bench = []; let rest = men.filter(p => !five.includes(p.id));
    // the bench: the best men, but not three in a row for the same place
    while (rest.length) { const same = p => bench.slice(0, 5).filter(id => Math.abs(by(id).pos - p.pos) < 1).length, v = p => value(p) - same(p) * (bench.length < 5 ? 1.6 : 0), p = rest.reduce((a, b) => v(b) > v(a) ? b : a); bench.push(p.id); rest = rest.filter(q => q !== p); }
    if (me && bench.indexOf(me.id) > 6) { bench.splice(bench.indexOf(me.id), 1); bench.splice(6, 0, me.id); } // the man of the user's career is always in uniform
    [...first, ...bench].forEach((id, i) => { min[id] = table[i] ?? 0; }); // a star plays more than the table says, a weak starter less
    const avg = first.reduce((a, id) => a + value(by(id)), 0) / 5; for (const id of first) min[id] = clamp(min[id] + (value(by(id)) - avg) * (playoffs ? .35 : .27), 18, playoffs ? 41 : 38); if (me) min[me.id] = Math.max(min[me.id], career.least(playoffs)); return { five, bench, min: even(min) };
  }
  // the user's own plan, with the injured and the departed taken out and their minutes shared around
  repair(t, plan) {
    const men = this.fit(t), ids = new Set(men.map(p => p.id)), auto = this.auto(t, false), five = plan.five.map(id => ids.has(id) ? id : null), by = id => men.find(p => p.id === id), left = () => [...plan.bench, ...auto.five, ...auto.bench].filter((id, i, l) => l.indexOf(id) === i && ids.has(id) && !five.includes(id));
    five.forEach((id, k) => { if (id == null) five[k] = left().sort((a, b) => by(b).ovr - misfit(by(b).pos, k) - by(a).ovr + misfit(by(a).pos, k))[0]; }); const bench = left(), min = {}; for (const id of [...five, ...bench]) min[id] = plan.min[id] ?? 0; for (const id of five) if (!min[id]) min[id] = 20; return { five, bench, min: even(min) };
  }
}
// scale the minutes so they add up to five men for 48, nobody above 44
export function even(min) {
  const out = { ...min }, ids = Object.keys(out); for (let i = 0; i < 12; i++) { const sum = ids.reduce((a, k) => a + out[k], 0), open = ids.filter(k => out[k] > 0 && (out[k] < 44 || sum > 240)); if (Math.abs(sum - 240) < .01) break; const base = open.reduce((a, k) => a + out[k], 0); if (!base) { const l = ids.slice(0, 8); for (const k of l) out[k] = 30; continue; } const f = (base + 240 - sum) / base; for (const k of open) out[k] = Math.min(44, out[k] * f); }
  return out;
}
