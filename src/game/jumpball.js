// The jump ball that starts the game, and any overtime, and the one after a held ball: it goes up between two men, and whoever gets a hand on it first taps it to a teammate.
import { hyp } from '../math.js';
import { GRAVITY } from './court.js';
import { hop } from './ratings.js';
import { airY } from './jumps.js';
import { tr } from '../i18n.js';
export const TOSS = 8.2, FROM = 1.1, WAIT = 1; // how fast it goes up, and from how high; how long everybody stands ready first, in seconds
const APART = .36, RATE = 1.12, TOP = .47, LOW = .14; // how far from the middle each jumper stands; how fast the captured jump is played, and when in it he is highest; how far under the top of his reach he taps it
// Where the other four stand, for the team that attacks +z: at the back, one on each side of the circle, and one up ahead. The other team is the same turned half round
const AROUND = [[.9, -4.2], [2.5, -1.1], [-2.5, -1.1], [-1.4, 2.7]], LIKES = [1.1, .6, .6, 0];
export class JumpBall {
  // cur: the one going on. men: who jumps, for each team. x, z: where. held: what a held ball left behind { poss, sc, had }: who had the ball, his shot clock and whose turnover it is if they lose it. t: seconds since the ball went up, below 0 until it does, when nobody sees it. at: when each of them leaves the floor if the computer decides
  constructor(G) { this.G = G; this.cur = null; }
  // where he can tap it now, and at the top of his jump
  hand(p) { return 2.38 * p.s + airY(p.act) * 1.15 - LOW; }
  height(p) { return 2.38 * p.s + (.4 + hop(p)) * 1.15 - LOW; }
  // seconds until the ball is down to height y
  time(y) { return (TOSS + Math.sqrt(TOSS * TOSS - 2 * GRAVITY * (y - FROM))) / GRAVITY; }
  // J: after a held ball, { men, at, poss, sc, had }, see scramble.js. Without one the tallest go up in the middle
  start(J = null) {
    const { G } = this, [X, Z] = J ? J.at : [0, 0], men = J ? J.men : [0, 1].map(t => G.team(t).reduce((a, p) => this.height(p) > this.height(a) ? p : a)); G.plain(); G.inbounds.cur = null; G.phase = 'tip'; G.sc = J ? J.sc : 24;
    for (const t of [0, 1]) { const d = G.dir(t), others = G.team(t).filter(p => p !== men[t]), put = (p, x, z) => { p.halt(); p.x = X + x * d; p.z = Z + z * d; p.yaw = Math.atan2(-x * d, -z * d); }; put(men[t], 0, -APART); others.forEach((p, i) => put(p, ...AROUND[i])); }
    Object.assign(G.ball, { x: X, y: FROM, z: Z, vx: 0, vy: 0, vz: 0, st: 'free', own: null, shot: null, pass: null, last: null, t: 0, w: 3 }); this.cur = { men, x: X, z: Z, held: J, t: -WAIT, at: men.map(p => this.leaves(p)) }; G.passing.last = null; if (G.o.user) G.ctrl = men[0];
  }
  // The best moment to jump, give or take. Left to himself, the user's man goes a little late
  leaves(p) { const { G } = this, best = this.time(this.height(p)) - (TOP - .06) / RATE; return best + (G.mine(p) || !G.coaching.bot(p.team) ? .19 : G.gs() * .14 / (p.team ? G.D.def : 1)); }
  // each of them goes up once
  jump(p) { const { G, cur: J } = this, t = J ? J.men.indexOf(p) : -1; if (t < 0 || J.t < 0 || J.at[t] == null) return; J.at[t] = null; G.defense.jump(p); if (p.act) { p.act.both = false; p.act.one = p.pl.left ? 0 : 1; } }
  step(dt) {
    const { G, cur: J } = this, b = G.ball; if (!J) return; const was = J.t; J.t += dt; if (J.t < 0) { Object.assign(b, { y: FROM, vy: 0 }); return; } if (was < 0) Object.assign(b, { y: FROM, vy: TOSS }); J.men.forEach((p, i) => { if (J.at[i] != null && J.t >= J.at[i]) this.jump(p); }); if (b.vy >= 0) return;
    const up = J.men.map(p => p.act && p.act.name === 'block' ? this.hand(p) - b.y : -1), k = up[0] === up[1] ? +(G.rnd() < .5) : +(up[1] > up[0]); if (up[k] >= 0) this.won(k); else if (b.y < 2) this.open();
  }
  // is the ball still to come?
  get waiting() { return !!this.cur && this.cur.t < 0; }
  // nobody got to it: it is anybody's, and the clock runs
  open() { const { held } = this.cur; this.cur = null; this.G.phase = 'live'; if (held) this.G.turnovers.had = held.had; }
  won(t) {
    const { G } = this, b = G.ball, p = this.cur.men[t], q = this.target(p), d = hyp(q.x - b.x, q.z - b.z), T = .38 + d * .075, { held } = this.cur; this.open(); if (!held && G.per === 1) G.first = t; if (held && G.poss !== t) G.offense.turn(t); G.poss = t; G.sc = held && held.poss === t ? held.sc : 24; G.halfcourt.reset();
    Object.assign(b, { st: 'pass', own: null, last: t, t: 0, vx: (q.x - b.x) / T, vz: (q.z - b.z) / T, vy: (1.35 - b.y) / T + .5 * GRAVITY * T, pass: { from: p, to: q, T, t: 0, tried: new Set(G.p.map(e => e.id)) } });
    G.log.write(t, held ? tr('{name} wins the jump', { name: p.name }) : tr('{name} wins the tip', { name: p.name })); G.emit('tip', { by: p.id }); G.say(held ? tr('{name} wins the jump', { name: p.name }) : tr('{name} wins the tip', { name: p.name }), t ? '' : 'big'); if (G.o.user) G.ctrl = t ? G.guard(q) : q;
  }
  // somebody open, for choice behind him
  target(p) { const { G } = this, l = G.team(p.team).filter(q => q !== p), s = l.map((q, i) => Math.min(2.5, G.spacing.openness(q)) * .5 + LIKES[i] + G.rnd() * .9); return l[s.indexOf(Math.max(...s))]; }
}
