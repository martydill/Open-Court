// The trip to the line.
import { clamp, hyp, TAU } from '../math.js';
import { CT, GRAVITY, LANE } from './court.js';
import { zone } from './ratings.js';
import { Feeder } from './feeder.js';
import { backspin } from './rotation.js';
import { tr } from '../i18n.js';
const LOOK = .3, LATE = 9; // seconds a player holds the ball before he throws it to the referee; when we stop waiting for the shooter to get it
export class FreeThrows {
  // cur: the trip going on. p shoots n, i are taken, t is the time since the last thing happened and gone means the ball is in the air. then: what comes after the last one, see Fouls.toLine; nobody lines up for a rebound.
  // spots: where each man stands. ref: the referee who gives the shooter the ball, see feeder.js, and due: it is still on its way to him. man: the player who fetches one that is too far away for the referee, if there is one
  constructor(G) { this.G = G; this.cur = null; this.feeder = new Feeder(G); }
  setup({ p, n, then }) { const G = this.G; G.plain(); const t = p.team, d = G.dir(t), hz = G.hoop(t); for (const q of G.p) { q.halt(); if (G.o.fat) q.breathe(.10); } const at = (q, x, o) => { q.x = x * d; q.z = hz - d * o; q.yaw = Math.atan2(-q.x * .7, hz - q.z); };
    const off = G.team(t).filter(q => q !== p).sort((a, b) => b.role - a.role), df = G.team(1 - t).sort((a, b) => b.role - a.role); at(p, 0, 4.50); if (then) [...off, ...df].forEach((q, i) => at(q, (i % 2 ? -1 : 1) * (i < 4 ? 4.4 : 6.0), 7.2 + (i < 4 ? i >> 1 : i - 4 >> 1) * 1.3)); else { at(df[0], 2.64, .75); at(df[1], -2.64, .75); at(off[0], 2.64, 1.75); at(off[1], -2.64, 1.75); at(df[2], 2.64, 2.75); at(df[3], -2.64, 2.75); at(off[2], 4.6, 6.6); at(off[3], -4.4, 7.4); at(df[4], 2.2, 7.2); }
    G.ball.shot = null; G.phase = 'ft'; const keep = G.ctrl; G.give(p, 'hold'); if (t) G.ctrl = keep; G.poss = t; G.sc = 24; this.cur = { p, n, then, i: 0, t: 0, gone: 0, w: 0, spots: G.p.map(q => [q.x, q.z]), man: null, due: true }; this.feeder.start(this.cur); }
  // A player in a lane space can leave at release. Check actual positions
  // as well as a manual attempt to jump the release while the lineup is held.
  enter(q) {
    const f = this.cur;
    if (q && f && !f.then && !f.due && !f.gone && q !== f.p && !q.off) f.early = q;
  }
  lane(f) {
    const G = this.G, p = f.p;
    if (f.then) return false;
    const early = G.p.filter(q => !q.off && (q === f.early || Math.abs(q.x) < LANE.x && G.out(q, p.team) < LANE.o));
    f.early = null;
    if (!early.length) return false;
    const text = tr('Lane violation');
    const offense = early.some(q => q.team === p.team);
    G.log.write(early[0].team, text);
    if (!offense) { f.retry = true; return false; }
    G.emit('whistle'); G.say(text, 'warn');
    p.act = null; G.controls.clear(); G.ball.st = 'hold';
    if (++f.i < f.n) {
      for (const q of early) [q.x, q.z] = f.spots[q.id];
      this.ready(f);
    } else {
      this.cur = null;
      G.dead(text, 1 - p.team, p);
      if (early.some(q => q.team !== p.team)) G.next.tip = true;
    }
    return true;
  }
  // Let a make stand. On a miss the defense cannot profit by entering early.
  missed(s) {
    const G = this.G;
    if (!s?.ft || s.scored || s.done || !s.retry && s.hit) return false;
    if (s.retry) {
      this.cur = null; s.by.st.fta--; G.log.open = null; s.done = true;
      G.fouls.toLine(s.by, s.of[1] - s.of[0] + 1, tr('Lane violation'));
      G.emit('whistle'); return true;
    }
    if (G.phase !== 'live') return false;
    s.done = true; G.dead(tr('Free throw missed the rim'), 1 - s.team, s.by); return true;
  }
  shoot(p) { const G = this.G, u = G.mine(p); p.act = { name: 'shot', ...G.shooting.formOf(p), ft: true, t: 0, rate: (u ? .88 : .92) * p.pl.form.tempo, rel: .636, yaw: Math.atan2(-p.x, G.hoop(p.team) - p.z), x: p.x, z: p.z, done: false, fade: .14, mv: [0, 0], sp: 0, let: u ? null : .576 + G.gs() * .03, user: u, d: 4.36, lean: 0 }; G.ball.st = 'act'; }
  // is he the one at the line?
  shooter(p) { return this.G.phase === 'ft' && !!this.cur && this.cur.p === p; }
  step(dt) { const G = this.G, f = this.cur, b = G.ball, p = f.p; f.t += dt; if (f.ref) this.feeder.step(f, dt); if (f.due) { this.wait(f, dt); return; } if (!f.gone) { if (b.own === p && !p.act) { if (!G.mine(p)) { if (f.t > 1.5) this.shoot(p); } else if (f.t > 10) { G.log.write(p.team, tr('10 second violation on {name}', { name: p.name })); G.say(tr('10 second violation'), 'warn'); G.emit('whistle'); p.st.fta++; if (++f.i >= f.n) { if (f.then) { this.playOn(f); return; } this.cur = null; G.dead(tr('10 second violation'), 1 - p.team, { x: 7, z: p.z }); } else f.t = 0; } } return; }
    if (!f.shot || !(f.shot.done || f.shot.scored || f.t > 3.5)) return; f.w += dt; if (f.i < f.n) { f.due = true; f.man = null; f.w = 0; return; } if (f.w > .85) { this.ready(f); this.playOn(f); } }
  // he has the ball for the next one
  ready(f) { const G = this.G; f.retry = false; f.gone = 0; f.w = 0; f.t = 0; f.due = false; f.p.act = null; G.ball.shot = null; if (G.ball.own !== f.p) G.give(f.p, 'hold'); }
  // --------------------------------------------------------------- the ball comes back
  // The referee gets it, by himself or from the man who picks it up, and gives it to the shooter. It is no pass and no rebound, and the ball never changes sides
  wait(f, dt) {
    const G = this.G, b = G.ball, { p, man: m, ref } = f; f.w += dt; if (b.own === p || f.w > LATE) { if (ref) { ref.has = false; ref.push = null; } this.ready(f); return; } if (!m) return;
    if (b.own === m) { if (!m.act && b.t > LOOK) { G.passing.pass(m, ref); m.act.back = true; } } else if (b.st === 'free' && !m.act && hyp(m.x - b.x, m.z - b.z) < .6 && b.y < 2.2 * m.s) { Object.assign(b, { st: 'hold', own: m, shot: null, t: 0, vx: 0, vy: 0, vz: 0 }); }
  }
  // Where the man who fetches it goes: to the ball, over the line too but not into the basket's base or the photographers, and back to his place once he has thrown it
  errand(p) {
    const G = this.G, f = this.cur, b = G.ball; if (!f || f.man !== p || G.phase !== 'ft') return null; if (b.own === p || p.act) return { x: 0, z: 0, face: [f.ref.x, f.ref.z], sprint: false };
    if (f.due && b.st === 'free') { const { x, z } = Math.abs(b.x) > 7.4 || Math.abs(b.z) > 14 ? b : G.ai.land(), end = G.ai.verge(x); return G.ai.go(p, x, clamp(z, -end, end), { slow: .6, stop: .1, sprint: hyp(x - p.x, z - p.z) > 4 }); } const w = G.ai.go(p, ...f.spots[p.id], { slow: .8, stop: .12, face: [b.x, b.z] }); if (hyp(w.x, w.z) > .3) w.face = null; w.x *= .6; w.z *= .6; return w;
  }
  // the last one has been shot, and there is something else to come
  playOn(f) { const { G } = this; this.cur = null; G.next = f.then; G.resume(); }
  // 54 degrees, or higher when he lets go low down, so that the ball never comes in too flat to clear the front of the rim
  launch(p) { if (this.lane(this.cur)) return; const G = this.G, b = G.ball, a = p.act, f = this.cur, h = G.hoop(p.team), base = p.a.ft / 100; let P = base; if (a.user) { const { e, good, tag } = G.controls.grade(a, G.D.win * zone(p, a) * (1 - .35 * G.fatigue.tired(p))); P = good === 2 ? .84 + p.a.ft / 100 * .15 : good ? base * 1.02 : base * clamp(1 - (e - .04) * 4.5, .16, .80); G.controls.judge(a, good, tag); } else P *= p.team ? .5 + .5 * G.D.sh : 1; P *= 1 - .08 * G.fatigue.tired(p);
    const make = G.rnd() < clamp(P, .02, .985), r = make ? .05 * Math.sqrt(G.rnd()) : .21 + G.rnd() * .12, long = G.rnd() < .55 ? 0 : Math.PI, an = make ? G.rnd() * TAU : Math.atan2(-p.x, h - p.z) + long + G.gs() * .5, tx = Math.sin(an) * r, tz = h + Math.cos(an) * r, dx = tx - b.x, dz = tz - b.z, D = hyp(dx, dz), dy = CT.RIM - b.y, el = Math.atan(Math.max(1.376, 1.05 + 2 * dy / D)), v = Math.sqrt(GRAVITY * D * D / (2 * Math.cos(el) ** 2 * (D * Math.tan(el) - dy))); b.st = 'free'; b.own = null; b.t = 0; b.last = p.team; b.shot = { by: p, line: p.st, pts: 1, team: p.team, make, ft: true, retry: f.retry, of: [f.i + 1, f.n], d: D, con: 0, x: p.x, z: p.z }; b.vx = dx / D * v * Math.cos(el); b.vz = dz / D * v * Math.cos(el); b.vy = v * Math.sin(el); b.ax = [dz / D, 0, -dx / D]; b.w = backspin(a); p.st.fta++; f.i++; f.shot = b.shot; f.t = 0; f.w = 0; f.gone = 1; G.emit('shot', { by: p.id }); if (f.i >= f.n && !f.then) { this.cur = null; G.phase = 'live'; } }
  // Only the user defending a live final free throw can jump before the rim.
  waitToJump(p) { const G = this.G; return this.inAir() && !(G.phase === 'live' && G.mine(p) && G.ball.shot.team !== p.team); }
  inAir() { const G = this.G, b = G.ball, s = b.shot; return G.phase === 'ft' || !!(s && s.ft && !s.hit && !s.scored && !s.done && !(b.vy < 0 && b.y < 2.75)); }
}
