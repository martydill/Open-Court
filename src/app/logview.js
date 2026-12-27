// The play-by-play as tables, one for each quarter.
import { h, fill, seg, select, tint } from '../office/parts.js';
import { periodName } from '../game/log.js';
import { clockText } from './hud.js';
import { english, tr } from '../i18n.js';
// what has to be known about a game on the floor, now or once it is over: the lines, whose they are, and how many periods there were to be
export const sheetOf = G => ({ list: G.log.list, sides: G.T, quarters: G.quarters });
const MODES = [['all', english('Every play')], ['score', english('Baskets only')]];
const row = (sides, l) => h('tr', { class: l.score ? 'lgb' : '' }, h('td', { class: 'lgt' }, clockText(l.clock)), h('td', { class: 'lgw' }, l.team == null ? null : h('b', { ...tint(sides[l.team]) }, sides[l.team].abbr)), h('td', { class: 'lgp' }, l.txt), [0, 1].map(i => h('td', { class: `lgn${l.score && (l.end || l.team === i) ? ' lgx' : ''}` }, l.score ? String(l.score[i]) : '')));
const period = (sides, name, l) => h('section', null, h('h3', null, name), h('table', { class: 'log1', 'aria-label': name }, h('thead', null, h('tr', null, h('th', { class: 'lgt' }, tr('Left##time')), h('th', { class: 'lgw' }, tr('Team')), h('th', { class: 'lgp' }, tr('Play##log')), sides.map(t => h('th', { class: 'lgn' }, t.abbr)))), h('tbody', null, l.map(x => row(sides, x)))));
// sheet: from sheetOf. at: what is chosen, { mode, team }, kept from one time to the next. latest: start with what happened last, for a game that is still going on
export function gameLog({ list, sides, quarters }, at = {}, latest = false) {
  const box = h('div', { class: 'logs1' }), draw = () => {
    at.mode ||= 'all'; at.team ??= null; const l = list.filter(x => x.end || (at.team == null || x.team === at.team) && (at.mode === 'all' || x.score)), some = l.some(x => !x.end), pers = [...new Set(l.map(x => x.per))]; if (latest) { l.reverse(); pers.reverse(); }
    fill(box, h('div', { class: 'pick1' }, seg(MODES.map(([k, text]) => [k, tr(text)]), at.mode, m => { at.mode = m; draw(); box.querySelector('.seg [aria-pressed=true]')?.focus({ preventScroll: true }); }, tr('What to show')), select([[null, tr('Both teams')], ...sides.map((t, i) => [i, t.nick])], at.team, t => { at.team = t; draw(); box.querySelector('select')?.focus({ preventScroll: true }); }, tr('Team'))),
      some ? pers.map(p => period(sides, periodName(p, quarters), l.filter(x => x.per === p))) : h('p', { class: 'none' }, tr('Nothing yet.')));
  }; draw(); return box;
}
