// Two men up against each other: who is leaning on whom, and where that puts the arms and the trunk of each. What each way looks like is in animation/holds.js.
// It only shows what contact.js and the rest have decided, and rolls no dice, so none of it changes a game.
import { clamp, hyp, mix, sm } from '../math.js';
import { APART, HOLDS, REEL, TOUCHING } from '../animation/holds.js';
import { inside } from '../animation/trunk.js';
const SHADE = .13; // how far he leans to his own left when they stand chest to chest, in radians
const BOTH = [0, 1], PALM = .025, KNUCKLES = .085, sign = i => i ? -1 : 1, unit = v => { const l = Math.hypot(...v) || 1; return v.map(q => q / l); }; // PALM: how far his wrist is from what his palm is on, in metres, and KNUCKLES how far behind it
export class Holds {
  constructor(G) { this.G = G; this.pick = null; } // pick: a kind to show whatever the moment
  // The hold a man is in, if any. p.hd: { kind, of: the other man, side: 1 if it is his left arm that touches him, k: how much of it he is doing }. Between one and the next his arms come down first
  on(f, dt) {
    const { p } = f; if (p.reel && (p.reel.t += dt) > REEL.end) p.reel = null; if (p.reel && !f.a && !f.work && !p.hd && !f.own) return this.reeling(f, p.reel); const was = p.hd, now = this.find(f), stays = was && now && now.of === was.of && now.kind === was.kind && (now.side === was.side || !f.own && Math.abs(now.l) < .22); if (!was && !now) return null;
    const q = p.hd = was || { ...now, k: 0, t: 0 }, D = HOLDS[q.kind], to = stays || !was ? this.near(p, q.of) : 0, tau = to > q.k ? D.in : D.out; q.t += dt; q.k += (to - q.k) * (1 - Math.exp(-dt / tau)); if (!to && q.k < .04 || f.work && !f.arm) { p.hd = null; return null; } if (f.work) return null; // something else has his arms
    const { x, z } = q.of, [l, w] = this.from(f, x, z), n = hyp(l, w) || 1, k = q.k; const face = Math.max(0, w / n), A = D.lean * (1 - .25 * face); // face to face, each keeps his head on his own left of the other's
    return { q, D, on: { rig: q.of.rig, x, z, k }, body: { twist: -D.twist * q.side * k, lean: A * w / n * k, bend: (A * l / n + SHADE * face * face) * k, sink: D.sink * k, bow: D.bow * k, shrug: 0, feet: D.feet && !f.own && k > .5 && f.sp < 1.5 ? { wide: D.feet[0], stag: D.feet[1] * q.side } : null } };
  }
  reeling({ p }, { t, k }) { const w = sm(0, .10, t) * (1 - sm(.32, REEL.end, t)) * k; return { reel: w, body: { twist: 0, lean: REEL.lean * w, bend: 0, sink: REEL.sink * w, bow: 0, shrug: .2 * w, feet: { wide: REEL.feet[0], stag: REEL.feet[1] * (p.pl.left ? 1 : -1) } } }; }
  // how much of it he does at this distance
  near(p, e) { return 1 - sm(TOUCHING, APART, hyp(e.x - p.x, e.z - p.z)); }
  // a place seen from him: to his left and in front of him
  from({ p, c, s }, x, z) { const dx = x - p.x, dz = z - p.z; return [c * dx - s * dz, s * dx + c * dz]; }
  // the man he is up against and what the two of them are doing
  find(f) {
    const { G } = this, { p, a, own, ball: b } = f; if (a || p.emo || p.stun > .2 || !G.playing || G.o.solo && !this.pick || p.rq || p.up || p.got && p.got.t < .7 || p.cr || p.sp || p.bk || p.hs || p.ob || own && b.st !== 'drib' || b.st === 'pass' && b.pass.to === p) return null;
    let e = null, d = APART; for (const q of G.p) { if (q.team === p.team || q.off || q.act && !q.act.overlay) continue; const r = hyp(q.x - p.x, q.z - p.z) - (p.hd && p.hd.of === q ? .08 : 0); if (r < d) { d = r; e = q; } } if (!e) return null;
    const [l, w] = this.from(f, e.x, e.z), kind = this.pick || this.kind(f, e, l, w); return kind ? { kind, of: e, l, side: this.side(f, e, kind, l) } : null;
  }
  kind({ p, own, sp, ball: b }, e, l, w) {
    const { G } = this, attacks = G.poss === p.team, h = b.own, v = hyp(e.vx, e.vz), ahead = this.ahead(p, e), back = Math.sin(e.yaw) * (p.x - e.x) + Math.cos(e.yaw) * (p.z - e.z) < -.25 * hyp(p.x - e.x, p.z - e.z); // back: that man has his back to him
    if (!attacks && G.picks.stands(e)) return sp > .8 || p.hu > 0 ? 'over' : null; if (G.picks.stands(p)) return null;
    if (own) return p.post ? 'back' : w > -.35 ? 'shield' : null;
    if (b.st === 'free' && b.shot && !b.shot.done) return ahead ? null : w > 0 ? 'crash' : null; // whoever is in front boxes out, see arms.js
    if (h === e) return w < 0 ? null : e.post || back ? 'bar' : v > 1.2 ? 'ride' : null; if (Math.abs(sp - v) > 2.6 || w < -.1) return null; return attacks ? G.post.seal && G.post.seal.by === p ? 'back' : 'fend' : 'feel';
  }
  // is he nearer the hoop that is being shot at?
  ahead(p, e) { const { G } = this, t = G.ball.shot ? G.ball.shot.team : G.poss; return G.dh(p, t) < G.dh(e, t); }
  // The arm that touches him: the one on his side. The man with the ball only gives him a shoulder on the side he dribbles on
  side({ p, own }, e, kind, l) { if (own && (kind === 'back' || Math.abs(l) < .25)) return -p.sd; if (Math.abs(l) > .10) return Math.sign(l); return p.hd && p.hd.of === e ? p.hd.side : p.pl.left ? -1 : 1; }
  hands(f) {
    const { G } = this, { p, own, H, F } = f, { q, D, reel } = f.hold, m = G.throws.mid(p); if (reel) { for (const i of BOTH) this.own(f, i, REEL.arms, [.40, -.75, -.40], reel, m); return; } const i = q.side > 0 ? 0 : 1, k = q.k; if (own && p.dw && p.dw.i === i) return;
    if (D.free) { this.own(f, i, D.free, [.55, -.35, .10], k, m); } else {
      const A = D.arm, g = sign(i), t = this.surface(p, q.of, A.y, A.round * -g), n = t.out.map(v => -v), across = [t.out[2] * g, 0, -t.out[0] * g], d = unit([0, 1, 2].map(j => across[j] * A.across + (j === 1 ? A.up : 0) - t.out[j] * .15)), a = d.reduce((s, v, j) => s + v * n[j], 0), v = unit(d.map((x, j) => x - n[j] * a)), to = t.at.map((x, j) => x + t.out[j] * PALM - v[j] * KNUCKLES), w = G.arms.within(p, i, to);
      H[i] = { p: w, f: v, n, w: own ? Math.max(k, H[i] ? H[i].w * (1 - k) : 0) : k, pole: A.tuck ? this.elbow(f, q, A) : A.pole, rate: 16, soft: 26, arc: true, calm: true }; F[i] = .8;
    }
    if (D.off && !own) { const j = 1 - i; this.own(f, j, D.off, [.60, -.60, -.25], k * .9, m); }
  }
  // With the other man beside him and not in front, an elbow that went out to the side would be in him: it goes back instead
  elbow(f, { of: e, side }, A) { const [l, w] = this.from(f, e.x, e.z), k = sm(.55, 1.05, Math.atan2(l * side, w)); return A.pole.map((v, j) => mix(v, A.tuck[j], k)); }
  // an arm that touches nobody: a place measured from the middle of his shoulders
  own(f, i, [l, u, w], pole, k, m) { const { p, W, dv, H, F } = f, g = sign(i), S = p.s, n = unit(dv(-g * .25, -.65, .70)), at = this.G.arms.within(p, i, W(m[0] + g * l * S, m[1] + u * S, m[2] + w * S)); H[i] = { p: at, f: this.G.arms.along(p, i, at, n), n, w: k, pole, rate: 12, soft: 14, calm: true }; F[i] = .6; }
  /* A place on another man's shirt: y up on the model and `round` radians round him from the side p is on. Where that is: at, and which way is out of him there: out. His rig is from this step or the last, so it is moved to where
     he is now */
  surface(p, e, y, round) {
    const { rig } = e, S = rig.s, d = hyp(p.x - e.x, p.z - e.z) || 1, a = Math.atan2(p.x - e.x, p.z - e.z) + round, u = [Math.sin(a), 0, Math.cos(a)], P = rig.P, { C } = rig.L, lo = C.Pelvis * 3, hi = C.Spine2 * 3, h = y * S + P[lo + 1] - (rig.L.like || rig.L).H.Pelvis[1] * S, k = clamp((h - P[lo + 1]) / (P[hi + 1] - P[lo + 1] || 1), -.2, 1.3), x = rig.x ?? e.x, z = rig.z ?? e.z, o = [mix(P[lo], P[hi], k), h, mix(P[lo + 2], P[hi + 2], k)];
    let near = 0, far = .42 * S; for (let i = 0; i < 9; i++) { const r = (near + far) / 2; if (inside(rig, [o[0] + u[0] * r, h, o[2] + u[2] * r])) near = r; else far = r; } return { at: [o[0] + u[0] * far + e.x - x, h, o[2] + u[2] * far + e.z - z], out: u, d };
  }
}
