// Dunks: the take-off and the ball on its drawn path to the rim.
import { clamp, sm, mix, hyp } from '../math.js';
import { CT } from './court.js';
import { liftAt } from './jumps.js';
import { DUNKS, curve, chooseDunk } from '../animation/dunks.js';
export class Dunking {
  constructor(G) { this.G = G; this.last = null; } // last: the latest style, so it isn't repeated
  start(p, stand) {
    const G = this.G, A = G.acting, h = G.hoop(p.team), d = G.dh(p), left = G.shooting.handed(p, .15); let free = 9; for (const e of G.p) if (e.team !== p.team && !e.off) { const ex = e.x - p.x, ez = e.z - p.z, l = hyp(ex, ez) || 1, ahead = (ex * -p.x + ez * (h - p.z)) / (l * (d || 1)); free = Math.min(free, l + (ahead > .35 ? 0 : ahead > -.2 ? .7 : 1.7) + (e.stun > .15 ? 1.2 : 0), hyp(e.x, e.z - h) + .7); }
    const st = G.o.dunk || chooseDunk(A.r, { free, d, big: p.role > 2, stand, last: this.last, jmp: p.a.jmp }), D = DUNKS[st]; this.last = st; const base = D.base || 'layup', clip = base === 'layup' && left ? 'layup~' : base, ang = Math.atan2(-p.x, h - p.z), t0 = D.t0 ?? (d > 4.2 ? .08 : d > 2.6 ? .28 : .50), rr = G.L.root(clip, D.rel, [0, 0, 0]), arc = D.arc || [.62, 1.40], u = clamp((D.rel - arc[0]) / (arc[1] - arc[0]), 0, 1);
    const hip = CT.RIM + .16 - (1.15 + .62 * (p.rig.armL - 1)) * p.s, lift = clamp((hip - p.rig.lift(rr[1]) * p.s) / (4 * u * (1 - u)), .1, .95), off = D.stand || .40; let hang = 0; if (!G.mine(p)) hang = A.r() < (free > 2.6 ? .5 : .16) * (D.hang ?? 1) ? .45 + A.r() * .6 : 0;
    p.act = { name: 'layup', clip, style: st, D, hand: left ? 0 : 1, two: !!D.two, t: t0, t0, rate: 1.12, air: D.air || .76, off0: D.off || .64, rel: D.rel, end: D.end || 1.5, land: D.land || 1.36, yaw: ang, y0: ang, sdir: left ? -1 : 1, back: !!D.spin && D.spin[2] % 2 === 1, x: p.x, z: p.z, ex: -Math.sin(ang) * off, ez: h - Math.cos(ang) * off, ux: Math.sin(ang), uz: Math.cos(ang), dunk: true, done: false, fade: .10, lift, arc, d, user: G.mine(p), let: 0, hang, hg: 0, th: 0 }; G.ball.st = 'act'; G.emit('squeak', { x: p.x });
  }
  // hanging on the rim after a dunk. True while he is up there, and the clip waits for him.
  hang(p, a, dt) {
    const G = this.G; if (a.D.spin) a.yaw = a.y0 + Math.PI * a.D.spin[2] * a.sdir * sm(a.D.spin[0], a.D.spin[1], a.t); const held = a.user && G.controls.held; let on = false;
    if (a.done && !a.dropped && (a.hang > 0 || held || a.hg)) {
      const hip = G.L.root(a.clip, a.t, [0, 0, 0])[1] * p.s + liftAt(a); if (hip < CT.RIM - .165 - 1.200 * p.s && (a.user ? held && a.hg < 1.7 : a.hg < a.hang)) {
        on = true; if (!a.hg) { a.hx = p.x; a.hz = p.z; a.hq = 0; G.emit('hang', { by: p.id }); } a.hg += dt; const m = dt * .34 * Math.exp(-a.hg * 3.4); a.hx += a.ux * m; a.hz += a.uz * m; a.th = .50 * Math.sin(4.3 * a.hg) * Math.exp(-.85 * a.hg);
      } else if (a.hg) { a.dropped = true; a.dt = 0; G.emit('drop', { by: p.id }); }
    } if (!on && a.th) a.th *= Math.exp(-dt * 7); return on;
  }
  // his weight on the rim
  bendRim(p, a, dt) { const G = this.G, R = G.hoops.rim[G.hoops.at(G.hoop(p.team))]; a.rt = (a.rt || 0) + dt; if (a.dropped) a.dt += dt; if (a.rt < .10 || a.hg && !a.dropped) R.load = a.hg ? 1 : .6; if (!a.hitR && a.rt > .025) { a.hitR = 1; R.v += a.two ? 4.4 : 3.4; G.emit('rim', { v: 4 }); } }
  // the ball during a dunk: drawn path, then through the rim
  carry(p, a, b) { const G = this.G, D = a.D, K = D.ball, t = a.t, hipY = G.L.root(a.clip, t, [0, 0, 0])[1] * p.s + liftAt(a), ln = curve(D.lean, t, 1), S = p.s, sy = hipY + .57 * S * Math.cos(ln * .7), sf = .57 * S * Math.sin(ln * .7), side = a.hand ? -1 : 1, l = curve(K, t, 1) * side * S, y = sy + curve(K, t, 2) * S, f = sf + curve(K, t, 3) * S, c = Math.cos(p.yaw), s = Math.sin(p.yaw), w = sm(Math.max(a.t0, K[0][0] - .14), Math.max(a.t0 + .08, K[0][0]), t), x = p.x + c * l + s * f, z = p.z - s * l + c * f; b.x = mix(b.x, x, w); b.y = mix(b.y, y, w); b.z = mix(b.z, z, w); const e = K[K.length - 1][0], u = clamp((t - e) / (a.rel - e), 0, 1), k = Math.pow(u, 1.45); b.x = mix(b.x, 0, k); b.y = mix(b.y, CT.RIM + .11, k); b.z = mix(b.z, G.hoop(p.team), k); a.sh = [p.x + s * sf, sy, p.z + c * sf]; }
}
