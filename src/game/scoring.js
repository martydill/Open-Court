// What happens when the ball goes through.
import { DUNKS } from '../animation/dunks.js';
import { MOVES } from '../animation/moves.js';
import { tr } from '../i18n.js';
export class Scoring {
  constructor(G) { this.G = G; }
  // sg: which hoop, 1 or -1
  basket(sg) {
    const G = this.G, b = G.ball, t = sg > 0 ? 0 : 1, s = b.shot; if (s && s.scored) return; b.net = .16; G.hoops.swish(t, G.t, b); if (G.phase === 'dead') return; if (s && s.late) { s.done = true; G.finish(); return; }
    if (G.o.solo) { if (s) { s.scored = s.done = true; G.emit('score', { team: t, pts: s.pts, by: G.practice.man.id, dunk: s.dunk, d: s.d }); } return; }
    let team = t; if (s && s.ft) { team = s.team; this.freeThrow(s); if (G.phase === 'ft') return; } else if (s && s.team === t) this.fieldGoal(t, s); else { G.score[t] += 2; G.log.fluke(t); G.emit('score', { team: t, pts: 2, by: null }); }
    if (G.toGo <= 0) { G.finish(s && s.team === t && !s.ft ? s : null); return; } G.made(team); if (!(s && s.ft)) G.p.forEach(q => { q.cut = null; });
  }
  freeThrow(s) { const G = this.G, q = s.line || s.by.st; s.scored = s.done = true; G.score[s.team]++; q.pts++; q.ftm++; G.log.made(s); G.emit('score', { team: s.team, pts: 1, by: s.by.id, ft: true, d: s.d }); }
  // given: it counts because of goaltending, and never went through
  fieldGoal(t, s, given = false) {
    const G = this.G, b = G.ball, p = s.by, q = s.line || p.st, l = G.passing.last, helped = l && l.to === p && G.t - l.t < 5.5; s.scored = s.done = true; s.given = given; G.score[t] += s.pts; q.pts += s.pts; q.fgm++; if (s.pts === 3) q.tpm++; if (s.mark) s.mark.made = true; if (helped) l.from.st.ast++; G.log.made(s, helped ? l.from : null);
    G.emit('score', { team: t, pts: s.pts, by: p.id, dunk: s.dunk, d: s.d, clean: G.t - b.rimT > .5, assist: helped ? l.from.id : null, given, beat: G.toGo <= 0 }); G.say(this.call(s, p.name), 'big'); if (s.dunk && p.act) { b.vx += p.act.ux * 2.4 + (G.rnd() - .5) * 3; b.vz += p.act.uz * 2.4; } this.react(s, p); G.antics.scored(p, s);
  }
  // what the announcer says
  call(s, name) { const m = MOVES[s.kind] || {}; if (s.dunk) return DUNKS[s.style].say(name, s.from && s.from.name); if (s.pts === 3) return m.three ? m.three(name) : tr('{name} for three', { name }); return m.say ? m.say(name) : tr('{name} scores', { name }); }
  // the scorer celebrates, his teammates clap, his man hangs his head
  react(s, p) {
    const G = this.G, X = G.acting, R = () => X.r(), df = G.guard(p); if (s.dunk || s.pts === 3 || R() < .4) X.react(p, X.pick(s.dunk ? [['pump', 3], ['arms', 2]] : [['clap', 2], ['pump', 2], ['arms', 1]], p.A.last), s.dunk ? .5 : .25, 1.7 + R() * .8);
    for (const q of G.team(p.team)) if (q !== p && R() < .34) X.react(q, R() < .6 ? 'clap' : 'clap2', .3 + R() * .6, 1.6 + R(), p); if (R() < .5) X.react(df, R() < .55 ? 'deny' : 'angry', .4, 1.8);
  }
}
