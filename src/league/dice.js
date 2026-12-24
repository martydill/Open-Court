// Dice whose place is kept in the saved league, so a reload carries on with the same rolls.
export class Dice {
  constructor(state) { this.s = state; } // state.rng: where the rolls have got to
  next() { let t = this.s.rng = this.s.rng + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  int(n) { return Math.floor(this.next() * n); }
  range(a, b) { return a + (b - a) * this.next(); }
  chance(p) { return this.next() < p; }
  pick(l) { return l[this.int(l.length)]; }
  // a bell curve round 0 with a standard deviation of 1
  norm() { return Math.sqrt(-2 * Math.log(1 - this.next())) * Math.cos(2 * Math.PI * this.next()); }
  // one of the list, by weight
  weighted(l, w) { let sum = 0; for (const x of l) sum += w(x); let r = this.next() * sum; for (const x of l) if ((r -= w(x)) < 0) return x; return l[l.length - 1]; }
  shuffle(l) { for (let i = l.length - 1; i > 0; i--) { const j = this.int(i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; }
}
