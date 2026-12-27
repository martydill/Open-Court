// Puts the poses of animation/dives.js on a man: on his way to the floor, lying there, getting up, or pulling at a ball somebody else has hold of too.
import { hyp, sm } from '../math.js';
import { brace, fallen, lying, palm, tug } from '../animation/dives.js';
const GRIP = [.142, .085], BOTH = [0, 1], sign = i => i ? -1 : 1, unit = v => { const l = Math.hypot(...v) || 1; return v.map(a => a / l); };
export class Sprawl {
  constructor(G) { this.G = G; }
  // how he lies, for rig.update. Null if he is on his feet
  lie(p) { const a = p.act; return this.G.falls.falling(p) ? fallen(a, p.pl.left ? -1 : 1) : this.G.scramble.diving(p) ? lying(a, p.pl.left ? -1 : 1, a.got ? sm(.1, .5, a.held) : 0) : null; }
  // pulling at it on his feet: knees bent, back over the ball
  body(p) { const a = p.act, T = this.G.scramble.tie; return a && a.name === 'tie' && T ? tug(T.t, a.low, p === T.men[0] ? 1 : -1) : null; }
  hands(f) {
    if (f.a.name === 'fall') { this.bracing(f); return; }
    const { G } = this, { p, a, W, dv, H, F, ball: b } = f, T = G.scramble.tie, held = f.own || !!T && T.men.includes(p); if (held && (a.name === 'tie' || a.t > .2)) { this.onBall(f, T ? T.men.indexOf(p) : 0); return; }
    for (const i of BOTH) { const g = sign(i) * (p.pl.left ? 1 : -1), one = palm(a, g), [l, u, w] = one.at, flat = sm(.12, .34, a.t); H[i] = { p: W(l * (p.pl.left ? 1 : -1) * p.s, u * p.s, w * p.s), f: unit(dv(-sign(i) * .1, .25 * (1 - flat), 1)), n: unit(dv(0, -1, .5 * (1 - flat))), w: one.w, pole: [.85, .35, -.25], rate: 22 }; F[i] = 1; }
    if (a.t < .9 && !a.touched && b.st === 'free' && b.y < 1.1) { const [x, z] = G.scramble.hands(p), k = 1 - sm(.35, .6, hyp(b.x - x, b.z - z)); if (k > .01) for (const i of BOTH) if (H[i].w > .5 && (!this.back(a, i, p))) H[i].p = H[i].p.map((v, j) => v + ([b.x, b.y, b.z][j] + dv(sign(i) * .13, .02, -.09)[j] - v) * k); } // the last bit of the way his hands go to the ball itself
  }
  // on his way down backwards, and sitting there with his hands behind him. The fingers point out and forward: a forearm doesn't turn far enough to lay the palm down with them pointing back
  bracing({ p, a, W, dv, H, F }) { for (const i of BOTH) { const g = sign(i), { at: [l, u, w], w: k } = brace(a, g), down = sm(.2, .5, a.t); H[i] = { p: W(l * p.s, u * p.s, w * p.s), f: unit(dv(g * (.55 + .20 * down), .35 * (1 - down), .8 - .1 * down)), n: unit(dv(0, -1, .4 * (1 - down))), w: k, pole: [.75, .10, -.55], rate: 18, soft: 22 }; F[i] = 1; } }
  // the hand he lands on when he reaches with the other
  back(a, i, p) { return palm(a, sign(i) * (p.pl.left ? 1 : -1)).at[2] < .8 && a.kind === 'stretch'; }
  // Hands round the ball. Two men have to share it: the first has the sides of it, the other the top and the bottom
  onBall({ a, dv, H, F, ball: b }, k) {
    for (const i of BOTH) { const g = sign(i), down = a.name === 'dive' || a.low, n = unit(k ? dv(-g * .35, i ? .75 : -.9, .25) : dv(-g, .05, .10)), f = unit(dv(-g * .10, down ? a.name === 'dive' ? -.05 : -.75 : .05, .9)), d = f[0] * n[0] + f[1] * n[1] + f[2] * n[2], h = unit(f.map((v, j) => v - n[j] * d)); H[i] = { p: [b.x, b.y, b.z].map((v, j) => v - n[j] * GRIP[0] - h[j] * GRIP[1]), f: h, n, w: 1, on: GRIP, pole: [.8, down ? .25 : -.35, -.3], rate: 20 }; F[i] = 1; }
  }
}
