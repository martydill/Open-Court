// Pump fakes, and thinking better of a shot once it has started.
import { clamp, hyp } from '../math.js';
import { moveOf } from '../animation/moves.js';
export const TAP = .17; // let go of the shot this early in its motion and it was a fake
const TOP = .355, DOWN = .10, HOLD = .07; // how far into the shot a fake goes, short of leaving the floor; where he has the ball back; seconds it stays up
export class Fakes {
  constructor(G) { this.G = G; }
  // turns the shot he has just begun into a fake
  start(p) {
    const G = this.G, a = p.act; if (!a || a.name !== 'shot' || a.ft || a.done || a.fake || a.t >= TOP || G.ball.own !== p) return false;
    a.fake = { up: HOLD, sold: false }; if (a.kind === 'hook') { a.kind = null; a.yaw = Math.atan2(-p.x, G.hoop(p.team) - p.z); } if (G.controls.hold === a) G.controls.hold = null; G.controls.meter = null; return true;
  }
  // up with the ball, a moment at the top, and down again
  step(p, a, dt) {
    const G = this.G, f = a.fake, k = Math.exp(-7 * dt); if (G.ball.own !== p) { p.act = null; return; } p.vx *= k; p.vz *= k; p.x += p.vx * dt; p.z += p.vz * dt;
    if (f.up > 0) { a.t = Math.min(TOP, a.t + dt * a.rate * 1.2); if (a.t < TOP) return; if (!f.sold) { f.sold = true; this.sell(p); } f.up -= dt; return; }
    if ((a.t -= dt * a.rate * 1.15) > DOWN) return; p.act = null; if (a.drib && !G.o.solo) p.used = true; G.give(p, 'hold'); // he picked up his dribble to do it, so he can't start another
  }
  // who leaves his feet: a clever defender seldom, and nobody very often for the same trick again
  sell(p) {
    const G = this.G, d = G.dh(p), skill = G.is3(p.x, p.z, p.team) ? p.a.three : p.a.mid, threat = clamp(skill / 78, .4, 1.25) * (d > 8.6 ? .35 : 1); G.fatigue.spend(p, .015);
    for (const e of G.p) {
      if (e.team === p.team || e.off || e.act || e.stun > 0 || G.mine(e)) continue; const x = p.x - e.x, z = p.z - e.z, l = hyp(x, z) || 1; if (l > 2.3) continue;
      if (G.rnd() >= .60 * threat * (1.5 - e.a.iq / 150) / (e.team ? G.D.def : 1) * Math.pow(.45, p.fakes || 0)) continue; G.defense.jump(e); if (!e.act) continue; const v = clamp(l - .7, 0, 1.2); e.act.bit = true; e.act.mv[0] += x / l * v; e.act.mv[1] += z / l * v; p.sold = G.t; G.emit('bite', { by: p.id, who: e.id });
    } p.fakes = (p.fakes || 0) + 1;
  }
  // --------------------------------------------------------------- passing instead
  canPass(p) { const a = p.act; return !!a && (a.name === 'shot' || a.name === 'layup') && !a.ft && !a.dunk && !a.done && this.G.ball.own === p && this.G.ball.st === 'act'; }
  // from the floor it is an ordinary pass; in the air the ball goes from wherever he has it
  passOut(p, q) {
    const G = this.G, a = p.act; if (!q || !this.canPass(p)) return false; if (G.controls.hold === a) G.controls.hold = null; G.controls.meter = null;
    if (a.t < (a.arc || moveOf(a).air)[0]) { p.act = null; G.give(p, 'hold'); G.passing.pass(p, q); return true; } a.done = true; a.out = 0; G.passing.release(p, { to: q, d: hyp(q.x - p.x, q.z - p.z) }); return true;
  }
}
