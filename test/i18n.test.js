// The other languages: whether everything in the game has words in them, and that they change nothing but the words.
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import './page.js';
import { game, DT } from './helpers.js';
import { LANGUAGES, clubWords, language, missing, num, speak, tr } from '../src/i18n.js';
import { distance, distanceInWords, height, useMetric, weight } from '../src/units.js';
import { everyLine, languages, linesIn, linesOfPage, tableOf } from '../scripts/strings.js';
import { Commentary } from '../src/broadcast/commentary.js';
import { dice } from '../src/math.js';
const { caps, choose, translatePage } = await import('../src/app/language.js'), { spell, GUIDE, BRIEF } = await import('../src/app/guide.js');
afterEach(() => { speak('en'); useMetric(false); });
const forms = v => typeof v === 'string' ? [v] : Object.values(v), places = s => [...s.matchAll(/\{(\w+)[^}]*\}/g)].map(m => m[1]);
// What a translation can use although the English line doesn't, see tr() and clubWords()
const EXTRA = ['city', 'n', 'shot'];

describe('the tables', () => {
  test('there is one for every language on the menu', () => assert.deepEqual(['en', ...languages()].sort(), Object.keys(LANGUAGES).sort()));
  for (const code of languages()) test(`${code} has every line the game can show, and no others`, async () => {
    const lines = await everyLine(), table = tableOf(code); assert.ok(lines.length > 1000, `only ${lines.length} lines found`); assert.deepEqual(lines.filter(k => !Object.hasOwn(table, k)), [], 'missing: npm run strings lists them'); assert.deepEqual(Object.keys(table).filter(k => !lines.includes(k)), [], 'no longer used');
  });
  for (const code of languages()) test(`${code} fills in the same places`, () => {
    for (const [k, v] of Object.entries(tableOf(code))) for (const s of forms(v)) {
      assert.ok(s.trim(), k); for (const p of places(s)) assert.ok(places(k).includes(p) || EXTRA.includes(p), `{${p}} in “${s}”`);
      for (const p of places(k)) if (!['n', 'nth', 'many', 'a', 'what'].includes(p)) assert.ok(places(s).includes(p), `{${p}} is left out of “${s}”`); // a number can be written as a word, and what a shot is called comes in another order
      assert.deepEqual(s.match(/\{\w+\|[^}]+\}/g), k.match(/\{\w+\|[^}]+\}/g), k);
    }
  });
});

describe('a line', () => {
  test('is the English one until another language is chosen, and where it has no words for it', () => {
    assert.equal(tr('Pause'), 'Pause'); assert.equal(tr('Play##log'), 'Play'); assert.equal(tr('{a} to {b}', { a: 3, b: 2 }), '3 to 2'); speak('fr', { Paused: 'Pause' }); assert.equal(language(), 'fr'); assert.equal(tr('Paused'), 'Pause'); assert.equal(tr('Nobody wrote this##here'), 'Nobody wrote this'); assert.deepEqual([...missing], ['Nobody wrote this##here']);
  });
  test('goes by the number in it, by the rules of the language', () => {
    const say = n => tr({ one: '{n} rebound', other: '{n} rebounds' }, { n }); assert.deepEqual([0, 1, 2].map(say), ['0 rebounds', '1 rebound', '2 rebounds']); speak('fr', tableOf('fr')); assert.deepEqual([0, 1, 2].map(say), ['0 rebond', '1 rebond', '2 rebonds']);
  });
  test('has a gap before the marks that want one in French, and the right apostrophe', () => { speak('fr', { a: "L'heure : « oui » !" }); assert.equal(tr('a'), 'L’heure\u00a0: «\u00a0oui\u00a0»\u00a0!'); });
  test('shortens de and que before a vowel in French, and nothing else', () => {
    speak('fr', { a: 'Tir de {name}', b: 'celui que {name} remplace', c: 'monde {name}' }); assert.equal(tr('a', { name: 'Imani' }), 'Tir d’Imani'); assert.equal(tr('a', { name: 'Voss' }), 'Tir de Voss'); assert.equal(tr('b', { name: 'Okoro' }), 'celui qu’Okoro remplace'); assert.equal(tr('c', { name: 'Imani' }), 'monde Imani');
  });
  test('keeps what looks like a place or a pattern in a name', () => assert.equal(tr('{name} scores', { name: '$& {b}' }), '$& {b} scores'));
  test('a club gives its nickname and its city', () => assert.deepEqual(clubWords({ nick: 'Owls', city: 'Detroit' }), { team: 'Owls', city: 'Detroit' }));
  test('the buttons in the list of controls stay buttons', () => { speak('fr', tableOf('fr')); for (const [, k] of [...GUIDE.flatMap(([, l]) => l), ...BRIEF.flat()]) if (/\{(shoot|pass|move|screen|play)[|}]/.test(k)) for (const d of ['keys', 'pad', 'touch']) assert.ok(spell(k, d).some(([, button]) => button), k); });
});

