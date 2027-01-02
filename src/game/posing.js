// Turns the state of the game into a pose for the animator: clip, hands, gaze, lean and legs.
import { belowRim, clearLegs } from '../animation/rim-contact.js';
import { clamp, sm, mix, hyp, wrap, TAU } from '../math.js';
import { CT } from './court.js';
import { liftAt, legT, shotLegs, layupLegs } from './jumps.js';
import { fallen } from '../animation/dives.js';
import { HANGS, curve } from '../animation/dunks.js';
import { MOVES, moveOf } from '../animation/moves.js';
import { bendOf, jumperOf, stanceOf, tipOf } from '../animation/jumpers.js';
import { HANDLES } from '../animation/handles.js';
import { drawn } from './dribble.js';
import { STANDS, TRICKS, into } from '../animation/idles.js';
import { balance } from './balance.js';
import { travel } from './gait.js';
import { react } from './reactions.js';
import { Hands } from './hands.js';
import { Footwork } from './footwork.js';
import { guardTarget } from '../animation/guard.js';
import { PUSH } from '../animation/push.js';
const leftward = (p, k) => [Math.cos(p.yaw) * k, -Math.sin(p.yaw) * k]; // k radians to his left, as a lean in world directions
const HANGING = .615; // from the shoulder to the wrist of a man who hangs from his hands: his weight all but straightens his arms
const LINE = { wide: .33, stag: .12, out: .12 }; // how he stands at the free-throw line, as he catches the ball too: the foot on his shooting side a little ahead, as it stays while he shoots
export class Posing {
  constructor(G) { this.G = G; this.hands = new Hands(G); this.footwork = new Footwork(G); }
  practiceHold({ p, own, ball, sp, a, work, ag, cel }) {
    const G = this.G;
    return G.o.solo && G.phase === 'live' && own && p.A.ctx === 'openHold' && ball.st === 'hold' && sp < .4 && !a && !p.post && !work && !ag && !cel;
  }
  step(p, dt) {
    const G = this.G; G.acting.update(p, dt); const f = this.frame(p), { a, own } = f; this.clip(f, dt); this.pullUp(f, dt); this.footwork.step(f, dt); this.yielding(f, dt); f.work = G.sprawl.body(p) || G.throws.body(f) || G.arms.body(f, dt); f.hold = G.holds.on(f, dt); f.lent = !f.work && f.hold && f.hold.body ? f.hold.body.lean : null; f.work ||= f.hold && f.hold.body; if (f.screen && !f.work) f.work = G.holds.brace(f); f.cel = G.antics.step(f, dt); if (f.cel) { f.ag = f.idle = null; f.lent = f.cel.lean; } f.poise = G.acting.poise(f, dt); if (f.poise) f.lent = f.poise.lean; f.lie = G.sprawl.lie(p);
    // The receiver can start dribbling while his hands are still coming
    // back with the pass. Follow the first bounce, even if he changes pace.
    if (own && !a && f.ball.st === 'drib' && !p.cr && !p.hs && !p.sp && !p.bk && !p.post &&
        p.got && !p.got.cut && p.got.t < .54 && p.A.ds < .38) {
      f.firstBounce = (1 - sm(.18, .38, p.A.ds)) * (1 - sm(.30, .54, p.got.t));
    }
    // The ready clips shift from one foot to the other and keep both arms
    // raised. In practice he can let the free arm hang as the ball rests on a hip.
    f.practiceHold = this.practiceHold(f);
    if (f.practiceHold) p.mode = p.A.grip ? { idle: 1 } : { idle: .8, ready: .2 };
    const gather = own && a?.dunk && a.D.base === 'shot' && f.ball.lead;
    const origin = gather ? { x: p.x + gather[0], z: p.z + gather[2], yaw: p.yaw } : f.origin;
    if (f.origin !== p) {
      const lead = f.ball.lead || [0, 0, 0];
      f.ball.lead = [lead[0] + origin.x - p.x, lead[1], lead[2] + origin.z - p.z];
    }
    if (own && !a && !f.ball.lead && f.ball.st === 'hold' && !f.work && !f.hold && !f.take &&
        !f.idle && (p.A.ctx === 'openHold' || p.A.ctx === 'guardHold') &&
        !G.freeThrows.shooter(p) && !p.post) this.restingBall(f);
    G.flight.as(p, () => this.hands.place(f), origin); G.holds.duels.pose(f); if (f.screen) p.mode = { stance: .8, idle: .2 };
    f.rest = p.rest = f.tf > (p.rest ? .35 : .6) && f.sp < .5 && !own && !a && !p.emo && p.stun <= 0 && (G.phase === 'dead' || f.near > 6); if (f.rest) { p.A.g = f.idle = null; if (f.cel) f.rest = false; else this.hands.onKnees(f); } if (!a && !p.emo) this.hands.relax(f);
    if (G.unseen) return; // nobody is looking, and this is what takes the time
    if (a && (a.hg || a.sag || a.regrip && a.kp)) this.sink(f, dt); if (a && a.name === 'block') G.arms.rise(f, dt); let jolt = this.lean(p, a, f.work, { ...f, cel: f.cel || f.poise });
    if (f.recoil) jolt = f.recoil.map((v, i) => v + (jolt?.[i] || 0));
    const pose = { lent: f.lent, x: origin.x, z: origin.z, yaw: p.yaw, loose: a && (own || a.name !== 'block') || p.emo || p.sp ? 0 : own ? 50 : 26, vf: f.vf, vl: f.vl, push: f.push, mode: f.upright ? 'ready' : p.mode, drib: own && f.ball.st === 'drib' ? this.dribble(p) : null, base: this.footing(f), nod: f.cel ? f.cel.head : f.poise ? f.poise.head : null, round: f.idle && f.idle.round ? f.idle.round * into(p.A.g) : 0, gest: f.ag, sty: p.sty, stroll: p.A.stroll, grip: f.GR, ...this.body(p, a, f.rim), ...(f.work ? { shrug: f.work.shrug, legs: f.work.legs || null, turn: f.work.turn || 0 } : f.cel || f.poise ? { shrug: (f.cel || f.poise).shrug } : null), act: f.act, lift: f.lift, hands: f.H, fing: f.F, look: this.gaze(f), lookW: f.lie ? 0 : this.gazeWeight(f), lie: f.lie, pitch: this.pitch(f), quick: f.work || a && a.dunk && !a.hg ? 18 : f.cel || f.poise ? 14 : 0, twist: f.work ? f.work.twist : f.cel ? f.cel.twist : f.poise ? f.poise.twist : 0, shift: f.poise ? f.poise.shift : f.work?.shift || 0, seat: f.work?.seat || 0, on: G.holds.against(p, f.hold), ...this.low(f), cut: f.cut, crouch: f.screen ? .075 : p.sp ? .08 : own || (f.def && f.near < 5) ? .05 : 0, jolt };
    balance(f, pose); travel(f, pose); react(G, f, pose);
    if (a?.dunk && !a.miss && !a.lost) clearLegs(a, pose);
    else if (this.dunker && (!a || f.lie)) belowRim(this.dunker, f, pose);
    // Keep the contact frame exact, then let both arms carry their
    // momentum through the swat and the change to the landing pose.
    const recovering = a?.blocked && (a.name !== 'fall' || a.t < a.entry + .22);
    const swatting = a?.name === 'block' && a.hit?.t != null && a.t > a.hit.t;
    const settling = !a && p.down?.swat && p.down.t < .30;
    pose.afterBlock = !own && (recovering || swatting || settling);
    p.rig.update(pose, dt); G.flight.settle(p, origin);
  }
  // everything the steps below need to know, and what they fill in: act and lift (the clip), H, F and GR (the hands)
  frame(p) {
    const G = this.G, b = G.ball, a = p.act, c = Math.cos(p.yaw), s = Math.sin(p.yaw), own = b.own === p;
    // The stepback changes direction immediately. Carry his incoming
    // speed into the plant and let him and the dribble brake together.
    let origin = p;
    if (own && p.bk?.t < .15 && p.bk.vx != null) {
      const { t, vx, vz } = p.bk, k = t * (1 - t / .15) ** 2;
      origin = { x: p.x + (vx - p.vx) * k, z: p.z + (vz - p.vz) * k, yaw: p.yaw };
    }
    return {
      p, a, own, ball: b, c, s, offer: null, sinceMiss: G.t - p.A.missAt, ag: p.A.g, idle: p.A.g && !p.act ? STANDS[p.A.g.n] || own && TRICKS[p.A.g.n] || null : null, tf: G.fatigue.tired(p), sp: hyp(p.vx, p.vz), near: hyp(p.x - b.x, p.z - b.z), vl: c * p.vx - s * p.vz, vf: s * p.vx + c * p.vz, def: (G.phase === 'live' || G.phase === 'inb') && G.poss !== p.team, screen: !a && !own && G.picks.stands(p),
      origin, W: (l, y, f) => [origin.x + c * l + s * f, y, origin.z - s * l + c * f], dv: (l, y, f) => [c * l + s * f, y, -s * l + c * f], // a place and a direction: l to his left, f in front of him
      act: null, lift: 0, lent: null, work: null, cel: null, poise: null, rim: null, take: null, arm: null, upright: 0, stop: 0, halt: null, cut: null, push: 0, tip: 0, way: null, back: 0, H: [null, null], F: [0, 0], GR: [0, 0] };
  }
  // The supporting hand goes with his weight, especially at the hip.
  // Use the last solved pelvis for the visible ball and both wrists.
  // The next pass or shot still starts from the ordinary hold.
  restingBall({ p, ball, ag, c, s, sp }) {
    const move = ag && !ag.n.startsWith('look') ? sm(0, .15, ag.t) * sm(0, .15, ag.len - ag.t) : 0;
    const w = sm(.18, .54, Math.min(ball.t, p.A.since)) * (1 - sm(.12, .52, sp)) * (1 - move);
    if (!w) return;
    const hips = p.rig.bone('Pelvis', [0, 0, 0]), x = hips[0] - p.x, z = hips[2] - p.z;
    const over = clamp(c * x - s * z, -.075, .075), forward = clamp(s * x + c * z, -.06, .06);
    const hip = sm(.19, .30, Math.abs(p.A.bp[0]));
    const air = Math.sin(p.rig.idleT * (2.2 + p.A.seed) + p.id);
    this.G.flight.lead(p, [w * mix(.36, .72, hip) * over, w * .007 * air * p.s, w * .32 * forward]);
  }
  // the captured clip he is in, and how far off the floor
  clip(f, dt) { const G = this.G, { p, a } = f, q = !a && f.own && f.ball.st === 'hold' && p.board; if (q && q.a.t < q.a.end) { f.act = { name: 'block', t: q.a.t, fade: q.a.fade }; f.lift = liftAt(q.a); } else if (p.emo) { p.emoT += dt; f.act = { name: p.emo, t: p.emoT % G.L.clips[p.emo].dur }; } else if (a && a.name === 'tie') { p.mode = { stance: .5, ready: .5 }; } else if (a && (a.name === 'dive' || a.name === 'fall')) f.act = { name: 'idle', t: 0, fade: .10 }; else if (a && !a.overlay) { f.act = { name: a.clip || a.name, dunk: a.dunk, t: a.f ? legT(a) : a.t, fade: a.fade, gather: a.name === 'shot' ? a.drib && a.sp > .6 : a.name === 'layup' && a.t0 < .4 }; if (a.f && (a.done || G.ball.own !== p)) G.shooting.motion(p, a, null); if (a.dunk && (a.kp || a.hg)) f.lift = G.dunks.rimLift(p, a); else if (a.lift) f.lift = liftAt(a); if (a.dunk && a.done && !a.lost && (a.hg || a.hang > 0 || a.user)) { f.rim = G.antics.onRim(p, a, dt); f.lift += G.antics.lift(p, f.rim); } } else if (!a && f.own && p.cr && f.ball.st === 'drib') f.act = this.handChange(p); }
  // On the rim he hangs from his arms, so his body sinks until they are all but straight. The game stops him where a man of plain arms would hang, and doesn't know that his shoulders come up or the rim bends.
  // a.sag: how far below that he is drawn, in metres. It goes again as he drops, before he lands
  sink(f, dt) {
    const { p, a, H } = f, S = p.s;
    if (a.dropped) {
      // The clip now accelerates from the grip. Fade the arm stretch
      // over this particular drop, reaching the original pose at plant.
      const { vy, duration } = a.fall;
      // Releasing during a pull-up or while the arms are still loading
      // carries the visible rise or fall into the start of the drop.
      const left = Math.max(0, 1 - a.dt / duration);
      a.releaseVy ??= p.rig.vy ?? vy;
      f.lift += mix(vy, a.releaseVy, left * left) * a.dt * left;
      f.lift -= (a.sag || 0) * (1 - sm(0, duration, a.dt));
      return;
    }
    if (a.regrip && !a.hg) {
      // The free descent can already be below the hang pose before
      // the arms straighten. Ease into the new lift on that approach.
      const root = p.rig.lift(this.G.L.root(a.clip, a.t, [0, 0, 0])[1]) * S;
      if (p.rig.py != null) f.lift = Math.min(f.lift, p.rig.py + clamp(p.rig.vy, -.8, 0) * dt - root);
      return;
    }
    // The catch puts the jump clock back at the grip height. A late
    // catch may have descended farther than the usual arm stretch.
    if (!a.sag && a.hg <= dt && p.rig.py != null) {
      const next = p.rig.py + clamp(p.rig.vy, a.regrip ? -.8 : -1.8, 0) * dt;
      a.sag = a.regrip ? a.descent.top - next : clamp(a.descent.top - next, 0, .09 * S);
    }
    let by = Infinity; for (const i of [0, 1]) if (H[i] && H[i].wrap > .5) { const u = p.rig.bone(i ? 'R UpperArm' : 'L UpperArm', [0, 0, 0]), q = H[i].p, x = u[0] - q[0], z = u[2] - q[2], R = HANGING * S * p.rig.armL; by = Math.min(by, Math.sqrt(Math.max(0, R * R - x * x - z * z)) - (q[1] - u[1])); }
    if (by === Infinity) by = 0; else by -= this.G.antics.lift(p, f.rim); // neither hand has hold of it yet; and a man who pulls himself up is meant to be that much higher
    if (a.regrip) {
      // Load the shoulders progressively. The hips can swing above
      // their resting height when they are well past the rim.
      const step = clamp(by * (1 - Math.exp(-dt * 24)), -1.8 * dt, 1.8 * dt);
      a.sag = clamp((a.sag || 0) + step * sm(0, .05, a.hg), -.15 * S, .30 * S);
    } else a.sag = clamp((a.sag || 0) + by * (1 - Math.exp(-dt * 24)), 0, .20 * S);
    // Spread the change in vertical speed over the first few frames
    // of loading the arms. A high hang should not reverse a fall in a frame.
    if (dt > 0 && a.hg < .10 && p.rig.py != null) {
      const root = p.rig.lift(this.G.L.root(a.clip, a.t, [0, 0, 0])[1]) * S;
      const target = root + f.lift - a.sag;
      const step = p.rig.vy + clamp((target - p.rig.py) / dt - p.rig.vy, -52 * dt, 52 * dt);
      a.sag = root + f.lift - p.rig.py - step * dt;
    }
    f.lift -= a.sag;
  }
  // A change of hands with a clip of its own, from the hips up. His legs keep their own stride: he may be going faster or slower than the man in the clip.
  handChange(p) { const q = p.cr, { clip } = MOVES[q.k || 'cross']; return clip ? { name: clip + (q.a < 0 ? '' : '~'), t: q.t / q.d * this.G.L.clips[clip].dur, fade: .10, low: 0 } : null; }
  // Pulling up out of a run. No clip has it: he puts a foot down ahead of him, sits back over bent knees, and only then stands up. f.stop is how far into that he is.
  // p.hl: his speed a moment ago, his best speed lately, seconds since he began, and the way he was going
  pullUp(f, dt) {
    const { p, a, sp } = f, h = p.hl || (p.hl = { v: sp, top: 0, t: 9, dx: 0, dz: 1, ahead: 0 }), slowing = dt > 0 ? (h.v - sp) / dt : 0; h.top = Math.max(sp, h.top - 5 * dt); h.v = sp; h.t += dt;
    // Read the change in court velocity before turning it into the new
    // body frame. Looking toward the rim alone is not an acceleration.
    // A full stop has its own knee load timed to the lead shoe below.
    if (dt > 0 && h.vx != null && !a && !p.halts) {
      const x = (p.vx - h.vx) / dt, z = (p.vz - h.vz) / dt;
      f.drive = clamp((f.s * x + f.c * z) / 16, -1, 1);
      f.bank = clamp((f.c * x - f.s * z) / 16, -1, 1);
    }
    h.vx = a || p.off ? null : p.vx;
    h.vz = p.vz;
    if (a || p.sp || p.stun > 0 || p.off || p.emo) h.t = 9; else if (h.t > 1 && p.halts && sp > .5 && sp < 5.2 && slowing > 9 && h.top > (p.hs ? 2.2 : 4.2)) { h.t = h.top = 0; h.dx = p.vx / sp; h.dz = p.vz / sp; h.ahead = clamp(f.vf / sp, 0, 1); }
    if (h.t < .5 && !p.halts && sp > .8) h.t = .5; f.stop = sm(0, .12, h.t) * (1 - sm(.42, .85, h.t)); // off again: he comes out of it at once
    if (h.t < .5) { const d = sp / (2 * (p.strideRate ?? 17)); f.halt = { t: h.t, x: p.x + p.vx * d, z: p.z + p.vz * d, dx: h.dx, dz: h.dz, yaw: p.yaw + clamp(wrap((p.heads ?? p.yaw) - p.yaw), -2.4, 2.4), spread: mix(.38, .50, h.ahead) }; }
    if (f.stop > .05 && !f.own && !f.def) p.mode = { ...p.mode, stance: Math.max(p.mode.stance || 0, .6) };
  }
  // giving ground to the man with the ball, or to anybody he guards: the captured backpedal is a jog back up the floor, bolt upright. p.yd: how much of it he is doing
  yielding(f, dt) { const { p, vf, sp, near } = f, t = f.def && !f.a && near < 6 ? sm(.3, 1.4, -vf) * sm(.4, .8, -vf / (sp || 1)) : 0; p.yd = (p.yd || 0) + (t - (p.yd || 0)) * (1 - Math.exp(-dt * 7)); f.back = p.yd; }
  // how low he is: a bend from the hips and a drop of them, and whether he is stopping
  low(f) { const { p, a, own, ball, stop, halt, push, back, rest, work } = f, cel = f.cel || f.poise; if (cel) { const l = this.low({ ...f, cel: null, poise: null }); return { ...l, sink: l.sink + cel.sink, bow: l.bow + cel.bow }; } if (work) return { sink: Math.max(0, work.sink), bow: work.bow, tall: work.tall, brake: stop, halt }; const q = !a && own && ball.st === 'drib' && drawn(p); if (q) return { sink: curve(HANDLES[q.k].low, q.t, 1), bow: curve(HANDLES[q.k].low, q.t, 2), brake: stop, halt };
    if (own && !a && f.ag?.n.startsWith('jab')) {
      const u = f.ag.t / f.ag.len;
      return { sink: .125 * sm(0, .24, u) * (1 - sm(.62, .96, u)), bow: 0, brake: stop, halt };
    }
    // Sit into the defender, then rise through the half turn of a drop step.
    if (own && !a && (p.post || p.sp?.half != null)) {
      const load = p.post ? 1 : 1 - sm(.08, .8, p.sp.t / p.sp.d);
      return { bow: .09 * load, sink: Math.max(.115 * load, .11 * stop, PUSH.sink * push), brake: stop, halt };
    }
    return rest ? { bow: .62, sink: .09 } : { bow: .40 * back + .04 * stop * p.hl.ahead, sink: Math.max(.10 * back, .11 * stop, PUSH.sink * push), brake: stop, halt }; }
  // where his feet go if his legs are not in a clip of their own
  footing(f) {
    const { p, a, own, rest } = f; if (rest) return { wide: .44, stag: .05, out: .16, fore: .10 }; if (!a && this.G.freeThrows.shooter(p) && !f.cel && (own || !f.idle)) return { ...LINE, stag: p.pl.left ? LINE.stag : -LINE.stag }; if (f.work && f.work.feet) return { out: .16, rate: 14, ...f.work.feet }; if (f.cel) return f.cel.feet;
    if (f.practiceHold) return { wide: .44, stag: p.pl.left ? .06 : -.06, out: .12, rate: 14 };
    // Set a staggered base for a live ball. A pivot needs the captured
    // footwork as the hips turn away from the original facing.
    if (own && !a && f.ball.st === 'hold' && p.A.pose.startsWith('triple') && !f.ag?.n.startsWith('pivot')) {
      const g = f.ag;
      return { wide: .52, stag: -.08, out: .13, jab: g?.n.startsWith('jab') ? { left: g.n === 'jab~', u: g.t / g.len } : null };
    }
    if (own && !a && p.post) return { wide: .68, stag: -p.sd * .25, out: .18, moving: .65 };
    return own && f.ball.st === 'drib' && !p.sp ? this.base(p) : f.idle && !a ? this.feet(f) : null;
  }
  // how much of each captured dribble: tall or guarded, plain or varied
  dribble(p) { const g = p.A.gk, v = p.A.dv, left = p.A.dl ?? (p.sd > 0 ? 1 : 0), mix = {}; for (const [m, k] of [['', 1 - left], ['~', left]]) if (k > .01) Object.assign(mix, { ['dbA' + m]: k * (1 - g) * (1 - v), ['dbB' + m]: k * (1 - g) * v, ['dlA' + m]: k * g * (1 - v), ['dlB' + m]: k * g * v }); return { w: p.act ? 0 : 1, ph: p.drp, left, mix }; }
  // his feet while he stands and dribbles: outside the hips and nearly straight ahead, wider when guarded, with the foot on the ball's side back out of its way
  base(p) { const g = p.A.gk, q = drawn(p), F = q && HANDLES[q.k].feet; if (F && q.t >= F.from && q.t < F.to) return { wide: F.wide, stag: -q.a * F.stag, out: .16, fore: F.fore, rate: 16 }; return { wide: mix(.47, .55, g), stag: -p.sd * mix(.12, .20, g), out: mix(.14, .20, g) }; }
  // or stands about: the foot on the side of the leading hand a little ahead
  feet({ p, idle: { feet: [wide, ahead, out] } }) { return { wide, stag: p.A.g.side ? -ahead : ahead, out }; }
  // shoulders, back and legs during a shot or dunk
  body(p, a, rim) {
    if (!a || a.name === 'tie' || a.name === 'dive' || a.name === 'fall') return { square: 0, shrug: 0, tilt: 0, legs: null, stand: false, actLean: 0, turn: 0 }; if (a.dunk) return this.dunkBody(p, a, rim); if (a.D) return this.finishBody(p, a);
    return { square: 0, shrug: 0, tilt: a.name === 'shot' ? tipOf(a) : 0, turn: a.name === 'shot' && a.f && a.kind !== 'hook' ? stanceOf(a) : 0, legs: a.name === 'layup' ? layupLegs(a) : a.f && !a.ft ? shotLegs(a) : null, stand: !!a.ft, actLean: a.name !== 'shot' ? 0 : (jumperOf(a) || moveOf(a)).lean ? curve((jumperOf(a) || moveOf(a)).lean, a.t - a.ph, 1) : (a.lean || 0) * (1 - sm(.95, 1.2, a.t)) };
  }
  // a drawn layup: the shooting shoulder rides up with the arm
  finishBody(p, a) { const F = this.G.finishing; return { square: 0, shrug: .45 * sm(a.rel - .24, a.rel - .04, a.t) * (1 - sm(a.rel + .12, a.rel + .30, a.t)), tilt: 0, turn: F.turn(a), legs: F.legs(a), stand: false, actLean: curve(a.D.lean, a.t, 1) }; }
  // a lean in world directions: what contact has done to him, and what he does himself
  lean(p, a, work, { tip, way, cel }) { if (cel) { const l = leftward(p, cel.bend), t = tip > .003 ? tip : 0, j = p.jt || { x: 0, z: 0 }; return [l[0] + j.x + (t && way.ax * t), l[1] + j.z + (t && way.az * t)]; } const own = tip > .003 && !work ? [way.ax * tip, way.az * tip] : work ? leftward(p, work.bend) : a && a.D && !a.dunk ? this.G.finishing.bend(p, a) : a && jumperOf(a) ? leftward(p, bendOf(a)) : !a && drawn(p) && this.G.ball.own === p ? this.sway(p, drawn(p)) : null; return p.jt ? own ? [p.jt.x + own[0], p.jt.z + own[1]] : [p.jt.x, p.jt.z] : own; }
  sway(p, q) { const k = curve(HANDLES[q.k].bend, q.t, 1) * q.a; return leftward(p, k); } // over the ball, in a drawn dribble move
  dunkBody(p, a, rim) {
    // Keep his shoulders back as the ball goes through. Leaning over the ring here folds his elbows
    // out to the sides. With one hand the dunking shoulder is already turned towards the rim.
    const finish = sm(a.rel - .13, a.rel, a.t) * (1 - sm(a.rel + .05, a.rel + .20, a.t));
    const forward = (.32 - a.high) * 2;
    // The between-the-legs transfer keeps him square, so he has to reach forward on the short final swing.
    const pitch = a.back ? .18 - forward : a.D.swap ? forward + .22 : forward - (a.two ? .18 : .35);
    const miss = a.done && a.miss;
    const recoil = miss ? sm(a.rel, a.rel + .13, a.t) * (a.down ? 1 : 1 - sm(a.rel + .14, a.land, a.t)) : 0;
    const tuck = recoil * (1 - sm(a.land - .16, a.land, a.t));
    const lean = mix(curve(a.D.lean, a.t, 1), pitch, finish) - recoil * (a.down ? .31 : .18);
    if (a.down?.entry) {
      // The heels swing out ahead of the hips and the shoulders drop behind
      // them. Arrive at exactly the pose the fall will continue from.
      const d = a.down, u = clamp((a.t - a.rel) / (a.land - a.rel), 0, 1);
      const w = sm(0, .78, u), falling = fallen({ ...d, t: d.entry * u });
      falling.legs = falling.legs.map(v => v * w);
      return { falling, actLean: lean * (1 - w),
        legs: this.dunkLegs(a, 0, 0).map(v => v * (1 - w)),
        square: a.two ? 1 - w : 0, shrug: 1 - w, turn: this.dunkTurn(a) };
    }
    // Let the hips lead the turn. The shoulders follow part way while the hands stay fixed on the bar.
    const up = a.hg && !a.dropped, first = a.D.ball[0][0], turn = rim?.turn || 0;
    const bend = sm(0, .12, a.hg) * (a.dropped ? 1 - sm(0, .12, a.dt) : 1);
    // On a spin the hips carry on first. Let the shoulders follow as the hands leave the iron.
    const release = a.D.spin ? sm(a.rel - .04, a.rel + .12, a.t) : sm(a.rel + .20, a.rel + .34, a.t);
    // A late catch can start with the hips already past the bar.
    // Let the torso and legs rotate into that angle over several frames.
    let tilt = a.th;
    if (a.regrip) {
      const last = a.gripTilt || 0, step = 5 * this.G.dt;
      a.gripTilt = tilt = last + clamp(tilt - last, -step, step);
    }
    const square = (a.two || a.D.swap ? sm(first - .06, first + .08, a.t) : a.kp || a.hg ? sm(.06, .30, a.rt || 0) : 0) * (a.kp || a.hg ? 1 : 1 - release);
    return {
      square: square * (1 - Math.abs(turn) * (rim?.D.free ? .65 : .38)), shrug: up || a.kp ? 1 : sm(a.rel - .22, a.rel - .05, a.t) * (1 - sm(a.rel + .12, a.rel + .30, a.t)) * mix(1, .6, sm(.12, .32, a.high)),
      tilt: tilt ? -tilt * (Math.sin(p.yaw) * a.ux + Math.cos(p.yaw) * a.uz) : 0, legs: this.dunkLegs(a, tuck * (a.down ? .36 : .12) + (a.hg ? .35 * tilt : 0) + (rim ? rim.D.knees[0] * rim.up : 0), tuck * .22 + .25 * bend + (rim ? rim.D.knees[1] * rim.up : 0), rim?.D.legs), stand: !!a.ft || a.D.base === 'shot' && a.t < .38, turn: this.dunkTurn(a) + turn, actLean: lean * (a.hg ? .3 : 1) };
  }
  // The captured jump is a layup: he turns his side to the rim on the way up and his back to it coming down. For a dunk he comes round to face it as
  // he leaves the floor, with the dunking shoulder a little ahead if he uses one hand.
  dunkTurn(a) {
    const up = a.arc[0], ahead = a.D.turn ? curve(a.D.turn, a.t, 1) * (a.hand ? 1 : -1) : a.two || a.D.spin || a.D.swap ? 0 : (a.hand ? .32 : -.32) * (1 - sm(a.land - .25, a.land, a.t));
    const turn = (ahead - this.G.L.facing(a.clip, Math.min(a.t, a.land))) * sm(up - .12, up + .16, a.t);
    if (!a.D.spin) return turn;
    // Trail the ball as the main spin slows, then bring the dunking shoulder
    // through just ahead of release. Leave the grip and approach on p.yaw.
    const [, end, halves] = a.D.spin, square = a.rel - .02;
    const u = Math.min(1, (a.t - square) / (a.land - square - .04));
    const coast = sm(end - .09, end, a.t) * u * (2 - u);
    // The clip pauses on a catch. Let the grip take up the remaining turn.
    const settle = a.hg ? sm(0, .35, a.hg + (a.dt || 0)) : a.down ? sm(a.rel, a.land, a.t) : 0;
    return turn + a.sdir * .30 * halves * coast * (1 - settle);
  }
  // thigh and knee, the same for both legs or, with two more numbers in the key, his free side's and then his dunking side's
  // Use the legs drawn for this hang, or a pose from HANGS. Blend back to the landing as he drops.
  dunkLegs(a, thigh, knee, legs) {
    const K = a.D.legs, h = a.hg && (legs || HANGS[a.hung]), k = h ? sm(.08, .50, a.hg) * (a.dropped ? 1 - sm(0, .25, a.dt) : 1) : 0, v = (i, j) => mix(curve(K, a.t, i), h ? h[j - 1] : 0, k) + (i % 2 ? thigh : knee);
    // Keep the driving knee up as the layup stride gives way to a symmetric airborne pose.
    // Both a standing jump and the running two-foot plant extend together.
    const split = K[0].length > 3, both = a.D.base === 'shot' || a.D.base === 'twoFoot';
    if (!split && both && !h) return [v(1), v(2)];
    const drive = split || both ? 0 : sm(.59, .71, a.t) * (1 - sm(.71, .87, a.t));
    const f = v(1, 1), b = v(2, 2), d = v(split ? 3 : 1, 3) + .42 * drive, k2 = v(split ? 4 : 2, 4) + .18 * drive;
    return a.hand ? [f, b, d, k2] : [d, k2, f, b];
  }
  // --------------------------------------------------------------- eyes
  // a passer looks at his man, unless it is a pass he hides
  gaze(f) {
    if (f.cel) return this.G.antics.eyes(f); const { p, a, own, ball: b, ag, sp, def, s, c, idle } = f;
    const G = this.G, h = b.own, D = G.throws.of(p); if (D && D.away) return [p.x + s * 6 - c * a.side * 3, 1.7, p.z + c * 6 + s * a.side * 3]; if (D && own) return [a.to.x, 1.5 * a.to.s, a.to.z]; if (idle && own) return this.G.acting.watching(p) ? [b.x, b.y, b.z] : [p.x + s * 5, 1.72 * p.s, p.z + c * 5]; if (idle && ag.set) return [p.x + s * 5, 1.72 * p.s, p.z + c * 5]; if (p.rig.L.clips[p.emo]) return [p.x + s * 4, 1.8, p.z + c * 4]; if (ag && ag.n === 'point' && ag.at && ag.t < ag.len * .7) return [ag.at.x, 1.4, ag.at.z]; if (own && p.A.ctx === 'openHold' && ag && (ag.n === 'twirl' || ag.n === 'toss')) return [b.x, b.y, b.z];
    if (ag?.react && ag.at && ag.t < ag.len * .8) return [ag.at.x, 1.65 * ag.at.s, ag.at.z];
    // Follow the rebound down, then look out over the ball for a pass.
    if (f.arm?.hands === 'chin') {
      const { q, s: show } = f.arm, out = sm(.04, .25, q.t);
      const side = -show.side * 2.5 * out;
      return [mix(b.x, p.x + s * 4 + c * side, out), mix(b.y, 1.6 * p.s, out), mix(b.z, p.z + c * 4 - s * side, out)];
    }
    if (p.A.ctx === 'inbound') { const q = G.team(p.team).filter(q => q !== p)[Math.floor(G.t * .8 + p.id) % 4]; return [q.x, 1.6, q.z]; } // looks for somebody to throw it to
    const guard = def && guardTarget(G, p);
    if (guard) return guard;
    if (h && h.act && h.act.toss && !(h.act.t >= h.act.D.meet) && own) return [b.x, b.y, b.z]; if (own) return b.st === 'act' || sp < 1 ? [0, CT.RIM, G.hoop(p.team)] : [p.x + s * 5, 1.7, p.z + c * 5]; return def && h && G.guard(h) !== p ? [b.x, 1.4, b.z] : [b.x, b.y, b.z];
  }
  gazeWeight({ p, a, ag, act }) { return p.rig.gw > .3 && ag && ag.clip && !ag.react ? .25 : act && a && a.name !== 'shot' ? .5 : .9; }
  // --------------------------------------------------------------- how far he bends forward
  pitch({ p, own, ball: b, ag, sp, tf, def, near, rest, idle, work, cel, poise }) {
    const breath = Math.sin(this.G.t * 4.6 + p.id); if (rest) return .50 + breath * .035;
    const jab = own && ag && ag.n.startsWith('jab') ? .20 * Math.sin(Math.PI * clamp(ag.t / ag.len, 0, 1)) : 0, tired = sp < 2.5 && !own ? tf * (.12 + breath * .03) : 0; return tired + jab + (work ? work.lean : cel ? cel.lean : poise ? poise.lean : 0) + (idle && idle.lean || 0) + (p.cr ? .10 : 0) + .10 * p.A.gk + this.runLean(p, own && b.st === 'drib', sp, def && near < 4);
  }
  runLean(p, drib, sp, guarding) { if (drib) return sp > .6 ? .16 + (sp > 3 ? .06 : 0) : (.21 - .035 * Math.cos((p.drp - .72) * TAU)) * (1 - p.A.gk); return sp > 4.6 ? .10 : guarding ? .06 : 0; }
}
