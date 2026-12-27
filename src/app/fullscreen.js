// The buttons that make the game fill the screen: on the main menu, beside the picture during a game and on the pause screen. Which of its two pictures a button shows is up to the styles.
import { $ } from '../dom.js';
import { tr } from '../i18n.js';
const BUTTONS = ['fsM', 'fs', 'fsP'];
export class FullScreen {
  // leaving: he pressed the button to get out, rather than Esc or whatever else the browser has for it
  constructor(app) {
    this.app = app; this.leaving = false; for (const id of BUTTONS) { $(id).hidden = !document.fullscreenEnabled; $(id).onclick = () => this.toggle(id); } // an iPhone can't do it
    document.addEventListener('fullscreenchange', () => this.changed()); this.label();
  }
  get on() { return !!document.fullscreenElement; }
  // the whole page and not only the picture, or the menus would be left behind
  async toggle(id) {
    if (id === 'fs') $(id).blur(); // or Space would press it again instead of shooting
    try { if (this.on) { this.leaving = true; await document.exitFullscreen(); } else await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch (e) { this.leaving = false; this.app.office.say(tr('Your browser didn’t allow full screen. Try the button with a mouse, a finger or the keyboard.')); } // some don't count a gamepad
  }
  // Esc pauses and goes back in the menus, but in full screen the browser takes it to get out. Chrome and Edge leave it to the game when asked, and then holding it down gets out. Elsewhere, getting out with it pauses as well
  changed() {
    const { on, leaving } = this, keys = navigator.keyboard; this.leaving = false; this.label(); if (on) keys?.lock?.(['Escape']).catch(() => { }); else { keys?.unlock?.(); if (!leaving) this.app.match.pause(); }
  }
  label() { for (const id of BUTTONS) { const text = this.on ? tr('Leave full screen') : tr('Full screen'); $(id).setAttribute('aria-label', text); $(id).title = text; } }
}
