// Pick and roll, and how the defense answers it.
import { clamp, hyp } from '../math.js';
import { tr } from '../i18n.js';
export class Picks {
  // cur: the pick being played. by screens for h; st goes from 'go' to 'set', then 'roll' or 'pop'; cov is how the defense covers it.
  constructor(G) { this.G = G; this.cur = null; }
  clear() { this.cur = null; }
  // is he standing as a screen now, here or in a set play?
  stands(p) { const P = this.cur; return P && P.st === 'set' ? P.by === p : this.G.plays.stands(p); }
  // For a set play it is said who comes, on which side, and where he steps out to afterwards, as [across, out], or that he rolls to the basket. Otherwise it is a big man, or whoever is near
  call(h, { by: who, side, out, roll } = {}) { const G = this.G, t = h.team, d = G.dir(t); if (!G.moves.free(h) || G.out(h) > 13.5) return false; const l = G.team(t).filter(q => q !== h && !q.act && !q.ob).sort((a, b) => (b.role > 2) - (a.role > 2) || hyp(a.x - h.x, a.z - h.z) - hyp(b.x - h.x, b.z - h.z)); const by = who || l[0]; if (!by) return false; by.cut = null; const i = G.controls.stick, u = [-h.x, G.hoop(t) - h.z], L = [-u[1], u[0]], us = G.mine(h), k = us && hyp(i.x, i.z) > .3 ? i.x * L[0] + i.z * L[1] : (Math.abs(h.x) > 1.2 ? -h.x : G.rnd() - .5) * L[0]; this.cur = { h, by, out, roll: !!roll, side: side || (k >= 0 ? 1 : -1), st: 'go', t: 0, x: 0, z: 0, cov: '', all: 0 }; G.emit('screen', { by: by.id }); return true; }
  axes(P) { const G = this.G, h = P.h, hz = G.hoop(h.team), d = G.dh(h) || 1, ux = -h.x / d, uz = (hz - h.z) / d; return [ux, uz, -uz * P.side, ux * P.side]; }
  step(dt) { const G = this.G, P = this.cur; if (!P) return; const b = G.ball, done = P.st === 'roll' || P.st === 'pop'; P.t += dt; P.all += dt; if (G.phase !== 'live' || P.by.off || P.h.off || b.own === P.by || P.all > 7 || !done && b.own !== P.h || P.st === 'go' && P.t > 3.6 || done && P.t > 2.4) { if (P.by.hu) P.by.hu = 0; this.clear(); return; }
    if (P.st === 'set') { const [ux, uz] = this.axes(P), al = (P.h.x - P.x) * ux + (P.h.z - P.z) * uz, far = hyp(P.h.x - P.x, P.h.z - P.z); if (P.t > .22 && (al > -.10 || far > 3.1) || P.t > 2.6 || P.h.act) { P.st = P.roll ? 'roll' : P.out || P.by.a.three >= 72 && G.rnd() < .62 ? 'pop' : 'roll'; P.t = 0; if (!G.mine(P.by)) G.acting.begin(P.by, 'call', 1.2); } } }
  screener(p) { const G = this.G, P = this.cur, h = P.h, hz = G.hoop(p.team), d = G.dir(p.team), [ux, uz, lx, lz] = this.axes(P);
    if (P.st === 'go') { const g = G.guard(h), near = hyp(g.x - h.x, g.z - h.z) < 2.3, bx = near ? g.x : h.x + ux * 1.15, bz = near ? g.z : h.z + uz * 1.15, x = bx + lx * .64 - ux * .22, z = bz + lz * .64 - uz * .22, f = hyp(x - p.x, z - p.z); if (f < .34 || f < .6 && P.t > 2) { P.st = 'set'; P.t = 0; P.x = p.x; P.z = p.z; p.vx = p.vz = 0; this.cover(P); return { x: 0, z: 0, face: [g.x, g.z] }; } return G.ai.go(p, x, z, { sprint: f > 1.6, slow: .55, stop: .1, face: f < 2 ? [g.x, g.z] : null }); }
    if (P.st === 'set') { const g = G.guard(h); return { x: 0, z: 0, face: [g.x, g.z] }; }
    if (P.st === 'roll') return G.ai.go(p, lx * .9 * (G.dh(p) > 3 ? 1 : .4), hz - d * 1.0, { sprint: true, slow: .5, stop: .3 });
    if (P.out) return G.ai.go(p, P.out[0] * d, hz - P.out[1] * d, { sprint: true, slow: .7, stop: .25, face: [h.x, h.z] }); const r = 7.65, a = Math.atan2(p.x, (hz - p.z) * d), k = clamp(a, -1.1, 1.1); return G.ai.go(p, Math.sin(k) * r, hz - d * Math.cos(k) * r, { sprint: true, slow: .7, stop: .25, face: [h.x, h.z] }); }
  // the defense answers: sag back, jump out at the ball, or trade men. The coach may have said which; if not, they trade only when the user isn't one of them
  cover(P) { const G = this.G, t = 1 - P.h.team, a = G.guard(P.h), b = G.guard(P.by), zone = G.zone.on(t), u = G.o.user && (a === G.ctrl || b === G.ctrl), pr = G.C[t][2], r = G.rnd(), near = G.matchups.on(P.h); P.cov = zone ? 'zone' : G.matchups.screen[t] || (r < .24 + .25 * Math.max(0, pr) ? 'hedge' : !u && r < .56 && b.a.def > 62 ? 'switch' : 'drop'); P.big = b; P.on = a; P.way = G.rnd() < (P.h.a.three - 40) / 60 + near ? 'over' : 'under'; if (P.cov === 'switch') { const m = G.mm[t], i = a.role, j = b.role; [m[i], m[j]] = [m[j], m[i]]; if (u) G.say(tr('Switch, you have {name}', { name: G.man(G.ctrl).name })); } }
}
