// What the shot charts show.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { el, clearPage } from '../page.js';
import { game } from '../helpers.js';
const { drawShots, drawAreas, grade, gameChart, seasonChart } = await import('../../src/app/shotview.js'), { ShotPanel } = await import('../../src/app/shotpanel.js'), { none } = await import('../../src/game/areas.js');
const count = (s, what) => s.split(what).length - 1, all = (e, ok, out = []) => { if (!e || typeof e === 'string') return out; if (ok(e)) out.push(e); for (const k of e.kids) all(k, ok, out); return out; }, text = e => typeof e === 'string' ? e : (e.textContent || '') + e.kids.map(text).join(' ');
const shot = (id, x, o, pts, made) => ({ id, x, o, pts, made });
describe('a game', () => {
  test('is a dot for every basket and a cross for every miss, each with what it was', () => { const s = drawShots([{ ...shot(1, 0, .5, 2, true), name: 'Voss' }, shot(1, 0, 8, 3, false), shot(1, -7, 0, 3, false)]); assert.equal(count(s, 'class="made"'), 1); assert.equal(count(s, 'class="miss"'), 2); assert.match(s, /Voss, from 2 ft, made/); assert.match(s, /three-pointer from 26 ft, missed/); assert.match(s, /1 of 3 shots made/); });
  test('a heave from the other end stays on the drawing, and says how far it was', () => { const s = drawShots([shot(1, 0, 20, 3, true)]); assert.match(s, /66 ft/); assert.ok(+s.match(/class="made" cx="[^"]*" cy="([^"]*)"/)[1] < 9.3); });
  test('can be one club’s or one man’s', () => {
    const sides = [{ name: 'Tide', men: [{ id: 'a', name: 'Voss' }, { id: 'b', name: 'Imani' }, { id: 'c', name: 'Brandt' }], shots: [shot('a', 0, 1, 2, true), shot('b', 0, 8, 3, false)] }, { name: 'Foxes', men: [], shots: [] }], at = {}, e = gameChart(sides, at), marks = () => all(e, x => x.innerHTML).map(x => count(x.innerHTML, 'class="made"') + count(x.innerHTML, 'class="miss"'))[0] || 0; assert.equal(marks(), 2);
    const list = () => all(e, x => x.tagName === 'SELECT')[0]; assert.deepEqual(list().kids.map(text), ['Everybody', 'Voss', 'Imani'], 'nobody who took no shot'); list().onchange({ target: { selectedIndex: 2 } }); assert.equal(marks(), 1); assert.equal(at.man, 'b'); all(e, x => x.tagName === 'BUTTON')[1].onclick(); assert.equal(marks(), 0); assert.equal(at.man, null); assert.match(text(e), /No shots yet/);
  });
});
describe('a season', () => {
  const lg = none(), z = none(); for (let i = 0; i < 10; i++) { lg[i * 2] = 400; lg[i * 2 + 1] = 1000; } z.splice(0, 8, 50, 100, 30, 100, 41, 100, 5, 9);
  test('an area is better, worse, the same, or too seldom used to say', () => { assert.deepEqual([0, 1, 2, 3, 4].map(i => grade(z, lg, i)), [1, -1, 0, null, null]); const s = drawAreas(z, lg); for (const [k, n] of [['up', 1], ['down', 1], ['even', 1], ['few', 7]]) assert.equal(count(s, `class="ar ${k}"`), n, k); assert.match(s, /At the rim: 50%, 50 of 100\. League 40%/); assert.match(s, /Right corner three: no shots/); assert.ok(!/NaN|undefined/.test(s)); });
  test('has the same numbers in a table', () => { const t = text(seasonChart(z, lg)); assert.match(t, /At the rim\s+50-100\s+50\.0\s+40\.0/); assert.match(t, /Twos\s+126-309\s+40\.8/); assert.ok(!/NaN/.test(t)); });
});
test('the panel shows the game so far, and goes back to where it was opened', () => {
  clearPage(); const G = game(), log = [], app = { G, match: { show: p => log.push(p) } }; new ShotPanel(app); G.chart.take(G.p[1], 0, 5, 3); G.chart.take(G.p[7], 0, -5, 2); el('sh1').onclick(); assert.deepEqual(log, ['shotp']); const [e] = el('shL').kids; assert.match(text(e), new RegExp(G.p[1].name)); assert.ok(!text(e).includes(G.p[7].name)); el('shX').onclick(); assert.equal(log.at(-1), 'pausep'); assert.equal(document.activeElement, el('sh1')); el('sh2').onclick(); el('shX').onclick(); assert.equal(log.at(-1), 'endp');
});
