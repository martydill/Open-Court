// What a gamepad's motors make of the game: only what the man you play does or feels, and the horn. Browsers that can't do it, or a gamepad without motors, change nothing.
import { $ } from '../dom.js';
import { gamepad } from './bindings.js';
const GAP = .22; // seconds between two knocks, so that a crowd under the basket doesn't buzz
// [the heavy motor, the light one, milliseconds]. me: he did it; hit: it was done to him
const me = (e, i) => e.by === i, hit = (e, i) => e.on === i, FEEL = {
  dunk: (e, i) => me(e, i) && [1, .7, 260], hang: (e, i) => me(e, i) && [.25, .35, 200], block: (e, i) => me(e, i) ? [.8, .6, 170] : hit(e, i) && [.6, .4, 150], steal: (e, i) => me(e, i) && [.25, .7, 110], poke: (e, i) => me(e, i) && [.1, .5, 80], ankle: (e, i) => me(e, i) && [.1, .6, 150],
  bump: (e, i) => e.men && e.men.includes(i) && e.v > 1.6 && [Math.min(.8, e.v / 6), .25, 110], charge: (e, i) => me(e, i) && [.8, .4, 200], fall: (e, i) => me(e, i) && [.7, .4, 180], dive: (e, i) => me(e, i) && [.6, .4, 160], grab: (e, i) => (me(e, i) || hit(e, i)) && [.35, .55, 140], buzzer: () => [.5, .3, 320]
};
export class Rumble {
  constructor(app) { this.app = app; this.last = -1; } // last: when it last shook, by the program's clock
  // he plays with a gamepad and wants to feel it
  get on() { const { app } = this; return $('vb').checked && !app.demo && app.mode === 'play' && app.input.last === 'pad'; }
  event(e) { const feel = this.on && FEEL[e.n], f = feel && feel(e, this.app.G.o.lock && !this.app.G.me ? -1 : this.app.G.ctrl.id); if (f) this.shake(...f); }
  // let go at the very top
  perfect() { if (this.on) this.shake(0, .45, 45); }
  shake(strongMagnitude, weakMagnitude, duration) {
    const { time } = this.app; if (time >= this.last && time - this.last < GAP) return; const m = gamepad()?.vibrationActuator; if (!m?.playEffect) return; this.last = time; try { m.playEffect('dual-rumble', { startDelay: 0, duration, strongMagnitude, weakMagnitude })?.catch?.(() => { }); } catch (x) { }
  }
}
