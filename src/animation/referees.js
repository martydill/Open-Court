// What the three referees do: where each of them stands, when he runs, which signal he gives, and who has the ball while nobody is playing with it.
// Plain logic, no three.js. They only watch, except that the game itself moves the one who gives a free-throw shooter the ball: nothing here changes the game, and all the dice are their own, so it plays out the same with or without them.
import { clamp, hyp, sm, wrap, dice } from '../math.js';
import { CT, PRESS } from '../game/court.js';
export const RAIL = CT.X + .43, LINE = CT.X, BASE = CT.Z + .67; // the lines they run along: outside one sideline, on the other, where the coaches stand, and behind the baselines, in front of the basket's base
const rail = side => side > 0 ? LINE : -RAIL;
const WALK = 1.9, RUN = 6.1, BRAKE = 5.5, NEAR = .72, TAKE = .34; // m/s, m/s, m/s²; how close a player may come before the referee steps aside, in metres; seconds to pick the ball up
const HOLD = { front: [0, 1.10, .35], hip: [-.33, 1.08, .04] }, TOSS = [0, 1.10, .62]; // where the ball is in his hands: to his left, up and in front of him
const TOSSER = .68; // how far from the middle he stands to throw it up
const LEN = { stop: .85, point: 1.5, three: 1.15, timeout: 2, held: 1.7, feed: .6 }; // seconds each signal lasts
const REST = ['behind', 'behind', 'hips', 'front', 'one'];
const ease = (dt, r) => 1 - Math.exp(-dt * r);
export class Referees {
  constructor(seed = 7) {
    this.r = dice(seed); this.men = [0, 1, 2].map(i => ({ i, x: 0, z: 0, yaw: 0, vx: 0, vz: 0, side: i === 1 ? 1 : -1, goal: null, pose: null, sig: null, wait: 2 + this.r() * 4, want: null, face: null })); this.clear();
  }
  // a different game: nothing is left over. lead: who is behind the baseline; the other two are always on opposite sides, and the one on his side trails the play
  clear() { this.lead = 0; this.poss = null; this.way = 1; this.over = 0; this.fresh = true; this.ball = null; this.phase = ''; this.quiet = 0; this.told = null; this.men.forEach((m, i) => { m.side = i === 1 ? 1 : -1; m.goal = m.sig = m.pose = null; }); }
  get trail() { return this.men.find(m => m.i !== this.lead && m.side === this.men[this.lead].side); }
  get slot() { return this.men.find(m => m.i !== this.lead && m.side !== this.men[this.lead].side); }
  role(m) { return m.i === this.lead ? 'lead' : m === this.trail ? 'trail' : 'slot'; }
  // --------------------------------------------------------------- what he tells everybody
  signal(m, n, delay = 0, way = 0) { m.sig = { n, t: -delay, len: LEN[n], way }; m.pose = null; }
  nearest(b, men = this.men) { return men.reduce((a, m) => hyp(m.x - b.x, m.z - b.z) < hyp(a.x - b.x, a.z - b.z) ? m : a); }
  event(n, e, G) {
    if (n === 'cut') this.fresh = true;
    else if (n === 'whistle') { const m = this.nearest(G.ball); this.signal(m, 'stop'); this.told = m; }
    else if (n === 'timeout') { const m = this.told || this.nearest(G.ball); this.signal(m, 'timeout', .1); this.told = null; }
    else if (n === 'held') this.signal(this.told || this.nearest(G.ball), 'held');
    else if (n === 'score' && e.pts === 3 && !e.given) this.signal(this.nearest(G.ball, [this.trail, this.slot]), 'three', .1);
  }
  // --------------------------------------------------------------- where they belong
  // the side the lead works from follows the ball: he goes across under the basket and the other two change jobs without moving far
  roles(G, dt) {
    const F = this.feeding(G); if (F) { this.poss = G.poss; if (F.d !== this.way) this.turnRound(); this.way = F.d; this.men[this.lead].side = F.side; this.over = 0; return; }
    const b = G.ball, d = G.dir(G.poss), L = this.men[this.lead]; if (this.poss === null) { this.poss = G.poss; if (d !== this.way) this.turnRound(); this.way = d; } else if (G.poss !== this.poss) { this.poss = G.poss; if (d !== this.way) this.turnRound(); this.way = d; this.over = 0; }
    const across = G.phase === 'live' && b.z * d > 3 && -b.x * L.side > 2 && Math.abs(L.z) > CT.Z - .3; this.over = across ? this.over + dt : 0; if (this.over > 1.3) { L.side *= -1; this.over = 0; }
  }
  // the ball goes the other way: whoever trailed the play is now ahead of it
  turnRound() { this.lead = this.trail.i; }
  spot(m, G) {
    const b = G.ball, d = this.way, u = b.z * d, I = G.phase === 'inb' && G.inbounds.cur, role = this.role(m); let x = rail(m.side), z; // u: how far up the floor the ball is
    if (role === 'lead') { x = m.side * (G.phase === 'ft' ? 4.3 : clamp(3.3 + (b.x * m.side) * .28, 3.3, 5.2)); z = d * BASE; } else z = d * (G.phase === 'ft' ? role === 'trail' ? 3.4 : 8.4 : role === 'trail' ? clamp(u - 3, -12.6, 3.1) : clamp(u + 2.2, -7.5, 8.3));
    if (I) { if (role === 'lead' ? I.k === 'base' && I.z * d > 0 : I.k === 'side' && I.x * m.side > 0) { const k = role === 'lead' ? 'x' : 'z', at = role === 'lead' ? x : z, off = at - I[k]; if (Math.abs(off) < 1.9) { const w = role === 'lead' ? m.side * Math.sign(m.side * I.x > 3.4 ? -1 : 1) : -d * (I.z * d < -9 ? -1 : 1); if (role === 'lead') x = I.x + w * 1.9; else z = I.z + w * 1.9; } } }
    return [x, z];
  }
  // where he wants to be now
  wish(m, G) {
    const J = G.jumpBall.cur; if (G.phase === 'tip' && J) { const e = J.z < 0 ? -1 : 1; return m.i === 1 ? [J.x + TOSSER + (J.t > .1 ? Math.min(1.9, (J.t - .1) * 2.4) : 0), J.z] : m.i === 0 ? [-RAIL, J.z + 1.5 * e] : [LINE, J.z + 4 * e]; }
    if (this.ball && this.ball.m === m && !this.ball.has) return [G.ball.x + (m.x - G.ball.x) * .1, G.ball.z + (m.z - G.ball.z) * .1];
    if (G.over) return m.goal || [m.x, m.z]; if (G.phase === 'dead') return G.coaching.now != null || G.brk ? [[-1.0, -.2], [-2.7, -2.4], [-2.7, 2.4]][m.i] : [m.x, m.z]; return this.spot(m, G);
  }
  // Out of the way of the play: along the lines, round the corner, and only from inside straight to the nearest one
  route(m, [x, z]) {
    const side = Math.abs(z) < CT.Z, home = Math.abs(m.x) > CT.X - .2, back = Math.abs(m.z) > CT.Z - .2; if (side && Math.abs(x) < CT.X - .5) return [x, z]; // called to the middle of the floor
    if (!side) return (back || Math.abs(m.z) > CT.Z - 2.2 && !home) && Math.sign(m.z) === Math.sign(z) ? [x, z] : home ? [rail(m.x), z] : [rail(m.side), m.z + (z - m.z) * .4];
    if (home && Math.sign(m.x) === Math.sign(x)) return [x, z]; return back ? [x, Math.sign(m.z) * BASE] : [x, m.z + (z - m.z) * .4];
  }
  // --------------------------------------------------------------- moving
  move(m, G, dt) {
    const w = this.wish(m, G), goal = m.goal, far = goal ? hyp(w[0] - goal[0], w[1] - goal[1]) : 9, calm = !(this.ball && this.ball.m === m && !this.ball.has) && G.phase !== 'tip'; if (!goal || !calm || far > (m.still ? 1.1 : .3)) m.goal = w; // he doesn't shuffle after every step of the ball
    const [gx, gz] = m.goal, [tx, tz] = this.route(m, m.goal), left = hyp(gx - m.x, gz - m.z), dx = tx - m.x, dz = tz - m.z, l = hyp(dx, dz) || 1, turn = tx === gx && tz === gz ? 0 : 1.6, busy = G.phase === 'live' || G.phase === 'made' || G.phase === 'inb', top = this.ball && this.ball.m === m && !this.ball.has ? 4.6 : busy ? left > 4 ? RUN : 1.5 + left * .8 : left > 3 ? 3 : WALK, v = Math.min(top, Math.sqrt(2 * BRAKE * Math.max(0, l - .04 + turn))), go = l > .08 || turn; m.still = left < .15;
    let vx = go ? dx / l * v : 0, vz = go ? dz / l * v : 0; const near = [...(G.phase === 'tip' ? [] : G.p), ...this.men].filter(p => p !== m && !p.off); for (const p of near) { const ex = m.x - p.x, ez = m.z - p.z, e = hyp(ex, ez) || 1; if (e < NEAR + .45) { const k = 2.6 * sm(NEAR + .45, NEAR - .2, e); vx += ex / e * k; vz += ez / e * k; } }
    const k = ease(dt, 6.5); m.vx += (vx - m.vx) * k; m.vz += (vz - m.vz) * k; m.x += m.vx * dt; m.z += m.vz * dt; this.keepClear(m);
    const sp = hyp(m.vx, m.vz), b = G.ball, look = m.sig && m.sig.n === 'point' && m.sig.t > 0 ? [m.x - Math.sign(m.x) * 5, m.z + m.sig.way * 2] : G.phase === 'tip' && G.jumpBall.cur ? [G.jumpBall.cur.x, G.jumpBall.cur.z] : [b.x * .8, b.z], to = sp > 2.3 ? Math.atan2(m.vx, m.vz) : Math.atan2(look[0] - m.x, look[1] - m.z), e = wrap(to - m.yaw); if (sp > 2.3 || Math.abs(e) > (sp > .3 ? .05 : .35) || m.turning) { m.yaw = wrap(m.yaw + clamp(e, -5.5 * dt, 5.5 * dt)); m.turning = Math.abs(e) > .06; }
  }
  // not into the seats, the coaches or the base of the basket
  keepClear(m) { m.x = clamp(m.x, -8.3, 7.95); m.z = clamp(m.z, -PRESS.z + .15, PRESS.z - .15); if (Math.abs(m.x) < 1.1) m.z = clamp(m.z, -BASE - .1, BASE + .1); }
  // at free throws the game itself moves the one under the basket, because he gives the shooter the ball: see game/feeder.js
  feeding(G) { const F = G.phase === 'ft' && G.freeThrows.cur; return F && F.ref || null; }
  follow(m, { x, z, yaw, vx, vz }) { Object.assign(m, { x, z, yaw, vx, vz, goal: [x, z], still: hyp(vx, vz) < .15 }); }
  // straight to their places, as the players are after a stoppage
  place(G) { this.ball = null; this.fresh = false; for (const m of this.men) m.sig = null; const J = G.phase === 'tip'; if (J) { this.clear(); this.fresh = false; this.men.forEach((m, i) => { m.side = i === 0 ? -1 : 1; }); this.lead = 2; } else this.roles(G, 0); for (const m of this.men) { m.goal = null; [m.x, m.z] = this.wish(m, G); m.goal = [m.x, m.z]; m.vx = m.vz = 0; m.still = true; m.pose = null; m.yaw = Math.atan2(G.ball.x * .6 - m.x, (J ? G.ball.z : G.ball.z * .7) - m.z); } const F = this.feeding(G); if (F) this.follow(this.men[this.lead], F); if (J) this.ball = { m: this.men[1], has: true, t: 1, at: null, toss: true }; }
  // in front of the scorer's table for the introductions, hands behind them
  lineUp() { this.clear(); this.ball = null; this.men.forEach((m, i) => { Object.assign(m, { x: 7.1, z: (i - 1) * .95, yaw: -Math.PI / 2, vx: 0, vz: 0, still: true, sig: null }); if (!m.pose) m.pose = { n: 'behind', t: 9, len: 1e9, side: i % 2 }; }); }
  // --------------------------------------------------------------- the ball
  // One of them fetches a ball nobody holds once play has stopped, and keeps it until play is on again
  mind(G, dt) {
    const b = G.ball, H = this.ball, J = G.jumpBall.cur, F = this.feeding(G); if (F && F.has) { this.ball = { m: this.men[this.lead], has: true, t: F.t, at: null, feed: true }; return; } if (H && H.feed) { if (b.st === 'pass') this.signal(H.m, 'feed', -.2); this.ball = null; return; } if (H && H.toss) { if (!G.jumpBall.waiting) { if (H.has) { H.has = false; H.let = 0; } if ((H.let += dt) > .5) this.ball = null; } return; }
    const loose = (G.phase === 'dead' || G.over) && !b.own && b.st === 'free'; if (!loose) { this.ball = null; return; } if (!H) { if (b.y < 1.7 && !J && !G.fouls.pending) this.ball = { m: this.nearest(b), has: false, t: 0, at: null }; return; }
    if (!H.has) { if (hyp(H.m.x - b.x, H.m.z - b.z) < .85 && b.y < 1.5) { H.has = true; H.at = [b.x, b.y, b.z]; H.m.sig = null; } } else H.t += dt;
  }
  // Where the ball is if one of them has it: from the floor into both hands, and after a moment onto his hip. Nothing if the game has it
  held(G) {
    const H = this.ball; if (!H || !H.has) return null; if (H.feed) { H.hip = 0; return [G.ball.x, G.ball.y, G.ball.z]; } const { m } = H, s = Math.sin(m.yaw), c = Math.cos(m.yaw), hip = H.toss ? 0 : sm(1.1, 1.7, H.t), up = H.toss ? sm(-.42, 0, G.jumpBall.cur ? G.jumpBall.cur.t : 0) : 0, v = HOLD.front.map((a, k) => a + (HOLD.hip[k] - a) * hip + (TOSS[k] - a) * up - (k === 1 ? .16 * Math.sin(Math.PI * up) : 0)); H.hip = hip; const p = [m.x + c * v[0] + s * v[2], v[1], m.z - s * v[0] + c * v[2]]; if (!H.at) return p; const k = sm(0, TAKE, H.t); return p.map((a, i) => H.at[i] + (a - H.at[i]) * k);
  }
  // --------------------------------------------------------------- every frame
  step(G, dt) {
    if (this.fresh || this.phase !== 'tip' && G.phase === 'tip') this.place(G); this.phase = G.phase; if (!(dt > 0)) return; if (G.phase !== 'tip' && G.phase !== 'dead' && !G.over) this.roles(G, dt); this.mind(G, dt);
    const F = this.feeding(G), shot = !G.ball.own && G.ball.shot, up = shot && shot.pts === 3 && !shot.done && !shot.scored && G.ball.t < 1.6 && !shot.ft; this.up = up ? this.up || this.nearest(shot, [this.trail, this.slot]) : null; // an arm up while a three is in the air
    this.quiet = G.phase === 'live' || G.phase === 'made' ? 0 : this.quiet + dt; for (const m of this.men) {
      if (F && m.i === this.lead) this.follow(m, F); else this.move(m, G, dt); const s = m.sig; if (s && (s.t += dt) > s.len) { m.sig = null; if (s.n === 'stop' && G.phase === 'dead' && G.next && !G.next.ft && !G.next.tip && G.next.t != null && G.coaching.now == null && !G.brk && !(this.ball && this.ball.m === m)) this.signal(m, 'point', 0, G.dir(G.next.t)); }
      if (m.pose && (m.pose.t += dt) > m.pose.len) { m.pose = null; m.wait = 3 + this.r() * 6; } const idle = m.still && hyp(m.vx, m.vz) < .25 && !m.sig && this.up !== m && !(this.ball && this.ball.m === m) && this.quiet > .8; if (m.pose && !idle && m.pose.t < m.pose.len - .5) m.pose.len = m.pose.t + .5; if (!m.pose && idle && (m.wait -= dt * 3) < 0) m.pose = { n: REST[Math.floor(this.r() * REST.length)], t: 0, len: 4 + this.r() * 5, side: this.r() < .5 ? 0 : 1 };
    }
  }
}
