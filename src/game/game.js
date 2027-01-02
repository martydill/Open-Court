// A game of basketball. This class runs the clock, the score and the phases of play, and puts the parts below together.
// Each part owns its own state and is reached through the game: G.passing.pass(p, q), G.fouls.pending and so on.
import { prepareRimContact } from '../animation/rim-contact.js';
import { Officials } from './officials.js';
import { clamp, mix, hyp, dice } from '../math.js';
import { Acting } from '../animation/acting.js';
import { TEAMS, STYLE } from './league.js';
import { CT, SPOTS } from './court.js';
import { DIFF } from './ratings.js';
import { Player } from './player.js';
import { Bench } from './bench.js';
import { Fatigue } from './fatigue.js';
import { Controls } from './controls.js';
import { Practice } from './practice.js';
import { Inbounds } from './inbounds.js';
import { Fouls } from './fouls.js';
import { FreeThrows } from './freethrows.js';
import { Scoring } from './scoring.js';
import { Chart } from './chart.js';
import { Log, nth } from './log.js';
import { AI } from './ai.js';
import { Offense } from './offense.js';
import { Defense } from './defense.js';
import { Spacing } from './spacing.js';
import { Picks } from './picks.js';
import { Movement } from './movement.js';
import { Contact } from './contact.js';
import { Falls } from './falls.js';
import { Holds } from './holds.js';
import { Antics } from './antics.js';
import { Moves } from './moves.js';
import { Dribble } from './dribble.js';
import { Passing } from './passing.js';
import { Throws } from './throws.js';
import { Arms } from './arms.js';
import { Shooting } from './shooting.js';
import { Dunking } from './dunking.js';
import { Finishing } from './finishing.js';
import { Lobs } from './lobs.js';
import { Putbacks } from './putbacks.js';
import { Fakes } from './fakes.js';
import { Post } from './post.js';
import { Tactics } from './tactics.js';
import { Halfcourt } from './halfcourt.js';
import { Lane } from './lane.js';
import { Misconduct } from './misconduct.js';
import { Heat } from './heat.js';
import { Coaching } from './coaching.js';
import { Matchups } from './matchups.js';
import { Zone } from './zone.js';
import { Plays } from './plays.js';
import { JumpBall } from './jumpball.js';
import { Goaltending } from './goaltending.js';
import { Turnovers } from './turnovers.js';
import { Scramble } from './scramble.js';
import { Sprawl } from './sprawl.js';
import { Flight } from './flight.js';
import { Hoops } from './hoops.js';
import { Posing } from './posing.js';
import { tr } from '../i18n.js';
const SHOWN = [1.7, 3.2]; // seconds a message stays up: any other, and what the whistle was for, which has to outlast the cut to the throw-in
const LOST = 2.5; // seconds after a basket until the referee has another ball for the throw-in, if this one has gone where nobody can fetch it
export class Game {
  // lib: the motion library. opt: len (seconds), diff, user (somebody is playing team 0), auto (substitute for him too), fat (fatigue),
  // teams, line (line-ups), solo and who (practice), ret (practice: the ball comes back), stand (practice: half the width of what a basket stands on, .95 if left out), seed, dunk (always this style), dq (personal fouls that put a man out; none if left out),
  // lock (the key of the only man the user plays, who may start on the bench; the computer coaches his team and plays the others) and mins (the share of the game his coach means to give him),
  // tip (a jump ball starts the game and any overtime; if left out somebody is given the ball),
  // host (whose building it is, 0 or 1; the hosts' bench is at the end with z above 0)
  constructor(lib, opt = {}) {
    this.L = lib; this.o = { len: 180, diff: 'Pro', user: true, fat: true, ...opt }; this.rnd = dice((opt.seed || Math.floor(Math.random() * 1e9)) % 2147483647 || 1);
    this.T = this.o.teams || [TEAMS[0], TEAMS[Math.floor(TEAMS.length / 2)]]; this.C = this.T.map(t => STYLE[t.coach.style]); this.D = DIFF[this.o.diff];
    this.phase = 'live'; this.pt = 0; this.poss = 0; this.score = [0, 0]; this.clock = this.o.len; this.sc = 24; this.per = 1; this.first = 0; this.brk = false; this.next = null; this.over = false; this.t = 0; this.dt = 0; this.ev = []; this.msg = null;
    this.ball = { x: 0, y: 1.2, z: 0, vx: 0, vy: 0, vz: 0, st: 'free', own: null, t: 0, shot: null, spin: 0, ax: [1, 0, 0], rimT: -9 };
    this.bench = new Bench(this); this.fatigue = new Fatigue(this); this.controls = new Controls(this); this.practice = new Practice(this);
    this.officials = new Officials(this); this.inbounds = new Inbounds(this); this.fouls = new Fouls(this); this.freeThrows = new FreeThrows(this); this.scoring = new Scoring(this); this.chart = new Chart(this); this.log = new Log(this);
    this.ai = new AI(this); this.offense = new Offense(this); this.defense = new Defense(this); this.spacing = new Spacing(this); this.picks = new Picks(this);
    this.movement = new Movement(this); this.contact = new Contact(this); this.falls = new Falls(this); this.holds = new Holds(this); this.antics = new Antics(this); this.moves = new Moves(this); this.dribble = new Dribble(this); this.passing = new Passing(this); this.throws = new Throws(this); this.arms = new Arms(this);
    this.shooting = new Shooting(this); this.dunks = new Dunking(this); this.finishing = new Finishing(this); this.lobs = new Lobs(this); this.flight = new Flight(this); this.hoops = new Hoops(); this.posing = new Posing(this);
    this.fakes = new Fakes(this); this.putbacks = new Putbacks(this); this.post = new Post(this); this.tactics = new Tactics(this); this.halfcourt = new Halfcourt(this); this.coaching = new Coaching(this); this.matchups = new Matchups(this); this.zone = new Zone(this); this.plays = new Plays(this); this.jumpBall = new JumpBall(this); this.goaltending = new Goaltending(this); this.lane = new Lane(this); this.misconduct = new Misconduct(this); this.heat = new Heat(this); this.turnovers = new Turnovers(this); this.scramble = new Scramble(this); this.sprawl = new Sprawl(this);
    this.p = []; this.bench.starters.forEach((l, team) => l.forEach((pl, role) => { const p = new Player(this.p.length, team, role, pl, lib, this.rnd); p.st = this.bench.line(pl); this.p.push(p); })); this.me = null; this.find(); this.unseen = false;
    this.lane.clear(); this.ctrl = this.p[0]; this.plain(); this.acting = new Acting(this); if (this.o.solo) this.practice.start(this.o.who || 0); else this.tipoff();
  }
  // five rolls added up: a bell curve round 0
  gs() { let u = 0; for (let i = 0; i < 5; i++) u += this.rnd(); return (u - 2.5) * 1.55; }
  emit(n, d = {}) { this.ev.push({ n, ...d }); }
  say(txt, k = '') { this.msg = { txt, k, t: 0 }; }
  // --------------------------------------------------------------- who and where
  mine(p) { return !!p && p === this.his; }
  // the man the user plays: whoever has the ball or was chosen, or always the same one, and then nobody while that one sits
  get his() { return this.o.lock ? this.me : this.o.user ? this.ctrl : null; }
  // the man the camera and the HUD go by
  get ctrl() { return this.me || this.now; }
  set ctrl(p) { this.now = p; }
  // me: the locked man, while he is on the floor
  find() { this.me = this.o.lock && this.p.find(p => p.key === this.o.lock) || null; }
  team(t) { return this.p.slice(t * 5, t * 5 + 5); }
  dir(t) { return this.o.solo ? this.practice.end || 1 : t ? -1 : 1; }
  hoop(t) { return this.dir(t) * CT.HZ; }
  out(p, t = p.team) { return (this.hoop(t) - p.z) * this.dir(t); }               // metres in front of the hoop this team attacks
  dh(p, t = p.team) { return hyp(p.x, this.hoop(t) - p.z); }
  is3(x, z, t) { const o = (this.hoop(t) - z) * this.dir(t); return o < 2.75 ? Math.abs(x) > 6.69 : hyp(x, o) > 7.22; }
  // mm: for each team, which opposing position each man guards
  guard(h) { const t = 1 - h.team; return this.p[t * 5 + this.mm[t].indexOf(h.role)]; }
  man(p) { return this.p[(1 - p.team) * 5 + this.mm[p.team][p.role]]; }
  // everybody back to the man the coach gave him, after any switches
  plain() { this.mm = [0, 1].map(t => this.matchups.order(t)); this.picks.clear(); }
  // --------------------------------------------------------------- possession
  // live or about to be: players may move. Phases are tip (jump ball), live, made (just scored), inb (throw-in), dead, ft (free throws) and end.
  get playing() { return this.phase === 'live' || this.phase === 'made' || this.phase === 'inb'; }
  tipoff() { if (this.o.tip) { this.jumpBall.start(); return; } this.first = this.rnd() < .5 || this.o.user ? 0 : 1; this.setup(this.first, 'top'); }
  setup(t, where) { // place everyone for a fresh possession
    this.plain(); const d = this.dir(t); this.inbounds.cur = null; for (const p of this.p) { p.halt(); const [sx, so] = SPOTS[p.role]; if (p.team === t) { p.x = sx * d; p.z = d * (CT.HZ - so) - (where === 'top' ? d * 2.2 * (p.role === 0) : 0); } }
    for (const p of this.p) { if (p.team !== t) { const m = this.man(p); p.x = m.x * .72; p.z = mix(m.z, this.hoop(t), .28); } p.yaw = Math.atan2(-p.x, this.hoop(t) - p.z); if (p.team !== t) p.yaw += Math.PI; }
    this.give(this.p[t * 5], 'hold'); this.sc = 24; this.phase = 'live'; this.poss = t; this.ball.shot = null;
  }
  give(p, m = 'hold') {
    if (this.phase === 'live' && p.team !== this.poss && this.coaching.bot(p.team) && !this.o.solo) this.officials.newControl = p;
    this.scramble.taken(p); this.turnovers.to(p.team); this.turnovers.has(p); const b = this.ball, old = this.poss; if (b.own !== p || b.st !== 'hold') { const c = Math.cos(p.yaw), s = Math.sin(p.yaw), dx = b.x - p.x, dz = b.z - p.z; p.A.bp = [clamp(c * dx - s * dz, -.4, .4), clamp(b.y / p.s, .5, 1.9), clamp(s * dx + c * dz, .1, .5)]; } // if he has it already it stays where it is in his hands, even when he has just been moved to the line
    if (b.own !== p) { this.officials.catch(p, b); p.used = false; p.fakes = 0; } b.last = p.team; if (this.phase === 'inb' && this.inbounds.cur && p !== this.inbounds.cur.p) this.playOn(); b.st = m; b.own = p; b.t = 0; b.w = 0; b.roll = null; b.vx = b.vy = b.vz = 0; b.pass = b.blocked = b.steal = null; b.slapped = false; p.drp = 0; p.side = p.sd = p.pl.left ? 1 : -1; p.holdT = 0; p.pr = null; p.think = .25 + this.rnd() * .2;
    if (old !== p.team) { this.plain(); this.poss = p.team; this.offense.turn(p.team); this.sc = 24; this.p.forEach(q => { q.cut = null; }); this.defense.noSteal = 1.1; this.passing.last = null; } if (p.team === 0 && !(this.o.user && this.phase === 'made')) this.ctrl = p; this.ctrl.cool = 0;
  }
  playOn() { this.runningInbound = false; this.phase = 'live'; this.inbounds.cur = null; } // the throw-in is over
  made(t) { this.runningInbound = !this.ball.shot?.ft && this.toGo > (this.per < this.quarters ? 60 : 120); this.phase = 'made'; this.pt = 0; this.poss = 1 - t; this.offense.turn(1 - t); this.sc = 24; } // team t scored
  // --------------------------------------------------------------- stoppages
  // a pass on its way is dropped: nobody catches it or picks it off after the whistle. A man on the floor gets up by himself
  stop(txt, sec) { this.runningInbound = false; this.officials.review = null; const b = this.ball, o = b.own; b.blocked = null; this.turnovers.clear(); this.say(txt, 'warn'); this.phase = 'dead'; this.pt = sec; this.inbounds.cur = null; this.controls.clear(); this.scramble.clear(); if (o) { if (!this.scramble.diving(o)) o.act = null; if (b.st !== 'free') b.st = 'hold'; } else if (b.st === 'pass' || b.st === 'ref') { b.st = 'free'; b.pass = null; b.t = 0; } }
  // the whistle: team t throws in from the place nearest `at`
  dead(txt, t, at, sc) { this.turnovers.to(t); const l = at || this.ball; this.next = { t, s: this.inbounds.spot(l.x, l.z), sc: sc ?? (t === this.poss && !at ? this.officials.resetClock(t, l.z) : 24) }; this.stop(txt, 1.5); this.emit('whistle'); }
  // --------------------------------------------------------------- quarters
  // clock is what is left of the whole game. toGo is what is left of this quarter, or of overtime, and goes on the scoreboard
  get quarters() { return this.o.len > 60 ? 4 : 2; } // a one-minute game has two halves
  get after() { return this.per < this.quarters ? this.o.len * (1 - this.per / this.quarters) : 0; } // time in the quarters still to come
  get toGo() { return this.clock - this.after; }
  // how much of the game has gone by, as a share of regulation: from 0 to 1, and beyond that in overtime, when the clock starts again
  get gone() { return 1 - (this.clock - Math.max(0, this.per - this.quarters) * this.extra) / this.o.len; }
  get extra() { return Math.max(60, this.o.len * 5 / 48); } // how long overtime lasts: five minutes of a full game, less of a short one, but never under a minute
  // time is up and the last shot has come down. s: that shot, if it went in
  finish(s) {
    if (this.over || this.fouls.pending || this.next && this.next.ft) return; this.turnovers.clear(); if (this.per < this.quarters) { this.quarterEnd(s); return; }
    if (this.score[0] === this.score[1]) { this.log.end(); this.per++; this.clock = this.extra; this.fouls.late = [0, 0]; this.coaching.overtime(); this.dead(tr('Overtime'), this.rnd() < .5 ? 0 : 1, { x: 7, z: 0 }); if (this.o.tip) this.next.tip = true; return; }
    this.over = true; this.phase = 'end'; this.log.end(); const w = this.score[0] > this.score[1] ? 0 : 1; this.acting.celebrate(w); this.emit('end', { win: w });
  }
  // whoever had the ball first starts the last quarter too; the other team starts the ones between
  quarterEnd(s) {
    this.log.end(); const k = ++this.per, half = k === this.quarters / 2 + 1;
    this.dead(half ? tr('Halftime') : tr('End of the {nth} quarter', { nth: nth(k - 1), n: k - 1 }), k === 4 ? this.first : 1 - this.first, { x: 7, z: 0 }); this.pt = 2.4; this.brk = true; this.bench.recover(half); this.heat.cool(); if (s) this.say(tr('{name} beats the buzzer', { name: s.by.name }), 'big');
  }
  // --------------------------------------------------------------- one 1/60 s step
  step(dt) {
    this.t += dt; this.dt = dt; const live = this.playing; this.defense.noSteal = Math.max(0, this.defense.noSteal - dt); if (this.msg && (this.msg.t += dt) > SHOWN[this.msg.k === 'warn' ? 1 : 0]) this.msg = null; this.controls.fadeMeter(dt);
    if (this.o.solo) this.practice.step(dt); else if (live && !this.over) this.runClocks(dt);
    if (this.phase === 'dead' && (this.pt -= dt) <= 0 && this.next) this.resume(); if (this.phase === 'made' && (this.pt += dt) > (this.ai.gone ? LOST : 5)) { this.inbounds.setup(this.poss, this.inbounds.spot(2.3, this.hoop(1 - this.poss) * 1.1), 24); this.emit('cut'); } // nobody could get to the ball
    this.bench.rest(dt); if (this.phase === 'ft') this.freeThrows.step(dt); if (this.fouls.pending) this.fouls.settle();
    this.controls.step(); if (this.phase === 'tip') this.jumpBall.step(dt); this.post.step(dt); this.officials.step(dt); this.zone.step(); this.plays.step(dt); this.scramble.step(dt); for (const p of this.p) if (!p.off) this.movement.step(p, dt); this.contact.separate(); this.picks.step(dt); this.hoops.step(dt); this.flight.step(dt); this.heat.step(dt); this.log.step(); this.putbacks.step(); if (this.phase === 'inb' && this.ball.st === 'free') this.playOn(); this.halfcourt.step(dt); this.lane.step(dt); this.coaching.step(); this.misconduct.step(); this.poseAll(dt); this.controls.showMeter();
  }
  runClocks(dt) {
    // A shooting foul stops time at the whistle, even while the shot is still in flight.
    if (this.fouls.pending) return;
    const b = this.ball, was = this.toGo;
    this.officials.beforeTick = Math.min(was, this.sc);
    // Keep time in flight in case an apparent shot misses the ring completely.
    if (b.shot && !b.shot.hit && !b.shot.ft && !b.shot.scored && this.phase === 'live') {
      b.shot.elapsed = (b.shot.elapsed || 0) + dt;
      if (b.shot.done) {
        this.sc = Math.max(0, this.sc - b.shot.elapsed);
        b.shot.elapsed = 0;
        if (!this.sc && was > 0) { this.officials.expired(); return; }
      }
    }
    if (this.runningInbound && (this.phase === 'made' || this.phase === 'inb') || this.phase === 'live' && !b.shot?.ft) { const c = this.clock; this.clock = Math.max(this.after, c - dt); this.bench.tick(c - this.clock); } if (was > 0 && this.toGo <= 0) this.emit('buzzer');
    if ((b.own || b.st === 'pass' || b.st === 'free' && !b.shot && !this.scramble.tie) && this.phase === 'live') { const s = this.sc; this.sc = Math.max(0, this.sc - dt); if (s > 5 && this.sc <= 5) this.emit('tick'); if (this.sc <= 0 && b.st !== 'act' && this.toGo > 0) { this.log.write(this.poss, tr('Shot clock violation')); this.dead(tr('Shot clock violation'), 1 - this.poss); this.emit('horn'); } }
    if (this.toGo <= 0 && !(b.shot && b.st === 'free' && b.t < 3 && b.y > .3 && !b.shot.done) && b.st !== 'act') this.finish();
  }
  // the stoppage is over: free throws, or substitutions and a throw-in
  resume() { this.officials.review = null; const n = this.next; this.next = null; this.coaching.resume(); if (n.ft) { this.bench.carryOut(n.ft.p); this.bench.helpOff(); this.freeThrows.setup(n.ft); } else if (this.toGo <= 0) { this.finish(); return; } else { this.bench.rotate(this.brk, n.tip && n.tip.men); this.brk = false; if (n.tip) this.jumpBall.start(n.tip.men && n.tip); else this.inbounds.setup(n.t, n.s, n.sc); } this.emit('cut'); }
  poseAll(dt) { this.ball.drawn = null; this.holds.prepare(dt); this.holds.duels.prepare(dt); if (!this.unseen) prepareRimContact(this, dt); for (const p of this.p) if (!p.off) this.posing.step(p, dt); this.arms.clearBlocks(); this.flight.brush(dt); this.flight.aside(this.ball); const { x, y, z, drawn } = this.ball, at = drawn || [x, y, z]; for (const p of this.p) p.rig.ball = !p.off && hyp(at[0] - p.x, at[2] - p.z) < 1.5 ? at : null; }
  // nobody plays: everyone stands where he was put, breathing, and the ball stays with whoever holds it
  idle(dt) { this.t += dt; this.dt = dt; for (const p of this.p) if (!p.off) { if (p.team === 0 && !(p.A.g && p.A.g.set)) this.acting.still(p); p.vx = p.vz = 0; } this.flight.step(dt); this.poseAll(dt); this.ev.length = 0; }
}
