// The announcer: he follows the game while it is played, in words at the bottom of the picture. What he says is in commentary.js; here is when he says it and for how long it stays.
import { $, paint } from '../dom.js';
import { Commentary } from './commentary.js';
const GAP = .8, READ = .012, URGENT = .4, STAY = 4.6, STALE = 2.5, LATE = .7, QUIET = 5; // seconds: from one line to the next, and more for each letter; before something important cuts in; how long a line stays; when it is too late to say something, and for a shot on its way; how long he is silent before he fills in
const ROWS = 2; // lines on the screen
export class Announcer {
  // next: what he still has to say, oldest first. rows: what is on the screen, as { e, t }. since: seconds since he last spoke, and hold: how long that line has the word. at: how far he has read the play-by-play; shot: the last one he saw go up
  constructor(app, r) { this.app = app; this.r = r; this.rows = []; this.reset(); }
  reset() { this.words = new Commentary(this.r); this.next = []; this.at = 0; this.shot = this.toGo = null; this.per = 1; this.met = this.began = false; this.since = this.hold = 0; this.weight = 0; this.hide(); }
  hide() { this.next.length = 0; for (const { e } of this.rows) e.remove(); this.rows = []; }
  get on() { return $('an1').checked && !this.app.demo && !this.app.G.o.solo; }
  // after every step of the game
  watch(G) {
    const { words: W, on } = this, list = G.log.list, say = c => { if (c && on) this.next.push({ ...c, t: 0 }); }; if (!this.met) { this.met = true; if (!list.length) say(W.welcome(G, this.app.teams[this.app.host].arena.name)); }
    for (; this.at < list.length; this.at++) say(W.line(G, list[this.at])); // he keeps count of the score even while nobody wants to hear him
    const s = G.log.open; if (s !== this.shot) { this.shot = s; if (s) say(W.shot(s)); } if (G.over) return;
    if (G.per !== this.per) { this.per = G.per; this.began = false; this.toGo = null; } if (G.phase === 'live' && !this.began) { this.began = true; if (G.per > 1) say(W.start(G)); }
    if (this.toGo != null) say(W.clock(G, this.toGo)); this.toGo = G.toGo; if (G.ev.some(e => e.n === 'tick')) say(W.winding());
    if (on && G.phase === 'live' && !this.next.length && this.since > QUIET && G.toGo > 6 && G.sc > 6) { const c = W.idle(G); if (c) say(c); else this.since = 0; }
  }
  step(dt) {
    if (!this.on) { if (this.rows.length || this.next.length) this.hide(); return; } this.since += dt; for (const r of this.rows) r.t += dt; while (this.rows.length && this.rows[0].t > STAY) this.rows.shift().e.remove();
    for (const c of this.next) c.t += dt; this.next = this.next.filter(c => c.weight > 2 || c.t < (c.weight ? STALE : LATE)); const N = this.next; while (N.length > 1 && N.slice(1).some(c => c.weight > N[0].weight)) N.shift(); // what matters more has happened since
    if (N.length && this.since >= (N[0].weight > this.weight ? Math.min(URGENT, this.hold) : this.hold)) this.show(N.shift());
  }
  show({ text, weight, team }) { const e = document.createElement('p'); e.textContent = text; e.className = weight > 2 ? 'loud' : ''; if (team != null) paint(e, this.app.teams[team].col[0]); $('an').append(e); this.rows.push({ e, t: 0 }); while (this.rows.length > ROWS) this.rows.shift().e.remove(); this.since = 0; this.hold = GAP + text.length * READ; this.weight = weight; }
}
