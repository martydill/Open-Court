// Contests, rebounds and steals on a man: where his arms, trunk and legs are. What each looks like is in animation/contests.js, boards.js and steals.js.
// All of it only shows what the game has decided, with dice of its own, so none of it changes a game. The one exception is bring: where a rebound is on its way down.
import { clamp, dice, sm, mix, hyp } from '../math.js';
import { give } from './pressure.js';
import { GRAVITY } from './court.js';
import { airY, blockTravel } from './jumps.js';
import { curve } from '../animation/dunks.js';
import { CONTESTS, SLAP, HANDS_UP, palmAt, chooseContest, chooseHandsUp } from '../animation/contests.js';
import { BOARDS, DOWN, WAITING, chooseBoard } from '../animation/boards.js';
import { REACHES, LANE, chooseReach } from '../animation/steals.js';
const GRIP = [.142, .085], BOTH = [0, 1], REACH = .56, HIGH = .605, FULL = .625, CHEST = 1.50, TOP = .47, BACK = .46, MEET = .62, RISE = 13, LET = 7, HIGHER = .09, LOWER = .14, NEARER = .12, QUICK = 17, PAST = .6, sign = i => i ? -1 : 1; // HIGHER and LOWER: how much higher or lower than the game has him a man is drawn who goes up for a shot, so that his arm is straight as he meets it, and NEARER the maximum adjustment from the point of impact to the palm, in metres; QUICK: how fast his arm can turn at the shoulder, in radians a second. PAST: how far his hand goes on to the side after a slap, out from between the shooter's arms. REACH: from the shoulder to the wrist, with the elbow a little bent; HIGH: for a hand held straight up, where a bent elbow would only bow out to the side; FULL: with a straight arm (he aims a little past that at a ball in the air, because he is still going up); TOP: when he is highest; BACK: seconds for a reach and the way back; MEET: how far off he meets a pass that goes by; RISE and LET: how quickly his hands go up to a rebound, and let go of one he does not get, as a share of the way in a second
const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2], unit = v => { const l = Math.hypot(...v) || 1; return v.map(q => q / l); }, flat = (v, n) => { const d = dot(v, n); return unit(v.map((q, k) => q - n[k] * d)); }, blend = (a, b, k) => a.map((v, j) => mix(v, b[j], k)), swept = (o, a, b, k, l = k) => { const u = a.map((v, j) => v - o[j]), w = b.map((v, j) => v - o[j]), m = Math.hypot(...u) || 1, n = Math.hypot(...w) || 1, c = clamp(dot(u, w) / m / n, -1, 1), an = Math.acos(c), s = Math.sin(an); if (s < .02) return blend(a, b, k); const p = Math.sin(an * (1 - k)) / s / m, q = Math.sin(an * k) / s / n, R = mix(m, n, l); return o.map((v, j) => v + (u[j] * p + w[j] * q) * R); } /* from a to b round o, and not straight past it */, key = (K, t) => [1, 2, 3].map(i => curve(K, t, i));
const stretch = u => mix(REACH, HIGH, sm(.15, .50, u)); // how far from the shoulder a hand may be, u above it
const raise = u => { const k = sm(-.15, .25, u); return [mix(.55, .45, k), mix(-.65, -.15, k), mix(-.40, .40, k)]; }; // where the elbow points with the hand u above the shoulders: down and back, and out in front once it is up
// The nearest places on a line from o along w, between a and b, and on the one from A to B; and how far along the first
const nearest = (o, w, a, b, A, B) => { const v = B.map((x, j) => x - A[j]), c = o.map((x, j) => x - A[j]), C = dot(v, v) || 1e-9, k = dot(w, v), D = dot(w, c), E = dot(v, c), den = C - k * k; let t = clamp(den > 1e-9 ? (k * E - C * D) / den : a, a, b); const s = clamp((k * t + E) / C, 0, 1); t = clamp(k * s - D, a, b); return [o.map((x, j) => x + w[j] * t), A.map((x, j) => x + v[j] * s), t]; };
export class Arms {
  constructor(G) { this.G = G; this.pick = null; this.r = dice(7); } // r: dice of its own, as the ones for gestures move the ball in a man's hands. pick: { kind, side }, to show one of them whatever the moment
  // Which of these he is doing, if any, and what it asks of his trunk and legs. f.arm keeps it for hands()
  body(f, dt) {
    const { p, a } = f; if (p.rq && (p.rq.t += dt) > BACK) p.rq = null;
    // A dunker still hanging after a block has no shot left to contest.
    if (p.up && (p.up.of.act !== p.up.act || p.up.act.denied && !p.up.act.lost)) p.up = null;
    const w = f.arm = this.jumping(f) || this.landing(f) || (a || p.emo || p.stun > .2 && !p.rq || p.off ? null : this.reaching(f) || this.inTheLane(f) || this.handUp(f, dt) || this.settling(f, dt) || this.waiting(f)); return w && w.body;
  }
  hands(f) { this[f.arm.hands](f, f.arm); }
  // --------------------------------------------------------------- off the floor
  jumping(f) {
    const { p, a } = f; if (!a || a.name !== 'block' || a.one != null) return null; const s = a.show ||= this.show(p, a), T = s.board ? BOARDS : CONTESTS, D = T[s.kind], g = s.side, v = K => K ? curve(K, a.t, 1) : 0, up = sm(.16, .34, a.t) * (1 - sm(.66, .84, a.t)), q = this.slapping(p, a), e = q ? sm(SLAP.draw[0], .03, q.T) * (1 - sm(.10, .34, q.u)) * (a.far ??= this.far(p, a, q, g)) : 0; p.down = { D, s, t: 0, swat: a.hit && a.on };
    // Load before takeoff. Stay low on landing to change direction again.
    const gather = 1 - sm(.11, .23, a.t), land = sm(.64, a.land, a.t);
    return { hands: 'inTheAir', D, s, t: a.t, slap: q, body: { twist: -(v(D.twist) + SLAP.turn * e) * g, lean: v(D.lean) + SLAP.lean * e, bend: (v(D.bend) + SLAP.bend * e) * g, sink: .14 * gather + .12 * land, bow: .18 * gather + .12 * land, shrug: (D.two ? .5 : .28) * up + SLAP.shrug * e, legs: this.legs(D, s, a.t), turn: this.face(a.t), feet: null } };
  }
  // back on the floor without the ball: his arms hang until the jump has faded out of the rest of him
  settling(f, dt) { const { p } = f, q = p.down; if (!q) return null; if (f.own || (q.t += dt) > .30) { p.down = null; return null; } return { hands: 'hang', D: q.D, g: q.s.side, k: 1 - sm(.14, .30, q.t), body: null }; }
  hang(f, { D, g, k }) { const near = g > 0 ? 0 : 1; for (const i of BOTH) { const K = key(i === near || D.two ? D.arm : D.off, 1); this.arm(f, i, K, [.55, -.60, -.30], k, 26, palmAt(D.palm, K[1])); } }
  // the man in the clip comes down with his side to where he was going: turned back, he keeps his chest to it
  face(t) { return -this.G.L.facing('block', t); }
  legs(D, s, t) {
    const [a, b, c, d] = [1, 2, 3, 4].map(i => curve(D.legs, t, i));
    const toe = .24 * sm(.27, .43, t) * (1 - sm(.54, .72, t));
    return s.side > 0 ? [a, b, c, d, toe] : [c, d, a, b, toe];
  }
  // up for a rebound if nobody has the ball, or else at the man who does
  show(p, a) {
    const { r } = this, c = a.both ? this.bounce(p, a) : this.shot(p);
    // Choose the shoulder at takeoff, before the backswing. A dunker
    // can carry the ball across the defender's body during the jump.
    const h = this.G.ball.own;
    if (!a.both && h?.act?.name === 'layup' && !h.act.done) {
      const t = this.G.defense.left(h.act);
      if (t > 0 && t < .56) {
        const [x, , z] = this.G.defense.due(h, h.act, t);
        const [dx, , dz] = blockTravel(p, t);
        const side = Math.cos(a.yaw) * (x - p.x - dx) - Math.sin(a.yaw) * (z - p.z - dz);
        if (Math.abs(side) > .09) c.side = Math.sign(side);
      }
    }
    const show = { board: !!a.both, kind: a.both ? chooseBoard(c, r) : chooseContest(c, r), side: c.side, ...this.pick };
    if (a.both && p.down?.s.board && p.down.t < .30) show.again = true;
    if (a.both && c.near < 1.4) {
      // Remember the opponent's side through the catch and landing.
      const e = c.rival;
      show.opponent = e;
      show.crowd = 1 - sm(.76, 1.4, c.near);
      show.rival = Math.sign(Math.cos(a.yaw) * (e.x - p.x) - Math.sin(a.yaw) * (e.z - p.z)) || c.side;
    }
    return show;
  }
  // what there is to go by when he jumps at a shot. front: 1 between him and the hoop, -1 straight behind him; wide: how far to one side the ball is
  shot(p) {
    const { G } = this, b = G.ball, h = b.own, c = Math.cos(p.yaw), s = Math.sin(p.yaw), l = c * (b.x - p.x) - s * (b.z - p.z), hand = p.pl.left ? 1 : -1, side = Math.abs(l) > .14 ? Math.sign(l) : hand; if (!h) return { d: 1, front: 1, wide: Math.abs(l), side, lay: 0, chasing: 0 };
    const hz = G.hoop(h.team), dx = p.x - h.x, dz = p.z - h.z, d = hyp(dx, dz), front = (dx * -h.x + dz * (hz - h.z)) / ((d || 1) * (hyp(h.x, hz - h.z) || 1)), v = hyp(p.vx, p.vz); return { d, front, wide: Math.abs(l), side, lay: h.act && h.act.name === 'layup' ? 1 : 0, chasing: v > 2.4 && front < .25 ? 1 : 0 };
  }
  // and when he goes for a rebound: where the ball will be when he is highest. near: how far off the next man on the other side is; tip: his own side missed, and he is close enough to put it back up
  bounce(p, a) {
    const { G } = this, b = G.ball, T = Math.max(0, TOP - a.t) / a.rate, x = b.x + b.vx * T - p.x - a.mv[0] * T * .7, z = b.z + b.vz * T - p.z - a.mv[1] * T * .7, c = Math.cos(a.yaw), s = Math.sin(a.yaw), l = c * x - s * z, hand = p.pl.left ? 1 : -1;
    const [near, rival] = G.acting.nearest(p);
    return { wide: Math.min(.6, Math.abs(l)), behind: -(s * x + c * z), near, rival, tip: b.shot && b.shot.team === p.team && G.dh(p) < 2 ? 1 : 0, side: Math.abs(l) > .08 ? Math.sign(l) : hand };
  }
  // --------------------------------------------------------------- a hand on somebody's shot
  // the ball has just left it, or him. at: where it was; by: whose shot it was
  hit(p, b, by) { const a = p.act; if (!a) return; a.on = by; a.past = this.beside(p, by); a.hit = { t: null, at: [b.x, b.y, b.z], v: [b.vx, b.vy, b.vz], an: Math.atan2(b.vx, b.vz) }; b.hand = { p, a, off: null }; }
  // which way his hand goes on past the shooter's: to the outside of the arm that had the ball, where the other one isn't
  beside(p, by) { const r = by && by.rig, a = by && by.act; if (!a || a.hand == null || r.sx == null) return null; const [l, h] = [0, 1].map(i => r.bone(i ? 'R Hand' : 'L Hand', [0, 0, 0])), k = a.hand ? 1 : -1, x = (h[0] - l[0]) * k, z = (h[2] - l[2]) * k, u = by.x - p.x, w = by.z - p.z, d = hyp(u, w) || 1, side = Math.sign(-x * w + z * u) || 1; return [-w / d * side, 0, u / d * side]; }
  // He is about to get to a shot, or has. T: seconds until he does, u: seconds since. If the shooter thinks better of it he only has his hand up
  slapping(p, a) {
    // The shooter can move before or after the blocker in this step. Start the follow-through
    // from the first pose they share after contact, so neither order skips the contact frame.
    if (a.hit) {
      a.hit.t ??= a.t;
      return { T: 0, u: (a.t - a.hit.t) / (a.rate || 1), at: a.hit.at, v: a.hit.v, an: a.hit.an };
    }
    const q = a.goes, b = this.G.ball; if (!q) return null; const o = q.a, T = this.G.defense.left(o); if (q.p.act !== o || b.own && b.own !== q.p || o.done) { a.goes = null; return null; }
    return { T, u: 0, at: q.due ? q.due(T) : this.G.defense.due(q.p, o, Math.max(0, T)), v: null, an: q.an };
  }
  // Where his wrist goes for that, and which way the palm looks. His arm swings about the shoulder like a flail: drawn back and bent, straight as it meets the ball, and on down past it. w: how much of it is this and not the way he holds his hand up
  slap(f, i, { T, u, at, v, an }) {
    const { p } = f, { back, bent, draw, by, on } = SLAP, S = p.s, o = this.socket(p, i), go = [Math.sin(an), 0, Math.cos(an)], up = unit(at.map((q, j) => q - o[j])), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], drop = [go[0], -.45, go[2]], way = unit(drop.map((q, j) => q - up[j] * dot(drop, up))) /* the way the hand goes as it meets the ball, square to the arm */;
    const n = unit([0, 1, 2].map(j => way[j] + go[j] * .8)), k = dot(up, n), f0 = unit(up.map((q, j) => q - n[j] * k)), to = at.map((q, j) => q - n[j] * GRIP[0] - f0[j] * GRIP[1]), arm = to.map((q, j) => q - o[j]), R = Math.hypot(...arm), d = arm.map(q => q / R), side = unit(way.map((q, j) => q - d[j] * dot(way, d))), turn = (q, a) => { const x = dot(q, d), y = dot(q, side); return q.map((z, j) => z + d[j] * (x * (Math.cos(a) - 1) - y * Math.sin(a)) + side[j] * (y * (Math.cos(a) - 1) + x * Math.sin(a))); };
    const c = 1 - clamp(T / draw[2], 0, 1), quick = v ? clamp(hyp(v[0], v[2]) / 7, .5, 1) : 1, far = clamp(Math.atan2(dot(d, go), d[1]) + .12, .3, back) /* no farther than just behind his ear, or the shoulder would have to turn over */, a = v ? on[0] * quick * on[1] * (1 - Math.exp(-u / on[1])) : -far * (1 - c ** by), r = v ? 1 : mix(bent, 1, c); let m = turn(d, a); if (v && p.act.past) m = unit(m.map((x, j) => x + p.act.past[j] * PAST * sm(.01, .08, u)));
    const long = FULL * S * p.rig.armL, near = Math.min(long, Math.max(R, Math.min(R + .07 * S, .94 * long))) /* rather a hand a little high on the ball than an elbow that bends */, l = v ? mix(near, long, sm(0, .06, u)) : mix(long, near, c); return { q: o.map((q, j) => q + m[j] * l * r), to, n: turn(n, a * .9), w: v ? 1 - sm(.16, .42, u) : 1 - sm(draw[1], draw[0], T) };
  }
  // His arm goes on after it, but the shooter's arms and head are in the way: it slides along them and not through them. to: where his wrist would go from o. a.way: which way his arm pointed a moment ago; it turns from there in small steps, so that it can't skip over an arm that is thin
  round(p, a, o, to) {
    const d = to.map((v, j) => v - o[j]), l = Math.hypot(...d) || 1, goal = d.map(v => v / l), q = a.on, r = q && q.rig; if (!a.hit || !a.way || !r || r.sx == null) { a.way = goal; return to; }
    const at = n => r.bone(n, [0, 0, 0]), S = q.s, his = []; for (const i of BOTH) { const s = i ? 'R ' : 'L ', F = at(s + 'Forearm'), H = at(s + 'Hand'), A = r.L.arm[i], m = A.Ha * 9, f = unit([0, 1, 2].map(k => r.G[m + k * 3] * A.hd[0] + r.G[m + k * 3 + 1] * A.hd[1] + r.G[m + k * 3 + 2] * A.hd[2])); his.push([at(s + 'UpperArm'), F, .060], [F, H, .052], [H, H.map((v, j) => v + f[j] * .15 * S), .035]); } const N = at('Head'); his.push([N, [N[0], N[1] + .14 * S, N[2]], .115]);
    const mine = .058 * p.s, room = mix(.5, 1, sm(0, .10, (a.t - a.hit.t) / (a.rate || 1))) /* his hand is right by the other's as he meets the ball, and shouldn't leap away from it */, from = .25 * p.s, end = l + .14 * p.s; let w = a.way; const push = () => { for (const [A, B, R] of his) { const [x, y, t] = nearest(o, w, from, end, A, B), n = x.map((v, j) => v - y[j]), g = Math.hypot(...n), deep = (R * S + mine) * room - g; if (deep > 0) w = unit(w.map((v, j) => v + (g > .004 ? n[j] / g : j === 1 ? 1 : 0) * deep / t)); } };
    push(); const way = Math.acos(clamp(dot(w, goal), -1, 1)), N2 = Math.min(30, Math.ceil(way / .06)); for (let n = 0; n < N2; n++) { const left = Math.acos(clamp(dot(w, goal), -1, 1)); if (left < .002) break; const k = Math.min(1, .06 / left), was = w; w = unit(w.map((v, j) => mix(v, goal[j], k))); push(); if (dot(w, was) > .99999) break; }
    const turned = Math.acos(clamp(dot(w, a.way), -1, 1)), most = QUICK * this.G.dt; if (turned > most) w = unit(a.way.map((v, j) => mix(v, w[j], most / turned))); a.way = w; const long = Math.max(l, mix(.60, .40, sm(.42, .70, (a.t - a.hit.t) / (a.rate || 1))) * p.s * p.rig.armL) /* and straight, until he is clear of them: an elbow that bends would go through them */; return o.map((v, j) => v + w[j] * long);
  }
  // Does he have to stretch for it (1), or is it so close that he gets that shoulder out of the way, so as to meet it with a straight arm (-1)?
  far(p, a, { T, at }, g) { const o = this.joint(p, g > 0 ? 0 : 1), [dx, dy, dz] = blockTravel(p, T), up = dy + .14 * p.s * sm(.03, .12, T) /* and his arm takes the shoulder up with it */, d = Math.hypot(at[0] - o[0] - dx, at[1] - o[1] - up, at[2] - o[2] - dz) / (p.s * p.rig.armL); return clamp((d - .62) / .14, -1, 1); }
  // He goes a little higher than the game has him if his arm would be too short for it, and a little less high if it would have to bend. a.over: by how much, in metres
  rise(f, dt) {
    const { p, a } = f, s = f.arm && f.arm.slap;
    if (!s && !a.over) return;
    if (s && !s.u && s.T < SLAP.draw[0]) {
      const i = f.arm.s.side > 0 ? 0 : 1, { to } = this.slap(f, i, s), j = this.socket(p, i);
      const [dx, dy, dz] = blockTravel(p, s.T), R = FULL * p.s * p.rig.armL;
      const h = Math.sqrt(Math.max(0, R * R - (to[0] - j[0] - dx) ** 2 - (to[2] - j[2] - dz) ** 2));
      const by = to[1] - j[1] - h - dy, k = 1 - Math.exp(-dt * mix(45, 15, sm(0, .10, s.T)));
      a.over = clamp((a.over || 0) + by * k, -LOWER * p.s, HIGHER * p.s);
    } else if (!s) a.over *= Math.exp(-dt * 16);
    const k = s && s.u ? 1 - sm(.02, .30, s.u) : 1;
    const airborne = sm(.21, .34, a.t) * (1 - sm(.58, .72, a.t));
    f.lift = Math.max(Math.min(f.lift, 0), f.lift + (a.over || 0) * k * airborne);
  }
  // Both rigs must be current, even when the blocker was posed first.
  // The follow-through can outlast the loose ball's link to his palm.
  clearBlocks() {
    if (this.G.unseen) return;
    for (const p of this.G.p) {
      const a = p.act;
      if (p.off || a?.name !== 'block' || a.hit?.t == null || !a.on || a.on.off) continue;
      if ((a.t - a.hit.t) / (a.rate || 1) < .42) p.rig.clearBlock(a.show.side > 0 ? 0 : 1, a.on.rig);
    }
  }
  // Flight has already advanced the loose ball one step when the contact pose is ready.
  // Limit the reach correction at impact, then ease out both it and that first step.
  leaves(b) {
    const h = b.hand;
    if (!h) return;
    const { p, a } = h;
    if (b.st !== 'free' || b.own || b.t > .2 || p.act !== a) { b.hand = null; return; }
    if (!h.off) {
      if (p.rig.sx == null || this.G.unseen) { b.hand = null; return; }
      const at = (a.tap || a.hit).at, palm = this.palm(p, a.show?.side > 0 ? 0 : 1);
      const d = palm.map((v, j) => v - at[j]), k = Math.min(1, NEARER / (Math.hypot(...d) || 1));
      h.off = [b.x, b.y, b.z].map((v, j) => at[j] + d[j] * k - v);
    }
    const k = 1 - sm(0, .2, b.t);
    b.drawn = [b.x + h.off[0] * k, b.y + h.off[1] * k, b.z + h.off[2] * k];
  }
  // the middle of a ball that lies in his palm, as he is drawn
  palm(p, i) { const r = p.rig, A = r.L.arm[i], o = A.Ha * 9, w = r.bone(i ? 'R Hand' : 'L Hand', [0, 0, 0]), turn = v => { const q = [0, 1, 2].map(k => r.G[o + k * 3] * v[0] + r.G[o + k * 3 + 1] * v[1] + r.G[o + k * 3 + 2] * v[2]), l = Math.hypot(...q) || 1; return q.map(x => x / l); }, n = turn(A.pn), d = turn(A.hd); return w.map((v, j) => v + n[j] * GRIP[0] + d[j] * GRIP[1]); }
  inTheAir(f, { D, s, t, slap }) {
    const { p, a, W, dv, H, F, ball: b } = f, S = p.s, m = this.G.throws.mid(p), near = s.side > 0 ? 0 : 1, k = 1, top = m[1] + .5 * S, c = W(m[0], top, m[2] + .24), free = b.st === 'free' && !b.own, o = W(m[0], 0, m[2]), past = (1 - sm(.15, .35, Math.hypot(b.x - o[0], b.z - o[2]) / S)) * (1 - sm(.30, .50, (b.y - m[1]) / S)), goal = s.board && free && !a?.tipped && !(a && a.hit) ? (1 - sm(.60, 1.20, Math.hypot(b.x - c[0], b.y - c[1], b.z - c[2]))) * (1 - past) : 0, was = a && a.near, by = was ? Math.max(0, t - was.t) : 1, to = was ? clamp(goal, was.k - by * LET, was.k + by * RISE) : goal, exact = goal > 0 && Math.abs(goal - (was ? was.k : 0)) < .4; if (a) a.near = { k: to, t }; // past: it is down by his head or neck, where no hand can follow it. exact: the ball comes to him and his hands go up to meet it, unless it has only just come loose. to: once somebody else has it, or it has gone by, they come away from it, but not at once
    for (const i of BOTH) {
      const g = sign(i), on = i === near;
      if (!on && !D.two) {
        const K = key(D.off, t);
        // Fold the off arm forward before a shoulder collision. Reaching
        // straight out to the side would put the forearm through his ribs.
        if (s.board && s.rival === g && s.opponent) {
          const near = 1 - sm(.71, 1.05, hyp(s.opponent.x - p.x, s.opponent.z - p.z));
          K[0] = mix(K[0], .26, near);
          K[1] = mix(K[1], -.16, near);
          K[2] = mix(K[2], .42, near);
        }
        // Spread the free arm as the contesting hand comes down.
        if (!s.board) {
          const open = (s.kind === 'chase' ? .4 : 1) * sm(.51, .76, t) * (1 - sm(.79, .94, t));
          K[0] += .16 * open;
          K[1] += .23 * open;
        }
        if (a?.bit) {
          const brake = sm(.35, .59, t) * (1 - sm(.65, .90, t));
          K[0] += .21 * brake;
          K[1] += .25 * brake;
        }
        this.arm(f, i, K, [.55, -.60, -.30], k, 34, palmAt(D.palm, K[1]));
        continue;
      }
      const K = key(!on && D.far || D.arm, a && a.hit ? Math.max(t, .82) : t) /* once he has slapped it his arms come down, and don't go up again */, sw = slap && on ? slap : null, N = blend(palmAt(D.palm, K[1]), D.palm, to); let n0 = unit(dv(g * N[0], N[1], N[2])), fast = 0; let q = W(m[0] + g * K[0] * S, m[1] + K[1] * S, m[2] + K[2] * S), w = k, up = 1 - to; // up: his hand rises with his shoulder, but the ball doesn't
      // After a tip the free ball keeps climbing. Finish with one hand
      // extended toward the rim and let the guide hand fall away.
      if (a?.tap && on) {
        // Follow the short push, not the full flight of the loose ball.
        const hit = a.tap, age = (t - hit.t) / a.rate, u = sm(0, .14, age);
        const target = [hit.at[0] + hit.vx * .046 * u, hit.at[1] - .08 + .045 * u, hit.at[2] + hit.vz * .046 * u];
        q = blend(q, target, 1 - sm(.08, .27, age));
      } else if (a?.tipped && on) {
        const follow = sm(.40, .53, t) * (1 - sm(.55, .76, t));
        q = blend(q, W(g * .18 * S, m[1] + .64 * S, m[2] + .31 * S), follow);
      }
      if (to) {
        const ball = a?.tap?.at || [b.x, b.y, b.z], v = this.along(p, i, ball, n0);
        q = blend(q, ball.map((x, j) => x - n0[j] * GRIP[0] - v[j] * GRIP[1]), to);
        w = 1;
      } else if (sw && (!sw.v || sw.u < .42)) { const c = this.slap(f, i, sw), o = this.socket(p, i), k = c.w; if (!sw.v) { const z = a.from ||= { T: Math.max(sw.T, .06), at: p.rig.sx == null ? q.map((v, j) => v - o[j]) : p.rig.bone(i ? 'R Hand' : 'L Hand', [0, 0, 0]).map((v, j) => v - o[j]) }; q = swept(o, z.at.map((v, j) => v + o[j]), c.q, sm(z.T, Math.min(SLAP.draw[1], z.T * .4), sw.T), sm(z.T, z.T * .5, sw.T)); } else q = swept(o, q, c.q, k); n0 = unit(blend(n0, c.n, k)); up = 1 - k; fast = sw.v ? 1 - sm(.16, .34, sw.u) : sm(SLAP.draw[0], SLAP.draw[1], sw.T); }
      if (on && a && (a.goes || a.hit)) q = this.round(p, a, this.socket(p, i), q);
      q = this.within(p, i, q, mix(stretch((q[1] - m[1]) / S), FULL + .08, Math.max(to, fast, on && a && a.hit ? 1 : 0))); H[i] = { p: q, f: this.along(p, i, q, n0), n: n0, w, up, pole: raise((q[1] - m[1]) / S), rate: 20 + 25 * Math.max(to, fast), exact: exact || !!sw && (!sw.v || sw.u < .42), quick: sw && sw.v ? 45 : 0, arc: t > .8, soft: sw && !to && (!sw.v || sw.u < .42) ? 0 : 20 + 60 * to }; F[i] = s.board ? 1 : .9;
    }
  }
  // --------------------------------------------------------------- down with a rebound
  // He has it, perhaps still in the air. p.board: what he went up with (a, if he jumped), where the ball was, and seconds since
  caught(p, b) { const a = p.act, c = Math.cos(p.yaw), s = Math.sin(p.yaw), x = b.x - p.x, z = b.z - p.z, up = a && a.name === 'block'; p.board = up ? { t: 0, a, at: [c * x - s * z, b.y, s * x + c * z] } : null; if (up) p.got = null; else this.G.throws.caught(p, b); }
  // the ball on its way down, from where he caught it
  bring(p, b, at) {
    const q = p.board;
    if (!q || q.t >= DOWN.end) return;
    const h = [b.x, b.y, b.z], [l, u, w] = key(DOWN.ball, q.t);
    const k = sm(0, .14, q.t), e = 1 - sm(.50, DOWN.end, q.t);
    const y = CHEST * p.s + u * p.s + airY(q.a);
    at(mix(q.at[0], l, k), mix(q.at[1], y, k), mix(q.at[2], w, k));
    b.x = mix(h[0], b.x, e); b.y = mix(h[1], b.y, e); b.z = mix(h[2], b.z, e);
    // Pull the catch across the brow before lowering it to the outside
    // shoulder. The hands follow the same offset as the visible ball.
    const s = q.a.show;
    if (s?.crowd) {
      const tuck = s.crowd * sm(.03, .21, q.t) * (1 - sm(.32, .61, q.t));
      this.G.flight.lead(p, [-s.rival * .16 * tuck, .066 * tuck, -.032 * tuck]);
    }
  }
  landing(f) {
    const { p, a, own, ball: b } = f, q = p.board; if (!q || q.t >= DOWN.end || a || !own || b.st !== 'hold') return null; const s = q.a.show || { board: true, kind: 'two', side: 1 }, D = (s.board ? BOARDS : CONTESTS)[s.kind], down = q.a.t > q.a.land, k = 1 - sm(.50, DOWN.end, q.t), v = K => K ? curve(K, q.a.t, 1) : 0;
    // The catch can be early or late in the jump. Time the brace and
    // turn to the landing while the hands still follow the catch clock.
    const t = q.a.t - q.a.land, brace = sm(-.04, .08, t) * (1 - sm(.26, .42, t)) * k;
    return { hands: 'chin', D, s, q, k, body: {
      twist: -v(D.twist) * s.side - DOWN.twist * s.side * sm(-.05, .18, t) * k,
      lean: v(D.lean) + DOWN.lean * sm(.1, .35, q.t) * k, bend: v(D.bend) * s.side,
      sink: .20 * brace + .025 * k, bow: .20 * brace, seat: .11 * brace,
      shift: -.065 * s.side * brace, shrug: .24 * k * (1 - sm(.06, .24, q.t)),
      legs: q.a.t < q.a.end ? this.legs(D, s, q.a.t) : null, turn: this.face(Math.min(q.a.t, q.a.end)),
      feet: down ? { wide: DOWN.feet[0], stag: DOWN.feet[1] * s.side } : null } };
  }
  // one hand each side of it and the elbows out, and from there to the way he holds it
  chin(f, { D, s, q, k }) {
    const { dv, H, F, ball: b } = f, B = [b.x, b.y, b.z], near = s.side > 0 ? 0 : 1; for (const i of BOTH) {
      const g = sign(i), h = H[i], late = D.two || i === near ? 1 : sm(.02, DOWN.join, q.t), n = unit(dv(-g * .92, -.05, .25)), v = flat(dv(0, mix(.95, .45, sm(.1, .4, q.t)), mix(.3, .8, sm(.1, .4, q.t))), n), w = 1, m = { p: B.map((x, j) => x - n[j] * GRIP[0] - v[j] * GRIP[1]), f: v, n, w, on: GRIP, pole: DOWN.elbows, rate: 26 }; F[i] = 1;
      H[i] = h ? { ...h, p: blend(h.p, m.p, k), f: unit(blend(h.f, m.f, k)), n: unit(blend(h.n, m.n, k)), pole: blend(h.pole || m.pole, m.pole, k), rate: 26 } : m;
      // Take up the slack as the ball comes down. Dropping the filter
      // abruptly makes both wrists jump when the elbows start bending.
      if (q.t < .14) H[i].soft = 55 + 120 * sm(0, .14, q.t);
      if (late < 1) { const o = H[i], on = o.on; this.arm(f, i, key(D.off, q.a.t), [.55, -.60, -.30], 1, 26); const a = H[i]; H[i] = { ...o, p: blend(a.p, o.p, late), f: unit(blend(a.f, o.f, late)), n: unit(blend(a.n, o.n, late)), pole: blend(a.pole, o.pole, late), on: late > .9 ? on : null }; } // the other hand comes to it from where it was held out
    }
  }
  // --------------------------------------------------------------- for the ball in another man's hands
  reaching(f) {
    const { p, ball: b, c, s } = f, h = b.own; if (p.rt > 0 && !p.rq && h && h.team !== p.team) { const l = c * (b.x - p.x) - s * (b.z - p.z), k = { d: hyp(h.x - p.x, h.z - p.z), held: b.st === 'hold' ? 1 : 0, cross: Math.abs(l), behind: Math.cos(Math.atan2(p.x - h.x, p.z - h.z) - h.yaw) < -.3 ? 1 : 0 }, kind = chooseReach(k, this.r); p.rq = { t: 0, kind, side: (kind === 'across' ? -1 : 1) * (l >= 0 ? 1 : -1) }; Object.assign(p.rq, this.pick); }
    const q = p.rq; if (!q) return null; const D = REACHES[q.kind], g = q.side, k = sm(0, .12, q.t) * (1 - sm(.24, BACK, q.t)); if (q.t < .14 || !q.at) { const x = b.x - p.x, z = b.z - p.z; q.at = [c * x - s * z, b.y, s * x + c * z]; }
    // The shoulder reaches the ball first. Pull the hips back under the
    // chest before the reaching hand has made it all the way back.
    const recover = sm(.15, .29, q.t) * (1 - sm(.32, BACK, q.t));
    const across = q.kind === 'across' ? -g : g;
    return { hands: 'reach', D, q, k, body: {
      twist: -D.twist * g * k, lean: D.lean * k, bend: D.bend * g * k,
      sink: D.sink * mix(.6, 1, k) + .073 * k, bow: .13 * k,
      seat: .136 * recover - .041 * k, shift: D.two ? 0 : across * (.093 * k - .13 * recover),
      shrug: 0, feet: { wide: D.feet[0], stag: D.feet[1] * g } } };
  }
  reach(f, { D, q }) {
    const { p, W, dv, H, F } = f, S = p.s, m = this.G.throws.mid(p), near = q.side > 0 ? 0 : 1, go = sm(.02, .12, q.t), on = sm(.17, .28, q.t);
    // Ease back to the weight of the guarding pose. Letting the arm
    // go slack first makes the hand drop and snap back up.
    const w = 1 - .15 * sm(.30, BACK, q.t);
    for (const i of BOTH) {
      const g = sign(i); if (i !== near && !D.two) { this.arm(f, i, D.off, [.60, -.60, -.30], w, 14); continue; } const n = unit(dv(g * D.palm[0], D.palm[1], D.palm[2])), A = q.at, to = W(A[0] + (D.two ? g * .10 : 0), A[1] - D.under, A[2]), v = this.along(p, i, to, n), hit = to.map((x, j) => x - n[j] * .09 - v[j] * .09 + dv(g * D.thru[0], D.thru[1], D.thru[2])[j] * on * S);
      const q0 = this.within(p, i, blend(W(m[0] + g * D.from[0] * S, m[1] + D.from[1] * S, m[2] + D.from[2] * S), hit, go * (1 - .6 * sm(.26, BACK, q.t))), mix(REACH, FULL - .02, go)); H[i] = { p: q0, f: this.along(p, i, q0, n), n, w, pole: [.55, -.55, -.35], rate: 30, soft: 42 }; F[i] = .8;
    }
  }
  // A pass is about to go by within his reach: out with an arm to where it will be. at: that place, to his left, up and in front of him
  inTheLane(f) {
    const { p, ball: b, c, s } = f, q = b.pass; if (b.st !== 'pass' || !q || q.from.team === p.team || q.lob || p.rt > 0) return null; const x = b.x - p.x, z = b.z - p.z, vx = b.vx - p.vx, vz = b.vz - p.vz, t = -(x * vx + z * vz) / (vx * vx + vz * vz || 1); if (t < -.10 || t > .34) return null;
    const by = hyp(x + vx * t, z + vz * t), T = Math.max(0, t - Math.sqrt(Math.max(0, MEET * MEET - by * by)) / (hyp(vx, vz) || 1)), dx = x + vx * T, dz = z + vz * T, y = b.y + b.vy * T - GRAVITY * T * T / 2, l = c * dx - s * dz, w = s * dx + c * dz; if (by > 1.05 || y > 2.25 * p.s || w < -.35) return null; const g = l >= 0 ? 1 : -1, k = 1 - sm(.14, .36, t), low = clamp(CHEST * p.s - .25 - y, 0, .9);
    // Rise out of the defensive crouch to meet a high pass. Leaning
    // over a raised arm twists the shoulder as the hand reaches the ball.
    const high = sm(1.25, 1.65, y / p.s);
    return { hands: 'lane', at: [l, Math.max(.3, y), w], g, k, body: { twist: LANE.twist * -g * k * (Math.abs(l) < .25 ? .3 : -.2), tall: high * k, lean: (LANE.lean * (1 - high) + low * .35) * k, bend: LANE.bend * g * k * clamp(Math.abs(l) / .5, 0, 1), sink: (LANE.sink + low * .18) * k, bow: low * .25 * k, shrug: 0, feet: { wide: LANE.feet[0], stag: LANE.feet[1] * g } } };
  }
  lane(f, { at, g, k }) {
    const { p, W, dv, H, F } = f, i = g > 0 ? 0 : 1, n = unit(dv(g * LANE.palm[0], LANE.palm[1], LANE.palm[2])), to = W(...at), v = this.along(p, i, to, n), q = this.within(p, i, to.map((x, j) => x - n[j] * .10 - v[j] * .09)); H[i] = { p: q, f: v, n, w: k, arc: true, pole: raise((q[1] - this.G.throws.mid(p)[1]) / p.s), rate: 24, soft: 24 }; F[i] = 1; this.arm(f, 1 - i, LANE.off, [.60, -.60, -.30], k, 12);
  }
  // --------------------------------------------------------------- on his feet
  // a man he is near, or guards, has gone up to shoot: one of HANDS_UP, settled as it begins
  handUp(f, dt) {
    const { G } = this, { p, def, ball: b, c, s } = f, h = b.own || p.up && p.up.of; if (!def || !h || !h.act || h.act.name !== 'shot' && h.act.name !== 'layup' || h.act.ft || h.act.fake || h.act.t > h.act.rel + .30) return null; const d = hyp(h.x - p.x, h.z - p.z); if (!(d < 3.2 && (G.guard(h) === p || p === G.ctrl || d < 1.5))) return null;
    if (!p.up) { const l = c * (b.x - p.x) - s * (b.z - p.z); p.up = { of: h, act: h.act, t: 0, side: Math.abs(l) > .12 ? Math.sign(l) : p.pl.left ? 1 : -1, kind: chooseHandsUp({ d, rim: h.act.name === 'layup' ? 1 : 0 }, this.r), ...this.pick }; } p.up.t += dt;
    const D = HANDS_UP[p.up.kind], g = p.up.side, t = p.up.t, k = sm(.02, .22, t);
    // Brake underneath the raised hand, then reach up out of the crouch.
    const brake = sm(0, .09, t) * (1 - sm(.11, .29, t));
    const reach = sm(.08, .26, t) * (1 - sm(.32, .63, t));
    const stop = brake * (1 + .55 * sm(0, 3, f.vf)), free = 1 - f.stop;
    f.upright = 1;
    return { hands: 'raised', D, g, k, reach, body: {
      twist: -D.twist * g * k, lean: D.lean * k, bend: D.bend * g * k,
      sink: D.sink * k + .14 * stop, bow: .14 * brake, seat: .115 * stop - .05 * reach * free,
      shift: D.two ? 0 : .07 * g * reach * free, shrug: (D.two ? .45 : .25) * k + .28 * reach,
      feet: { wide: D.feet[0], stag: D.feet[1] * g * free } } };
  }
  raised(f, { D, g, reach }) {
    const sway = Math.sin(this.G.t * 7 + f.p.id) * .02, height = D.hand[1] + .14 * reach;
    for (const i of BOTH) {
      if (D.two || sign(i) === g) {
        this.arm(f, i, [D.hand[0] + sway, height, D.hand[2]], raise(height), 1, 14, D.palm);
        f.F[i] = 1;
      } else this.arm(f, i, D.off, [.60, -.60, -.20], 1, 9);
      f.H[i].calm = true;
    }
  }
  // A shot is on its way: he keeps his man behind him, or gets his hands ready
  waiting(f) {
    const { G } = this, { p, ball: b, c, s, sp } = f, o = b.shot; if (G.phase !== 'live' || !o || o.done || o.scored || b.st !== 'free' || b.y < 1.9 || G.dh(p, o.team) > 5.5 || o.by === p && b.t < .7) return null; const slow = 1 - sm(1.6, 3.2, sp); if (slow <= 0) return null; let e = null, d = 1.25;
    const pair = G.holds.pairs.get(p);
    if (pair?.e === p) return null; // the trailing player is fighting for position
    for (const q of G.p) if (q.team !== p.team && !q.off) { const r = hyp(q.x - p.x, q.z - p.z); if (r < d && G.dh(q, o.team) > G.dh(p, o.team) && s * (q.x - p.x) + c * (q.z - p.z) < -.15) { d = r; e = q; } } const D = WAITING[e ? 'box' : 'ready'], k = slow * sm(.05, .30, b.t);
    if (pair && !pair.screen && e) {
      const load = k * pair.pressure, side = pair.side;
      // Establish the seal with the hip, then turn with the opponent.
      const brace = load * sm(0, .10, pair.t) * (1 - sm(.16, .38, pair.t)) * give(p, pair.e);
      const far = k * (pair.second?.k || 0), across = load - far;
      const cover = k * pair.slide * (1 - far);
      // Sit into the first impact. Once the opponent slides round a hip,
      // lift the far hand for the rebound while maintaining the near seal.
      const set = load * sm(.04, .18, pair.t) * (1 - sm(.29, .58, pair.t));
      const ready = k * sm(.16, .54, pair.t) * (1 - far) * sm(-.2, 1.7, -b.vy);
      return { hands: 'wait', D, k, side, far, ready, seal: load * sm(.46, .91, -pair.front), body: {
        twist: side * .32 * across - .17 * cover, lean: .13 * k + .075 * set, bend: -.11 * side * across,
        sink: D.sink * k + .045 * set + .052 * load + .068 * brace + .036 * far, bow: .26 * k + .15 * brace + .08 * far, shrug: .2 * pair.hit,
        shift: side * (.066 * across + .04 * brace) + .065 * cover, seat: .115 * load + .068 * brace + .024 * far, feet: { wide: .65 + .095 * set, stag: -.13 * side - .09 * cover } } };
    }
    return { hands: 'wait', D, k, body: { twist: 0, lean: D.lean * k, bend: 0, sink: D.sink * k, bow: D.bow * k, shrug: 0, feet: { wide: D.feet[0], stag: D.feet[1] * (p.pl.left ? -1 : 1) } } };
  }
  wait(f, { D, k, side, seal, far, ready = 0 }) {
    for (const i of BOTH) {
      // Keep the elbow forward as the hand reaches back to feel the seal.
      const near = sign(i) === side;
      const hand = near ? [.60, -.32, .30 - .43 * seal] :
        far ? D.hand.map((v, j) => mix(v, [.54, -.30, -.11][j], far)) : D.hand;
      const target = !near && ready ? hand.map((v, j) => mix(v, [.40, .17, .26][j], ready)) : hand;
      this.arm(f, i, target, near ? [.62, -.45, .36] : D.pole, k, 10, D.palm);
    }
  }
  // --------------------------------------------------------------- shared
  // one arm to a place measured from the middle of his shoulders. Without a palm it hangs open, facing in and down
  arm(f, i, [l, u, w], pole, k, rate, palm = [-.35, -.80, .45]) { const { p, W, dv, H, F } = f, g = sign(i), S = p.s, m = this.G.throws.mid(p), n = unit(dv(g * palm[0], palm[1], palm[2])), q = this.within(p, i, W(m[0] + g * l * S, m[1] + u * S, m[2] + w * S), stretch(u)); H[i] = { p: q, f: this.along(p, i, q, n), n, w: k, pole, rate, soft: rate, up: 1 }; F[i] = .6; }
  joint(p, i) { return p.rig.shoulder(i); }
  // where that shoulder is about to be drawn. It comes along when he reaches a long way, which joint() doesn't know, so this goes on from where it was drawn last
  socket(p, i) {
    const r = p.rig, now = this.G.t; if (r.sx == null) return this.joint(p, i); let q = p.socket; if (!q || q.t !== now) { const at = BOTH.map(k => r.bone(k ? 'R UpperArm' : 'L UpperArm', [0, 0, 0])), on = q && now - q.t < 1.5 * this.G.dt; q = p.socket = { t: now, at, to: at.map((v, k) => on ? v.map((x, j) => x + clamp(x - q.at[k][j], -.08, .08)) : v) }; } return [...q.to[i]];
  }
  // the fingers go on the way the arm goes
  along(p, i, q, n) { const s = this.joint(p, i), d = q.map((v, j) => v - s[j]); return flat(Math.hypot(...d) > .05 ? unit(d) : [0, 1, 0], n); }
  // no farther from his shoulder than his arm goes
  within(p, i, q, most = REACH) { const s = this.joint(p, i), d = q.map((v, j) => v - s[j]), l = Math.hypot(...d), R = most * p.s * p.rig.armL; return l > R ? s.map((v, j) => v + d[j] * R / l) : q; }
}
