// Choosing where to practice: an in-game view of each court. From the menu it starts a practice there, and from the pause screen it takes the one that is going on there.
import { $, announce } from '../dom.js';
import { PLACES, placeOf } from '../venue/practice/places.js';
import { store } from './settings.js';
import { tr } from '../i18n.js';
const make = (tag, text) => { const e = document.createElement(tag); if (text) e.textContent = text; return e; };
function preview(id) {
  const path = `assets/courts/${id}.webp`, img = make('img');
  img.alt = ''; img.width = 420; img.height = 240;
  img.src = document.getElementById(path)?.textContent || path;
  return img;
}
export class CourtPanel {
  constructor(app) { this.app = app; $('prac').onclick = () => this.open('menu', 'prac'); $('pcC').onclick = () => this.open('pausep', 'pcC'); }
  // from: the panel to go back to, and by: the button that led here
  open(from, by) { const { match } = this.app; this.draw(from); $('pcX').onclick = () => { match.show(from); $(by).focus({ preventScroll: true }); }; match.show('pracp'); $('pracp').scrollTop = 0; this.now.focus({ preventScroll: true }); }
  draw(from) {
    const { match } = this.app, at = match.opts.court; $('pcL').replaceChildren(...PLACES.map(p => {
      const b = make('button'); b.className = 'pc'; b.append(preview(p.id), make('b', tr(p.name)), make('span', tr(p.says))); b.setAttribute('aria-pressed', p.id === at); if (p.id === at) this.now = b; b.onclick = () => this.choose(p.id, from); return b;
    }));
  }
  choose(id, from) { const { match } = this.app; match.opts.court = id; store('options', match.opts); return from === 'menu' ? match.practice(0) : this.move(id); }
  // the same practice, somewhere else
  async move(id) {
    const { app } = this, { match } = app; if (match.busy) return; $('wL').replaceChildren(); $('wS').textContent = ''; if (await match.enter(id)) { app.G.o.stand = placeOf(id).stand; app.director.snap = true; $('wait').hidden = true; match.resume(); announce(tr(placeOf(id).name)); }
  }
}
