// Where to practice: the list of places, choosing one from the menu or in the middle of a practice, and the places themselves.
import { test, describe, beforeEach } from 'node:test';
import { statSync } from 'node:fs';
import assert from 'node:assert/strict';
import { el, clearPage, storage } from '../page.js';
const { CourtPanel } = await import('../../src/app/courtpanel.js'), { store } = await import('../../src/app/settings.js'), { PLACES, placeOf } = await import('../../src/venue/practice/places.js'), { BUILD } = await import('../../src/venue/practice/build.js'), { floorOf } = await import('../../src/art/groundcourts.js'), { WOODS } = await import('../../src/art/court.js'), { TEAMS } = await import('../../src/game/league.js');
beforeEach(() => storage.kept.clear());

function start({ court = 'gym', opens = true } = {}) {
  clearPage(); const log = [], match = { opts: { court, len: 180 }, busy: false, show: p => log.push('show ' + p), practice: async who => { log.push('practice ' + who); }, enter: async id => { log.push('enter ' + id); return opens; }, resume: () => log.push('resume') }, app = { match, choice: { me: 0 }, G: { o: {} }, director: { snap: false } }; new CourtPanel(app);
  const cards = () => el('pcL').kids, pick = async id => { cards()[PLACES.findIndex(p => p.id === id)].onclick(); await new Promise(r => setTimeout(r, 0)); }; return { app, match, log, cards, pick };
}
describe('the panel', () => {
  test('has every place, and begins on the last one chosen', () => { const { cards } = start({ court: 'park' }); el('prac').onclick(); assert.deepEqual(cards().map(b => b.kids[1].textContent), PLACES.map(p => p.name)); assert.deepEqual(cards().filter(b => b.attrs['aria-pressed'] === 'true'), [document.activeElement]); assert.equal(document.activeElement.kids[1].textContent, 'City park'); });
  test('both menus show a saved screenshot for every court', () => {
    for (const by of ['prac', 'pcC']) {
      const { cards } = start(); el(by).onclick();
      for (const [i, { id }] of PLACES.entries()) {
        const image = cards()[i].firstChild;
        assert.equal(image.tagName, 'IMG');
        assert.equal(image.src, `assets/courts/${id}.webp`);
        assert.ok(statSync(new URL('../../' + image.src, import.meta.url)).size > 0);
      }
    }
  });
  test('from the menu a place starts a practice there, and is remembered', async () => { const { match, log, pick } = start(); el('prac').onclick(); await pick('beach'); assert.deepEqual(log, ['show pracp', 'practice 0']); assert.equal(match.opts.court, 'beach'); assert.deepEqual(store('options'), { court: 'beach', len: 180 }); });
  test('from the pause screen the practice goes on in the new place', async () => { const { app, log, pick } = start(); el('pcC').onclick(); await pick('rooftop'); assert.deepEqual(log, ['show pracp', 'enter rooftop', 'resume']); assert.equal(app.G.o.stand, .42); assert.ok(app.director.snap); await pick('gym'); assert.equal(app.G.o.stand, undefined, 'and the wide stand is back'); });
  test('a place that doesn’t open leaves him where he can choose another', async () => { const { app, log, pick } = start({ opens: false }); el('pcC').onclick(); await pick('school'); assert.deepEqual(log, ['show pracp', 'enter school']); assert.deepEqual(app.G.o, {}); });
  test('back goes to where he came from', () => { for (const [by, to] of [['prac', 'menu'], ['pcC', 'pausep']]) { const { log } = start(); el(by).onclick(); el('pcX').onclick(); assert.deepEqual(log, ['show pracp', 'show ' + to]); assert.equal(document.activeElement, el(by)); } });
});
describe('the places', () => {
  test('each has a name of its own, a line about it, light and something that builds it', () => { assert.equal(new Set(PLACES.map(p => p.id)).size, PLACES.length); assert.equal(new Set(PLACES.map(p => p.name)).size, PLACES.length); assert.deepEqual(Object.keys(BUILD).sort(), PLACES.map(p => p.id).sort()); for (const p of PLACES) { assert.ok(p.says); for (const k of ['key', 'back', 'fill']) assert.ok(p[k][1] > 0, `${p.id} ${k}`); for (const k of ['shine', 'exposure', 'env', 'rim', 'wet']) assert.ok(Number.isFinite(p[k]), `${p.id} ${k}`); } });
  test('those outside have painted ground and something to hear, and those inside a wooden floor', () => { for (const p of PLACES) { const f = floorOf(p.id, TEAMS[3], 64); if (p.open) { assert.match(f.ground, /^#[0-9a-f]{6}$/, p.id); assert.equal(f.wood, null); assert.ok(p.air); } else assert.ok(WOODS[f.wood], p.id); } });
  test('one there isn’t is the practice gym', () => assert.equal(placeOf('moon').id, 'gym'));
});
