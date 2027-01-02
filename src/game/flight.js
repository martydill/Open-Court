// The ball: in the hand, in a pass, or loose against rim, glass and floor.
import { clamp, sm, mix, hyp } from '../math.js';
import { CT, GRAVITY, PRESS, ROW } from './court.js';
import { airY, liftAt } from './jumps.js';
import { tipOut } from './rebounding.js';
import { TIP } from './scramble.js';
import { gathers } from '../animation/passes.js';
import { dribbleTurn, rebound } from './rotation.js';
import { tr } from '../i18n.js';
import { clearBall } from '../animation/trunk.js';
const AHEAD = [0, .06, .12]; // seconds
const CHECK = .55; // what is left of the speed of a shot that was slapped away once it has hit the floor, or half of them would end up out of bounds
const NEAR = 1.4; // how far from the hands that wait for it a pass begins to be drawn toward them, in metres
const SNATCH = .25; // metres: if the place for it in his hands moves farther than that in one step, such as when he passes a rebound that is still over his head, it is brought there the same way
const GATHER = .1; // seconds to bring the ball into both hands, done before a pass leaves them
export class Flight {
  // both: who has the ball in both hands, taken: for how many seconds, and hold: where in them, from where he is
  constructor(G) { this.G = G; this.both = null; this.taken = 0; this.hold = null; this.off = [0, 0]; }
  // A ball in his hands goes round him and not through him, but that is only how it is drawn. b.drawn is where, if not at x, y and z. The game goes on from where it really is, so how a man is
  // built or bends changes nothing in it. as(p, f): calls f, which puts his hands on the ball, with the ball where it is drawn
  // lead: metres to his left, up and in front of him between where the game has the ball and where his arms, the way he stands just now, take it
  lead(p, [l, u, f]) { const c = Math.cos(p.yaw), s = Math.sin(p.yaw); this.G.ball.lead = [c * l + s * f, u, c * f - s * l]; }
  as(p, f, origin = p) { const b = this.G.ball, was = [b.x, b.y, b.z], own = b.own === p, near = was.map((v, i) => v + (b.lead ? b.lead[i] : 0)), q = own ? clearBall(p.rig, origin, near, CT.B, b.st === 'drib') || (b.lead ? near : null) : null; b.drawn = q || b.drawn; if (q) [b.x, b.y, b.z] = q; f(); if (q) [b.x, b.y, b.z] = was; }
  // his rig has moved since: when he turns or jumps fast, a ball that was clear of him needn't be any more
  settle(p, origin = p) { const b = this.G.ball; if (b.own !== p) return; const was = b.drawn || [b.x, b.y, b.z], to = clearBall(p.rig, origin, was, CT.B, b.st === 'drib'); if (!to) return; b.drawn = to; p.rig.along(to.map((v, i) => v - was[i])); }
  // Nobody's ball, falling out of the net or bouncing up where somebody hangs or stands: it slides off him. off: how far it has been moved so far. A pass or a shot is too fast for that
  brush(dt) {
    const { G } = this, b = G.ball, off = this.off, k = Math.exp(-dt * 8), w = off[1] < 0 === off[0] < 0 ? dt * 6 : -dt * 6 /* and a little way round him, or it would stay stuck behind his back */, q = [b.x + off[0] * k + off[1] * w, 0, b.z + off[1] * k - off[0] * w]; let near = false; // it goes on from where it is seen, or it would come out of him on another side each time
    if (!b.own && b.st !== 'pass' && hyp(b.vx, b.vz) < 3.5) for (const t of AHEAD) for (const p of G.p) { if (p.off || hyp(p.x - b.x, p.z - b.z) > .8) continue; q[1] = Math.max(CT.B, b.y + b.vy * t);
      // Leave space for the dunker moving through the falling ball during the blend.
      const a = p.act, margin = a?.dunk && a.done && !a.hg && !a.lost ? .08 : 0;
      const to = clearBall(p.rig, p, q, CT.B + margin, true); if (to) { q[0] = to[0]; q[2] = to[2]; near = true; } } // where it is and where it will be, so that it is out of his way by the time it gets there
    const e = near ? 1 - Math.exp(-dt * 30) : 1; off[0] += (q[0] - b.x - off[0]) * e; off[1] += (q[2] - b.z - off[1]) * e; if (hyp(...off) < .003) { off[0] = off[1] = 0; return; } if (b.own && b.drawn) return; b.drawn = [b.x + off[0], b.y, b.z + off[1]];
    // A tie has no single owner. If the ball clears a diving player's
    // head, both sets of hands must follow the same visible displacement.
    const tie = G.scramble.tie;
    if (tie) {
      const reach = sm(.18, .43, tie.t); // let the arms clear the knees on the way down
      for (const p of tie.men) p.rig.along([off[0] * reach, 0, off[1] * reach]);
    }
  }
  // The same initial state for all the players predicting a rebound.
  // Only the live ball owns the shot, its statistics and the rim timer.
  forecast() {
    const { x, y, z, vx, vy, vz, ax, w } = this.G.ball;
    return { x, y, z, vx, vy, vz, ax, w };
  }
  // The ball can already be rising when the renderer next sees it.
  bounce(b, v, x = b.x, z = b.z) {
    b.impact = { speed: v, age: 0 };
    this.G.emit('bounce', { v, x, z });
  }
  integrate(s, dt, ghost) { // gravity, rim, glass, floor
    const G = this.G, n = 4, h = dt / n, B = CT.B; for (let i = 0; i < n; i++) { s.vy -= GRAVITY * h; s.x += s.vx * h; s.y += s.vy * h; s.z += s.vz * h; const sg = s.z > 0 ? 1 : -1, hz = sg * CT.HZ, dx = s.x, dz = s.z - hz, r = hyp(dx, dz);
      if (s.y > 2.5 && s.y < 4.3 && r < 1.6) { // rim torus
        const cr = CT.R + .009, k = r > 1e-5 ? cr / r : 0, nx = dx - dx * k, ny = s.y - CT.RIM, nz = dz - dz * k, d = r > 1e-5 ? hyp(nx, ny, nz) : 1, R = B + .009;
        if (d < R && d > 1e-5) {
          const ux = nx / d, uy = ny / d, uz = nz / d, vn = s.vx * ux + s.vy * uy + s.vz * uz;
          s.x += ux * (R - d); s.y += uy * (R - d); s.z += uz * (R - d);
          if (vn < 0) {
            rebound(s, ux, uy, uz, -vn, false);
            if (!ghost && G.t - s.rimT > .07) {
              s.rimT = G.t; s.rc = G.t - (s.rl || -9) < .5 ? (s.rc || 0) + 1 : 0; s.rl = G.t;
              if (s.rc > 5) { s.vx += (G.rnd() - .5) * 2.4; s.vz -= Math.sign(s.z) * (1 + G.rnd()); s.vy += .8; s.rc = 0; }
              if (s.shot?.dunk && !s.shot.make) {
                G.hoops.rim[G.hoops.at(hz)].v += -vn * .22;
                if (!s.shot.hit) G.dunks.rebound(s.shot.by.act, s.vx, s.vz);
              }
              if (s.shot) s.shot.hit = true;
              if (-vn > .35) G.emit('rim', { v: -vn });
              if (s.shot && G.phase === 'live') G.sc = 14;
            }
          }
        }
        const bz = hz + sg * .381, q = (bz - s.z) * sg;
        if (Math.abs(s.x) < .915 + B * .5 && s.y > 2.9 - B * .5 && s.y < 3.967 + B * .5 && q < B && q > -.2) {
          if (s.vz * sg > 0) {
            rebound(s, 0, 0, -sg, s.vz * sg, true);
            if (!ghost) { if (s.shot) s.shot.glass = true; G.emit('glass'); }
          }
          s.z = bz - sg * B;
        }
      }
      if (s.y < B && s.vy < 0) {
        s.y = B;
        const v = -s.vy;
        s.vy = v > .5 ? v * .74 : 0;
        s.vx *= .88; s.vz *= .88;
        if (!s.vy && s.w) s.w *= .88; // rolling to a stop
        if (!ghost && v > .7) this.bounce(s, v);
      }
    }
  }
  step(dt) {
    const b = this.G.ball;
    if (b.impact && (b.impact.age += dt) >= .018) b.impact = null;
    // A collision changes the axis for the next step. The angle already
    // travelled in this step still belongs to the incoming spin.
    b.turnAxis = b.ax;
    if (b.st !== 'drib') b.roll = null;
    b.t += dt; if (b.own) { this.carried(b, b.own, dt); return; } this.both = null; if (b.st === 'ref') return; // the referee has it, see feeder.js
    b.spin += (b.w || 0) * dt; if (b.st === 'pass') this.passed(b, dt); else this.loose(b, dt);
  }
  // --------------------------------------------------------------- in somebody's hands
  carried(b, p, dt) {
    // Before replacing the last two dribble samples, keep the speed of
    // the bounce relative to the runner. Only the visible pickup uses it.
    const a = p.act, step = p.dw?.step;
    if (b.st === 'act' && a?.name === 'shot' && a.drib && !a.post && a.sp > .6 &&
        a.pickup === undefined && b.py != null && step > 0) {
      a.bounce = [(b.x - b.px) / step - a.mv[0], (b.y - b.py) / step, (b.z - b.pz) / step - a.mv[1]];
    }
    b.px = b.x; b.py = b.y; b.pz = b.z; b.lead = null; const c = Math.cos(p.yaw), s = Math.sin(p.yaw), at = (l, y, f) => { b.x = p.x + c * l + s * f; b.y = y; b.z = p.z - s * l + c * f; }; // l to his left, f in front of him
    if (b.st === 'drib') this.G.dribble.step(p, dt, at); else if (b.st === 'hold' || b.st === 'pact') { this.held(b, p, at); this.grounded(b, p); this.gather(b, p, dt); } else if (b.st === 'act' && p.act) this.inAction(b, p, dt, at);
    if (b.st === 'pact' && p.act?.name === 'pass') this.windup(b, p, dt);
    if (b.st === 'drib') dribbleTurn(b, p, dt);
    else b.spin += .4 * Math.min(hyp(b.x - b.px, b.z - b.pz), 12 * dt);
    if (b.st === 'drib' || b.st === 'act') this.both = null;
  }
  // Let the wrists take the last bounce into the pass. Carry the
  // displayed ball with the runner, easing it onto the throw before
  // release. This offset only goes to the drawing and hand targets.
  windup(b, p, dt) {
    const a = p.act, end = Math.min(.15, a.rel - .025);
    if (a.t >= end || !(dt > 0) || !gathers(a.kind)) return;
    const was = b.drawn || [b.px, b.py, b.pz];
    const to = [b.x, b.y, b.z], lead = b.lead || [0, 0, 0];
    const velocity = [p.vx, 0, p.vz];
    const carry = Math.exp(-dt * 24) * (1 - sm(.025, end, a.t));
    b.lead = lead.map((d, i) => d + carry * clamp(was[i] + velocity[i] * dt - to[i] - d, -.21, .21));
  }
  // Off the floor or out of the air it comes to his hands in a moment, instead of being there at once. From farther away he has been put somewhere else, and has it already
  gather(b, p, dt) {
    const at = [b.x - p.x, b.y, b.z - p.z], near = hyp(b.x - b.px, b.y - b.py, b.z - b.pz) < 2; if (this.both !== p) { this.both = p; this.taken = near ? 0 : GATHER; } else if (near && hyp(...at.map((x, m) => x - this.hold[m])) > SNATCH) this.taken = 0; this.hold = at; const k = .8 * (1 - sm(0, GATHER, this.taken)); this.taken += dt; if (k <= 0) return;
    const seen = b.drawn || [b.px, b.py, b.pz], to = b.lead && [b.x + b.lead[0], b.y + b.lead[1], b.z + b.lead[2]]; b.x = mix(b.x, b.px + p.vx * dt, k); b.y = mix(b.y, b.py, k); b.z = mix(b.z, b.pz + p.vz * dt, k); if (to) b.lead = [mix(to[0], seen[0] + p.vx * dt, k) - b.x, mix(to[1], seen[1], k) - b.y, mix(to[2], seen[2] + p.vz * dt, k) - b.z]; // where it is drawn comes from where it was drawn
  }
  // he lies on the floor with it, in front of him
  grounded(b, p) { const { scramble: S } = this.G, k = S.ground(p); if (!k) return; const [x, y, z] = S.lain(p); b.x = mix(b.x, x, k); b.y = mix(b.y, y, k); b.z = mix(b.z, z, k); }
  held(b, p, at) {
    const a = p.act, A = p.A, B = A.bp, k = a && a.name === 'pass' ? sm(0, .11, a.t) : 0;
    if (k) {
      const q = this.G.throws.path(p, a, true);
      const l = mix(B[0], q[0], k), y = mix(B[1] * p.s, q[1], k), z = mix(B[2], q[2], k);
      // From over his head it comes down in front of his face.
      const out = B[1] * p.s > q[1] ? Math.max(0, .36 * p.s - z) * sm(1.30, 1.45, y / p.s) * (1 - sm(1.80, 2.05, y / p.s)) * (1 - sm(.12, .30, Math.abs(l))) : 0;
      // Bring a ball held at the hip forward before it crosses his body.
      const around = Math.max(0, .32 * p.s - B[2]) * 2.5 * k * (1 - k);
      this.lead(p, this.G.throws.path(p, a).map((v, i) => (v - q[i]) * k + (i === 2 ? Math.max(out, around) : 0)));
      // The visible hold follows his weight. Fade that same world-space
      // offset as the pass takes over, so the guide hand never snaps back.
      if (a.holdOffset && k < 1) b.lead = b.lead.map((v, i) => v + a.holdOffset[i] * (1 - k));
      at(l, y, z);
      return;
    }
    if (a?.holdOffset) b.lead = a.holdOffset;
    const y = p.yaw + A.tw, c = Math.cos(y), s = Math.sin(y), z = B[2] + Math.max(0, .32 - B[2]) * sm(1.25, 1.45, B[1]) * (1 - sm(1.75, 1.95, B[1])); /* on its way up over his head it passes in front of his face and shoulders */ b.x = p.x + (A.ox || 0) + c * B[0] + s * z; b.y = (B[1] + A.air) * p.s; b.z = p.z + (A.oz || 0) - s * B[0] + c * z; if (!a) { this.G.throws.bring(p, b, at); this.G.arms.bring(p, b, at); }
  }
  // during a shot, layup or dunk: where the captured motion or the drawn path has it, eased in from where it was
  inAction(b, p, dt, at) {
    const G = this.G, a = p.act; if (a.f) G.shooting.motion(p, a, b); else { const r = G.L.ballAt(a.clip || a.name, a.t, [0, 0, 0]), q = G.L.root(a.clip || a.name, a.t, [0, 0, 0]); at((r[0] - q[0]) * p.s, r[1] * p.s + (a.lift ? liftAt(a) : 0), (r[2] - q[2]) * p.s); } if (a.dunk) G.dunks.carry(p, a, b); else if (a.D) { G.finishing.carry(p, a, b); b.lead = p.rig.risen(a.hand); } /* it goes up with his shoulder, and his arm stays as long as it was drawn */ if (b.py == null) return;
    if (a.name === 'layup') {
      const k = 1 - sm(a.t0, a.t0 + .16, a.t);
      if (k > 0) { b.x = mix(b.x, b.px + p.vx * dt * 2, k * .8); b.y = mix(b.y, b.py, k * .8); b.z = mix(b.z, b.pz + p.vz * dt * 2, k * .8); }
    } else {
      const k = (1 - sm(0, a.post ? .26 : .13, a.t)) * .85;
      if (k > 0) {
        // Apply the same gather to the visible post dribble as to the ball in play.
        if (a.post && b.drawn) b.lead = [(b.drawn[0] - b.px) * k, (b.drawn[1] - b.py) * k, (b.drawn[2] - b.pz) * k];
        b.x = mix(b.x, b.px, k); b.y = mix(b.y, b.py, k); b.z = mix(b.z, b.pz, k);
      }
    }
    // A low last bounce can be a metre below the first captured pose.
    // Ease the visible pickup from the last dribble, in stride. Standing
    // plants, incoming lobs and post shots have their own paths.
    const age = a.t - (a.t0 ?? 0);
    const running = a.name === 'layup' ? a.t0 < .4 && a.D?.base !== 'shot' && !a.D?.lob : !a.post && a.sp > .6;
    const end = a.name === 'shot' ? .155 : .11;
    // The descending half of a pump fake also crosses the pickup time.
    if (a.drib && running && age < end && !(a.fake && a.fake.up <= 0)) {
      // An immediate shot after a reset has no previous bounce at his feet.
      if (a.pickup === undefined) {
        const last = b.drawn || [b.px, b.py, b.pz];
        a.pickup = hyp(last[0] - a.x, last[2] - a.z) < 2 ? last : null;
      }
      if (!a.pickup) return;
      const [x, y, z] = a.pickup;
      const from = [x + p.x - a.x, y, z + p.z - a.z];
      const w = 1 - sm(0, end, age);
      b.lead = [b.x, b.y, b.z].map((v, i) => mix(b.lead?.[i] || 0, from[i] - v, w));
      if (a.bounce) {
        // A cubic tangent carries a rising bounce through the first
        // frames and reaches the shot with no offset or residual speed.
        const glide = age / a.rate * (1 - age / end) ** 2;
        for (let i = 0; i < 3; i++) b.lead[i] += clamp(a.bounce[i], -3, i === 1 ? 6 : 3) * glide;
        b.lead[1] = Math.max(CT.B - b.y, b.lead[1]);
      }
    }
  }
  // --------------------------------------------------------------- on its way to a teammate
  passed(b, dt) {
    const G = this.G, q = b.pass, r = q.to; if (q.lob) { G.lobs.step(b, q, dt); return; } q.t += dt; if (G.mine(r) && q.from.team === 0) { const T = Math.max(.07, q.T - q.t), k = Math.min(1, dt * 9); b.vx += (clamp((r.x + (q.ox || 0) - b.x) / T, -17, 17) - b.vx) * k; b.vz += (clamp((r.z + (q.oz || 0) - b.z) / T, -17, 17) - b.vz) * k; } // bends toward the user, who may have moved
    b.vy -= GRAVITY * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (q.floor && !q.hit && b.y < CT.B && b.vy < 0) { q.hit = true; b.y = CT.B; this.bounce(b, -b.vy); b.vy *= -q.floor; } if (this.intercepted(b, q)) return;
    const d = hyp(r.x - b.x, r.z - b.z), late = q.t > q.T + .06; if (d < .52 && b.y < 2.4 * r.s || late && d < 1.0) { if (r.ref) { G.freeThrows.feeder.take(G.freeThrows.cur); G.emit('catch', { x: r.x, z: r.z }); return; } G.throws.caught(r, b); G.give(r, 'hold'); G.emit('catch', { x: r.x, z: r.z });
      if (q.shoot && G.controls.held && G.mine(r)) G.controls.press('shoot');
      return;
    }
    if (late) { b.st = 'free'; b.pass = null; b.shot = null; b.t = 0; } this.outOfBounds();
  }
  // It is seen to leave his hands wherever they are, which is a little off where the game counts it from: see Passing.leaves, and for a layup inAction() above. The difference is gone after a moment
  aside(b) { this.left(b); this.G.arms.leaves(b); if (b.st === 'pass' && b.pass.take) this.met(b, b.pass); }
  left(b) { const q = b.st === 'pass' ? b.pass : b.st === 'free' ? b.shot : null; if (!q || !q.off) return; const k = b.st === 'pass' ? 1 - sm(0, Math.min(.2, q.T * .7), q.t) : 1 - sm(0, .2, b.t); if (k > 0) b.drawn = [b.x + q.off[0] * k, b.y + q.off[1] * k, b.z + q.off[2] * k]; }
  // And it is seen to stop in the hands that wait for it, which go by how he stands, and not to fly on past them to where the game has him catch it
  met(b, { to: p, take: { at } }) {
    const c = Math.cos(p.yaw), s = Math.sin(p.yaw), v = [b.vx - p.vx, 0, b.vz - p.vz], l = Math.hypot(...v); if (l < 1) return; const hands = [p.x + c * at[0] + s * at[2], at[1], p.z - s * at[0] + c * at[2]], d = (b.drawn || [b.x, b.y, b.z]).map((q, i) => q - hands[i]), on = (d[0] * v[0] + d[2] * v[2]) / l, near = sm(-NEAR, -.12, on); if (near <= 0) return;
    b.drawn = hands.map((h, i) => { const along = v[i] / l * on; return h + (d[i] - along) * (1 - near) + Math.min(0, on) * v[i] / l; });
  }
  // each defender gets one try at a pass that comes within reach
  intercepted(b, q) {
    const G = this.G; for (const e of G.p) {
      if (e.team === q.from.team || q.tried.has(e.id) || e.act || e.stun > 0) continue; const d = hyp(e.x - b.x, e.z - b.z); if (d >= .62 || b.y >= 2.15 || q.t <= .05) continue;
      q.tried.add(e.id); const r = G.rnd(), c = .23 * (1.48 - q.from.a.iq / 160) * (e.a.def / 80) * (e.team ? G.D.def : 1.05) * clamp(1.3 - d, .4, 1) * (G.mine(e) ? 1.84 : 1) * (q.lob ? .3 : q.safe ?? 1) * (q.from.has.threader ? .6 : 1) * (e.has.pickpocket ? 1.25 : 1); if (r < c) { e.st.stl++; G.log.stolen(e, q.from === q.to ? null : q.from); G.emit('steal', { by: e.id }); G.say(tr('{name} picks it off', { name: e.name }), e.team ? '' : 'big'); G.throws.caught(e, b); G.give(e, 'hold'); return true; }
      if (!q.lob && r < c * (1 + TIP)) { G.scramble.tipped(e, q); return true; }
    } return false;
  }
  // --------------------------------------------------------------- anybody's ball
  loose(b, dt) {
    const G = this.G, y0 = b.y; if (G.scramble.tie) { G.scramble.pinned(b, dt); return; } this.integrate(b, dt, false); if (b.slapped && (b.y < .2 || b.t > 1.5)) { b.slapped = false; if (b.y < .2) { b.vx *= CHECK; b.vz *= CHECK; } } const sg = b.z > 0 ? 1 : -1; if (y0 > CT.RIM && b.y <= CT.RIM && hyp(b.x, b.z - sg * CT.HZ) < CT.R - .035) G.scoring.basket(sg);
    if (b.net > 0) { b.net -= dt; const f = Math.exp(-9 * dt); b.vx *= f; b.vz *= f; b.x += (0 - b.x) * .04; if (b.vy < -2.6) b.vy += 24 * dt; } // held up by the net
    if (b.y < CT.RIM - .15 && b.vy < 0 && G.freeThrows.missed(b.shot)) return;
    if (b.y < 2.3 && b.vy < 0 && b.shot && !b.shot.done) { b.shot.done = true; if (G.toGo <= 0) { G.finish(); return; } }
    if (G.phase === 'live' && G.scramble.poked && b.y > .6 && b.y < 1.8 && Math.max(Math.abs(b.x) - CT.X, Math.abs(b.z) - CT.Z) > -.7) {
      const touch = G.scramble.poked.p;
      const q = G.p.find(q => !q.off && q.team !== touch.team && q.rt > 0 && hyp(q.x - b.x, q.z - b.z) < .7);
      if (q) b.brush = { touch, time: G.t, team: q.team };
    }
    if (G.goaltending.step() || G.scramble.touch(b)) return;
    if (G.phase === 'live' || G.phase === 'made') {
      const p = this.nearestHands(b);
      if (p) {
        if (!G.putbacks.tip(p) && !tipOut(G, p, b) && !G.scramble.disputed(p, b)) this.pickUp(b, p);
        return;
      }
    }
    this.outOfBounds();
  }
  // who can get a hand on it now, good rebounders first
  nearestHands(b) {
    const G = this.G; let best = null, bd = 9; for (const q of G.p) {
      if (q.off || q.stun > .15 || (G.phase === 'made' && (q.team !== G.poss || b.y > 1.5 || G.mine(q))) || (q.act && q.act.name !== 'block')) continue; if (b.shot && b.shot.by === q && b.t < .55) continue; if (b.t < .16 && b.steal !== q) continue; if (b.shot && !b.shot.done && b.y > CT.RIM - .1 && hyp(b.x, Math.abs(b.z) - CT.HZ) < .5) continue;
      const air = q.act ? airY(q.act) : 0, reach = 2.38 * q.s + air * 1.15, d = hyp(q.x - b.x, q.z - b.z), rk = G.phase === 'live' && b.shot && !b.shot.scored ? (q.a.reb - 65) / 250 + (q.has.glass ? .12 : 0) : 0, rr = (b.y > 1.7 ? .62 : .58) * (1 + rk * .55);
      if (d < rr && b.y < reach && !(b.shot && b.vy > .5 && b.y > 2.6)) { const v = d - (q.act ? .25 : 0) - (q === G.ctrl ? .10 : 0) - rk * .75; if (v < bd) { bd = v; best = q; } }
    } return best;
  }
  // A blocked shot is a miss to be rebounded like any other, though b.shot is gone by then. A pass from before the miss is no assist any more. After a foul on the shot the whistle has gone, and there is nothing to rebound. The shot clock went to 14 if the ball touched the rim, in integrate(); after an airball it goes on from where it was. down: he is on the floor, and stays there
  pickUp(b, p, down = false) {
    const G = this.G, s = b.shot, made = G.phase === 'made', miss = s ? !s.scored && !s.late && s.by : b.blocked, off = miss && p.team === (s || b.blocked).team; if (off && s && !s.hit && s.elapsed && !G.fouls.pending) {
      G.sc = Math.max(0, G.sc - s.elapsed);
      if (!G.sc) { G.officials.expired(); return; }
    }
    if (miss) G.passing.last = null; if (miss && G.phase === 'live' && !G.fouls.pending) {
      if (s && !off && !G.mine(miss)) miss.A.missAt = G.t;
      p.st.reb++; G.log.rebound(p, off); G.emit('rebound', { by: p.id, off });
    }
    if (!down) { G.arms.caught(p, b); p.act = null; } b.shot = null; G.give(p, 'hold'); if (made) { G.sc = 24; G.inbounds.start(p); }
  }
  // somebody in the front row, a photographer or the scorer's table sends a ball back that is no higher than they are
  offTheSeats(b) {
    if (b.y > 1.3) return false; const x = Math.abs(b.x) > ROW.x, low = b.y < PRESS.tall && Math.abs(b.x) > PRESS.from && Math.abs(b.x) < PRESS.to, z = Math.abs(b.z) > (low ? PRESS.z : ROW.z) && Math.abs(b.x) > ROW.gap; for (const [on, at, v] of [[x, 'x', 'vx'], [z, 'z', 'vz']]) if (on) { const s = Math.sign(b[at]); if (b[v] * s > -.8) b[v] = -s * Math.max(.8, Math.abs(b[v]) * .4); } return x || z;
  }
  // it is over the line: the other side throws in
  lost(b) { const { G } = this, t = 1 - (b.last == null ? G.poss : b.last); const had = G.turnovers.had, sc = G.sc;
    const index = G.log.list.length, touch = G.scramble.poked?.p;
    // A fingertip brush after the deflection can be missed in real time.
    const brush = touch && b.brush?.touch === touch && b.brush.time >= G.t - .35 && b.brush.team === t;
    G.log.out(t); G.dead(tr('Out of bounds'), t, b, t === G.poss ? sc : 24);
    G.officials.offer(1 - t, !!brush, () => {
      if (had) had.line.tov += had.team === t ? 1 : -1;
      const out = G.log.list.findIndex((item, i) => i >= index && item.kind === 'out');
      if (out !== -1) G.log.list.splice(out, 1);
      G.log.out(1 - t);
      G.next.t = 1 - t; G.next.sc = t === G.poss ? 24 : sc;
    }); }
  outOfBounds() {
    const G = this.G, b = G.ball;
    if (G.o.solo) {
      if (b.st === 'free' && b.slapped && this.offTheSeats(b)) return;
      if (Math.abs(b.x) > 10.5) { b.x = Math.sign(b.x) * 10.5; b.vx *= -.55; }
      if (Math.abs(b.z) > 18.4) { b.z = Math.sign(b.z) * 18.4; b.vz *= -.55; }
      return;
    }
    const met = b.st === 'free' && this.offTheSeats(b);
    if (G.phase === 'live' && b.st !== 'dead' && (met || b.y < .3) && (Math.abs(b.x) > CT.X + .1 || Math.abs(b.z) > CT.Z + .1)) this.lost(b);
    else if (Math.abs(b.x) > ROW.x + 1 || Math.abs(b.z) > 17.4) {
      b.vx *= -.4; b.vz *= -.4;
      b.x = clamp(b.x, -ROW.x - 1, ROW.x + 1); b.z = clamp(b.z, -17.4, 17.4);
      if (G.phase === 'live') this.lost(b);
    }
  }
}
