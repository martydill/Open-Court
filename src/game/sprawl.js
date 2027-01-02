// Puts the poses of animation/dives.js on a man: on his way to the floor, lying there, getting up, or pulling at a ball somebody else has hold of too.
import { hyp, sm } from '../math.js';
import { SHOVE, brace, fallen, lying, palm, tug } from '../animation/dives.js';
const GRIP = [.142, .085], BOTH = [0, 1], sign = i => i ? -1 : 1, unit = v => { const l = Math.hypot(...v) || 1; return v.map(a => a / l); };
export class Sprawl {
  constructor(G) { this.G = G; }
  // how he lies, for rig.update. Null if he is on his feet
  lie(p) { const a = p.act; return this.G.falls.falling(p) ? fallen(a, p.pl.left ? -1 : 1) : this.G.scramble.diving(p) ? lying(a, p.pl.left ? -1 : 1, a.shove ? Math.max(sm(.1, .5, a.held), sm(0, .16, a.shove.t)) + .5 * sm(0, .2, a.shove.t) - 1.5 * sm(SHOVE.go + .1, SHOVE.end, a.shove.t) : a.got ? sm(.1, .5, a.held) : 0) : null; }
  // pulling at it on his feet: knees bent, back over the ball
  body(p) { const a = p.act, T = this.G.scramble.tie; return a && a.name === 'tie' && T ? tug(T.t, a.low, p === T.men[0] ? 1 : -1) : null; }
  hands(f) {
    if (f.a.name === 'fall') { this.bracing(f); return; }
    const { G } = this, { p, a, W, dv, H, F, ball: b } = f, T = G.scramble.tie, held = f.own || !!T && T.men.includes(p); if (held && (a.name === 'tie' || a.t > .2)) { this.onBall(f, T ? T.men.indexOf(p) : 0, a.shove && !T ? a.shove.at * sm(.12, SHOVE.go, a.shove.t) : 0); return; }
    for (const i of BOTH) { const g = sign(i) * (p.pl.left ? 1 : -1), one = palm(a, g), [l, u, w] = one.at, flat = sm(.12, .34, a.t); H[i] = { p: W(l * (p.pl.left ? 1 : -1) * p.s, u * p.s, w * p.s), f: unit(dv(-sign(i) * .1, .25 * (1 - flat), 1)), n: unit(dv(0, -1, .5 * (1 - flat))), w: one.w, pole: [.85, .35, -.25], rate: 22 }; F[i] = 1; this.after(f, i); }
    if (a.save) {
      const q = a.save, age = a.t - q.t, push = sm(0, .15, age);
      const h = H[p.pl.left ? 0 : 1], k = 1 - sm(.07, .29, age);
      const target = [q.x - a.ux * .08 + q.vx * .09 * push, q.y + .045 * push, q.z - a.uz * .08 + q.vz * .09 * push];
      h.p = h.p.map((v, j) => v + k * (target[j] - v));
    }
    if (a.t < .9 && !a.touched && b.st === 'free' && b.y < 1.1) { const [x, z] = G.scramble.hands(p), k = 1 - sm(.35, .6, hyp(b.x - x, b.z - z)); if (k > .01) for (const i of BOTH) if (H[i].w > .5 && (!this.back(a, i, p))) H[i].p = H[i].p.map((v, j) => v + ([b.x, b.y, b.z][j] + dv(sign(i) * .13, .02, -.09)[j] - v) * k); } // the last bit of the way his hands go to the ball itself
  }
  // his arms stay out where he pushed it, the palms turned after it, and come down again
  after(f, i) { const { p, a, H, dv } = f, q = a.shove, k = q ? 1 - sm(SHOVE.go + .10, SHOVE.end, q.t) : 0; if (!(k > 0)) return; const g = sign(i), at = this.G.scramble.lain(p), c = Math.cos(q.at), s = Math.sin(q.at), h = H[i], to = dv(c * g * .13 - s * .02, 0, -s * g * .13 - c * .02), F = dv(s - c * g * .15, .25, c + s * g * .15), N = dv(s * .35 + c * g * .30, -.9, c * .35 - s * g * .30), d = F[0] * N[0] + F[1] * N[1] + F[2] * N[2], l = F[0] ** 2 + F[1] ** 2 + F[2] ** 2; H[i] = { ...h, p: h.p.map((v, j) => v + (at[j] + to[j] - v) * k), f: unit(h.f.map((v, j) => v + (F[j] - v) * k)), n: unit(h.n.map((v, j) => v + (N[j] - F[j] * d / l - v) * k)) }; }
  // on his way down backwards, and sitting there with his hands behind him. The fingers point out and forward: a forearm doesn't turn far enough to lay the palm down with them pointing back
  bracing({ p, a, W, dv, H, F }) { for (const i of BOTH) { const g = sign(i), { at: [l, u, w], w: k } = brace(a, g), down = sm(.2, .5, a.t); H[i] = { p: W(l * p.s, u * p.s, w * p.s), f: unit(dv(g * (.55 + .20 * down), .35 * (1 - down), .8 - .1 * down)), n: unit(dv(0, -1, .4 * (1 - down))), w: k, pole: [.75, .10, -.55], rate: 18, soft: 22 }; F[i] = 1; } }
  // the hand he lands on when he reaches with the other
  back(a, i, p) { return palm(a, sign(i) * (p.pl.left ? 1 : -1)).at[2] < .8 && a.kind === 'stretch'; }
  // Hands round the ball. Two men have to share it: the first has the sides of it, the other the top and the bottom
  onBall({ a, dv, H, F, ball: b }, k, at = 0) {
    const c = Math.cos(at), s = Math.sin(at), way = (x, y, z) => dv(c * x + s * z, y, c * z - s * x); // at: which way he pushes it, in radians to his left
    for (const i of BOTH) { const g = sign(i), down = a.name === 'dive' || a.low, n = unit(k ? dv(-g * .35, i ? .75 : -.9, .25) : way(-g, .05, a.shove ? .45 : .10)), f = unit(way(-g * .10, down ? a.name === 'dive' ? a.shove ? .25 : -.05 : -.75 : .05, .9)), d = f[0] * n[0] + f[1] * n[1] + f[2] * n[2], h = unit(f.map((v, j) => v - n[j] * d)); H[i] = { p: [b.x, b.y, b.z].map((v, j) => v - n[j] * GRIP[0] - h[j] * GRIP[1]), f: h, n, w: 1, on: GRIP, pole: [.8, down ? .25 : -.35, -.3], rate: 20 }; F[i] = 1; }
  }
}
