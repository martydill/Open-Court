// The bench's part in a game: timeouts, how the five are told to play, and the play drawn up for one man.
import { clamp } from '../math.js';
import { CT } from './court.js';
import { STYLE } from './league.js';
import { SHOOTS } from './matchups.js';
import { clubWords, tr } from '../i18n.js';
export const REST = 4; // seconds a timeout lasts
const PACE = { push: .9, slow: -.9 }, GUARD = { press: 1, paint: 0 }; // what a call does to the style of the team: its tempo, and its pressure on the ball
const RUN = 8; // points without an answer that make a coach stop the game
export class Coaching {
  // left: timeouts, for each team. now: the team whose timeout it is, or null. runs: points in a row. trap: who is doubling whom. begun, screened: how far a play has got.
  // calls, for each team: pace is push, slow or ''; guard is press, paint, star, zone or ''; on is the key of the man to double; play is the key of the man the next play is for, set the play from the playbook, or '', and inb the one for the next throw-in in front of the basket. shape is which zone they play, see zone.js
  constructor(G) { this.G = G; const n = G.o.solo || G.o.len > 1e6 ? 0 : clamp(Math.round(G.o.len / 90), 1, 7); this.left = [n, n]; this.mandatory = n === 7; this.called = []; this.now = null; this.runs = [0, 0]; this.seen = [0, 0]; this.trap = null; this.begun = [false, false]; this.screened = [false, false]; this.per = 1; this.calls = [0, 1].map(() => ({ pace: '', guard: '', on: null, play: null, set: '', inb: '', shape: '' })); }
  // the user speaks for team 0, unless he is only one of its players, and a computer coach for everybody else
  bot(t) { return !(this.G.o.user && !this.G.o.lock && t === 0); }
  // --------------------------------------------------------------- timeouts
  // why team t can't have one now, or '' if it can. Its own ball, or a dead one, but not between quarters
  refusal(t, ignoreLimit = false) {
    const { G } = this, b = G.ball, no = tr('You need the ball, or a stoppage'); if (G.o.solo || G.over || this.now != null || G.brk || G.next?.tip === true || G.fouls.pending || G.toGo <= 0) return tr('Not now'); if (!ignoreLimit && this.left[t] < 1) return tr('No timeouts left');
    if (G.phase === 'dead') return G.next ? '' : tr('Not now'); if (G.phase === 'made') return G.poss === t ? '' : no; if (G.phase === 'inb') return G.poss === t && b.own === G.inbounds.cur.p ? '' : no; return G.phase === 'live' && b.own && b.own.team === t && b.st !== 'act' ? '' : no;
  }
  // whoever has the ball puts it down for a referee to look after
  timeout(t, mandatory = false) {
    const { G } = this, b = G.ball, I = G.inbounds.cur; if (this.refusal(t, true)) return false;
    if (!this.left[t]) { G.officials.excess(t); return false; }
    this.called.push(t); this.left[t]--; this.now = t; this.runs = [0, 0];
    if (G.phase !== 'dead') G.next = { t, s: G.phase === 'made' ? G.inbounds.spot(2.3, G.hoop(1 - t) * 1.1) : I ? { k: I.k, x: I.x, z: I.z } : G.inbounds.spot(b.x, G.officials.newControl === b.own && b.own ? b.own.z : b.z), sc: G.phase === 'made' ? 24 : G.sc };
    if (!mandatory && G.next.t === t && !G.next.ft && !G.next.tip) {
      const original = G.next.s, forward = this.advance(t, original);
      if (forward !== original) {
        this.spots = { original, forward };
        G.next.s = forward;
      }
    }
    G.log.write(t, tr('{team} timeout', clubWords(G.T[t]))); G.stop(tr('{team} timeout', clubWords(G.T[t])), REST); if (b.own) Object.assign(b, { own: null, st: 'free', shot: null, pass: null, t: 0, vx: 0, vy: 0, vz: 0 }); G.bench.recover(false); G.emit('whistle'); G.emit('timeout', { team: t }); return true;
  }
  // near the end of the game the ball moves up into the front court
  advance(t, s) { const { G } = this, d = G.dir(t), z = CT.Z - 8.5; return G.per >= G.quarters && G.toGo <= 120 && s.z * d < 0 && (G.phase !== 'live' || G.officials.canAdvance && G.ball.st === 'hold') ? { k: 'side', x: (s.x < 0 ? -1 : 1) * (CT.X + .6), z: d * z } : s; }
  // the user has heard enough
  skip() { const { G } = this; if (this.now != null) G.pt = Math.min(G.pt, .2); }
  // the stoppage is over
  resume() { this.now = null; this.spots = null; }
  // two for a long game's overtime, one for a short one's. What was left over is lost
  overtime() { const n = this.G.o.len < 600 ? 1 : 2; this.left = [n, n]; }
  // both teams gather in front of their benches. The hosts' is at the end with z above 0
  huddle(p) {
    const { G } = this, x = CT.X - 1.35, z = (p.team === (G.o.host || 0) ? 1 : -1) * 5.6, a = Math.PI * (.75 + p.role * .375); return G.ai.go(p, x + Math.sin(a) * .9, z + Math.cos(a) * .9, { slow: 1, stop: .12, sprint: Math.abs(p.z - z) > 5, face: [x + .6, z] });
  }
  // --------------------------------------------------------------- what they are told
  call(t, what) {
    const { G } = this, c = Object.assign(this.calls[t], what), style = STYLE[G.T[t].coach.style]; if (c.guard !== 'star') c.on = null; else if ('guard' in what) { const s = this.star(1 - t); c.on = s && s.key; } if ('play' in what || 'set' in what) this.begun[t] = this.screened[t] = false;
    if (c.guard !== 'zone' && 'guard' in what) G.mm[t] = G.matchups.order(t); const s = G.C[t] = style.slice(); s[0] = clamp(s[0] + (PACE[c.pace] || 0), -1.4, 1.4); if (c.guard === 'press') s[2] = GUARD.press; else if (c.guard === 'paint') s[2] = Math.min(s[2], GUARD.paint);
  }
  // the man of team t to worry about: whoever is scoring most of its points, or else the best one on the floor
  star(t) { const { G } = this, l = G.team(t), top = l.reduce((a, p) => p.st.pts > a.st.pts ? p : a); return top.st.pts >= 6 && top.st.pts >= G.score[t] * .4 ? top : l.reduce((a, p) => p.pl.ovr > a.pl.ovr ? p : a); }
  // pushing, they settle for less and go at the first gap; see also Tactics.plan, where slowing down is
  pushing(t) { return this.calls[t].pace === 'push'; }
  // protecting the paint: who stays by the basket while h has the ball. Whoever's own man is the poorest shooter, leaving out their center, who is there already
  keeper(h) { const { G } = this, t = 1 - h.team; return this.calls[t].guard !== 'paint' ? null : G.team(t).filter(p => G.man(p) !== h && G.man(p).role !== 4 && !G.mine(p)).reduce((a, p) => !a || this.shoots(G.man(p)) < this.shoots(G.man(a)) ? p : a, null); }
  // how much it matters to stay with him: his three-point shooting, and what was said about him
  shoots(q) { return q.a.three + 40 * this.G.matchups.on(q); }
  // --------------------------------------------------------------- a play for one man
  // him, while his team has the ball and the play is still on. A play from the book gets him the ball in its own way
  target(t) { return this.G.poss === t && !this.G.plays.on(t) ? this.named(t) : null; }
  named(t) { const k = this.calls[t].play; return k && this.G.team(t).find(q => q.key === k) || null; }
  // it is good for one trip: until they shoot or lose the ball
  runPlays() {
    const { G } = this, { shot } = G.ball; for (const t of [0, 1]) { const c = this.calls[t]; if (!c.play && !c.set) continue; if (G.phase === 'live' && G.poss === t && !(shot && !shot.done)) { this.begun[t] = true; this.screenFor(t); } else if (this.begun[t] && (G.poss !== t || shot && shot.team === t)) this.call(t, { play: null, set: '' }); }
  }
  // once he has the ball in front of the defense, somebody comes to screen for him
  screenFor(t) {
    const { G } = this, b = G.ball, p = this.target(t);
    if (!p || this.screened[t] || b.own !== p || b.st !== 'drib' || b.t < .4 || p.act || G.picks.cur || G.dh(p) < 5.8 || G.dh(p) > 10.2) return;
    // A play for the star can still be on when the team starts running out the clock.
    const { keep, wait } = G.tactics.plan(t);
    if (this.bot(t) && (keep || wait && G.tactics.left > wait)) return;
    this.screened[t] = G.picks.call(p);
  }
  // --------------------------------------------------------------- doubling
  // the man who leaves his own to help guard h. The nearest, unless his man is a shooter, and he stays with it until h gives the ball up
  doubler(h) {
    const { G } = this, t = 1 - h.team, c = this.calls[t]; if (c.guard !== 'star' || c.on !== h.key || G.ball.own !== h || G.out(h) > 9.5) { if (this.trap && this.trap.h.team === h.team) this.trap = null; return null; } if (this.trap && this.trap.h === h) return this.trap.by;
    const cost = p => { const m = G.man(p); return Math.hypot(p.x - h.x, p.z - h.z) + Math.max(0, this.shoots(m) - 60) * .06; }, by = G.team(t).filter(p => p !== G.guard(h) && !G.mine(p) && !p.off).sort((a, b) => cost(a) - cost(b))[0]; this.trap = { h, by }; return by;
  }
  // --------------------------------------------------------------- the computer's coach
  // after a run against them, or to set up the last shot. He keeps one back for that
  wants(t) {
    const { G } = this, b = G.ball, lead = G.tactics.lead(t), end = G.per >= G.quarters && G.tactics.late, settled = G.phase === 'dead' ? G.pt < .8 : G.phase === 'made' ? G.pt > 1 : b.own && b.own.holdT > .3; if (!settled && !(end && G.phase === 'live' && G.officials.canAdvance && b.st === 'hold')) return false;
    if (end) {
      // A team gaining control must ask before the first pass or dribble.
      if (G.phase === 'live' && G.officials.canAdvance && b.st === 'hold' && b.own?.z * G.dir(t) < 0 && lead <= 0 && lead >= -3 && G.clock <= 24) return true;
      const back = G.phase === 'dead' ? G.next.t === t && !G.next.ft && G.next.s.z * G.dir(t) < 0 : b.z * G.dir(t) < 0; return back && lead <= 0 && lead >= -3 * (1 + G.clock / 6) && G.clock <= 24 && G.clock > 1; } return this.runs[1 - t] >= RUN && this.left[t] > (G.o.len > 60 ? 1 : 0);
  }
  // at a break he looks at the score, at who is hurting them, and at whether they can shoot
  adjust(t) {
    const { G } = this, lead = G.tactics.lead(t), last = G.per >= G.quarters, s = this.star(1 - t), hot = G.o.diff !== 'Rookie' && s.st.pts >= 8 && s.st.pts >= G.score[1 - t] * .4;
    const zone = G.o.diff !== 'Rookie' && !(last && lead < -5), snipe = hot && s.a.three >= SHOOTS, go = zone && (snipe ? G.zone.alone(t, s) : G.zone.suits(t)); this.call(t, { shape: go ? G.zone.pick(t, snipe ? s : null) : '', pace: last && lead > 5 ? 'slow' : last && lead < -5 ? 'push' : '', guard: go ? 'zone' : hot ? 'star' : last && lead < -5 ? 'press' : '' }); if (G.o.diff !== 'Rookie') G.matchups.plan(t, hot ? s : null); if (last && G.tactics.late) this.call(t, { play: this.star(t).key });
  }
  // Two mandatory breaks per regulation period. Voluntary timeouts count first.
  limits() {
    const { G, called } = this;
    if (G.per > G.quarters) return;
    const quarter = G.o.len / G.quarters;
    if (G.per === G.quarters) {
      const cap = G.toGo <= quarter / 4 && (called.length >= 2 || !this.mandatory) ? 2 : 4;
      for (const t of [0, 1]) this.left[t] = Math.min(this.left[t], cap);
    }
    if (!this.mandatory || called.length >= 2 || G.phase !== 'dead' || G.brk || this.now != null || !G.next || G.next.tip) return;
    const due = quarter * (called.length ? 179 : 419) / 720;
    const t = called.length ? 1 - called[0] : G.o.host ?? 0;
    if (G.toGo <= due && this.left[t]) {
      const review = G.officials.review;
      this.timeout(t, true);
      G.officials.review = review;
    }
  }
  // --------------------------------------------------------------- every step
  step() {
    const { G } = this; if (G.o.solo) return; const s = G.score; for (const t of [0, 1]) if (s[t] !== this.seen[t]) { this.runs[t] += s[t] - this.seen[t]; this.runs[1 - t] = 0; this.seen[t] = s[t]; } if (G.per !== this.per) { this.per = G.per; this.called = []; this.runs = [0, 0]; for (const t of [0, 1]) if (this.bot(t)) this.adjust(t); }
    this.limits(); this.runPlays(); for (const t of [0, 1]) if (this.bot(t) && !this.refusal(t) && this.wants(t) && this.timeout(t)) this.adjust(t);
  }
}
