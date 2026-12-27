// The sound page: how loud everything is, and each kind of sound by itself. Opened from the options and from the pause screen.
import { isOn, play, sound, volumes } from '../audio.js';
import { $ } from '../dom.js';
import { VOLUMES, loadVolumes, store } from './settings.js';
import { tr } from '../i18n.js';
// each slider: its element, and what is played when it is let go
const SLIDERS = { all: ['vA', 'bounce'], court: ['vC', 'bounce', 'swish'], crowd: ['vF', 'yay'], music: ['vM', 'riff'], signals: ['vS', 'whistle'] }, GAP = .25;
export class SoundPanel {
  // was: whether the sound was on before the page was opened, as it isn't on the menu until the first game. now: the example being played
  constructor(app, fresh) {
    this.app = app; this.v = loadVolumes(fresh); this.from = null; this.was = false; this.now = null; this.last = 0; volumes(this.v); this.show();
    $('sdM').onclick = () => this.open('optp'); $('sdP').onclick = () => this.open('pausep'); $('soX').onclick = () => this.close(); $('soR').onclick = () => { Object.assign(this.v, VOLUMES); this.keep(); this.show(); this.example('all'); };
    for (const k in SLIDERS) { const e = $(SLIDERS[k][0]); e.oninput = () => { this.v[k] = Math.round(+e.value); this.say(k); volumes(this.v); }; e.onchange = () => { this.keep(); this.example(k); }; }
  }
  keep() { volumes(this.v); store('volumes', this.v); }
  say(k) { const e = $(SLIDERS[k][0]), text = this.v[k] ? tr('{n}%', { n: this.v[k] }) : tr('Off'); $(SLIDERS[k][0] + 'o').textContent = text; e.setAttribute('aria-valuetext', text); }
  show() { for (const k in SLIDERS) { $(SLIDERS[k][0]).value = this.v[k]; this.say(k); } }
  // the switch on this page, which does the same as the ones in the options and on the pause screen. Here it can be heard at once, wherever he came from
  toggle(on) { if (this.from) try { sound(on); } catch (e) { } }
  example(k) { const t = performance.now() / 1000; if (!isOn() || t - this.last < GAP) return; this.last = t; if (this.now) this.now.stop(.1); const [, name, then] = SLIDERS[k]; this.now = play(name, { v: 1 }); if (then) setTimeout(() => play(then, { v: 1 }), 350); }
  open(from) { this.from = from; this.was = isOn(); this.toggle($('sd').checked); this.app.match.show('soundp'); $('soundp').scrollTop = 0; $('soX').focus({ preventScroll: true }); }
  close() { const { from } = this; this.from = null; if (from === 'optp' && !this.was && isOn()) sound(false); this.app.match.show(from); $(from === 'optp' ? 'sdM' : 'sdP').focus({ preventScroll: true }); }
}
