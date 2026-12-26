// The play-by-play on the page.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { el, clearPage } from '../page.js';
import { game } from '../helpers.js';
const { gameLog, sheetOf } = await import('../../src/app/logview.js'), { LogPanel } = await import('../../src/app/logpanel.js');
const all = (e, ok, out = []) => { if (!e || typeof e === 'string') return out; if (ok(e)) out.push(e); for (const k of e.kids) all(k, ok, out); return out; }, text = e => typeof e === 'string' ? e : (e.textContent || '') + e.kids.map(text).join(' '), tags = (e, t) => all(e, x => x.tagName === t);
// a short game with a basket for each side, one in each of the first two quarters
function told() { const G = game(); G.log.write(0, 'one'); G.score = [2, 0]; G.log.write(0, 'two', { score: [2, 0] }); G.log.end(); G.per = 2; G.clock = 100; G.score = [2, 3]; G.log.write(1, 'three', { score: [2, 3] }); G.log.write(1, 'four'); return G; }
const plays = e => tags(e, 'TD').filter(x => x.className === 'lgp').map(text), heads = e => tags(e, 'H3').map(text);
describe('the play-by-play', () => {
  test('of a finished game starts at the beginning, one table for each quarter', () => { const G = told(), e = gameLog(sheetOf(G)); assert.deepEqual(heads(e), ['1st quarter', '2nd quarter']); assert.deepEqual(plays(e), ['one', 'two', 'End of the 1st quarter', 'three', 'four']); const row = tags(e, 'TR').find(r => text(r).includes('three')); assert.deepEqual(row.kids.slice(3).map(x => [text(x), x.className]), [['2', 'lgn'], ['3', 'lgn lgx']]); assert.ok(text(row).includes(G.T[1].abbr)); });
  test('of one still going on starts with the latest, and leaves the game’s own list alone', () => { const G = told(), e = gameLog(sheetOf(G), {}, true); assert.deepEqual(heads(e), ['2nd quarter', '1st quarter']); assert.deepEqual(plays(e), ['four', 'three', 'End of the 1st quarter', 'two', 'one']); assert.equal(G.log.list[0].txt, 'one'); });
  test('can be cut down to baskets, or to one side', () => { const G = told(), at = {}, e = gameLog(sheetOf(G), at); tags(e, 'BUTTON')[1].onclick(); assert.deepEqual(plays(e), ['two', 'End of the 1st quarter', 'three']); tags(e, 'SELECT')[0].onchange({ target: { selectedIndex: 2 } }); assert.deepEqual(plays(e), ['End of the 1st quarter', 'three']); assert.deepEqual(at, { mode: 'score', team: 1 }); tags(e, 'BUTTON')[0].onclick(); assert.deepEqual(plays(e), ['End of the 1st quarter', 'three', 'four']); });
  test('says when there is nothing to tell', () => { assert.match(text(gameLog(sheetOf(game()))), /Nothing yet/); });
});
test('the panel goes back to where it was opened, and puts the latest first until the game is over', () => {
  clearPage(); const G = told(), log = [], app = { G, match: { show: p => log.push(p) } }; new LogPanel(app); el('pb1').onclick(); assert.deepEqual(log, ['logp']); assert.equal(plays(el('pbL').kids[0])[0], 'four'); assert.equal(document.activeElement, el('pbX')); el('pbX').onclick(); assert.equal(log.at(-1), 'pausep'); assert.equal(document.activeElement, el('pb1')); G.over = true; el('pb2').onclick(); assert.equal(plays(el('pbL').kids[0])[0], 'one'); el('pbX').onclick(); assert.equal(log.at(-1), 'endp');
});
