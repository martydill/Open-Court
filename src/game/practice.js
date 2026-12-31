// Practice: one player, no clock, both hoops live.
import { clamp, hyp } from '../math.js';
import { CT, GRAVITY } from './court.js';
export class Practice {
  // stats: attempts, makes, threes and the streak. man: who is shooting. end: the hoop he faces, 1 or -1.
  constructor(G) { this.G = G; this.man = null; this.end = 1; this.spot = 0; this.idle = 0; this.reset(); }
  reset() { this.stats = { a: 0, m: 0, ta: 0, tm: 0, streak: 0, best: 0, cur: null }; }
  start(who) { const G = this.G; this.tally(); G.o.fat = false; this.end = 1; G.p.forEach((p, i) => { p.off = i !== who; this.drop(p); p.cut = null; p.x = 0; p.z = p.off ? -90 : 5.2; p.vx = p.vz = 0; p.yaw = 0; p.stun = 0; }); this.man = G.p[who]; this.stats.cur = null; this.spot = 0; G.phase = 'live'; G.poss = 0; G.controls.clear(); G.ball.shot = null; this.hand(this.man); }
  // whatever he was in the middle of is over: he goes on from somewhere else
  drop(p) { p.tapT = null; p.act = p.cr = p.sp = p.bk = p.hs = null; if (p.post) this.G.post.end(p); }
  // the ball is where he is at once, or it would fly there across the floor when he dribbles straight away
  hand(p) { const b = this.G.ball; [b.x, b.y, b.z] = [p.x + Math.sin(p.yaw) * .4, 1.1, p.z + Math.cos(p.yaw) * .4]; p.A.dt = -9; this.G.give(p, 'hold'); }
  // Switching players cancels a shot still in flight. Count the attempt and its result together.
  tally() {
    const G = this.G, b = G.ball, p = this.man, R = this.stats;
    const c = R.cur;
    if (!c || c.judged || !c.done && b.shot === c) return;
    c.judged = true; R.a++; if (c.pts === 3) R.ta++;
    if (c.scored) {
      R.m++; if (c.pts === 3) R.tm++;
      G.antics.scored(p, c); R.streak++; R.best = Math.max(R.best, R.streak);
    } else R.streak = 0;
    G.emit('mark', { x: c.x, z: c.z, ok: !!c.scored });
    const X = G.acting;
    if (X.r() < (c.scored ? (R.streak % 3 ? .25 : .9) : .28)) X.react(p, c.scored ? X.pick([['clap', 2], ['pump', 2], ['arms', .8]], p.A.last) : X.r() < .6 ? 'deny' : 'angry', .15, 1.7);
  }
  step(dt) {
    const G = this.G, b = G.ball, p = this.man;
    if (!p.act) this.end = p.z < -4 ? -1 : 1;
    if (b.shot) this.stats.cur = b.shot;
    this.tally();
    if (b.st === 'free') { this.idle = !b.shot || b.shot.done ? this.idle + dt : 0; if (G.o.ret !== false && this.idle > (hyp(b.x - p.x, b.z - p.z) < 3 ? 1.5 : .8) && b.y < 2.4 && !p.act) this.ballBack(); } else this.idle = 0; }
  ballBack() { const b = this.G.ball, q = this.man; if (b.st !== 'free' || b.shot && !b.shot.done && !b.shot.scored) return; const d = hyp(q.x - b.x, q.z - b.z), sp = clamp(8 + d * .4, 8.5, 14); let T = Math.max(.25, d / sp); const y = 1.28; b.vx = (q.x + q.vx * T * .7 - b.x) / T; b.vz = (q.z + q.vz * T * .7 - b.z) / T; b.vy = (y - b.y + .5 * GRAVITY * T * T) / T; b.st = 'pass'; b.shot = null; b.t = 0; b.w = 9; b.ax = [b.vz / sp, 0, -b.vx / sp]; b.pass = { from: { team: 0 }, to: q, T, t: 0, tried: new Set(), y }; q.catchT = T + .4; this.idle = 0; }
  nextSpot() { const G = this.G, L = [[0, 7.6], [5.4, 5.3], [6.95, .4], [0, 4.2], [-6.95, .4], [-5.4, 5.3]], p = this.man, e = this.end; this.spot = (this.spot + 1) % L.length; const [x, o] = L[this.spot]; p.x = x * e; p.z = e * (CT.HZ - o); p.vx = p.vz = 0; this.drop(p); G.controls.clear(); p.yaw = Math.atan2(-p.x, G.hoop(0) - p.z); this.hand(p); G.emit('squeak', { x: p.x, z: p.z }); }
}
