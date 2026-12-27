// The bounce of the ball and the hand on it.
import { clamp, sm, mix, hyp } from '../math.js';
import { CT } from './court.js';
import { curve } from '../animation/dunks.js';
import { MOVES } from '../animation/moves.js';
import { HANDLES } from '../animation/handles.js';
// release, floor and catch within one bounce; hand pitch (fingers up is positive) and how far the ball sits off the palm and along the fingers
const PHR = .27, PHF = .44, PHC = .66, PITCH = [[0, .22, .142, .10], [.12, .02, .142, .105], [.21, -.38, .132, .125], [.27, -.80, .105, .16], [.36, -1.02, .10, .16], [.52, -.42, .115, .145], [.66, .02, .125, .13], [.78, .25, .142, .105], [1, .22, .142, .10]];
// how far from his shoulder the middle of the ball can be with a hand still on it, for a man of scale 1 with ordinary arms
const REACH = .74, TRUNK = .56; // and how far his shoulders are from his hips
// the drawn move he is in the middle of, if he is in one
export const drawn = p => { const q = p.cr || p.hs; return q && HANDLES[q.k] ? q : null; };
const unit = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
export class Dribble {
  constructor(G) { this.G = G; this.body = null; }
  // One bounce runs 0 to 1: 0 is the top of the bounce with the ball in the hand, then the push, release, floor and catch.
  // The wrist path is captured; the ball sits under the hand while they touch and flies freely in between.
  // Fills in o: w the wrist, f along the fingers, n out of the palm, b the ball. v is his speed.
  hand(p, u, v, o) {
    const L = this.G.L, A = p.A, side = p.sd, k = (u % 1 + 1) % 1 * 48, a = Math.floor(k) % 48, b = (a + 1) % 48, w = k - Math.floor(k), get = (n, c) => { const B = L.ball[n]; return B[a * 3 + c] * (1 - w) + B[b * 3 + c] * w; }, S = p.s, W = [0, 1, 2].map(c => mix(mix(get('dbA', c), get('dbB', c), A.dv), mix(get('dlA', c), get('dlB', c), A.dv), A.gk)), out = -W[0]; // captured with the right hand, so x is negative
    W[0] = side * clamp(out, .24, .46); W[1] -= (1.0 - (this.body ? this.body.hip : A.hip)) * .95; W[2] += clamp(v * .05, 0, .30); const e = curve(PITCH, u % 1, 1), g = curve(PITCH, u % 1, 2), h = curve(PITCH, u % 1, 3), dx = -side * .20, dz = .98, f = [dx * Math.cos(e), Math.sin(e), dz * Math.cos(e)], n = [dx * Math.sin(e), -Math.cos(e), dz * Math.sin(e)];
    o.w = W.map(x => x * S); o.f = f; o.n = n; o.b = [0, 1, 2].map(c => W[c] * S + n[c] * g + f[c] * h); return o;
  }
  // `at` puts the ball at a spot measured from the player: to his left, up, in front.
  // Everything is worked out twice: first with his hips and shoulders where they would be if he stood as men do on the whole, which is where the ball is for the game, and then
  // with his body as it is drawn, which is where the hand and the ball are seen (b.away in flight.js). So no change to a pose can change a game.
  step(p, dt, at) {
    const G = this.G, b = G.ball, A = p.A, v = hyp(p.vx, p.vz); if (!p.dw) p.dw = {}; p.dw.o = null; this.settle(p, dt);
    const here = this.local(p, b), w = G.flight.was || [0, 0, 0], there = this.local(p, { x: b.x + w[0], y: b.y + w[1], z: b.z + w[2] }); /* where it is, and where it is seen */ if (G.t - (A.dt || -9) > .05) { A.d0 = here; A.dr = there; A.ds = 0; } A.dt = G.t; A.ds += dt; let B = null; const go = dt => { const from = this.body ? there : here, to = (x, y, z) => { B = [x, y, z]; }; if (p.sp) this.spin(p, from, to); else if (drawn(p)) this.handle(p, v, from, to); else if (p.cr && MOVES[p.cr.k || 'cross'].clip) this.captured(p, v, from, to); else if (p.cr) this.cross(p, v, from, to); else this.bounce(p, dt, v, to); return B; };
    const plain = go(dt); at(...plain); this.look(p, dt); const real = go(0); this.body = null; this.show(p, plain, real);
  }
  // his hips and shoulders as they are drawn
  look(p, dt) { const { P, L: { C } } = p.rig, A = p.A, hy = (P[C['L Thigh'] * 3 + 1] + P[C['R Thigh'] * 3 + 1]) / 2 / p.s, joint = side => { const j = p.rig.shoulder(side > 0 ? 0 : 1); return this.local(p, { x: j[0], y: j[1], z: j[2] }); }; A.hr = A.hr === undefined ? A.hip : A.hr + (clamp(hy, .72, 1.05) - A.hr) * (1 - Math.exp(-dt * 5)); this.body = { hip: A.hr, hy, joint }; }
  // the ball is seen at `real` instead of `plain`
  show(p, plain, real) { const c = Math.cos(p.yaw), s = Math.sin(p.yaw), d = real.map((v, i) => v - plain[i]); this.G.ball.away = this.G.flight.left = [c * d[0] + s * d[2], d[1], c * d[2] - s * d[0]]; }
  // how low he is, and how fancy this stretch of dribbling. How low goes by what he is doing and not by how he is drawn, or every change to a pose would change where the ball is, and with it the game
  settle(p, dt) { const A = p.A, h = A.hy = this.hips(p); A.hip += (clamp(h, .72, 1.05) - A.hip) * (1 - Math.exp(-dt * 5)); A.dv += (A.dvT - A.dv) * (1 - Math.exp(-dt * 4)); A.dl = (A.dl ?? (p.sd > 0 ? 1 : 0)) + ((p.sd > 0 ? 1 : 0) - (A.dl ?? 0)) * (1 - Math.exp(-dt * 12)); }
  // How far off the floor his hips are, for a man of scale 1: higher on the run, lower with somebody on him, and lower again in a drawn move, for which he also sets his feet wide. Measured over whole games
  hips(p) { return .94 + .05 * this.fast(p) - .065 * this.tight(p) - .8 * this.low(p, 1) - .11 * clamp(this.low(p, 2) / .26, 0, 1); }
  fast(p) { return sm(1, 4.5, hyp(p.vx, p.vz)); }
  tight(p) { return p.A.gk * (1 - this.fast(p)); }
  // how far a drawn move takes his hips down (1), or bends him from them (2)
  low(p, i) { const q = drawn(p); return q && HANDLES[q.k].low ? curve(HANDLES[q.k].low, q.t, i) : 0; }
  local(p, b) { const c = Math.cos(p.yaw), s = Math.sin(p.yaw), x = b.x - p.x, z = b.z - p.z; return [c * x - s * z, b.y, s * x + c * z]; }
  // the free flight between hands: leaves R at u0, meets the floor at uf and reaches T at u1; per is the seconds in one unit of u
  flight(R, T, u, u0, uf, u1, per) {
    const k = (u - u0) / (u1 - u0); let y; if (u < uf) { const t = (u - u0) * per, d = (uf - u0) * per, v = (CT.B - R[1] + 4.9 * d * d) / d; y = R[1] + v * t - 4.9 * t * t; } else { const t = (u - uf) * per, d = (u1 - uf) * per, v = (T[1] - CT.B + 4.9 * d * d) / d; y = CT.B + v * t - 4.9 * t * t; }
    return [mix(R[0], T[0], k), Math.max(CT.B, y), mix(R[2], T[2], k)];
  }
  // pulled around the body, on the far hip from the defender, then handed to the other side
  spin(p, here, at) {
    const q = p.sp, D = p.dw, S = p.s, u = clamp(q.t / q.d, 0, 1), g = u < .62 ? q.a : -q.a, k = sm(.55, .74, u), l = mix(q.a, -q.a, k); const first = this.body ? q.r || (q.r = here) : q.s || (q.s = here); const T = [l * .27, (.90 - .20 * Math.sin(Math.PI * k)) * S, .24 + .16 * Math.sin(Math.PI * k)], w0 = sm(0, .16, u), B = [0, 1, 2].map(m => mix(first[m], T[m], w0)); at(B[0], B[1], B[2]);
    const f = [-g * .30, -.42, .86], n = [-g * .62, -.70, -.12], fl = Math.hypot(...f), nl = Math.hypot(...n); D.i = g > 0 ? 0 : 1; D.w = [0, 1, 2].map(m => B[m] - n[m] / nl * .142 - f[m] / fl * .095); D.f = f; D.n = n; D.touch = true; p.drp = 0;
  }
  // pushed across low in front, one bounce, picked up by the other hand
  cross(p, v, here, at) {
    const q = p.cr, D = p.dw, S = p.s, gk = p.A.gk, u = clamp(q.t / q.d, 0, 1), U0 = .30, UF = .50, U1 = .74; const first = this.body ? q.r || (q.r = here) : q.s || (q.s = here); const lo = mix(.60, .50, gk) * S, fw = .40 + clamp(v * .05, 0, .28), R = [q.a * .15, lo, fw], T = [q.b * .33, lo + .02, fw - .06]; let B;
    if (u < U0) { const k = sm(0, U0, u); B = [mix(first[0], R[0], k), mix(first[1], R[1], Math.pow(k, 1.3)), mix(first[2], R[2], k)]; } else if (u < U1) B = this.flight(R, T, u, U0, UF, U1, q.d); else { p.sd = q.b; const o = this.hand(p, PHC + (u - U1) * .3, v, {}), k = sm(U1, 1, u); B = [0, 1, 2].map(m => mix(T[m], o.b[m], k)); }
    if (q.pu != null && q.pu < UF && u >= UF) this.G.emit('bounce', { v: 4, x: p.x, z: p.z }); q.pu = u; at(B[0], B[1], B[2]);
    const g = u < .48 ? q.a : q.b, push = g === q.a, e = push ? mix(-.15, -.75, sm(.05, U0, u)) : mix(-.35, .10, sm(.5, .9, u)), tx = push ? q.b * .55 : -q.b * .35, l = Math.hypot(tx, 1), f = [tx / l * Math.cos(e), Math.sin(e), Math.cos(e) / l], n = [tx / l * Math.sin(e) + (push ? q.b * .55 : 0), -Math.cos(e), Math.sin(e) / l], nl = Math.hypot(...n); for (let m = 0; m < 3; m++) n[m] /= nl;
    const touch = u < U0 || u > U1, Q = touch ? B : push ? R : T, off = touch ? .142 : .19; D.i = g > 0 ? 0 : 1; D.w = [0, 1, 2].map(m => Q[m] - n[m] * off - f[m] * .10); D.f = f; D.n = n; D.touch = touch; p.drp = PHC + (u > U1 ? (u - U1) * .3 : 0); p.A.ds = 1;
  }
  // a change of hands that comes from a clip, which has the ball and the hands as well as the body. Clips go from right to left.
  captured(p, v, here, at) {
    const G = this.G, L = G.L, q = p.cr, D = p.dw, S = p.s, clip = MOVES[q.k].clip + (q.a < 0 ? '' : '~'), C = L.clips[clip], t = clamp(q.t / q.d, 0, 1) * C.dur, tall = clamp((this.body ? this.body.hy : p.A.hy) / L.root(clip, t, [0, 0, 0])[1], .85, 1.25), last = C.hold[1][1]; const first = this.body ? q.r || (q.r = here) : q.s || (q.s = here);
    const place = t => { const r = L.root(clip, t, [0, 0, 0]), b = L.ballAt(clip, t, [0, 0, 0]); return [(b[0] - r[0]) * S, CT.B + (b[1] - CT.B) * S * tall, (b[2] - r[2]) * S]; }; // he may stand taller than the man in the clip
    let B = place(t); const k = 1 - sm(0, .16, t); if (k > 0) B = B.map((x, m) => mix(x, first[m], k)); // from where the ball was
    const hold = (t, B, i) => { const { f, n } = L.grip(clip, t, i); D.i = i; D.f = f; D.n = n; D.w = B.map((x, m) => x - n[m] * .142 - f[m] * .085); }; // the hand under the ball at B
    const [[from, , off], [to, on]] = C.hold, side = s => s === 'L' ? 0 : 1, down = (off + on) / 2; D.touch = t <= off || t >= on; p.A.ds = 1; if (t >= down) p.sd = q.b; if ((q.pt ?? 0) < down && t >= down) G.emit('bounce', { v: 4, x: p.x, z: p.z }); q.pt = t;
    if (t <= off) hold(t, B, side(from)); else if (t >= on) hold(t, B, side(to)); else if (t > down) hold(on, place(on), side(to)); else D.w = null; // the other hand goes to where the ball will come up
    if (t > last) { const u = (t - last) / (C.dur - last), e = sm(.2, 1, u), o = this.hand(p, p.drp = PHC + u * .22, v, {}), blend = (x, y) => x.map((a, m) => mix(a, y[m], e)); B = blend(B, o.b); D.w = blend(D.w, o.w); D.f = blend(D.f, o.f); D.n = blend(D.n, o.n); } at(B[0], B[1], B[2]); // and on into the next bounce
  }
  // A drawn one: from hand to floor to hand along the path in handles.js, and on into the ordinary bounce. The hand that has nothing on it gets to where the
  // ball will come up before it does, or stays out in front of him.
  handle(p, v, here, at) {
    const G = this.G, q = drawn(p), H = HANDLES[q.k], D = p.dw, S = p.s, t = q.t, lead = clamp(v * .03, 0, .12), T = H.touch, g = q.a, end = T[T.length - 1], last = end[end.length - 1][0], hand = n => n ? -g : g; const first = this.body ? q.r || (q.r = here) : q.s || (q.s = here);
    const place = (K, t) => [g * curve(K, t, 1) * S, curve(K, t, 2) * S, (curve(K, t, 3) + lead) * S], grip = (K, t, n) => {
      const sh = this.shoulder(p, hand(n)), P = place(K, t), far = Math.hypot(...P.map((x, m) => x - sh[m])), B = far > REACH * S * p.rig.armL ? P.map((x, m) => sh[m] + (x - sh[m]) * REACH * S * p.rig.armL / far) : P, N = unit([g * curve(K, t, 4), curve(K, t, 5), curve(K, t, 6)]), a = unit(B.map((x, m) => x - sh[m])), f = [a[0], a[1], a[2] + .55], d = f[0] * N[0] + f[1] * N[1] + f[2] * N[2], F = unit(f.map((x, m) => x - N[m] * d)); return { i: hand(n) > 0 ? 0 : 1, B, f: F, n: N, w: B.map((x, m) => x - N[m] * .13 - F[m] * .11) };
    };
    let k = 0; while (k < T.length - 1 && t >= T[k + 1][1][0]) k++; const [n, ...K] = T[k], off = K[K.length - 1][0], next = T[k + 1], fly = next && t > off; let h = grip(K, Math.min(t, off), n), B = h.B, down = 9; D.touch = !fly;
    if (fly) { const [m, ...J] = next, on = J[0][0]; down = mix(off, on, H.floor[k]); B = this.flight(B, grip(J, on, m).B, t, off, down, on, 1); if (t > down) h = grip(J, on, m); if ((q.pt ?? 0) < down && t >= down) G.emit('bounce', { v: 4, x: p.x, z: p.z }); if (n !== m) D.o = t > down ? { ...grip(K, off, n), k: 1 - sm(down, on, t) } : { ...grip(J, on, m), k: sm(off - .04, down, t) }; }
    else if (next && next[0] !== n) { const J = next.slice(1), on = J[0][0], e = sm(off - .14, off + .06, t); D.o = { ...grip(J, on, next[0]), k: e }; }
    const e = k ? 0 : 1 - sm(0, K[0][0], t); if (e > 0) { B = B.map((x, m) => mix(x, first[m], e)); if (e > .4) D.touch = false; } // from where the ball was
    if (t >= last && t > (q.pt ?? 0) && p.sd !== q.b) p.sd = q.b; q.pt = t; p.A.ds = 1; Object.assign(D, { i: h.i, w: h.w, f: h.f, n: h.n });
    if (t > last) { const u = clamp((t - last) / (q.d - last), 0, 1), w = sm(.1, 1, u), [a, b] = H.phase || [PHC, .80], ph = mix(a, b, u), o = this.hand(p, p.drp = ph % 1, v, {}), to = (x, y) => x.map((a, m) => mix(a, y[m], w)); B = to(B, o.b); D.w = to(D.w, o.w); D.f = to(D.f, o.f); D.n = to(D.n, o.n); } else p.drp = (H.phase || [PHC])[0]; at(B[0], B[1], B[2]);
  }
  // about where a shoulder is, as the ball is measured: to his left, up, in front. side: 1 his left
  shoulder(p, side) { if (this.body) return this.body.joint(side); const a = .28 + .22 * this.tight(p) + this.low(p, 2), S = p.s; return [side * .22 * S, (p.A.hy + TRUNK * Math.cos(a)) * S, TRUNK * Math.sin(a) * S]; }
  bounce(p, dt, v, at) {
    const G = this.G, A = p.A, D = p.dw, per = v > 2 ? clamp(.80 - v * .032, .56, .74) : mix(.84, .60, A.gk), was = p.drp, u = p.drp = (was + dt / per) % 1; if (u < was && (!A.dn || --A.dn <= 0)) { A.dvT = G.acting.r(); A.dn = 1 + Math.floor(G.acting.r() * 3); }
    let B = this.hand(p, u, v, D).b; if (u > PHR && u < PHC) B = this.flight(this.hand(p, PHR, v, {}).b, this.hand(p, PHC, v, {}).b, u, PHR, PHF, PHC, per);
    if (A.ds < .20 && u < PHR) { const k = sm(0, .20, A.ds); for (let m = 0; m < 3; m++) { const q = mix((this.body ? A.dr : A.d0)[m], B[m], k); D.w[m] += q - B[m]; B[m] = q; } } // eased in from where the ball was when he put it down
    if (was < PHF && u >= PHF) G.emit('bounce', { v: 4.6 - A.gk, x: p.x, z: p.z }); D.i = p.sd > 0 ? 0 : 1; D.touch = u <= PHR || u >= PHC; at(B[0], B[1], B[2]);
  }
}
