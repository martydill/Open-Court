// The introductions: the building, their best man, yours, then your starting five.
import { $ } from '../dom.js';
import { POSN } from '../game/league.js';
import { clamp, mix } from '../math.js';
import { tr } from '../i18n.js';
const SHOTS = [2.9, 2.7, 2.9, 2.7], X = [0, -.86, .86, -1.66, 1.66], Z = [0, .8, .8, 1.5, 1.5]; // how long each shot lasts, and where the five stand
// How they stand while they are introduced, and what a man with the ball does with it. Each has the camera to himself once, so the two stars never do the same. FOLD: the ways to fold his arms that leave his face free, one of which stands in for 'folded'.
const STAND = ['folded', 'behind', 'hips', 'front', 'one', 'bob', 'neck'], FOLD = ['folded', 'held', 'low'], TRICK = ['juggle', 'finger', 'palm', 'tuck'];
const shuffled = l => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const fold = n => n === 'folded' ? FOLD[Math.floor(Math.random() * FOLD.length)] : n;
export class Intro {
  // now: { t: seconds so far, k: which shot, star: the best man of each team, then: what to do afterwards }
  constructor(app) { this.app = app; this.now = null; }
  start(then) { const { G, reactions } = this.app; $('hud').classList.add('cine'); this.now = { t: 0, k: -1, star: this.lineUp(G), then }; reactions.cheer = .5; this.step(0); }
  // both fives face each other, the best man in front
  lineUp(G) {
    G.phase = 'dead'; G.pt = 1e9; const star = [0, 1].map(t => G.team(t).slice().sort((a, b) => b.pl.ovr - a.pl.ovr)[0]);
    for (const t of [0, 1]) [star[t], ...G.team(t).filter(p => p !== star[t])].forEach((p, i) => { p.act = null; p.vx = p.vz = 0; p.ob = false; p.cr = null; p.x = X[i]; p.z = (t ? 1 : -1) * (5.2 + Z[i]); p.yaw = t ? Math.PI : 0; }); G.give(star[1], 'hold'); this.tricks = shuffled(TRICK);
    for (const t of [0, 1]) { const how = shuffled(STAND); G.team(t).forEach((p, i) => G.acting.strike(p, fold(how[i]), 2 + Math.random())); } G.acting.strike(star[1], this.tricks[0], .4, 0); return star;
  }
  // lights and captions for shot k
  begin(k) {
    const { stage, graphics, director, reactions, teams, host, G } = this.app; director.snap = true; if (k === 0) { const h = teams[host], a = teams[1 - host]; stage.house(0); graphics.lower(host, '', h.arena.name, tr('{away} at {home}', { away: `${a.city} ${a.nick}`, home: `${h.city} ${h.nick}` })); return; }
    if (k === 3) { stage.house(.55); stage.spotlight(0, -6.4, 4.2, .55); reactions.cheer = host ? .4 : 1; graphics.lower(0, '', tr('Your starting five'), G.team(0).map(p => p.name).join(', ')); G.acting.strike(this.now.star[0], this.tricks.slice(2).find(n => n !== 'finger'), 1, 1); this.restless(G.team(0).filter(p => p !== this.now.star[0])); return; } // the camera comes past him here, and a ball up on his finger would hide his face
    const t = k === 1 ? 1 : 0, p = this.now.star[t]; stage.house(1); if (k === 2) this.handOver(p); stage.spotlight(p.x, p.z, 2.5, 1); reactions.cheer = t === host ? 1 : .35; graphics.lower(t, p.pl.num, `${p.pl.first} ${p.pl.name}`, tr('{position}, {n} overall', { position: tr(POSN[p.pl.pos]), n: p.pl.ovr }));
  }
  // your man gets the ball, already playing with it, on the side away from the camera
  handOver(p) { const { G } = this.app, was = this.now.star[1]; G.give(p, 'hold'); G.acting.strike(was, fold('folded'), 2); G.acting.strike(p, this.tricks[1], 1, 1); }
  // one of the others changes the way he stands while you look at them
  restless(l) { const { acting } = this.app.G, p = l[Math.floor(Math.random() * l.length)], used = l.map(q => q.A.g && (FOLD.includes(q.A.g.n) ? 'folded' : q.A.g.n)); acting.strike(p, fold(STAND.find(n => !used.includes(n))), -.5); }
  step(dt) {
    const I = this.now, app = this.app, last = SHOTS.length - 1; I.t += dt; let k = 0, t = I.t; while (k <= last && t >= SHOTS[k]) t -= SHOTS[k++]; if (k !== I.k && k <= last) { I.k = k; this.begin(k); } if (k > last || I.done) { if (!I.done) this.end(true); k = Math.min(k, last); t = Math.min(t + (I.done ? SHOTS[k] : 0), SHOTS[k]); }
    if (k < last && !I.done && !app.graphics.wiping && I.wiped !== k && t > SHOTS[k] - .33) { I.wiped = k; app.graphics.wipe(k === 0 ? 1 : 0, () => { }); } // the wipe into the next shot starts just before the change
    app.eachStep(dt, h => app.G.idle(h)); app.sync(); this.aim(k, t, I.star); app.hud.update(); app.markers.hide(); app.draw(dt);
  }
  aim(k, t, star) {
    const { director } = this.app, { cam, tall } = director, u = clamp(t / SHOTS[k], 0, 1), e = u * u * (3 - 2 * u); cam.roll = 0;
    if (k === 0) { cam.p.set(mix(-10.5, -5.2, e), mix(8.4, 3.6, e), mix(-15.5, -13.2, e)); cam.t.set(mix(1.5, 0, e), mix(3.6, 1.6, e), mix(6, 1, e)); cam.fov = tall ? 74 : 52; cam.dof = 0; cam.above = false; }
    else if (k < 3) { const s = k === 1 ? 1 : -1; director.portrait(star[k === 1 ? 1 : 0], t, { a: -.62 * s, w: .26 * s, r: mix(3.0, 2.15, e), y: mix(-.75, -.28, e), d: -.34, f: 34 }); }
    else { cam.p.set(mix(-2.6, .5, e), mix(1.15, 1.5, e), mix(-.4, tall ? 1.5 : .2, e)); cam.t.set(mix(-.5, 0, e), tall ? 1.0 : 1.22, -6.0); cam.fov = tall ? 63 : 34; director.shallow(4); }
  }
  // on to the game: behind a wipe when it has run its course, at once when it was skipped
  end(slow) {
    const I = this.now, { graphics, stage } = this.app; if (!I || I.done) return; I.done = true; const go = () => { this.now = null; graphics.hideLower(); stage.house(0); I.then(); }; if (slow) graphics.wipe(0, go); else { graphics.cancelWipe(); $('wp').style.visibility = 'hidden'; go(); }
  }
}
