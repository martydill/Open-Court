// The playbook panel: a drawing of every play, which one comes next and for whom. Opened from the coaching panel.
import { $ } from '../dom.js';
import { PLAYS, playOf } from '../game/plays.js';
import { tr } from '../i18n.js';
const el = (tag, name, ...kids) => { const e = document.createElement(tag); if (name) e.className = name; e.append(...kids); return e; };
// what the next play is, in a few words. c: what the coach has called; man: the one it is for
export const nextPlay = (c, man) => { const p = playOf(c.set); return p ? man && p.cast.s ? tr('{play} for {name}', { play: tr(p.name), name: man.name }) : tr(p.name) : man ? tr('A screen for {name}', { name: man.name }) : tr('None'); };
// --------------------------------------------------------------- the drawings
// The hoop is at the top. Everything is in metres, as in plays.js
const n = v => +v.toFixed(2), at = ([x, o]) => `${n(x)} ${n(o)}`, away = (a, b, r) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [a[0] + (b[0] - a[0]) / l * r, a[1] + (b[1] - a[1]) / l * r]; };
const COURT = '<path class="ct" d="M-7.5 -1.2H7.5M-2.44 -1.2V4.19H2.44V-1.2M-1.8 4.19A1.8 1.8 0 0 0 1.8 4.19M-6.69 -1.2V2.75A7.22 7.22 0 0 0 6.69 2.75V-1.2M-.9 -.4H.9"/><circle class="ct" cy="0" r=".25"/>';
const head = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = (b[0] - a[0]) / l * .5, y = (b[1] - a[1]) / l * .5; return `M${at([b[0] - x - y * .6, b[1] - y + x * .6])}L${at(b)}L${at([b[0] - x + y * .6, b[1] - y - x * .6])}`; };
const line = (kind, pts, end) => { const l = pts.slice(); l[0] = away(l[0], l[1], .5); const m = l.length - 1; return `<path class="${kind}" d="M${l.map(at).join('L')}${end || head(l[m - 1], l[m])}"/>`; };
export function drawing(play) {
  const pos = { ...play.steps[0].go }, start = { ...pos }, out = []; let ball = 'h', screen = null; const bar = (from, to, way) => { const w = away([0, 0], [way[0] - to[0], way[1] - to[1]], .6); return line('run', [from, to], `M${at([to[0] - w[1], to[1] + w[0]])}L${at([to[0] + w[1], to[1] - w[0]])}`); };
  for (const s of play.steps) {
    if (s.screen) { const [by, of, to] = s.screen; out.push(bar(pos[by], s.near, to)); pos[by] = s.near; screen = { of, at: s.near }; }
    if (s.pick) { const b = [pos.h[0] + .9, pos.h[1] - .9]; out.push(bar(pos[s.pick], b, s.to), line('run', [pos.h, [b[0] + .5, b[1] + .3], s.to]), line('run', [b, s.out])); pos.h = s.to; pos[s.pick] = s.out; }
    for (const k in s.run) { const l = s.run[k], a = pos[k], z = l.at(-1); let via = l.slice(0, -1); if (screen && screen.of === k) { const [x, o] = screen.at, ux = z[0] - x, uo = z[1] - o, d = Math.hypot(ux, uo), e = (a[0] - x) * -uo + (a[1] - o) * ux < 0 ? -1 : 1; via = [[x - uo / d * e * .9, o + ux / d * e * .9]]; } out.push(line('run', [a, ...via, z])); pos[k] = z; }
    if (s.pass) { const to = s.pass[0]; if (Math.hypot(pos[ball][0] - pos[to][0], pos[ball][1] - pos[to][1]) > .1) out.push(line('pass', [pos[ball], away(pos[to], pos[ball], .55)])); ball = to; }
  }
  const men = Object.entries(start).map(([k, p]) => `<circle class="${k === 's' || k === 'h' && !play.cast.s ? 'star' : 'man'}" cx="${n(p[0])}" cy="${n(p[1])}" r=".42"/>${k === 'h' ? `<circle class="ball" cx="${n(p[0])}" cy="${n(p[1])}" r=".17"/>` : ''}`); return `<svg viewBox="-7.6 -1.3 15.2 10.3" aria-hidden="true">${COURT}${out.join('')}${men.join('')}</svg>`;
}
export class PlayPanel {
  // back: what Done does
  constructor(app) { this.app = app; this.back = null; $('plX').onclick = () => this.back(); }
  open(back) { this.back = back; this.draw(); this.app.match.show('playp'); $('playp').scrollTop = 0; $('plX').focus({ preventScroll: true }); }
  draw() {
    const { G } = this.app, c = G.coaching.calls[0], us = G.team(0), man = us.find(p => p.key === c.play), men = [[null, tr('Whoever suits it')], ...us.map(p => [p.key, p.name])];
    $('plF').replaceChildren(...men.map(([key, text], i) => this.button(el('button', '', text), key === (man ? man.key : null), () => { G.coaching.call(0, { play: key }); this.draw(); $('plF').children[i].focus({ preventScroll: true }); })));
    const none = el('button', 'play', el('b', '', man ? tr('A screen for {name}', { name: man.name }) : tr('No play')), el('span', '', man ? tr('He gets the ball, and somebody comes to screen for him.') : tr('They play as they see fit.'))), all = [[none, ''], ...PLAYS.map(p => { const d = el('div', 'dg'); d.innerHTML = drawing(p); return [el('button', 'play', d, el('b', '', tr(p.name)), el('span', '', tr(p.about))), p.id]; })];
    $('plL').replaceChildren(...all.map(([b, id], i) => this.button(b, id === c.set, () => { G.coaching.call(0, { set: id }); if (id) G.plays.last = id; this.draw(); $('plL').children[i].focus({ preventScroll: true }); })));
  }
  button(b, on, pick) { b.setAttribute('aria-pressed', on); b.onclick = pick; return b; }
}
