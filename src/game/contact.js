// Bodies: weight, collisions and the sway they cause.
import { clamp, hyp } from '../math.js';
const USUAL = 215; // pounds, what an ordinary player weighs
const FELT = 1.5, HARD = 3.2; // how fast somebody has to go into a man on his way to the basket for it to be more than a brush, and to knock one of them down, in m/s
export class Contact {
  constructor(G) { this.G = G; }
  // what it takes to move him. A man who stands there as a screen has his feet set for it
  mass(p) { return (p.pl.lb || USUAL) / USUAL * (this.G.picks.stands(p) ? 4.5 : 1); }
  // how hard he can push: his weight, less as he tires
  push(p) { return this.mass(p) * (1 - .18 * this.G.fatigue.tired(p)); }
  jolt(p, x, z, v) { const j = p.jt || (p.jt = { x: 0, z: 0, vx: 0, vz: 0, ax: 0, az: 0, px: p.vx, pz: p.vz }), l = hyp(x, z) || 1; j.vx += x / l * v; j.vz += z / l * v; }
  sway(p, dt) { const j = p.jt || (p.jt = { x: 0, z: 0, vx: 0, vz: 0, ax: 0, az: 0, px: p.vx, pz: p.vz }), k = 1 - Math.exp(-dt * 9), lim = v => clamp(v, -22, 22); j.ax += (lim((p.vx - j.px) / Math.max(dt, .001)) - j.ax) * k; j.az += (lim((p.vz - j.pz) / Math.max(dt, .001)) - j.az) * k; j.px = p.vx; j.pz = p.vz; const g = p.act && !p.act.overlay ? .3 : 1, tx = clamp(j.ax * .0095, -.15, .15) * g, tz = clamp(j.az * .0095, -.15, .15) * g, w = 12; j.vx += (w * w * (tx - j.x) - 2 * .5 * w * j.vx) * dt; j.vz += (w * w * (tz - j.z) - 2 * .5 * w * j.vz) * dt; j.x = clamp(j.x + j.vx * dt, -.42, .42); j.z = clamp(j.z + j.vz * dt, -.42, .42); p.hu = Math.max(0, (p.hu || 0) - dt); p.bt = Math.max(0, (p.bt || 0) - dt); p.set = !p.act && hyp(p.vx, p.vz) < .9 ? (p.set || 0) + dt : 0; p.sbT = p.act && p.act.name === 'shot' && !p.act.done ? p.sbT : Math.max(0, (p.sbT || 0) - dt); }
  // Did the man with the ball run over somebody who was standing there? Not right under the basket, where nobody can claim his ground
  charged(p, e) {
    const G = this.G, a = p.act, up = a && a.name === 'layup', b = G.ball; if (G.phase !== 'live' || b.own !== p || p.team === e.team || a && !a.overlay && (!up || a.done) || e.act || e.stun > 0 || e.set < .2 || p.chT > 0 || G.dh(e, p.team) < 1.25) return false;
    const x = e.x - p.x, z = e.z - p.z, l = hyp(x, z) || 1, vx = up ? a.lx || p.vx : p.vx, vz = up ? a.lz || p.vz : p.vz; if ((vx * x + vz * z) / l < 2.8) return false; p.chT = .6; if (G.rnd() > .45 + e.a.iq / 250) return false; this.jolt(e, x, z, 4.6); G.fouls.offensive(p, e); if (G.falls.start(e, x, z)) G.holds.duels.impact('charge', p, e, x / l, z / l, (vx * x + vz * z) / l); return true;
  }
  /* p is on his way up to the basket and goes into e, who is along (nx, nz) from him. a.body: { e, x, z, v, k }: whom he met first, which way that was, how fast, and who came off better: k is 1 if he goes right through
     him, 0 if it throws him off, and .5 if they are as strong as each other. The shot, the foul and what it does to both of them go by that */
  meet(p, e, nx, nz) {
    const { G } = this, a = p.act; if (a.done || a.body || e.off || G.falls.falling(e) || G.scramble.diving(e)) return; const v = ((a.lx ?? p.vx) - e.vx) * nx + ((a.lz ?? p.vz) - e.vz) * nz; if (v < FELT) return;
    const k = clamp(.5 + (this.push(p) - this.push(e)) * .9 + (p.a.fin - e.a.def) / 130, 0, 1), u = Math.min(5, v), low = a.dunk && k > .55 && v > HARD; a.body = { e, x: nx, z: nz, v, k }; G.holds.duels.impact('finish', p, e, nx, nz, v); this.jolt(p, -nx, -nz, u * (1.15 - .75 * k)); this.jolt(e, nx, nz, u * (.45 + .75 * k)); p.bt = e.bt = .55; e.reel = { t: 0, k: clamp(v / 4, .3, 1) * (.4 + .6 * k) };
    G.emit('bump', { v, x: p.x, z: p.z, men: [p.id, e.id], up: true }); if (low) G.falls.start(e, nx, nz); else if (k > .6 && v > 2.4 && !e.act && !G.mine(e)) e.stun = Math.max(e.stun, .18 + (k - .6) * .5);
  }
  // Bodies: heavier men give less ground, speed is shared out in the collision, and both of them feel it
  separate() { const G = this.G; if (G.o.solo) return; const P = G.p, o = G.ball.own, set = q => G.picks.stands(q), u = G.his; for (let i = 0; i < 10; i++) for (let j = i + 1; j < 10; j++) { const a = P[i], c = P[j]; if (a.off || c.off) continue; const dx = c.x - a.x, dz = c.z - a.z, d = hyp(dx, dz), la = a.act && a.act.name === 'layup', lc = c.act && c.act.name === 'layup', scr = a.team === c.team && (set(a) || set(c)), R = la || lc ? .50 : a.team === c.team && scr ? .54 : .64; if (d >= R || d < 1e-4) continue; if (G.officials.collision(a, c, dx / d, dz / d)) return; if (o && (a === o || c === o) && this.charged(o, a === o ? c : a)) return;
      const ma = this.mass(a), mc = this.mass(c), fa = (a.act && !a.act.overlay ? .25 : 1) / ma, fc = (c.act && !c.act.overlay ? .25 : 1) / mc, k = (R - d) / d, s = 1 / (fa + fc), nx = dx / d, nz = dz / d, sa = k * fa * s, sc = k * fc * s; a.x -= dx * sa; a.z -= dz * sa; c.x += dx * sc; c.z += dz * sc; for (const [q, w, g] of [[a, sa, -1], [c, sc, 1]]) if (q.act && q.act.name === 'layup' && !q.act.dunk && !q.act.done && (q.act.sh2 = (q.act.sh2 || 0) + w * d) < .34) { q.act.x += dx * w * g; q.act.z += dz * w * g; q.act.ex += dx * w * g; q.act.ez += dz * w * g; }
      if (a.team !== c.team) { if (la) this.meet(a, c, nx, nz); if (lc) this.meet(c, a, -nx, -nz); } if (a.team === c.team && !scr || a.post || c.post) continue; const rel = (a.vx - c.vx) * nx + (a.vz - c.vz) * nz; if (rel <= 0) continue; const e = a === o || c === o ? .58 : .42, J = rel * e / (1 / ma + 1 / mc); if (!(a.act && !a.act.overlay)) { a.vx -= nx * J / ma; a.vz -= nz * J / ma; } if (!(c.act && !c.act.overlay)) { c.vx += nx * J / mc; c.vz += nz * J / mc; }
      for (const [q, w] of [[a, c], [c, a]]) if (q.team !== w.team && set(w)) q.hu = Math.max(q.hu || 0, q === u ? .30 : .74 - q.a.def / 300);
      if (rel > 1.8 && !(a.bt > 0 || c.bt > 0)) { const v = Math.min(4.6, rel) * .85; this.jolt(a, -nx, -nz, v / ma); this.jolt(c, nx, nz, v / mc); a.bt = c.bt = .55; G.emit('bump', { v: rel, x: a.x, z: a.z, men: [a.id, c.id] }); G.scramble.clash(a, c, nx, nz, rel); if (rel > 3.6 && G.phase === 'live') { const q = ma < mc ? a : c; if (q !== u && !q.act && q !== o) q.stun = Math.max(q.stun, .16 + (rel - 3.6) * .08); } } } }
}
