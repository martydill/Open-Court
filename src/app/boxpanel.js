// The box score of the game being played, opened from the pause menu and from the results of a game.
import { $ } from '../dom.js';
import { h, section, short, tint } from '../office/parts.js';
const HEAD = [['Min', 'Minutes on the floor'], ['Pts', 'Points'], ['FG', 'Field goals'], ['3P', 'Threes'], ['FT', 'Free throws'], ['Reb', 'Rebounds'], ['Ast', 'Assists'], ['Stl', 'Steals'], ['Blk', 'Blocks'], ['TO', 'Turnovers'], ['PF', 'Personal fouls']];
const clock = s => { const n = Math.round(s); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
const cells = r => [`${r.fgm}-${r.fga}`, `${r.tpm}-${r.tpa}`, `${r.ftm}-${r.fta}`, r.reb, r.ast, r.stl, r.blk, r.tov, r.pf], numbers = r => [clock(r.time), r.pts, ...cells(r)];
// everybody of team t who has played, as { ...line, time, on }: the starters by position, then the others by how long they have been on. on: he is on the floor now
export function linesOf(G, t) {
  const { bench } = G, first = bench.starters[t], rank = q => { const i = first.indexOf(q.pl); return i < 0 ? 9 : i; };
  return Object.values(bench.box).filter(q => bench.pool[t].includes(q.pl)).map(q => ({ ...q, time: bench.time[q.pl.key] || 0, on: !!bench.on(q.pl) })).filter(q => q.on || q.time > 0 || first.includes(q.pl)).sort((a, b) => rank(a) - rank(b) || b.time - a.time);
}
// the whole team's. The minutes are left out, as they only add up to five times the clock
export const totalOf = l => l.reduce((o, r) => { for (const k in r) if (typeof r[k] === 'number') o[k] = (o[k] || 0) + r[k]; return o; }, {});
// what the referees have counted against team t in this period
export function foulWords(G, t) { const n = G.fouls.count(t), when = G.per > G.quarters ? 'in overtime' : G.quarters === 2 ? 'this half' : 'this quarter'; return `Team fouls ${when}: ${n}.${!G.over && G.fouls.bonus(t) ? ' The next one gives free throws.' : ''}`; }
// The table is wider than a phone. It can be focused, so that the arrow keys scroll it
function side(G, t) {
  const team = G.T[t], l = linesOf(G, t), starters = l.filter(r => G.bench.starters[t].includes(r.pl)).length, row = (r, i) => h('tr', { class: `${r.on ? 'on1' : ''}${i === starters - 1 && l[i + 1] ? ' cut' : ''}` }, h('th', { scope: 'row' }, short(r.pl), G.bench.out.has(r.pl.key) ? h('small', null, 'Out of the game') : r.on && !G.over ? h('small', null, 'On the floor') : null), numbers(r).map((x, j) => h('td', { class: j === 1 ? 'hi' : '' }, String(x)))), sum = totalOf(l);
  return section(`${team.nick} ${G.score[t]}`, h('p', { class: 'note' }, foulWords(G, t)), h('div', { class: 'tbl', tabindex: 0, role: 'group', 'aria-label': `${team.nick} box score`, ...tint(team) }, h('table', { class: 'stat box2', 'aria-label': `${team.city} ${team.nick}` }, h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Player'), HEAD.map(([k, what]) => h('td', { role: 'columnheader', title: what }, k)))), h('tbody', null, l.map(row), h('tr', { class: 'sum' }, h('th', { scope: 'row' }, 'Team'), h('td'), [sum.pts, ...cells(sum)].map((x, j) => h('td', { class: j ? '' : 'hi' }, String(x))))))));
}
export class BoxPanel {
  constructor(app) { this.app = app; $('bx1').onclick = () => this.open('pausep', 'bx1'); $('bx2').onclick = () => this.open('endp', 'bx2'); }
  // from: the panel to go back to. by: the button that was pressed
  open(from, by) { const { match, G } = this.app; $('bxL').replaceChildren(side(G, 0), side(G, 1)); $('bxX').onclick = () => { match.show(from); $(by).focus({ preventScroll: true }); }; match.show('boxp'); $('boxp').scrollTop = 0; $('bxX').focus({ preventScroll: true }); }
}
