// Keeps a place on the screen for whoever works the menus with the keyboard or a screen reader. Most screens are drawn afresh after a press, and others take their place,
// and either way the browser forgets which control was in use. What padmenu.js does for a gamepad, finding the control that looks the same or a good one to begin with, does for them too.
import { CONTROLS, usable } from './padmenu.js';
const PRESS = /^(Enter|NumpadEnter|Space)$/;
export class KeyFocus {
  // keys: the last thing used was no finger or mouse, which need no place. at: what had the focus last, or null once a pointer took over. from: where he was when the key that is down went down
  constructor(app, menu) {
    this.app = app; this.menu = menu; this.keys = false; this.at = null; this.from = null; addEventListener('pointerdown', () => { this.keys = false; this.at = null; }, true); addEventListener('focusin', e => { this.at = e.target; this.note(); }); addEventListener('keydown', e => this.press(e), true);
    addEventListener('click', e => { if (e.isTrusted && !e.detail) { this.keys = true; this.note(); } }, true); // pressed without a pointer, as screen readers do
    if (globalThis.MutationObserver) new MutationObserver(() => this.settle()).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'disabled', 'inert'] });
  }
  // in a game and in the animation viewer the keys have other work
  get root() { const { mode } = this.app, r = mode === 'play' || mode === 'intro' ? null : this.menu.root(); return r && !r.closest('[inert],[data-look]') ? r : null; }
  // where he is now, just before anything can change
  note() { const f = document.activeElement, { root } = this; if (root && f && root.contains(f) && usable(f) && f.matches(CONTROLS)) this.menu.note(root, f); }
  // A key that is still down from another button doesn't press this one
  press(e) { this.keys = true; const f = document.activeElement; if (!e.repeat) { this.from = f; this.note(); } else if (PRESS.test(e.code) && f !== this.from && f?.matches('button,summary')) e.preventDefault(); }
  // the page has changed: if that took his place away, find him another
  settle() { if (!this.keys || !this.at || this.menu.on) return; const { root } = this, f = document.activeElement; if (root && !(f && root.contains(f) && usable(f))) this.menu.keep(root); }
}
