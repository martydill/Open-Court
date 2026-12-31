// The match-ups panel: which of his five guards each opponent, and how closely. Opened from the coaching panel.
import { $ } from '../dom.js';
import { POS } from '../game/league.js';
import { described } from '../game/traits.js';
import { english, tr } from '../i18n.js';
const NEAR = [['loose', english('Give room')], ['', english('Normal')], ['tight', english('Tight')]];
const el = (tag, name, ...kids) => { const e = document.createElement(tag); if (name) e.className = name; e.append(...kids); return e; };
export class MatchPanel {
  // back: what Done does
  constructor(app) { this.app = app; this.back = null; $('muX').onclick = () => this.back(); $('muR').onclick = () => { app.G.matchups.reset(0); this.draw(); $('muX').focus({ preventScroll: true }); }; }
  open(back) { this.back = back; this.draw(); this.app.match.show('matchp'); $('matchp').scrollTop = 0; $('muX').focus({ preventScroll: true }); }
  draw() { const { G } = this.app; $('muR').disabled = G.matchups.plain; $('muN').textContent = G.zone.on(0) ? tr('You are in a zone, where nobody has a man of his own. What you choose here counts when you leave it.') : ''; $('muL').replaceChildren(...G.team(1).map(q => this.row(q))); }
  // what is worth knowing about a man before you choose who guards him
  about(q) { return [tr({ one: '{position}, {n} point, three-point {three}, finishing {fin}', other: '{position}, {n} points, three-point {three}, finishing {fin}' }, { position: tr(POS[q.pl.pos]), n: q.st.pts, three: q.a.three, fin: q.a.fin }), ...described(q.pl).map(([name]) => name)].join(', '); }
  row(q) {
    const { G } = this.app, M = G.matchups, us = G.team(0), who = el('select'), near = el('div', 'seg'); who.setAttribute('aria-label', tr('Who guards {name}', { name: q.name })); near.setAttribute('role', 'group'); near.setAttribute('aria-label', tr('How closely to guard {name}', { name: q.name }));
    for (const p of us) { const o = el('option', '', tr('{name}, {position}, defense {n}', { name: p.name, position: tr(POS[p.pl.pos]), n: p.a.def })); o.value = p.key; who.append(o); } who.value = us[M.order(0).indexOf(q.role)].key; who.onchange = () => { M.assign(0, q, us.find(p => p.key === who.value)); this.draw(); this.again(q, 0); };
    for (const [i, [v, text]] of NEAR.entries()) { const b = el('button', '', tr(text)); b.setAttribute('aria-pressed', v === (M.near[0][q.key] || '')); b.onclick = () => { M.play(0, q, v); this.draw(); this.again(q, i + 1); }; near.append(b); } return el('div', 'mu', el('h3', '', q.name), el('p', 'note', this.about(q)), who, near);
  }
  // the page was drawn anew: put him back on the control he used. i: 0 is the list, then the buttons
  again(q, i) { const [, , who, near] = $('muL').children[q.role].children; (i ? near.children[i - 1] : who).focus({ preventScroll: true }); }
}
