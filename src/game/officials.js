// Whistles that depend on the sequence of touches, contacts and restarts.
import { CT, LANE } from './court.js';
import { tr } from '../i18n.js';

const distance = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
export class Officials {
  constructor(G) {
    this.G = G;
    this.delays = [0, 0];
    this.challenges = [1, 1];
    this.review = null;
    this.canAdvance = true;
    this.pivot = null;
  }
  catch(p, b) {
    this.pivot = null;
    this.canAdvance = b.st !== 'pass' || p.team !== this.G.poss;
    if (this.G.phase !== 'live') this.transition = null;
    else if (p.team !== this.G.poss) this.transition = this.G.t;
  }
  expired() {
    const G = this.G, text = tr('Shot clock violation');
    G.log.write(G.poss, text); G.dead(text, 1 - G.poss); G.emit('horn');
  }
  // The release can fall between the last two 60 Hz samples. Interpolate
  // through the frame in which the wrist reached the release key.
  late(a) {
    const G = this.G, left = Math.min(G.toGo, G.sc);
    if (G.o.solo || left > .3) return false;
    this.automatic();
    if (left > 0) return false;
    const overrun = (a.t - a.rel) / (a.rate || 1);
    return !(this.beforeTick > 0 && overrun >= 0 && overrun < G.dt && G.dt - overrun < this.beforeTick - 1e-9);
  }
  resetClock(t, z) { return z * this.G.dir(t) < 0 ? 24 : Math.max(14, this.G.sc); }
  violation(p, text) {
    const G = this.G;
    G.turnovers.has(p);
    G.log.write(p.team, text);
    G.dead(text, 1 - p.team, p);
  }
  step(dt) {
    const G = this.G, b = G.ball, p = b.own;
    if (G.o.solo || G.fouls.pending) return;
    if (G.phase !== 'live' || !p) { this.pivot = null; return; }
    if (this.newControl === p && !G.coaching.refusal(p.team) && G.coaching.wants(p.team)) {
      G.coaching.timeout(p.team);
      this.newControl = null;
      return;
    }
    this.newControl = null;
    if (b.st === 'drib' || b.st === 'pact') this.canAdvance = false;
    if (p.post) {
      const backing = b.st === 'drib' && G.out(p) <= LANE.o;
      p.post.count = backing ? (p.post.count || 0) + dt : 0;
      if (p.post.count >= 5) return this.violation(p, tr('Five seconds back to the basket'));
    }
    if (!p.used || p.act) { this.pivot = null; return; }
    if (b.st === 'drib') return this.violation(p, tr('Double dribble'));
    // Allow the body to turn about the planted foot. A sprint commits to a step.
    const i = G.controls.stick;
    if (!this.pivot) this.pivot = { x: p.x, z: p.z, run: 0 };
    this.pivot.run = G.mine(p) && i.sprint && Math.hypot(i.x, i.z) > .6 ? this.pivot.run + dt : 0;
    if (distance(p, this.pivot) > .85 || this.pivot.run > .3) this.violation(p, tr('Traveling'));
  }
  move(p) {
    const G = this.G;
    if (G.o.solo || G.phase !== 'live' || p.act) return false;
    if (p.used) this.violation(p, tr('Double dribble'));
    // Forcing another change while the hesitation has the ball resting in hand.
    else if (p.hs && p.hs.t > .45 * p.hs.d && p.hs.t < .8 * p.hs.d) this.violation(p, tr('Carrying'));
    else return false;
    return true;
  }
  // Sprint + reach commits to contact away from a normal steal attempt.
  reach(p) {
    const G = this.G, b = G.ball, t = 1 - p.team;
    if (G.o.solo || !G.controls.stick.sprint || G.fouls.pending) return false;
    if (G.phase === 'made' && G.poss === t && distance(p, b) < 1.2) {
      const text = tr('Delay of game');
      if (++this.delays[p.team] > 1) G.misconduct.technical(p, text, false);
      else { G.log.write(p.team, text); G.dead(text, t, { x: 2.3, z: G.hoop(p.team) * 1.1 }); }
      return true;
    }
    if (G.phase !== 'live' && G.phase !== 'inb') return false;
    if (b.st === 'pass' && distance(p, b) < .85 && b.y < 1.9) {
      const text = b.y < .65 ? tr('Kicked ball') : tr('Punching the ball');
      G.log.write(p.team, text);
      G.dead(text, t, b, t === G.poss ? this.resetClock(t, b.z) : 24);
      return true;
    }
    if (G.poss !== t || !b.own || b.st === 'act') return false;
    const h = G.team(t).find(q => q !== b.own && distance(p, q) < .8);
    if (!h && (distance(p, b.own) > 1 || G.phase === 'inb')) return false;
    G.fouls.reachIn(p, h || b.own, false, true);
    return true;
  }
  collision(a, c, nx, nz) {
    const G = this.G, h = G.ball.own;
    if (!h || G.phase !== 'live' || G.fouls.pending || a.team === c.team || a.bt > 0 || c.bt > 0) return false;
    const p = a.team === h.team ? a : c, e = p === a ? c : a;
    const speed = q => (q.vx * nx + q.vz * nz) * (q === a ? 1 : -1);
    const P = G.picks.cur;
    // Running to the spot is legal. A screener must actually displace the
    // on-ball defender or move through him after taking a screening stance.
    const moving = p !== h && G.picks.stands(p) && speed(p) > 1.6 && speed(e) > -.2;
    const blind = P?.by === p && P.st === 'go' && G.guard(h) === e && speed(p) > 4.2 && e.set > .2;
    if (moving || blind) {
      G.fouls.personal(p);
      G.log.foul(p, e, false, false);
      this.violation(p, tr('Illegal screen'));
      this.offer(p.team, false);
    } else if (p !== h && p.want?.sprint && e.rt > 0 && speed(p) > 4.5 && speed(e) > 4.5) {
      for (const q of [p, e]) { G.fouls.personal(q); G.log.foul(q, q === p ? e : p, false, false); }
      G.log.write(null, tr('Double foul'));
      G.dead(tr('Double foul'), h.team, h, G.sc);
    } else if (p === h && !p.act && !e.act && e.set > .25 && speed(p) > .5 && speed(p) < 1.3 && e.rt > 0 && e.rhit) {
      G.falls.start(e, e.x - p.x, e.z - p.z);
      G.misconduct.technical(e, tr('Flopping'), false);
    } else return false;
    return true;
  }
  special(e, h, loose, intentional) {
    const G = this.G, b = G.ball, t = h.team, d = G.dir(t), M = G.misconduct;
    const closing = G.per >= G.quarters && G.toGo <= 120;
    const away = intentional && h !== b.own && (closing || G.phase === 'inb');
    const fast = this.transition != null && !loose && b.own === h && G.t - this.transition < 5 && h.vz * d > 1.5 && !h.post;
    const clear = fast && b.z * d < CT.HZ - 1.83 && G.team(e.team).every(q => q.z * d <= h.z * d);
    const take = fast && intentional && !closing;
    const grade = !intentional && distance(e, h) < .85 && Math.hypot(e.vx - h.vx, e.vz - h.vz) > 6 ? M.grade(e, h, { name: 'collision' }) : 0;
    if (!grade && !away && !clear && !take) return false;
    const text = grade ? M.flagrant(e, grade) : clear ? tr('Clear path foul') : away ? tr('Away from the play foul') : tr('Transition take foul');
    const two = grade || clear;
    const shooter = two ? h : G.team(t).reduce((a, q) => a.a.ft >= q.a.ft ? a : q);
    if (!grade) G.log.write(e.team, text);
    if (grade || clear) this.automatic();
    G.fouls.toLine(shooter, two ? 2 : 1, text, two ? M.keep(t, h.x, G.sc) : { t, s: G.inbounds.spot(b.x, b.z), sc: this.resetClock(t, b.z) });
    G.emit('whistle');
    return true;
  }
  excess(t) {
    const G = this.G, e = G.team(t)[0];
    G.misconduct.technical(e, tr('Excess timeout'), false);
    let n = G.next.ft;
    while (n.then?.ft) n = n.then.ft;
    n.then = { t: 1 - t, s: G.inbounds.spot(G.ball.x, G.ball.z), sc: 24 };
  }
  // A review belongs only to the current whistle. Keep the evidence from contact,
  // before a loose ball moves or the bench replaces a disqualified player.
  snapshot(e) {
    const G = this.G, f = G.fouls;
    return { team: f.team.slice(), late: f.late.slice(), period: f.period, pf: e.st.pf, out: G.bench.out.has(e.key), log: G.log.list.length };
  }
  undoFoul(e, before) {
    const G = this.G, { team, late, period, pf, out, log } = before;
    Object.assign(G.fouls, { team, late, period });
    e.st.pf = pf;
    if (!out) G.bench.out.delete(e.key);
    const index = G.log.list.findIndex((item, i) => i >= log && item.kind === 'foul' && item.by === e.name);
    if (index !== -1) G.log.list.splice(index, 1);
  }
  shotReview({ e, p, shot, before, vertical, sc }) {
    const G = this.G;
    this.offer(e.team, vertical, () => {
      this.undoFoul(e, before);
      shot.fouled = false;
      if (shot.scored) {
        G.next = { t: e.team, s: G.inbounds.spot(2.3, G.hoop(p.team) * 1.1), sc: 24 };
      } else {
        // The foul had removed the attempt from the chart. Restore it and
        // restart with a jump since neither side controlled the rebound.
        const mark = shot.mark;
        p.st.fga++;
        if (shot.pts === 3) p.st.tpa++;
        if (mark) G.chart.list.push(mark);
        G.log.open = shot; G.log.missed();
        G.next = { t: p.team, tip: true, sc: shot.hit ? 14 : sc };
      }
    }, e);
  }
  foulReview(e, h, before) {
    const G = this.G;
    this.offer(e.team, distance(e, h) > .95 && distance(e, G.ball) < .45, () => {
      this.undoFoul(e, before);
      G.next = { t: h.team, s: G.inbounds.spot(h.x, h.z), sc: G.sc };
    }, e);
  }
  offer(t, wrong, correct, subject = null) {
    const G = this.G;
    if (G.phase !== 'dead' || G.brk || !this.challenges[t] || !G.coaching.left[t]) return;
    const p = subject || G.ball.shot?.by || G.ball.own || G.team(t).reduce((a, q) => distance(a, G.ball) <= distance(q, G.ball) ? a : q);
    this.review = { t, wrong, correct, clip: { by: p.id, x: p.x, z: p.z, at: G.t } };
    if (!G.coaching.bot(t)) G.pt = Math.max(G.pt, 2.6);
    else if (wrong) this.challenge(t);
  }
  challenge(t) {
    const G = this.G, r = this.review;
    if (!r || r.t !== t || !G.coaching.left[t] || G.phase !== 'dead') return false;
    this.review = null;
    if (!G.coaching.bot(t)) G.emit('review', r.clip);
    const second = this.challenges[t] === 2;
    this.challenges[t] = r.wrong && !second ? 2 : 0;
    if (r.wrong) { G.misconduct.gripe = null; r.correct(); }
    if (!r.wrong || second) {
      if (G.coaching.now != null) G.coaching.left[t]--;
      else G.coaching.timeout(t, true);
    }
    const text = r.wrong ? tr('Challenge successful') : tr('Call confirmed');
    G.log.write(t, text); G.say(text, 'warn'); G.pt = Math.max(G.pt, 2);
    return true;
  }
  automatic() {
    this.G.log.write(null, tr('Official review'), { aside: true });
    const G = this.G, p = G.ball.shot?.by || G.ball.own;
    G.emit('review', p ? { by: p.id, x: p.x, z: p.z, at: G.t } : {});
  }
}
