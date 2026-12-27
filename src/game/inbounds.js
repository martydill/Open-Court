// Throw-ins, from a dead ball or after a made basket.
import { clamp, mix, hyp, wrap } from '../math.js';
import { CT, SPOTS } from './court.js';
import { tr } from '../i18n.js';
const SET = 3.4; // seconds a set play has before he looks for anybody who is free
export class Inbounds {
  // cur: the throw-in going on. p throws it, from x, z on the baseline or sideline (k); ready once he stands there.
  constructor(G) { this.G = G; this.cur = null; }
  // the user asks for the ball, for himself or for one teammate
  callFor(q) { const I = this.cur; if (this.G.phase !== 'inb' || !I || I.p.team !== 0 || q && (q.team !== 0 || q === I.p)) return false; I.call = true; I.to = q; return true; }
  spot(x, z) { // nearest place outside the lines to throw the ball in from
    const sx = x < 0 ? -1 : 1, sz = z < 0 ? -1 : 1; return CT.Z - Math.abs(z) < CT.X - Math.abs(x) ? { k: 'base', x: sx * clamp(Math.abs(x), 2.3, 6.2), z: sz * (CT.Z + .62) } : { k: 'side', x: sx * (CT.X + .6), z: clamp(z, -12.2, 12.2) }; }
  target(p) { // where teammates go to get open
    const G = this.G, I = this.cur, t = p.team, d = G.dir(t), l = G.team(t).filter(q => q !== I.p), n = l.indexOf(p), sx = Math.sign(I.x), wig = I.ready ? Math.sin(I.t * 2.3 + n * 2) * 1.25 : 0; let x, z;
    if (I.k === 'base') { const back = I.z * d < 0, e = -Math.sign(I.z); if (n === 0) { x = -I.x * .35 + wig; z = I.z + e * (back ? 5 : 6.4); } else if (n === 1) { x = -sx * 4.6 + wig * .5; z = I.z + e * (back ? 8.5 : 4.6); } } else if (n === 0) { x = sx * 3.3; z = I.z - d * 2.6 + wig; } else if (n === 1) { x = sx * .6 + wig * .6; z = I.z + d * 1.6; }
    if (x == null) { x = SPOTS[p.role][0] * d; z = G.hoop(t) - d * SPOTS[p.role][1]; if (hyp(x - I.x, z - I.z) < 2.4) x = -x; } return [clamp(x, -7, 7), clamp(z, -13.4, 13.4)]; }
  // the small forward throws it in, unless the play is for him or he is the one man the user plays
  thrower(t) { const { G } = this, star = G.coaching.named(t), off = p => p === star || G.o.lock && G.mine(p); return [2, 1, 3].map(r => G.p[t * 5 + r]).find(p => !off(p)); }
  setup(t, s, sc) { // cut to a dead-ball throw-in
    const G = this.G, star = G.coaching.named(t); G.plain(); const ib = this.thrower(t), hz = G.hoop(t); for (const p of G.p) { p.halt(); if (G.o.fat) p.breathe(.14); } const keep = G.ctrl; G.ball.shot = null; G.give(ib, 'hold'); G.ctrl = keep; G.poss = t; G.sc = sc || 24; G.phase = 'inb'; this.cur = { p: ib, x: s.x, z: s.z, k: s.k, t: 0, ready: true, w: 0 }; ib.x = s.x; ib.z = s.z; ib.ob = true;
    const play = G.plays.throwIn(t, s, ib) && G.plays.cur; for (const p of G.team(t)) if (p !== ib) [p.x, p.z] = play ? this.lined(play, p) : this.target(p); for (const p of G.team(1 - t)) { const m = G.man(p); if (m === ib) { p.x = s.x - (s.k === 'side' ? Math.sign(s.x) * 1.9 : 0); p.z = s.z - (s.k === 'base' ? Math.sign(s.z) * 1.9 : 0); } else { p.x = m.x * .78; p.z = mix(m.z, hz, .2); } p.yaw = Math.atan2(m.x - p.x, m.z - p.z); } for (const p of G.team(t)) p.yaw = p === ib ? this.yaw() : Math.atan2(ib.x - p.x, ib.z - p.z); if (t === 0 && (star || play)) G.ctrl = star || play.men.s && play.men.s !== ib && play.men.s || G.ctrl; if (G.ctrl === ib) G.ctrl = G.p[0]; }
  // where he waits for a set play to begin
  lined(P, p) { const { G } = this, d = G.dir(p.team), [x, o] = P.place[G.plays.part(p)]; return [x * d, G.hoop(p.team) - o * d]; }
  yaw() { const I = this.cur; return I.k === 'base' ? Math.atan2(-I.x * .12, -Math.sign(I.z)) : Math.atan2(-Math.sign(I.x), 0); }
  start(p) { // after a made basket: carry the ball out behind the baseline
    const G = this.G; G.phase = 'inb'; G.pt = 0; this.cur = { p, x: (p.x < 0 ? -1 : 1) * 2.3, z: Math.sign(G.ball.z || 1) * (CT.Z + .62), k: 'base', t: 0, ready: false, w: 0 }; p.ob = true; if (G.ctrl === p) G.ctrl = G.p[p.role ? 0 : 1]; }
  step(p, dt) {
    const G = this.G, I = this.cur, dx = I.x - p.x, dz = I.z - p.z, d = hyp(dx, dz); I.w += dt; if (!I.ready) { const v = Math.min(3.9, d * 5 + .5), k = Math.min(1, dt * 9); p.vx += (dx / (d || 1) * v - p.vx) * k; p.vz += (dz / (d || 1) * v - p.vz) * k; p.x += p.vx * dt; p.z += p.vz * dt; const y = d > .7 ? Math.atan2(p.vx, p.vz) : this.yaw(); p.yaw = wrap(p.yaw + clamp(wrap(y - p.yaw), -9 * dt, 9 * dt)); if (d < .14 || I.w > 4) { if (d > .5) { p.x = I.x; p.z = I.z; } I.ready = true; I.t = 0; } return; }
    p.vx *= .8; p.vz *= .8; if (p.act) return; p.yaw = wrap(p.yaw + clamp(wrap(this.yaw() - p.yaw), -9 * dt, 9 * dt)); if (G.ball.own !== p) return; I.t += dt; const user = p.team === 0 && !!G.his && (!G.o.lock || I.call), set = I.t < SET && !!G.plays.running(p.team), to = set && !I.call && G.plays.thrown(p); // a man among computer players only gets it for sure if he asks
    const q0 = I.to || G.ctrl; if (to) G.passing.pass(p, to); else if (set && !(user && I.call)) return; else if (user && q0 !== p && (I.call || I.t > 2 && I.t < 3.6 && G.spacing.openness(q0) > 1.4 && G.spacing.laneRisk(p, q0) < .4)) G.passing.pass(p, q0); else if ((!user || I.t > 3.6) && I.t > .5 && (I.n = (I.n || 0) - dt) <= 0) { I.n = .18; let b = null, bs = -9; for (const q of G.team(p.team)) { if (q === p) continue; const s = Math.min(3, G.spacing.openness(q)) * .8 - G.spacing.laneRisk(p, q) * 2.2 - Math.abs(hyp(q.x - p.x, q.z - p.z) - 5) * .09 + (q.role < 2 ? .5 : 0) + (G.coaching.target(p.team) === q ? .9 : 0); if (s > bs) { bs = s; b = q; } } if (bs > 1.0 || I.t > 3) G.passing.pass(p, b); }
    if (I.t > 5 && !p.act) { G.log.write(p.team, tr('5 second violation')); G.dead(tr('5 second violation'), 1 - p.team); } }
}
