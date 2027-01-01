// Passes and catches on a man: where the ball, his hands and his trunk are. What each looks like is in animation/passes.js.
import { clamp, sm, mix, hyp, wrap } from '../math.js';
import { GRAVITY } from './court.js';
import { curve } from '../animation/dunks.js';
import { PASSES, CATCHES, gathers, chooseCatch } from '../animation/passes.js';
const MID = [0, 1.50, .04]; // the middle of a man's shoulders as he stands, to his left, up and in front of him
const GRIP = [.142, .085], BOTH = [0, 1], TAKE = .20, sign = i => i ? -1 : 1; // TAKE: seconds in which a caught ball comes in to where he holds it
const ROOM = .44, HIGH = .16, DOWN = .30, WIDE = 1.05, ROUND = 1.6, FAR = .72, FORE = .04, MOVE = .30; // how far from the middle of his shoulders he takes a ball, in metres, one over his head and one by his knees; how far to the side of where his chest faces with both hands, and with one, in radians; the farthest he is sent for it; and how far in front of his chest it always is, however he leans, unless that would move it further than MOVE
const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2], unit = v => { const l = Math.hypot(...v) || 1; return v.map(q => q / l); }, flat = (v, n) => { const d = dot(v, n); return unit(v.map((q, k) => q - n[k] * d)); }, blend = (a, b, k) => a.map((v, j) => mix(v, b[j], k));
export class Throws {
  constructor(G) { this.G = G; }
  of(p) { const a = p.act; return a && a.name === 'pass' && PASSES[a.kind]; }
  // --------------------------------------------------------------- the pass
  // Where the middle of his shoulders is, to his left, up and in front of him: as last drawn, however low he is and whatever his legs are doing
  mid(p) {
    const r = p.rig; if (r.sx == null) return MID.map(v => v * p.s); const [l, u] = [0, 1].map(i => r.shoulder(i)), x = (l[0] + u[0]) / 2 - r.sx, z = (l[2] + u[2]) / 2 - r.sz, c = Math.cos(p.yaw), s = Math.sin(p.yaw); return [c * x - s * z, (l[1] + u[1]) / 2, s * x + c * z];
  }
  // The ball at this point of it, to his left, up and in front of him. plain: as if he stood straight, which is where the game counts it from as it leaves him,
  // so that how he stands never changes what becomes of a pass
  path(p, a, plain = false) { const K = PASSES[a.kind].ball, S = p.s, m = plain ? MID.map(v => v * S) : this.mid(p); return [m[0] + curve(K, a.t, 1) * a.side * S, Math.max(.3, m[1] + curve(K, a.t, 2) * S), m[2] + curve(K, a.t, 3) * S]; }
  // both hands behind it, or one with the other on the side of it, and on the way they were going once it has gone
  hands(f) {
    const { p, a, W, dv, H, F, ball: b, own } = f, D = PASSES[a.kind], t = a.t, S = p.s, [l, u, w] = this.path(p, a), at = own ? [b.x, b.y, b.z] : W(l, u, w), gone = sm(a.rel, a.rel + .10, t), k = 1 - sm(a.end - .18, a.end, t), P = [1, 2, 3].map(i => curve(D.palm, t, i)), joint = i => p.rig.shoulder(i);
    // The last dribble can leave a palm on top of the ball. Roll it
    // behind the ball during the gather, leaving full speed for release.
    const turn = sm(0, Math.min(.11, a.rel * .65), t);
    const slip = gathers(a.kind) ? mix(1.95, 2.6, turn) : 2.6;
    const hold = (i, n) => { const s = joint(i), o = dv(0, .12, .20), f = flat(unit(at.map((v, j) => v - s[j])).map((v, j) => v + o[j]), n); return { p: at.map((v, j) => v - n[j] * GRIP[0] - f[j] * GRIP[1]), f, n }; }; // the fingers follow the arm
    if (D.two) {
      for (const i of BOTH) {
        const g = sign(i), h = hold(i, unit(dv(g * P[0], P[1], P[2])));
        // Roll the thumbs down and reach along the pass. The grip alone points the fingers across a bounce pass.
        const z = own ? 0 : gone, fwd = dv(g * .16, D.floor ? -.68 : -.10, 1);
        const fingers = unit(blend(h.f, fwd, z)), n = flat(blend(h.n, dv(g * .75, -.55, .12), z), fingers);
        H[i] = { p: blend(h.p, W(l + g * .23 * S, u, w + .06), z), f: fingers, n, w: own ? 1 : k, on: own ? GRIP : null, begin: !t, slip, pole: [.62, -.42, -.10], rate: own ? 24 : 20 };
        F[i] = own ? 1 : 2;
      }
      return;
    }
    const i = a.hand, g = a.side, j = 1 - i, up = sm(-.15, .25, curve(D.ball, t, 2));
    // An underhand pass has only 130 ms to get under the last bounce.
    // Reach around the side first so the wrist never cuts through it.
    const palm = unit(dv(g * P[0], P[1], P[2]));
    const h = hold(i, a.kind === 'dump' && turn < 1 ? unit(blend(dv(-g * .75, -.45, .48), palm, turn)) : palm);
    H[i] = { ...h, w: own ? 1 : k, on: own ? GRIP : null, begin: !t, slip, pole: D.elbow ? [1, 2, 3].map(i => curve(D.elbow, t, i)) : [mix(.55, .75, up), mix(-.55, -.05, up), mix(-.45, -.10, up)], rate: own ? 26 : 30 }; F[i] = own ? 1 : 2;
    const m = this.mid(p), q = W(m[0] - g * curve(D.free, t, 1) * S, m[1] + curve(D.free, t, 2) * S, m[2] + curve(D.free, t, 3) * S), off = D.off ? sm(D.off, D.off + .12, t) : 1, e = sign(j), n1 = unit(dv(-e * .55, -.65, .40)), f1 = flat(unit(q.map((v, k) => v - joint(j)[k])), n1), s = hold(j, unit(dv(-e * .90, .15, .15))), n = unit(blend(s.n, n1, off));
    H[j] = { p: blend(s.p, q, off), f: flat(blend(s.f, f1, off), n), n, w: k * (D.off ? 1 : sm(0, .12, t)), pole: [.60, -.55, -.35], rate: 16, soft: D.freeSoft }; F[j] = 1 - .6 * off;
  }
  // his trunk, knees and feet while he throws or catches: null if he does neither
  body(f) {
    const { p, a } = f, D = this.of(p); if (D) { const t = a.t, v = (K, o = 0) => K ? curve(K, t, 1) : o; return { twist: v(D.twist) * a.side, lean: v(D.lean), bend: v(D.bend) * a.side, sink: v(D.sink), bow: 0, shrug: 0, feet: t < a.end - .12 ? { wide: D.feet[0], stag: D.feet[1] * a.side } : null }; }
    const c = f.take = this.catching(f); if (!c) return null; const C = CATCHES[c.kind], k = c.k, reach = C.reach ? 1 : .4;
    return { twist: clamp(Math.atan2(c.to[0], Math.max(.25, c.to[2])), -1, 1) * .55 * k, lean: C.lean * k, bend: clamp(c.at[0], -.6, .6) * .35 * reach * k, sink: C.sink * k, bow: C.lean > .2 ? .12 * k : 0, shrug: (C.shrug || 0) * k, tall: sm(1.25, 1.55, c.at[1] / p.s) * k, feet: { wide: C.feet[0], stag: C.feet[1] } };
  }
  // --------------------------------------------------------------- the catch
  // Where he will meet a pass that is on its way to him, how he takes it and how far into that he is; or, just after, how much of it is left.
  // at: the ball as he takes it, to his left, up and in front of him, and to: where it will be by itself, which he turns to
  catching({ p, a, own, ball: b, c, s }) {
    const q = p.got; if (own && q && !a && b.st === 'hold') { const k = 1 - sm(.02, TAKE + .10, q.t); return k > 0 ? { kind: q.kind, at: q.at, to: q.at, k, had: true } : null; }
    if (own || a || p.emo || b.st !== 'pass' || !b.pass || b.pass.to !== p || b.pass.lob) return null;
    const met = this.meeting(p, b, c, s), left = met.t, kind = this.kind(p, met, b.pass), at = this.before(p, met.at, kind, b.pass.take), k = 1 - sm(CATCHES[kind].early ? .34 : .20, CATCHES[kind].early ? .60 : .42, left);
    // On a lead pass the runner can outrun the projected catch point.
    // Show a target on the side the pass came from, then bring it forward
    // with the stride. Keep the original forecast for possession and timing.
    const from = b.pass.from, speed = s * p.vx + c * p.vz;
    if (speed > 3.5 && from?.x != null) {
      const side = clamp((c * (from.x - p.x) - s * (from.z - p.z)) / 2, -1, 1);
      const run = sm(3.5, 5, speed) * (1 - sm(-.1, .32, met.at[2]));
      at[0] = mix(at[0], .45 * side * p.s, run);
      at[2] = mix(at[2], (.53 + .07 * (1 - Math.abs(side))) * p.s, run);
    }
    // The bounce replaces a predicted height with a measured one. Ease
    // the correction while the ball is still out of reach.
    const was = b.pass.take;
    if (was && b.pass.hit) at[1] = mix(at[1], was.at[1], sm(.04, .15, left) * Math.exp(-18 * this.G.dt));
    b.pass.take = { kind, at, to: met.at }; return k > 0 ? { kind, at, to: met.at, k, left } : null;
  }
  // The nearest place to that where his hands can take it: in front of his chest or beside it, however he leans or is turned just now, and far enough from his shoulders to have room for his arms. When he pulls up or crouches they are well ahead of his hips,
  // and a ball half a metre in front of those would have his hands behind them. Straight behind him, he keeps to the side he is on, was
  before(p, at, kind, was = null) {
    const S = p.s, { G, L } = p.rig, i = L.C.Spine2 * 9, m = this.mid(p), face = p.rig.sx == null ? 0 : Math.atan2(G[i + 2], G[i + 8]) - p.yaw, turn = q => wrap(Math.atan2(q[0] - m[0], q[2] - m[2]) - face); let a = turn(at); const g = was ? turn(was.at) : 0; if (Math.abs(a) > 2.4 && a * g < 0) a = -a;
    a = clamp(a, ...(CATCHES[kind].one ? [-ROUND, ROUND] : [-WIDE, WIDE])); const up = (at[1] - m[1]) / S, room = mix(mix(ROOM, DOWN, sm(.35, .65, -up)), HIGH, sm(.15, .45, up)), beside = Math.abs(Math.sin(a)) * .18, d = clamp(hyp(at[0] - m[0], at[2] - m[2]), (room + beside) * S, FAR * S), to = [m[0] + Math.sin(a + face) * d, at[1], m[2] + Math.cos(a + face) * d];
    const down = p.rig.sx == null ? 0 : G[i + 5], flat = Math.sqrt(1 - down * down), k = clamp((FORE * S - Math.cos(a) * d * flat - (at[1] - m[1]) * down) / Math.max(.5, flat), 0, MOVE * S); return [to[0] + Math.sin(face) * k, to[1], to[2] + Math.cos(face) * k]; // leaning forward, what is straight up is behind his chest
  }
  kind(p, { at }, q) { return chooseCatch({ u: at[1] / p.s, l: at[0], ready: q && q.ready, hands: p.A.seed > .35 }); }
  // when and where the ball comes within his reach, if both keep going as they are
  meeting(p, b, c = Math.cos(p.yaw), s = Math.sin(p.yaw)) {
    const x = b.x - p.x, z = b.z - p.z, vx = b.vx - p.vx, vz = b.vz - p.vz, v2 = vx * vx + vz * vz || 1, m = -(x * vx + z * vz) / v2, mx = x + vx * m, mz = z + vz * m, miss = mx * mx + mz * mz, R = .50, t = Math.max(0, m - (miss < R * R ? Math.sqrt((R * R - miss) / v2) : 0)), dx = x + vx * t, dz = z + vz * t, low = b.pass.floor && !b.pass.hit;
    return { t, at: [c * dx - s * dz, low ? b.pass.y : clamp(b.y + b.vy * t - GRAVITY * t * t / 2, .35, 2.3 * p.s), s * dx + c * dz] };
  }
  // he has it: remember where, so that it comes in from there
  caught(p, b) { const c = Math.cos(p.yaw), s = Math.sin(p.yaw), x = b.x - p.x, z = b.z - p.z, h = [c * x - s * z, b.y, s * x + c * z], q = b.pass && b.pass.to === p && b.pass.take, near = q && hyp(...q.to.map((v, i) => v - h[i])) < .3, kind = b.pass && b.pass.to !== p ? 'one' : near ? q.kind : this.kind(p, { at: h }, b.pass); p.got = { t: 0, speed: hyp(b.vx - p.vx, b.vz - p.vz), run: sm(.4, 2, hyp(p.vx, p.vz)), at: near ? q.at : this.before(p, h, kind), h, kind, cut: !!b.pass && b.pass.to !== p }; const off = p.got.at.map((v, i) => v - h[i]); if (near && hyp(...off) < .6) this.G.flight.lead(p, off); } // where his hands were waiting, if that is about right
  // The ball on its way in, from where he caught it (q.h). It is drawn between the hands that waited for it (q.at), which go by how he stands
  bring(p, b, at) {
    const q = p.got;
    if (!q || q.t >= TAKE) return;
    const k = 1 - sm(.02, TAKE, q.t), h = [b.x, b.y, b.z];
    at(...q.h);
    b.x = mix(h[0], b.x, k); b.y = mix(h[1], b.y, k); b.z = mix(h[2], b.z, k);
    // Give with the catch as the elbows bend, then let the hold take
    // over. Move the drawn ball and the two hand targets together.
    const pace = sm(4, 14, q.speed ?? 9);
    // A receiver already in stride keeps the ball out in front so the
    // guide arm can guard the next bounce.
    const run = q.run ?? 0, peak = .04 + .025 * pace * (1 - run);
    const amount = mix(.10 + .15 * pace, .12, run);
    const give = q.cut ? 0 : amount * sm(0, peak, q.t) * (1 - sm(peak, .17 - .04 * run, q.t));
    this.G.flight.lead(p, q.at.map((v, i) => (v - q.h[i]) * k - (i === 1 ? 0 : v * give)));
  }
  // his hands turn from the way he caught it to the way he holds it
  settle(f) { const h = [...f.H], { k } = f.take, { got } = f.p, soft = got && got.cut && got.t < .15 ? { soft: 40 } : {}; this.receive({ ...f, take: { ...f.take, ball: [f.ball.x, f.ball.y, f.ball.z], k: 1 } }); for (const i of BOTH) { const q = f.H[i]; if (!h[i]) continue; const v = unit(blend(h[i].f, q.f, k)), n = flat(unit(blend(h[i].n, q.n, k)), v), on = h[i].on && q.on, m = [f.ball.x, f.ball.y, f.ball.z]; f.H[i] = { ...h[i], p: on ? m.map((c, j) => c - n[j] * GRIP[0] - v[j] * GRIP[1]) : blend(h[i].p, q.p, k), f: v, n, pole: blend(h[i].pole, q.pole, k), ...soft }; /* round the ball from one hold to the other, not through it */ } }
  // his hands go out to where it will be, and close on it
  receive(f) {
    const { p, take: q, W, dv, H, F } = f, C = CATCHES[q.kind], at = q.ball || W(...q.at), near = q.at[0] >= 0 ? 0 : 1, out = Math.max(.25, Math.hypot(q.at[0], q.at[2])), x = q.at[0] / out, z = q.at[2] / out, d = (l, u, w) => dv(l * z + w * x, u, w * z - l * x); // the way it comes from, more or less
    // Show an open target on approach. The fingers begin to close
    // before impact and wrap as the elbows take the weight.
    const close = q.ball ? 1 : 1 - sm(0, .13, q.left ?? 0);
    for (const i of BOTH) { const g = sign(i); if (C.one && i !== near) { H[i] = { p: W(g * .24, 1.18 * p.s, .34), f: d(-g * .20, .50, .80), n: d(-g * .60, -.30, .60), w: q.k * .9, pole: [.55, -.55, -.20], rate: 14, soft: 16 }; F[i] = .8; continue; }
      const n = unit(d(g * C.palm[0], C.palm[1], C.palm[2])), v = flat(unit(d(g * C.fingers[0], C.fingers[1], C.fingers[2])), n); H[i] = { p: at.map((v0, j) => v0 - n[j] * GRIP[0] - v[j] * GRIP[1]), f: v, n, w: q.k, on: GRIP, cup: close, pole: [.60, -.50, -.15], rate: 16 }; F[i] = .38 + .62 * close; }
  }
}
