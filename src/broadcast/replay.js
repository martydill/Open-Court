// Slow-motion replays: dunks, winning shots, shots at the horn, and the blocks, steals and moves that led to a basket. What is worth one is up to highlights.js.
import { $, calm } from '../dom.js';
import { CT } from '../game/court.js';
import { clamp, hyp, mix } from '../math.js';
import { Recorder } from './recorder.js';
import { Highlights } from './highlights.js';
import { feat } from './stars.js';
const ROOM = .85, LOOKS = [[1, 1], [-1, 1], [1, -1], [-1, -1]]; // how near a man may be to the line from the camera to the play before he is in the way, and the places to stand: this side or that, before or behind, the first one if all are as good
const WAIT = { over: 1.2, dunk: .95, else: .62 }; // seconds before it begins
export class Replay {
  // now: the replay on the screen { team, clips, k: which clip, t: time shown, hg: how long he hung on the rim, hit: when the ball went through } with the clip it is at on top: { kind, by, box, side, v: which angle, a to b: the stretch, sp: speed, look: from which side }. next: one that waits { w: seconds, r }.
  constructor(app) { this.app = app; this.recorder = new Recorder(app.squad.players, app.ball, app.stage.baskets, [app.squad.sideline, app.squad.officials, app.squad.press]); this.highlights = new Highlights(); this.now = null; this.next = null; }
  clear() { this.now = this.next = null; this.recorder.clear(); this.highlights.clear(); }
  get busy() { return !!(this.now || this.next); }
  get wanted() { const { G, demo } = this.app; return !demo && !G.o.solo && $('rp').checked && !calm; }
  // is this worth another look? e is any event of the game
  consider(e) {
    if (!this.wanted) return; const { G } = this.app, { highlights: H } = this, won = G.over && e.team === 0 && G.score[0] > G.score[1] && G.score[0] - G.score[1] <= 3, r = e.n === 'score' ? H.basket(G, e, won) : H.note(G, e); if (!r) return;
    this.next = { w: G.over ? WAIT.over : e.dunk ? WAIT.dunk : WAIT.else, r };
  }
  // counts down to the next one. A man still hanging on the rim makes it wait, and run longer.
  wait(dt) { const n = this.next, G = this.app.G; if (!n) return; const hung = G.p.find(p => p.act && p.act.hg && !p.act.dropped); if (hung) { n.r.hg = hung.act.hg; return; } if ((n.w -= dt) > 0) return; this.next = null; const hit = G.hoops.through[n.r.team], entry = G.hoops.entry[n.r.team]; this.app.graphics.wipe(n.r.team, () => this.start(n.r, hit, entry)); }
  start(r, hit, entry) { const { graphics, markers, hud } = this.app; this.now = { ...r, hit, entry }; graphics.hideStrip(); $('hud').classList.add('rep'); markers.hide(); hud.hideMeter(); this.cut(0); }
  // on to clip k. The bar with the name only comes again for another man, or for something else he did
  cut(k) {
    const r = this.now, c = r.clips[k], was = r.by && feat(r.kind, r.box), line = feat(c.kind, c.box), same = k && r.by === c.by && line === was; Object.assign(r, c, { k, team: r.team, t: c.a }); if (c.v === 'dunk') { r.v = 1 + Math.floor(Math.random() * 4); r.b += r.hg || 0; } if (c.v > 8) r.look = this.clearest(r); if (!same) this.app.graphics.lower(c.team, c.by.num, `${c.by.first} ${c.by.name}`, line);
  }
  step(dt) {
    const r = this.now; r.t = Math.min(r.t + dt * r.sp, r.b); if (r.t >= r.b) { if (r.k < r.clips.length - 1) this.cut(r.k + 1); else this.end(); } this.recorder.play(r.t); this.app.stage.baskets.swing(r.team, r.t - r.hit, r.entry, this.app.ball.position); this.aim(r);
  }
  // where the camera is on the floor for the angles 9 and 10, u of the way through
  spot(r, u, [i, j]) { const s = r.side * i, d = (r.v === 9 ? r.team ? -1 : 1 : -Math.sign(r.z) || -1) * j; return r.v === 9 ? [r.x + s * mix(2.4, 2.0, u), r.z + d * mix(2.6, 2.2, u)] : [r.x + s * mix(3.1, 2.7, u), r.z + d * mix(1.9, 1.3, u)]; }
  // the place from which the fewest men are in the way. The nearer to the camera, the more of the picture somebody covers.
  clearest(r) {
    const when = [.15, .4, .65].map(u => [u, this.recorder.stood(mix(r.a, r.b, u))]); let best = LOOKS[0], least = Infinity;
    for (const l of LOOKS) { let n = 0; for (const [u, men] of when) { const [x, z] = this.spot(r, u, l), [tx, tz] = men[r.id] || [r.x, r.z], dx = tx - x, dz = tz - z; men.forEach(([mx, mz], i) => { if (i === r.id) return; const k = clamp(((mx - x) * dx + (mz - z) * dz) / (dx * dx + dz * dz || 1), 0, 1), off = hyp(mx - x - dx * k, mz - z - dz * k); if (off < ROOM) n += (1 - k) * (1 - off / ROOM); }); } if (n < least - .05) { least = n; best = l; } } return best;
  }
  // back to the game: behind a wipe, or at once when it was skipped
  end(now) {
    const r = this.now, { graphics, director } = this.app; if (!r) return; const go = () => { if (!this.now) return; this.now = null; director.cam.roll = 0; graphics.hideLower(); $('hud').classList.remove('rep'); director.snap = true; this.app.sync(); };
    if (now) { graphics.cancelWipe(); go(); graphics.flash(); } else if (!r.out) { r.out = 1; graphics.wipe(r.team, go); }
  }
  // A dunk has two looks: the approach from the side (0), then one of four slower angles on the finish (1 to 4). 9 is beside the shooter, and 10 on the floor by a block, a steal or a move
  aim(r) {
    const { director, ball, stage: { zc } } = this.app, { cam, tall: P } = director, u = clamp((r.t - r.a) / (r.b - r.a), 0, 1), d = r.team ? -1 : 1, hz = d * CT.HZ + zc, s = r.side, b = ball.position; cam.roll = 0;
    const at = (x, y, z) => cam.p.set(x, y, z), to = (k, y, m) => cam.t.set(mix(b.x, 0, k), y, mix(b.z, hz, m)); // from there, towards the ball with some of the hoop
    if (r.v === 10) { const up = r.kind === 'block', [x, z] = this.spot(r, u, r.look || LOOKS[0]); at(x, up ? 1.0 : 1.35, z + zc); cam.t.set(mix(r.x, b.x, .5), up ? clamp(b.y - .5, 1.3, 2.3) : 1.05, mix(r.z + zc, b.z, .5)); cam.fov = P ? 66 : 46; }
    else if (r.v === 9) { const [x, z] = this.spot(r, u, r.look || LOOKS[0]); at(x, 1.25, z + zc); cam.t.set(mix(r.x, b.x, .3), mix(1.4, clamp(b.y, 1.4, 3.4), .18), mix(r.z + zc, b.z, .3)); cam.fov = P ? 62 : 47; }
    else if (r.v === 0) { at(s * mix(5.6, 4.6, u), 1.15, hz - d * mix(4.2, 2.6, u)); to(.2, clamp(b.y * .55 + .5, 1.1, 2.3), .15); cam.fov = P ? 62 : 40; }
    else if (r.v === 1) { at(s * mix(3.3, 2.5, u), mix(.7, 1.3, u), hz - d * mix(2.1, 1.5, u)); to(P ? .05 : .35, clamp(b.y - .55, 1.2, 2.5), P ? .05 : .3); cam.fov = P ? 70 : 50; }
    else if (r.v === 2) { at(-s * mix(1.5, 1.1, u), mix(.55, .8, u), hz + d * mix(.9, 1.25, u)); to(.3, clamp(b.y - .35, 1.4, 2.8), .2); cam.fov = P ? 78 : 60; cam.roll = s * .05; }
    else if (r.v === 3) { const a = mix(-.5, .55, u) * s; at(Math.sin(a) * 3.9, mix(1.5, 2.3, u), hz - d * Math.cos(a) * 3.9); to(.4, clamp(b.y - .5, 1.3, 2.4), .4); cam.fov = P ? 66 : 48; }
    else { at(s * mix(2.2, 1.7, u), mix(4.3, 4.0, u), hz - d * mix(.6, .3, u)); to(.3, clamp(b.y - .7, 1.1, 2.4), .25); cam.fov = P ? 74 : 56; cam.roll = -s * .06; }
    director.shallow(6); cam.p.z -= zc; cam.t.z -= zc;
  }
}
