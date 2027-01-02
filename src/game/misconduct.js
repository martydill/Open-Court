// Flagrant and technical fouls, and who is sent off for them. The other side shoots, and play goes on from where it was.
import { clamp, hyp } from '../math.js';
import { CT, LANE } from './court.js';
import { rash } from './ratings.js';
import { tr } from '../i18n.js';
export const HANG = 1.4; // seconds on the rim before it is showing off
const HARD = 1.2; // metres a second between two men before a hit can be more than an ordinary foul
export class Misconduct {
  // techs, flagrants: how many each man has, by player key. gripe: who is about to say too much, and when
  constructor(G) { this.G = G; this.techs = {}; this.flagrants = {}; this.gripe = null; }
  // --------------------------------------------------------------- flagrant fouls
  // How bad was it when e hit p, who was shooting? 0 is an ordinary foul, 1 unnecessary, 2 too much altogether. Hard collisions away from the shot are graded too
  grade(e, p, a = p.act) {
    const { G } = this, x = p.x - e.x, z = p.z - e.z, d = hyp(x, z) || 1, v = ((e.vx - p.vx) * x + (e.vz - p.vz) * z) / d; if (!a || !['layup', 'collision', 'shot'].includes(a.name) || v < HARD) return 0;
    const hard = clamp((v - HARD) / 3, 0, 1), r = G.rnd(), k = (.02 + .25 * hard) * rash(e); return r < k * .15 * (1 + hard) ? 2 : r < k ? 1 : 0;
  }
  // it goes against him; returns what the referee says about it, up to the shots
  flagrant(e, grade) {
    const { G } = this, n = this.flagrants[e.key] = (this.flagrants[e.key] || 0) + 1, off = grade > 1 || n > 1; G.log.write(e.team, tr('Flagrant foul on {name}', { name: e.name })); G.emit('flagrant', { i: e.id }); if (off) this.eject(e); return off ? tr('Flagrant foul, {name} is ejected', { name: e.name }) : tr('Flagrant foul on {name}', { name: e.name });
  }
  // the side that was hit keeps the ball, and throws it in level with the free-throw line. sc: what was on the shot clock
  keep(t, x, sc) { const { G } = this; return { t, s: { k: 'side', x: (x < 0 ? -1 : 1) * (CT.X + .6), z: G.hoop(t) - G.dir(t) * LANE.o }, sc: Math.max(sc, 14) }; }
  // --------------------------------------------------------------- technical fouls
  // One shot for the best shooter on the other side, then whatever would have happened next. own: it is the man's own doing, and two of those are enough
  technical(e, txt, own = true, camping = false) {
    const { G } = this, then = this.after(), n = own ? this.techs[e.key] = (this.techs[e.key] || 0) + 1 : 0, off = n > 1, p = G.team(1 - e.team).filter(q => !G.bench.out.has(q.key)).reduce((a, q) => !a || q.a.ft > a.a.ft ? q : a, null) || G.team(1 - e.team)[0];
    this.gripe = null; G.log.write(e.team, camping ? tr('Defensive 3 seconds on {name}', { name: e.name }) : txt); G.emit('technical', { i: e.id, own }); if (off) this.eject(e); G.fouls.toLine(p, 1, off ? tr('Second technical, {name} is ejected', { name: e.name }) : txt, then); G.emit('whistle');
  }
  // how the game would have gone on
  after() {
    const { G } = this, b = G.ball, I = G.inbounds.cur, t = G.poss; if (G.phase === 'dead') return G.next; if (G.phase === 'made') return { t, s: G.inbounds.spot(2.3, G.hoop(1 - t) * 1.1), sc: 24 };
    return { t, s: I ? { k: I.k, x: I.x, z: I.z } : G.inbounds.spot(b.x, b.z), sc: I ? G.sc : Math.max(G.sc, 14) };
  }
  // three seconds in the lane without guarding anybody. The team's fault as much as his
  camping(e) { this.technical(e, tr('Defensive 3 seconds on {name}. One shot', { name: e.name }), false, true); }
  // still swinging on the rim, with nobody underneath to land on. Called while he is up there
  hanging(p) {
    const { G } = this, a = p.act; if (G.o.solo || a.protect || a.warned || a.hg < HANG || !this.quiet() && G.phase !== 'made' && G.phase !== 'inb') return; a.warned = true; if (G.p.some(q => q !== p && !q.off && hyp(q.x - p.x, q.z - p.z) < .9)) return;
    this.technical(p, tr('Technical foul on {name} for hanging on the rim', { name: p.name }));
  }
  // Somebody has just been called for a foul. Now and then he can't let it go: clever players less, and never the user's man
  argue(e) {
    const { G } = this; if (G.phase !== 'dead' || G.mine(e) || this.gripe || G.bench.out.has(e.key) || G.rnd() >= .014 * rash(e) * (1 + .15 * e.st.pf)) return; this.gripe = { e, key: e.key, at: G.t + .8 }; G.acting.react(e, 'angry', .1, 1.8);
  }
  // a stoppage with nothing else going on
  quiet() { const { G } = this; return G.phase === 'dead' && !!G.next && !G.next.tip && !G.brk && G.coaching.now == null; }
  step() { const { G, gripe: g } = this; if (!g || G.t < g.at) return; this.gripe = null; if (this.quiet() && g.e.key === g.key) this.technical(g.e, tr('Technical foul on {name} for arguing', { name: g.e.name })); }
  // --------------------------------------------------------------- sent off
  eject(e) { const { G } = this; if (G.bench.out.has(e.key)) return; G.bench.out.add(e.key); G.log.write(e.team, tr('{name} is ejected', { name: e.name })); G.emit('eject', { i: e.id, name: e.name }); }
}
