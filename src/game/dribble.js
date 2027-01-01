// The bounce of the ball and the hand on it.
import { clamp, sm, mix, hyp } from '../math.js';
import { CT } from './court.js';
import { curve } from '../animation/dunks.js';
import { MOVES } from '../animation/moves.js';
import { CATCH_PHASE, COMBOS, HANDLES } from '../animation/handles.js';
// release, floor and catch within one bounce; hand pitch (fingers up is positive) and how far the ball sits off the palm and along the fingers
const PHR = .27, PHF = .44, PHC = CATCH_PHASE, PITCH = [[0, .22, .142, .10], [.12, .02, .142, .105], [.21, -.38, .132, .125], [.27, -.80, .105, .16], [.36, -1.02, .10, .16], [.52, -.42, .115, .145], [.66, .02, .125, .13], [.78, .25, .142, .105], [1, .22, .142, .10]];
// Ball centre measured out from the palm and along the fingers, in metres.
export const DRIBBLE_GRIP = [.13, .11];
// Post dribble: phase, wrist below the shoulder and ahead of it. Follow
// through after release, then bring the palm back over the rising ball.
const POST = [[0, .245, .235], [.14, .315, .27], [PHR, .45, .315], [.39, .51, .26],
  [.53, .50, .225], [PHC, .445, .21], [.83, .30, .21], [1, .245, .235]];
