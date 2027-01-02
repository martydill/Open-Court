// Decides how each player carries himself, from the situation he is in: guarded or open, on or off the ball,
// live or dead play, fresh or tired. The simulation says what happens; this says what it looks like.
import { clamp, hyp, mix, sm, dice } from '../math.js';
import { backspin, finishToss, juggleTime, lastCatch, selfToss } from './tosses.js';
import { MOVES } from './moves.js';
import { STANDS, TRICKS, LONG, EASE, EASY, SLAP, WIND, bearing, into, slapAt } from './idles.js';
// Seconds between little movements in each situation, and which ones make sense there. [name, weight]
const PLAY = {
  guardHold: { gap: [1.5, 4.2], g: [['jab', 3], ['jab~', 2], ['fake', 2.4], ['fake2', 2], ['sweep', 3.2], ['pivot', 1.4], ['pivot~', 1]] },
  openHold: { gap: [3.2, 7.5], g: [['look1', 2], ['look2', 2], ['twirl', 2.4], ['toss', 1.6], ['swap', 2.4]] },
  openDrib: { gap: [2.8, 6.5], g: [['switch', 3], ['nothing', 1]] },
  offReady: { gap: [1.1, 4], g: [['call', 3], ['look1', .6], ['look2', .6], ['shakearms', .6], ['nothing', 1.6]] },
  offIdle: { gap: [2.5, 7], g: [['hips', 2], ['look1', 1.4], ['look2', 1.4], ['shakearms', 1], ['face', .8], ['dust', .7], ['call', 1]] },
  help: { gap: [2, 5.5], g: [['point', 3], ['look1', 1], ['look2', 1], ['nothing', 1.5]] },
  dead: { gap: [.8, 4.5], g: [['hips', 2.6], ['one', 1.6], ['folded', .6], ['held', .5], ['low', .4], ['chin', .3], ['behind', 1.2], ['front', .8], ['neck', .7], ['stretch', 1], ['shakearms', 1.2], ['shakeleg', 1.2], ['face', 1], ['scratch', .7], ['dust', 1], ['look1', 1], ['look2', 1], ['clap', .5]] },
  wait: { gap: [2.5, 6.5], g: [['hips', 1.6], ['shakearms', 1.4], ['shakeleg', 1], ['clap2', 1], ['look2', .8], ['stretch', .5], ['one', 1.2], ['neck', .7]] },
  // with the ball, at a stoppage long enough for it
  deadHold: { gap: [.4, 1.6], g: [['juggle', 3], ['palm', 2.4], ['finger', 1.2], ['tuck', 2]] }
};
const LEN = { sweep: .85, twirl: 2.2, toss: 1.5, swap: .1, switch: .1, nothing: .1, call: 1.5, point: 1.5, jab: 1.17, 'jab~': 1.17 }, CLIP = { jab: 'fake', 'jab~': 'fake~' };
// Where a held ball rests: to his left, up and in front of him. High and close enough that his elbows stay bent; triple is further out, as he leans over it.
const HOLD = { chest: [-.02, 1.27, .32], low: [0, 1.13, .29], tall: [0, 1.17, .28], hip: [-.31, 1.10, .03], 'hip~': [.31, 1.10, .03], triple: [-.15, 1.04, .40], 'triple~': [.15, 1.04, .40], over: [0, 2.0, .12], line: [0, 1.10, .37] };
const upright = m => (m.idle || 0) + (m.idle2 || 0) + (m['idle2~'] || 0); // how much of him stands as in those clips
export class Acting {
  constructor(G) { this.G = G; this.r = dice(4711 + G.p.length * 13); // its own dice, so what players look like never changes how the game goes
    G.p.forEach(p => { p.A = { ctx: '', next: 1 + this.r() * 3, g: null, last: '', base: 'idle', baseT: 0, pose: 'low', bp: [0, 1.0, .32], side: '', gk: 0, twT: 0, q: null, stroll: 0, seed: this.r(), tw: 0, ox: 0, oz: 0, dv: 0, dvT: this.r(), hip: .95, air: 0, cup: 0, grip: '', nd: 9, who: null, log: null, play: 0, playT: 0, slap: 0, guard: undefined, since: undefined, hy: undefined, dl: undefined, d0: undefined, ds: undefined, dt: undefined, dn: undefined, sw: undefined, still: 0, stillT: 0, exit: null, missAt: -9 }; p.sty = { walk2: this.r() < .5 ? 1 : 0, jog2: this.r() < .5 ? 1 : 0 }; }); }
  pick(l, last) { const f = l.length > 2 ? .02 : .4; let t = 0; for (const [n, w] of l) t += n === last ? w * f : w; let x = this.r() * t; for (const [n, w] of l) { x -= n === last ? w * f : w; if (x <= 0) return n; } return l[0][0]; }
  rng(a) { return a[0] + (a[1] - a[0]) * this.r(); }
  // a reaction to something that just happened; plays over whatever the legs are doing
  react(p, name, delay = .15, len = 1.8, at = null) { if (!p.off && !this.G.mine(p)) p.A.q = { name, delay, len, at }; }
  // the final whistle: the winners celebrate
  celebrate(w) { for (const p of this.G.p) { p.act = null; p.vx = p.vz = 0; p.A.g = p.A.q = null; p.emo = this.pick5(p, p.team === w ? ['cheer1', 'cheer2', 'arms', 'pump', 'clap2'] : ['sad', 'angry', 'deny', 'sad', 'idle2']); p.emoT = this.G.rnd(); } }
  pick5(p, l) { return l[(p.role + Math.floor(this.r() * 5)) % 5]; }
  // no small movements for now
  still(p) { p.A.g = p.A.q = null; p.A.next = 9; }
  // which little movements suit him now
  habits(c, own) { return PLAY[own && c === 'dead' ? 'deadHold' : c]; }
  // break off what he is doing. With a ball to play with, he takes it back in both hands first.
  stop(p, own) {
    const A = p.A, g = A.g;
    if (own && !p.act && TRICKS[g.n]) {
      if (g.n === 'juggle' && g.t + EASE < g.len) g.lastCatch = finishToss(A.playT, A.seed);
      g.len = Math.min(g.len, g.t + EASE);
      g.set = false;
    } else A.g = null;
  }
  // take up a stance or a trick with the ball and keep to it until told otherwise. ago: seconds since he began, or less than nothing if he is still to begin
  strike(p, n, ago = 0, side = this.r() < .5 ? 0 : 1) { const A = p.A; A.q = null; A.g = { n, t: ago, clip: null, len: Infinity, side, set: true }; const b = STANDS[n]; if (b) { A.base = b.base === 'idle2' && side ? 'idle2~' : b.base; A.baseT = 1e9; } }
  // with a ball to play with, whether he has his eye on it
  watching(p) { const { g, playT: t } = p.A; return !!g && (g.n === 'finger' ? t < 1.1 || Math.abs(this.since(p) - .1) < .5 || t % 5.2 > 2.1 : g.n === 'juggle' ? t < .8 || t % 4.6 > 3.3 : false); }
  nearest(p) { let d = 9, w = null; for (const e of this.G.p) if (e.team !== p.team && !e.off) { const k = hyp(e.x - p.x, e.z - p.z); if (k < d) { d = k; w = e; } } return [d, w]; }
  context(p, sp, nd) {
    const G = this.G, b = G.ball, own = b.own === p, ph = G.phase, A = p.A; if (G.over || ph === 'dead') return 'dead'; if (ph === 'ft') return own ? 'openHold' : 'wait'; if (own) { if (ph === 'inb' && G.inbounds.cur && G.inbounds.cur.p === p) return G.inbounds.cur.ready ? 'inbound' : 'carry'; A.guard = nd < (A.guard ? 2.8 : 2.1); if (b.st === 'drib') return sp > .7 ? 'dribMove' : A.guard ? 'guardDrib' : 'openDrib'; return A.guard ? 'guardHold' : 'openHold'; }
    if (G.o.solo) return 'wait'; if (ph === 'made') return p.team === G.poss ? 'offIdle' : 'dead'; const h = b.own || (b.pass && b.pass.to), db = hyp(b.x - p.x, b.z - p.z); if (!h) return 'loose'; if (h.team === p.team) return db < 9.5 && (ph === 'live' || db < 7) && G.out(p) < 13 ? 'offReady' : 'offIdle';
    const man = G.man(p); if (G.picks.cur && G.picks.cur.by === p) return 'loose'; if (h === man && db < 5 || db < 2.6) return 'onBall'; return hyp(man.x - b.x, man.z - b.z) < 5.2 && db < 7 ? 'deny' : 'help'; }
  update(p, dt) {
    const G = this.G, A = p.A, b = G.ball, sp = hyp(p.vx, p.vz), own = b.own === p, busy = !!p.act || p.stun > 0 || p.rt > 0 || !!p.emo, [nd, who] = this.nearest(p), c = this.context(p, sp, nd); A.nd = nd; A.who = who; A.gk += ((c === 'guardDrib' || c === 'guardHold' ? 1 : c === 'dribMove' && nd < 1.9 ? .35 : 0) - A.gk) * (1 - Math.exp(-dt * 6)); A.stroll += ((c === 'dead' || c === 'offIdle' || G.phase === 'made' ? 1 : 0) - A.stroll) * (1 - Math.exp(-dt * 3));
    if (c !== A.ctx) { const P = this.habits(c, own); A.ctx = c; A.since = 0; if (P) A.next = this.rng(P.gap) * (c === 'dead' ? .6 : .75); if (A.g && !A.g.react && !A.g.set) this.stop(p, own); if (!(A.g && A.g.set)) A.baseT = 0; } A.since += dt;
    // The underlying stance, changed now and then so nobody stands the same way for long. In ready and holdB the captured man has a ball in his hands,
    // so only somebody who has one stands like that; the others let their arms hang, and bend their knees the more the closer they are to the play.
    if ((A.baseT -= dt) <= 0) { A.baseT = 5 + this.r() * 7; const o = { openHold: ['ready', 'ready~', 'holdB', 'holdB~', 'idle2'], openDrib: ['dbA', 'dbB'], guardDrib: ['dlA', 'dlB'], guardHold: ['ready', 'ready~', 'holdB'], inbound: ['holdB', 'holdB~', 'ready'], onBall: ['stance', 'stance~'] }[c] || ['idle', 'idle2', 'idle2~']; A.base = this.pick(o.map(n => [n, 1]), A.base); if (c === 'openHold') { const far = nd > 4, l = [['low', 3], ['chest', 2], ['hip', far ? 3 : 0], ['hip~', far ? 1.6 : 0]]; A.pose = this.pick(l, A.pose); } if (c === 'guardHold') A.pose = 'triple' + (this.r() < .4 ? '~' : ''); }
    const st = c === 'guardHold' ? .52 : c === 'guardDrib' ? .58 : c === 'deny' ? .62 : c === 'offReady' ? .32 : c === 'loose' ? .45 : c === 'help' ? .30 : 0; const hd = p.sd > 0 ? '~' : '', kb = Math.cos((p.drp - .36) * Math.PI * 2), sv = p.cr ? 1 : .56 + A.seed * .10 + .07 * kb, gv = .78 + .07 * kb; p.mode = c === 'openDrib' || c === 'dribMove' ? { ['dbA' + hd]: (1 - sv) * .55, ['dbB' + hd]: (1 - sv) * .45, ['stance' + hd]: sv } : c === 'guardDrib' ? { ['dlA' + hd]: 1 - gv, ['stance' + hd]: gv } : c === 'onBall' ? { [A.base]: 1 } : st ? { [A.base]: 1 - st, [A.seed < .5 ? 'stance' : 'stance~']: st } : { [A.base]: 1 };
    const line = G.freeThrows.shooter(p); if (line && own) p.mode = { idle: 1 }; // upright: his feet are set in posing.js, the way he shoots
    // start and stop small movements
    if (A.g) { A.g.t += dt; const g = A.g; if (g.t > g.len || busy && !g.react || g.react && (own || p.act) || TRICKS[g.n] && !own) A.g = null; else if (!g.up && !g.react && sp > .55) this.stop(p, own); }
    if (A.q && (A.q.delay -= dt) <= 0) {
      if (!own && !p.act && !p.emo) {
        this.begin(p, A.q.name, A.q.len, true);
        if (A.g && A.q.at) A.g.at = A.q.at;
      }
      A.q = null;
    }
    const me = G.mine(p); if (me) { if (A.g) A.g = null; A.q = null; } // no unprompted gestures on the player you control
    if (!me && !A.g && !busy && sp < .45 && PLAY[c] && !(own && c === 'dead' && G.pt < 2.6) && (A.next -= dt) <= 0) { const P = this.habits(c, own); A.next = this.rng(P.gap); let l = P.g; if (c === 'guardHold' && G.dh(p) > 9) l = l.filter(x => !x[0].startsWith('fake')); if (c === 'openHold' && nd < 3.6) l = l.filter(x => x[0] !== 'toss' && x[0] !== 'twirl'); if (nd < 1.75 || !b.own || b.own.act || G.phase !== 'live') l = l.filter(x => x[0] !== 'call'); if (l.length) { const n = this.pick(l, A.last); A.last = n; this.begin(p, n); } }
    if (c === 'guardDrib' && !me && !p.cr && !busy && who) { const lx = Math.cos(p.yaw) * (who.x - p.x) - Math.sin(p.yaw) * (who.z - p.z); A.sw = (A.sw || 0) - dt; if (A.sw < 0 && lx * p.sd > .30) { A.sw = 1.3 + this.r(); this.swap(p); } } // keep the ball on the side away from the defender
    // where a held ball wants to be. About to shoot a free throw: in both hands in front of him, even when nobody else is near and he could rest it on his hip
    if (own && b.st !== 'drib') { let T = HOLD[c === 'inbound' ? (Math.sin(G.t * 1.5 + A.seed * 6) > .15 ? 'over' : 'chest') : line ? 'line' : c === 'carry' || c === 'dead' || G.phase === 'ft' ? 'tall' : A.pose] || HOLD.low, [x, y, z] = T, g = A.g; A.grip = c === 'openHold' && G.phase !== 'ft' && (A.pose === 'hip' || A.pose === 'hip~') && !(g && g.n !== 'look1' && g.n !== 'look2') ? A.pose : ''; A.air = 0; if (p.act && p.act.name === 'pass') { [x, y, z] = HOLD.chest; A.grip = ''; } else if (g) { const u = g.t / g.len, s = A.pose.endsWith('~') ? 1 : -1; if (g.n.startsWith('fake')) { const k = sm(.12, .36, u) * (1 - sm(.58, .84, u)); y = mix(y, 1.74, k); x = mix(x, -.06, k); z = mix(z, .50, k); } else if (g.n.startsWith('jab')) { const k = sm(0, .25, u) * (1 - sm(.7, 1, u)); y = mix(y, 1.02, k); x = mix(x, s * .07, k); z = mix(z, .37, k); } else if (g.n === 'sweep') { const k = sm(0, 1, u); x = mix(s * .20, -s * .20, k); y = mix(HOLD.triple[1], .85, Math.sin(Math.PI * k)); z = HOLD.triple[2]; if (u > .93 && !g.done) { g.done = 1; A.pose = A.pose.endsWith('~') ? 'triple' : 'triple~'; } } else if (g.n.startsWith('pivot')) { x = 0; y = 1.02; z = .36; }
        else if (g.n === 'twirl') {
          const turn = g.t * 6.2, w = sm(0, .33, g.t) * sm(0, .45, g.len - g.t);
          const side = g.side ? -1 : 1;
          x = mix(x, side * .072 * Math.sin(turn), w);
          y = mix(y, 1.16 - .035 * Math.cos(turn), w);
          z = mix(z, .34 + .016 * Math.sin(turn - .6), w);
          g.roll = side * .48 * Math.sin(turn - .35) * w;
          b.spin += dt * w * (6 + 3 * Math.cos(turn * 2 - .4));
        }
        else if (g.n === 'toss') return this.toss(p, g, dt, T);
      }
      if (this.trick(p, dt)) return this.turned(p);
      A.cup *= Math.exp(-dt * 12);
      const k = 1 - Math.exp(-dt * (g && g.n !== 'pivot' ? 15 : 6.5)), B = A.bp; B[0] += (x - B[0]) * k; B[1] += (y - B[1]) * k; B[2] += (z - B[2]) * k; } else { A.grip = ''; A.cup = A.play = 0; if (own) b.upright = false; }
    // how far the body has turned away from the way the player is facing (pivots)
    this.turned(p);
  }
  turned(p) { const A = p.A, w = p.rig.gw || 0, full = p.rig.gn && p.rig.gn.startsWith('pivot') ? 1 : 0; if (full && w > .02) { const M = p.rig.G, i = p.rig.L.C.Pelvis * 9, y = Math.atan2(M[i + 2], M[i + 8]) - p.yaw; A.tw = Math.atan2(Math.sin(y), Math.cos(y)); A.ox = p.rig.P[0] - p.x; A.oz = p.rig.P[2] - p.z; } else { A.tw *= .8; A.ox = (A.ox || 0) * .8; A.oz = (A.oz || 0) * .8; }
  }
  toss(p, g, dt, rest) {
    // Flight has already placed the ball for this frame. Keep that
    // sample for the hands while preparing the next one.
    const A = p.A, b = this.G.ball;
    g.shown = g.next;
    const h = g.next = selfToss(g.t, p.s);
    const enter = sm(0, .19, g.t), leave = sm(1.35, LEN.toss, g.t);
    g.from ??= [...A.bp];
    const blend = (i, target) => mix(mix(g.from[i], target, enter), rest[i], leave);
    A.bp[0] = blend(0, 0);
    A.bp[1] = blend(1, h.y);
    A.bp[2] = blend(2, .33);
    A.air = h.air;
    A.cup = enter * (1 - leave);
    A.play = 0;
    b.upright = false;
    b.spin -= dt * 5 * sm(0, .07, h.air);
    this.turned(p);
  }
  // Playing with the ball: his hands need to know exactly where it is, so it goes straight there once he has eased into it. play: how far into it he is. False if he isn't.
  trick(p, dt) {
    const A = p.A, g = A.g, b = this.G.ball, T = g && !p.act && TRICKS[g.n]; b.upright = !!(T && T.up); if (!T) { A.play = 0; return false; }
    if (g.n === 'juggle') {
      // Allow time to bring the ball back into both hands.
      const latest = g.len - .30;
      g.lastCatch ??= lastCatch(latest - EASE, A.seed);
      const time = juggleTime(g.t - EASE, g.lastCatch);
      g.handT = g.from ? A.playT : time;
      A.playT = time;
      const finish = Math.min(g.lastCatch + EASE, latest);
      A.play = sm(0, EASE, g.t) * (g.t > finish ? 1 - sm(finish, g.len, g.t) : 1);
      b.spin -= backspin(A.playT, A.seed) * Math.max(0, A.playT - g.handT) * A.play;
    } else {
      A.play = into(g);
      A.playT = Math.max(0, Math.min(g.t, g.len - EASE) - EASE);
    }
    if (!g.from) g.from = [...A.bp]; if (T.up) this.slapping(p, dt); const s = g.side ? -1 : 1, at = T.ball(A.playT, s, this.since(p), g.loose || 0, A.seed, p.s); for (let i = 0; i < 3; i++) A.bp[i] = mix(g.t < g.len / 2 ? g.from[i] : HOLD.tall[i], at[i], A.play); A.air = A.cup = 0; A.grip = '';
    if (T.up) b.spin += s * A.whirl * A.play * dt; return true;
  }
  // seconds since he last slapped the ball on his finger, less than nothing if he is about to
  since({ A: { g, playT: t } }) { return g.hit == null ? 9 : t - g.hit; }
  // He makes up his mind just before each one, and leaves it if there is no time to finish. What he has begun he carries through
  slapping(p, dt) {
    const A = p.A, g = A.g, t = A.playT, k = g.hits || 0, at = slapAt(k, A.seed); if (t > 0 && t >= at - WIND) { g.hits = k + 1; if (at + SLAP + .5 < g.len - 2 * EASE) g.hit = Math.max(at, t + .3); }
    const u = this.since(p) / SLAP; A.slap = u > 0 && u < 1 ? u : 0; if (A.slap > .4 && A.slap < .6) A.whirl = 15; A.whirl = Math.max(9, (A.whirl || 13) - dt * 1.6); g.loose = mix(clamp((14 - A.whirl) / 4, 0, 1), g.loose ?? 0, Math.exp(-dt * 5));
  }
  // what his trunk, hips and head do while he stands about or plays with the ball, or nothing: see bearing in idles.js. All of it goes as he walks off.
  // A.still: how much he only stands there, with his arms hanging, and A.stillT for how long. Then he moves his weight from leg to leg, too
  poise({ p, a, idle, ag, work, hold, sp, own, def, rest }, dt) {
    const { A } = p, free = !a && !idle && !ag && !own && !work && !hold && !p.emo && !def && sp < .4 && !rest && !p.act && upright(p.mode) > .9; A.still += ((free ? 1 : 0) - A.still) * (1 - Math.exp(-dt * 3)); A.stillT = A.still < .02 ? 0 : A.stillT + dt;
    if (a || work || hold || p.emo) return null;
    if (!own && (ag?.n === 'call' || ag?.n === 'point')) {
      const u = ag.t / ag.len, side = ag.hand ? -1 : 1;
      const show = sm(0, .26, u) * (1 - sm(.69, 1, u)), load = sm(0, .10, u) * (1 - sm(.10, .30, u));
      const plant = 1 - sm(.25, 1, sp), call = ag.n === 'call';
      return { twist: -side * (call ? .07 : .13) * show, lean: .024 * show, bend: -.022 * side * show,
        sink: .012 * load * plant, bow: 0, shrug: (call ? .10 : .04) * show,
        shift: side * .018 * (load - show) * plant, head: [-.03 * show, 0, 0] };
    }
    if (own && ag?.n === 'toss') {
      const dip = A.cup * (1 - sm(1.13, 1.29, A.bp[1]));
      const lift = A.cup * sm(1.23, 1.34, A.bp[1]);
      // In a crouched hold his chin would be over the path of the ball.
      const rise = (1 - upright(p.mode)) * sm(0, .22, ag.t) * sm(0, .24, ag.len - ag.t);
      return { twist: 0, lean: .032 * dip - .26 * rise, bend: 0, sink: .018 * dip, bow: 0, shrug: .085 * lift, shift: 0, head: [.03 * dip, 0, 0] };
    }
    if (!idle) return A.still > .02 && !own ? bearing(EASY, A.stillT, A.still * (1 - sm(.25, .8, sp)), 1, A.seed) : null; const ball = TRICKS[ag.n] === idle, w = (ball ? A.play : into(ag)) * (1 - sm(.25, .8, sp)); return w > 0 ? bearing(idle, ball ? A.playT : Math.max(0, ag.t), w, ag.side ? -1 : 1, A.seed, ball ? this.since(p) : 9, ag.loose || 0) : null;
  }
  // the ball goes to his other hand and he goes nowhere: across in front of him or, if he is good enough and all but standing, now and then between his legs. Not the user's man: he has to be able to go at once
  swap(p) { const legs = !this.G.mine(p) && p.a.han >= MOVES.legs.when.han && Math.hypot(p.vx, p.vz) < .6 && this.r() < (p.a.han - 45) / 90, k = legs ? 'legs' : 'switch'; p.cr = { t: 0, d: MOVES[k].d, a: p.sd, b: -p.sd, k }; }
  begin(p, n, len, react) { const A = p.A, G = this.G, L = G.L; if (A.log) A.log.push([G.t, A.ctx, n, A.nd]); if (n === 'nothing') return; if (n === 'swap') { A.pose = this.pick([['low', 2], ['chest', 2], ['hip', A.nd > 4 ? 2 : 0], ['hip~', A.nd > 4 ? 1.4 : 0]], A.pose); return; } if (n === 'switch') { if (!p.cr) this.swap(p); return; }
    const clip = CLIP[n] || (L.clips[n] ? n : null), up = react || n === 'call' || n === 'point' || n === 'look1' && A.ctx === 'offReady'; A.g = { n, t: 0, clip, up, react, len: len || LEN[n] || Math.min(LONG(n) * (.8 + this.r() * .8), TRICKS[n] ? G.pt - .2 : 99) || L.clips[n].dur, side: this.r() < .5 ? 0 : 1 }; }
}
