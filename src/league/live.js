// Between the league and the game on the floor: the two sides as the game wants them, and what a short game on the floor is worth in the books.
import { TEAMS } from '../game/league.js';
import { play, side, blank } from './quick.js';
import { called } from './staff.js';
import { clamp } from '../math.js';
const FULL = 2880; // seconds in 48 minutes
// The club as it takes the floor tonight: men in the order starters by position, then the bench, with their ratings as they feel tonight.
export function squadFor(L, t) {
  const plan = L.rotation.of(t), men = [...plan.five, ...plan.bench].map(id => L.people.get(id)).slice(0, 13), boss = L.staff.bench(t), able = [L.staff.attack(t), L.staff.guard(t)].map(v => clamp(Math.round((v + L.locker.lift(t)) * 270), -3, 3)); return { ...TEAMS[t], coach: { ...TEAMS[t].coach, ...(boss ? { name: called(boss), ...boss.look } : {}), style: L.s.teams[t].style }, league: true, roster: men.map(p => tonight(p, able, L.people.age(p))) };
}
// able: points of rating that the coach, and how well the men get on, add to shooting and to defending
const SHOOT = ['three', 'mid', 'fin'], GUARD = ['def', 'blk'];
function tonight(p, able, age) { const d = (p.inj ? -5 : 0) + clamp((p.mor - 60) * .03, -1.5, 1), a = { ...p.a }; if (d) for (const k in a) if (k !== 'dunk' || a.dunk > 25) a[k] = k === 'spd' ? a[k] + d * .02 : clamp(Math.round(a[k] + d), 25, 99); for (const [i, l] of [SHOOT, GUARD].entries()) if (able[i]) for (const k of l) a[k] = clamp(a[k] + able[i], 25, 99); return { ...p, age, a, base: p.a, id: p.id }; }
// who plays, and for how long
const plans = (L, g, t) => g.pre ? L.rotation.trial(t) : L.rotation.of(t);
// both sides for the simulation
export function sidesFor(L, g, live) {
  const make = (t, i) => { const plan = plans(L, g, t), men = Object.entries(plan.min).filter(([, m]) => m > 0).map(([id, min]) => { const p = L.people.get(id), k = plan.five.indexOf(p.id); return { p, min, slot: k < 0 ? null : k, ...(live ? live.lean[p.id] : null) }; }); return side(men, L.style(t), L.staff.edge(t, i ? g.h : g.a) + L.locker.lift(t) - L.locker.lift(i ? g.h : g.a) + (live ? live.edge * (i ? -1 : 1) : 0)); }; return [make(g.h, 0), make(g.a, 1)];
}
export const simulate = (L, g, live) => play(...sidesFor(L, g, live), L.dice, { big: !!g.po });
// live: { score: [home, away], box: { id: line }, len: seconds the whole game lasts, share: how much of it was played, 0 to 1, spots: the shots, see charts.js }.
// A short game becomes a full one: the same winner, a margin to match, and the men who shot well on the floor shoot well in the books.
export function settle(L, g, live) {
  const long = FULL / live.len, m = live.score[0] - live.score[1], stamp = { score: live.score.slice(), len: live.len, share: +live.share.toFixed(2) }; if (long < 1.01 && live.share >= 1) return { ...asPlayed(L, g, live), spots: live.spots, live: stamp };
  const base = simulate(L, g), k = Math.pow(long, .33), wide = m * k + (live.share < 1 ? (base.score[0] - base.score[1]) * (1 - live.share) : 0), over = live.share >= 1, sign = Math.sign(over ? m : Math.round(wide) || L.dice.next() - .5), target = sign * clamp(Math.round(Math.abs(wide)), 1, 46), w = clamp(.3 + .7 * Math.sqrt(live.len * live.share / FULL), 0, 1), lean = {};
  const shots = q => q.fga + q.fta * .44; base.box.forEach(l => { const team = l.map(q => [q, live.box[q.id]]), a = team.reduce((n, [q]) => n + shots(q), 0) || 1, b = team.reduce((n, [, r]) => n + (r ? shots(r) : 0), 0); for (const [q, r] of team) { if (!b) { lean[q.id] = {}; continue; } const mine = r ? shots(r) / b : 0, usual = shots(q) / a, tries = r ? shots(r) : 0; lean[q.id] = { use: Math.pow(clamp((mine + .05) / (usual + .05), .35, 2.4), w), hot: tries ? clamp((r.pts / tries - 1.12) * .09 * w * Math.min(1, tries / 6), -.06, .08) : 0 }; } });
  let best = null, edge = target / 520; for (let round = 0; round < 6; round++) { let sum = 0; for (let i = 0; i < 24; i++) { const r = simulate(L, g, { lean, edge }), d = r.score[0] - r.score[1]; sum += d; if (Math.sign(d) !== sign) continue; const miss = Math.abs(d - target) + r.ot * 3; if (!best || miss < best.miss) best = { r, miss }; } if (best && best.miss <= 1) break; edge = clamp(edge + (target - sum / 24) / 520, -.3, .3); }
  return { ...(best ? best.r : base), seen: live.spots, live: stamp };
}
// a game of the full 48 minutes goes in as it was
function asPlayed(L, g, live) {
  const five = [g.h, g.a].map(t => L.rotation.of(t).five), box = [g.h, g.a].map((t, i) => Object.entries(live.box).filter(([id]) => L.people.get(id).tid === t).map(([id, r]) => { const orb = r.orb ?? Math.round(r.reb * .24), min = r.min ?? 0; return { id: +id, gs: five[i].includes(+id) ? 1 : 0, ...blank(), ...Object.fromEntries(Object.keys(blank()).filter(k => r[k] != null).map(k => [k, r[k]])), orb, min }; }).filter(q => q.min > 0)); return { score: live.score.slice(), ot: live.ot || 0, quarters: live.quarters || [], box };
}
// Who will be hurt tonight and when, decided before the ball goes up so it can happen on the floor: [{ id, at, injury }], at from 0 to 1.
export function omens(L, g) { const out = []; for (const t of [g.h, g.a]) { const { min } = plans(L, g, t); for (const id in min) { const p = L.people.get(id); if (min[id] > 0 && L.dice.chance(L.medical.risk(p, min[id]) * (g.pre ? .5 : 1))) out.push({ id: p.id, at: L.dice.range(.05, .95), injury: L.medical.draw(L.dice) }); } } return out; }
