// What the user is holding and pressing, and what that makes his player do.
import { clamp, hyp } from '../math.js';
import { zone } from './ratings.js';
import { TAP } from './fakes.js';
import { tr } from '../i18n.js';
const AGAIN = 1.5, PATIENT = 1.6, OPEN = .42; // calling for the ball: seconds before he can do it again, how long the man with the ball bears it in mind, and how risky a pass he still throws
export class Controls {
  // stick: which way he pushes, in court directions. held: the shoot button is down. hold: the shot being timed. meter: what the release meter shows. later: a button waiting for the ball to come round. asked: when he last called for the ball. early: he holds the button at the line, but his man can't shoot yet.
  constructor(G) { this.G = G; this.stick = { x: 0, z: 0, sprint: false }; this.held = false; this.hold = null; this.meter = null; this.later = null; this.asked = -9; this.early = false; }
  clear() { this.hold = null; this.meter = null; this.later = null; this.early = false; }
  // --------------------------------------------------------------- the release meter
  // how well a shot was timed: e is seconds off, good 2 is perfect and 1 is close; w widens or narrows the window
  grade(a, w) { const at = a.let == null ? a.t + .09 : a.let, err = at - .576, e = Math.abs(err), good = a.eased ? 1 : e < .032 * w ? 2 : e < .08 * w ? 1 : 0; return { e, good, tag: good === 2 ? tr('Perfect release') : good ? err < 0 ? tr('Slightly early') : tr('Slightly late') : err < 0 ? tr('Early') : tr('Late') }; }
  judge(a, good, res) { this.meter = { ...this.meter, res, good, rt: 0, val: clamp((a.let == null ? a.t : a.let) / .576, 0, 1.3) }; }
  fadeMeter(dt) { const m = this.meter; if (m && m.res && (m.rt += dt) > 1.15) this.meter = null; }
  showMeter() { const G = this.G, h = this.hold, p = G.ctrl; if (h) this.meter = { t: h.t, v: clamp(h.t / .576, 0, 1.3), w: .032 * G.D.win * zone(p, h) * (1 - .35 * G.fatigue.tired(p)) / .576, p }; }
  // --------------------------------------------------------------- buttons
  press(b) {
    const G = this.G, c = G.ctrl, own = G.ball.own === c; if (G.coaching.now != null) { G.coaching.skip(); return; } if (G.o.lock && (!G.me || b === 'play')) return; if (b === 'play') { if (G.phase !== 'end') G.plays.press(); return; } if (b === 'shoot') this.held = true; if (G.phase === 'tip') { if (b === 'shoot') G.jumpBall.jump(c); return; } if (G.phase === 'ft') { if (b === 'shoot') this.freeThrow(); else if (b === 'move') G.freeThrows.enter(c); return; } if (G.o.solo && b === 'pass') { if (!own) G.practice.ballBack(); else if (!c.act) G.practice.nextSpot(); return; }
    if (!G.playing || !c || c.stun > 0) return;
    // The receiver is already under control. Keep him ready to catch instead of blocking,
    // reaching for a steal or switching back to the passer.
    const pass = G.ball.pass;
    if (G.ball.st === 'pass' && pass?.to?.team === c.team) {
      if (b === 'shoot' && pass.to === c && !pass.lob) pass.shoot = true;
      return;
    }
    if (b === 'pass' && G.inbounds.callFor(null)) return;
    if (own) this.attack(b, c); else if (G.o.lock && G.ball.own && G.ball.own.team === c.team) this.help(b, c, G.ball.own); else this.defend(b, c);
  }
  // Pressed while the ball is still on its way to him, it counts from the moment he can shoot, if it is still held then
  freeThrow() { const G = this.G, { p, t, due } = G.freeThrows.cur; if (!G.mine(p)) return; const can = G.ball.own === p && !p.act && !due && t > .3; if (can) { G.freeThrows.shoot(p); this.hold = p.act; } this.early = !can && !this.hold; }
  // a shot or a pass asked for in the middle of a move comes as soon as he can make it. Letting go of the shot before then still times it, by how long he held it
  wait(c, go) { if (!this.G.moves.busy(c)) return false; this.later = { c, go, t: this.G.t, held: null }; return true; }
  step() { const l = this.later, G = this.G; if (this.early) { if (G.phase === 'ft') this.freeThrow(); else this.early = false; } if (G.o.lock) this.answer(); if (!l || G.moves.busy(l.c) && G.ctrl === l.c) return; this.later = null; if (G.playing && G.ctrl === l.c && G.ball.own === l.c && !(l.c.stun > 0)) l.go(l.held); }
  attack(b, c) {
    if (b === 'pass') { this.passTo(this.G.passing.best(c)); return; } if (this.G.scramble.down(c)) return; if (b === 'shoot' && this.wait(c, held => { this.attack(b, c); if (held != null && this.hold) this.letGo(held * this.hold.rate); })) return; const G = this.G; if (b === 'shoot') { if (c.act) return; G.shooting.shoot(c); if (c.act && c.act.name === 'shot') this.hold = c.act; } else if (b === 'move') this.trick(c); else if (b === 'screen' && G.phase === 'live') { if (c.post) G.post.end(c); else if (G.post.start(c)) return; else if (G.o.solo) return; else if (G.picks.cur && G.picks.cur.h === c) G.picks.clear(); else G.picks.call(c); }
  }
  // a teammate has the ball: he can ask for it, or go and set a screen
  help(b, c, h) { const G = this.G; if (b === 'pass') this.ask(c); else if (b === 'screen' && G.phase === 'live') { if (G.picks.cur && G.picks.cur.by === c) G.picks.clear(); else G.picks.call(h, { by: c }); } }
  ask(c) { const G = this.G; if (G.t - this.asked < AGAIN) return; this.asked = G.t; if (!c.act) G.acting.begin(c, 'call', 1); }
  // he asked a moment ago: he gets it as soon as nobody is in the way
  answer() { const G = this.G, h = G.ball.own, c = G.me; if (!c || G.t - this.asked > PATIENT || G.phase !== 'live' || !h || h === c || h.team !== c.team || h.act || G.ball.st === 'act' || G.moves.busy(h) || G.spacing.laneRisk(h, c) > OPEN) return; this.asked = -9; G.passing.pass(h, c); }
  defend(b, c) { if (b === 'shoot') { if (!this.G.putbacks.dunk(c)) this.G.defense.jump(c); } else if (b === 'pass') { if (!this.G.o.lock) this.swap(); } else if (b === 'move') { if (!this.G.officials.reach(c) && !this.G.scramble.dive(c)) this.G.defense.reach(c); } else if (b === 'screen' && this.G.poss === 1 && !this.G.o.solo && !this.G.o.lock) this.G.matchups.next(); }
  release(b) { if (b === 'shoot') { this.held = this.early = false; if (this.later) this.later.held ??= this.G.t - this.later.t; } if (b === 'shoot' && this.hold) this.letGo(this.hold.t); }
  // The shoot button came up while the game wasn't listening, in a pause or another window. Nobody can say when he would have let go, so the shot is neither spoilt nor perfect
  ease() { this.held = this.early = false; if (this.later) this.later.held ??= Infinity; if (this.hold) this.letGo(Infinity); }
  // how far into the shot he let go: a tap is a pump fake, and Infinity is as in ease()
  letGo(t) { const a = this.hold; this.hold = null; if (a.let == null && !(t < TAP && this.G.fakes.start(this.G.ball.own))) { a.eased = t === Infinity; a.let = a.eased ? .626 : t; } }
  swap() { const G = this.G, h = G.ball.own, c = G.ctrl; if (h && h.team === 0) return; const bx = h ? h.x : G.ball.x, bz = h ? h.z : G.ball.z, l = G.team(0).filter(p => p !== c).sort((a, b) => hyp(a.x - bx, a.z - bz) - hyp(b.x - bx, b.z - bz)); const near = hyp(c.x - bx, c.z - bz); G.ctrl = hyp(l[0].x - bx, l[0].z - bz) < near ? l[0] : l[c._sw = ((c._sw || 0) + 1) % 2]; G.emit('switch'); }
  tapPass(q) { const G = this.G; if (G.o.lock && G.ball.own !== G.me) { if (G.me && q === G.me) this.press('pass'); return; } if (!this.G.inbounds.callFor(q)) this.passTo(q); }
  // the man is chosen when the button goes down, even if the ball can't leave until a move is over
  // Only while play is on: at the free-throw line there is nobody to take it back to the shooter
  passTo(q) { const G = this.G, c = G.ctrl; if (!G.playing || q && q.off || G.scramble.shovel(c, q)) return; if (q && q.team === 0 && q !== c && G.fakes.passOut(c, q)) return; if (G.ball.own === c && !c.act && q && q.team === 0 && q !== c && !this.wait(c, () => G.passing.pass(c, q))) G.passing.pass(c, q); }
  // Which move comes out depends on the stick: back is a stepback, ahead at speed is a hesitation, two quick taps spin, with his back to the basket it is a drop step, anything else crosses over
  trick(c) { if (this.G.officials.move(c)) return; const G = this.G, i = this.stick, m = hyp(i.x, i.z), h = G.hoop(c.team), d = G.dh(c) || 1, f = m ? (i.x * -c.x + i.z * (h - c.z)) / (d * m) : 0, twice = G.t - (c.tapT ?? -9) < .34; if (c.post) { G.post.dropTo(c); return; } c.tapT = G.t; if (twice && !c.sp && !c.bk) { c.tapT = -9; G.moves.spin(c); return; } if (m > .4 && f < -.42) { G.moves.stepback(c); return; } if (m > .4 && f > .72 && hyp(c.vx, c.vz) > 2.6) { G.moves.hesitate(c); return; } G.moves.cross(c); }
}
