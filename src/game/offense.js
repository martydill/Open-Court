// Decisions with the ball, and spacing and cuts without it.
import { clamp, hyp } from '../math.js';
import { SPOTS, ALT } from './court.js';
export class Offense {
  constructor(G) { this.G = G; }
  // points a shot from here is worth to this team's style
  val(p, x, z) { const G = this.G; return G.is3(x, z, p.team) ? 3 * (1 + .13 * G.C[p.team][1]) : 2 * (1 - .05 * G.C[p.team][1]); }
  // --------------------------------------------------------------- without the ball
  offBall(p, dt) {
    const G = this.G, I = G.inbounds.cur; if (G.picks.cur && G.picks.cur.by === p && G.phase === 'live') return G.picks.screener(p);
    if (G.phase === 'inb' && I && I.p.team === p.team && I.p !== p) { const [x, z] = G.inbounds.target(p), f = hyp(x - p.x, z - p.z); return G.ai.go(p, x, z, { sprint: f > 4, slow: .8, stop: .15, face: f < 3 ? [G.ball.x, G.ball.z] : null }); }
    const h = G.ball.own || (G.ball.pass && G.ball.pass.to) || p, spot = this.spotFor(p, h); return this.cut(p, dt, h, spot) || this.standAt(p, spot);
  }
  // his place on the floor, as metres across and out from the hoop. He gives room to h, who has the ball.
  spotFor(p, h) { const G = this.G, hx = h.x * G.dir(p.team), ho = G.out(h, p.team), s = SPOTS[p.role]; if (h === p) return s; if (p.role === 0 && ho < 5) return [clamp(-hx * .5, -3.5, 3.5), 8.1]; return hyp(s[0] - hx, s[1] - ho) < 3.0 ? ALT[p.role] : s; }
  // now and then he runs to the basket and out the other side
  cut(p, dt, h, spot) {
    const G = this.G, t = p.team, d = G.dir(t); if (p.cut) { const c = p.cut; c.t += dt; const [x, o] = c.path[c.i]; if (hyp(p.x - x * d, G.out(p) - o) < .8) c.i++; if (c.i < c.path.length && c.t <= 4.2) return G.ai.go(p, c.path[c.i][0] * d, G.hoop(t) - d * c.path[c.i][1], { sprint: true, slow: .4 }); p.cut = null; p.cutT = (3.5 + G.rnd() * 6) * (1.6 - p.a.iq / 125); return null; }
    if (G.out(h, t) < 11.5 && G.out(p) < 9.5 && (p.cutT -= dt) < 0 && !G.mine(p)) { const busy = G.team(t).some(q => q !== p && q.cut); if (!busy && p.role !== 4) { const s = p.x * d > 0 ? 1 : -1; p.cut = { t: 0, i: 0, path: G.rnd() < .65 ? [[s * 1.0, 1.2], [-s * 5.6, 1.0]] : [[s * 3.2, 5.2], spot] }; } else p.cutT = 1.5; } return null;
  }
  standAt(p, [sx, so]) { const G = this.G, d = G.dir(p.team), tx = (sx + Math.sin(G.t * .7 + p.id) * .5) * d, tz = G.hoop(p.team) - d * (so + Math.cos(G.t * .55 + p.id * 2) * .4), far = hyp(tx - p.x, tz - p.z); return G.ai.go(p, tx, tz, { sprint: far > 5.5, slow: 1.8, stop: .35, face: far < 2.6 ? [G.ball.x, G.ball.z] : null }); }
  // --------------------------------------------------------------- with the ball
  handler(p, dt) {
    const G = this.G, b = G.ball, t = p.team, d = G.dir(t), hz = G.hoop(t), o = G.out(p), op = G.spacing.openness(p); p.holdT = (p.holdT || 0) + dt; if (G.phase === 'made') G.phase = 'live';
    p.think = (p.think || 0) - dt; if (b.st === 'hold' && p.holdT > .22 && G.phase === 'live') { b.st = 'drib'; p.drp = 0; } if (o > 13 && this.outlet(p)) return null;
    if (o > 10.5) return G.ai.go(p, clamp(p.x * .7, -3, 3), hz - d * 8.6, { sprint: op > 2 && o > 13 || G.C[t][0] > .3 && o > 11.5 && p.en > .3, slow: 1 }); // bring it up the floor
    const act = p.think < 0 && !p.act && !G.moves.busy(p) ? this.decide(p, op) : undefined; if (act !== undefined) return act; const K = G.picks.cur; if (K && K.h === p) { const w = this.useScreen(p, K, dt); if (w) return w; }
    if (p.drv > 0) return this.drive(p, op, dt); p.drv = 0; const r = p.pr || [0, 8]; return G.ai.go(p, r[0] * d, hz - d * r[1], { slow: 2.2, stop: .5, face: [0, hz] });
  }
  // bigs outlet to the point guard after rebounds
  outlet(p) {
    const G = this.G; if (!(p.role > 1 && p.holdT > .45 && p.think < 0)) return false; p.think = .3; const risk = q => G.spacing.laneRisk(p, q), q = G.team(p.team).filter(q => q.role < 2).sort((a, c) => risk(a) - risk(c))[0]; if (!(risk(q) < .5 && hyp(q.x - p.x, q.z - p.z) < 14)) return false; G.passing.pass(p, q); return true;
  }
  // A few times a second: shoot, pass, call for a screen, drive or make a move. Undefined means carry on as he was; anything else is where to go.
  decide(p, op) {
    const G = this.G, S = G.spacing, iq = p.a.iq, cs = G.C[p.team], dh = G.dh(p), el = 24 - G.sc, urgent = G.sc < 5 || G.clock < 4, shoot = () => { G.shooting.shoot(p); return null; };
    const ev = (1 + (p.mis || 0) * (105 - iq) / 100 * .42) * G.shooting.odds(p, p.x, p.z, clamp(1.15 - op / 1.9, 0, .9)) * this.val(p, p.x, p.z) * (1 - .25 * G.fatigue.tired(p)); p.mis = G.gs(); p.think = .16 + G.rnd() * .2 + (80 - iq) * .0022; // ev: the points he thinks this shot is worth, th: the least he will settle for
    const th = urgent ? .25 : 1.03 - .05 * cs[0] - el * (.027 + .008 * cs[0]), clear = S.lane(p); if (dh < 2.3 || dh < 3.7 && (clear > .16 || p.drv > 0 && G.rnd() < .4)) return shoot(); if (dh < 9.6 && ev * (p.team ? G.D.ai : 1) > th + G.rnd() * .14 && (el > 1.6 || op > 2.4)) return shoot();
    const up = G.lobs.target(p); if (up && G.rnd() < iq / 900) { G.passing.pass(p, up); return null; }
    const [mate, mv] = this.bestMate(p); if (p.drv > 0 && dh > 2.6 && dh < 4.9 && clear < .22 && hyp(p.vx, p.vz) > 2 && G.rnd() < .34 * p.a.fin / 75) return shoot(); const K = G.picks.cur; if (K && K.h === p && K.st !== 'roll' && K.st !== 'pop') return K.st === 'go' ? { x: 0, z: 0, face: [0, G.hoop(p.team)], sprint: false } : null;
    if (mate && p.holdT > .55 && (mv > Math.max(ev + .12, th - .08) || (p.holdT > 3.2 && G.rnd() < .10 && S.laneRisk(p, mate) < .35))) { G.passing.pass(p, mate); return null; }
    let go = clear > .34 && dh < 10.5 ? (.16 + clear * .38) * (1 + .45 * cs[4]) : 0; if (urgent && dh < 11) { if (dh > 8.6 && G.sc > 1.6 && G.clock > 1.6) go = 1; else return shoot(); } if (!p.drv && dh < 10 && p.holdT > .7 && G.rnd() < .085 * (1 + .7 * cs[4]) * (p.a.han / 75)) { go = 1; if (op < 1.7) this.crossTo(p, .7); } if (go && G.rnd() < go) p.drv = 1.7;
    this.makeRoom(p, op, dh, el); p.pr = p.pr && G.rnd() < .8 ? p.pr : [(G.rnd() - .5) * 8, 7.6 + G.rnd() * 1.1];
  }
  // the teammate whose shot would be worth most, if the pass gets there
  bestMate(p) {
    const G = this.G; let best = null, bv = 0; for (const q of G.team(p.team)) { if (q === p || G.out(q) > 10.5) continue; const v = G.shooting.odds(q, q.x, q.z, clamp(1.15 - (G.spacing.openness(q) - .45) / 1.9, 0, .9), G.dh(q) < 2.4) * this.val(q, q.x, q.z) * (1 - G.spacing.laneRisk(p, q) * .95); if (v > bv) { bv = v; best = q; } } return [best, bv];
  }
  // a screen, a stepback or a crossover
  makeRoom(p, op, dh, el) {
    const G = this.G, idle = () => !p.drv && !G.picks.cur; if (idle() && el > 1.5 && el < 15 && dh > 5.8 && dh < 10.2 && p.holdT > .6 && G.rnd() < .19 * (1.1 - .5 * G.C[p.team][4]) * (p.a.iq / 75)) G.picks.call(p);
    else if (idle() && op < 1.6 && dh > 5 && dh < 8.4 && p.a.three > 70 && G.rnd() < .07) { G.moves.stepback(p); p.think = .30; } else if (idle() && op < 1.6 && dh < 10 && G.rnd() < .15) { this.crossTo(p, .5); if (G.rnd() < .7) p.drv = 1.5; }
  }
  crossTo(p, z) { const G = this.G; p.want = { x: G.rnd() < .5 ? 1 : -1, z: G.dir(p.team) * z }; G.moves.cross(p); }
  // waits for the screen, runs off it, then turns the corner. Nothing once he is past it.
  useScreen(p, K, dt) {
    const G = this.G, hz = G.hoop(p.team); if (K.st === 'go') { p.drv = 0; return G.ai.go(p, p.x, p.z, { stop: .5, face: [0, hz] }); }
    if (K.st === 'set') { if (K.t < .16) return { x: 0, z: 0, face: [0, hz], sprint: false }; const [ux, uz, lx, lz] = G.picks.axes(K), by = (p.x - K.x) * lx + (p.z - K.z) * lz > .30 ? 1.7 : .25; p.drv = 0; return G.ai.go(p, K.x + lx * .66 + ux * by, K.z + lz * .66 + uz * by, { sprint: true, slow: .2, stop: .05 }); }
    if (K.t < .06) p.drv = 1.6; if (K.t >= .45) return null; const q = hyp(p.x, hz - p.z) || 1; p.drv = Math.max(p.drv, .5) - dt; return { x: -p.x / q, z: (hz - p.z) / q, face: null, sprint: true };
  }
  drive(p, op, dt) {
    const G = this.G, dh = G.dh(p); p.drv -= dt; if (op < 1.45 && dh > 3 && dh < 9 && p.want && G.moves.free(p) && !p.cr && G.rnd() < dt * 1.05 * p.a.han / 75 && G.spacing.lane(p) < .30) { if (G.rnd() < .56) G.moves.spin(p); else G.moves.hesitate(p); } const s = G.spacing.steer(p, 0, G.hoop(p.team) - G.dir(p.team) * .6); return { x: s[0], z: s[1], face: null, sprint: true };
  }
}
