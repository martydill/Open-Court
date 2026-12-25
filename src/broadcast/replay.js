// Slow-motion replays of dunks and winning shots.
import { $, calm } from '../dom.js';
import { CT } from '../game/court.js';
import { clamp, mix } from '../math.js';
import { Recorder } from './recorder.js';
import { statLine } from './stars.js';
export class Replay {
  // now: the replay on the screen { kind, team, side, v: which angle, t: time shown, a to b: the stretch, sp: speed, hit: when the ball went through }. next: one that waits { w: seconds, r }.
  constructor(app) { this.app = app; this.recorder = new Recorder(app.squad.players, app.ball, app.stage.baskets, [app.squad.sideline, app.squad.officials, app.squad.press]); this.now = null; this.next = null; }
  clear() { this.now = this.next = null; this.recorder.clear(); }
  get busy() { return !!(this.now || this.next); }
  // is this basket worth another look? e is the game's score event.
  consider(e) {
    const { G, demo } = this.app, s = G.ball.shot; if (demo || G.o.solo || !$('rp').checked || calm || !s || !s.by) return; const won = G.over && e.team === 0 && G.score[0] > G.score[1] && G.score[0] - G.score[1] <= 3; if (!e.dunk && !won) return;
    this.next = { w: G.over ? 1.2 : e.dunk ? .95 : .62, r: { kind: e.dunk ? 'dunk' : 'shot', team: e.team, x: s.x, z: s.z, side: s.x > 0 ? -1 : 1, t0: G.t, by: s.by.pl, box: { ...G.bench.box[s.by.pl.key] } } };
  }
  // counts down to the next one. A man still hanging on the rim makes it wait, and run longer.
  wait(dt) { const n = this.next, G = this.app.G; if (!n) return; const hung = G.p.find(p => p.act && p.act.hg && !p.act.dropped); if (hung) { n.r.hg = hung.act.hg; return; } if ((n.w -= dt) > 0) return; this.next = null; const hit = G.hoops.through[n.r.team]; this.app.graphics.wipe(n.r.team, () => this.start(n.r, hit)); }
  start(r, hit) {
    const { graphics, markers, hud } = this.app, dunk = r.kind === 'dunk', a = r.t0 - 1.45; this.now = { ...r, v: dunk ? 0 : 9, a, t: a, b: r.t0 + (dunk ? .30 : .6), sp: dunk ? .8 : .5, hit }; graphics.hideStrip(); $('hud').classList.add('rep'); markers.hide(); hud.hideMeter(); if (r.by) graphics.lower(r.team, r.by.num, `${r.by.first} ${r.by.name}`, statLine(r.box));
  }
  step(dt) {
    const r = this.now; r.t = Math.min(r.t + dt * r.sp, r.b); if (r.t >= r.b && r.v === 0) { const a = r.t0 - .62; Object.assign(r, { v: 1 + Math.floor(Math.random() * 4), a, t: a, b: r.t0 + .75 + (r.hg || 0), sp: .36 }); } if (r.t >= r.b) this.end(); this.recorder.play(r.t); this.app.stage.baskets.swing(r.team, r.t - r.hit, Infinity); this.aim(r);
  }
  // back to the game: behind a wipe, or at once when it was skipped
  end(now) {
    const r = this.now, { graphics, director, squad } = this.app; if (!r) return; const go = () => { if (!this.now) return; this.now = null; director.cam.roll = 0; graphics.hideLower(); $('hud').classList.remove('rep'); director.snap = true; this.app.sync(); };
    if (now) { graphics.cancelWipe(); go(); graphics.flash(); } else if (!r.out) { r.out = 1; graphics.wipe(r.team, go); }
  }
  // two looks at a dunk: the approach from the side, then one of four slower angles on the finish
  aim(r) {
    const { director, ball, stage: { zc } } = this.app, { cam, tall: P } = director, u = clamp((r.t - r.a) / (r.b - r.a), 0, 1), d = r.team ? -1 : 1, hz = d * CT.HZ + zc, s = r.side, b = ball.position; cam.roll = 0;
    const at = (x, y, z) => cam.p.set(x, y, z), to = (k, y, m) => cam.t.set(mix(b.x, 0, k), y, mix(b.z, hz, m)); // from there, towards the ball with some of the hoop
    if (r.kind !== 'dunk') { at(r.x + s * mix(2.4, 2.0, u), 1.25, r.z + zc + d * mix(2.6, 2.2, u)); cam.t.set(mix(r.x, b.x, .35), mix(1.5, clamp(b.y, 1.4, 3.6), .5), mix(r.z + zc, b.z, .3)); cam.fov = P ? 58 : 42; }
    else if (r.v === 0) { at(s * mix(5.6, 4.6, u), 1.15, hz - d * mix(4.2, 2.6, u)); to(.2, clamp(b.y * .55 + .5, 1.1, 2.3), .15); cam.fov = P ? 62 : 40; }
    else if (r.v === 1) { at(s * mix(3.3, 2.5, u), mix(.7, 1.3, u), hz - d * mix(2.1, 1.5, u)); to(P ? .05 : .35, clamp(b.y - .55, 1.2, 2.5), P ? .05 : .3); cam.fov = P ? 70 : 50; }
    else if (r.v === 2) { at(-s * mix(1.5, 1.1, u), mix(.55, .8, u), hz + d * mix(.9, 1.25, u)); to(.3, clamp(b.y - .35, 1.4, 2.8), .2); cam.fov = P ? 78 : 60; cam.roll = s * .05; }
    else if (r.v === 3) { const a = mix(-.5, .55, u) * s; at(Math.sin(a) * 3.9, mix(1.5, 2.3, u), hz - d * Math.cos(a) * 3.9); to(.4, clamp(b.y - .5, 1.3, 2.4), .4); cam.fov = P ? 66 : 48; }
    else { at(s * mix(2.2, 1.7, u), mix(4.3, 4.0, u), hz - d * mix(.6, .3, u)); to(.3, clamp(b.y - .7, 1.1, 2.4), .25); cam.fov = P ? 74 : 56; cam.roll = -s * .06; }
    director.shallow(6); cam.p.z -= zc; cam.t.z -= zc;
  }
}
