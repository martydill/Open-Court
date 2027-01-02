// Moves each player for one step: running, or the shot, pass, dunk or block he is in the middle of.
import { clamp, sm, mix, hyp, wrap } from '../math.js';
import { CT, EDGE } from './court.js';
import { impactStep } from './rim-block.js';
import { releaseStride, coast, offBalance } from './layup-landing.js';
import { lateral } from './rim-contact.js';
import { airY, BLOCK_DRAG } from './jumps.js';
import { EURO, MOVES, moveOf } from '../animation/moves.js';
import { curve } from '../animation/dunks.js';
import { jumperOf } from '../animation/jumpers.js';
import { tr as said } from '../i18n.js'; // tr is a rate of turning here
const BRAKE = 9; // how hard somebody slows down for a line, in m/s²
const OUTWARD = .5; // how much of the way the user steers has to be towards a line before he runs over it with the ball: .5 is 30 degrees
const GYM = [2.3, 2.9]; // how far past the sidelines and the baselines a man can go in practice, in metres
export class Movement {
  constructor(G) { this.G = G; }
  step(p, dt) {
    const G = this.G, own = G.ball.own === p; this.timers(p, own, dt); if (p.act) { this.action(p, dt); if (p.act && !p.act.overlay) { this.sideline(p, G.ball.own === p); return; } }
    // Securing a contested rebound changes who holds the ball, but
    // the airborne hips must finish the same movement as the free jump.
    const board = own && !p.act && G.ball.st === 'hold' && p.board?.a;
    if (board?.both && board.bump && board.t < board.land) {
      this.jump(p, board, dt);
      return;
    }
    G.fatigue.step(p, dt); if (G.phase === 'inb' && G.inbounds.cur.p === p) { G.inbounds.step(p, dt); return; }
    const user = G.mine(p); let w = this.wish(p, dt, user, own); if (own && p.used && G.phase === 'live') w = this.pivot(p, w); if (p.post) w = G.post.back(p, w, dt); if (p.sp && p.sp.half != null) w = G.post.round(p); if (p.bk) w = { x: p.bk.x, z: p.bk.z, face: [0, G.hoop(p.team)], sprint: true };
    G.moves.carry(p, w, dt); const slow = this.slowdown(p, dt); p.want = w; if (p.wind) w.sprint = false; const top = this.topSpeed(p, w, own, slow), free = this.free(p, w, user, own), x = p.x, z = p.z; this.accelerate(p, free ? w : this.mind(p, w, top, user, own), top, dt);
    p.x += p.vx * dt; p.z += p.vz * dt; this.keepIn(p, free, x, z); this.turn(p, w.face, own, dt); if (p.sp) this.spinRound(p, dt); if (G.o.solo) this.keepInGym(p); else this.sideline(p, G.ball.own === p);
    if (p.rt > 0 && !p.rhit && p.rt < .26) G.defense.steal(p);
  }
  timers(p, own, dt) {
    for (const k of ['stun', 'rt', 'chT', 'plant', 'plT', 'burst', 'catchT', 'jc']) p[k] = Math.max(0, (p[k] || 0) - dt); p.missed = Math.max(0, (p.missed || 0) - dt * .2); if (p.got) p.got.t += dt; if (p.board) { p.board.t += dt; p.board.a.t += dt * p.board.a.rate; } if (p.cr) { const q = p.cr; q.t += dt; if (q.go && q.t >= MOVES[q.k].late) this.G.moves.go(p); if (q.t >= q.d) { p.sd = q.b; p.cr = null; } }
    if ((p.sp || p.bk || p.hs) && (!own || p.act)) p.sp = p.bk = p.hs = null; this.G.contact.sway(p, dt);
  }
  // --------------------------------------------------------------- running
  // where he wants to go: the user's stick, or the computer's decision
  wish(p, dt, user, own) {
    const G = this.G, b = G.ball, w = { x: 0, z: 0, face: null, sprint: false, manual: false }, i = G.controls.stick, m = hyp(i.x, i.z); if (G.coaching.now != null) return G.coaching.huddle(p); if (user && m <= .12) {
      // Brake a run the user started. A bump or a landing at rest uses ordinary recovery.
      w.manual = G.playing && !!p.want?.manual && (p.vx !== 0 || p.vz !== 0);
      return this.screens(p) || w;
    }
    if (!G.playing) { if (!user) w.face = G.freeThrows.shooter(p) ? [0, G.hoop(p.team)] : [b.x, b.z]; return G.freeThrows.errand(p) || w; } if (!user) return G.ai.think(p, dt, user) || w;
    // A light touch walks. Full deflection and keyboard input still reach top speed.
    w.manual = true;
    const tilt = clamp((m - .12) / .78, 0, 1), k = tilt * (.65 + .35 * tilt); w.x = i.x / (m || 1) * k; w.z = i.z / (m || 1) * k; w.sprint = i.sprint; const def = G.poss !== p.team || (!b.own && b.st === 'free'); if (def && b.own) { const d = hyp(b.own.x - p.x, b.own.z - p.z); if (d < 5.5 && !i.sprint) { w.face = [b.own.x, b.own.z]; w.shuffle = true; } } if (b.st === 'free' && !i.sprint) w.face = null;
    if (own && p.A.ctx === 'guardDrib' && p.A.who) { const e = p.A.who, a = Math.atan2(e.x - p.x, e.z - p.z) - p.sd * -.75 * p.A.gk; w.face = [p.x + Math.sin(a) * 5, p.z + Math.cos(a) * 5]; } if (own && G.phase === 'live' && b.st === 'hold' && !p.used && m > .2) { b.st = 'drib'; p.drp = 0; } return w;
  }
  // the one man the user plays has said he will set a screen: he does it by himself for as long as the stick is at rest
  screens(p) { const { G } = this, P = G.picks.cur; return G.o.lock && P && P.by === p && G.phase === 'live' && G.ball.own ? G.picks.screener(p) : null; }
  // his dribble is gone: he can turn, but not go anywhere
  pivot(p, w) { return { x: 0, z: 0, sprint: false, face: hyp(w.x, w.z) > .2 ? [p.x + w.x * 5, p.z + w.z * 5] : w.face }; }
  // how much a stepback, a hesitation or a defender caught on a screen is slowed
  slowdown(p, dt) {
    let k = 1; if (p.bk) { p.bk.t += dt; k = p.bk.t < p.bk.d * .8 ? .98 : .3; if (p.bk.t >= p.bk.d) p.bk = null; } else if (p.hs) { p.hs.t += dt; k = p.hs.t < p.hs.d * .70 ? .04 : .8; /* all but a stop, and off again */ if (p.hs.t >= p.hs.d) { p.hs = null; p.burst = .70; } } else if (p.cr && this.G.ball.own === p && MOVES[p.cr.k || 'cross'].plant && p.cr.t < MOVES[p.cr.k].late) k = .1; if (p.hu > 0) k *= .38; return k;
  }
  topSpeed(p, w, own, slow) {
    const G = this.G; if (p.post) return p.post.top * slow; let top = p.a.spd * (p.team === 1 ? G.D.spd : 1); if (!w.sprint) top *= .70; top *= 1 - .20 * G.fatigue.tired(p); if (own && G.ball.st !== 'hold') top *= w.sprint ? .90 : .94; if (p.stun > 0) top *= .22; if (p.burst > 0) top *= 1.16; if (p.act) top *= .35; top *= slow;
    // Limit the requested stride from the first step, even when crossing over from a sprint.
    if (w.shuffle) {
      const dx = w.face[0] - p.x, dz = w.face[1] - p.z;
      const forward = (dx * w.x + dz * w.z) / (hyp(dx, dz) * hyp(w.x, w.z) || 1);
      const slide = 3.65 + .24 * clamp((p.a.def - 70) / 25, -1, 1);
      return Math.min(top, mix(3.15, slide, sm(-1, 0, forward)) + sm(0, 1, forward) * Math.max(0, top - slide));
    }
    if (w.face && !own) { const d = hyp(p.vx, p.vz); if (d > .4) { const fy = Math.atan2(w.face[0] - p.x, w.face[1] - p.z), c = (Math.sin(fy) * p.vx + Math.cos(fy) * p.vz) / d; top = Math.min(top, c < -.3 ? 3.3 : c < .5 ? 3.9 : 9); } } return top; // slower backwards and sideways
  }
  // Metres per second squared. A hard cut first sheds the old stride, then
  // pushes off as speed falls. The same limit applies to both axes together.
  stride(p, w, speed, target, angle) {
    const agility = clamp(1 + .10 * (p.a.spd - 6.2) - .0012 * ((p.pl.lb || 220) - 220), .85, 1.15);
    const braking = 18.5 * agility;
    if (p.halts) return braking;
    // Load the first step, push hardest off the toe, then shorten the
    // impulse as the runner settles into the requested pace.
    const first = (.72 + .28 * sm(0, .75, speed)) * (1 - sm(.75, 3.8, speed));
    const drive = 12 + (w.sprint ? 6 : 3) * first + (w.shuffle ? 2 : 0);
    const push = drive * (1 - .44 * sm(.68, 1, speed / target)) * agility;
    const cut = sm(.15, 1, 1 - angle) * sm(.4, 2, speed);
    return mix(push, braking, Math.max(cut, sm(0, 1, speed - target)));
  }
  accelerate(p, w, top, dt) {
    let tx = w.x * top, tz = w.z * top;
    const target = hyp(tx, tz), dot = tx * p.vx + tz * p.vz;
    p.halts = target < .3;
    const dec = dot < 0 || p.halts, tired = 1 - .25 * this.G.fatigue.tired(p);
    p.strideRate = null;
    if (w.manual && !p.post && !p.sp && !p.hs && !p.act) {
      const speed = hyp(p.vx, p.vz), angle = dot / (speed * target || 1);
      p.strideRate = this.stride(p, w, speed, target, angle) * tired;
      // Brake across the old stride before opening up the new one. Give
      // the plant predictor the very same direction as the applied force.
      const turn = sm(2, 5, speed) * sm(.25, 1, 1 - angle);
      tx *= 1 - .38 * turn;
      tz *= 1 - .38 * turn;
    }
    const dv = hyp(tx - p.vx, tz - p.vz);
    const acc = (p.strideRate ?? (dec ? 17 : 12.5) * tired) * dt;
    p.tox = tx; p.toz = tz;
    if (dv > acc) { p.vx += (tx - p.vx) / dv * acc; p.vz += (tz - p.vz) / dv * acc; if (dec && dv > 5.2 && !p.sq) { p.sq = .8; this.G.emit('squeak', { x: p.x, z: p.z }); } } else { p.vx = tx; p.vz = tz; } p.sq = Math.max(0, (p.sq || 0) - dt);
  }
  turn(p, face, own, dt) {
    const v = hyp(p.vx, p.vz); let ty = p.yaw; if (face && (v < 3.9 || hyp(face[0] - p.x, face[1] - p.z) < 3 || own)) ty = Math.atan2(face[0] - p.x, face[1] - p.z); else if (v > .5) ty = Math.atan2(p.vx, p.vz);
    let dy = wrap(ty - p.yaw); p.heads = face && p.halts ? Math.atan2(face[0] - p.x, face[1] - p.z) : ty; const tr = (p.act ? 9 : v < .5 ? 4.6 : 8.5) * dt; if (v < .5 && !p.act && !own) { const e = Math.abs(dy); p.turn = !(p.turn ? e < .07 : e < .42); if (!p.turn) dy = 0; } else p.turn = false; if (p.act && p.act.name === 'pass') dy = 0; /* he turns to his man: see action */ p.yaw = wrap(p.yaw + clamp(dy * Math.min(1, dt * 13), -tr, tr)); // standing, he only turns once it is far enough to need a step
  }
  // the spin move: once round, over the way he is running
  spinRound(p, dt) {
    const q = p.sp; q.t += dt; const u = clamp(q.t / q.d, 0, 1); if (q.half != null) { p.yaw = wrap(q.y0 + q.half * sm(0, 1, u)); if (u >= 1) this.spun(p, q); return; } const tg = hyp(p.vx, p.vz) > .8 ? Math.atan2(p.vx, p.vz) : q.y0, k = u * u * (3 - 2 * u); q.y0 = wrap(q.y0 + clamp(wrap(tg - q.y0), -4 * dt, 4 * dt)); p.yaw = wrap(q.y0 - q.g * 2 * Math.PI * k); if (u >= 1) this.spun(p, q);
  }
  spun(p, q) { p.sd = p.side = -q.a; p.sp = null; p.drp = 0; }
  // --------------------------------------------------------------- the lines
  // Whom the lines don't stop: the user with the ball, if he steers him straight at one, whoever comes back from a throw-in and whoever fetches the ball for a free throw or after a basket. Running along a line, letting go of the stick or a stepback doesn't take the user out
  free(p, w, user, own) {
    const G = this.G; if (G.o.solo || p.ob || G.phase === 'ft' && G.freeThrows.cur.man === p || G.ai.fetches(p)) return true; if (!(own && user) || p.bk || p.sp) return false;
    const m = hyp(w.x, w.z) * OUTWARD, out = (at, v, L) => Math.abs(at) > L - 2 && v * Math.sign(at) > m; return m > 0 && (out(p.x, w.x, CT.X) || out(p.z, w.z, CT.Z));
  }
  // He sees the line coming and slows down for it, and walks back if something has taken him past the place where he stops
  mind(p, w, top, user, own) {
    if (!this.G.playing) return w; const stay = own && !user ? EDGE.ball : EDGE.stay, one = (at, v, L) => { const s = Math.sign(at) || 1, room = L - stay - Math.abs(at); if (room < 0 && !(own && user)) return s * Math.min(v * s, Math.max(-1, room * 4 - .1)); return s * Math.min(v * s, Math.sqrt(2 * BRAKE * Math.max(0, room)) / (top || 1)); };
    return { ...w, x: one(p.x, w.x, CT.X), z: one(p.z, w.z, CT.Z) };
  }
  // Nobody gets any further out than that by running. x, z: where he was
  keepIn(p, free, x, z) {
    if (p.ob && Math.abs(p.x) < CT.X - .15 && Math.abs(p.z) < CT.Z - .15) p.ob = false; if (free || p.ob) return;
    for (const [k, v, was, L] of [['x', 'vx', x, CT.X], ['z', 'vz', z, CT.Z]]) { const most = Math.max(L - (this.G.playing ? EDGE.stay : .12), Math.abs(was)), s = Math.sign(p[k]); if (Math.abs(p[k]) > most) { p[k] = s * most; if (p[v] * s > 0) p[v] = 0; } }
  }
  // No farther out than so far past the lines, or than x, z, where he was: somebody who jumps from beyond that isn't pulled back in
  within(p, x, z, dx, dz) { const X = Math.max(CT.X + dx, Math.abs(x)), Z = Math.max(CT.Z + dz, Math.abs(z)); p.x = clamp(p.x, -X, X); p.z = clamp(p.z, -Z, Z); }
  // in practice he can walk round the basket stands and up to the walls. How wide the stands are depends on the place
  keepInGym(p) { this.within(p, 0, 0, ...GYM); const wide = this.G.o.stand ?? .95; if (Math.abs(p.x) < wide && Math.abs(p.z) > 14.9) { if (Math.abs(p.z) - 14.9 < wide - Math.abs(p.x)) p.z = Math.sign(p.z) * 14.9; else p.x = (p.x < 0 ? -1 : 1) * wide; } }
  // Out of bounds: a man with the ball has a foot on a line or over it. That goes by where he is and not by how his feet are drawn, so that a pose never changes a game. In the air he may be anywhere
  sideline(p, own) {
    const G = this.G, a = p.act; if (!own || G.o.solo || G.phase !== 'live' || G.toGo <= 0 || Math.abs(p.x) < CT.X - EDGE.foot && Math.abs(p.z) < CT.Z - EDGE.foot || a && !a.overlay && airY(a) > 0) return;
    G.log.write(p.team, said('{name} steps out of bounds', { name: p.name })); G.dead(said('Out of bounds'), 1 - p.team, p); G.officials.offer(p.team, false);
  }
  // --------------------------------------------------------------- shots, passes, dunks and blocks
  action(p, dt) {
    if (p.act.name === 'fall') { this.G.falls.move(p, p.act, dt); return; } if (p.act.name === 'dive' || p.act.name === 'tie') { this.G.scramble.move(p, p.act, dt); return; }
    const G = this.G, a = p.act, own = G.ball.own === p, x = p.x, z = p.z, hang = a.dunk && G.dunks.hang(p, a, dt); if (a.dunk && a.done && !a.lost) G.dunks.bendRim(p, a, dt);
    if (a.out != null) a.out += dt;
    if (!hang && !a.fake) {
      // Keep the approach and rim catch on their original clock. Once clear
      // of the rim, run through the drop faster, easing out at the plant.
      if (a.dunk && a.dropped) {
        // Start from rest on the jump clock and accelerate through the
        // descent. The last partial step continues into the landing.
        const { start, duration } = a.fall;
        a.dt += dt;
        const u = Math.min(1, a.dt / duration);
        const t = start + (a.land - start) * u * u + a.air * Math.max(0, a.dt - duration);
        a.advance = t - a.t;
        a.t = t;
      } else if (a.dunk && a.t > a.off0) {
        const free = a.done && !a.hg && (a.denied && a.lost || a.miss || !(a.protect || a.hang > 0 || a.user && G.controls.held));
        const fall = free ? sm(a.rel, a.rel + .09, a.t) * (1 - sm(a.land - .06, a.land + .03, a.t)) : 0;
        a.advance = dt * mix(a.air, clamp((a.land - a.rel) / .33, a.air, 1.22), fall);
        a.t += a.advance;
      } else if (a.ft && G.controls.hold === a) {
        // Give the user time to react to green before the automatic release.
        // The meter and the hands slow together until the button comes up.
        a.t += dt * a.rate * mix(1, .3, sm(.536, .576, a.t));
      } else a.t += dt * a.rate;
    }
    if (a.down?.entry) {
      // Turn while airborne so the slide continues along the same line.
      a.yaw = (a.dunk ? G.dunks.facing(a, a.t) : a.ea) + a.down.turn * sm(a.rel, a.land, a.t);
    }
    if (a.yaw != null) { const m = (a.D && a.D.spin ? 24 : 12) * dt; p.yaw = wrap(p.yaw + clamp(wrap(a.yaw - p.yaw), -m, m)); }
    if (a.fake) { G.fakes.step(p, a, dt); return; } if (own && !a.seen && !a.done && !a.dunk && !G.mine(p)) G.offense.rethink(p, a); if (p.act !== a) return; if (own && !a.done && !a.ft && (a.name === 'shot' || a.name === 'layup')) G.defense.watch(p, a);
    if (a.name === 'pass') { if (!a.done && a.t >= a.rel) { a.done = true; if (own) G.passing.release(p); } if (a.t >= a.end) p.act = null; return; }
    if (a.name === 'shot') this.jumper(p, a, own, dt);
    else if (a.name === 'layup') this.layup(p, a, own, dt);
    else if (a.name === 'block') this.jump(p, a, dt);
    if (G.o.solo) this.within(p, x, z, ...GYM); else if (a.name !== 'layup') this.within(p, x, z, .3, 0); if (a.land && !a.ft && !a.down?.entry && a.t > a.land && !a.ld) { a.ld = true; G.emit('land', { x: p.x, z: p.z }); } if (a.down && a.land && a.t > a.land && !a.hg) { G.falls.land(p, a); return; } if (a.t >= a.end) { p.act = null; p.jc = .35; }
  }
  // drifts on with what is left of his run, plus the captured movement of the hips
  jumper(p, a, own, dt) {
    const G = this.G, J = jumperOf(a), k = J && J.carry ? Math.max(Math.exp(-a.t * 5.5), J.carry * (1 - sm(a.land, a.end, a.t))) : a.t < .5 ? Math.exp(-a.t * 5.5) : .035, r0 = G.L.root(a.clip, a.t - a.ph, [0, 0, 0]), r1 = G.L.root(a.clip, a.t - a.ph + dt * a.rate, [0, 0, 0]), c = Math.cos(a.yaw), s = Math.sin(a.yaw), gl = a.ft ? 0 : 1, dx = (r1[0] - r0[0]) * .3 * gl, dz = (r1[2] - r0[2]) * .45 * gl;
    p.vx = a.mv[0] * k; p.vz = a.mv[1] * k; const D = !a.ft && moveOf(a).drift; if (D) { const v = D[0] * sm(D[1], D[1] + .16, a.t) * (1 - sm(D[2], a.end, a.t)); p.vx += a.away[0] * v; p.vz += a.away[1] * v; } p.x += p.vx * dt + c * dx + s * dz; p.z += p.vz * dt - s * dx + c * dz; if (!a.done && a.t >= a.rel) { a.done = true; if (own) G.shooting.launch(p); if (G.controls.hold === a) G.controls.hold = null; }
  }
  jump(p, a, dt) {
    const f = Math.exp(-a.t * BLOCK_DRAG);
    p.vx = a.mv[0] * f; p.vz = a.mv[1] * f;
    p.x += p.vx * dt; p.z += p.vz * dt;
    const q = a.bump;
    if (q) {
      // A jumper cannot brake against the court until he lands.
      const step = impactStep(q, dt) * (1 - sm(a.land + .035, a.end, a.t));
      p.x += q.x * step; p.z += q.z * step;
      p.vx += q.x * step / dt; p.vz += q.z * step / dt;
    }
  }
  // a set path to the spot under the rim, then on with what speed is left
  layup(p, a, own, dt) {
    const G = this.G, px = p.x, pz = p.z;
    if (!a.dunk && a.t >= a.rel) {
      if (!a.stride) {
        // Finish the last fraction of the gather before using the
        // horizontal velocity of the last complete airborne step.
        this.approach(p, a);
        releaseStride(a);
      }
      coast(p, a, dt);
    } else if (a.denied?.vx != null) {
      const brake = a.down ? 1 : 1 - sm(a.land - .08, a.land + .10, a.t);
      const q = a.denied, step = impactStep(q, dt);
      p.x += (q.fromX * (dt - step) + q.vx * step) * brake;
      p.z += (q.fromZ * (dt - step) + q.vz * step) * brake;
    } else if (a.t <= a.rel) { this.approach(p, a); a.lx = (p.x - px) / dt; a.lz = (p.z - pz) / dt; }
    else if (a.hg && !a.dropped) {
      const { offset } = a.swing;
      const side = lateral(a);
      p.x = a.hx + a.ux * offset + a.uz * side; p.z = a.hz + a.uz * offset - a.ux * side;
    } else if (a.dropped) {
      // Keep the signed speed through flight, even on the backswing.
      // Brake over the first .12 seconds on the floor.
      const { speed, duration } = a.fall;
      const travel = (t, velocity) => {
        const brake = clamp(t - duration, 0, .12);
        return velocity * (Math.min(t, duration) + brake * (1 - brake / .24));
      };
      const step = v => travel(a.dt, v) - travel(a.dt - dt, v);
      const forward = step(speed), side = a.exit ? step(a.exit.speed) : 0;
      p.x += a.ux * forward + a.uz * side; p.z += a.uz * forward - a.ux * side;
    } else if (a.dunk && (a.lost || a.late || !(a.protect || a.hang > 0 || a.user && G.controls.held))) {
      const prev = a.t - a.advance;
      if (prev < a.rel) { p.x = a.ex; p.z = a.ez; }
      const travel = this.dunkTravel(a, Math.max(prev, a.rel), dt);
      p.x += a.ux * travel; p.z += a.uz * travel;
    } else if (a.dunk) G.dunks.grip(p, a, dt);
    p.z = clamp(p.z, -14.6, 14.6);
    const carry = a.stride || a.down?.entry ? 1 : .5;
    p.vx = (p.x - px) / dt * carry; p.vz = (p.z - pz) / dt * carry;
    if (!a.done && a.t >= a.rel) {
      a.done = true;
      if (own) {
        G.shooting.launch(p);
        if (a.stride) offBalance(a, G.ball);
      }
    }
    if (a.dunk && !a.blocked && !a.lost && a.t > a.rel && a.t < a.rel + .04 && !a.hg) G.hoops.swish(G.hoops.at(G.hoop(p.team)), G.t, G.ball);
  }
  // Continue the approach along its original line, even on a reverse. The slope of
  // along at release is .88. Limit the run-out under the glass and brake as the feet plant.
  dunkTravel(a, prev, dt) {
    if (!a.advance) return 0;
    // Letting go before full extension preserves the speed left after
    // the hands slowed him. Never restart the original approach.
    const speed = a.gripSpeed != null ? a.gripSpeed / a.air
      : .88 * ((a.ex - a.x) * a.ux + (a.ez - a.z) * a.uz) / (a.rel - a.t0);
    if (a.gripSpeed != null) a.th *= Math.exp(-dt * 7);
    // A missed dunk tips the shoulders back while the hips keep moving
    // along the approach. Limit the speed into the slide to 3.2 m/s so
    // even a long takeoff leaves room to stop before the basket support.
    if (a.down?.entry) return clamp(speed * a.air, 0, 3.2) * dt * (a.t - prev) / a.advance;
    // Keep horizontal speed in real seconds even as the descent speeds up.
    // Integrate the brake across the step, including a partial release frame.
    const brake = .16, coast = t => {
      const end = Math.min(t, a.land + brake / 2);
      const planting = Math.max(0, end - (a.land - brake / 2));
      return end - a.rel - planting ** 2 / (2 * brake);
    };
    const before = a.coast || 0;
    a.coast = before + (coast(a.t) - coast(prev)) * dt * a.air / a.advance;
    const distance = t => 1.35 * Math.tanh(speed * t / 1.35);
    // The derivative of the run-out gives the speed still available
    // if the player reaches back for the rim on the next step.
    const end = distance(a.coast);
    const braking = clamp((a.land + brake / 2 - a.t) / brake, 0, 1);
    a.freeSpeed = speed * a.air * (1 - (end / 1.35) ** 2) * braking;
    return end - distance(before);
  }
  along(a, t) { const q = clamp((t - a.t0) / (a.rel - a.t0), 0, 1), e = a.D && !a.dunk ? this.G.finishing.gone(a, t) : q * (1.12 - .12 * q); return [mix(a.x, a.ex, e), mix(a.z, a.ez, e)]; }
  approach(p, a) {
    [p.x, p.z] = this.along(a, a.t); if (!a.eu) return;
    const L = a.eu * curve(EURO.side, a.t, 1); p.x += Math.cos(a.ea) * L; p.z -= Math.sin(a.ea) * L; if (!a.eb && a.t > EURO.back) { a.eb = 1; this.G.contact.jolt(p, -Math.cos(a.ea) * a.eu, Math.sin(a.ea) * a.eu, 3.4); this.G.emit('squeak', { x: p.x, z: p.z }); } // the euro step, one way and back
  }
}
