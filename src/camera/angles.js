// The camera angles you can choose, and which one you have chosen.
import { $ } from '../dom.js';
import { store } from '../app/settings.js';
import { clamp } from '../math.js';
import { english, tr } from '../i18n.js';
// Each angle: direction, tilt, distance, lens, how far the aim leads the ball, aim height, and how closely it follows across and along the court. me: it follows your man more than the ball. film: only him, as film.js says, with this aperture. First set is upright phones, second is wide screens.
export const VIEWS = {
  behind: [english('Behind##camera'), { yaw: 0, el: .513, d: 13.4, fov: 56, lead: 2.1, ty: .6, fx: .90, fz: 1 }, { yaw: 0, el: .340, d: 12.3, fov: 40, lead: 2.6, ty: .9, fx: .78, fz: 1 }],
  close: [english('Close##camera'), { yaw: 0, el: .285, d: 8.9, fov: 60, lead: 1.7, ty: 1.0, fx: 1, fz: 1, me: 1 }, { yaw: 0, el: .190, d: 8.6, fov: 47, lead: 1.7, ty: 1.15, fx: 1, fz: 1, me: 1 }],
  film: [english('Cinema'), { yaw: 0, el: .175, d: 6.6, fov: 60, lead: 1.5, ty: 1.25, fx: 1, fz: 1, film: 8 }, { yaw: 0, el: .15, d: 6.2, fov: 42, lead: 1.5, ty: 1.35, fx: 1, fz: 1, film: 8 }],
  side: [english('Side##camera'), { yaw: Math.PI / 2, el: .36, d: 14.6, fov: 56, lead: 0, ty: .8, fx: .62, fz: 1, fw: 1.5 }, { yaw: Math.PI / 2, el: .335, d: 15.2, fov: 35, lead: 0, ty: 1.0, fx: .30, fz: .88, fw: 2.9 }],
  broadcast: [english('Broadcast')], // its own mount and lens in broadcast.js
  high: [english('High##camera'), { yaw: 0, el: 1.02, d: 15.5, fov: 52, lead: 3.4, ty: .4, fx: .85, fz: 1 }, { yaw: 0, el: 1.0, d: 14.2, fov: 48, lead: 3.0, ty: .4, fx: .7, fz: 1 }]
};
const DEFAULT_VIEW = 'broadcast';
export class Angles {
  // Free throws keep their own choice, so looking around there doesn't disturb the angle you play with. 'line' is the view from behind the shooter.
  constructor(app) {
    this.app = app;
    this.play = { n: DEFAULT_VIEW, yaw: 0, el: 0, zoom: 1, ...(store('view') || {}) };
    this.ft = { n: 'line', yaw: 0, el: 0, zoom: 1, ...(store('ftview') || {}) };
    if (!Object.hasOwn(VIEWS, this.play.n)) this.play.n = DEFAULT_VIEW;
    if (this.ft.n !== 'line' && !Object.hasOwn(VIEWS, this.ft.n)) this.ft.n = 'line';
  }
  get atLine() { const { G, demo } = this.app; return !demo && !G.o.solo && (G.phase === 'ft' || G.phase === 'dead' && !!(G.next && G.next.ft)); }
  get now() { return this.atLine ? this.ft : this.play; }
  save() { if (this.now === this.ft) store('ftview', this.ft); else store('view', this.play); }
  set(n, quiet) { Object.assign(this.now, { n, yaw: 0, el: 0, zoom: 1 }); this.save(); this.show(); if (!quiet) this.announce(n === 'line' ? tr('Free throw') : tr(VIEWS[n][0])); }
  next() { const k = this.atLine ? ['line', ...Object.keys(VIEWS)] : Object.keys(VIEWS); this.set(k[(k.indexOf(this.now.n) + 1) % k.length]); }
  zoomBy(k) { this.now.zoom = clamp(this.now.zoom * k, .7, 1.4); this.save(); this.show(); }
  zoomTo(z) { this.now.zoom = z; this.save(); }
  // The controls on the pause screen. The view from behind the shooter is only there to choose at the line, where the choice is for free throws alone
  show() { const line = this.atLine; $('camF').hidden = $('camL').hidden = !line; [...$('cams').children].forEach(b => b.setAttribute('aria-pressed', b.dataset.v === this.now.n)); $('zm').value = 2 - this.now.zoom; }
  announce(name) { const e = $('vn'); e.textContent = name; e.getAnimations().forEach(a => a.cancel()); e.animate([{ opacity: 1 }, { opacity: 1, offset: .7 }, { opacity: 0 }], { duration: 1500 }); }
}
