// Injuries: who gets hurt, for how long, and what stays with him.
import { clamp } from '../math.js';
import { phrase, small, told } from '../i18n.js';
// [name, how common, fewest and most days out, what it may cost for good (points of speed and jumping)]
export const KINDS = [['Sprained ankle', 24, 2, 18], ['Sore knee', 11, 1, 12], ['Hamstring strain', 9, 7, 32], ['Bruised thigh', 8, 1, 7], ['Illness', 9, 1, 4], ['Back spasms', 7, 1, 12], ['Calf strain', 6, 7, 28], ['Groin strain', 5, 6, 26], ['Sprained finger', 5, 1, 9], ['Sprained wrist', 4, 4, 22], ['Shoulder strain', 4, 6, 34], ['Concussion', 3, 5, 12], ['High ankle sprain', 2.6, 21, 48], ['Sprained knee ligament', 2.2, 20, 50], ['Broken hand', 1.8, 28, 50], ['Plantar fasciitis', 1.8, 12, 50], ['Torn meniscus', 1.1, 40, 95, 2], ['Stress fracture in the foot', .9, 60, 125, 2], ['Torn ACL', .42, 270, 365, 6], ['Torn Achilles tendon', .24, 290, 390, 9]];
const WORDS = [, , 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
export const DTD = 6; // out for no longer than this: day to day
export class Medical {
  constructor(L) { this.L = L; }
  risk(p, min) { const age = this.L.people.age(p); return min * .0014 * (p.tid >= 0 ? this.L.staff.care(p.tid) : 1) * (1.75 - p.dur / 96) * (1 + Math.max(0, age - 30) * .06) * (1 + p.tir / 130) * (p.inj ? 2.2 : 1); }
  // after a game. Returns the injury, if any
  roll(p, min) { const { dice } = this.L; return dice.chance(this.risk(p, min)) ? this.hurt(p) : null; }
  draw(dice) { const k = dice.weighted(KINDS, x => x[1]), u = Math.pow(dice.next(), 1.5); return { name: k[0], days: Math.round(k[2] + (k[3] - k[2]) * u), cost: k[4] || 0 }; }
  hurt(p, injury = this.draw(this.L.dice)) {
    const { L } = this, { s } = L, had = p.inj; if (had && had.days >= injury.days) { had.days += 2; had.dtd = had.days <= DTD; if (!had.dtd) had.play = false; L.rotation.dirty(p.tid); return had; } p.inj = { name: injury.name, days: injury.days, cost: injury.cost, dtd: injury.days <= DTD, play: false, was: injury.days }; L.rotation.dirty(p.tid);
    if (injury.days > 20) (p.hurts ||= []).push([s.season, injury.name, injury.days]); const mine = p.tid === s.user; if (mine || injury.days > 14 && p.ovr >= 78) L.news(mine ? 'injury' : 'hurt', phrase('{name}: {what}, {out}.', { name: `${p.first} ${p.name}`, what: small(phrase(injury.name)), out: this.away(p.inj) }), [p.tid], [p.id], p.ovr); return p.inj;
  }
  // how long he is out, as a line to save and in words
  away({ days }) { const w = Math.round(days / 7), m = Math.round(days / 30); return days <= DTD ? phrase('day to day') : days < 75 ? w > 1 ? phrase('out about {many} weeks', { many: WORDS[w] || w, n: w }) : phrase('out about a week') : days < 240 ? phrase('out about {many} months', { many: WORDS[m], n: m }) : phrase('out for the season'); }
  outFor(j) { return told(this.away(j)); }
  // days go by
  pass(days) {
    const { L } = this; for (const p of L.people.all) { if (p.tir) p.tir = Math.max(0, p.tir * (.74 - p.a.end * .0015) ** days - 2 * days); const j = p.inj; if (!j) continue; j.days -= days * (p.tid >= 0 ? L.staff.heal(p.tid) : 1); if (j.days > 0) { const d = j.days <= DTD; if (d !== j.dtd) { j.dtd = d; if (p.tid >= 0) L.rotation.dirty(p.tid); } continue; } this.back(p); }
  }
  back(p) { const { L } = this, j = p.inj; p.inj = null; if (p.tid >= 0) L.rotation.dirty(p.tid); if (j.cost) { const n = j.cost * L.dice.range(.3, 1) * clamp((L.people.age(p) - 15) / 13, .5, 1.5); L.people.harm(p, n); } if (p.tid === L.s.user && j.was > DTD) L.news('injury', phrase('{name} is fit again.', { name: `${p.first} ${p.name}` }), [p.tid], [p.id]); }
  // how much a night's minutes take out of him
  tire(p, min) { p.tir = clamp(p.tir + min * (1.02 - p.a.end * .0052), 0, 100); }
}
