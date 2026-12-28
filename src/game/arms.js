// Contests, rebounds and steals on a man: where his arms, trunk and legs are. What each looks like is in animation/contests.js, boards.js and steals.js.
// All of it only shows what the game has decided, with dice of its own, so none of it changes a game. The one exception is bring: where a rebound is on its way down.
import { clamp, dice, sm, mix, hyp } from '../math.js';
import { GRAVITY } from './court.js';
import { airY } from './jumps.js';
import { curve } from '../animation/dunks.js';
import { CONTESTS, SWAT, HANDS_UP, palmAt, chooseContest, chooseHandsUp } from '../animation/contests.js';
import { BOARDS, DOWN, WAITING, chooseBoard } from '../animation/boards.js';
import { REACHES, LANE, chooseReach } from '../animation/steals.js';
const GRIP = [.142, .085], BOTH = [0, 1], REACH = .56, HIGH = .605, FULL = .625, CHEST = 1.50, TOP = .47, BACK = .46, MEET = .62, RISE = 13, LET = 7, sign = i => i ? -1 : 1; // REACH: from the shoulder to the wrist, with the elbow a little bent; HIGH: for a hand held straight up, where a bent elbow would only bow out to the side; FULL: with a straight arm (he aims a little past that at a ball in the air, because he is still going up); TOP: when he is highest; BACK: seconds for a reach and the way back; MEET: how far off he meets a pass that goes by; RISE and LET: how quickly his hands go up to a rebound, and let go of one he does not get, as a share of the way in a second
const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2], unit = v => { const l = Math.hypot(...v) || 1; return v.map(q => q / l); }, flat = (v, n) => { const d = dot(v, n); return unit(v.map((q, k) => q - n[k] * d)); }, blend = (a, b, k) => a.map((v, j) => mix(v, b[j], k)), key = (K, t) => [1, 2, 3].map(i => curve(K, t, i));
const stretch = u => mix(REACH, HIGH, sm(.15, .50, u)); // how far from the shoulder a hand may be, u above it
const raise = u => { const k = sm(-.15, .25, u); return [mix(.55, .45, k), mix(-.65, -.15, k), mix(-.40, .40, k)]; }; // where the elbow points with the hand u above the shoulders: down and back, and out in front once it is up
export class Arms {
  constructor(G) { this.G = G; this.pick = null; this.r = dice(7); } // r: dice of its own, as the ones for gestures move the ball in a man's hands. pick: { kind, side }, to show one of them whatever the moment
  // Which of these he is doing, if any, and what it asks of his trunk and legs. f.arm keeps it for hands()
  body(f, dt) {
    const { p, a } = f; if (p.rq && (p.rq.t += dt) > BACK) p.rq = null; if (p.up && p.up.of.act !== p.up.act) p.up = null;
    const w = f.arm = this.jumping(f) || this.landing(f) || (a || p.emo || p.stun > .2 && !p.rq || p.off ? null : this.reaching(f) || this.inTheLane(f) || this.handUp(f, dt) || this.settling(f, dt) || this.waiting(f)); return w && w.body;
  }
  hands(f) { this[f.arm.hands](f, f.arm); }
  // --------------------------------------------------------------- off the floor
  jumping(f) {
    const { p, a } = f; if (!a || a.name !== 'block' || a.one != null) return null; const s = a.show ||= this.show(p, a), T = s.board ? BOARDS : CONTESTS, D = T[s.kind], g = s.side, v = K => K ? curve(K, a.t, 1) : 0, up = sm(.16, .34, a.t) * (1 - sm(.66, .84, a.t)); p.down = { D, s, t: 0 };
    return { hands: 'inTheAir', D, s, t: a.t, body: { twist: -v(D.twist) * g, lean: v(D.lean), bend: v(D.bend) * g, sink: 0, bow: 0, shrug: (D.two ? .5 : .28) * up, legs: this.legs(D, s, a.t), turn: this.face(a.t), feet: null } };
  }
  // back on the floor without the ball: his arms hang until the jump has faded out of the rest of him
  settling(f, dt) { const { p } = f, q = p.down; if (!q) return null; if (f.own || (q.t += dt) > .30) { p.down = null; return null; } return { hands: 'hang', D: q.D, g: q.s.side, k: 1 - sm(.14, .30, q.t), body: null }; }
  hang(f, { D, g, k }) { const near = g > 0 ? 0 : 1; for (const i of BOTH) { const K = key(i === near || D.two ? D.arm : D.off, 1); this.arm(f, i, K, [.55, -.60, -.30], k, 26, palmAt(D.palm, K[1])); } }
  // the man in the clip comes down with his side to where he was going: turned back, he keeps his chest to it
  face(t) { return -this.G.L.facing('block', t); }
  legs(D, s, t) { const [a, b, c, d] = [1, 2, 3, 4].map(i => curve(D.legs, t, i)); return s.side > 0 ? [a, b, c, d] : [c, d, a, b]; }
  // up for a rebound if nobody has the ball, or else at the man who does
  show(p, a) { const { r } = this, c = a.both ? this.bounce(p, a) : this.shot(p); return { board: !!a.both, kind: a.both ? chooseBoard(c, r) : chooseContest(c, r), side: c.side, ...this.pick }; }
  // what there is to go by when he jumps at a shot. front: 1 between him and the hoop, -1 straight behind him; wide: how far to one side the ball is
  shot(p) {
    const { G } = this, b = G.ball, h = b.own, c = Math.cos(p.yaw), s = Math.sin(p.yaw), l = c * (b.x - p.x) - s * (b.z - p.z), hand = p.pl.left ? 1 : -1, side = Math.abs(l) > .14 ? Math.sign(l) : hand; if (!h) return { d: 1, front: 1, wide: Math.abs(l), side, lay: 0, chasing: 0 };
    const hz = G.hoop(h.team), dx = p.x - h.x, dz = p.z - h.z, d = hyp(dx, dz), front = (dx * -h.x + dz * (hz - h.z)) / ((d || 1) * (hyp(h.x, hz - h.z) || 1)), v = hyp(p.vx, p.vz); return { d, front, wide: Math.abs(l), side, lay: h.act && h.act.name === 'layup' ? 1 : 0, chasing: v > 2.4 && front < .25 ? 1 : 0 };
  }
  // and when he goes for a rebound: where the ball will be when he is highest. near: how far off the next man on the other side is; tip: his own side missed, and he is close enough to put it back up
  bounce(p, a) {
    const { G } = this, b = G.ball, T = Math.max(0, TOP - a.t) / a.rate, x = b.x + b.vx * T - p.x - a.mv[0] * T * .7, z = b.z + b.vz * T - p.z - a.mv[1] * T * .7, c = Math.cos(a.yaw), s = Math.sin(a.yaw), l = c * x - s * z, hand = p.pl.left ? 1 : -1;
    return { wide: Math.min(.6, Math.abs(l)), behind: -(s * x + c * z), near: G.acting.nearest(p)[0], tip: b.shot && b.shot.team === p.team && G.dh(p) < 2 ? 1 : 0, side: Math.abs(l) > .08 ? Math.sign(l) : hand };
  }
  // a hand on somebody's shot: the arm goes on through it
  hit(p, b) { if (p.act) p.act.hit = { t: p.act.t, at: [b.x, b.y, b.z] }; }
  inTheAir(f, { D, s, t }) {
    const { p, a, W, dv, H, F, ball: b } = f, S = p.s, m = this.G.throws.mid(p), near = s.side > 0 ? 0 : 1, k = 1, top = m[1] + .5 * S, c = W(m[0], top, m[2] + .24), free = b.st === 'free' && !b.own, o = W(m[0], 0, m[2]), past = (1 - sm(.15, .35, Math.hypot(b.x - o[0], b.z - o[2]) / S)) * (1 - sm(.30, .50, (b.y - m[1]) / S)), goal = s.board && free ? (1 - sm(.60, 1.20, Math.hypot(b.x - c[0], b.y - c[1], b.z - c[2]))) * (1 - past) : 0, was = a && a.near, by = was ? Math.max(0, t - was.t) : 1, to = was ? clamp(goal, was.k - by * LET, was.k + by * RISE) : goal, exact = goal > 0 && Math.abs(goal - (was ? was.k : 0)) < .4; if (a) a.near = { k: to, t }; // past: it is down by his head or neck, where no hand can follow it. exact: the ball comes to him and his hands go up to meet it, unless it has only just come loose. to: once somebody else has it, or it has gone by, they come away from it, but not at once
    for (const i of BOTH) {
      const g = sign(i), on = i === near; if (!on && !D.two) { const K = key(D.off, t); this.arm(f, i, K, [.55, -.60, -.30], k, 34, palmAt(D.palm, K[1])); continue; } const K = key(!on && D.far || D.arm, t), u = a && a.hit && on ? t - a.hit.t : 9, N = blend(palmAt(D.palm, u < .38 ? mix(K[1], curve(SWAT, u, 3), curve(SWAT, u, 1)) : K[1]), D.palm, to), n0 = unit(dv(g * N[0], N[1], N[2])); let q = W(m[0] + g * K[0] * S, m[1] + K[1] * S, m[2] + K[2] * S), w = k, up = 1 - to; // up: his hand rises with his shoulder, but the ball doesn't
      if (to) { const v = this.along(p, i, [b.x, b.y, b.z], n0); q = blend(q, [b.x, b.y, b.z].map((x, j) => x - n0[j] * GRIP[0] - v[j] * GRIP[1]), to); w = 1; }
      else if (u < 9) { const [z, l, y, d] = [1, 2, 3, 4].map(j => curve(SWAT, u, j)); if (u < .38) { const at = a.hit.at.map((x, j) => x - n0[j] * .12), go = W(m[0] + g * l * S, m[1] + y * S, m[2] + d * S); const off = sm(0, .10, u); q = blend(q, blend(at, go, off), z); up = 1 - z * (1 - off); } }
      q = this.within(p, i, q, mix(stretch((q[1] - m[1]) / S), FULL + .08, to)); H[i] = { p: q, f: this.along(p, i, q, n0), n: n0, w, up, pole: raise((q[1] - m[1]) / S), rate: 20 + 25 * to, exact, quick: a && a.hit && on ? 45 : 0, arc: t > .8, soft: 20 + 60 * to + (a && a.hit ? 40 * (1 - sm(.12, .34, t - a.hit.t)) : 0) }; F[i] = s.board ? 1 : .9;
    }
  }
  // --------------------------------------------------------------- down with a rebound
  // He has it, perhaps still in the air. p.board: what he went up with (a, if he jumped), where the ball was, and seconds since
  caught(p, b) { const a = p.act, c = Math.cos(p.yaw), s = Math.sin(p.yaw), x = b.x - p.x, z = b.z - p.z, up = a && a.name === 'block'; p.board = up ? { t: 0, a, at: [c * x - s * z, b.y, s * x + c * z] } : null; if (up) p.got = null; else this.G.throws.caught(p, b); }
  // the ball on its way down, from where he caught it
  bring(p, b, at) {
    const q = p.board; if (!q || q.t >= DOWN.end) return; const h = [b.x, b.y, b.z], [l, u, w] = key(DOWN.ball, q.t), k = sm(0, .14, q.t), e = 1 - sm(.50, DOWN.end, q.t), y = CHEST * p.s + u * p.s + airY(q.a); at(mix(q.at[0], l, k), mix(q.at[1], y, k), mix(q.at[2], w, k)); b.x = mix(h[0], b.x, e); b.y = mix(h[1], b.y, e); b.z = mix(h[2], b.z, e);
  }
  landing(f) {
    const { p, a, own, ball: b } = f, q = p.board; if (!q || q.t >= DOWN.end || a || !own || b.st !== 'hold') return null; const s = q.a.show || { board: true, kind: 'two', side: 1 }, D = (s.board ? BOARDS : CONTESTS)[s.kind], down = q.a.t > q.a.land, k = 1 - sm(.50, DOWN.end, q.t), v = K => K ? curve(K, q.a.t, 1) : 0;
    return { hands: 'chin', D, s, q, k, body: { twist: -v(D.twist) * s.side - DOWN.twist * s.side * sm(.2, .4, q.t) * k, lean: v(D.lean) + DOWN.lean * sm(.1, .35, q.t) * k, bend: v(D.bend) * s.side, sink: curve(DOWN.sink, q.t, 1), bow: 0, shrug: 0, legs: q.a.t < q.a.end ? this.legs(D, s, q.a.t) : null, turn: this.face(Math.min(q.a.t, q.a.end)), feet: down ? { wide: DOWN.feet[0], stag: DOWN.feet[1] * s.side } : null } };
  }
  // one hand each side of it and the elbows out, and from there to the way he holds it
  chin(f, { D, s, q, k }) {
    const { dv, H, F, ball: b } = f, B = [b.x, b.y, b.z], near = s.side > 0 ? 0 : 1; for (const i of BOTH) {
      const g = sign(i), h = H[i], late = D.two || i === near ? 1 : sm(.02, DOWN.join, q.t), n = unit(dv(-g * .92, -.05, .25)), v = flat(dv(0, mix(.95, .45, sm(.1, .4, q.t)), mix(.3, .8, sm(.1, .4, q.t))), n), w = 1, m = { p: B.map((x, j) => x - n[j] * GRIP[0] - v[j] * GRIP[1]), f: v, n, w, on: GRIP, pole: DOWN.elbows, rate: 26 }; F[i] = 1;
      H[i] = h ? { ...h, p: blend(h.p, m.p, k), f: unit(blend(h.f, m.f, k)), n: unit(blend(h.n, m.n, k)), pole: blend(h.pole || m.pole, m.pole, k), rate: 26 } : m; if (q.t < .08) H[i].soft = 55; if (late < 1) { const o = H[i], on = o.on; this.arm(f, i, key(D.off, q.a.t), [.55, -.60, -.30], 1, 26); const a = H[i]; H[i] = { ...o, p: blend(a.p, o.p, late), f: unit(blend(a.f, o.f, late)), n: unit(blend(a.n, o.n, late)), pole: blend(a.pole, o.pole, late), on: late > .9 ? on : null }; } // the other hand comes to it from where it was held out
    }
  }
  // --------------------------------------------------------------- for the ball in another man's hands
  reaching(f) {
    const { p, ball: b, c, s } = f, h = b.own; if (p.rt > 0 && !p.rq && h && h.team !== p.team) { const l = c * (b.x - p.x) - s * (b.z - p.z), k = { d: hyp(h.x - p.x, h.z - p.z), held: b.st === 'hold' ? 1 : 0, cross: Math.abs(l), behind: Math.cos(Math.atan2(p.x - h.x, p.z - h.z) - h.yaw) < -.3 ? 1 : 0 }, kind = chooseReach(k, this.r); p.rq = { t: 0, kind, side: (kind === 'across' ? -1 : 1) * (l >= 0 ? 1 : -1) }; Object.assign(p.rq, this.pick); }
    const q = p.rq; if (!q) return null; const D = REACHES[q.kind], g = q.side, k = sm(0, .12, q.t) * (1 - sm(.24, BACK, q.t)); if (q.t < .14 || !q.at) { const x = b.x - p.x, z = b.z - p.z; q.at = [c * x - s * z, b.y, s * x + c * z]; }
    return { hands: 'reach', D, q, k, body: { twist: -D.twist * g * k, lean: D.lean * k, bend: D.bend * g * k, sink: D.sink * mix(.6, 1, k), bow: 0, shrug: 0, feet: { wide: D.feet[0], stag: D.feet[1] * g } } };
  }
  reach(f, { D, q }) {
    const { p, W, dv, H, F } = f, S = p.s, m = this.G.throws.mid(p), near = q.side > 0 ? 0 : 1, go = sm(.02, .12, q.t), on = sm(.17, .28, q.t), w = 1 - sm(.38, BACK + .02, q.t);
    for (const i of BOTH) {
      const g = sign(i); if (i !== near && !D.two) { this.arm(f, i, D.off, [.60, -.60, -.30], w, 14); continue; } const n = unit(dv(g * D.palm[0], D.palm[1], D.palm[2])), A = q.at, to = W(A[0] + (D.two ? g * .10 : 0), A[1] - D.under, A[2]), v = this.along(p, i, to, n), hit = to.map((x, j) => x - n[j] * .09 - v[j] * .09 + dv(g * D.thru[0], D.thru[1], D.thru[2])[j] * on * S);
      const q0 = this.within(p, i, blend(W(m[0] + g * D.from[0] * S, m[1] + D.from[1] * S, m[2] + D.from[2] * S), hit, go * (1 - .6 * sm(.26, BACK, q.t))), mix(REACH, FULL - .02, go)); H[i] = { p: q0, f: this.along(p, i, q0, n), n, w, pole: [.55, -.55, -.35], rate: 30, soft: 42 }; F[i] = .8;
    }
  }
  // A pass is about to go by within his reach: out with an arm to where it will be. at: that place, to his left, up and in front of him
  inTheLane(f) {
    const { p, ball: b, c, s } = f, q = b.pass; if (b.st !== 'pass' || !q || q.from.team === p.team || q.lob || p.rt > 0) return null; const x = b.x - p.x, z = b.z - p.z, vx = b.vx - p.vx, vz = b.vz - p.vz, t = -(x * vx + z * vz) / (vx * vx + vz * vz || 1); if (t < -.10 || t > .34) return null;
    const by = hyp(x + vx * t, z + vz * t), T = Math.max(0, t - Math.sqrt(Math.max(0, MEET * MEET - by * by)) / (hyp(vx, vz) || 1)), dx = x + vx * T, dz = z + vz * T, y = b.y + b.vy * T - GRAVITY * T * T / 2, l = c * dx - s * dz, w = s * dx + c * dz; if (by > 1.05 || y > 2.25 * p.s || w < -.35) return null; const g = l >= 0 ? 1 : -1, k = 1 - sm(.14, .36, t), low = clamp(CHEST * p.s - .25 - y, 0, .9);
    return { hands: 'lane', at: [l, Math.max(.3, y), w], g, k, body: { twist: LANE.twist * -g * k * (Math.abs(l) < .25 ? .3 : -.2), lean: (LANE.lean + low * .35) * k, bend: LANE.bend * g * k * clamp(Math.abs(l) / .5, 0, 1), sink: (LANE.sink + low * .18) * k, bow: low * .25 * k, shrug: 0, feet: { wide: LANE.feet[0], stag: LANE.feet[1] * g } } };
  }
  lane(f, { at, g, k }) {
    const { p, W, dv, H, F } = f, i = g > 0 ? 0 : 1, n = unit(dv(g * LANE.palm[0], LANE.palm[1], LANE.palm[2])), to = W(...at), v = this.along(p, i, to, n), q = this.within(p, i, to.map((x, j) => x - n[j] * .10 - v[j] * .09)); H[i] = { p: q, f: v, n, w: k, arc: true, pole: raise((q[1] - this.G.throws.mid(p)[1]) / p.s), rate: 24, soft: 24 }; F[i] = 1; this.arm(f, 1 - i, LANE.off, [.60, -.60, -.30], k, 12);
  }
  // --------------------------------------------------------------- on his feet
  // a man he is near, or guards, has gone up to shoot: one of HANDS_UP, settled as it begins
  handUp(f, dt) {
    const { G } = this, { p, def, ball: b, c, s } = f, h = b.own || p.up && p.up.of; if (!def || !h || !h.act || h.act.name !== 'shot' && h.act.name !== 'layup' || h.act.ft || h.act.fake || h.act.t > h.act.rel + .30) return null; const d = hyp(h.x - p.x, h.z - p.z); if (!(d < 3.2 && (G.guard(h) === p || p === G.ctrl || d < 1.5))) return null;
    if (!p.up) { const l = c * (b.x - p.x) - s * (b.z - p.z); p.up = { of: h, act: h.act, t: 0, side: Math.abs(l) > .12 ? Math.sign(l) : p.pl.left ? 1 : -1, kind: chooseHandsUp({ d, rim: h.act.name === 'layup' ? 1 : 0 }, this.r), ...this.pick }; } p.up.t += dt;
    const D = HANDS_UP[p.up.kind], g = p.up.side, k = sm(.02, .22, p.up.t); f.upright = 1; return { hands: 'raised', D, g, k, body: { twist: -D.twist * g * k, lean: D.lean * k, bend: D.bend * g * k, sink: D.sink * k, bow: 0, shrug: (D.two ? .45 : .25) * k, feet: { wide: D.feet[0], stag: D.feet[1] * g } } };
  }
  raised(f, { D, g }) { const sway = Math.sin(this.G.t * 7 + f.p.id) * .02; for (const i of BOTH) if (D.two || sign(i) === g) { this.arm(f, i, [D.hand[0] + sway, D.hand[1], D.hand[2]], raise(D.hand[1]), 1, 14, D.palm); f.F[i] = 1; } else this.arm(f, i, D.off, [.60, -.60, -.20], 1, 9); }
  // A shot is on its way: he keeps his man behind him, or gets his hands ready
  waiting(f) {
    const { G } = this, { p, ball: b, c, s, sp } = f, o = b.shot; if (G.phase !== 'live' || !o || o.done || o.scored || b.st !== 'free' || b.y < 1.9 || G.dh(p, o.team) > 5.5 || o.by === p && b.t < .7) return null; const slow = 1 - sm(1.6, 3.2, sp); if (slow <= 0) return null; let e = null, d = 1.25;
    for (const q of G.p) if (q.team !== p.team && !q.off) { const r = hyp(q.x - p.x, q.z - p.z); if (r < d && G.dh(q, o.team) > G.dh(p, o.team) && s * (q.x - p.x) + c * (q.z - p.z) < -.15) { d = r; e = q; } } const D = WAITING[e ? 'box' : 'ready'], k = slow * sm(.05, .30, b.t);
    return { hands: 'wait', D, k, body: { twist: 0, lean: D.lean * k, bend: 0, sink: D.sink * k, bow: D.bow * k, shrug: 0, feet: { wide: D.feet[0], stag: D.feet[1] * (p.pl.left ? -1 : 1) } } };
  }
  wait(f, { D, k }) { for (const i of BOTH) this.arm(f, i, D.hand, D.pole, k, 10, D.palm); }
  // --------------------------------------------------------------- shared
  // one arm to a place measured from the middle of his shoulders. Without a palm it hangs open, facing in and down
  arm(f, i, [l, u, w], pole, k, rate, palm = [-.35, -.80, .45]) { const { p, W, dv, H, F } = f, g = sign(i), S = p.s, m = this.G.throws.mid(p), n = unit(dv(g * palm[0], palm[1], palm[2])), q = this.within(p, i, W(m[0] + g * l * S, m[1] + u * S, m[2] + w * S), stretch(u)); H[i] = { p: q, f: this.along(p, i, q, n), n, w: k, pole, rate, soft: rate, up: 1 }; F[i] = .6; }
  joint(p, i) { return p.rig.shoulder(i); }
  // the fingers go on the way the arm goes
  along(p, i, q, n) { const s = this.joint(p, i), d = q.map((v, j) => v - s[j]); return flat(Math.hypot(...d) > .05 ? unit(d) : [0, 1, 0], n); }
  // no farther from his shoulder than his arm goes
  within(p, i, q, most = REACH) { const s = this.joint(p, i), d = q.map((v, j) => v - s[j]), l = Math.hypot(...d), R = most * p.s * p.rig.armL; return l > R ? s.map((v, j) => v + d[j] * R / l) : q; }
}
