// Post play: back to the basket near the hoop, leaning on the man behind him, and what comes out of it.
import { clamp, sm, hyp, wrap } from '../math.js';
import { MOVES } from '../animation/moves.js';
const FAR = 6.4, NEAR = 1.15; // how far from the hoop it can start, in metres, and how close it ends
const SHOVE = .85, BLADE = .45; // seconds from one shove to the next; how far short of square his back is, so that he sees the floor
export class Post {
  // seal: a teammate asking for the ball near the hoop { by, side, t, set }. trap: who has left his own man to help on the one posting up { h, by }
  constructor(G) { this.G = G; this.seal = null; this.trap = null; }
  // his weight, and what is left in his legs
  push(p) { return this.G.contact.push(p); }
  // how much better off he is than the man on him, about -.5 to .5
  edge(p, e = this.G.guard(p)) { return (p.a.fin - e.a.def) / 100 + (this.push(p) - this.push(e)) * .7 + (p.role > 2 ? .10 : -.12); }
  // toward the hoop, and to the left of that
  axes(p) { const { G } = this, d = G.dh(p) || 1, x = -p.x / d, z = (G.hoop(p.team) - p.z) / d; return [x, z, z, -x]; }
  // who is on his back: the nearest man between him and the hoop
  behind(p, r = 1.15) { const { G } = this, [x, z] = this.axes(p); let who = null, near = r; for (const e of G.p) { if (e.team === p.team || e.off) continue; const a = e.x - p.x, b = e.z - p.z, d = hyp(a, b); if (d < near && a * x + b * z > .25 * d) { near = d; who = e; } } return who; }
  // --------------------------------------------------------------- in and out of it
  can(p) { const { G } = this, d = G.dh(p); return !p.post && G.phase === 'live' && G.moves.free(p) && d > NEAR + .3 && d < FAR && G.out(p) > .3 && (!!G.o.solo || G.acting.nearest(p)[0] < 2.4); }
  start(p) {
    const { G } = this; if (!this.can(p)) return false; G.moves.putDown(p); if (G.picks.cur && G.picks.cur.h === p) G.picks.clear(); p.drv = 0; p.cut = null; const e = this.behind(p, 2.4), [, , lx, lz] = this.axes(p); if (e) { const l = (e.x - p.x) * lx + (e.z - p.z) * lz; if (Math.abs(l) > .25) G.moves.into(p, l > 0 ? 1 : -1); } // with his back turned, his left is the other way round: the ball goes on the side away from his man
    p.post = { t: 0, shove: 0, top: 0, run: G.controls.stick.sprint, wait: 1.2 + G.rnd() * 1.6, think: .3 }; this.trap = null; G.emit('squeak', { x: p.x, z: p.z }); return true;
  }
  end(p) { p.post = null; this.trap = null; p.posted = this.G.t; }
  step(dt) {
    const { G } = this, b = G.ball, h = b.own; for (const p of G.p) if (p.post && (h !== p || p.act || p.off || p.stun > 0 || G.phase !== 'live' || G.dh(p) > FAR + .8 || G.out(p) < 0)) this.end(p);
    const S = this.seal; if (!S) return; S.t += dt; if (h === S.by) { this.seal = null; if (!G.mine(h)) this.start(h); return; } const at = b.st === 'pass' && b.pass.to === S.by; if (G.phase !== 'live' || S.by.off || S.by.act || S.t > 5 && !at || !at && (!h || h.team !== S.by.team || h.act && h.act.name !== 'pass' || h.drv > 0)) this.seal = null;
  }
  // --------------------------------------------------------------- backing him down
  // w is where he wants to go. The heavier man moves the lighter one, a shove at a time. Sprinting gets him out of it
  back(p, w, dt) {
    const { G } = this, q = p.post, [x, z, lx, lz] = this.axes(p), f = w.x * x + w.z * z, l = w.x * lx + w.z * lz, e = this.behind(p), d = G.dh(p); if (G.mine(p)) { const run = G.controls.stick.sprint; if (run && !q.run) { this.end(p); return w; } q.run = run; }
    q.t += dt; let v = f > 0 ? 1.7 : 1.9; if (e && f > .3) { G.fatigue.spend(p, dt * .08); G.fatigue.spend(e, dt * .08); q.shove += dt / SHOVE; if (q.shove >= 1) { q.shove = 0; this.shove(p, e, x, z); } v = clamp(.85 + (this.push(p) - this.push(e)) * 2, .2, 1.7) * (.45 + 1.1 * Math.sin(Math.PI * q.shove)); } else q.shove = .5;
    if (d < NEAR && f > 0) v = 0; const a = f * v, b = l * 1.6, m = hyp(a, b), yaw = Math.atan2(x, z) + p.sd * (Math.PI - BLADE); q.top = m; return { x: m ? (x * a + lx * b) / m : 0, z: m ? (z * a + lz * b) / m : 0, sprint: false, face: [p.x + Math.sin(yaw) * 5, p.z + Math.cos(yaw) * 5] };
  }
  shove(p, e, x, z) { const { G } = this; G.fatigue.spend(p, .025); G.fatigue.spend(e, .025); G.contact.jolt(e, x, z, 1.5 * clamp(this.push(p) / this.push(e), .5, 1.6)); G.contact.jolt(p, x, z, .9); G.emit('bump', { v: 1.9, x: p.x, z: p.z }); }
  // --------------------------------------------------------------- the drop step
  // One long step past him and half a turn to face the hoop. side: 1 to go by on the left of the way to the hoop, -1 on the right
  drop(p, side) {
    const { G } = this, m = MOVES.drop; if (!p.post || !G.moves.free(p)) return; const e = this.behind(p, 1.6), [x, z, lx, lz] = this.axes(p); this.end(p); G.fatigue.spend(p, m.cost);
    if (e && !e.act) { const off = ((e.x - p.x) * lx + (e.z - p.z) * lz) * -side, k = m.bite[1] * p.a.fin / e.a.def * (1.32 - e.a.iq / 235) * (1 + clamp(off, -.4, .4)) * (G.mine(e) ? .6 : 1); if (G.rnd() < k) e.stun = Math.max(e.stun, m.bite[2] + G.rnd() * (m.bite[3] - m.bite[2])); }
    const ux = x * .62 + lx * side * .78, uz = z * .62 + lz * side * .78, by = wrap(Math.atan2(lx * side, lz * side) - p.yaw), to = by + wrap(Math.atan2(x, z) - p.yaw - by); p.sp = { t: 0, d: m.d, g: Math.sign(by) || 1, y0: p.yaw, a: p.sd, half: to, x: ux, z: uz }; p.vx = ux * m.kick; p.vz = uz * m.kick; p.burst = .7; G.emit('squeak', { x: p.x, z: p.z });
  }
  // the way he goes during the step: round his man, then at the hoop
  round(p) { const q = p.sp, [x, z] = this.axes(p), k = sm(.25, .65, q.t / q.d), a = q.x * (1 - k) + x * k, b = q.z * (1 - k) + z * k, l = hyp(a, b) || 1; return { x: a / l, z: b / l, face: null, sprint: true }; }
  // the side with more room: away from the way his man is leaning
  room(p) { const { G } = this, e = this.behind(p, 1.6), [, , lx, lz] = this.axes(p), l = e ? (e.x - p.x) * lx + (e.z - p.z) * lz : 0; return Math.abs(l) > .06 ? -Math.sign(l) : G.rnd() < .5 ? 1 : -1; }
  // the user's: where the stick points, if it points to a side
  dropTo(p) { const i = this.G.controls.stick, m = hyp(i.x, i.z), [, , lx, lz] = this.axes(p), l = m > .3 ? (i.x * lx + i.z * lz) / m : 0; this.drop(p, Math.abs(l) > .35 ? Math.sign(l) : this.room(p)); }
  // --------------------------------------------------------------- the computer with the ball
  // is it worth turning his back? Asked each time he thinks
  wants(p, plan) { const { G } = this; if (plan.hurry || plan.keep || plan.wait || G.tactics.left < 6 || G.tactics.left > 19.5 || !this.can(p) || G.spacing.lane(p) > .5 || !this.behind(p, 1.9)) return false; return G.rnd() < clamp(this.edge(p) * 1.1 * (1 + .8 * p.leans.post), 0, .5); }
  play(p, dt, op, plan) {
    const { G } = this, q = p.post, d = G.dh(p), [x, z] = this.axes(p), on = { x, z, sprint: false, face: null }; if ((q.think -= dt) > 0) return on; q.think = .16; const shoot = () => { G.shooting.shoot(p); return null; }, left = G.tactics.left;
    if (d < 1.5 || d < 2.6 && G.spacing.lane(p) > .5 || left < 1.6 || p.lane > 2) return shoot(); const [mate, mv] = G.offense.bestMate(p, plan), two = G.team(1 - p.team).filter(e => hyp(e.x - p.x, e.z - p.z) < 1.8).length > 1; if (mate && G.spacing.laneRisk(p, mate) < .45 && mv > (two ? .85 : 1.25) && G.rnd() < p.a.iq / (two ? 110 : 260)) { G.passing.pass(p, mate); return null; }
    if (q.t < q.wait && left > 3) return on; const go = d < 4.4 && G.rnd() < .34 + .3 * this.edge(p); if (go) { this.drop(p, this.room(p)); p.drv = 1.2; return on; }
    if (d < 4.2 || p.a.mid > 70 && d < 5.6) { G.shooting.shoot(p); if (left > 4 && p.act && p.act.name === 'shot' && G.rnd() < .2 * p.a.iq / 75) G.fakes.start(p); return null; } if (q.t > q.wait + 1.8 || left < 4) { this.end(p); if (mate && left > 2) { G.passing.pass(p, mate); return null; } return shoot(); } return on;
  }
  // --------------------------------------------------------------- asking for the ball down there
  // h has the ball out front: is there somebody worth throwing it in to?
  look(h) {
    const { G } = this; if (this.seal || G.picks.cur || G.coaching.target(h.team) || G.plays.on(h.team)) return; const l = G.team(h.team).filter(q => q !== h && !q.act && !q.off && !q.cut && q.role > 1 && G.out(q) < 9 && !G.mine(q)).map(q => [q, this.edge(q) + .12 * q.leans.post]).sort((a, b) => b[1] - a[1])[0];
    if (l && G.rnd() < clamp(l[1] * .4, 0, .15)) { const by = l[0], s = by.x * G.dir(by.team); this.seal = { by, side: Math.abs(s) > .8 ? Math.sign(s) : G.rnd() < .5 ? 1 : -1, t: 0, set: false }; }
  }
  // to the block, then he holds his man off and shows a hand
  spot(p) { const { G } = this, S = this.seal, d = G.dir(p.team), x = S.side * 2.75 * d, z = G.hoop(p.team) - d * 2.4, f = hyp(x - p.x, z - p.z); if (!S.set && f < .6) { S.set = true; G.acting.begin(p, 'call', 1.6); } return G.ai.go(p, x, z, { sprint: f > 2.5, slow: .8, stop: .2, face: f < 2 ? [G.ball.x, G.ball.z] : null }); }
  // Nobody in the way of a pass from h to q. The man on q's back is no trouble as long as he stays there. but: somebody who doesn't count
  clear(h, q, but) { const { G } = this, x = h.x - q.x, z = h.z - q.z, l = hyp(x, z) || 1; return G.team(1 - q.team).every(e => { if (e === but) return true; const a = e.x - q.x, b = e.z - q.z, k = (a * x + b * z) / l; return k < .3 || k > l - .3 || Math.abs(a * z - b * x) / l > .55 + .25 * k / l; }); }
  // the pass in, once he is there and nobody is in front of him
  feed(h) { const { G } = this, S = this.seal; if (!S || !S.set || S.by.team !== h.team || h.drv > 0 || h.holdT < .3 || !this.clear(h, S.by)) return false; G.passing.pass(h, S.by); return true; }
  // --------------------------------------------------------------- help
  // the man who leaves his own to double him, if anybody does. Decided once, when he has been at it for a while, and likelier when they have seen the play for him before
  helper(h) {
    const { G } = this, q = h.post; if (!q) return null; if (this.trap && this.trap.h === h) return this.trap.by; if (q.t < .8 || G.dh(h) > 4.5) return null;
    const t = 1 - h.team, e = G.guard(h), l = G.team(t).filter(p => p !== e && !p.off && !G.mine(p)).sort((a, b) => hyp(a.x - h.x, a.z - h.z) - hyp(b.x - h.x, b.z - h.z)); this.trap = { h, by: G.rnd() < clamp(.12 + this.edge(h, e) * .8 + G.plays.again(h.team, 'post') * .14, 0, .75) ? l[0] : null }; return this.trap.by;
  }
}
// The arm of a hook shot, measured from the shoulder: [time, how far round the arm is in degrees from straight out to his side, with 90 straight up,
// how far out the wrist is in arm's lengths, and how far in front of him in metres]
const SWEEP = [[0, -62, .55, .34], [.20, -62, .56, .32], [.36, -28, .76, .18], [.50, 34, .93, .07], [.636, 82, 1, .01], [.78, 116, .98, 0], [1.0, 106, .84, .08], [1.3, 70, .6, .2]];
export const sweep = curve => t => [curve(SWEEP, t, 1) * Math.PI / 180, curve(SWEEP, t, 2), curve(SWEEP, t, 3)];
export const guardArm = t => sm(-.10, .06, t); // the other arm leaves the ball, which goes out to where that arm could only follow it through him, and keeps his man off
