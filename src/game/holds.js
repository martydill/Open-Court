import { give, secondSeal } from './pressure.js';
import { Duels } from './duels.js';
// Two men up against each other: who is leaning on whom, and where that puts the arms and the trunk of each. What each way looks like is in animation/holds.js.
// It only shows what contact.js and the rest have decided, and rolls no dice, so none of it changes a game.
import { clamp, hyp, mix, sm } from '../math.js';
import { APART, HOLDS, REEL, TOUCHING } from '../animation/holds.js';
import { inside } from '../animation/trunk.js';
const SHADE = .13; // how far he leans to his own left when they stand chest to chest, in radians
const BOTH = [0, 1], PALM = .025, KNUCKLES = .085, sign = i => i ? -1 : 1, unit = v => { const l = Math.hypot(...v) || 1; return v.map(q => q / l); }; // PALM: how far his wrist is from what his palm is on, in metres, and KNUCKLES how far behind it
export class Holds {
  constructor(G) { this.G = G; this.pick = null; this.pairs = new Map(); this.duels = new Duels(G); } // pick: a kind to show whatever the moment
  // Decide both roles before either rig moves. A screen absorbs the first
  // impact; a box-out keeps the pressure on while the other player circles.
  prepare(dt) {
    const { G, pairs } = this, b = G.ball;
    if (!G.playing || G.o.solo || G.unseen) { pairs.clear(); return; }
    const board = G.phase === 'live' && b.st === 'free' && b.shot && !b.shot.done && !b.shot.scored && b.y >= 1.9;
    if (!board && G.picks.cur?.st !== 'set' && !G.plays.cur) { pairs.clear(); return; }
    const free = p => !p.off && !p.act && !p.emo && !p.rq && !p.up && !p.reel && !p.cr && !p.sp && !p.bk && !p.hs && !p.ob && !(p.got?.t < .7) && p.stun <= .2 && b.own !== p && (b.st !== 'pass' || b.pass?.to !== p);
    const contacts = [];
    for (const p of G.p) {
      if (!free(p)) continue;
      const screen = G.picks.stands(p);
      if (!screen && (!board || b.shot.by === p && b.t < .7 || G.dh(p, b.shot.team) > 5.5 || hyp(p.vx, p.vz) > 1.6)) continue;
      for (const e of G.p) {
        if (e.team === p.team || !free(e)) continue;
        const x = e.x - p.x, z = e.z - p.z, d = hyp(x, z);
        if (d >= APART || d < .01) continue;
        const c = Math.cos(p.yaw), s = Math.sin(p.yaw), front = (x * s + z * c) / d;
        if (screen ? !(e.hu > 0 || hyp(e.vx, e.vz) > .8) : front > -.25 || !this.ahead(p, e) || x * Math.sin(e.yaw) + z * Math.cos(e.yaw) >= 0) continue;
        const prev = pairs.get(p);
        const last = prev?.p === p && prev.e === e && prev.screen === screen ? prev : null;
        contacts.push({ p, e, screen, d, front, x, z, last, rank: d - (last ? .08 : 0) });
      }
    }
    pairs.clear();
    for (const { p, e, screen, d, front, x, z, last } of contacts.sort((a, b) => a.rank - b.rank)) {
      if (pairs.has(p) || pairs.has(e)) continue;
      const closing = ((p.vx - e.vx) * x + (p.vz - e.vz) * z) / d;
      const side = last?.side || Math.sign(x * Math.cos(p.yaw) - z * Math.sin(p.yaw)) || 1;
      const t = d <= TOUCHING || last?.t ? (last?.t || 0) + dt : 0;
      const speed = last?.t ? last.speed : Math.max(last?.speed || 0, closing);
      const pressure = (1 - sm(TOUCHING, APART, d)) * (screen ? sm(-.45, .28, front) : sm(.25, .85, -front));
      const hit = pressure * sm(0, .075, t) * (1 - sm(.09, .34, t)) * sm(.3, 2.8, speed);
      // Follow the challenger's path around the hip. Only the pressure
      // shifts across the body, the arm on him stays on its original side.
      const lateral = (e.vx - p.vx) * Math.cos(p.yaw) - (e.vz - p.vz) * Math.sin(p.yaw);
      const slide = mix(last?.slide || 0, clamp(lateral / 2, -1, 1) * pressure, 1 - Math.exp(-dt * 12));
      const pair = { p, e, screen, side, front, t, speed, pressure, hit, slide };
      pairs.set(p, pair); pairs.set(e, pair);
    }
    if (board && contacts.length > 1) secondSeal(contacts, pairs);
  }
  against(p, hold) {
    const pair = this.pairs.get(p);
    if (!pair) {
      const jump = p.act || (p.board?.t < .5 && p.board.a);
      const owner = this.G.ball.own;
      const landing = !p.act && owner?.board?.t < 1.1 && owner.board.a.show?.opponent === p;
      const e = landing ? owner : jump?.show?.opponent;
      if (e && !e.off) {
        const k = 1 - sm(.70, .96, hyp(e.x - p.x, e.z - p.z));
        if (k) return { rig: e.rig, x: e.x, z: e.z, k, paired: true, raised: true, rate: 66 };
      }
      return this.duels.against(p) || hold?.on;
    }
    const other = pair.p === p ? pair.e : pair.p;
    const on = { rig: other.rig, x: other.x, z: other.z, k: 1, paired: true, rate: pair.p === p ? 40 : 80 };
    if (p === pair.p && pair.second) {
      const { e, k } = pair.second;
      on.far = { arm: pair.side > 0 ? 1 : 0, rig: e.rig, x: e.x, z: e.z, k, rate: 52 };
    }
    return on;
  }
  // Keep the screen legal: the feet stay set and the arms stay in.
  brace(f) {
    const pair = this.pairs.get(f.p), hit = pair?.hit || 0, side = pair?.side || 0;
    // Settle before contact. The hips give ground a beat after the chest.
    const brace = pair ? pair.pressure * (1 - sm(.06, .25, pair.t)) : 0;
    const yieldHip = pair ? pair.pressure * sm(.04, .14, pair.t) * (1 - sm(.15, .38, pair.t)) : 0;
    // A glancing blow rolls the outside shoulder. A square one drives
    // both knees down before the screener opens back towards the ball.
    const recoil = hit * (pair ? give(pair.p, pair.e) : 1);
    const roll = pair ? sm(.18, .72, 1 - pair.front) * pair.pressure : 0;
    return { seat: .09 * yieldHip, shift: -.072 * side * yieldHip, lean: -.09 - .19 * recoil,
      bend: -side * (.13 * recoil + .085 * roll), twist: side * (.22 * recoil + .27 * roll),
      sink: .025 + .055 * brace + .092 * recoil, bow: .08 * brace, shrug: .39 * recoil, feet: { wide: .57, stag: 0 } };
  }
  // The hold a man is in, if any. p.hd: { kind, of: the other man, side: 1 if it is his left arm that touches him, k: how much of it he is doing }. Between one and the next his arms come down first
  on(f, dt) {
    const { p } = f; if (p.reel && (p.reel.t += dt) > REEL.end) p.reel = null; if (p.reel && !f.a && !f.work && !p.hd && !f.own) return this.reeling(f, p.reel); const was = p.hd, now = this.find(f), stays = was && now && now.of === was.of && now.kind === was.kind && (now.side === was.side || !f.own && Math.abs(now.l) < .22); if (!was && !now) return null;
    const q = p.hd = was || { ...now, k: 0, t: 0 }, D = HOLDS[q.kind], to = stays || !was ? this.near(p, q.of) : 0, tau = to > q.k ? this.pairs.has(p) ? .052 : D.in : D.out; q.t += dt; q.k += (to - q.k) * (1 - Math.exp(-dt / tau)); if (!to && q.k < .04 || f.work && !f.arm) { p.hd = null; return null; } if (f.work) return null; // something else has his arms
    const { x, z } = q.of, [l, w] = this.from(f, x, z), n = hyp(l, w) || 1, k = q.k; const face = Math.max(0, w / n), A = D.lean * (1 - .25 * face); // face to face, each keeps his head on his own left of the other's
    // When a cutter and his defender meet face to face, both already lean into
    // the run. Let their forearms take the pressure as the gap closes.
    const brace = q.kind === 'feel' || q.kind === 'fend' ? face * face * (1 - sm(TOUCHING, APART, n)) : 0;
    const pair = this.pairs.get(p);
    if (pair?.p === q.of && q.kind === 'over') {
      // Turn the near shoulder through first, then bring the hips around.
      const turn = k * (.31 + .34 * pair.pressure);
      const clear = k * sm(.06, .22, pair.t) * (1 - sm(.30, .55, pair.t));
      return { q, D, pair, body: {
        shift: -.073 * q.side * clear, seat: .043 * pair.hit, lean: .06 + .11 * turn, twist: -q.side * turn, bend: -q.side * (.14 * pair.pressure + .10 * pair.hit),
        sink: .065 * k + .075 * pair.hit + .035 * clear, bow: .05 * k + .15 * clear, shrug: .45 * turn } };
    }
    if (pair?.p === q.of && q.kind === 'crash') {
      const drive = pair.pressure * k;
      const roll = sm(.16, .42, pair.t) * drive;
      return { q, D, pair, body: {
        lean: .20 * drive, twist: -q.side * (.27 * drive + .20 * roll) + .15 * pair.slide * k, bend: -.16 * q.side * drive,
        // Keep the trailing shoulder behind the seal as the hips turn.
        seat: .06 * pair.hit + .11 * drive, shift: -.049 * q.side * roll + .055 * pair.slide * k,
        sink: .09 * drive + .04 * pair.hit, bow: .08 * drive + .08 * pair.hit, shrug: .2 * drive, feet: { wide: .48, stag: .24 * q.side } } };
    }
    return { q, D, on: { rig: q.of.rig, x, z, k }, body: { twist: -D.twist * q.side * k, seat: .09 * brace * k, lean: (A * w / n - .14 * brace) * k, bend: (A * l / n + SHADE * face * face) * k, sink: D.sink * k, bow: D.bow * k, shrug: 0, feet: D.feet && !f.own && k > .5 && f.sp < 1.5 ? { wide: D.feet[0], stag: D.feet[1] * q.side } : null } };
  }
  reeling({ p }, { t, k }) { const w = sm(0, .10, t) * (1 - sm(.32, REEL.end, t)) * k; return { reel: w, body: { twist: 0, lean: REEL.lean * w, bend: 0, sink: REEL.sink * w, bow: 0, shrug: .2 * w, feet: { wide: REEL.feet[0], stag: REEL.feet[1] * (p.pl.left ? 1 : -1) } } }; }
  // how much of it he does at this distance
  near(p, e) { return 1 - sm(TOUCHING, APART, hyp(e.x - p.x, e.z - p.z)); }
  // a place seen from him: to his left and in front of him
  from({ p, c, s }, x, z) { const dx = x - p.x, dz = z - p.z; return [c * dx - s * dz, s * dx + c * dz]; }
  // the man he is up against and what the two of them are doing
  find(f) {
    const { G } = this, { p, a, own, ball: b } = f; if (a || p.emo || p.stun > .2 || !G.playing || G.o.solo && !this.pick || p.rq || p.up || p.got && p.got.t < .7 || p.cr || p.sp || p.bk || p.hs || p.ob || own && b.st !== 'drib' || b.st === 'pass' && b.pass.to === p) return null;
    const pair = this.pairs.get(p);
    if (pair?.e === p) {
      const [l] = this.from(f, pair.p.x, pair.p.z);
      return { kind: pair.screen ? 'over' : 'crash', of: pair.p, l, side: pair.screen ? pair.side : -pair.side };
    }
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
    if (f.hold.pair?.screen) {
      // Swim the near forearm up past the screener's shoulder and tuck
      // the trailing elbow behind the ribs.
      const up = sm(0, .65, f.hold.pair.pressure) * (1 - sm(.32, .58, f.hold.pair.t));
      G.arms.arm(f, i, [.23, -.25 + .55 * up, .38], [.51, -.68, -.35], k, 16);
      G.arms.arm(f, 1 - i, [.31, -.41, -.06], [.6, -.55, -.5], k, 16);
      return;
    }
    // As the two shoulders draw level there is no space between their
    // chests for a bent elbow. Brace along the outside of the near hip.
    const duel = this.duels.current;
    if (f.hold.pair || duel?.e === p && duel.p === q.of && (duel.kind === 'drive' || duel.kind === 'post')) {
      const box = !!f.hold.pair;
      const press = !box && duel.kind === 'drive' ? duel.pressure : 0;
      const brace = [.42 - .075 * press, -.26 + .065 * press, .26 - .10 * press];
      G.arms.arm(f, i, box ? [.42, -.22, .29 - .38 * sm(.22, .54, f.hold.pair.t)] : brace, [.9, -.45, -.55], k, 22);
      if (box) {
        // Brace with the near forearm, then lift the free hand to reach
        // around the seal as space opens.
        const reach = sm(.20, .48, f.hold.pair.t) * f.hold.pair.pressure;
        G.arms.arm(f, 1 - i, [.41 + .09 * reach, .14 + .19 * k + .18 * reach, .31], [.6, -.7, -.25], k, 14);
      }
      return;
    }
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
