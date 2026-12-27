// The page where he chooses which key or gamepad button does what. Opened from the controls page, for whichever of the two that is showing. What there is to choose from, and who gives way to whom, is in bindings.js.
import { $ } from '../dom.js';
import { KEYS, MOST, PAD, adopt, allowed, bind, fixed, gamepad, kept, keyName, padName, restore, unbind } from './bindings.js';
import { store } from './settings.js';
import { english, tr } from '../i18n.js';
export const ROWS = [
  ['up', english('Run up')], ['left', english('Run left')], ['down', english('Run down')], ['right', english('Run right')], ['sprint', english('Sprint')], ['shoot', english('Shoot, jump')], ['pass', english('Pass, switch player')], ['move', english('Dribble move, steal')],
  ['screen', english('Screen, post up')], ['play', english('Call a play')], ['camera', english('Camera angle')], ['timeout', english('Timeout')], ['pause', english('Pause')]
];
const MAPS = { keys: KEYS, pad: PAD }, nameOf = what => tr(ROWS.find(r => r[0] === what)[1]), el = (tag, ...kids) => { const e = document.createElement(tag); e.append(...kids); return e; };
export class Remap {
  // device: keys or pad. slots: the buttons on the page, as [button, what it is for, its place]. asked: the one that waits for a key. back: called with the device when he leaves
  constructor(app, fresh) {
    this.app = app; this.device = 'keys'; this.slots = []; this.asked = null; this.back = null; adopt(fresh ? null : store('bindings')); $('bdX').onclick = () => this.close(); $('bdR').onclick = () => this.reset();
    for (const k in MAPS) $(k === 'keys' ? 'bdK' : 'bdP').onclick = () => this.draw(k); addEventListener('pointerdown', () => this.stop(), true); // a press anywhere else is a change of mind
  }
  open(device, back) { this.back = back; this.draw(device); this.app.match.show('bindp'); $('bindp').scrollTop = 0; $('bdX').focus({ preventScroll: true }); }
  close() { this.stop(); this.back(this.device); }
  draw(device) {
    this.stop(); this.device = device; this.slots = []; this.say(''); for (const k in MAPS) $(k === 'keys' ? 'bdK' : 'bdP').setAttribute('aria-pressed', k === device);
    $('bdL').replaceChildren(...ROWS.filter(([what]) => MAPS[device][what]).map(([what, name]) => {
      const row = el('div', el('span', tr(name)), ...Array.from({ length: MOST }, (_, i) => { const b = el('button'); b.disabled = fixed(device, what, i); b.onclick = () => this.ask(b, what, i); this.slots.push([b, what, i]); return b; })); row.className = 'bd'; return row;
    })); this.label();
  }
  name(c) { return this.device === 'keys' ? keyName(c, true) : padName(c, (gamepad() || {}).id); }
  // the buttons stay the same ones, so that whoever is on one doesn't lose his place
  label() {
    for (const [b, what, i] of this.slots) {
      const c = MAPS[this.device][what][i], on = this.asked?.b === b, text = on ? tr('Press…') : c == null ? '–' : this.name(c); b.textContent = text; b.classList.toggle('held', on); b.setAttribute('aria-label', tr('{what}, {n}: {key}', { what: nameOf(what), n: i + 1, key: on || c != null ? text : tr('nothing') }));
    }
  }
  say(text) { $('bdN').textContent = text; }
  // --------------------------------------------------------------- waiting for a key. While app.capture is set, input.js and padmenu.js bring it whatever goes down
  ask(b, what, i) { this.stop(); this.asked = { b, what, i }; this.app.capture = this; b.focus({ preventScroll: true }); this.label(); const v = { what: nameOf(what) }; this.say(this.device === 'keys' ? tr('{what}: press a key. Esc changes nothing, and Delete empties this place.', v) : tr('{what}: press a button on the gamepad. Esc on the keyboard changes nothing, and Delete empties this place.', v)); }
  stop() { if (!this.asked) return; this.asked = null; this.app.capture = null; this.label(); this.say(''); }
  key(code) { if (code === 'Escape') this.stop(); else if (code === 'Delete' || code === 'Backspace') this.empty(); else if (this.device === 'keys') this.take(code); }
  button(i) { if (this.device === 'pad') this.take(i); else this.stop(); }
  take(c) {
    const { what, i } = this.asked, { device } = this; if (!allowed(device, c)) { this.say(tr('That one can’t be used. Press another.')); return; }
    const r = bind(device, what, i, c); if (r?.only) { this.say(tr('{what} has nothing but {key}. Press another.', { what: nameOf(r.only), key: this.name(c) })); return; } this.stop(); if (r) this.keep(what, r.from);
  }
  empty() { const { what, i } = this.asked, none = MAPS[this.device][what][i] == null; this.stop(); if (none) return; if (unbind(this.device, what, i)) this.keep(what); else this.say(tr('{what} needs at least one.', { what: nameOf(what) })); }
  // these have changed: remember it, and say what they are now
  keep(...whats) {
    store('bindings', kept()); this.app.input.forget(); this.label();
    this.say(whats.filter(Boolean).map(what => tr('{what}: {keys}.', { what: nameOf(what), keys: MAPS[this.device][what].map(c => this.name(c)).join(tr(' or ')) })).join(' '));
  }
  reset() { this.stop(); restore(this.device); this.keep(); this.say(this.device === 'keys' ? tr('All keys are as they were at first.') : tr('All gamepad buttons are as they were at first.')); }
}
