// Choosing a receiver and throwing him the ball.
import { clamp, hyp, wrap } from '../math.js';
import { CT, GRAVITY } from './court.js';
import { PASSES, choosePass } from '../animation/passes.js';
export const UP = .80; // how much of its speed a bounce pass keeps when it comes off the floor
export class Passing {
  // last: the latest pass { from, to, t }, for assists
  constructor(G) { this.G = G; this.last = null; }
  // the teammate a pass would go to now: whoever is nearest the way the stick points, or with the stick at rest whoever is best placed.
  // When it points, being open or near only decides between men in much the same direction.
  // In a set play it is the man who gets it next, unless he clearly points at somebody else. While he runs to his own place the stick says nothing about the pass
  best(c) {
    const G = this.G, i = G.controls.stick, m = hyp(i.x, i.z); let best = null, bs = -1e9;
    for (const q of G.team(c.team)) {
      if (q === c || q.ob) continue; const dx = q.x - c.x, dz = q.z - c.z, d = hyp(dx, dz) || 1; let s = G.spacing.openness(q) * .8 - Math.abs(d - 6) * .06 - G.spacing.laneRisk(c, q) * 1.6; if (G.lobs.open(c, q)) s += 1.5; if (G.coaching.target(c.team) === q) s += 1; const next = G.plays.next(c.team) === q;
      if (m > .25) s = s * .3 - 6 * Math.acos(clamp((dx * i.x + dz * i.z) / (d * m), -1, 1)) + (next ? G.plays.spot ? 20 : 3.6 : 0); else s += (next ? 5 : 0) + (G.dh(c) > G.dh(q) ? .4 : 0) - (G.halfcourt.front && q.z * G.dir(c.team) < 0 ? 9 : 0); if (s > bs) { bs = s; best = q; }
    } return best;
  }
  pass(p, q) {
    const G = this.G, b = G.ball;
    if (!q || b.own !== p || p.act || G.phase === 'inb' && G.inbounds.cur.p === p && !G.inbounds.cur.ready) return;
    p.sp = p.bk = p.hs = null;
    const d = hyp(q.x - p.x, q.z - p.z);
    p.act = { name: 'pass', t: 0, rate: 1, to: q, d, overlay: true, ...this.style(p, q, d) };
    if (b.st === 'hold' && b.lead) p.act.holdOffset = b.lead;
    b.st = 'pact';
    q.catchT = 1.2;
  }
  // --------------------------------------------------------------- how he throws it
  // What there is to go by, see animation/passes.js. d: metres to his man; risk: how likely somebody is in the way; press: whether one is right there; turn: how far he would have to turn;
  // rim: his man is under the basket; big: a forward or a center; iq: how well he passes
  situation(p, q, d) {
    const G = this.G, { G: { spacing } } = this, [near, e] = this.shadow(p, q); return { d, risk: spacing.laneRisk(p, q), press: near < 1.5 ? 1 : 0, who: e, turn: G.phase === 'inb' ? 0 : Math.abs(this.aside(p, q)), rim: G.out(q) < 3.5 ? 1 : 0, big: p.role > 2 ? 1 : 0, drib: G.ball.st === 'drib' ? 1 : 0, speed: hyp(p.vx, p.vz), iq: p.a.iq + (p.has.threader ? 6 : 0) };
  }
  // the opponent in front of him as he looks at q, and how far away that one is
  shadow(p, q) { const x = q.x - p.x, z = q.z - p.z, l = hyp(x, z) || 1; let near = 9, who = null; for (const e of this.G.p) if (e.team !== p.team && !e.off) { const dx = e.x - p.x, dz = e.z - p.z, d = hyp(dx, dz); if (d < near && (dx * x + dz * z) / (l * (d || 1)) > .45) { near = d; who = e; } } return [near, who]; }
  // how far q is to the left of where he is looking, in radians
  aside(p, q) { return wrap(Math.atan2(q.x - p.x, q.z - p.z) - p.yaw); }
  // kind, hand and side (1 for his left), when it goes and which way he faces for it. want: a kind to use whatever the moment is like
  style(p, q, d, want) {
    const { G } = this, s = this.situation(p, q, d), kind = want || this.pick || choosePass(s, G.rnd), D = PASSES[kind], a = this.aside(p, q), left = a > 0 ? 1 : -1, own = p.pl.left ? 1 : -1, open = s.who ? Math.sign(wrap(Math.atan2(s.who.x - p.x, s.who.z - p.z) - p.yaw - a)) <= 0 ? 1 : -1 : own;
    const side = D.way === 'dribble' ? s.drib ? Math.sign(p.sd) || own : own : D.way === 'clear' ? open : D.way === 'far' ? -left : D.way === 'near' ? left : own, to = D.aim ? left * clamp(Math.abs(a), ...D.aim) : 0; return { kind, side, hand: side > 0 ? 0 : 1, rel: D.rel, end: D.end, yaw: wrap(p.yaw + a - to) };
  }
  // To a man running at the rim it goes up as an alley-oop. back: only to the referee at free throws, who gives it to the shooter. It doesn't count as a pass and which nobody picks off
  release(p, a = p.act) { if (a.back) { this.toHands(p, a.to, a); this.G.p.forEach(e => this.G.ball.pass.tried.add(e.id)); return; } const q = a.to, up = this.G.lobs.open(p, q); this.thrown(p, q); if (up) this.G.lobs.throw(p, q); else this.toHands(p, q, a); }
  // Where he is running, a little to one side or too high or low if he isn't much of a passer. Off the floor it comes up as fast as a ball does.
  toHands(p, q, a) {
    const G = this.G, D = PASSES[a.kind] || PASSES.chest, real = G.ball, b = this.leaves(p, a), lead = real.lead || [0, 0, 0], sp = clamp(9.2 + a.d * .42, 9.5, 14.5) * D.pace; let T = a.d / sp; for (let i = 0; i < 3; i++) T = hyp(q.x + q.vx * T * .8 - b.x, q.z + q.vz * T * .8 - b.z) / sp; T = Math.max(.12, T); const lob = D.loop && G.spacing.laneRisk(p, q) > .55 && a.d > 5; if (lob) T *= 1.35;
    const off = a.back ? [0, 0] : this.wild(p, a.d), side = clamp(off[0], -.38, .38), l = hyp(q.x - b.x, q.z - b.z) || 1, ox = (q.z - b.z) / l * side, oz = -(q.x - b.x) / l * side, tx = clamp(q.x + q.vx * T * .8 + ox, -7.2, 7.2), tz = clamp(q.z + q.vz * T * .8 + oz, -13.9, 13.9); let y = clamp((lob ? 1.7 : D.loop ? 1.5 : 1.28) + off[1], .8, 1.95);
    b.vx = (tx - b.x) / T; b.vz = (tz - b.z) / T; if (D.floor) { const t = T * .58, u = T - t; b.vy = (CT.B - b.y + .5 * GRAVITY * t * t) / t; y = CT.B + (GRAVITY * t - b.vy) * UP * u - .5 * GRAVITY * u * u; } else b.vy = (y - b.y + .5 * GRAVITY * T * T) / T;
     real.st = 'pass'; real.own = null; real.pass = { off: [real.x + lead[0] - b.x, real.y + lead[1] - b.y, real.z + lead[2] - b.z], from: p, to: q, T, t: 0, tried: new Set(), y, ox, oz, floor: D.floor ? UP : 0, safe: D.safe, ready: !a.back && this.ready(q) }; Object.assign(real, b, { t: 0 }); real.last = p.team; real.w = 9; real.ax = [b.vz / sp, 0, -b.vx / sp]; q.catchT = T + .4;
  }
  // where the game counts it from: his hands, if he stood up straight. What is left over (pass.off) is only drawn, and goes as it flies
  leaves(p, a) { const { ball: b, throws } = this.G, D = PASSES[a.kind]; if (!D || a !== p.act) return { x: b.x, y: b.y, z: b.z }; const [l, u, f] = throws.path(p, a, true), c = Math.cos(p.yaw), s = Math.sin(p.yaw); return { x: p.x + c * l + s * f, y: u, z: p.z - s * l + c * f }; }
  // metres to the side and up or down that it is off
  wild(p, d) { const { G } = this, k = clamp((104 - p.a.iq) / 40, .15, 1) * (.55 + d * .045); return [(G.rnd() * 2 - 1) * .55 * k, (G.rnd() * 2 - 1) * .50 * k]; }
  // whether he will shoot it as soon as he has it, as far as he knows: standing in the open, near enough
  ready(q) { const { G } = this; return hyp(q.vx, q.vz) < 1.6 && G.spacing.openness(q) > 2 && G.out(q) < 8.6 && G.out(q) > 3 && G.phase !== 'inb'; }
  thrown(p, q) { const G = this.G; if (q.team === 0 && G.o.user) { G.ctrl = q; q.cool = 0; } this.last = { from: p, to: q, t: G.t }; G.emit('pass', { by: p.id }); }
}
