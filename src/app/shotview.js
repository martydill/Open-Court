// Shot charts. One game is drawn shot by shot; a season by area, colored by how it compares with the league.
import { AREAS, FIRST3, CLOSE, ARC, SIDE, CORNER, ELBOW, TOP, tally } from '../game/areas.js';
import { CT, LANE } from '../game/court.js';
import { h, fill, seg, select, pc } from '../office/parts.js';
// --------------------------------------------------------------- the court. The hoop is at the top, and everything is in metres from it, as in areas.js
const n = v => +v.toFixed(2), BASE = CT.HZ - CT.Z, X = CT.X, END = 9.3, ray = (a, r) => [n(Math.sin(a) * r), n(Math.cos(a) * r)];
const LINES = `<path class="ct" d="M${-X} ${END}V${n(BASE)}H${X}V${END}M${-LANE.x} ${n(BASE)}V${LANE.o}H${LANE.x}V${n(BASE)}M-1.8 ${LANE.o}A1.8 1.8 0 0 0 1.8 ${LANE.o}M${-SIDE} ${n(BASE)}V${CORNER}A${ARC} ${ARC} 0 0 0 ${SIDE} ${CORNER}V${n(BASE)}M-1.22 -.4V0A1.22 1.22 0 0 0 1.22 0V-.4M-.9 -.4H.9"/><circle class="ct" cy="0" r=".25"/>`;
const court = (body, label) => `<svg viewBox="${-X - .1} ${n(BASE - .1)} ${X * 2 + .2} ${n(END - BASE + .1)}" role="img" aria-label="${label}">${body}</svg>`;
export const feet = s => Math.round(Math.hypot(s.x, s.o) * 3.281);
const missed = s => `<path class="miss" d="M${n(s.x - .15)} ${n(s.o - .15)}l.3 .3m0 -.3l-.3 .3"><title>${told(s, 'missed')}</title></path>`, made = s => `<circle class="made" cx="${n(s.x)}" cy="${n(s.o)}" r=".2"><title>${told(s, 'made')}</title></circle>`, told = (s, how) => `${s.name ? `${s.name}, ` : ''}${s.pts === 3 ? 'three-pointer ' : ''}from ${s.ft} ft, ${how}`;
// every shot: [{ x, o, pts, made, name }]. Those from beyond the edge of the drawing are put on it. The misses are on top, where a cross still shows on a dot
export function drawShots(shots) { const l = shots.map(s => ({ ...s, ft: feet(s), x: Math.max(-X + .2, Math.min(X - .2, s.x)), o: Math.max(BASE + .2, Math.min(END - .25, s.o)) })), all = l.length, inn = l.filter(s => s.made); return court(LINES + inn.map(made).join('') + l.filter(s => !s.made).map(missed).join(''), `${inn.length} of ${all} shots made`); }
// the outline of every area, and where its numbers go: [x, o, turned on its side]
const L = ([x, y]) => `${x} ${y}`, k = ray(ELBOW, ARC), t = ray(TOP, ARC), low = [n(Math.tan(TOP) * END), END], b = n(BASE);
const arc = (to, back) => `A${ARC} ${ARC} 0 0 ${back} ${L(to)}`, right = { mid: `M${LANE.x} ${b}L${SIDE} ${b}L${SIDE} ${CORNER}${arc(k, 1)}L${LANE.x} ${LANE.o}Z`, corner: `M${SIDE} ${b}L${X} ${b}L${X} ${CORNER}L${SIDE} ${CORNER}Z`, wing: `M${X} ${CORNER}L${SIDE} ${CORNER}${arc(t, 1)}L${L(low)}L${X} ${END}Z` };
const mirror = d => d.split(/(?=[MLAZ])/).map(c => c[0] === 'A' ? c.replace(/^A(\S+ \S+ 0 0) 1 (\S+)/, (_, r, x) => `A${r} 0 ${n(-x)}`) : c[0] === 'Z' ? c : c.replace(/^(.)(\S+)/, (_, m, x) => `${m}${n(-x)}`)).join('');
const SHAPES = [`M${-CLOSE} 0A${CLOSE} ${CLOSE} 0 1 0 ${CLOSE} 0A${CLOSE} ${CLOSE} 0 1 0 ${-CLOSE} 0Z`, `M${-LANE.x} ${b}L${LANE.x} ${b}L${LANE.x} ${LANE.o}L${-LANE.x} ${LANE.o}Z`, mirror(right.mid), `M${-LANE.x} ${LANE.o}L${LANE.x} ${LANE.o}L${L(k)}${arc([-k[0], k[1]], 1)}Z`, right.mid, mirror(right.corner), mirror(right.wing), `M${L(t)}${arc([-t[0], t[1]], 1)}L${-low[0]} ${END}L${L(low)}Z`, right.wing, right.corner];
const SPOT = [[0, 0], [0, 2.85], [-4.55, 1.5], [0, 5.55], [4.55, 1.5], [-7.155, .6, 1], [-5.6, 7.1], [0, 8.15], [5.6, 7.1], [7.155, .6, 1]];
export const FEW = 10, EVEN = .03; // fewer shots than this say little, and this close to the league's average is the same as it
// how good an area is next to the league's: 1 better, -1 worse, 0 much the same, and null when there are too few to say
export const grade = (z, lg, i) => { const m = z[i * 2], a = z[i * 2 + 1], M = lg[i * 2], A = lg[i * 2 + 1]; if (a < FEW || !A) return null; const d = m / a - M / A; return d > EVEN ? 1 : d < -EVEN ? -1 : 0; };
const KIND = { 1: 'up', 0: 'even', '-1': 'down', null: 'few' }, whole = v => `${Math.round(v * 100)}%`;
// z, lg: made and taken by area, his or theirs and the league's
export function drawAreas(z, lg) {
  const one = (d, i) => { const m = z[i * 2], a = z[i * 2 + 1], [x, y, on] = SPOT[i], text = a ? on ? `<text transform="translate(${x} ${y}) rotate(-90)" dy=".22">${whole(m / a)} <tspan class="of">${m}-${a}</tspan></text>` : `<text x="${x}" y="${n(y)}">${whole(m / a)}</text><text class="of" x="${x}" y="${n(y + .62)}">${m}-${a}</text>` : ''; return [`<path class="ar ${KIND[grade(z, lg, i)]}" d="${d}"><title>${AREAS[i]}: ${a ? `${whole(m / a)}, ${m} of ${a}. League ${whole(lg[i * 2] / (lg[i * 2 + 1] || 1))}` : 'no shots'}</title></path>`, text]; };
  const all = SHAPES.map(one), order = [1, 0, 2, 3, 4, 5, 6, 7, 8, 9]; return court(order.map(i => all[i][0]).join('') + all.map(x => x[1]).join(''), 'Shooting by area. The same numbers are in the table'); // the rim lies on top of the paint
}
const picture = svg => { const e = h('div', { class: 'court1' }); e.innerHTML = svg; return e; }, key = l => h('ul', { class: 'key1' }, l.map(([c, t]) => h('li', null, h('i', { class: c, 'aria-hidden': 'true' }), t)));
// The same as numbers, next to the league's (lg), or without it how large a part of the shots came from there
export function areaTable(z, lg = null) {
  const total = z.reduce((a, v, i) => a + (i % 2 ? v : 0), 0), cells = (m, a, M, A) => [`${m}-${a}`, a ? pc(m / a) : '-', lg ? A ? pc(M / A) : '-' : total ? whole(a / total) : '-'].map(x => h('td', null, x)), part = (from, to, of) => { let m = 0, a = 0; for (let i = from; i < to; i++) { m += of[i * 2]; a += of[i * 2 + 1]; } return [m, a]; }, sum = (name, from, to) => h('tr', { class: 'sum' }, h('th', null, name), cells(...part(from, to, z), ...(lg ? part(from, to, lg) : [])));
  return h('div', { class: 'tbl' }, h('table', { class: 'stat', 'aria-label': 'Shooting by area' }, h('thead', null, h('tr', null, h('th', null, 'Area'), ['Made', '%', lg ? 'League' : 'Share'].map(x => h('td', { role: 'columnheader' }, x)))), h('tbody', null, AREAS.map((name, i) => z[i * 2 + 1] || lg ? h('tr', null, h('th', null, name), cells(z[i * 2], z[i * 2 + 1], ...(lg ? [lg[i * 2], lg[i * 2 + 1]] : []))) : null), sum('Twos', 0, FIRST3), sum('Threes', FIRST3, AREAS.length))));
}
// --------------------------------------------------------------- one game
// sides: [{ name, men: [{ id, name }], shots: [{ id, x, o, pts, made }] }]. at: what is chosen, { side, man }, kept from one time to the next
export function gameChart(sides, at = {}) {
  const box = h('div', { class: 'shots1' }), draw = () => {
    const side = sides[at.side ||= 0], men = side.men.filter(m => side.shots.some(s => s.id === m.id)); if (!men.some(m => m.id === at.man)) at.man = null; const names = new Map(side.men.map(m => [m.id, m.name])), l = side.shots.filter(s => at.man == null || s.id === at.man).map(s => ({ ...s, name: names.get(s.id) }));
    fill(box, h('div', { class: 'pick1' }, seg(sides.map((s, i) => [i, s.name]), at.side, i => { at.side = i; at.man = null; draw(); box.querySelector(`.seg button:nth-child(${i + 1})`)?.focus({ preventScroll: true }); }, 'Whose shots'), select([[null, 'Everybody'], ...men.map(m => [m.id, m.name])], at.man, m => { at.man = m; draw(); box.querySelector('select')?.focus({ preventScroll: true }); }, 'Player')),
      l.length ? h('div', { class: 'chart1' }, h('div', null, picture(drawShots(l)), key([['made', 'Made'], ['miss', 'Missed']])), areaTable(tally(l))) : h('p', { class: 'none' }, 'No shots yet.'));
  }; draw(); return box;
}
// --------------------------------------------------------------- a season
export const seasonChart = (z, lg) => h('div', { class: 'chart1' }, h('div', null, picture(drawAreas(z, lg)), key([['up', 'Better than the league'], ['even', 'About the same'], ['down', 'Worse'], ['few', `Under ${FEW} shots`]])), areaTable(z, lg));
