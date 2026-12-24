// The bounce of the ball and the hand on it.
import { clamp, sm, mix, hyp } from '../math.js';
import { CT } from './court.js';
import { curve } from '../animation/dunks.js';
// release, floor and catch within one bounce; hand pitch (fingers up is positive) and how far the ball sits off the palm and along the fingers
const PHR = .27, PHF = .44, PHC = .66, PITCH = [[0, .22, .142, .10], [.12, .02, .142, .105], [.21, -.38, .132, .125], [.27, -.80, .105, .16], [.36, -1.02, .10, .16], [.52, -.42, .115, .145], [.66, .02, .125, .13], [.78, .25, .142, .105], [1, .22, .142, .10]];
export class Dribble {
  constructor(G) { this.G = G; }
  // One bounce runs 0 to 1: 0 is the top of the bounce with the ball in the hand, then the push, release, floor and catch.
  // The wrist path is captured; the ball sits under the hand while they touch and flies freely in between.
  // Fills in o: w the wrist, f along the fingers, n out of the palm, b the ball. v is his speed.
  hand(p, u, v, o) {
    const L = this.G.L, A = p.A, side = p.sd, k = (u % 1 + 1) % 1 * 48, a = Math.floor(k) % 48, b = (a + 1) % 48, w = k - Math.floor(k), get = (n, c) => { const B = L.ball[n]; return B[a * 3 + c] * (1 - w) + B[b * 3 + c] * w; }, S = p.s, W = [0, 1, 2].map(c => mix(mix(get('dbA', c), get('dbB', c), A.dv), mix(get('dlA', c), get('dlB', c), A.dv), A.gk)), out = -W[0]; // captured with the right hand, so x is negative
    W[0] = side * clamp(out, .24, .46); W[1] -= (1.0 - A.hip) * .95; W[2] += clamp(v * .05, 0, .30); const e = curve(PITCH, u % 1, 1), g = curve(PITCH, u % 1, 2), h = curve(PITCH, u % 1, 3), dx = -side * .20, dz = .98, f = [dx * Math.cos(e), Math.sin(e), dz * Math.cos(e)], n = [dx * Math.sin(e), -Math.cos(e), dz * Math.sin(e)];
    o.w = W.map(x => x * S); o.f = f; o.n = n; o.b = [0, 1, 2].map(c => W[c] * S + n[c] * g + f[c] * h); return o;
  }
  // `at` puts the ball at a spot measured from the player: to his left, up, in front
  step(p, dt, at) {
    const G = this.G, b = G.ball, A = p.A, v = hyp(p.vx, p.vz); if (!p.dw) p.dw = {}; this.settle(p, dt); if (p.sp) { this.spin(p, at); return; }
    const here = this.local(p, b); if (G.t - (A.dt || -9) > .05) { A.d0 = here; A.ds = 0; } A.dt = G.t; A.ds += dt; if (p.cr) this.cross(p, v, here, at); else this.bounce(p, dt, v, at);
  }
  // how low he is, and how fancy this stretch of dribbling
  settle(p, dt) { const A = p.A, P = p.rig.P, C = p.rig.L.C, h = (P[C['L Thigh'] * 3 + 1] + P[C['R Thigh'] * 3 + 1]) / 2 / p.s; A.hip += (clamp(h, .72, 1.05) - A.hip) * (1 - Math.exp(-dt * 5)); A.dv += (A.dvT - A.dv) * (1 - Math.exp(-dt * 4)); }
  local(p, b) { const c = Math.cos(p.yaw), s = Math.sin(p.yaw), x = b.x - p.x, z = b.z - p.z; return [c * x - s * z, b.y, s * x + c * z]; }
  // the free flight between hands: leaves R at u0, meets the floor at uf and reaches T at u1; per is the seconds in one unit of u
  flight(R, T, u, u0, uf, u1, per) {
    const k = (u - u0) / (u1 - u0); let y; if (u < uf) { const t = (u - u0) * per, d = (uf - u0) * per, v = (CT.B - R[1] + 4.9 * d * d) / d; y = R[1] + v * t - 4.9 * t * t; } else { const t = (u - uf) * per, d = (u1 - uf) * per, v = (T[1] - CT.B + 4.9 * d * d) / d; y = CT.B + v * t - 4.9 * t * t; }
    return [mix(R[0], T[0], k), Math.max(CT.B, y), mix(R[2], T[2], k)];
  }
  // pulled around the body, on the far hip from the defender, then handed to the other side
  spin(p, at) {
    const q = p.sp, D = p.dw, S = p.s, u = clamp(q.t / q.d, 0, 1), g = u < .62 ? q.a : -q.a, k = sm(.55, .74, u), l = mix(q.a, -q.a, k); if (!q.s) q.s = this.local(p, this.G.ball); const T = [l * .27, (.90 - .20 * Math.sin(Math.PI * k)) * S, .24 + .16 * Math.sin(Math.PI * k)], w0 = sm(0, .16, u), B = [0, 1, 2].map(m => mix(q.s[m], T[m], w0)); at(B[0], B[1], B[2]);
    const f = [-g * .30, -.42, .86], n = [-g * .62, -.70, -.12], fl = Math.hypot(...f), nl = Math.hypot(...n); D.i = g > 0 ? 0 : 1; D.w = [0, 1, 2].map(m => B[m] - n[m] / nl * .142 - f[m] / fl * .095); D.f = f; D.n = n; D.touch = true; p.drp = 0;
  }
  // pushed across low in front, one bounce, picked up by the other hand
  cross(p, v, here, at) {
    const q = p.cr, D = p.dw, S = p.s, gk = p.A.gk, u = clamp(q.t / q.d, 0, 1), U0 = .30, UF = .50, U1 = .74; if (!q.s) q.s = here; const lo = mix(.60, .50, gk) * S, fw = .40 + clamp(v * .05, 0, .28), R = [q.a * .15, lo, fw], T = [q.b * .33, lo + .02, fw - .06]; let B;
    if (u < U0) { const k = sm(0, U0, u); B = [mix(q.s[0], R[0], k), mix(q.s[1], R[1], Math.pow(k, 1.3)), mix(q.s[2], R[2], k)]; } else if (u < U1) B = this.flight(R, T, u, U0, UF, U1, q.d); else { p.sd = q.b; const o = this.hand(p, PHC + (u - U1) * .3, v, {}), k = sm(U1, 1, u); B = [0, 1, 2].map(m => mix(T[m], o.b[m], k)); }
    if (q.pu != null && q.pu < UF && u >= UF) this.G.emit('bounce', { v: 4, x: p.x }); q.pu = u; at(B[0], B[1], B[2]);
    const g = u < .48 ? q.a : q.b, push = g === q.a, e = push ? mix(-.15, -.75, sm(.05, U0, u)) : mix(-.35, .10, sm(.5, .9, u)), tx = push ? q.b * .55 : -q.b * .35, l = Math.hypot(tx, 1), f = [tx / l * Math.cos(e), Math.sin(e), Math.cos(e) / l], n = [tx / l * Math.sin(e) + (push ? q.b * .55 : 0), -Math.cos(e), Math.sin(e) / l], nl = Math.hypot(...n); for (let m = 0; m < 3; m++) n[m] /= nl;
    const touch = u < U0 || u > U1, Q = touch ? B : push ? R : T, off = touch ? .142 : .19; D.i = g > 0 ? 0 : 1; D.w = [0, 1, 2].map(m => Q[m] - n[m] * off - f[m] * .10); D.f = f; D.n = n; D.touch = touch; p.drp = PHC + (u > U1 ? (u - U1) * .3 : 0); p.A.ds = 1;
  }
  bounce(p, dt, v, at) {
    const G = this.G, A = p.A, D = p.dw, per = v > 2 ? clamp(.80 - v * .032, .56, .74) : mix(.84, .60, A.gk), was = p.drp, u = p.drp = (was + dt / per) % 1; if (u < was && (!A.dn || --A.dn <= 0)) { A.dvT = G.acting.r(); A.dn = 1 + Math.floor(G.acting.r() * 3); }
    let B = this.hand(p, u, v, D).b; if (u > PHR && u < PHC) B = this.flight(this.hand(p, PHR, v, {}).b, this.hand(p, PHC, v, {}).b, u, PHR, PHF, PHC, per);
    if (A.ds < .20 && u < PHR) { const k = sm(0, .20, A.ds); for (let m = 0; m < 3; m++) { const q = mix(A.d0[m], B[m], k); D.w[m] += q - B[m]; B[m] = q; } } // eased in from where the ball was when he put it down
    if (was < PHF && u >= PHF) G.emit('bounce', { v: 4.6 - A.gk, x: p.x }); D.i = p.sd > 0 ? 0 : 1; D.touch = u <= PHR || u >= PHC; at(B[0], B[1], B[2]);
  }
}
