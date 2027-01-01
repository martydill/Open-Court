// A hand on a shot that is on its way down to the basket. By a defender the basket counts; by a teammate of the shooter it can't.
import { clamp, hyp } from '../math.js';
import { CT, GRAVITY } from './court.js';
import { airY } from './jumps.js';
import { tr } from '../i18n.js';
export const TIPS = .15, WIDE = .65; // how far his fingertips are past his palm, and how far from the middle of the hoop a shot may be heading and still be on its way in, in metres
const MEET = 3.26, RISE = .366, SPRING = .22; // how high up he means to get it; seconds from his jump to the top of it; how much higher than usual he can go for one
export class Goaltending {
  // seen: the last shot anybody has thought about. late: who means to go for it although it is too late, when, and where he will meet it
  constructor(G) { this.G = G; this.seen = null; this.late = null; }
  // Is there a shot above the ring that is coming down on it and hasn't touched it yet? A dunk, a free throw or a shot that will miss everything doesn't count
  falling(radius = WIDE) {
    const { G } = this, b = G.ball; if (!this.up() || b.vy >= 0 || b.y <= CT.RIM) return false;
    const t = (b.vy + Math.sqrt(b.vy * b.vy + 2 * GRAVITY * (b.y - CT.RIM))) / GRAVITY; return hyp(b.x + b.vx * t, b.z + b.vz * t - Math.sign(b.z) * CT.HZ) < radius;
  }
  // a shot in the air that nothing has happened to
  up() { const { G } = this, b = G.ball, s = b.shot; return !G.o.solo && G.phase === 'live' && b.st === 'free' && !!s && !s.ft && !s.late && !s.dunk && !s.hit && !s.done && !s.scored; }
  protectedBall() {
    const G = this.G, b = G.ball, s = b.shot;
    if (G.phase !== 'live' || b.st !== 'free' || !s || s.late || s.done || s.scored || G.o.solo) return false;
    const r = hyp(b.x, Math.abs(b.z) - CT.HZ);
    if (s.hit) return b.y >= CT.RIM && r <= CT.R + CT.B;
    if (s.glass && b.y > CT.RIM && r < WIDE) return true;
    return s.ft && b.y > CT.RIM && b.vy < 0 && r < WIDE;
  }
  // as high as q, who is in the air, has his fingers now
  fingers(q) { return 2.38 * q.s + airY(q.act) * 1.15 + TIPS; }
  reaches(q) { const b = this.G.ball, a = q.act; return !q.off && !!a && a.name === 'block' && this.fingers(q) > b.y && hyp(q.x - b.x, q.z - b.z) < .62; }
  // --------------------------------------------------------------- the computer's mistake
  // how likely he is to go for one: shot blockers more, clever players less, and one of the shooter's own side hardly ever
  tempted(q, s) { return clamp(.03 + (q.a.blk - 55) / 800 - (q.a.iq - 70) / 1200, .01, .08) * (q.team === s.team ? .2 : 1); }
  // one look at each shot: is anybody under the basket going to get this wrong?
  think() {
    const { G } = this, b = G.ball, s = b.shot; if (s === this.seen) return; this.seen = s; this.late = null; if (!this.up()) return;
    const near = G.p.filter(q => q !== s.by && !G.mine(q) && !q.off && !q.act && !(q.stun > 0) && hyp(q.x, q.z - G.hoop(s.team)) < 1.9), q = near.find(q => G.rnd() < this.tempted(q, s)); if (!q) return; const m = this.meeting(); if (m && m.t > RISE) this.late = { q, s, ...m, at: G.t + m.t - RISE };
  }
  // where and when this shot comes down to the height he wants. Null if it hits something first or doesn't go that high
  meeting() {
    const { G } = this, { x, y, z, vx, vy, vz } = G.ball, o = { x, y, z, vx, vy, vz }, h = 1 / 60; for (let t = h; t < 2.5; t += h) { G.flight.integrate(o, h, true); if (o.vy < 0 && o.y <= MEET) return o.y > CT.RIM + .1 && hyp(o.x, Math.abs(o.z) - CT.HZ) < WIDE ? { t, x: o.x, y: o.y, z: o.z } : null; } return null;
  }
  // up he goes, towards the ball. He thinks better of it if it is out of reach
  leap() {
    const { G, late: L } = this, { q } = L; if (G.t < L.at || q.act) { if (q.act && q.act !== L.a) this.late = null; return; } const dx = L.x - q.x, dz = L.z - q.z, d = hyp(dx, dz), k = Math.max(0, d - .22) / (d || 1) / .24, up = (L.y + .03 - TIPS - 2.38 * q.s) / 1.15 - .4; if (d > 1 || q.stun > 0) { this.late = null; return; }
    G.defense.jump(q); const a = q.act; if (!a || up > a.lift + SPRING) { this.late = null; return; } L.a = a; a.lift = Math.max(a.lift, up); a.mv = [dx * k, dz * k]; a.both = false; a.one = q.pl.left ? 0 : 1;
  }
  // --------------------------------------------------------------- the call
  // Every step. True if somebody touched it. The user touches whatever he jumps into; the others keep their hands away, but for the one who got it wrong
  step() {
    this.think(); if (this.late && this.late.s !== this.G.ball.shot) this.late = null; if (this.late) this.leap(); if (!this.falling() && !this.protectedBall()) return false;
    const q = this.G.p.find(q => this.reaches(q) && (this.G.mine(q) || this.late && this.late.q === q)); if (!q) return false; this.call(q); return true;
  }
  call(q) {
    const { G } = this, b = G.ball, s = b.shot, t = s.team, off = q.team === t, X = G.acting;
    // Only overturn a marginal live call. Without a descending trajectory,
    // failing the narrower projection alone is no evidence of a miss.
    const wide = this.falling() && !this.protectedBall() && !this.falling(CT.R + CT.B + .01);
    const automatic = G.per >= G.quarters && G.toGo <= 120;
    if (automatic) {
      G.officials.automatic();
      if (wide) {
        this.late = null;
        s.done = true;
        G.dead(tr('Official review'), t, b, G.sc);
        G.next.tip = true;
        return;
      }
    }
    const line = s.line || s.by.st, stats = { ...line }, score = G.score[t], start = G.log.list.length;
    const passer = G.passing.last?.from?.st, assists = passer?.ast;
    s.done = true; this.late = null; G.emit('goaltend', { by: q.id, off }); if (!off) { if (s.ft) G.scoring.freeThrow(s); else G.scoring.fieldGoal(t, s, true); } G.log.write(q.team, off ? tr('Offensive goaltending on {name}', { name: q.name }) : tr('Goaltending on {name}', { name: q.name }));
    const x = b.x - q.x, z = b.z - q.z, l = hyp(x, z) || 1; Object.assign(b, { vx: x / l * 2.6, vz: z / l * 2.6 - Math.sign(b.z) * 1.6, vy: 1.4, t: 0, last: q.team }); X.react(q, 'deny', .8, 1.6);
    G.dead(off ? tr('Offensive goaltending on {name}. No basket', { name: q.name }) : tr('Goaltending on {name}. The basket counts', { name: q.name }), 1 - t, { x: 2.3, z: G.hoop(t) * 1.1 });
    if (!automatic && !G.fouls.pending) G.officials.offer(q.team, wide, () => {
      G.score[t] = score;
      Object.assign(line, stats);
      if (passer) passer.ast = assists;
      s.given = s.scored = false;
      if (s.mark) s.mark.made = false;
      G.log.list.splice(start, 2);
      G.log.open = s; G.log.missed();
      G.next.tip = true;
    });
  }
}
