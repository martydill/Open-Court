import { dunkSkill } from './ratings.js';
// Second chances at the rim: a teammate's miss, or his own, tapped back up or caught in the air and dunked.
import { clamp, hyp } from '../math.js';
import { CT, GRAVITY } from './court.js';
import { choosePutback } from '../animation/dunks.js';
import { SHORT } from './dunking.js';
const HIGH = 2.55; // how high the ball has to be for a tip, in metres
export class Putbacks {
  constructor(G) { this.G = G; this.seen = -9; } // seen: the last bounce off the rim the computer has thought about
  // a shot by his own team that has come off the rim and is still up there
  loose(p) { const { G } = this, b = G.ball, s = b.shot; return G.phase === 'live' && !G.o.solo && b.st === 'free' && !!s && s.team === p.team && !!s.hit && !s.scored && !s.done && !G.fouls.pending && G.toGo > 0; }
  // the rebound counts, and so does the shot that follows. A pass before the miss is no assist any more
  credit(p) { const { G } = this; p.st.reb++; G.log.rebound(p, true); G.emit('rebound', { by: p.id, off: true }); G.sc = 14; G.passing.last = null; }
  // --------------------------------------------------------------- tip-ins
  // p is in the air with a hand on the ball: does he tap it back instead of bringing it down? True if he did
  tip(p) {
    const { G } = this, b = G.ball, h = G.hoop(p.team), a = p.act, r = hyp(b.x, b.z - h); if (!a || a.name !== 'block' || !this.loose(p) || b.y < HIGH || r > 1.6 || r < CT.R + .12 || !this.wants(p, a)) return false;
    const { c } = G.defense.contest(p); this.credit(p); if (G.defense.blocks(p, { name: 'layup' }, false)) return true; const aim = G.shooting.aim(p, G.rnd() < this.odds(p, c)); a.tipped = true;
    Object.assign(b, { st: 'free', own: null, t: 0, last: p.team, shot: { by: p, line: p.st, mark: G.chart.take(p, p.x, p.z, 2), pts: 2, team: p.team, make: aim.make, dunk: false, kind: 'tip', d: r, con: c, x: p.x, z: p.z } }); G.shooting.throwAt(p, { name: 'tip' }, aim.x, h + aim.z); return true;
  }
  odds(p, c) { const { G } = this; return clamp((.30 + p.a.fin / 100 * .22 + p.a.reb / 100 * .08 - .25 * c) * (p.team || !G.o.user ? G.D.sh : 1), .1, .75); }
  // The user keeps Shoot down. The others make up their minds once a jump: sooner with somebody on them, and always when there is no time for anything else
  wants(p, a) { const { G } = this; if (G.mine(p)) return G.controls.held; return a.tip ??= G.toGo < 1.5 || G.rnd() < .26 + .4 * G.defense.contest(p).c; }
  // --------------------------------------------------------------- putback dunks
  // after every bounce off the rim: is there a man who can go and get it?
  step() {
    const { G } = this, b = G.ball; if (b.rimT === this.seen) return; this.seen = b.rimT; if (!b.shot || !b.shot.hit) return;
    for (const p of G.team(b.shot.team).sort((x, y) => G.dh(x) - G.dh(y))) if (!G.mine(p) && this.near(p) && G.rnd() < (.7 + .2 * G.C[p.team][3]) * (p.a.reb + p.a.jmp) / 150 && this.dunk(p)) return;
  }
  // able to, in front of the rim, and nobody between him and it
  near(p) { const { G } = this, d = G.dh(p); return this.loose(p) && dunkSkill(p) > 0 && !p.act && !p.off && !(p.stun > 0) && p.jc <= 0 && p.en > .1 && d > .7 && d < 3.6 && G.out(p) > .3 && G.spacing.lane(p) > .2; }
  // Goes up so that his hand is where the ball will be. False if it can't be done. Straight after a bounce the ball may be bent more, as nobody can tell where it would have gone
  dunk(p) {
    const { G } = this, b = G.ball; if (!this.near(p)) return false; const big = p.role > 2, plain = big ? 'putback2' : 'putback', like = choosePutback(() => G.acting.r(), { big, free: G.acting.nearest(p)[0], jmp: p.a.jmp, dunk: p.a.dunk }), up = style => { const a = G.dunks.build(p, false, style); return [a, this.time(p, a, G.t - b.rimT < .2 ? 2.4 : 1.2)]; };
    let [a, T] = up(like); if (!T && like !== plain) [a, T] = up(plain); if (!T || G.toGo < T + .2) return false;
    p.act = a; a.put = true; p.cut = null; p.catchT = T + .4; G.fatigue.spend(p, .08); G.emit('squeak', { x: p.x, z: p.z }); b.st = 'pass'; b.own = null; b.shot = null; b.t = 0; b.last = p.team; b.pass = { from: p, to: p, T, t: 0, tried: new Set(), y: 3, lob: a, at: [b.x, b.y, b.z] }; return true;
  }
  // when he can meet it with the ball least disturbed, in seconds from now. give: how much its flight may be bent, in metres a second. Sets how far into the jump he starts
  time(p, a, give) {
    const { G } = this, b = G.ball, { D } = a, last = G.dunks.seconds({ ...a, t0: a.off0 }, D.meet); let best = 0, least = give; for (let T = last + .06; T < .84; T += .03) {
      const t0 = a.off0 - (T - last) * a.rate, run = (G.dh(p) - (D.stand || SHORT)) / (T + (a.rel - D.meet) / a.air); if (t0 < .04 || run > 5.5) continue; a.t = a.t0 = t0; const to = G.dunks.meeting(p, a), v = [(to[0] - b.x) / T, (to[1] - b.y) / T + .5 * GRAVITY * T, (to[2] - b.z) / T], dv = hyp(v[0] - b.vx, v[1] - b.vy, v[2] - b.vz);
      if (dv < least && this.clear(v, T, G.hoop(p.team))) { least = dv; best = T; a.best = t0; }
    } if (best) a.t = a.t0 = a.best; return best;
  }
  // nothing in the ball's way: neither the ring nor the glass
  clear(v, T, h) { const b = this.G.ball, sg = Math.sign(h); for (let t = .06; t < T; t += .02) { const x = b.x + v[0] * t, y = b.y + v[1] * t - .5 * GRAVITY * t * t, z = b.z + v[2] * t; if (hyp(hyp(x, z - h) - CT.R, y - CT.RIM) < CT.B || (z - h) * sg > .381 - CT.B) return false; } return true; }
}
