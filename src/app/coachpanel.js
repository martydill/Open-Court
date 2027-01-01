// The coaching panel: a timeout, and what the user tells his team. Opened from the pause screen, or by calling a timeout.
import { $ } from '../dom.js';
import { MatchPanel } from './matchpanel.js';
import { PlayPanel, nextPlay } from './playpanel.js';
import { ZONES } from '../game/zone.js';
import { english, tr } from '../i18n.js';
const PACE = [['slow', english('Slow down')], ['', english('Our style')], ['push', english('Push it')]], GUARD = [['', english('Our style')], ['press', english('Pressure')], ['paint', english('Protect the paint')], ['zone', english('Zone')], ['star', '']], SCREEN = [['', english('Our style')], ['drop', english('Drop back')], ['switch', english('Switch##defense')], ['hedge', english('Hedge')]];
const words = list => list.map(([v, text]) => [v, tr(text)]);
export class CoachPanel {
  constructor(app) {
    this.app = app; this.called = false; // called: a timeout was just called, so Done goes back to the floor
    $('coach').onclick = () => this.open(false); $('chX').onclick = () => this.close(); $('chSpot').onclick = () => {
      const { G } = app, { original, forward } = G.coaching.spots;
      G.next.s = G.next.s === forward ? original : forward;
      this.draw();
    };
    $('chReview').onclick = () => { app.G.officials.challenge(0); this.draw(); }; $('chT').onclick = () => this.timeout(); $('chS').onclick = () => app.match.subs('coachp'); this.men = new MatchPanel(app); $('chM').onclick = () => this.men.open(() => { this.draw(); app.match.show('coachp'); $('chM').focus({ preventScroll: true }); }); this.book = new PlayPanel(app); $('chF').onclick = () => this.book.open(() => { this.draw(); app.match.show('coachp'); $('chF').focus({ preventScroll: true }); });
  }
  // T, the button on a gamepad, or the one on the panel
  timeout() { const { G, mode } = this.app, C = G.coaching, why = G.o.lock ? tr('Only the coach can call a timeout') : C.refusal(0); if (mode !== 'play' && mode !== 'pause' || G.o.solo) return; if (why) { if (!G.o.lock && !C.left[0] && !C.refusal(0, true)) { C.timeout(0); return; } if (mode === 'play') G.say(why, 'warn'); return; } C.timeout(0); this.open(true); }
  open(called) { const { app } = this, { match } = app; if (app.mode === 'play') match.pause(); if (app.mode !== 'pause') return; this.called = called; this.draw(); match.show('coachp'); $('chX').focus({ preventScroll: true }); }
  close() { const { match } = this.app; if (this.called) match.resume(); else match.show('pausep'); }
  choices(id, list, now, pick) { $(id).replaceChildren(...list.map(([v, text]) => { const b = document.createElement('button'); b.textContent = text; b.setAttribute('aria-pressed', v === now); b.onclick = () => { pick(v); this.draw(); }; return b; })); }
  draw() {
    const { G } = this.app, C = G.coaching, c = C.calls[0], n = C.left[0], why = C.refusal(0), all = G.p.slice(5), foe = all.find(p => p.key === c.on) || C.star(1), on = C.now === 0; $('chH').textContent = on ? tr('Timeout') : tr('Coaching');
    $('chSpot').hidden = !on || !C.spots;
    if (on && C.spots) $('chSpot').textContent = G.next.s === C.spots.forward ? tr('Keep the ball in the backcourt') : tr('Advance the ball');
    $('chReview').hidden = G.o.lock || G.officials.review?.t !== 0;
    $('chT').hidden = on; $('chT').disabled = !!why; $('chT').textContent = tr('Call a timeout ({n} left)', { n }); $('chN').textContent = on ? tr('{n} left after this one.', { n }) : why && n ? `${why}.` : '';
    this.choices('chP', words(PACE), c.pace, pace => C.call(0, { pace })); this.choices('chD', GUARD.map(([v, text]) => [v, tr(text) || tr('Double {name}', { name: foe.name })]), c.guard, guard => C.call(0, { guard })); const zone = c.guard === 'zone'; $('chZl').hidden = $('chZ').hidden = !zone; if (zone) this.choices('chZ', ZONES.map(z => [z.id, z.chase ? tr('Box-and-one on {name}', { name: G.zone.follows(0).name }) : tr(z.name)]), c.shape, shape => C.call(0, { shape })); this.choices('chK', words(SCREEN), G.matchups.screen[0], v => { G.matchups.screen[0] = v; }); $('chF').textContent = nextPlay(c, C.named(0));
  }
}
