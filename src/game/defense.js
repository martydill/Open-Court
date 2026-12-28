// Defending: where to stand, contesting, blocking and stealing.
import { clamp, mix, hyp, wrap } from '../math.js';
import { hop, rash } from './ratings.js';
const BOARD = 2.5; // how far from the hoop a man who boxes out stands at most, in metres
const WARY = .4; // what is left of the chance of a steal after each reach that missed a moment ago: he is watching for the next one
import { MOVES, moveOf } from '../animation/moves.js';
import { tr } from '../i18n.js';
export class Defense {
  constructor(G) { this.G = G; this.noSteal = 0; } // noSteal: seconds of safety left after a change of possession
  // how well the nearest defender bothers a shot by p, 0 to 1, and who it is. One who jumped at a fake is on his way down
  contest(p) {
    const G = this.G, h = G.hoop(p.team); let c = 0, who = null; for (const e of G.p) {
      if (e.team === p.team) continue; const dx = e.x - p.x, dz = e.z - p.z, d = hyp(dx, dz); if (d > 2.6) continue; const hx = -p.x, hz = h - p.z, front = (dx * hx + dz * hz) / ((d || 1) * (hyp(hx, hz) || 1)), jump = e.act && e.act.name === 'block';
      let v = clamp(1.22 - d / 1.75, 0, 1) * (.5 + .5 * front); v *= jump && e.act.t > .1 && e.act.t < .9 ? e.act.bit ? .45 : 1.1 : .55; v *= e.a.def / 80 * (1 + clamp((e.a.jmp - p.a.jmp) / 100, -.4, .4) * (jump ? .55 : .15)); if (v > c) { c = v; who = e; }
    } return { c: clamp(c, 0, 1), who };
  }
  jump(p) { const G = this.G; if (p.act || p.stun > 0 || G.freeThrows.inAir()) return; G.fatigue.spend(p, .05); const b = G.ball; p.act = { name: 'block', t: .06, rate: 1.12, rel: .44, end: .94, land: .74, yaw: Math.atan2(b.x - p.x, b.z - p.z), x: p.x, z: p.z, fade: .15, mv: [p.vx * .75, p.vz * .75], both: !b.own, lift: hop(p), arc: [.21, .73] }; G.emit('squeak', { x: p.x, z: p.z }); }
  // does anybody in the air get a hand on this shot?
  blocks(p, a, three) {
    const G = this.G, b = G.ball; for (const e of G.p) {
      if (e.team === p.team || !e.act || e.act.name !== 'block' || e.act.t < .16 || e.act.t > .72) continue; const d = hyp(e.x - b.x, e.z - b.z); if (d > (a.name === 'layup' ? 1.0 : .92)) continue;
      const pr = ((moveOf(a) || a).block ?? 1) * (a.dunk ? a.D.base === 'shot' ? .17 : .10 : a.name === 'layup' ? .20 : .085) * (e.a.blk / 60) * (1 + clamp((e.a.jmp - p.a.jmp) / 100, -.45, .45) * 1.1) * clamp(1.5 - d, .3, 1.1) * (e.team ? G.D.def : G.mine(e) ? 1.12 : 1) * (G.mine(e) ? 1 : .65) * (e.act.bit ? .3 : 1) * (e.has.wall ? 1.25 : 1); if (G.rnd() >= pr) continue;
      b.st = 'free'; b.own = null; const an = Math.atan2(b.x - e.x, b.z - e.z) + G.gs() * .5; b.vx = Math.sin(an) * 3.6 + e.vx * .4; b.vz = Math.cos(an) * 3.6 + e.vz * .4; b.vy = 1.2 + G.rnd() * 1.6; G.heat.missed(p, { pts: three ? 3 : 2, d: G.dh(p) }); b.shot = null; b.blocked = { team: p.team }; b.t = 0; b.last = e.team; G.arms.hit(e, b);
      G.acting.react(e, G.acting.r() < .5 ? 'pump' : 'angry', .9, 1.5); G.acting.react(p, 'deny', .8, 1.6); G.antics.blocked(e, p); e.st.blk++; G.log.blocked(e, p, a, G.chart.take(p, ...G.shooting.from(p, a), three ? 3 : 2)); G.emit('block', { by: e.id, on: p.id }); G.say(tr('Blocked by {name}', { name: e.name }), 'big'); return true;
    } return false;
  }
  reach(p) { if (p.act || p.stun > 0 || p.rt > 0) return; p.rt = .38; p.rhit = false; this.G.fatigue.spend(p, .02); }
  steal(p) {
    const G = this.G, b = G.ball, h = b.own; p.rhit = true; if (G.scramble.down(h) && h.team !== p.team && G.phase === 'live') { G.scramble.reachDown(p, h); return; } if (!h || h.team === p.team || G.phase !== 'live' || this.noSteal > 0) return; const d = hyp(b.x - p.x, b.z - p.z); if (d > 1.12 || b.st === 'act') { if (d < 1.9) p.stun = .28; return; }
    if (G.rnd() < this.stealOdds(p, h)) this.strip(p, h); else { const again = p.missed || 0; p.missed = Math.min(3, again + 1); p.stun = .40 + .1 * again; if (b.st !== 'act' && d < 1.0 && G.rnd() < .17 * rash(p) * (G.mine(p) ? .8 : 1) * (1 + .6 * again)) G.fouls.reachIn(p, h); }
  }
  stealOdds(p, h) {
    const G = this.G, b = G.ball; let c = (b.st === 'hold' ? .08 : .16) * (p.a.def / h.a.han) * 1.05 * (p.team ? G.D.def : 1) * (p.has.pickpocket ? 1.25 : 1); for (const m of [h.cr && MOVES[h.cr.k || 'cross'], h.sp && MOVES.spin, h.bk && MOVES.stepback]) if (m) c = c * m.steal[0] + m.steal[1]; c *= 1 + .4 * G.fatigue.tired(h); if (b.st === 'drib' && b.y < .62) c += .08; c *= WARY ** (p.missed || 0);
    if (Math.cos(wrap(Math.atan2(p.x - h.x, p.z - h.z) - h.yaw)) < -.3) c *= h.post ? .45 : .8; return c; // from behind is harder
  }
  strip(p, h) { const G = this.G, b = G.ball; if (b.st === 'hold' && G.rnd() < .5) { G.scramble.grab(p, h); return; } if (G.scramble.poke(p, h)) return; const an = Math.atan2(p.x - b.x, p.z - b.z); p.st.stl++; G.log.stolen(p, h); b.st = 'free'; b.own = null; b.shot = null; b.t = 0; b.last = p.team; b.steal = p; b.vx = Math.sin(an) * 1.6 + p.vx * .8; b.vz = Math.cos(an) * 1.6 + p.vz * .8; b.vy = 1.4; h.stun = .5; G.emit('steal', { by: p.id }); G.say(tr('{name} with the steal', { name: p.name }), p.team ? '' : 'big'); }
  // --------------------------------------------------------------- where to be: the first of these that applies. h: who has the ball
  think(p, h) {
    const G = this.G, o = 1 - p.team; h = h || G.p[o * 5]; const man = G.man(p), f = { h, man, on: man === h, hz: G.hoop(o), md: G.dh(man), hd: G.dh(h), sk: p.team ? G.D.def : 1 }, zone = G.zone.on(p.team);
    return G.scramble.pounce(p, h) || this.stopClock(p, f) || this.closeOut(p, f) || this.double(p, f) || !zone && (this.coverScreen(p, f) || this.followScreen(p, f) || G.plays.guess(p)) || this.boxOut(p, f) || this.takeCharge(p, f) || G.lane.leave(p) || this.stayHome(p, f) || this.help(p, f) || zone && G.zone.play(p, h) || this.stayWith(p, f);
  }
  // behind with the clock running out, the nearest man fouls whoever has the ball
  stopClock(p, { h }) {
    const G = this.G, b = G.ball; if (b.own !== h || b.st === 'act' || !G.tactics.mustFoul(p.team)) return null; const far = q => hyp(q.x - h.x, q.z - h.z), l = G.team(p.team).filter(q => !q.act && q.stun <= 0).sort((a, c) => far(a) - far(c)); if (l[0] !== p) return null;
    if (far(p) < 1.05 && b.t > .35 && this.noSteal <= 0) { p.rt = .38; p.rhit = true; G.fouls.reachIn(p, h); return null; } return G.ai.go(p, h.x + h.vx * .2, h.z + h.vz * .2, { sprint: true, slow: .3, stop: .05, face: [h.x, h.z] });
  }
  // his man, or somebody near him, is shooting: get a hand up, perhaps jump
  closeOut(p, { h, hz, hd, sk }) {
    const G = this.G, a = h.act; if (!(a && (a.name === 'shot' || a.name === 'layup') && G.ball.own === h)) { p.rx = null; return null; } const d = hyp(h.x - p.x, h.z - p.z); if (!(d < 2.4 && !p.act && p.stun <= 0)) return null;
    if (p.rx == null) p.rx = (.10 + G.rnd() * .26 / sk) * (1.55 - p.a.iq / 140); p.rx -= G.dt; const lead = (a.rel - a.t) / a.rate; if (p.rx < 0 && d < 1.75 && lead < .30 && lead > .02 && !a.fake && !G.mine(p) && G.rnd() < 18 * G.dt * sk) this.jump(p);
    return G.ai.go(p, h.x + (0 - h.x) / hd * .95, h.z + (hz - h.z) / hd * .95, { sprint: G.rnd() < .5, slow: .5, face: [h.x, h.z] });
  }
  // told to double the man with the ball, or helping on one posting up: he comes at him from the side his own man is on
  double(p, { h, man, hz, sk }) {
    const G = this.G, b = G.ball; if (G.phase !== 'live' || G.coaching.doubler(h) !== p && G.post.helper(h) !== p) return null; const x = -h.x, z = hz - h.z, l = hyp(x, z) || 1, ux = x / l, uz = z / l, s = (man.x - h.x) * uz - (man.z - h.z) * ux < 0 ? -1 : 1;
    if (b.st === 'drib' && G.rnd() < .085 * G.dt * sk && hyp(p.x - b.x, p.z - b.z) < 1.1) this.reach(p); return G.ai.go(p, h.x + ux * .45 + uz * s * .85, h.z + uz * .45 - ux * s * .85, { sprint: hyp(p.x - h.x, p.z - h.z) > 2, slow: .6, stop: .08, face: [h.x, h.z] });
  }
  // he guards the screener: step out at the ball handler, or drop back
  coverScreen(p, { hz }) {
    const G = this.G, K = G.picks.cur; if (!(K && K.h.team !== p.team && K.cov && K.big === p && G.ball.own === K.h && !G.mine(p) && (K.st === 'set' || K.t < 1.0))) return null; const [ux, uz, lx, lz] = G.picks.axes(K), q = K.h;
    if (K.cov === 'hedge' && !this.recovered(K, q, hz)) { const side = K.st === 'set' ? 1.15 : .25, lead = K.st === 'set' ? 0 : .22; return G.ai.go(p, q.x + ux * 1.05 + lx * side + q.vx * lead, q.z + uz * 1.05 + lz * side + q.vz * lead, { sprint: true, slow: .4, face: [q.x, q.z] }); } if (K.cov === 'drop') return G.ai.go(p, q.x * .5 + lx * .4, mix(q.z, hz, .50), { sprint: K.st !== 'set', slow: .8, face: [q.x, q.z] }); return null;
  }
  // is the man who was screened between the ball and the basket again? Until then the one who jumped out stays in front of it
  recovered(K, q, hz) { const { G } = this, e = K.on; return K.st !== 'set' && K.t > .2 && hyp(e.x - q.x, e.z - q.z) < 1.5 && hyp(e.x, hz - e.z) < G.dh(q) - .3; }
  // he is the one being screened: over it or under it
  followScreen(p) {
    const G = this.G, K = G.picks.cur; if (!(K && K.h.team !== p.team && K.on === p && G.ball.own === K.h && !G.mine(p) && (K.st === 'set' || K.t < .75))) return null; const [ux, uz, lx, lz] = G.picks.axes(K), q = K.h, sx = K.st === 'set' ? K.x : K.by.x, sz = K.st === 'set' ? K.z : K.by.z, use = (q.x - K.x) * lx + (q.z - K.z) * lz, me = (p.x - K.x) * lx + (p.z - K.z) * lz;
    if (use > -.62) K.used = 1; if (!K.used || K.cov === 'switch') return null; const g = K.way === 'over' ? -1 : 1; if (me < .15 && K.st === 'set') return G.ai.go(p, sx + ux * g * (g < 0 ? .60 : 1.05), sz + uz * g * (g < 0 ? .60 : 1.05), { sprint: g > 0, slow: .7, stop: .05, face: [q.x, q.z] });
    if (g < 0) return G.ai.go(p, q.x - lx * .5 - ux * .1, q.z - lz * .5 - uz * .1, { sprint: K.t > .3, slow: .5, face: [q.x, q.z] }); return G.ai.go(p, q.x + ux * 2.1, q.z + uz * 2.1, { sprint: true, slow: .8, face: [q.x, q.z] });
  }
  // when a shot goes up, get between your man and the basket and hold him there. From a man outside he drops back to where the rebounds come down. With his man near the basket see AI.boxes
  boxOut(p, { man, md, hz }) { const G = this.G, b = G.ball; if (!(b.shot && !b.shot.done && b.st === 'free' && b.shot.team !== p.team && !G.mine(p) && md < 8.5)) return null; const D = Math.max(.66, md - BOARD), x = man.x - man.x / (md || 1) * D, z = man.z + (hz - man.z) / (md || 1) * D; return G.ai.go(p, x, z, { sprint: hyp(x - p.x, z - p.z) > 1.6, slow: .5, stop: .08, face: [0, hz] }); }
  // Somebody else's man is coming straight at him: he may plant his feet and let himself be run over. He makes up his mind once
  takeCharge(p, { h, on }) {
    const G = this.G, face = { x: 0, z: 0, face: [h.x, h.z], sprint: false }, v = hyp(h.vx, h.vz); if (on || G.ball.own !== h || G.ball.st !== 'drib' || G.mine(p)) return null; if (p.plant > 0) return face;
    const x = p.x - h.x, z = p.z - h.z, l = hyp(x, z) || 1, ahead = (x * h.vx + z * h.vz) / (v || 1), wide = Math.abs(x * h.vz - z * h.vx) / (v || 1); if (v < 3 || ahead < 1.1 || l > 3 || wide > .55 || G.dh(p, h.team) < 1.5 || G.dh(p, h.team) > 7 || p.plT > 0) return null;
    p.plT = 2.5; if (G.rnd() >= p.a.iq / 380) return null; p.plant = .8; return face;
  }
  // told to protect the paint: one man leaves a poor shooter and waits in front of the basket, on the side the ball is
  stayHome(p, { h, hz }) { const G = this.G; if (G.tactics.guardArc(p.team) || G.dh(h) > 11 || G.coaching.keeper(h) !== p) return null; const l = G.dh(h) || 1, k = Math.min(1.7, l * .45) / l; return G.ai.go(p, h.x * k, hz - (hz - h.z) * k, { sprint: hyp(p.x - h.x * k, p.z - hz) > 3, slow: .6, stop: .1, face: [h.x, h.z] }); }
  // is the ball handler loose near the paint? nearest free defender helps
  help(p, { h, on, hd, hz }) {
    const G = this.G; if (on || !(hd < 6.4 && G.ball.st !== 'hold')) return null; const g = G.guard(h); if (!(hyp(0 - g.x, hz - g.z) > hd + .15 || g.stun > .2)) return null;
    let best = null, bd = 9; for (const q of G.team(p.team)) { if (q === g) continue; const d = hyp(q.x - h.x * .5, q.z - mix(h.z, hz, .5)) + G.matchups.on(G.man(q)) * 1.2; if (d < bd) { bd = d; best = q; } } return best === p ? G.ai.go(p, h.x * .55, mix(h.z, hz, .45), { sprint: true, slow: .6, face: [h.x, h.z] }) : null;
  }
  // Stay between his man and the basket: close on the ball, sagging off it. Told to guard him tight he is on him everywhere, and told to give him room he waits for the drive
  stayWith(p, { h, man, on, md, hz, sk }) {
    const G = this.G, b = G.ball, t = p.team, arc = G.tactics.guardArc(t) && md > 6.4, safe = G.tactics.late && G.tactics.lead(t) > 0 ? .3 : 1, k = on ? -.02 : .1, near = G.matchups.on(man), room = near < 0 && md > 5.6, lx = man.vx * k, lz = man.vz * k; let x, z;
    if (on) {
      const pr = G.C[t][2], gap = h.post ? .60 : md > 9.6 ? 3.0 - 1.5 * Math.max(0, pr) : (md > 7.6 ? 1.45 : 1.12) * (1 - .08 * pr) * (arc ? .8 : 1) * (near > 0 ? .74 : 1) + (room ? .9 : 0); x = man.x + lx + (0 - man.x) / (md || 1) * gap; z = man.z + lz + (hz - man.z) / (md || 1) * gap; if (G.out(man) > (pr > .8 ? 30 : pr > .4 ? 17 : 12)) { const k = 10.2 / md; x = man.x * k; z = hz - (hz - man.z) * k; }
      if (md < 9 && !G.mine(p) && b.st === 'drib' && G.rnd() < .085 * (1 + .55 * pr) * G.dt * sk * safe * (h.cr ? 4 : 1) * (near > 0 ? 1.3 : 1) && hyp(p.x - b.x, p.z - b.z) < 1.1) this.reach(p);
    } else { const bs = hyp(man.x - h.x, man.z - h.z), sag = clamp(.16 + (bs - 4) * .045, .12, .42) * (md > 5 ? 1 : .8) * (arc ? .5 : 1) * (near > 0 ? .4 : room ? 1.6 : 1); x = man.x + lx + (0 - man.x) * sag + (h.x - man.x) * .07; z = man.z + lz + (hz - man.z) * sag + (h.z - man.z) * .05; }
    const far = hyp(x - p.x, z - p.z); return G.ai.go(p, x, z, { sprint: far > 1.5, slow: .8, stop: .14, face: far < 3 ? (on ? [h.x, h.z] : [mix(man.x, b.x, .55), mix(man.z, b.z, .55)]) : null });
  }
}
