// Decisions with the ball, and spacing and cuts without it.
import { clamp, hyp } from '../math.js';
import { SPOTS, ALT, LANE, beyond, behind } from './court.js';
const PULL = .3; // how much less he thinks of a three off the dribble with a man in front of him
const CATCH = .15; // how much less than usual will do for an open three straight from a pass
const STOP = .35; // how often he pulls up when his way to the basket is shut, each time he thinks about it
const EARLY = 7, GO = .1; // seconds into the possession before he is in any hurry to drive, and how often he goes with no gap to go through
const WIDE = 1.05; // how far round from straight ahead he dribbles in front of the arc, in radians
const LOW = .5; // how often they start with a man in both corners
const PATIENCE = 1.42; // the points a shot has to promise with 24 seconds left
export class Offense {
  constructor(G) { this.G = G; this.way = [1, 1]; this.low = [false, false]; } // way: which way round each team lines up; low: with a man in both corners
  // points a shot from here is worth to this team's style
  val(p, x, z) { const G = this.G; return G.is3(x, z, p.team) ? 3 * (1 + .13 * G.C[p.team][1]) : 2 * (1 - .05 * G.C[p.team][1]); }
  // --------------------------------------------------------------- without the ball
  offBall(p, dt) {
    const G = this.G, I = G.inbounds.cur, away = G.lane.leave(p); if (away) return away; if (G.picks.cur && G.picks.cur.by === p && G.phase === 'live') return G.picks.screener(p); if (G.post.seal && G.post.seal.by === p) return G.post.spot(p); const part = G.plays.move(p); if (part) return part;
    if (G.phase === 'inb' && I && I.p.team === p.team && I.p !== p) { const [x, z] = G.inbounds.target(p), f = hyp(x - p.x, z - p.z); return G.ai.go(p, x, z, { sprint: f > 4, slow: .8, stop: .15, face: f < 3 ? [G.ball.x, G.ball.z] : null }); }
    const h = G.ball.own || (G.ball.pass && G.ball.pass.to) || p, spot = this.spotFor(p, h); return this.cut(p, dt, h, spot) || this.standAt(p, spot);
  }
  // a new trip up the floor: they line up one way or the other way round
  turn(t) { this.way[t] = this.G.rnd() < .5 ? -1 : 1; this.low[t] = this.G.rnd() < LOW; }
  // where he plays, and where he goes when somebody with the ball is there already, as metres across and out from the hoop
  place(p, spots = SPOTS) { const [x, o] = spots[p.role]; return [x * this.way[p.team], o]; }
  // his place on the floor. He gives room to h, who has the ball, and when h goes to the basket the man on the wing slips down to the corner
  spotFor(p, h) {
    const G = this.G; if (h !== p && G.zone.on(1 - p.team)) return G.zone.gaps(p, h); const hx = h.x * G.dir(p.team), ho = G.out(h, p.team), s = this.place(p); if (h === p) return s; if (p.role === 0 && ho < 5) return [clamp(-hx * .5, -3.5, 3.5), 8.1];
    if (hyp(s[0] - hx, s[1] - ho) < 3.0) return this.place(p, ALT); return p.role === 1 && (this.low[p.team] || h.drv > 0 || ho < 6) && hx * s[0] < 9 ? [Math.sign(s[0]) * 7.05, 1.1] : s;
  }
  // now and then he runs to the basket and out the other side, but not while a play is being run for h
  cut(p, dt, h, spot) {
    const G = this.G, t = p.team, d = G.dir(t); if (p.cut) { const c = p.cut; c.t += dt; const [x, o] = c.path[c.i]; if (hyp(p.x - x * d, G.out(p) - o) < .8) c.i++; if (c.i < c.path.length && c.t <= 4.2) return G.ai.go(p, c.path[c.i][0] * d, G.hoop(t) - d * c.path[c.i][1], { sprint: true, slow: .4 }); p.cut = null; p.cutT = (3.5 + G.rnd() * 6) * (1.6 - p.a.iq / 125); return null; }
    if (G.out(h, t) < 11.5 && G.out(p) < 9.5 && (p.cutT -= dt) < 0 && !G.mine(p) && !G.zone.on(1 - t) && !(h !== p && G.coaching.target(t) === h)) { const busy = G.team(t).some(q => q !== p && q.cut); if (!busy && p.role !== 4) { const s = p.x * d > 0 ? 1 : -1; p.cut = { t: 0, i: 0, path: G.rnd() < .65 ? [[s * 1.0, 1.2], [-s * 5.6, 1.0]] : [[s * 3.2, 5.2], spot] }; } else p.cutT = 1.5; } return null;
  }
  // he shifts about a little, but not over the three-point line, nor into the lane
  standAt(p, [sx, so]) {
    const G = this.G, d = G.dir(p.team), wide = sx + Math.sin(G.t * .7 + p.id) * .5; let x = Math.abs(sx) > LANE.x && so < LANE.o ? Math.sign(sx) * Math.max(LANE.x + .15, Math.abs(wide)) : wide, o = so + Math.cos(G.t * .55 + p.id * 2) * .4; if (beyond(sx, so)) [x, o] = behind(x, o);
    const tx = x * d, tz = G.hoop(p.team) - d * o, far = hyp(tx - p.x, tz - p.z); return G.ai.go(p, tx, tz, { sprint: far > 5.5, slow: 1.8, stop: .35, face: far < 2.6 ? [G.ball.x, G.ball.z] : null });
  }
  // --------------------------------------------------------------- with the ball
  handler(p, dt) {
    const G = this.G, b = G.ball, t = p.team, d = G.dir(t), hz = G.hoop(t), o = G.out(p), op = G.spacing.openness(p); p.holdT = (p.holdT || 0) + dt; if (G.phase === 'made') G.phase = 'live'; const plan = G.tactics.plan(t);
    p.think = (p.think || 0) - dt; if (o > 9 && G.phase === 'live' && G.tactics.left < .9 && !plan.keep && !p.act && !G.moves.busy(p)) { G.shooting.shoot(p); return null; } // from wherever he is, before it is too late
    if (p.used) return this.stuck(p, op); if (p.post) return G.post.play(p, dt, op, plan); const fooled = G.t - p.sold < .8; if (b.st === 'hold' && (p.holdT > (this.set(p, op) ? .6 : .22) || fooled) && G.phase === 'live') { if (!fooled && this.closeout(p) && this.fake(p)) return null; b.st = 'drib'; p.drp = 0; if (fooled) p.drv = 1.6; } if (o > 13 && this.outlet(p)) return null;
    if (o > 10.5) return G.ai.go(p, clamp(p.x * .7, -3, 3), hz - d * 8.6, { sprint: op > 2 && o > 13 || G.C[t][0] > .3 && o > 11.5 && p.en > .3 || plan.hurry || G.toGo < 8, slow: 1 }); // bring it up the floor
    const act = p.think < 0 && !p.act && !G.moves.busy(p) ? this.decide(p, op, plan) : undefined; if (act !== undefined) return act; const K = G.picks.cur; if (K && K.h === p) { const w = this.useScreen(p, K, dt); if (w) return w; }
    if (p.drv > 0) return this.drive(p, op, dt); p.drv = 0; const r = p.pr || this.side(p); return G.ai.go(p, r[0] * d, hz - d * r[1], { slow: 2.2, stop: .5, face: [0, hz] });
  }
  // he has just caught it, open behind the arc: he looks at the basket before he puts it on the floor. In a play he goes on with it
  set(p, op) { const G = this.G; return !G.plays.running(p.team) && G.ball.st === 'hold' && op > 1.5 && G.dh(p) < 9 && G.is3(p.x, p.z, p.team); }
  // bigs outlet to the point guard after rebounds
  outlet(p) {
    const G = this.G; if (!(p.role > 1 && p.holdT > .45 && p.think < 0)) return false; p.think = .3; const risk = q => G.spacing.laneRisk(p, q), q = G.team(p.team).filter(q => q.role < 2).sort((a, c) => risk(a) - risk(c))[0]; if (!(risk(q) < .5 && hyp(q.x - p.x, q.z - p.z) < 14)) return false; G.passing.pass(p, q); return true;
  }
  // points he thinks a shot from where he stands is worth, more for a three and less for a two if he is fond of threes. He misjudges it a little, a clever player less
  worth(p, op, plan) { const G = this.G; return (1 + (p.mis || 0) * (105 - p.a.iq) / 100 * .42) * G.shooting.odds(p, p.x, p.z, clamp(1.15 - op / 1.9, 0, .9)) * this.val(p, p.x, p.z) * (G.is3(p.x, p.z, p.team) ? plan.three * (.99 + .14 * p.leans.three) : plan.two * (1 - .07 * p.leans.three)) * (G.ball.st === 'drib' && G.is3(p.x, p.z, p.team) ? 1 - PULL * clamp((2.2 - op) / 1.1, 0, 1) : 1) * (1 - .25 * G.fatigue.tired(p)); }
  // the least he will settle for, less when he is hot. A team is choosy with a fresh clock, less so as it runs down
  least(p, left) { const cs = this.G.C[p.team], gone = 24 - left; return PATIENCE - (this.G.coaching.pushing(p.team) ? .17 : 0) - .08 * Math.max(0, this.G.heat.of(p)) - .05 * cs[0] - gone * (.012 + .006 * cs[0]) - Math.max(0, gone - 8) * .045; }
  // A few times a second: shoot, pass, call for a screen, drive or make a move. Undefined means carry on as he was; anything else is where to go.
  decide(p, op, plan = this.G.tactics.plan(p.team)) {
    const G = this.G, S = G.spacing, iq = p.a.iq, cs = G.C[p.team], dh = G.dh(p), left = G.tactics.left, el = 24 - left, keen = 1 + .8 * p.leans.drive, shoot = () => { G.shooting.shoot(p); return null; }; p.mis = G.gs(); p.think = .16 + G.rnd() * .2 + (80 - iq) * .0022;
    const star = G.coaching.target(p.team); if (star && star !== p && !plan.keep && this.feed(p, star)) return null;
    if (plan.keep || plan.wait && left > plan.wait && !G.plays.running(p.team)) return this.stall(p, op, dh, plan); if (!G.plays.running(p.team) && G.post.feed(p)) return null;
    const urgent = left < (plan.wait ? 3.2 : 5), ev = this.worth(p, op, plan), th = urgent ? .25 : this.least(p, left) - (plan.hurry ? .25 : 0) - (star === p ? .1 : 0) - (G.plays.meant(p) ? .25 : 0) + G.plays.patience(p, left) - (this.set(p, op) ? CATCH : 0), clear = S.lane(p); if (p.lane > 2) return shoot();
    if (dh < 2.3 || dh < 3.7 && (clear > .16 || p.drv > 0 && G.rnd() < .4)) return shoot(); if (dh < 9.6 && ev * (p.team ? G.D.ai : 1) > th + G.rnd() * .14 && (el > 1.6 || op > 2.4)) return !urgent && this.fake(p, op) ? null : shoot();
    const part = G.plays.act(p); if (part !== undefined) return part; const up = G.lobs.target(p); if (up && G.rnd() < iq / 900) { G.passing.pass(p, up); return null; }
    const [mate, mv] = this.bestMate(p, plan); if (p.drv > 0 && dh > 2.6 && dh < 4.9 && clear < .22 && hyp(p.vx, p.vz) > 2 && G.rnd() < .34 * p.a.fin / 75) return shoot(); if (p.drv > 0 && dh > 3.4 && dh < 6.4 && clear < .3 && op > .8 && G.rnd() < STOP * (p.a.mid - 45) / 35 * plan.two * (1 - .5 * p.leans.three)) return shoot(); const K = G.picks.cur; if (K && K.h === p && K.st !== 'roll' && K.st !== 'pop') return K.st === 'go' ? { x: 0, z: 0, face: [0, G.hoop(p.team)], sprint: false } : null;
    if (mate && p.holdT > .55 && (mv > Math.max(ev + .12, th - (p.drv > 0 && clear < .4 ? .3 : .08)) || (p.holdT > 3.2 && G.rnd() < .10 && S.laneRisk(p, mate) < .35))) { G.passing.pass(p, mate); return null; }
    // eager: early on he waits for something better than half a gap
    const eager = plan.hurry || plan.wait || star === p || this.numbers(p) ? 1 : clamp(.05 + (el - EARLY) * .07 + .12 * cs[0], G.coaching.pushing(p.team) ? .6 : .04, 1); let go = clear > .34 && dh < 10.5 ? (.16 + clear * .38) * (1 + .45 * cs[4]) * eager * keen : 0;
    if (urgent && dh < 11) { if (dh > 8.6 && left > 1.6) go = 1; else return shoot(); } if (!p.drv && dh < 10 && p.holdT > .7 && G.rnd() < GO * (1 + .7 * cs[4]) * (p.a.han / 75) * eager * keen) { go = 1; if (op < 1.7) this.crossTo(p, .7); } if (go && G.rnd() < go) p.drv = 1.7;
    if (!p.drv && G.post.wants(p, plan)) { G.post.start(p); return null; } if (!p.drv && el > 5 && el < 17 && dh > 5.5 && !plan.hurry && !plan.wait) G.post.look(p); this.makeRoom(p, op, dh, el, eager * keen); this.wander(p);
  }
  // the play is for somebody else: get him the ball while there is time to run it
  feed(p, star) { const G = this.G; if (p.drv > 0 || p.holdT < .4 || G.tactics.left < 4 || G.out(star) > 10.5 || G.spacing.laneRisk(p, star) > .4) return false; G.passing.pass(p, star); return true; }
  // a fast break: fewer than three of them are back
  numbers(p) { const G = this.G; return G.team(1 - p.team).filter(e => G.dh(e, p.team) < G.dh(p) + .5).length < 3; }
  // Where he keeps his dribble: outside the arc, on the side of the floor where he got the ball, so that the others keep their places
  side(p, a = Math.atan2(p.x * this.G.dir(p.team), Math.max(this.G.out(p), .1)), r = 7.9) { a = clamp(a, -WIDE, WIDE); return p.pr = [Math.sin(a) * r, Math.cos(a) * r]; }
  // now and then he takes it somewhere else, more often towards the middle than away from it
  wander(p) { const G = this.G, r = p.pr || this.side(p); if (G.rnd() > .8) this.side(p, Math.atan2(r[0], r[1]) * .8 + (G.rnd() - .5) * 1.1, 7.6 + G.rnd() * .8); }
  // Letting the clock run: he keeps the ball away from the basket, and gives it up when somebody comes for it
  stall(p, op, dh, plan) {
    const G = this.G, risk = q => G.spacing.laneRisk(p, q), free = q => G.spacing.openness(q) - risk(q) * 3; p.drv = 0; if (!plan.keep && dh < 2.3 && G.spacing.lane(p) > .5 && op > 1.6) { G.shooting.shoot(p); return null; } // unless he finds himself alone under it
    if (op < 1.3 && p.holdT > .8) { const q = G.team(p.team).filter(q => q !== p && G.out(q) < 11 && risk(q) < .25).sort((a, b) => free(b) - free(a))[0]; if (q && free(q) > op + .4) { G.passing.pass(p, q); return null; } } if (G.rnd() < .3) p.pr = null; this.wander(p);
  }
  // --------------------------------------------------------------- fakes, and second thoughts
  // is his man running at him as he catches it?
  closeout(p) { const G = this.G, g = G.guard(p), x = p.x - g.x, z = p.z - g.z, d = hyp(x, z) || 1; return d > .9 && d < 2.6 && (g.vx * x + g.vz * z) / d > 1.4 && G.rnd() < .45 * p.a.iq / 75; }
  // up with the ball to get a man off his feet, when there is one near enough and a shot to believe in
  fake(p, op) {
    const G = this.G, dh = G.dh(p), skill = G.is3(p.x, p.z, p.team) ? p.a.three : p.a.mid; if (dh < 4.9 || dh > 8.4 || skill < 66 || G.tactics.left < 5 || p.fakes > 1 || G.t - p.sold < 1.2 || op != null && (op > 1.9 || op < .6 || G.rnd() > .40 * p.a.iq / 75) || hyp(p.vx, p.vz) > 3) return false;
    G.shooting.shoot(p); G.fakes.start(p); return true;
  }
  // he has picked up his dribble: shoot if it is any good, or find somebody
  stuck(p, op) {
    const G = this.G, face = { x: 0, z: 0, face: [0, G.hoop(p.team)], sprint: false }; if (p.think > 0 || p.act || G.phase !== 'live') return face; p.think = .12; const plan = G.tactics.plan(p.team), left = G.tactics.left, dh = G.dh(p), risk = q => G.spacing.laneRisk(p, q);
    if (!plan.keep && dh < 9.6 && (G.t - p.sold < .8 || this.worth(p, op, plan) > this.least(p, left) - .1 || left < 3 || p.holdT > 2.6 || p.lane > 2)) { G.shooting.shoot(p); return null; }
    const [mate, mv] = this.bestMate(p, plan), q = mate && risk(mate) < .4 && mv > .6 ? mate : G.team(p.team).filter(q => q !== p && G.out(q) < 11.5).sort((a, b) => risk(a) - risk(b))[0]; if (q && (risk(q) < .5 || p.holdT > 2)) { G.passing.pass(p, q); return null; } return face;
  }
  // halfway into a shot or a layup the way is shut and somebody else is open
  rethink(p, a) {
    const G = this.G; if (a.t < (a.name === 'layup' ? .55 : .24)) return; a.seen = true; if (a.ft || G.o.solo || G.tactics.left < 1.2) return; const { c } = G.defense.contest(p); if (c < .5) return;
    const [q, mv] = this.bestMate(p), mine = G.shooting.odds(p, p.x, p.z, c, a.name === 'layup') * this.val(p, a.x, a.z); if (q && mv > mine + .15 && G.spacing.laneRisk(p, q) < .4 && G.rnd() < p.a.iq / 130) G.fakes.passOut(p, q);
  }
  // the teammate whose shot would be worth most, if the pass gets there
  bestMate(p, plan = this.G.tactics.plan(p.team)) {
    const G = this.G; let best = null, bv = 0; for (const q of G.team(p.team)) { if (q === p || q.ob || G.out(q) > 10.5 || !G.plays.sees(p, q)) continue; const v = G.shooting.odds(q, q.x, q.z, clamp(1.15 - (G.spacing.openness(q) - .45) / 1.9, 0, .9), G.dh(q) < 2.4) * this.val(q, q.x, q.z) * (G.is3(q.x, q.z, q.team) ? plan.three : plan.two) * (1 - G.spacing.laneRisk(p, q) ** 2 * .95); if (v > bv) { bv = v; best = q; } } return [best, bv];
  }
  // a screen, a stepback or a crossover
  makeRoom(p, op, dh, el, eager = 1) {
    const G = this.G, idle = () => !p.drv && !G.picks.cur; if (idle() && el > 5 && el < 18 && dh > 5.8 && dh < 10.2 && p.holdT > .6 && G.rnd() < .13 * (1.1 - .5 * G.C[p.team][4]) * (p.a.iq / 75)) G.picks.call(p);
    else if (idle() && op < 1.6 && dh > 5 && dh < 8.4 && p.a.three > 70 && G.rnd() < .07 * (1 + p.leans.step)) { G.moves.stepback(p); p.think = .30; } else if (idle() && op < 1.6 && dh < 10 && G.rnd() < .15) { this.crossTo(p, .5); if (G.rnd() < .7 * eager) p.drv = 1.5; }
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
