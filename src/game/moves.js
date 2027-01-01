// Moves off the dribble, and whether the defender bites.
import { hyp } from '../math.js';
import { CATCH_PHASE, COMBOS, HANDLES } from '../animation/handles.js';
import { CT } from './court.js';
import { MOVES, askedMove, chooseMove, offBounce } from '../animation/moves.js';
// Which hand he dribbles with: the one on the side he is going to. ASIDE: how much of his way has to be to one side of the line to the hoop, from 0 to 1. WING: how far
// from the middle, in metres, the side of the floor decides when he goes straight at it. PACE: the least speed, in m/s. NEAR: closer to the hoop he is about to finish.
// WAIT: seconds before he changes over, and how much longer a man with no handle at all takes. KEEP: seconds he leaves the ball where a move has put it
const ASIDE = .35, WING = 1.5, PACE = 1, NEAR = 2.6, WAIT = [.05, .25], KEEP = .6;
export class Moves {
  constructor(G) { this.G = G; }
  // Only start a combination as the ordinary dribble comes up to the
  // hand. A held ball can still have the phase of an earlier bounce.
  phase(p) { return this.G.ball.st === 'drib' && !p.cr ? p.drp : 0; }
  // A setup bounce takes about .36 seconds. When he slows down to
  // sell a fake, a closing defender can take that space away.
  room(p, e, near) {
    if (!e) return near;
    return Math.min(near, Math.hypot(e.x + .36 * e.vx - p.x, e.z + .36 * e.vz - p.z));
  }
  cross(p, ask) {
    const G = this.G;
    if (p.act || p.cr || p.sp || p.bk || p.hs || p.used || G.ball.own !== p) return;
    const phase = this.phase(p), me = G.mine(p), i = me ? G.controls.stick : p.want || { x: 0, z: 0 };
    if (G.ball.st === 'hold') G.ball.st = 'drib';
    const m = hyp(i.x, i.z), left = m > .3 ? (Math.cos(p.yaw) * i.x - Math.sin(p.yaw) * i.z) / m : 0;
    const [near, defender] = G.acting.nearest(p);
    const c = { near, room: me ? near : this.room(p, defender, near), speed: hyp(p.vx, p.vz), han: p.a.han, sprint: me && i.sprint, toward: left * p.sd, still: m > .3 ? 0 : 1, ready: phase >= CATCH_PHASE };
    const k = ask || (me ? offBounce(askedMove('change', c), c, phase) : chooseMove('change', c, () => G.rnd()));
    const M = MOVES[k], to = M.same ? p.sd : -p.sd;
    p.cr = { t: 0, d: M.d, a: p.sd, b: to, k }; p.side = to; G.fatigue.spend(p, M.cost);
    p.cr.go = m > .3 ? [i.x / m, i.z / m] : [Math.cos(p.yaw) * to, -Math.sin(p.yaw) * to];
    if (!M.late) this.go(p);
  }
  // The side the ball belongs on for a man who goes along x, z: 1 his left as he looks at the hoop, -1 his right, 0 if it makes no difference. Only in the front court
  sideFor(p, x, z) {
    const G = this.G, h = G.hoop(p.team), d = G.dh(p), m = hyp(x, z); if (m < .01 || d < NEAR || G.out(p) > CT.HZ) return 0; const ux = -p.x / d, uz = (h - p.z) / d, left = (x * uz - z * ux) / m; if (Math.abs(left) > ASIDE) return Math.sign(left);
    return x * ux + z * uz > 0 && Math.abs(p.x) > WING ? Math.sign(p.x) * G.dir(p.team) : 0;
  }
  // Right-handed or not, he takes the ball in his left to go left. From a stand he puts it down with that hand, and on the run he changes over, but not into a defender. w: where he wants to go. No dice
  carry(p, w, dt) {
    const G = this.G, b = G.ball; if (b.own !== p || b.st !== 'drib' || G.phase !== 'live') { p.over = null; return; } const first = p.over == null; if (first) p.over = 0;
    if (p.act || p.sp || p.bk || p.hs || p.post || p.used) return; if (p.cr) { p.over = -KEEP; return; } if (p.over < 0) { p.over = Math.min(0, p.over + dt); return; }
    const to = hyp(w.x, w.z) > .3 ? this.sideFor(p, w.x, w.z) : 0; if (first) { if (to) this.into(p, to); return; }
    if (!to || to === p.sd || hyp(p.vx, p.vz) < PACE || this.sideFor(p, p.vx, p.vz) !== to || this.blocked(p, to)) { p.over = 0; return; }
    if ((p.over += dt) < WAIT[0] + WAIT[1] * Math.max(0, 1 - p.a.han / 100)) return; const k = G.acting.nearest(p)[0] < 2.6 ? 'cross' : 'switch'; p.cr = { t: 0, d: MOVES[k].d, a: p.sd, b: to, k }; p.side = to;
  }
  // is there a defender right where the ball would go?
  blocked(p, to) { const G = this.G, c = Math.cos(p.yaw), s = Math.sin(p.yaw); return G.p.some(e => { if (e.team === p.team || e.off) return false; const x = e.x - p.x, z = e.z - p.z; return hyp(x, z) < 1.5 && (c * x - s * z) * to > .35; }); }
  // off he goes, out of a change of hands, and whoever fell for it is left behind
  go(p) {
    const G = this.G, M = MOVES[p.cr.k], ct = G.fatigue.tired(p), i = G.controls.stick, m = G.mine(p) ? hyp(i.x, i.z) : 0, [x, z] = m > .3 ? [i.x / m, i.z / m] : p.cr.go; p.cr.go = null; if (G.ball.own !== p || p.act) return; // he lost it, or thought better of it
    p.vx += x * M.kick; p.vz += z * M.kick; p.burst = .45; G.emit('squeak', { x: p.x, z: p.z });
    for (const e of G.p) if (e.team !== p.team && !e.act && hyp(e.x - p.x, e.z - p.z) < M.bite[0] && G.rnd() < M.bite[1] * (1 - .4 * ct) * (1 + .4 * G.fatigue.tired(e)) * this.guile(p) / e.a.def * (1.32 - e.a.iq / 235) * (e === G.ctrl ? .6 : 1)) { e.stun = M.bite[2] + G.rnd() * (M.bite[3] - M.bite[2]); if (e.stun > .6) G.emit('ankle', { by: p.id }); } }
  // how good he is at sending a man the wrong way
  guile(p) { return p.a.han * (p.has.ankles ? 1.25 : 1); }
  // the ball is somewhere he can't shoot or pass it from, such as behind his back
  busy(p) {
    const q = p.cr || p.hs;
    if (!q || p.act) return false;
    const b = MOVES[q.k || 'cross'].busy;
    if (b && q.t > b[0] * q.d && q.t < b[1] * q.d) return true;
    // Queue a shot or pass during free flight, even on the setup
    // bounce. The first catch is enough to break out of a combination.
    if (!COMBOS[q.k]) return false;
    const T = HANDLES[q.k].touch;
    return T.some((grip, i) => i > 0 && q.t > T[i - 1].at(-1)[0] && q.t < grip[1][0]);
  }
  free(p) { const G = this.G; return !p.act && !p.sp && !p.bk && !p.hs && !p.used && G.ball.own === p && (G.phase === 'live' || G.phase === 'made'); }
  // does the man guarding him bite?
  bite(p, r, k, lo, hi) { const G = this.G; for (const e of G.p) if (e.team !== p.team && !e.act && !e.off && hyp(e.x - p.x, e.z - p.z) < r && G.rnd() < k * (1 - .4 * G.fatigue.tired(p)) * (1 + .4 * G.fatigue.tired(e)) * this.guile(p) / e.a.def * (1.32 - e.a.iq / 235) * (G.mine(e) ? .6 : 1)) { e.stun = Math.max(e.stun, lo + G.rnd() * (hi - lo)); if (e.stun > .6) G.emit('ankle', { by: p.id }); } }
  // Out of the middle of a change of hands the ball comes back to the hand he still dribbles with, as when he has just put it down, and doesn't jump there
  putDown(p) { const G = this.G; if (G.ball.st === 'hold') { G.ball.st = 'drib'; p.drp = 0; } if (p.cr) { p.cr = null; this.into(p, p.sd, true); } }
  // the ball into that hand, and off from there as if he had just put it down
  into(p, sd, anew) { if (sd !== p.sd || anew) { p.drp = 0; p.A.dt = -9; } p.sd = p.side = sd; }
  stepback(p) { const G = this.G, m = MOVES.stepback; if (!this.free(p)) return; this.putDown(p); G.fatigue.spend(p, m.cost); const h = G.hoop(p.team), d = G.dh(p) || 1; p.bk = { t: 0, d: m.d, x: p.x / d, z: -(h - p.z) / d, vx: p.vx, vz: p.vz }; p.vx = p.bk.x * 3.2; p.vz = p.bk.z * 3.2; p.sbT = 1.15; G.contact.jolt(p, -p.bk.x, -p.bk.z, 2.2); G.emit('squeak', { x: p.x, z: p.z }); this.bite(p, ...m.bite); }
  spin(p) { const G = this.G, m = MOVES.spin; if (!this.free(p)) return; this.putDown(p); G.fatigue.spend(p, m.cost); const c = Math.cos(p.yaw), s = Math.sin(p.yaw), [nd, e] = G.acting.nearest(p); let g = p.sd > 0 ? -1 : 1; if (e && nd < 2.4) { const l = c * (e.x - p.x) - s * (e.z - p.z); if (Math.abs(l) > .12) g = l > 0 ? 1 : -1; } p.sp = { t: 0, d: m.d, g, y0: p.yaw, a: p.sd }; p.burst = .75; G.emit('squeak', { x: p.x, z: p.z }); this.bite(p, ...m.bite); }
  hesitate(p, ask) {
    const G = this.G;
    if (!this.free(p)) return;
    const me = G.mine(p), phase = this.phase(p);
    const [near, defender] = G.acting.nearest(p);
    const c = { near, room: me ? near : this.room(p, defender, near), han: p.a.han, speed: hyp(p.vx, p.vz), ready: !me && phase >= CATCH_PHASE };
    const base = ask || chooseMove('pause', c, G.acting.r);
    const k = !ask && me ? offBounce(base, c, phase) : base, m = MOVES[k];
    this.putDown(p); G.fatigue.spend(p, m.cost); p.hs = { t: 0, d: m.d, k, a: p.sd, b: p.sd }; G.contact.jolt(p, -p.vx * .3, -p.vz * .3, 1.4); G.emit('squeak', { x: p.x, z: p.z }); this.bite(p, ...m.bite); }
}
