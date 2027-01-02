import { WOMEN } from '../mode.js';
// Jump shots, layups and floaters: choosing one, the shooting motion, and whether it goes in.
import { clamp, sm, mix, hyp, TAU } from '../math.js';
import { CT, GRAVITY } from './court.js';
import { dunkSkill, hop, rash } from './ratings.js';
import { liftAt, legT } from './jumps.js';
import { curve } from '../animation/dunks.js';
import { JUMPERS, armOf, bendOf, setOf, tipOf, turnOf } from '../animation/jumpers.js';
import { missedFinish } from './layup-landing.js';
import { LAYUPS } from '../animation/layups.js';
import { guardArm, sweep } from './post.js';
import { MOVES, askedMove, chooseMove, moveOf, suits } from '../animation/moves.js';
import { backspin } from './rotation.js';
import { tr } from '../i18n.js';
import { distance } from '../units.js';
const arm = sweep(curve);
// Standing dunks, alley-oops and putbacks have their own approach.
const drivingDunk = a => !a.D.lob && a.D.base !== 'shot';
export class Shooting {
  constructor(G) { this.G = G; this.legs = []; this.arms = []; } // scratch space for two rows of the captured shot
  // how much of a contest he feels, by his badges
  nerve(p, three, layup) { return p.has[layup ? 'acrobat' : three ? 'deadeye' : 'maker'] ? .7 : 1; }
  // sure: with his badges and his hot or cold hand. Nobody counts on those when he decides whether to shoot, or everybody with a badge would shoot too soon
  odds(p, x, z, con, layup, sure = false) { const G = this.G, d = hyp(x, G.hoop(p.team) - z), three = G.is3(x, z, p.team); let b; if (sure) con *= this.nerve(p, three, layup); if (layup) b = .50 + p.a.fin / 100 * .34 - .42 * con; else if (three) b = (.165 + p.a.three / 100 * .345) * (1 - clamp((d - (sure && p.has.deadeye ? 8 : 7.6)) / 6.5, 0, .92)) * (1 - .52 * con); else b = (.20 + p.a.mid / 100 * .38 + clamp((4 - d) * .035, 0, .1)) * (1 - .46 * con); return clamp(layup || !sure ? b : b * G.heat.hand(p), .02, .97); }
  // a soft shot over somebody from d metres out
  touch(p, d, con) { return clamp((.27 + (p.a.fin * .6 + p.a.mid * .4) / 100 * .36 - .045 * Math.max(0, d - 1.8)) * (1 - .46 * con), .05, .8); }
  // which hand finishes: usually the one on that side of the basket, otherwise his own. With k = 0 always use the strong hand.
  handed(p, k) { if (k === 0) return !!p.pl.left; const G = this.G, q = p.x * G.dir(p.team), r = G.acting.r(); return p.pl.left ? !(q < -.5 ? r < .85 : r < k) : q > .5 ? r < .85 : r < k; }
  // his own way of shooting: legs on one clock (ph shifts it), ball and arms on another
  formOf(p, m = MOVES.jumper) { const f = p.pl.form, l = p.pl.left, ph = m.heave?.ph ?? mix(-.045, .05, f.one); return { heave: m.heave, clip: l ? m.clip + '~' : m.clip, hand: l ? 0 : 1, f, ph, rel: m.rel, land: m.land + ph, end: m.end + ph, arc: [m.air[0] + ph, m.air[1] + ph] }; }
  // on a fake the arms go up ahead of the legs, which stay on the floor
  motion(p, a, b) {
    if (a.heave) {
      a.k = this.heave(p, a, a.t);
      if (b && !a.done) [b.x, b.y, b.z] = a.k.ball;
      return;
    }
    if (a.kind === 'hook') { this.hook(p, a, b); return; } const G = this.G, f = a.f, mv = moveOf(a), S = p.s, kA = S * p.rig.armL, g = a.hand ? 1 : -1, t = a.t, ta = (a.fake ? .09 * sm(.17, .35, t) : 0) + (t < a.rel ? mix(curve(mv.two, t, 1), curve(mv.one, t, 1), f.one) : a.rel + (t - a.rel) * f.hold), tb = legT(a), B = G.L.shotRow(tb, this.legs, mv.clip), A = G.L.shotRow(ta, this.arms, mv.clip), ln = p.rig.free, lf = Math.sin(ln) * .50 * S, up = liftAt(a), tn = turnOf(a), ct = Math.cos(tn), st = Math.sin(tn), set = setOf(a, ta), round = (x, z) => [ct * x + st * z, -st * x + ct * z];
    const [mx, mz] = round(B[0] * g, B[2]), [sx, sz] = round(B[4] * g, B[6]), tip = tipOf(a), cp = Math.cos(tip), sp = Math.sin(tip), my = (B[1] - B[3]) * S, mf = mz * S + lf, M = [(mx + bendOf(a) * .50) * S, p.rig.lift(B[3]) * S + my * cp - mf * sp + up, mf * cp + my * sp], w1 = sm(.24, .42, ta), dw = sm(0, .10, ta) * (1 - sm(.15, .30, ta)), fade = 1 - sm(a.land - .02, a.end - .06, t), O = [-g * (f.side * w1 + set[0]) * S, (f.hi * w1 + set[1] + (1 - f.dip) * .15 * dw) * S * fade, (f.out * sm(.18, .36, ta) * (1 - .45 * sm(.56, .636, ta)) - (1 - f.dip) * .05 * dw + set[2] - st * B[4] * g * .6 * (1 - sm(.46, .636, ta))) * S * fade]; // the ball goes ahead with his shoulder if his body is turned
    const E = armOf(ta), onto = (u, v) => { const w = u.map((x, i) => mix(x, v[i], E.k)), l = Math.hypot(...w) || 1; return w.map(x => x / l); }, n = onto([A[16] * g, A[17], A[18]], E.n), h = onto([A[13] * g, A[14], A[15]], E.h), SH = [M[0] + sx * S, M[1] + B[5] * S, M[2] + sz * S], own = 1 - .65 * sm(.55, .636, ta), was = [0, 1, 2].map(i => M[i] + A[28 + i] * (i ? 1 : g) * kA + O[i] - n[i] * .142 - h[i] * .085), to = [-g * E.at[0], E.at[1], E.at[2]].map((v, i) => SH[i] + v * kA + (i < 2 ? O[i] : O[2] + st * B[4] * g * .6 * (1 - sm(.46, .636, ta)) * S * fade) * own), q = was.map((v, i) => mix(v, to[i], E.k)); // however he holds it, everybody ends with a long arm, so little of his own way (own) is left as he lets go
    const d = q.map((v, i) => v - SH[i]), R = (G.L.arm[1].l1 + G.L.arm[1].l2) * kA * mix(.972, 1, E.k), l = Math.hypot(...d), k = Math.min(1, R / l); for (let i = 0; i < 3; i++) q[i] = SH[i] + d[i] * k;
    const c = Math.cos(p.yaw), s = Math.sin(p.yaw), W = v => [p.x + c * v[0] + s * v[2], v[1], p.z - s * v[0] + c * v[2]], D = v => [c * v[0] + s * v[2], v[1], -s * v[0] + c * v[2]]; a.k = { q: W(q), n: D(n), h: D(h), pole: [mix(-A[10], .07, E.k) + .10 * f.flare * w1, A[11], A[12]], go: D([A[19] * g, A[20], A[21]]), gh: D([A[22] * g, A[23], A[24]]), gn: D([A[25] * g, A[26], A[27]]), fade };
    if (b && !a.done) { b.x = a.k.q[0] + a.k.n[0] * .142 + a.k.h[0] * .085; b.y = a.k.q[1] + a.k.n[1] * .142 + a.k.h[1] * .085; b.z = a.k.q[2] + a.k.n[2] * .142 + a.k.h[2] * .085; } }
  // The ball travels with the rising shoulders. Use the same path to forecast
  // the release for a defender, even when no player models are being drawn.
  heave(p, a, t) {
    const H = a.heave, u = Math.max(0, t - a.ph), B = this.G.L.shotRow(u, this.legs, 'shot');
    const lean = curve(H.lean, u - .08, 1), S = p.s, c = Math.cos(p.yaw), s = Math.sin(p.yaw);
    const y = (p.rig.lift(B[3]) + B[1] - B[3]) * S + liftAt(a, t), z = (B[2] + Math.sin(lean) * .50) * S;
    const sh = [p.x + s * z, y, p.z + c * z];
    // His usual dip shows on the gather and his wrist lingers on a long follow-through.
    const time = t <= a.rel ? t : a.rel + (t - a.rel) * a.f.hold;
    const dip = (.5 - a.f.dip) * .10 * sm(0, .19, t) * (1 - sm(.21, .40, t));
    const [side, up, out] = [1, 2, 3].map(i => curve(H.ball, time, i) * S * p.rig.armL);
    const x = a.hand ? -side : side;
    return { sh, time, ball: [sh[0] + c * x + s * out, y + up + dip * S, sh[2] - s * x + c * out] };
  }
  // The hook: the captured shot for the legs and trunk, and one arm that swings the ball up from his side and over his head
  hook(p, a, b) {
    const G = this.G, S = p.s, g = a.hand ? 1 : -1, B = G.L.shotRow(legT(a), this.legs, moveOf(a).clip), lf = Math.sin(p.rig.free) * .50 * S, SH = [(B[0] + B[4]) * g * S, (p.rig.lift(B[3]) + B[1] - B[3] + B[5]) * S + liftAt(a), (B[2] + B[6]) * S + lf], R = (G.L.arm[1].l1 + G.L.arm[1].l2) * S * p.rig.armL * .97;
    const [th, r, fw] = arm(a.t), c0 = Math.cos(th), s0 = Math.sin(th), u = [-g * c0, s0, 0], q = [SH[0] + u[0] * r * R, SH[1] + u[1] * r * R, SH[2] + fw * S], n = [g * s0, c0, 0], h = u, B0 = [0, 1, 2].map(i => q[i] + n[i] * .142 + h[i] * .085), k = guardArm(a.t), fade = 1 - sm(a.land - .02, a.end - .06, a.t);
    const off = [mix(B0[0] + g * .15, g * .40 * S, k), mix(B0[1] + .02, SH[1] - .22 * S, k), mix(B0[2] + .02, .30 * S, k)], c = Math.cos(p.yaw), s = Math.sin(p.yaw), D = v => [c * v[0] + s * v[2], v[1], -s * v[0] + c * v[2]], W = v => { const w = D(v); return [p.x + w[0], w[1], p.z + w[2]]; };
    a.k = { q: W(q), n: D(n), h: D(h), pole: [.55, -.35, -.25], go: D(off.map((v, i) => v - B0[i])), gh: D([mix(0, -g * .55, k), mix(.55, .75, k), mix(.8, .35, k)]), gn: D([mix(-g, g * .5, k), 0, mix(.1, .8, k)]), fade }; if (b && !a.done) [b.x, b.y, b.z] = W(B0);
  }
  // which jump shot, from how things stand: what the user is asking for, or what the computer likes
  pick(at, user) {
    if (at.d >= at.range) return chooseMove('heave', at, () => this.G.rnd());
    if (at.stepback) return 'jumper';
    return user ? askedMove('jumper', at) : chooseMove('jumper', at, () => this.G.rnd());
  }
  shoot(p) {
    const G = this.G, post = !!p.post, step = p.used && G.t - p.sold < .9 && G.t - (p.posted ?? -9) < 3; if (post) G.post.end(p); const vv = hyp(p.vx, p.vz), sb = p.sbT > 0; p.sp = p.bk = p.hs = null; const h = G.hoop(p.team), d = G.dh(p), o = G.out(p), tz = (h - p.z) / (d || 1), tx = -p.x / (d || 1), app = p.vx * tx + p.vz * tz, sp = hyp(p.vx, p.vz); p.side = p.sd = p.pl.left ? 1 : -1; p.hx = null; { const f = sb || post ? null : this.evade(p, d, app, vv, tx, tz); if (f) { G.fatigue.spend(p, .05); this.layup(p, f); return; } }
    if (step && d < 3.6 && o > .2) { G.fatigue.spend(p, .05); this.layup(p, { k: 'under' }); return; } const over = post && d > 1.3 && G.defense.contest(p).c > .3; // no room to go straight up
    if (!over && d < 4.7 && (app > 1.7 || d < 1.9) || !over && d < 5.4 && app > 3.6 && o > 1) {
      const con = G.defense.contest(p).c, near = G.acting.nearest(p)[0], big = p.role > 2;
      // Jumping sets the takeoff range. Dunking sets how much pressure he will take on.
      const skill = dunkSkill(p), ready = skill > 0 && p.en > .1;
      const chance = big && near > 1.3 ? .75 : .12 + (big ? .45 : .3) * skill;
      const up = !WOMEN && ready && d < 2.15 && d > .35 && app <= 2.3 && o > .15 && con < .2 + .6 * skill && (G.o.solo || G.acting.r() < chance);
      const drive = ready && (!WOMEN || app > 3.5 && con < .18 && d < 3.35) && app > 2.3 && d > 1.7 && d < 4.0 + (p.a.jmp - 50) * .024 && con < .2 + .65 * skill && Math.abs(Math.atan2(p.x, o)) < 1.25;
      G.fatigue.spend(p, up || drive ? .08 : .05);
      if (up || drive) G.dunks.start(p, up);
      else this.layup(p, this.finish(p, G.finishing.situation(p, d, app, con, near)));
      return;
    }
    G.fatigue.spend(p, .035); const k0 = G.defense.contest(p).c;
    // Most players need their whole body a step or two inside midcourt.
    // An elite shooter with fresh legs can still use his own shot at the line.
    const range = CT.HZ - 2.1 + clamp((p.a.three - 60) * .045, 0, 1.5)
      + sm(83, 94, p.a.three) * 1.25 + (p.has.deadeye ? .35 : 0) - .65 * G.fatigue.tired(p);
    const u = G.mine(p), i = G.controls.stick, away = u ? -(i.x * tx + i.z * tz) : clamp(-app / 2.5, -1, 1), at = { d, range, stepback: sb, con: k0, mid: p.a.mid, back: away, post: +post, fond: p.leans.step, run: app, cross: Math.abs(p.vx * tz - p.vz * tx), spot: +(G.ball.st === 'hold' && !post), one: p.pl.form.one }, kind = this.pick(at, u), M = MOVES[kind];
    p.act = { name: 'shot', kind: kind === 'jumper' ? null : kind, away: [-tx, -tz], ...this.formOf(p, M), t: 0, rate: (u ? 1.08 : 1.14) * p.pl.form.tempo * (M.tempo || 1), yaw: Math.atan2(-p.x, h - p.z), x: p.x, z: p.z, done: false, fade: .12, mv: [p.vx, p.vz], sp: sb ? Math.min(sp, 1.7) : sp, drib: G.ball.st === 'drib', let: u ? null : .576 + G.gs() * .035, user: u, d, post, lift: hop(p) + (M.heave?.hop ?? JUMPERS[kind]?.hop ?? 0), sway: (p.vx * tz - p.vz * tx) * (p.pl.left ? -1 : 1) < 0 ? -1 : 1, lean: app < -.6 ? sb ? -.13 : -.20 : k0 > .35 && G.acting.r() < .35 ? -.13 : G.acting.r() * .05 - .02 }; if (kind === 'hook') p.act.yaw += p.act.hand ? -Math.PI / 2 : Math.PI / 2; G.ball.st = 'act'; G.emit('squeak', { x: p.x, z: p.z });
  }
  // Someone in the way? Go around him with a euro step, or over him with a floater. The stick decides for you; the computer goes by skill.
  evade(p, d, app, v, tx, tz) { const G = this.G; if (G.o.solo ? app < 1.4 : app < .9 || v < 1.6) return null; const u = G.mine(p), i = G.controls.stick, m = hyp(i.x, i.z), lx = tz, lz = -tx, X = G.acting; let fr = null, fd = 9; for (const e of G.p) { if (e.team === p.team || e.off) continue; const ex = e.x - p.x, ez = e.z - p.z, l = hyp(ex, ez) || 1; if ((ex * tx + ez * tz) / l > .45 && l < fd && l < d + .4) { fd = l; fr = e; } } const lat = u ? m > .45 ? (i.x * lx + i.z * lz) / m : 0 : 0, side = u ? Math.abs(lat) > .60 ? Math.sign(lat) : 0 : fr && fd < 1.9 && X.r() < .52 * p.a.han / 72 ? ((fr.x - p.x) * lx + (fr.z - p.z) * lz > 0 ? -1 : 1) : 0;
    if (side && suits(MOVES.euro, { d })) return { k: 'euro', side, fr: fd < 2.4 ? fr : null }; const clear = dunkSkill(p) > 0 && p.en > .1 && G.defense.contest(p).c < .3 && d < 4; if (fr && fd < 2.5 && suits(MOVES.float, { d }) && !clear && (u || X.r() < .25 + p.a.mid / 190)) return { k: 'float' }; return null; }
  // how he finishes, from what is in his way. The user gets one that fits too
  finish(p, at) { const k = chooseMove('finish', at, this.G.acting.r); return k === 'layup' ? null : { k }; }
  // running layup, euro step or floater: the captured approach is warped so the ball arrives at the rim. Past the hoop, it's the hand on its side, which
  // keeps his head out from under the net
  layup(p, sp) {
    const G = this.G, D = sp && LAYUPS[sp.k], m = MOVES[sp ? sp.k : 'layup'], left = sp && sp.k === 'euro' ? sp.side > 0 : D && D.across ? p.x * G.dir(p.team) > 0 : this.handed(p, .12), clip = left ? m.clip + '~' : m.clip;
    const h = G.hoop(p.team), dr = G.dir(p.team), L = G.L, rel = m.rel, rb = [0, 0, 0], rr = [0, 0, 0]; L.ballAt(clip, rel, rb); L.root(clip, rel, rr); const bx = (rb[0] - rr[0]) * p.s, bz = (rb[2] - rr[2]) * p.s; let sg = p.x >= 0 ? 1 : -1; let ang = Math.atan2(-p.x, h - p.z); if (sp && sp.k === 'euro') sg = Math.sign(-sp.side * Math.cos(ang)) || sg; const fl = sp && sp.k === 'float', go = fl ? clamp(G.dh(p) - 2.0, .5, 1.25) : 0; const aim = fl ? [p.x + Math.sin(ang) * go, p.z + Math.cos(ang) * go] : [sg * .34, h - dr * .42]; ang = Math.atan2((fl ? 0 : aim[0]) - p.x, (fl ? h : aim[1]) - p.z); const c = Math.cos(ang), s = Math.sin(ang), ox = c * bx + s * bz, oz = -s * bx + c * bz; const T0 = m.start(G.dh(p));
    p.act = { name: 'layup', drib: G.ball.st === 'drib', kind: sp && sp.k, eu: sp && sp.k === 'euro' ? sp.side : 0, ea: ang, clip, hand: left ? 0 : 1, two: false, t: T0, t0: T0, rate: m.rate, rel, end: m.end, land: m.land, yaw: ang, x: p.x, z: p.z, ex: aim[0] - (fl ? 0 : ox), ez: aim[1] - (fl ? 0 : oz), dunk: false, done: false, fade: .10, lift: .06 + hop(p) * .7, d: G.dh(p), user: G.mine(p), let: 0 }; if (D) { p.act.D = D; if (m.clip !== 'layup') p.act.arc = [m.air[0], m.air[1]]; G.finishing.plan(p, p.act); } G.ball.st = 'act'; G.emit('squeak', { x: p.x, z: p.z }); if (sp && sp.k === 'euro') { G.contact.jolt(p, Math.cos(ang) * sp.side, -Math.sin(ang) * sp.side, 2.4); const e = sp.fr; if (e && !e.act && G.rnd() < .50 * G.moves.guile(p) / e.a.def * (G.mine(e) ? .6 : 1)) e.stun = Math.max(e.stun, .26 + G.rnd() * .2); }
  }
  onTarget(probability, dunk = false) { return this.G.rnd() < clamp(probability, .02, dunk ? .995 : .985); }
  // --------------------------------------------------------------- the ball leaves the shooter's hand
  // Once the horn has gone or the shot clock has run out it is too late, even if he was already going up: the ball flies, but nothing that happens to it counts
  // line: where it goes in the box score, even if somebody else has come on in his place before it lands
  launch(p) {
    const G = this.G; if (p.act.ft) return G.freeThrows.launch(p); const a = p.act, k = G.defense.contest(p), three = G.is3(a.x, a.z, p.team);
    const P = this.chance(p, a, k.c, three) * this.through(p, a), over = G.toGo <= 0, late = G.officials.late(a); if (!late && G.defense.blocks(p, a, three)) return;
    const foul = G.o.solo || late ? null : this.fouledBy(p, a, three);
    const make = a.make ?? this.onTarget(foul && !a.dunk ? P * .42 : P, a.dunk);
    const aim = a.miss || missedFinish(a, this.aim(p, make)), h = G.hoop(p.team), b = G.ball;
    b.st = 'free'; b.own = null; b.t = 0; const from = this.from(p, a); b.shot = { by: p, line: p.st, late, mark: late ? null : G.chart.take(p, ...from, three ? 3 : 2), pts: three ? 3 : 2, team: p.team, make: aim.make, dunk: a.dunk, name: a.name, kind: a.kind || (p.sbT > 0 && a.name === 'shot' ? 'stepback' : null), style: a.style, from: a.from, d: hyp(a.x, h - a.z), con: k.c, x: a.x, z: a.z, fouled: !!foul }; b.last = p.team; if (a.body && a.body.v > 2.4) b.shot.over = a.body.e.name; if (foul) { G.fouls.onShot(foul, p, b.shot); if (a.body && a.body.e === foul && a.body.v > 2.6 && a.body.k < .7) a.down = { x: -a.body.x, z: -a.body.z, kind: 'seat' }; } if (late && over) G.say(tr('Too late, {name}', { name: p.name }), 'warn'); else if (late) { G.log.write(p.team, tr('Shot clock violation')); G.dead(tr('Shot clock violation'), 1 - p.team); } if (a.D && !a.dunk) b.shot.off = p.rig.risen(a.hand); this.throwAt(p, a, aim.x, h + aim.z);
  }
  // Where a shot counts as taken from: for a jump shot where he went up, for a layup or a dunk where he has got to
  from(p, a) { return a.name === 'shot' ? [a.x, a.z] : [p.x, p.z]; }
  // What somebody in his way did to a shot at the rim: a strong man finishes over him, a slight one is thrown off
  through(p, a) {
    const { body: q } = a;
    if (!q) return 1;
    // Even a dunker who holds his line loses some control on a hard collision.
    if (a.dunk && !drivingDunk(a)) return 1 - .22 * clamp(.35 - q.k, 0, .35);
    if (a.dunk) return 1 - (.55 - .4 * q.k) * clamp(q.v / 3, .5, 1);
    return 1 + (q.k - .5) * .36 * clamp(q.v / 3, .5, 1.3);
  }
  // how likely it is to go in; c is how well it is contested. The user's timing counts for a jump shot, and so does the computer's.
  chance(p, a, c, three) {
    const G = this.G, tf = G.fatigue.tired(p), h = G.hoop(p.team); if (a.dunk) {
      const risk = 1 - dunkSkill(p), difficulty = .985 - (a.D.sure ?? .985);
      // Even the best dunker has to finish over an outstretched hand.
      return .995 - difficulty - risk * (.09 + .12 * c) - (drivingDunk(a) ? .38 * c : 0);
    }
    if (a.name === 'layup') return a.kind === 'float' ? clamp((.38 + (p.a.mid + p.a.fin) / 200 * .38 - .035 * Math.max(0, hyp(p.x, h - p.z) - 2)) * (1 - moveOf(a).guard * c * this.nerve(p, false, true)), .05, .8) * (1 - .15 * tf) : this.odds(p, p.x, p.z, c * moveOf(a).guard, true, true) * (moveOf(a).aim ?? 1) * (1 - .15 * tf);
    const m = moveOf(a), aim = m.aim ?? 1; c *= m.guard ?? 1; let P = aim * (m.touch ? this.touch(p, a.d, c) : this.odds(p, a.x, a.z, !a.user && three ? c * .35 : c, false, true)) * (1 - .16 * tf); P *= 1 - clamp((a.sp - 1.5) * .07, 0, .28); let { e, good, tag } = G.controls.grade(a, G.D.win * (1 - .35 * c) * (1 - .35 * tf)); if (!a.user) return P * ((1.14 - e * 2) * (p.team ? G.D.sh : 1));
    // Keep the timing bonus, but ease out the guaranteed minimum as he gets beyond the arc.
    if (good === 2) P = Math.max(P * 1.75, (three ? .80 * (1 - sm(8.5, 12, a.d)) : .90) * aim) * (1 - .45 * c * this.nerve(p, three)); else P *= good ? 1.18 : clamp(1 - (e - .08) * 3.4, .16, .85); if (c > .45) tag += `, ${tr('contested')}`; else if (G.o.solo) tag += `, ${distance(hyp(a.x, h - a.z))}`; else if (c < .1) tag += `, ${tr('wide open')}`; if (tf > .55) tag += `, ${tr('tired')}`; G.controls.judge(a, good, tag); return P;
  }
  // which defender, if any, hits the shooter
  fouledBy(p, a, three) {
    const G = this.G; for (const e of G.p) {
      if (e.team === p.team || e.off) continue; const d = hyp(e.x - p.x, e.z - p.z), up = e.act && e.act.name === 'block' && e.act.t > .10 && e.act.t < .80; if (d > (up ? .95 : .66)) continue;
      const q = (up && e.act.bit ? 2.2 : 1) * (up ? a.dunk ? .10 : a.name === 'layup' ? .34 : three ? .015 : .15 : a.dunk ? .03 : a.name === 'layup' ? .10 : three ? .003 : .02) * rash(e) * clamp(1.5 - d, .4, 1.1) * (a.body ? a.body.e === e ? clamp(.6 + a.body.v * .18, .8, 1.6) : .85 : 1); if (G.rnd() < q) return e;
    } return null;
  }
  // where it comes down, measured from the middle of the hoop: inside the ring, or long or short of it
  aim(p, make) {
    const G = this.G; if (make) { const r = .055 * Math.sqrt(G.rnd()), an = G.rnd() * TAU; return { make, x: Math.cos(an) * r, z: Math.sin(an) * r }; }
    if (p.act?.dunk) return G.dunks.short(p.act);
    const long = G.rnd() < .58 ? 1 : -1, r = (long > 0 ? .20 : .23) + G.rnd() * .13, an = Math.atan2(-p.x, G.hoop(p.team) - p.z) + (long < 0 ? Math.PI : 0) + G.gs() * .55; return { make, x: Math.sin(an) * r, z: Math.cos(an) * r };
  }
  // send it on an arc through (tx, rim height, tz), or straight down for a dunk
  throwAt(p, a, tx, tz) {
    const G = this.G, b = G.ball, dx = tx - b.x, dz = tz - b.z, D = Math.max(.12, hyp(dx, dz)), dy = CT.RIM - b.y; b.ax = [dz / D, 0, -dx / D]; b.w = backspin(a); if (a.dunk) {
      if (!b.shot.make) { G.dunks.reject(a, tx, tz); return; }
      b.x = 0; b.z = G.hoop(p.team); b.y = clamp(b.y, CT.RIM + .09, CT.RIM + .17); b.vx = b.vz = 0; b.vy = -7.6 * G.dunks.power(a); G.emit('dunk', { by: p.id }); return;
    }
    let el = (a.name === 'tip' ? 78 : a.name === 'layup' ? 72 : (a.heave ? moveOf(a).angle : clamp(60 - D * 1.25, 49, 58)) + (a.f ? a.f.arc : 0)) * Math.PI / 180, den; do { den = 2 * Math.cos(el) ** 2 * (D * Math.tan(el) - dy); el += .03; } while (den < .02 && el < 1.52); const v = Math.sqrt(GRAVITY * D * D / Math.max(den, .02)); el -= .03; b.vx = dx / D * v * Math.cos(el); b.vz = dz / D * v * Math.cos(el); b.vy = v * Math.sin(el); G.emit('shot', { by: p.id });
  }
}
