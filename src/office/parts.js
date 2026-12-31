// The pieces the office screens are built from.
import { badge, deep, ink } from '../ui.js';
import { POS } from '../game/league.js';
import { grade } from '../league/people.js';
import { DTD } from '../league/medical.js';
import { nth } from '../game/log.js';
import { num, tr } from '../i18n.js';
// an element: h('div', { class: 'x', onclick: fn }, child, [more], 'text')
export function h(tag, props, ...kids) {
  const e = document.createElement(tag); for (const k in props) { const v = props[k]; if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k.startsWith('on')) e[k] = v; else if (k.startsWith('--')) e.style.setProperty(k, v); else if (k === 'value' || k === 'checked' || k === 'disabled') e[k] = v; else e.setAttribute(k, v === true ? '' : v); } add(e, kids); return e;
}
const add = (e, kids) => { for (const k of kids) if (Array.isArray(k)) add(e, k); else if (k != null && k !== false) e.append(k); };
// put these in place of whatever an element holds
export const fill = (e, ...kids) => { e.replaceChildren(); add(e, kids); };
export const btn = (text, onclick, cls = '', more = {}) => h('button', { type: 'button', class: cls, onclick, ...more }, text);
export const tint = t => { const d = deep(t); return { '--k': d, '--i': ink(d) }; };
export const logo = (t, px) => badge(t, px);
export const full = p => `${p.first} ${p.name}`, short = p => `${p.first[0]}. ${p.name}`;
export const f1 = v => num(v, 1), pc = v => num(v * 100, 1), signed = v => (v > 0 ? '+' : '') + v;
export const plus = v => (v > .049 ? '+' : '') + num(+v.toFixed(1) || 0, 1); // the same with one decimal, always
export const rank = n => tr('{nth}##place', { nth: nth(n), n }), of = (n, all) => tr('{n} of {all}', { n, all }); // 3rd, and 3 of 30
export const score = v => tr('{word} ({n} of 100)', v); // a word for how good something is, and the number behind it
export const tier = v => v >= 87 ? 'q5' : v >= 82 ? 'q4' : v >= 77 ? 'q3' : v >= 72 ? 'q2' : 'q1';
export const ovr = v => h('b', { class: 'ovr ' + tier(v) }, String(v));
export const section = (title, ...kids) => h('section', { class: 'box' }, title && h('h3', null, title), ...kids);
export const empty = text => h('p', { class: 'none' }, text);
export const tag = (text, kind = '') => h('span', { class: 'tag ' + kind }, text);
// a bar from 0 to 1. The number it stands for is always written beside it
export const meter = (v, kind = '') => h('i', { class: 'bar1 ' + kind, 'aria-hidden': 'true' }, h('u', { style: `transform:scaleX(${Math.max(0, Math.min(1, v)).toFixed(3)})` }));
export const fact = (label, value, note) => h('div', { class: 'fact' }, h('small', null, label), h('b', null, value), note && h('span', null, note));
// buttons of which one is chosen: [[value, label]]
export const seg = (items, value, pick, label) => h('div', { class: 'seg', role: 'group', 'aria-label': label }, items.map(([v, t, off]) => h('button', { type: 'button', 'aria-pressed': String(v === value), disabled: !!off, onclick: () => pick(v) }, t)));
export const select = (items, value, pick, label) => h('select', { 'aria-label': label, onchange: e => pick(items[e.target.selectedIndex][0]) }, items.map(([v, t]) => { const o = h('option', null, t); o.selected = v === value; return o; }));
// A table. cols: [{ t: heading, v: row => what to sort by, c: row => what to show, n: a number, w: css class }]. most: how many rows to show at the most
export function table(cols, rows, { by = null, state = {}, row = null, label = '', cls = '', most = Infinity } = {}) {
  const box = h('div', { class: 'tbl ' + cls }), style = k => `${k.n ? 'n ' : ''}${k.w || ''}`;
  if (state.by === undefined) state.by = by;
  const draw = () => {
    const c = cols[state.by], up = state.up ?? (c?.v && rows.length && typeof c.v(rows[0]) === 'string');
    // Text starts at A, numbers at the highest. Unknown values stay at the end either way.
    const list = c?.v ? rows.slice().sort((a, b) => {
      const x = c.v(a), y = c.v(b);
      if (x == null || y == null) return (x == null) - (y == null);
      return (typeof x === 'string' ? x.localeCompare(y) : x - y) * (up ? 1 : -1);
    }) : rows;
    const sort = i => { state.up = state.by === i ? !up : undefined; state.by = i; draw(); box.scrollTop = 0; };
    const head = cols.map((k, i) => h('th', { class: style(k), scope: 'col', 'aria-sort': i === state.by ? up ? 'ascending' : 'descending' : null }, k.v ? btn(k.t, () => sort(i), '', { title: k.tip }) : k.t));
    const body = list.slice(0, most).map((r, i) => h('tr', row ? row(r, i) : null, cols.map(k => {
      const v = k.c ? k.c(r, i) : k.v(r) ?? '-'; return h('td', { class: style(k) }, typeof v === 'number' ? String(v) : v);
    })));
    box.replaceChildren(h('table', { 'aria-label': label }, h('thead', null, h('tr', null, head)), h('tbody', null, body)));
  };
  draw(); return box;
}
// A man's picture in a club's home shirt. His number stands in until it has been taken
export function portrait(app, p, team, px) {
  const e = h('span', { class: 'face', style: `width:${px}px;height:${px}px`, 'aria-hidden': 'true', ...tint(team) }, h('em', { style: `font-size:${px * .42}px` }, p.num)), put = url => { e.replaceChildren(h('img', { src: url, alt: '' })); }; put.wanted = () => e.isConnected; const had = app.portraits.get(p, team, put); if (had) put(had); return e;
}
// what is wrong with a man, in a word
export const hurt = p => p.inj && tag(p.inj.dtd ? p.inj.play ? tr('Playing hurt') : tr('Day to day') : p.inj.days > 13 ? tr('Out {n} wk', { n: Math.round(p.inj.days / 7) }) : tr('Out {n} d', { n: Math.ceil(p.inj.days) }), p.inj.days > DTD ? 'bad' : 'warn');
export const place = p => tr(POS[p.pos]);
export const potential = (L, p) => L.people.age(p) < 26 ? grade(p.pot) : '-';
export const moodWord = v => v >= 75 ? tr('Very happy') : v >= 58 ? tr('Content') : v >= 42 ? tr('Unsettled') : v >= 25 ? tr('Unhappy') : tr('Wants out');
export const moodKind = v => v >= 58 ? 'good' : v >= 42 ? '' : v >= 25 ? 'warn' : 'bad';
