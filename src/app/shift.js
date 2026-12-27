// The time the user's man spends on the bench, when he plays only that one (Game.o.lock): he can watch the others, or have the game go by quickly until the coach sends him back on.
import { $, announce } from '../dom.js';
import { badge } from '../ui.js';
import { clockText } from './hud.js';
import { clubWords, tr } from '../i18n.js';
const STEP = 1 / 60, FRAME = 14, SETTLE = 20; // a step of the game, in seconds; how long a frame may take, in milliseconds; how many steps everybody gets to find his feet before the curtain goes up
export class Shift {
  constructor(app) { this.app = app; this.running = false; }
  // he is in this game, but not on the floor
  get out() { const { G } = this.app; return !!G.o.lock && !G.me; }
  // he won't be back tonight
  get gone() { const { G } = this.app; return G.bench.out.has(G.o.lock); }
  get done() { const { G } = this.app; return G.over || !!G.me; }
  // Shoot, while he sits. True when it has been dealt with
  press(n) { if (!this.out || this.app.G.over) return this.running; if (n === 'shoot') this.start(); return true; }
  start() {
    const { app } = this; if (this.running || app.mode !== 'play' || app.replay.now) return; this.running = true; app.G.unseen = true; app.reactions.clear(); app.announcer.reset(); app.graphics.hideStrip(); $('wL').replaceChildren(badge(app.teams[0], 110), badge(app.teams[1], 110)); $('wT').textContent = this.gone ? tr('The game goes on without you') : tr('On the bench'); announce($('wT').textContent); this.tell(); $('wait').hidden = false;
  }
  tell() { const { G, teams } = this.app; $('wS').textContent = tr('{one} {a}, {two} {b}. {period}, {clock}', { one: teams[0].nick, a: G.score[0], two: teams[1].nick, b: G.score[1], period: this.app.hud.quarter(G), clock: clockText(G.toGo) }); }
  // as much of the game as fits in one frame. Nobody sees it, so nobody is drawn or heard
  step() { const { app } = this, { G } = app, t = performance.now(); while (!this.done && performance.now() - t < FRAME) this.once(STEP); this.tell(); if (this.done) this.end(); }
  once(dt) { const { app } = this, { G } = app; G.step(dt); if (app.night) app.night.watch(G); G.ev.length = 0; }
  // he is back on, or it is all over
  end() {
    const { app } = this, { G } = app; G.unseen = false; this.running = false; if (G.over) { $('wait').hidden = true; app.match.results(); return; } for (let i = 0; i < SETTLE && !G.over && G.me; i++) this.once(.004);
    app.squad.dressAll(); app.replay.clear(); app.reactions.clear(); app.cutaway.clear(); app.hud.reset(); app.input.clear(); app.director.snap = true; app.sync(); app.film(0); app.draw(0); app.hud.update(); $('wait').hidden = true; app.graphics.strip(0, G.me ? G.me.name : app.teams[0].nick, tr('checks in for the {team}', clubWords(app.teams[0])), 3);
  }
}
