// The playbook panel: a drawing of every play the club has, section by section, which one comes next and for whom. Opened from the coaching panel.
import { $ } from '../dom.js';
import { isThrow, playOf, slot } from '../game/plays.js';
import { SECTIONS, bookOf } from '../game/playbook.js';
import { clubWords, tr } from '../i18n.js';
const el = (tag, name, ...kids) => { const e = document.createElement(tag); if (name) e.className = name; e.append(...kids); return e; };
// What the next play is, in a few words, and the one for the next throw-in if there is one. c: what the coach has called; man: the one it is for
const forHim = (p, man) => man && p.cast.s ? tr('{play} for {name}', { play: tr(p.name), name: man.name }) : tr(p.name);
export const nextPlay = (c, man) => { const p = playOf(c.set), q = playOf(c.inb), next = p ? forHim(p, man) : man ? tr('A screen for {name}', { name: man.name }) : ''; return q ? next ? tr('{set}. Throw-in: {other}', { set: next, other: forHim(q, man) }) : tr('Throw-in: {set}', { set: forHim(q, man) }) : next || tr('None'); };
// --------------------------------------------------------------- the drawings
// The hoop is at the top. Everything is in metres, as in playbook.js
const n = v => +v.toFixed(2), at = ([x, o]) => `${n(x)} ${n(o)}`, gap = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), away = (a, b, r) => { const l = gap(a, b) || 1; return [a[0] + (b[0] - a[0]) / l * r, a[1] + (b[1] - a[1]) / l * r]; };
const COURT = '<path class="ct" d="M-7.5 -1.2H7.5M-2.44 -1.2V4.19H2.44V-1.2M-1.8 4.19A1.8 1.8 0 0 0 1.8 4.19M-6.69 -1.2V2.75A7.22 7.22 0 0 0 6.69 2.75V-1.2M-.9 -.4H.9"/><circle class="ct" cy="0" r=".25"/>';
const VIEW = { base: '-7.6 -2.8 15.2 11.8', side: '-7.6 -1.3 16.4 10.3' }; // the part of the floor a drawing shows: with room for whoever throws it in, or just the half
const head = (a, b) => { const l = gap(a, b) || 1, x = (b[0] - a[0]) / l * .5, y = (b[1] - a[1]) / l * .5; return `M${at([b[0] - x - y * .6, b[1] - y + x * .6])}L${at(b)}L${at([b[0] - x + y * .6, b[1] - y - x * .6])}`; };
const line = (kind, pts, end) => { const l = pts.slice(); l[0] = away(l[0], l[1], .5); const m = l.length - 1; return `<path class="${kind}" d="M${l.map(at).join('L')}${end || head(l[m - 1], l[m])}"/>`; };
// a run that ends in a bar, across the way he opens
const bar = (from, to, way) => { const w = away([0, 0], [way[0] - to[0], way[1] - to[1]], .6); return line('run', [from, to], `M${at([to[0] - w[1], to[1] + w[0]])}L${at([to[0] + w[1], to[1] - w[0]])}`); };
export function drawing(play) {
  const pos = { ...play.steps[0].go }, start = { ...pos }, out = [], { steps } = play; let ball = 'h', screens = []; const go = (k, to, via = []) => { if (gap(pos[k], to) > .7) out.push(line('run', [pos[k], ...via, to])); pos[k] = to; };
  steps.forEach((s, i) => {
    if (i) for (const k in s.go) go(k, s.go[k]);
    if (s.screen) screens = s.screen.map(([by, of, to, near]) => { if (gap(pos[by], near) > .3) out.push(bar(pos[by], near, to)); else { const w = away([0, 0], [to[0] - near[0], to[1] - near[1]], .7); out.push(`<path class="run" d="M${at([near[0] - w[1], near[1] + w[0]])}L${at([near[0] + w[1], near[1] - w[0]])}"/>`); } pos[by] = near; return { of, at: near }; });
    if (s.pick) { const a = pos[ball], u = away([0, 0], [s.to[0] - a[0], s.to[1] - a[1]], 1), b = [a[0] + u[0] * 1.2, a[1] + u[1] * 1.2 - .3], end = s.out || [s.to[0] * .25, 1.3]; out.push(bar(pos[s.pick], b, s.to)); go(ball, s.to, [[b[0], b[1] + .8]]); pos[s.pick] = b; go(s.pick, end); }
    for (const k in s.run) { const l = s.run[k], a = pos[k], z = l.at(-1); let via = l.slice(0, -1); const c = l.length < 2 && screens.find(c => c.of === k); if (c) { const [x, o] = c.at, ux = z[0] - x, uo = z[1] - o, d = Math.hypot(ux, uo) || 1, e = (a[0] - x) * -uo + (a[1] - o) * ux < 0 ? -1 : 1; via = [[x - uo / d * e * .9, o + ux / d * e * .9]]; } go(k, z, via); }
    if (s.hand) { const to = away(pos[ball], pos[s.hand], .6); go(s.hand, to); ball = s.hand; } if (s.drive) go(ball, [0, 1]);
    if (s.pass && !(s.or && steps[i + 1].pass)) { const to = s.pass.find(k => k !== ball); if (gap(pos[ball], pos[to]) > 1.1) out.push(line('pass', [pos[ball], away(pos[to], pos[ball], .55)])); ball = to; } if (s.then && steps[i + 1]) for (const k in s.then) go(k, s.then[k]);
  });
  const men = Object.entries(start).map(([k, p]) => `<circle class="${k === 's' || k === 'h' && !play.cast.s ? 'star' : 'man'}" cx="${n(p[0])}" cy="${n(p[1])}" r=".42"/>${k === 'h' ? `<circle class="ball" cx="${n(p[0])}" cy="${n(p[1])}" r=".17"/>` : ''}`); return `<svg viewBox="${VIEW[play.kind] || '-7.6 -1.3 15.2 10.3'}" aria-hidden="true">${COURT}${out.join('')}${men.join('')}</svg>`;
}
export class PlayPanel {
  // back: what Done does. kind: the section that is shown
  constructor(app) { this.app = app; this.back = null; this.kind = 'half'; $('plX').onclick = () => this.back(); }
  // it opens where the play he has called is, or at what could be run now
  open(back) { const { G } = this.app, c = G.coaching.calls[0], p = playOf(c.set || c.inb); this.back = back; this.kind = p ? p.kind : G.plays.kind(0); this.draw(); this.app.match.show('playp'); $('playp').scrollTop = 0; $('plX').focus({ preventScroll: true }); }
  draw() {
    const { G } = this.app, c = G.coaching.calls[0], us = G.team(0), man = us.find(p => p.key === c.play), men = [[null, tr('Whoever suits it')], ...us.map(p => [p.key, p.name])], { kind } = this, book = bookOf(G.T[0]), key = slot(kind), set = playOf(c[key]), here = set && set.kind === kind ? set.id : '';
    this.row('plF', men, man ? man.key : null, key => G.coaching.call(0, { play: key })); this.row('plK', SECTIONS.map(([k, text]) => [k, tr(text)]), kind, k => { this.kind = k; }); $('plN').textContent = tr('{team} have {n} plays in their book, {of} of them here.', { ...clubWords(G.T[0]), n: book.length, of: book.filter(p => p.kind === kind).length });
    const none = isThrow(kind) ? el('button', 'play', el('b', '', tr('No play')), el('span', '', tr('It goes to whoever gets free.'))) : el('button', 'play', el('b', '', man ? tr('A screen for {name}', { name: man.name }) : tr('No play')), el('span', '', man ? tr('He gets the ball, and somebody comes to screen for him.') : tr('They play as they see fit.')));
    const all = [[none, ''], ...book.filter(p => p.kind === kind).map(p => { const d = el('div', 'dg'); d.innerHTML = drawing(p); return [el('button', 'play', d, el('b', '', tr(p.name)), el('span', '', tr(p.about))), p.id]; })];
    $('plL').replaceChildren(...all.map(([b, id], i) => this.button(b, id === here, () => { G.coaching.call(0, { [key]: id }); if (id) G.plays.last[kind] = id; this.draw(); $('plL').children[i].focus({ preventScroll: true }); })));
  }
  row(id, list, now, pick) { $(id).replaceChildren(...list.map(([v, text], i) => this.button(el('button', '', text), v === now, () => { pick(v); this.draw(); $(id).children[i].focus({ preventScroll: true }); }))); }
  button(b, on, pick) { b.setAttribute('aria-pressed', on); b.onclick = pick; return b; }
}
