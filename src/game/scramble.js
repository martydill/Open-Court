// Loose balls: who goes to the floor for one and what he does with it down there, two men with their hands on the same ball, and the fouls that come of it.
import { clamp, hyp, mix, sm, wrap } from '../math.js';
import { CT, GRAVITY, LANE } from './court.js';
import { rash } from './ratings.js';
import { own } from './traits.js';
import { DIVES, DOWN, LIE, MEET, SHOVE, UP, chooseDive, shove } from '../animation/dives.js';
import { tr } from '../i18n.js';
const FAR = 2.9, NEAR = 1, LOW = .8, HIGH = 1.8; // how far from his hips, in metres, a ball can be for him to dive at it, how near it has to be to stay on his feet, how high it can still be when he gets there, and how high when the computer makes up its mind
const LEAST = .55, SHORT = .70, SLIDE = .26; // how far forward a dive takes his hips at least, in metres, though his hands then come down on the ball nearer to him, but not nearer than this; seconds in which the floor stops him
export const TOUCH = .46; // reach of the second diver contesting a tie-up
const TUG = .8, APART = .56, HAUL = 6; // seconds until the whistle goes on a held ball; how far from the ball each of them stands; how fast, in m/s, he can be pulled to where he stands
const PATIENT = 2.4; // seconds the user may lie there with the ball before the pass goes by itself
export const POKE = .62, TIP = .7; // the share of steals off the dribble that only knock the ball away, and how many passes are knocked down for each one that is picked off
export class Scramble {
  // tie: two men who both have hold of the ball { men, t, x, y, z, ax, az, low, man }, the first of team 0, with the line from him to the other, whether somebody is on the floor and who.
  // asked: who has made up his mind about diving for this ball. poked: who knocked it loose and from whom, until it is picked up { p, line, from }
  constructor(G) { this.G = G; this.tie = null; this.asked = new Set(); this.poked = null; this.soon = null; this.soonAt = null; }
  clear() { if (this.tie) for (const p of this.tie.men) if (p.act && p.act.name === 'tie') p.act = null; for (const p of this.G.p) if (this.diving(p)) p.act.got = p.act.tied = false; this.tie = null; this.poked = null; this.asked.clear(); }
  diving(p) { return !!p.act && p.act.name === 'dive'; }
  // is he on the floor with the ball?
  down(p) { return !!p && this.diving(p) && !!p.act.got && this.G.ball.own === p; }
  // anybody's ball that no shot, foul or whistle has a claim on
  get loose() { const { G } = this, b = G.ball, s = b.shot; return G.phase === 'live' && !G.o.solo && b.st === 'free' && !this.tie && !G.fouls.pending && !(s && !s.done && !s.scored); }
  // a shot that has come off the rim and can't go in any more: they are fighting for the rebound
  get missed() { const { G } = this, b = G.ball, s = b.shot; return G.phase === 'live' && !G.o.solo && b.st === 'free' && !this.tie && !G.fouls.pending && !!s && !!s.hit && !s.scored && !s.ft && b.vy < 0 && b.y < CT.RIM - .1; }
  // --------------------------------------------------------------- how it gets loose
  // p gets a hand on h's dribble. Not always to keep: often he only knocks it away, and it is a steal if his side comes up with it
  poke(p, h) {
    const { G } = this, b = G.ball; if (b.st !== 'drib' || G.rnd() >= POKE) return false; this.free(p, Math.atan2(p.x - h.x, p.z - h.z) + G.gs() * .9, 2.5 + G.rnd() * 1.9, 1.1, h); h.stun = .3; G.emit('poke', { by: p.id }); G.say(tr('{name} pokes it loose', { name: p.name }), p.team ? '' : 'big'); return true;
  }
  // e gets a hand on the pass q, but can't hold it
  tipped(e, q) { const { G } = this, b = G.ball, from = q.from === q.to ? null : q.from; this.free(e, Math.atan2(b.vx, b.vz) + G.gs() * 1.1, 1.8 + G.rnd() * 2, .4 + G.rnd() * 1.2, from); G.passing.last = null; G.emit('poke', { by: e.id }); G.say(tr('{name} tips the pass', { name: e.name }), e.team ? '' : 'big'); q.to.catchT = 0; }
  free(p, an, v, up, from) { const b = this.G.ball; Object.assign(b, { st: 'free', own: null, pass: null, shot: null, steal: null, t: 0, last: p.team, vx: Math.sin(an) * v, vz: Math.cos(an) * v, vy: up }); b.brush = null; this.poked = { p, line: p.st, from }; this.asked.clear(); }
  // p has it now. If one of his side had knocked it loose, that was a steal
  taken(p) { const q = this.poked, { G } = this; this.poked = null; if (q && q.p.team === p.team) { q.line.stl++; G.log.stolen({ name: q.line.pl.name, team: p.team }, q.from); G.emit('steal', { by: q.p.id }); G.say(tr('{name} with the steal', { name: q.p.name }), p.team ? '' : 'big'); } }
  // --------------------------------------------------------------- going to the floor
  // where the ball will be when a man who leaves his feet now has his hands down, worked out once a step
  spot() { const { G } = this; if (this.soonAt === G.t) return this.soon; this.soonAt = G.t; const s = G.flight.forecast(); for (let t = 0; t < MEET; t += 1 / 60) G.flight.integrate(s, 1 / 60, true); return this.soon = s; }
  can(p) { return this.loose && !p.act && !p.off && !(p.stun > 0) && !p.ob; }
  // p throws himself at it. False if it isn't there to dive for. want: a kind to use whatever the distance
  dive(p, want) {
    if (!this.ready(p)) return false; const { G } = this, s = this.spot(), x = s.x - p.x, z = s.z - p.z, d = hyp(x, z), ux = x / d, uz = z / d, kind = want || chooseDive({ d }, G.rnd), reach = clamp((d - LEAST) / p.s, SHORT, DIVES[kind].reach); p.sp = p.bk = p.hs = null;
    const go = Math.max(.22, d - reach * p.s);
    // Bring the running speed into the launch. Keep the predicted hand
    // contact at MEET and let a fast approach slide farther on the wood.
    const speed = go / MEET;
    const carry = clamp(p.vx * ux + p.vz * uz - speed, -.55 * speed, .85 * speed);
    p.act = { name: 'dive', kind, t: 0, rate: 1, end: UP, seen: true, yaw: Math.atan2(x, z), ux, uz, go, carry, reach, shove: null, touched: false, got: false, tied: false, held: 0 }; G.fatigue.spend(p, .06); G.emit('dive', { by: p.id, x: p.x, z: p.z }); return true;
  }
  // could he dive for it now? For the button on a touch screen
  ready(p) { if (!this.can(p)) return false; const s = this.spot(), d = hyp(s.x - p.x, s.z - p.z); return s.y <= LOW && d >= .75 && d <= FAR + .2; }
  // how far his hips have come t seconds after he left his feet: through the air, then a slide
  gone(a, t = a.t) {
    const speed = a.go / MEET, carry = a.carry || 0;
    if (t < MEET) {
      const u = t / MEET;
      return t * (speed + carry * (1 - u) * (1 - 1.25 * u));
    }
    return a.go + (speed + .25 * carry) * SLIDE * (1 - Math.exp(-(t - MEET) / SLIDE));
  }
  hands(p, a = p.act) { const k = a.reach * p.s * sm(0, MEET * .8, a.t); return [p.x + a.ux * k, p.z + a.uz * k]; }
  // Should the computer send him? Only if somebody else will have it otherwise, or it is on its way out, and no teammate is better placed. Then it depends on the man, and he decides once
  tempted(p) {
    const { G } = this, b = G.ball; if (this.asked.has(p.id) || G.mine(p) || !this.can(p)) return false; const s = this.spot(); if (s.y > LOW || b.y > HIGH) return false; const far = q => hyp(s.x - q.x, s.z - q.z), d = far(p); if (d < NEAR || d > FAR) return false;
    const v = hyp(p.vx, p.vz); if (v > 1.5 && p.vx * (s.x - p.x) + p.vz * (s.z - p.z) < v * d * .4) return false; if (G.team(p.team).some(q => q !== p && !q.off && (far(q) < d - .2 || this.diving(q)))) return false;
    const out = Math.abs(s.x + b.vx * .4) > CT.X || Math.abs(s.z + b.vz * .4) > CT.Z; const near = Math.min(...G.team(1 - p.team).filter(e => !e.off && !(e.stun > .3)).map(far)); if (near < .6 || !out && near > d + .9 || G.p.some(e => e !== p && !e.off && !(e.stun > .15) && hyp(e.x - b.x, e.z - b.z) < .85)) return false; // somebody has it already, or nobody else will
    if (out && b.last !== p.team) return false; // it is his ball if he leaves it
    this.asked.add(p.id); return G.rnd() < this.hustle(p);
  }
  hustle(p) { const { G } = this; return clamp(.64 + (p.a.def - 72) / 130 + own(p, 30) * .3 + (G.tactics.late ? .15 : 0) - .3 * G.fatigue.tired(p), .06, .92); }
  // --------------------------------------------------------------- hands on it
  // Does anybody on the floor reach the ball in this step? True if that was the end of it being loose
  touch(b) {
    const { G } = this; if (!this.loose) return false; for (const p of G.p) {
      if (!this.diving(p) || p.act.touched || p.act.t < MEET - .07 || p.act.t > LIE || b.y > (p.act.t < MEET + .12 ? 1 : .65)) continue;
      const [x, z] = this.hands(p);
      // Aim for the ball's centre, allowing half a step of relative travel
      // so a fast ball cannot slip between two contact samples.
      const speed = hyp(b.vx - p.vx, b.vz - p.vz);
      if (hyp(b.x - x, b.z - z) > Math.min(CT.B, .045 + speed * G.dt * .5)) continue;
      p.act.touched = true;
      const r = this.rival(p, b);
      if (r && G.rnd() < .45) { this.grab(p, r); return true; }
      if (this.inside(p, x, z) && G.rnd() < clamp(.55 + (p.a.han - 70) / 160 + (G.mine(p) ? .15 : 0), .3, .9)) { p.act.got = true; p.act.held = 0; G.flight.pickUp(b, p, true); return true; } this.tap(p, b); return true;
    } return false;
  }
  // would he and the ball still be on the court when he has stopped sliding?
  inside(p, x, z) { const on = (x, z) => Math.abs(x) < CT.X - .3 && Math.abs(z) < CT.Z - .3, { act: a } = p, k = this.gone(a, 9) - this.gone(a); return on(x + a.ux * k, z + a.uz * k) && on(p.x, p.z); }
  // an opponent who has his hands on it as well
  rival(p, b) { return this.G.p.find(e => e.team !== p.team && !e.off && !(e.stun > .15) && (this.diving(e) ? e.act.t > MEET * .6 && e.act.t < LIE && hyp(...this.hands(e).map((v, i) => v - (i ? b.z : b.x))) < TOUCH + .1 : !e.act && hyp(e.x - b.x, e.z - b.z) < .72)); }
  // he can't hold it, but gets it away: to a teammate if there is one, else back towards the middle
  tap(p, b) {
    const { G } = this, a = p.act;
    const next = G.team(p.team).filter(q => q !== p && !q.off && !q.act && !(q.stun > 0))
      .map(q => [q, hyp(q.x - b.x, q.z - b.z)])
      .filter(([, d]) => d > .8 && d < 6).sort((c, e) => c[1] - e[1])[0];
    const [x, z, v] = next ?
      [next[0].x - b.x, next[0].z - b.z, clamp(next[1] * 1.25, 2, 4.5)] :
      [a.ux - b.x * .3, a.uz - b.z * .15, 2.4];
    const n = Math.atan2(x, z) + G.gs() * .35;
    let vx = Math.sin(n) * v, vz = Math.cos(n) * v;
    // Even a diagonal flick must get back across the line.
    const side = Math.abs(b.x) > CT.X - .7, end = Math.abs(b.z) > CT.Z - .7;
    if (side) vx = -Math.sign(b.x) * Math.max(1.6, Math.abs(vx));
    if (end) vz = -Math.sign(b.z) * Math.max(1.6, Math.abs(vz));
    // A ball sent straight back along the dive would strike the
    // trailing shoulder. Hook it around the sliding body instead.
    if ((side || end) && vx * a.ux + vz * a.uz < 0) {
      const across = vx * a.uz - vz * a.ux;
      const sweep = (Math.sign(across) || 1) * Math.max(0, 2.6 - Math.abs(across));
      vx += a.uz * sweep;
      vz -= a.ux * sweep;
      if (side && vx * Math.sign(b.x) > -1.6) vx = -Math.sign(b.x) * 1.6;
      if (end && vz * Math.sign(b.z) > -1.6) vz = -Math.sign(b.z) * 1.6;
    }
    a.save = { t: a.t, x: b.x, y: b.y, z: b.z, vx, vz };
    Object.assign(b, { vx, vz, vy: 1.3, t: 0, last: p.team });
    G.emit('tap', { by: p.id });
  }
  // --------------------------------------------------------------- on the floor with the ball
  // He can't get up without walking, so he has to find a teammate before somebody gets hold of it too
  lies(p, a, dt) {
    const { G } = this; a.held += dt; if (a.tied) a.shove = null; if (a.shove) { if ((a.shove.t += dt) >= SHOVE.go) this.push(p, a.shove.q); return; } if (a.tied || a.t < LIE - .15 || G.phase !== 'live') return; if (G.mine(p)) { if (a.held > PATIENT) this.shovel(p, G.passing.best(p)); return; } if ((a.look = (a.look || 0) - dt) > 0) return; a.look = .16;
    let best = null, bs = -9; for (const q of G.team(p.team)) { const d = hyp(q.x - p.x, q.z - p.z), s = Math.min(2.5, G.spacing.openness(q)) - G.spacing.laneRisk(p, q) * 2 - Math.max(0, d - 4) * .25; if (q !== p && !q.off && !q.act && s > bs) { bs = s; best = q; } } if (best && bs > 1.4 - a.held * 1.3) this.shovel(p, best);
  }
  // A pass from the floor: he winds up for it, and push() lets it go. False if he isn't lying there with the ball
  shovel(p, q) {
    const { G } = this, b = G.ball; if (!this.down(p) || p.act.tied || !q || q === p || q.team !== p.team || q.off || G.phase !== 'live') return false; if (p.act.t < LIE - .2 || p.act.shove) return true; p.act.shove = { q, t: 0, at: clamp(wrap(Math.atan2(q.x - p.x, q.z - p.z) - p.yaw), -1.3, 1.3) }; return true;
  }
  push(p, q) {
    const { G } = this, b = G.ball, d = hyp(q.x - b.x, q.z - b.z), T = .24 + d * .085; p.act.got = false; p.act.sent = true;
    Object.assign(b, { st: 'pass', own: null, last: p.team, t: 0, shot: null, vx: (q.x + q.vx * T * .8 - b.x) / T, vz: (q.z + q.vz * T * .8 - b.z) / T, vy: (1.15 - b.y) / T + .5 * GRAVITY * T, pass: { from: p, to: q, T, t: 0, tried: new Set() } }); q.catchT = T + .4; G.passing.thrown(p, q);
  }
  // The nearest opponent goes down after it. The user has to press Steal for that. Null if it isn't his job
  pounce(p, h) {
    const { G } = this, b = G.ball; if (!this.down(h) || p.act) return null; const far = q => hyp(q.x - b.x, q.z - b.z), l = G.team(p.team).filter(q => !q.off && !q.act && !(q.stun > 0) && !G.mine(q)).sort((a, c) => far(a) - far(c)); if (l[0] !== p) return null;
    if (far(p) < .75 && h.act.t > MEET && G.rnd() < 2.1 * G.dt) { this.grab(h, p); return null; } return G.ai.go(p, b.x, b.z, { sprint: true, slow: .5, stop: .4, face: [b.x, b.z] });
  }
  // --------------------------------------------------------------- held balls
  // the user reaches for a ball that somebody lies on
  reachDown(p, h) { const { G } = this, b = G.ball; if (hyp(b.x - p.x, b.z - p.z) > 1.05) return; if (G.rnd() < .62) this.grab(h, p); else if (G.rnd() < .16 * rash(p)) G.fouls.reachIn(p, h); else p.stun = .3; }
  // p is about to pick the ball up. Has somebody of the other side got to it at the same moment?
  disputed(p, b) {
    const { G } = this; if (!this.loose && !this.missed || p.act || b.steal === p) return false; const from = q => this.diving(q) ? hyp(...this.hands(q).map((v, i) => v - (i ? b.z : b.x))) + (q.act.touched || q.act.t < MEET * .6 || q.act.t > LIE || b.y > LOW ? 9 : 0) : q.act || q.stun > 0 ? 9 : hyp(q.x - b.x, q.z - b.z), d = from(p), e = G.p.find(e => e.team !== p.team && !e.off && (this.diving(e) || Math.abs(from(e) - d) < .24) && from(e) < .78); if (!e || G.rnd() >= (b.y < 1.1 ? .6 : .2)) return false; this.grab(p, e); return true;
  }
  // both have hold of it, and neither lets go. If one of them is down, they have it where his hands are, and slide along with him
  grab(p, e) {
    const { G } = this, b = G.ball, men = p.team ? [e, p] : [p, e], low = men.find(q => this.diving(q)); if (this.tie || G.phase !== 'live') return; for (const q of men) { q.sp = q.bk = q.hs = q.cr = q.post = null; q.vx = q.vz = 0; q.rt = 0; if (this.diving(q)) { q.act.tied = true; q.act.touched = true; } }
    const [x, z] = low ? this.hands(low) : [mix(men[0].x, men[1].x, .5), mix(men[0].z, men[1].z, .5)], dx = low ? low.act.ux : men[1].x - men[0].x, dz = low ? low.act.uz : men[1].z - men[0].z, l = hyp(dx, dz) || 1, turn = low === men[1] ? -1 : 1;
    this.tie = { men, t: 0, x, z, y: low ? .24 : 1.06, ax: turn * dx / l || (dz ? 0 : 1), az: turn * dz / l, low: !!low, man: low || null }; men.forEach((q, i) => { if (this.diving(q)) return; const g = i ? 1 : -1, side = low ? .64 : APART; q.act = { name: 'tie', t: 0, rate: 1, end: 9, seen: true, low: !!low, ox: this.tie.ax * g * side, oz: this.tie.az * g * side }; });
    Object.assign(b, { st: 'free', own: null, pass: null, shot: null, steal: null, vx: 0, vy: 0, vz: 0, t: 0, w: 0 }); G.emit('grab', { by: p.id, on: e.id });
  }
  // the ball while two men pull at it
  pinned(b, dt) { const T = this.tie, w = Math.sin(T.t * 13) * .05 * sm(.1, .3, T.t), k = Math.min(1, dt * 14); b.x += (T.x + T.ax * w - b.x) * k; b.z += (T.z + T.az * w - b.z) * k; b.y += (T.y + Math.sin(T.t * 9) * .02 - b.y) * k; b.vx = b.vy = b.vz = 0; }
  // The whistle: the two of them jump for it at the nearest circle. The side that had it keeps what is left on the shot clock, and loses the ball if it loses the jump
  held() {
    const { G } = this, { men } = this.tie, { had } = G.turnovers, t = G.poss, z = G.ball.z, end = CT.HZ - LANE.o, { sc } = G; G.log.held(...men); G.dead(tr('Held ball'), t); G.pt = 1.8; G.next.tip = { men, at: [0, Math.abs(z) > end / 2 ? Math.sign(z) * end : 0], poss: t, sc, had }; G.say(tr('Held ball. {name} and {other} jump for it', { name: men[0].name, other: men[1].name }), 'warn'); G.emit('held', { by: men[0].id, on: men[1].id });
  }
  // --------------------------------------------------------------- fouls
  // Two opponents ran into each other going after the ball. nx, nz: from a to c; v: how fast
  clash(a, c, nx, nz, v) {
    const { G } = this, b = G.ball; if (!this.loose && !this.missed || a.team === c.team) return; const near = q => hyp(q.x - b.x, q.z - b.z) < 2.4; if (!near(a) || !near(c)) return; const A = this.diving(a), C = this.diving(c); if (A && C) return; let e = a.vx * nx + a.vz * nz > -(c.vx * nx + c.vz * nz) ? a : c; if (A) e = a; if (C) e = c;
    if ((A || C) && e.act.touched) return; const p = e === a ? c : a; if (G.rnd() < (A || C ? .36 : .17) * clamp(v - 1.4, 0, 2) * rash(e) * (G.mine(e) ? .7 : 1)) G.fouls.loose(e, p); // whoever has the ball already may land where he likes
  }
  // --------------------------------------------------------------- one step
  step(dt) {
    const { G } = this, T = this.tie; if (T) { if (G.phase !== 'live') { this.clear(); return; } if (T.man) [T.x, T.z] = this.hands(T.man); if ((T.t += dt) >= TUG) this.held(); return; } if (!this.loose) { if (G.ball.st !== 'free') this.asked.clear(); return; } for (const p of G.p) if (this.tempted(p) && this.dive(p)) break;
  }
  // moves a man who dives, lies there or pulls at the ball
  move(p, a, dt) {
    const { G } = this, x = p.x, z = p.z; if (a.name === 'tie') { a.t += dt; const b = G.ball, k = Math.min(1, dt * 9); if (this.tie) { const x = (this.tie.x + a.ox - p.x) * k, z = (this.tie.z + a.oz - p.z) * k, m = Math.min(1, HAUL * dt / (hyp(x, z) || 1)); p.x += x * m; p.z += z * m; } p.yaw = wrap(p.yaw + clamp(wrap(Math.atan2(b.x - p.x, b.z - p.z) - p.yaw), -9 * dt, 9 * dt)); p.vx = p.vz = 0; if (!this.tie) p.act = null; return; }
    const was = this.gone(a); a.t += dt; if ((a.got || a.tied) && a.t > LIE) a.t = Math.max(LIE, a.t - dt); const d = this.gone(a) - was, m = a.got ? -.3 : .25; p.x = clamp(p.x + a.ux * d, -CT.X - m, CT.X + m); p.z = clamp(p.z + a.uz * d, -CT.Z - m, CT.Z + m); p.vx = (p.x - x) / dt; p.vz = (p.z - z) / dt; p.yaw = wrap(p.yaw + clamp(wrap(a.yaw - p.yaw), -14 * dt, 14 * dt));
    if (!a.hit && a.t >= DOWN) { a.hit = true; G.emit('land', { x: p.x, z: p.z, floor: true }); } if (a.got) this.lies(p, a, dt); else if (a.shove) a.shove.t += dt; if (a.t >= a.end) { p.act = null; p.jc = .35; }
  }
  // where he has the ball, on the floor in front of him or on its way out of his hands, and where that would be after he has let go
  lain(p) { const a = p.act, c = Math.cos(p.yaw), s = Math.sin(p.yaw), S = p.s; if (!a.shove) { const [x, z] = this.hands(p); return [x, CT.B + .02, z]; } const [l, u, f] = shove(a.shove.t, a.shove.at, a.reach).map(v => v * S); return [p.x + c * l + s * f, Math.max(CT.B, u), p.z - s * l + c * f]; }
  // how much of the ball's place is still on the floor in front of him: 1 while he lies on it, less as he gets up with it after a whistle
  ground(p) { return this.diving(p) ? 1 - sm(LIE, UP - .15, p.act.t) : 0; }
}
