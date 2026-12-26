// Broadcast graphics: the name bar, the score strip and the wipe.
import { $, calm, paint } from '../dom.js';
import { badge } from '../ui.js';
import { hit } from '../audio.js';
const COVER = .33, side = (x, o) => ({ transform: `translateX(${x}) skewX(-14deg)`, ...o }), ACROSS = [side('-130%'), side('0', { offset: .40 }), side('0', { offset: .56 }), side('130%')]; // COVER: seconds until the wipe hides the picture
const pop = (opacity, scale, offset) => ({ opacity, transform: `scale(${scale})`, offset }), BADGE = [{ opacity: 0, transform: 'scale(.6)' }, pop(0, .7, .30), pop(1, 1, .42), pop(1, 1.05, .55), pop(0, 1.2, .64), { opacity: 0 }];
export class Graphics {
  constructor(app) { this.app = app; this.stripFor = 0; this.wiping = null; } // seconds left on the strip; the wipe on its way over { t, fn }
  // the big bar with a name: number, title and a line under it
  lower(team, num, title, text) { const e = $('lt'); paint(e, this.app.teams[team].col[0]); $('lN').textContent = num; $('lA').textContent = title; $('lB').textContent = text; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
  hideLower() { $('lt').classList.remove('on'); }
  // the small bar by the score
  strip(team, title, text, sec = 2.3) { const e = $('st'); paint(e, this.app.teams[team].col[0]); $('sT').textContent = title; $('sP').textContent = text || ''; e.classList.add('on'); this.stripFor = sec; }
  hideStrip() { $('st').classList.remove('on'); }
  flash() { if (!calm) $('cut').animate([{ opacity: .8 }, { opacity: 0 }], { duration: 240 }); }
  // A team-coloured wipe carries every jump in time or place. fn changes the picture while it covers the screen.
  wipe(team, fn) {
    if (calm) { this.app.director.snap = true; fn(); return; } this.finishWipe(); hit('whoosh'); const w = $('wp'), t = this.app.teams[team], c = badge(t, 150), old = w.querySelector('canvas'); if (old) old.remove(); w.append(c); w.style.setProperty('--k', t.col[0]); w.style.setProperty('--a', t.col[1]); w.style.visibility = 'visible';
    const [a, b] = w.querySelectorAll('i'); a.animate(ACROSS, { duration: 760, easing: 'ease-in-out' }); b.animate(ACROSS, { duration: 640, delay: 60, easing: 'ease-in-out' }).onfinish = () => { if (!this.wiping) w.style.visibility = 'hidden'; }; c.animate(BADGE, { duration: 700, easing: 'ease-out' }); this.wiping = { t: COVER, fn };
  }
  finishWipe() { const w = this.wiping; if (w) { this.wiping = null; w.fn(); } }
  cancelWipe() { this.wiping = null; }
  // holdStrip: keep the strip while a replay runs
  step(dt, holdStrip) { if (this.stripFor > 0 && !holdStrip && (this.stripFor -= dt) <= 0) this.hideStrip(); if (this.wiping && (this.wiping.t -= dt) <= 0) this.finishWipe(); }
}
