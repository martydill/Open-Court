// Bodies: weight, collisions and the sway they cause.
import { clash } from './rebounding.js';
import { above } from './rim-contact.js';
import { clamp, hyp, sm } from '../math.js';
const USUAL = 215; // pounds, what an ordinary player weighs
const FELT = 1.5, HARD = 3.2; // how fast somebody has to go into a man on his way to the basket for it to be more than a brush, and to knock one of them down, in m/s
export class Contact {
  constructor(G) { this.G = G; }
  // what it takes to move him. A man who stands there as a screen has his feet set for it
  mass(p) { return (p.pl.lb || USUAL) / USUAL * (this.G.picks.stands(p) ? 4.5 : 1); }
  // how hard he can push: his weight, less as he tires
  push(p) { return this.mass(p) * (1 - .18 * this.G.fatigue.tired(p)); }
  jolt(p, x, z, v) { const j = p.jt || (p.jt = { x: 0, z: 0, vx: 0, vz: 0, ax: 0, az: 0, px: p.vx, pz: p.vz }), l = hyp(x, z) || 1; j.vx += x / l * v; j.vz += z / l * v; }
  sway(p, dt) {
    const hit = p.jt?.hit;
    if (hit && (this.G.phase !== 'live' || p.act || (hit.t += dt) >= .54)) p.jt.hit = null;
    const j = p.jt || (p.jt = { x: 0, z: 0, vx: 0, vz: 0, ax: 0, az: 0, px: p.vx, pz: p.vz }), k = 1 - Math.exp(-dt * 9), lim = v => clamp(v, -22, 22); j.ax += (lim((p.vx - j.px) / Math.max(dt, .001)) - j.ax) * k; j.az += (lim((p.vz - j.pz) / Math.max(dt, .001)) - j.az) * k; j.px = p.vx; j.pz = p.vz; const g = p.act && !p.act.overlay ? .3 : 1, tx = clamp(j.ax * .0095, -.15, .15) * g, tz = clamp(j.az * .0095, -.15, .15) * g, w = 12; j.vx += (w * w * (tx - j.x) - 2 * .5 * w * j.vx) * dt; j.vz += (w * w * (tz - j.z) - 2 * .5 * w * j.vz) * dt; j.x = clamp(j.x + j.vx * dt, -.42, .42); j.z = clamp(j.z + j.vz * dt, -.42, .42); p.hu = Math.max(0, (p.hu || 0) - dt); p.bt = Math.max(0, (p.bt || 0) - dt); p.set = !p.act && hyp(p.vx, p.vz) < .9 ? (p.set || 0) + dt : 0; p.sbT = p.act && p.act.name === 'shot' && !p.act.done ? p.sbT : Math.max(0, (p.sbT || 0) - dt); }
  // Did the man with the ball run over somebody who was standing there? Not right under the basket, where nobody can claim his ground
  charged(p, e) {
    const G = this.G, a = p.act, up = a && a.name === 'layup', b = G.ball; if (G.phase !== 'live' || b.own !== p || p.team === e.team || a && !a.overlay && (!up || a.done) || e.act || e.stun > 0 || e.set < .2 || p.chT > 0 || G.dh(e, p.team) < 1.25) return false;
    const x = e.x - p.x, z = e.z - p.z, l = hyp(x, z) || 1, vx = up ? a.lx || p.vx : p.vx, vz = up ? a.lz || p.vz : p.vz; if ((vx * x + vz * z) / l < 2.8) return false; p.chT = .6; if (G.rnd() > .45 + e.a.iq / 250) return false; this.jolt(e, x, z, 4.6); G.fouls.offensive(p, e); if (G.falls.start(e, x, z)) G.holds.duels.impact('charge', p, e, x / l, z / l, (vx * x + vz * z) / l); return true;
  }
  // On a finish, remember the first defender, the normal speed and how
  // much the shooter won (k = .5 for a tie). The signed sideways fraction
  // turns the shooter in the air without changing the make or foul rolls.
  meet(p, e, nx, nz) {
    const { G } = this, a = p.act;
    if (a.done || a.body || e.off || G.falls.falling(e) || G.scramble.diving(e)) return;
    const dx = (a.lx ?? p.vx) - e.vx, dz = (a.lz ?? p.vz) - e.vz;
    const v = dx * nx + dz * nz, across = dx * nz - dz * nx;
    if (v < FELT) return;
    const k = clamp(.5 + (this.push(p) - this.push(e)) * .9 + (p.a.fin - e.a.def) / 130, 0, 1);
    const u = Math.min(5, v), low = a.dunk && k > .55 && v > HARD;
    a.body = { e, x: nx, z: nz, v, k, turn: across / hyp(v, across) };
    G.holds.duels.impact('finish', p, e, nx, nz, v); this.jolt(p, -nx, -nz, u * (1.15 - .75 * k)); this.jolt(e, nx, nz, u * (.45 + .75 * k)); p.bt = e.bt = .55; e.reel = { t: 0, k: clamp(v / 4, .3, 1) * (.4 + .6 * k) };
    G.emit('bump', { v, x: p.x, z: p.z, men: [p.id, e.id], up: true }); if (low) G.falls.start(e, nx, nz); else if (k > .6 && v > 2.4 && !e.act && !G.mine(e)) e.stun = Math.max(e.stun, .18 + (k - .6) * .5);
  }
  // How much support the floor provides along the line to the opponent.
  // A defender needs to square up. On a rebound he needs inside position
  // and his back to the challenger. Neither advantage survives a jump.
  brace(p, e, nx, nz) {
    const { G } = this, b = G.ball;
    if (G.phase !== 'live' || p.team === e.team || p.act || e.act || p.post || e.post ||
        p.stun > 0 || !(p.set > .1) || G.picks.stands(p)) return 0;
    const face = nx * Math.sin(p.yaw) + nz * Math.cos(p.yaw);
    let leverage;
    if (b.own === e && b.st === 'drib') {
      leverage = sm(.25, .9, face) * p.a.def;
    } else if (b.st === 'free' && b.shot && !b.shot.done && !b.shot.scored && b.y > 1.9) {
      const t = b.shot.team, d = G.dh(p, t);
      if (d > 5.5 || d >= G.dh(e, t)) return 0;
      leverage = sm(.25, .9, -face) * p.a.reb;
    } else return 0;
    return sm(.1, .32, p.set) * leverage / 100 * (1 - .35 * G.fatigue.tired(p));
  }
  // Take a hit at the shoulder. Keep its direction in court space even
  // when the player turns between impact and the recovery step.
  bump(p, e, nx, nz, drive, slide, change, support) {
    const { G } = this;
    if (p.act || p.team === e.team || G.phase !== 'live' || G.picks.stands(p)) return;
    const side = nx * Math.cos(p.yaw) - nz * Math.sin(p.yaw);
    const back = -nx * Math.sin(p.yaw) - nz * Math.cos(p.yaw);
    const force = sm(.28, 2.1, change) * (1 - .4 * support);
    p.jt.hit = { t: 0, nx, nz, side: Math.sign(side || slide) || 1, force, slide: clamp(slide / 4, -1, 1) };
    // A much heavier driver can sit a backpedalling defender down. A set
    // defender is covered by the charge rule above and keeps his footing.
    if (G.ball.own === e && G.ball.st === 'drib' && !e.act && !p.ob && p.set < .1 &&
        back > .55 && drive > 4 && change > 2 && e.pl.lb > p.pl.lb * 1.18) {
      G.falls.start(p, nx, nz, 'seat');
    }
  }
  // A braced player yields less of the overlap. Surface friction opposes
  // relative sliding with equal and opposite impulses, never enough to
  // reverse it or to drag a player along after the two start separating.
  collide(a, c, nx, nz, ma, mc, ba, bc) {
    const G = this.G, o = G.ball.own, dx = a.vx - c.vx, dz = a.vz - c.vz;
    const rel = dx * nx + dz * nz;
    if (rel <= 0) return;
    if (a.team !== c.team && G.phase === 'live' && G.ball.st === 'free' && G.ball.shot?.hit) {
      clash(a, c, nx, nz, rel, ma, mc);
    }
    const drive = rel > 5 ? (o === a ? a.vx * nx + a.vz * nz : -c.vx * nx - c.vz * nz) : 0;
    const slide = dx * nz - dz * nx, base = Math.max(ba, bc);
    const e = a === o || c === o ? .58 : .42;
    const mass = 1 / ma + 1 / mc, normal = rel * (e + .22 * base) / mass;
    const drag = base * clamp(.26 * slide / mass, -.32 * normal, .32 * normal);
    const x = nx * normal + nz * drag, z = nz * normal - nx * drag;
    if (!a.act || a.act.overlay) { a.vx -= x / ma; a.vz -= z / ma; }
    if (!c.act || c.act.overlay) { c.vx += x / mc; c.vz += z / mc; }
    for (const [q, w] of [[a, c], [c, a]]) if (q.team !== w.team && G.picks.stands(w)) q.hu = Math.max(q.hu || 0, q === G.his ? .30 : .74 - q.a.def / 300);
    if (rel <= 1.8 || a.bt > 0 || c.bt > 0) return;
    const v = Math.min(4.6, rel) * .85;
    this.jolt(a, -nx, -nz, v / ma * (1 - .35 * ba));
    this.jolt(c, nx, nz, v / mc * (1 - .35 * bc));
    a.bt = c.bt = .55;
    G.emit('bump', { v: rel, x: a.x, z: a.z, men: [a.id, c.id] });
    G.scramble.clash(a, c, nx, nz, rel);
    this.bump(a, c, -nx, -nz, drive, slide, normal / ma, ba);
    this.bump(c, a, nx, nz, drive, slide, normal / mc, bc);
    if (rel > 3.6 && G.phase === 'live') {
      const q = ma < mc ? a : c;
      if (q !== G.his && !q.act && q !== o) q.stun = Math.max(q.stun, .16 + (rel - 3.6) * .08);
    }
  }
  // Bodies: heavier men give less ground, speed is shared out in the collision, and both of them feel it
  separate() {
    const G = this.G;
    if (G.o.solo) return;
    const P = G.p, o = G.ball.own;
    for (let i = 0; i < 10; i++) for (let j = i + 1; j < 10; j++) {
      const a = P[i], c = P[j];
      if (a.off || c.off) continue;
      const dx = c.x - a.x, dz = c.z - a.z, d = hyp(dx, dz);
      const la = a.act?.name === 'layup', lc = c.act?.name === 'layup';
      const scr = a.team === c.team && (G.picks.stands(a) || G.picks.stands(c));
      const R = la || lc ? .50 : scr ? .54 : .64;
      if (d >= R || d < 1e-4) continue;
      // A planted screen or a body on the floor can be below a jumper.
      // Separating their centres here would shove him off the ring.
      if (above(a, c) || above(c, a)) continue;
      const nx = dx / d, nz = dz / d;
      if (G.officials.collision(a, c, nx, nz)) return;
      if (o && (a === o || c === o) && this.charged(o, a === o ? c : a)) return;
      const ma = this.mass(a), mc = this.mass(c);
      const ba = this.brace(a, c, nx, nz), bc = this.brace(c, a, -nx, -nz);
      const fa = (a.act && !a.act.overlay ? .25 : 1) / ma / (1 + ba);
      const fc = (c.act && !c.act.overlay ? .25 : 1) / mc / (1 + bc);
      const k = (R - d) / d, s = 1 / (fa + fc), sa = k * fa * s, sc = k * fc * s;
      a.x -= dx * sa; a.z -= dz * sa; c.x += dx * sc; c.z += dz * sc;
      for (const [q, w, g] of [[a, sa, -1], [c, sc, 1]]) {
        const act = q.act;
        if (act?.name !== 'layup' || act.dunk || act.done) continue;
        act.sh2 = (act.sh2 || 0) + w * d;
        if (act.sh2 >= .34) continue;
        act.x += dx * w * g; act.z += dz * w * g;
        act.ex += dx * w * g; act.ez += dz * w * g;
      }
      if (a.team !== c.team) {
        if (la) this.meet(a, c, nx, nz);
        if (lc) this.meet(c, a, -nx, -nz);
      }
      if (a.team === c.team && !scr || a.post || c.post) continue;
      this.collide(a, c, nx, nz, ma, mc, ba, bc);
    }
  }
}