describe('units', () => {
  test('are feet and pounds, or metres and kilos', () => {
    assert.deepEqual([height(1), weight(220), distance(7.24), distanceInWords(7.24)], ['6\'6"', '220 lb', '24 ft', '24 feet']); useMetric(true); assert.deepEqual([height(1), weight(220), distance(7.24), distanceInWords(7.24)], ['1.98\u00a0m', '100\u00a0kg', '7.2\u00a0m', '7.2 meters']); speak('fr', tableOf('fr')); assert.equal(height(1), '1,98\u00a0m'); assert.equal(num(12.34, 1), '12,3');
  });
});

describe('which language', () => {
  test('is the one in the address, then the one chosen before, then the browser’s, then English', () => { assert.equal(choose('fr', 'en', ['en-US']), 'fr'); assert.equal(choose(null, 'en', ['fr-FR']), 'en'); assert.equal(choose(null, null, ['de-DE', 'fr-CA', 'en']), 'fr'); assert.equal(choose(null, null, ['de']), 'en'); assert.equal(choose('constructor', null, []), 'en'); assert.equal(choose(null, 5, [undefined]), 'en'); });
  test('a French keyboard is AZERTY unless the browser says otherwise', async () => { const of = async (language, keys) => await caps({ language, ...(keys ? { keyboard: { getLayoutMap: async () => new Map(Object.entries(keys)) } } : {}) }); assert.equal((await of('fr-FR')).KeyW, 'Z'); assert.deepEqual(await of('fr-CA'), {}); assert.deepEqual(await of('en-GB'), {}); assert.equal((await of('fr-FR', { KeyW: 'w' })).KeyW, 'W'); });
});

describe('the page', () => {
  const text = s => ({ nodeType: 3, textContent: s }), node = (tagName, attrs, ...childNodes) => ({ nodeType: 1, tagName, dataset: { t: attrs['data-t'] }, childNodes, getAttribute: k => attrs[k] ?? null, setAttribute: (k, v) => { attrs[k] = v; }, attrs });
  test('is put in the language, but for what is marked', () => {
    const play = text(' Play '), log = text('Play'), name = text('Pause'), box = node('DIV', { 'data-t': 'no', title: 'Paused' }, name), all = node('BODY', {}, node('H2', {}, play), node('TD', { 'data-t': 'log' }, log), box); speak('fr', { Play: 'Jouer', 'Play##log': 'Action', Pause: 'Arrêt', Paused: 'Pause' }); translatePage(all);
    assert.deepEqual([play.textContent, log.textContent, name.textContent, box.attrs.title], [' Jouer ', 'Action', 'Pause', 'Pause']);
  });
  test('its lines are found where they are written', () => { assert.deepEqual(linesOfPage('<body><p title="One">Two words</p><!-- Not --><div data-t="no" aria-label="Three"><b>Nor</b></div><button data-t="x">Four</button><script>No</script></body>'), ['One', 'Two words', 'Three', 'Four##x']); assert.deepEqual(linesIn("a(tr('One, two', { b: 'no' }), tr(x ? 'It\\'s' : y), tr({ one: '1', other: 'Many' }, { n }), str('no'), english('Five'))"), ['One, two', 'It\'s', 'Many', 'Five']); });
});

// The same game twice, with everything there is to read along the way
function play(seed, talk) {
  const G = game({ len: 60, seed }), W = new Commentary(dice(5)), said = []; let at = 0, shot = null, toGo = G.toGo;
  for (let i = 0; i < 60 * 60 * 20 && !G.over; i++) { G.step(DT); if (talk) { for (; at < G.log.list.length; at++) said.push(W.line(G, G.log.list[at])?.text); if (G.log.open !== shot) { shot = G.log.open; if (shot) said.push(W.shot(shot)?.text); } said.push(W.clock(G, toGo)?.text); toGo = G.toGo; if (i % 300 === 0) said.push(W.idle(G)?.text); } G.ev.length = 0; } assert.ok(G.over); return { G, said: said.filter(Boolean) };
}
test('a game is the same game in any language, and all of it is in that language', () => {
  const now = G => ({ score: G.score, t: G.t, box: G.bench.box, at: G.p.map(p => [p.x, p.z]) }); { const seed = 11;
    speak('en'); useMetric(false); const en = play(seed, true); for (const code of languages()) {
      speak(code, tableOf(code)); useMetric(true); const other = play(seed, true); assert.deepEqual(JSON.parse(JSON.stringify(now(other.G))), JSON.parse(JSON.stringify(now(en.G)))); assert.deepEqual([...missing], []); assert.equal(other.G.log.list.length, en.G.log.list.length); assert.equal(other.said.length, en.said.length);
      for (const s of [...other.said, ...other.G.log.list.map(l => l.txt)]) assert.doesNotMatch(s, /[{}]|undefined|NaN|##/);
    }
  }
});
