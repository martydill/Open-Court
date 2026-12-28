// The sound page: how loud everything is, and each kind of sound by itself. Opened from the options and from the pause screen.
import { isOn, play, sound, volumes } from '../audio.js';
import { $ } from '../dom.js';
import { VOLUMES, loadVolumes, store } from './settings.js';
import { tr } from '../i18n.js';
// each slider: its element, and what is played when it is let go
const SLIDERS = { all: ['vA', 'bounce'], court: ['vC', 'bounce', 'swish'], crowd: ['vF', 'yay'], music: ['vM', 'riff'], signals: ['vS', 'whistle'] }, GAP = .25;
export class SoundPanel {
  // from: the page it was opened from. now: the example being played
  constructor(app, fresh) {
    this.app = app; this.v = loadVolumes(fresh); this.from = null; this.now = null; this.last = 0; volumes(this.v); this.show();
    $('sdM').onclick = () => this.open('optp'); $('sdP').onclick = () => this.open('pausep'); $('soX').onclick = () => this.close(); $('soR').onclick = () => { Object.assign(this.v, VOLUMES); this.keep(); this.show(); this.example('all'); };
    for (const k in SLIDERS) { const e = $(SLIDERS[k][0]); e.oninput = () => { this.v[k] = Math.round(+e.value); this.say(k); volumes(this.v); }; e.onchange = () => { this.keep(); this.example(k); }; }
  }
  keep() { volumes(this.v); store('volumes', this.v); }
  say(k) { const e = $(SLIDERS[k][0]), text = this.v[k] ? tr('{n}%', { n: this.v[k] }) : tr('Off'); $(SLIDERS[k][0] + 'o').textContent = text; e.setAttribute('aria-valuetext', text); }
  show() { for (const k in SLIDERS) { $(SLIDERS[k][0]).value = this.v[k]; this.say(k); } }
  // On the menu the music is its own example
  example(k) { if (k === 'music' && this.app.mode === 'menu') return; const t = performance.now() / 1000; if (!isOn() || t - this.last < GAP) return; this.last = t; if (this.now) this.now.stop(.1); const [, name, then] = SLIDERS[k]; this.now = play(name, { v: 1 }); if (then) setTimeout(() => play(then, { v: 1 }), 350); }
  open(from) { this.from = from; try { if ($('sd').checked) sound(true); } catch (e) { } this.app.match.show('soundp'); $('soundp').scrollTop = 0; $('soX').focus({ preventScroll: true }); }
  close() { const { from } = this; this.from = null; this.app.match.show(from); $(from === 'optp' ? 'sdM' : 'sdP').focus({ preventScroll: true }); }
}
