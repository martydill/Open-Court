import { dunkSkill } from './ratings.js';
// Alley-oops: a pass thrown up near the rim for a man on the run, who meets it in the air and dunks it.
import { hyp } from '../math.js';
import { GRAVITY } from './court.js';
import { chooseLob } from '../animation/dunks.js';
export class Lobs {
  constructor(G) { this.G = G; }
  // is q running at the rim, with room to go up, and p where he can put it there?
  open(p, q) {
    const G = this.G; if (G.phase !== 'live' && !(G.phase === 'inb' && G.plays.running(p.team)) || G.o.solo || q.act || q.off || q.stun > 0 || dunkSkill(q) <= 0 || q.en <= .1 || q.team !== p.team) return false;
    const h = G.hoop(q.team), d = G.dh(q), o = G.out(q), app = (q.vx * -q.x + q.vz * (h - q.z)) / (d || 1), far = hyp(q.x - p.x, q.z - p.z);
    return d > 2.3 && d < 4.2 + (q.a.jmp - 60) * .02 && app > 2.6 && Math.abs(Math.atan2(q.x, o)) < 1.2 && far > 2.8 && far < 8.5 && G.spacing.lane(q) > .45 && G.defense.contest(q).c < .25;
  }
  // the man a computer player would throw it to
  target(p) { return this.G.team(p.team).find(q => q !== p && this.open(p, q)); }
  // thrown as he takes off: how long it is in the air follows from his jump
  throw(p, q) {
    const G = this.G, b = G.ball; G.dunks.start(q, false, chooseLob(() => G.acting.r(), { big: q.role > 2, free: G.acting.nearest(q)[0], jmp: q.a.jmp, dunk: q.a.dunk })); const a = q.act, T = G.dunks.seconds(a, a.D.meet); a.from = p;
    b.st = 'pass'; b.own = null; b.t = 0; b.last = p.team; b.w = 7; b.pass = { from: p, to: q, T, t: 0, tried: new Set(), y: 3, lob: a, at: [b.x, b.y, b.z] }; q.catchT = T + .4; q.cut = null;
  }
  // on its arc to where his hand will be
  step(b, q, dt) {
    const G = this.G, r = q.to, a = q.lob; if (r.act !== a || a.done) { b.st = 'free'; b.pass = null; b.shot = null; b.t = 0; a.lost = true; return; } // knocked out of his jump
    const D = a.D, to = G.dunks.meeting(r, a), t = q.t += dt, T = q.T = t + Math.max(0, G.dunks.seconds(a, D.meet) - G.dunks.seconds(a, a.t)), u = t / T, vy = (to[1] - q.at[1]) / T + .5 * GRAVITY * T; b.vx = (to[0] - q.at[0]) / T; b.vz = (to[2] - q.at[2]) / T; b.vy = vy - GRAVITY * t; b.ax = [b.vz / 8, 0, -b.vx / 8];
    b.x = q.at[0] + (to[0] - q.at[0]) * u; b.y = q.at[1] + vy * t - .5 * GRAVITY * t * t; b.z = q.at[2] + (to[2] - q.at[2]) * u; a.sh = G.dunks.drawn(r, a, a.t, r.x, r.z, r.yaw).sh; if (G.flight.intercepted(b, q)) { a.lost = true; return; }
    if (a.put && a.t >= D.meet) a.incoming = [b.vx - r.vx, b.vy, b.vz - r.vz];
    if (a.t >= D.meet) { if (G.phase === 'inb') G.playOn(); b.st = 'act'; b.own = r; b.pass = null; b.t = 0; b.vx = b.vy = b.vz = 0; G.emit('catch', { x: r.x, z: r.z }); if (a.put) G.putbacks.credit(r); }
  }
}
