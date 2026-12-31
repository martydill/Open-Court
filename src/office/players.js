// Everyone in the current league, or in the rosters the editor is working on.
import { POSN, TEAMS } from '../game/league.js';
import { tr } from '../i18n.js';
import { height, weight } from '../units.js';
import { btn, empty, fill, full, h, ovr, place, select, table } from './parts.js';
import { ageCol, ratingCols } from './squad.js';
import { range } from './draft.js';

const fold = name => name.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/’/g, "'").replace(/\s+/g, ' ');

export function players(O, L) {
  return directory(L.people.all, p => p.tid, p => O.player(p), O.state('players'), L);
}

export function directory(men, team, pick, state, L = null) {
  const names = new Map(), clubs = new Map(), estimates = new Map();
  for (const p of men) {
    const t = team(p);
    names.set(p, fold(full(p)));
    clubs.set(p, t === -2 ? tr('Draft prospect') : t === -1 ? tr('Free agent') : TEAMS[t].nick);
    // Use the upper end of the scouting estimate for both sorting and filtering.
    if (t === -2) estimates.set(p, L.draft.view(p).now);
  }
  const overall = p => estimates.get(p)?.[1] ?? p.ovr;
  const age = L ? ageCol(L) : { t: tr('Age'), n: 1, v: p => p.age };
  const cols = [
    { t: tr('Player'), w: 'pname', v: full, c: p => btn(full(p), () => pick(p), 'nm1') },
    { t: tr('Ovr'), tip: tr('Overall rating'), n: 1, v: overall, c: p => estimates.has(p) ? range(estimates.get(p)) : ovr(p.ovr) },
    { t: tr('Club'), v: p => clubs.get(p) },
    { t: tr('Position'), v: place }
  ];
  // Setting the first or removing the last custom age in Edit shifts the columns after Position.
  const ages = !!L || men.some(p => p.age != null);
  if (state.ages !== ages && state.by >= cols.length) {
    if (!ages && state.by === cols.length) { state.by = 1; state.up = false; }
    else state.by += ages ? 1 : -1;
  }
  state.ages = ages;
  if (ages) cols.push(age);
  cols.push(
    { t: tr('Height'), n: 1, v: p => p.s, c: p => height(p.s) },
    { t: tr('Weight'), n: 1, v: p => p.lb, c: p => weight(p.lb) },
    { t: tr('Style'), v: p => tr(p.arch) },
    { t: '#', tip: tr('Number'), n: 1, v: p => estimates.has(p) ? null : +p.num, c: p => estimates.has(p) ? '-' : p.num },
    ...ratingCols()
  );
  const count = h('b', { role: 'status' }), results = h('div');
  const filters = playerFilters(state, ages, !!L, draw);
  function draw() {
    const { query, tid, pos, minAge, maxAge, minOvr, maxOvr } = state.filters, name = fold(query);
    const error = filters.error();
    const list = error ? [] : men.filter(p =>
      (!name || names.get(p).includes(name)) &&
      (tid == null || team(p) === tid) && (pos == null || p.pos === pos) &&
      within(age.v(p), minAge, maxAge) && within(overall(p), minOvr, maxOvr));
    count.textContent = list.length === men.length ? tr({ one: '{n} player', other: '{n} players' }, { n: men.length }) : tr('{n} of {all} players', { n: list.length, all: men.length });
    if (!list.length) return fill(results, empty(error || tr('No matching players')));
    const grid = table(cols, list, { by: 1, state, cls: 'first', label: tr('All players'), row: L ? p => ({ class: p.tid === L.s.user ? 'me' : '' }) : null });
    const across = results.querySelector('.tbl')?.scrollLeft || 0;
    fill(results, grid); grid.scrollLeft = across;
  }
  draw();
  return h('div', { class: 'directory' }, filters.bar, h('div', { class: 'matches' }, count, h('p', { class: 'note' }, tr('Press a heading to sort. Scroll sideways for more ratings.'))), results);
}

// Unset ages belong in the full list but never match a specific age range.
const within = (value, low, high) => (low == null && high == null) || (value != null && (low == null || value >= low) && (high == null || value <= high));

function playerFilters(state, ages, league, draw) {
  const f = state.filters ||= { query: '' };
  if (!ages) f.minAge = f.maxAge = null;
  const teams = [[null, tr('All teams')], [-1, tr('Free agents')]];
  if (league) teams.push([-2, tr('Prospects')]);
  teams.push(...TEAMS.map(t => [t.id, `${t.city} ${t.nick}`]).sort((a, b) => a[1].localeCompare(b[1])));
  const positions = [[null, tr('Every position')], ...POSN.map((name, i) => [i, tr(name)])];
  const change = (key, value) => { f[key] = value; draw(); };
  const search = h('input', { type: 'search', 'aria-label': tr('Search by name'), placeholder: tr('Search by name'), autocomplete: 'off', spellcheck: 'false', value: f.query, oninput: () => change('query', search.value) });
  const club = select(teams, f.tid ?? null, t => change('tid', t), tr('Team'));
  const position = select(positions, f.pos ?? null, pos => change('pos', pos), tr('Position'));
  const numbers = [];
  const bound = (key, label, placeholder) => {
    const input = h('input', { type: 'number', inputmode: 'numeric', min: 0, max: 99, 'aria-label': label, placeholder, value: f[key] ?? '', oninput: e => change(key, e.target.value === '' ? null : +e.target.value) });
    numbers.push(input); return input;
  };
  const pair = (low, high) => h('div', { class: 'limits' }, low, h('span', { 'aria-hidden': 'true' }, '–'), high);
  const age = ages ? pair(bound('minAge', tr('Minimum age'), tr('Min')), bound('maxAge', tr('Maximum age'), tr('Max'))) : h('span', { class: 'unset' }, tr('Decided by the league'));
  const rating = pair(bound('minOvr', tr('Minimum overall rating'), tr('Min')), bound('maxOvr', tr('Maximum overall rating'), tr('Max')));
  const clear = btn(tr('Clear filters'), () => {
    search.value = ''; club.selectedIndex = position.selectedIndex = 0;
    for (const input of numbers) input.value = '';
    Object.assign(f, { query: '', tid: null, pos: null, minAge: null, maxAge: null, minOvr: null, maxOvr: null });
    draw();
  }, 'quiet');
  const field = (label, control) => h('div', null, h('span', null, label), control);
  const bar = h('div', { class: 'playerFilters' }, field(tr('Player'), search), field(tr('Team'), club), field(tr('Position'), position), field(tr('Age'), age), field(tr('Overall rating'), rating), clear);
  function error() {
    if (numbers.some(input => input.validity && !input.validity.valid)) return tr('Use whole numbers from 0 to 99.');
    if (f.minAge != null && f.maxAge != null && f.minAge > f.maxAge) return tr('Minimum age exceeds maximum age.');
    if (f.minOvr != null && f.maxOvr != null && f.minOvr > f.maxOvr) return tr('Minimum rating exceeds maximum rating.');
    return '';
  }
  return { bar, error };
}
