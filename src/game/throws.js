// Passes and catches on a man: where the ball, his hands and his trunk are. What each looks like is in animation/passes.js.
import { clamp, sm, mix, hyp } from '../math.js';
import { GRAVITY } from './court.js';
import { curve } from '../animation/dunks.js';
import { PASSES, CATCHES, chooseCatch } from '../animation/passes.js';
const MID = [0, 1.50, .04]; // the middle of a man's shoulders as he stands, to his left, up and in front of him
const GRIP = [.142, .085], BOTH = [0, 1], TAKE = .20, SLIP = 2.6, sign = i => i ? -1 : 1; // TAKE: seconds in which a caught ball comes in to where he holds it; SLIP: how fast a palm turns round the ball as he winds up, in metres a second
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
    const hold = (i, n) => { const s = joint(i), o = dv(0, .12, .20), f = flat(unit(at.map((v, j) => v - s[j])).map((v, j) => v + o[j]), n); return { p: at.map((v, j) => v - n[j] * GRIP[0] - f[j] * GRIP[1]), f, n }; }; // the fingers follow the arm
    if (D.two) { for (const i of BOTH) { const g = sign(i), h = hold(i, unit(dv(g * P[0], P[1], P[2]))), z = gone, n = flat(blend(h.n, dv(g * .55, -.75, .25), z), h.f); H[i] = { p: blend(h.p, W(l + g * .15 * S, u, w + .02), z), f: h.f, n, w: own ? 1 : k, on: own ? GRIP : null, begin: !t, slip: SLIP, pole: [.62, -.42, -.10], rate: own ? 24 : 20 }; F[i] = own ? 1 : 2; } return; }
    const i = a.hand, g = a.side, j = 1 - i, h = hold(i, unit(dv(g * P[0], P[1], P[2]))), up = sm(-.15, .25, curve(D.ball, t, 2)); H[i] = { ...h, w: own ? 1 : k, on: own ? GRIP : null, begin: !t, slip: SLIP, pole: D.elbow ? [1, 2, 3].map(i => curve(D.elbow, t, i)) : [mix(.55, .75, up), mix(-.55, -.05, up), mix(-.45, -.10, up)], rate: own ? 26 : 30 }; F[i] = own ? 1 : 2;
    const m = this.mid(p), q = W(m[0] - g * curve(D.free, t, 1) * S, m[1] + curve(D.free, t, 2) * S, m[2] + curve(D.free, t, 3) * S), off = D.off ? sm(D.off, D.off + .12, t) : 1, e = sign(j), n1 = unit(dv(-e * .55, -.65, .40)), f1 = flat(unit(q.map((v, k) => v - joint(j)[k])), n1), s = hold(j, unit(dv(-e * .90, .15, .15))), n = unit(blend(s.n, n1, off));
    H[j] = { p: blend(s.p, q, off), f: flat(blend(s.f, f1, off), n), n, w: k * (D.off ? 1 : sm(0, .12, t)), pole: [.60, -.55, -.35], rate: 16 }; F[j] = 1 - .6 * off;
  }
  // his trunk, knees and feet while he throws or catches: null if he does neither
  body(f) {
    const { p, a } = f, D = this.of(p); if (D) { const t = a.t, v = (K, o = 0) => K ? curve(K, t, 1) : o; return { twist: v(D.twist) * a.side, lean: v(D.lean), bend: v(D.bend) * a.side, sink: v(D.sink), bow: 0, shrug: 0, feet: t < a.end - .12 ? { wide: D.feet[0], stag: D.feet[1] * a.side } : null }; }
    const c = f.take = this.catching(f); if (!c) return null; const C = CATCHES[c.kind], k = c.k, reach = C.reach ? 1 : .4;
    return { twist: clamp(Math.atan2(c.at[0], Math.max(.25, c.at[2])), -1, 1) * .55 * k, lean: C.lean * k, bend: clamp(c.at[0], -.6, .6) * .35 * reach * k, sink: C.sink * k, bow: C.lean > .2 ? .12 * k : 0, shrug: (C.shrug || 0) * k, feet: { wide: C.feet[0], stag: C.feet[1] } };
  }
  // --------------------------------------------------------------- the catch
  // Where he will meet a pass that is on its way to him, how he takes it and how far into that he is; or, just after, how much of it is left.
  // at: the ball as he takes it, to his left, up and in front of him
  catching({ p, a, own, ball: b, c, s }) {
    const q = p.got; if (own && q && !a && b.st === 'hold') { const k = 1 - sm(.02, TAKE + .10, q.t); return k > 0 ? { kind: q.kind, at: q.at, k, had: true } : null; }
    if (own || a || p.emo || b.st !== 'pass' || !b.pass || b.pass.to !== p || b.pass.lob) return null; const at = this.meeting(p, b, c, s), left = at.t, kind = this.kind(p, at, b.pass), k = 1 - sm(CATCHES[kind].early ? .34 : .20, CATCHES[kind].early ? .60 : .42, left); b.pass.take = { kind, at: at.at }; return k > 0 ? { kind, at: at.at, k } : null;
  }
  kind(p, { at }, q) { return chooseCatch({ u: at[1] / p.s, l: at[0], ready: q && q.ready, hands: p.A.seed > .35 }); }
  // when and where the ball comes within his reach, if both keep going as they are
  meeting(p, b, c = Math.cos(p.yaw), s = Math.sin(p.yaw)) {
    const x = b.x - p.x, z = b.z - p.z, vx = b.vx - p.vx, vz = b.vz - p.vz, v2 = vx * vx + vz * vz || 1, m = -(x * vx + z * vz) / v2, mx = x + vx * m, mz = z + vz * m, miss = mx * mx + mz * mz, R = .50, t = Math.max(0, m - (miss < R * R ? Math.sqrt((R * R - miss) / v2) : 0)), dx = x + vx * t, dz = z + vz * t, low = b.pass.floor && !b.pass.hit;
    return { t, at: [c * dx - s * dz, low ? b.pass.y : clamp(b.y + b.vy * t - GRAVITY * t * t / 2, .35, 2.3 * p.s), s * dx + c * dz] };
  }
  // he has it: remember where, so that it comes in from there
  caught(p, b) { const c = Math.cos(p.yaw), s = Math.sin(p.yaw), x = b.x - p.x, z = b.z - p.z, h = [c * x - s * z, b.y, s * x + c * z], q = b.pass && b.pass.to === p && b.pass.take, at = q && hyp(...q.at.map((v, i) => v - h[i])) < .3 ? q.at : h; p.got = { t: 0, at, h, kind: b.pass && b.pass.to !== p ? 'one' : this.kind(p, { at }, b.pass), cut: !!b.pass && b.pass.to !== p }; } // where his hands were waiting, if that is about right
  // The ball on its way in, from where he caught it (q.h). It is drawn between the hands that waited for it (q.at), which go by how he stands
  bring(p, b, at) { const q = p.got; if (!q || q.t >= TAKE) return; const k = 1 - sm(.02, TAKE, q.t), h = [b.x, b.y, b.z]; at(...q.h); b.x = mix(h[0], b.x, k); b.y = mix(h[1], b.y, k); b.z = mix(h[2], b.z, k); this.G.flight.lead(p, q.at.map((v, i) => (v - q.h[i]) * k)); }
  // his hands turn from the way he caught it to the way he holds it
  settle(f) { const h = [...f.H], { k } = f.take, { got } = f.p, soft = got && got.cut && got.t < .15 ? { soft: 40 } : {}; this.receive({ ...f, take: { ...f.take, ball: [f.ball.x, f.ball.y, f.ball.z], k: 1 } }); for (const i of BOTH) { const q = f.H[i]; if (!h[i]) continue; const v = unit(blend(h[i].f, q.f, k)), n = flat(unit(blend(h[i].n, q.n, k)), v), on = h[i].on && q.on, m = [f.ball.x, f.ball.y, f.ball.z]; f.H[i] = { ...h[i], p: on ? m.map((c, j) => c - n[j] * GRIP[0] - v[j] * GRIP[1]) : blend(h[i].p, q.p, k), f: v, n, pole: blend(h[i].pole, q.pole, k), ...soft }; /* round the ball from one hold to the other, not through it */ } }
  // his hands go out to where it will be, and close on it
  receive(f) {
    const { p, take: q, W, dv, H, F } = f, C = CATCHES[q.kind], at = q.ball || W(...q.at), near = q.at[0] >= 0 ? 0 : 1, out = Math.max(.25, Math.hypot(q.at[0], q.at[2])), x = q.at[0] / out, z = q.at[2] / out, d = (l, u, w) => dv(l * z + w * x, u, w * z - l * x); // the way it comes from, more or less
    for (const i of BOTH) { const g = sign(i); if (C.one && i !== near) { H[i] = { p: W(g * .24, 1.18 * p.s, .34), f: d(-g * .20, .50, .80), n: d(-g * .60, -.30, .60), w: q.k * .9, pole: [.55, -.55, -.20], rate: 14, soft: 16 }; F[i] = .8; continue; }
      const n = unit(d(g * C.palm[0], C.palm[1], C.palm[2])), v = flat(unit(d(g * C.fingers[0], C.fingers[1], C.fingers[2])), n); H[i] = { p: at.map((v0, j) => v0 - n[j] * GRIP[0] - v[j] * GRIP[1]), f: v, n, w: q.k, on: GRIP, pole: [.60, -.50, -.15], rate: 16 }; F[i] = 1; }
  }
}