// how far from his shoulder the middle of the ball can be with a hand still on it, for a man of scale 1 with ordinary arms
const REACH = .74, NEAR = .29; // and how near his wrist comes to the shoulder as a drawn move begins
// the drawn move he is in the middle of, if he is in one
export const drawn = p => { const q = p.cr || p.hs; return q && HANDLES[q.k] ? q : null; };
const unit = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
export class Dribble {
  constructor(G) { this.G = G; }
  // One bounce runs 0 to 1: 0 is the top of the bounce with the ball in the hand, then the push, release, floor and catch.
  // The wrist path is captured; the ball sits under the hand while they touch and flies freely in between.
  // Fills in o: w the wrist, f along the fingers, n out of the palm, b the ball. v is his speed.
  hand(p, u, v, o) {
    const L = this.G.L, A = p.A, side = p.sd, k = (u % 1 + 1) % 1 * 48, a = Math.floor(k) % 48, b = (a + 1) % 48, w = k - Math.floor(k), get = (n, c) => { const B = L.ball[n]; return B[a * 3 + c] * (1 - w) + B[b * 3 + c] * w; }, S = p.s, W = [0, 1, 2].map(c => mix(mix(get('dbA', c), get('dbB', c), A.dv), mix(get('dlA', c), get('dlB', c), A.dv), A.gk)), out = -W[0]; // captured with the right hand, so x is negative
    W[0] = side * clamp(out, .24, .46); W[1] -= (1.0 - A.hip) * .95; W[2] += clamp(v * .05, 0, .30); const e = curve(PITCH, u % 1, 1), g = curve(PITCH, u % 1, 2), h = curve(PITCH, u % 1, 3), dx = -side * .20, dz = .98, f = [dx * Math.cos(e), Math.sin(e), dz * Math.cos(e)], n = [dx * Math.sin(e), -Math.cos(e), dz * Math.sin(e)];
    o.w = W.map(x => x * S); o.f = f; o.n = n; o.grip = [g, h]; o.b = [0, 1, 2].map(c => W[c] * S + n[c] * g + f[c] * h); return o;
  }
  // `at` puts the ball at a spot measured from the player: to his left, up, in front
  step(p, dt, at) {
    const G = this.G, b = G.ball, A = p.A, v = hyp(p.vx, p.vz); if (!p.dw) p.dw = {}; p.dw.o = p.dw.grip = null; p.dw.step = dt; this.settle(p, dt);
    if (p.sp || p.cr || p.hs) p.dw.post = 0;
    if (p.sp) { this.spin(p, at); return; }
    const here = this.local(p, b); if (G.t - (A.dt || -9) > .05) { A.d0 = here; A.ds = 0; } A.dt = G.t; A.ds += dt; if (drawn(p)) this.handle(p, v, here, at); else if (p.cr) this.captured(p, v, here, at); else this.bounce(p, dt, v, at);
  }
  // how low he is, and how fancy this stretch of dribbling. How high his hips are goes by his speed and by how closely he is guarded, and in a drawn move by how low it takes him, as measured on the poses, and not by the pose itself, or a change to his legs would change the game
  settle(p, dt) {
    const A = p.A, q = drawn(p), g = clamp(A.gk, 0, 1), low = q ? curve(HANDLES[q.k].low, q.t - .10, 1) : 0, h = p.rig.leg * (mix(p.post ? .94 : mix(mix(.917, .872, g), mix(.985, .955, g), sm(.3, 2.6, hyp(p.vx, p.vz))), .84, sm(0, .13, low)) - low); A.hy = h; A.hip += (clamp(h, .72, 1.05) - A.hip) * (1 - Math.exp(-dt * 5)); A.dv += (A.dvT - A.dv) * (1 - Math.exp(-dt * 4)); A.dl = (A.dl ?? (p.sd > 0 ? 1 : 0)) + ((p.sd > 0 ? 1 : 0) - (A.dl ?? 0)) * (1 - Math.exp(-dt * 12));
  }
  local(p, b) { const c = Math.cos(p.yaw), s = Math.sin(p.yaw), x = b.x - p.x, z = b.z - p.z; return [c * x - s * z, b.y, s * x + c * z]; }
  // the free flight between hands: leaves R at u0, meets the floor at uf and reaches T at u1; per is the seconds in one unit of u
  flight(R, T, u, u0, uf, u1, per) {
    const k = (u - u0) / (u1 - u0); let y; if (u < uf) { const t = (u - u0) * per, d = (uf - u0) * per, v = (CT.B - R[1] + 4.9 * d * d) / d; y = R[1] + v * t - 4.9 * t * t; } else { const t = (u - uf) * per, d = (u1 - uf) * per, v = (T[1] - CT.B + 4.9 * d * d) / d; y = CT.B + v * t - 4.9 * t * t; }
    return [mix(R[0], T[0], k), Math.max(CT.B, y), mix(R[2], T[2], k)];
  }
  // Bounce across the body as he turns. Keep the game's possession path and draw the bounce with the same flight as a crossover.
  spin(p, at) {
    const q = p.sp, D = p.dw, S = p.s, u = clamp(q.t / q.d, 0, 1), k = sm(.55, .74, u), l = mix(q.a, -q.a, k);
    if (!q.s) {
      const b = this.G.ball;
      q.s = this.local(p, b);
      if (q.half != null && b.drawn) {
        const [x, y, z] = b.drawn;
        q.from = this.local(p, { x, y, z });
      }
    }
    const T = [l * .27, (.90 - .20 * Math.sin(Math.PI * k)) * S, .24 + .16 * Math.sin(Math.PI * k)];
    const enter = sm(0, .16, u), start = from => T.map((v, i) => mix(from[i], v, enter));
    const play = start(q.s);
    at(...play);
    // Start the drop step where the post dribble was visible.
    const B = q.from && enter < 1 ? start(q.from) : play;
    if (B !== play) this.G.flight.lead(p, B.map((v, i) => v - play[i]));
    const off = .46, down = .625, on = .83, g = u < down ? q.a : -q.a, reach = sm(.30, off, u) * (1 - sm(on, .98, u));
    const spot = side => [side * .27, .78 * S, .36];
    // The hands follow through and receive outside the knees. Neither follows the ball to the floor.
    const hand = side => {
      const f = unit([-side * .30, -.42, .86]), n = unit([-side * .62, -.70, -.12]);
      const w = spot(side).map((v, i) => mix(B[i], v, reach) - n[i] * .142 - f[i] * .095);
      return { i: side > 0 ? 0 : 1, w, f, n };
    };
    const flying = u > off && u < on, h = hand(g);
    if (flying) {
      const path = this.flight(spot(q.a), spot(-q.a), u, off, down, on, q.d);
      // Leave room for the knees as the hips turn past the ball.
      path[2] += .10 * Math.sin(Math.PI * (u - off) / (on - off));
      this.G.flight.lead(p, path.map((v, i) => v - B[i]));
      D.o = { ...hand(-g), k: u < down ? sm(off, down, u) : 1 - sm(down, on, u) };
    } else if (reach) this.G.flight.lead(p, spot(g).map((v, i) => (v - B[i]) * reach));
    if ((q.pt ?? 0) < down && u >= down) this.G.emit('bounce', { v: 6, x: p.x, z: p.z });
    q.pt = u; Object.assign(D, h, { touch: !flying }); p.drp = 0;
  }
  // a change of hands that comes from a clip, which has the ball and the hands as well as the body. Clips go from right to left.
  captured(p, v, here, at) {
    const G = this.G, L = G.L, q = p.cr, D = p.dw, S = p.s, clip = MOVES[q.k].clip + (q.a < 0 ? '' : '~'), C = L.clips[clip], t = clamp(q.t / q.d, 0, 1) * C.dur, tall = clamp(p.A.hy / L.root(clip, t, [0, 0, 0])[1], .85, 1.25), last = C.hold[1][1]; if (!q.s) q.s = here;
    const place = t => { const r = L.root(clip, t, [0, 0, 0]), b = L.ballAt(clip, t, [0, 0, 0]); return [(b[0] - r[0]) * S, CT.B + (b[1] - CT.B) * S * tall, (b[2] - r[2]) * S]; }; // he may stand taller than the man in the clip
    let B = place(t); const k = 1 - sm(0, .16, t); if (k > 0) B = B.map((x, m) => mix(x, q.s[m], k)); // from where the ball was
    const hold = (t, B, i) => { const { f, n } = L.grip(clip, t, i); D.i = i; D.f = f; D.n = n; D.w = B.map((x, m) => x - n[m] * .142 - f[m] * .085); }; // the hand under the ball at B
    const [[from, , off], [to, on]] = C.hold, side = s => s === 'L' ? 0 : 1, down = (off + on) / 2; D.touch = t <= off || t >= on; p.A.ds = 1; if (t >= down) p.sd = q.b; if ((q.pt ?? 0) < down && t >= down) G.emit('bounce', { v: 4, x: p.x, z: p.z }); q.pt = t;
    if (t <= off) hold(t, B, side(from)); else if (t >= on) hold(t, B, side(to)); else if (t > down) hold(on, place(on), side(to)); else D.w = null; // the other hand goes to where the ball will come up
    if (t > last) { const u = (t - last) / (C.dur - last), e = sm(.2, 1, u), o = this.hand(p, p.drp = PHC + u * .22, v, {}), blend = (x, y) => x.map((a, m) => mix(a, y[m], e)); B = blend(B, o.b); D.w = blend(D.w, o.w); D.f = blend(D.f, o.f); D.n = blend(D.n, o.n); } at(B[0], B[1], B[2]); // and on into the next bounce
  }
  // A drawn one: from hand to floor to hand along the path in handles.js, and on into the ordinary bounce. The hand that has nothing on it gets to where the
  // ball will come up before it does, or stays out in front of him. In the game the ball is on that path; if his arm is too short for it, the way he stands just then, it is only drawn nearer to
  // him (lead() in flight.js), or how he holds his shoulders would change the game.
  handle(p, v, here, at) {
    const G = this.G, q = drawn(p), H = HANDLES[q.k], D = p.dw, S = p.s, t = q.t, lead = clamp(v * .03, 0, .12), T = H.touch, g = q.a, end = T[T.length - 1], last = end[end.length - 1][0], hand = n => n ? -g : g; if (!q.s) { q.s = here; q.from = D.w ? { i: D.i, w: D.w, f: D.f, n: D.n } : null; }
    const place = (K, t) => [g * curve(K, t, 1) * S, curve(K, t, 2) * S, (curve(K, t, 3) + lead) * S], grip = (K, t, n) => {
      const sh = this.shoulder(p, hand(n)), P = place(K, t), far = Math.hypot(...P.map((x, m) => x - sh[m])), B = far > REACH * S * p.rig.armL ? P.map((x, m) => sh[m] + (x - sh[m]) * REACH * S * p.rig.armL / far) : P, N = unit([g * curve(K, t, 4), curve(K, t, 5), curve(K, t, 6)]), a = unit(B.map((x, m) => x - sh[m])), f = [a[0], a[1], a[2] + .55], d = f[0] * N[0] + f[1] * N[1] + f[2] * N[2], F = unit(f.map((x, m) => x - N[m] * d)); return { i: hand(n) > 0 ? 0 : 1, B, P, f: F, n: N, w: B.map((x, m) => x - N[m] * .13 - F[m] * .11) };
    };
    let k = 0; while (k < T.length - 1 && t >= T[k + 1][1][0]) k++; const [n, ...K] = T[k], off = K[K.length - 1][0], next = T[k + 1], fly = next && t > off; let h = grip(K, Math.min(t, off), n), B = h.B, P = h.P; D.touch = !fly;
    // A combination can change hands twice before the last push. A
    // spin or gather between bounces starts from the most recent catch.
    if (COMBOS[q.k]) p.sd = hand(n);
    // Only target the receiving hand once it starts reaching. Even a
    // zero-weight target can redirect a hand still leaving the old pose.
    const ready = off - .14;
    if (next && (fly || next[0] !== n && t > ready)) {
      const [m, ...J] = next, on = J[0][0], down = mix(off, on, H.floor[k]), to = grip(J, on, m);
      if (n !== m && t <= down) D.o = { ...to, k: sm(ready, down, t) };
      if (fly) {
        B = this.flight(B, to.B, t, off, down, on, 1);
        P = this.flight(P, to.P, t, off, down, on, 1);
        // Follow the ball down. Keep this reach on the releasing hand as
        // the other one takes over, even after the ball leaves the floor.
        const way = unit(this.flight(h.B, to.B, off + .02, off, down, on, 1).map((x, i) => x - h.B[i]));
        const z = .10 * S * sm(off, down, t);
        h.w = h.w.map((x, i) => x + way[i] * z);
        if (n === m) {
          // The same hand catches the bounce. Turn the palm and sweep the
          // wrist to the catch while the ball is free.
          const w = sm(off, on, t), blend = (a, b) => a.map((x, i) => mix(x, b[i], w));
          h.w = blend(h.w, to.w);
          h.f = unit(blend(h.f, to.f));
          h.n = unit(blend(h.n, to.n));
        } else if (t > down) {
          D.o = { ...h, k: 1 - sm(down, on, t) };
          h = to;
        }
        if ((q.pt ?? 0) < down && t >= down) G.emit('bounce', { v: 4, x: p.x, z: p.z });
      }
    }
    const e = k ? 0 : 1 - sm(0, K[0][0], t); if (e > 0) { [B, P] = [B, P].map(b => b.map((x, m) => mix(x, q.s[m], e))); if (e > .4) D.touch = false; const o = q.from; if (o && o.i === h.i) { const to = (x, y) => x.map((a, m) => mix(a, y[m], e)); const w = to(h.w, o.w), sh = this.shoulder(p, hand(n)), k = Math.max(1, NEAR * S * p.rig.armL / Math.hypot(...w.map((x, m) => x - sh[m]))); h = { ...h, w: w.map((x, m) => sh[m] + (x - sh[m]) * k), f: to(h.f, o.f), n: to(h.n, o.n) }; } } // from where the ball was, and his hand, with his elbow not folded up all the way
    if (t >= last && t > (q.pt ?? 0) && p.sd !== q.b) p.sd = q.b; q.pt = t; p.A.ds = 1; Object.assign(D, { i: h.i, w: h.w, f: h.f, n: h.n });
    if (t > last) { const u = clamp((t - last) / (q.d - last), 0, 1), w = sm(.1, 1, u), [a, b] = H.phase || [PHC, .80], ph = mix(a, b, u), o = this.hand(p, p.drp = ph % 1, v, {}), to = (x, y) => x.map((a, m) => mix(a, y[m], w)); B = to(B, o.b); P = to(P, o.b); D.w = to(D.w, o.w); D.f = to(D.f, o.f); D.n = to(D.n, o.n); } else p.drp = (H.phase || [PHC])[0]; at(P[0], P[1], P[2]); G.flight.lead(p, B.map((x, m) => x - P[m]));
  }
  // where a shoulder is, as the ball is measured: to his left, up, in front. side: 1 his left
  shoulder(p, side) { const j = p.rig.shoulder(side > 0 ? 0 : 1), l = this.local(p, { x: j[0], y: j[1], z: j[2] }); return l; }
  // The wide stance lowers the shoulder, and leaning on a defender takes
  // it back. Keep the bounce outside the knee and within a bent arm's reach.
  post(p, u, per, B, release, catchHand) {
    const D = p.dw, k = sm(0, 1, D.post), arm = p.s * p.rig.armL, [x, y, z] = this.shoulder(p, p.sd);
    const side = mix(p.sd * .40 * p.s, x + p.sd * .10 * arm, .4);
    const wrist = t => [side, y - arm * curve(POST, t, 1), z + arm * curve(POST, t, 2)];
    const ball = (w, h) => w.map((v, i) => v + DRIBBLE_GRIP[0] * h.n[i] + DRIBBLE_GRIP[1] * h.f[i]);
    const w = wrist(u), shown = release
      ? this.flight(ball(wrist(PHR), release), ball(wrist(PHC), catchHand), u, PHR, PHF, PHC, per)
      : ball(w, D);
    D.w = D.w.map((v, i) => mix(v, w[i], k));
    D.grip = D.grip.map((v, i) => mix(v, DRIBBLE_GRIP[i], k));
    this.G.flight.lead(p, shown.map((v, i) => (v - B[i]) * k));
  }
  bounce(p, dt, v, at) {
    const G = this.G, A = p.A, D = p.dw, per = v > 2 ? clamp(.80 - v * .032, .56, .74) : mix(.84, .60, A.gk), was = p.drp, u = p.drp = (was + dt / per) % 1; if (u < was && (!A.dn || --A.dn <= 0)) { A.dvT = G.acting.r(); A.dn = 1 + Math.floor(G.acting.r() * 3); }
    let B = this.hand(p, u, v, D).b, release, catchHand;
    if (u > PHR && u < PHC) {
      release = this.hand(p, PHR, v, {}); catchHand = this.hand(p, PHC, v, {});
      B = this.flight(release.b, catchHand.b, u, PHR, PHF, PHC, per);
    }
    if (A.ds < .20 && u < PHR) { const k = sm(0, .20, A.ds); for (let m = 0; m < 3; m++) { const q = mix(A.d0[m], B[m], k); D.w[m] += q - B[m]; B[m] = q; } } // eased in from where the ball was when he put it down
    // Reverse the blend from its current weight if he turns back early.
    if (p.post || D.post) {
      const from = A.ds <= dt ? 0 : D.post || 0;
      D.post = clamp(from + dt / (p.post ? .22 : -.16), 0, 1);
      if (D.post) this.post(p, u, per, B, release, catchHand);
    }
    if (was < PHF && u >= PHF) G.emit('bounce', { v: 4.6 - A.gk, x: p.x, z: p.z }); D.i = p.sd > 0 ? 0 : 1; D.touch = u <= PHR || u >= PHC; at(B[0], B[1], B[2]);
  }
}
