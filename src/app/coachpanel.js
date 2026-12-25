// The coaching panel: a timeout, and what the user tells his team. Opened from the pause screen, or by calling a timeout.
import { $ } from '../dom.js';
import { MatchPanel } from './matchpanel.js';
import { PlayPanel, nextPlay } from './playpanel.js';
const PACE = [['slow', 'Slow down'], ['', 'Our style'], ['push', 'Push it']], GUARD = [['', 'Our style'], ['press', 'Pressure'], ['paint', 'Protect the paint'], ['zone', '2-3 zone'], ['star', '']], SCREEN = [['', 'Our style'], ['drop', 'Drop back'], ['switch', 'Switch'], ['hedge', 'Hedge']];
export class CoachPanel {
  constructor(app) {
    this.app = app; this.called = false; // called: a timeout was just called, so Done goes back to the floor
    $('coach').onclick = () => this.open(false); $('chX').onclick = () => this.close(); $('chT').onclick = () => this.timeout(); $('chS').onclick = () => app.match.subs('coachp'); this.men = new MatchPanel(app); $('chM').onclick = () => this.men.open(() => { this.draw(); app.match.show('coachp'); $('chM').focus({ preventScroll: true }); }); this.book = new PlayPanel(app); $('chF').onclick = () => this.book.open(() => { this.draw(); app.match.show('coachp'); $('chF').focus({ preventScroll: true }); });
  }
  // T, the button on a gamepad, or the one on the panel
  timeout() { const { G, mode } = this.app, C = G.coaching, why = C.refusal(0); if (mode !== 'play' && mode !== 'pause' || G.o.solo) return; if (why) { if (mode === 'play') G.say(why, 'warn'); return; } C.timeout(0); this.open(true); }
  open(called) { const { app } = this, { match } = app; if (app.mode === 'play') match.pause(); if (app.mode !== 'pause') return; this.called = called; this.draw(); match.show('coachp'); $('chX').focus({ preventScroll: true }); }
  close() { const { match } = this.app; if (this.called) match.resume(); else match.show('pausep'); }
  choices(id, list, now, pick) { $(id).replaceChildren(...list.map(([v, text]) => { const b = document.createElement('button'); b.textContent = text; b.setAttribute('aria-pressed', v === now); b.onclick = () => { pick(v); this.draw(); }; return b; })); }
  draw() {
    const { G } = this.app, C = G.coaching, c = C.calls[0], n = C.left[0], why = C.refusal(0), all = G.p.slice(5), foe = all.find(p => p.key === c.on) || C.star(1), on = C.now === 0; $('chH').textContent = on ? 'Timeout' : 'Coaching';
    $('chT').hidden = on; $('chT').disabled = !!why; $('chT').textContent = `Call a timeout (${n} left)`; $('chN').textContent = on ? `${n} left after this one.` : why && n ? `${why}.` : '';
    this.choices('chP', PACE, c.pace, pace => C.call(0, { pace })); this.choices('chD', GUARD.map(([v, text]) => [v, text || `Double ${foe.name}`]), c.guard, guard => C.call(0, { guard })); this.choices('chK', SCREEN, G.matchups.screen[0], v => { G.matchups.screen[0] = v; }); $('chF').textContent = nextPlay(c, C.named(0));
  }
}
