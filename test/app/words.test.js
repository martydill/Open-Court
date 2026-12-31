// League mode in the other languages: every screen at every time of the year, and a league that goes the same way in each.
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { all, open } from './screens.js';
import { days, league, playoffs, season, summer } from '../league/helpers.js';
import { NEUTRAL, newcomer } from '../../src/game/league.js';
import { Dice } from '../../src/league/dice.js';
import { report } from '../../src/office/career.js';
import { tableOf } from '../../scripts/strings.js';
import { missing, speak, told } from '../../src/i18n.js';
import { Franchise } from '../../src/league/franchise.js';

const { club } = await import('../../src/office/world.js'), { negotiate } = await import('../../src/office/market.js');
const PAGES = { home: [{}], roster: ['main', 'stats', 'deep', 'ratings', 'pay', 'grow', 'room'].map(mode => ({ mode })), rotation: [{}], players: [{}], staff: [{}], schedule: [{}, { mode: 'day' }], standings: ['conf', 'div', 'cup', 'bracket'].map(mode => ({ mode })), trade: [{}], market: [{}], draft: [{}, { mode: 'order' }, { mode: 'lottery' }], world: [...['clubs', 'awards', 'stars', 'history', 'hall', 'news'].map(mode => ({ mode })), ...['players', 'teams', 'shots'].map(stats => ({ mode: 'numbers', stats })), ...['year', 'career', 'post'].map(rec => ({ mode: 'records', rec }))], finance: [{}], settings: [{}] };
const MINE = ['home', 'me', 'contract', 'roster', 'players', 'schedule', 'standings', 'world', 'settings'];
const texts = e => (e.kids || []).flatMap(k => typeof k === 'string' ? [k] : k ? [k.textContent, k.attrs?.title, k.attrs?.['aria-label'], ...texts(k)] : []).filter(t => typeof t === 'string' && t);
const copy = x => JSON.parse(JSON.stringify(x));

// everything there is to read in the office of a league: its pages, some of its men, a talk about a contract, another club, a finished game
function read(state) {
  const { app: { office: O } } = open(), L = O.L = new Franchise(copy(state)), root = O.root = document.createElement('div'), out = []; O.changed = O.draw; O.save = () => { };
  root.querySelector = s => all(root, s)[0] || (/main|nav/.test(s) ? { scrollTop: 0, scrollLeft: 0, scrollTo() { } } : null);
  for (const [page, views] of Object.entries(PAGES)) for (const view of views) { O.page = page; O.view = { [page]: { ...view } }; O.draw(); out.push(...texts(root)); }
  const box = f => { f(); out.push(...texts(O.dialogs.at(-1))); O.dialogs = []; }, men = L.roster(L.s.user), free = L.market.agents()[0], played = L.s.games.filter(g => g.hs != null && g.box).at(-1);
  for (const p of [men[0], men.at(-1), men.find(p => p.inj), L.roster(8)[0], free]) if (p) box(() => O.player(p)); if (free) box(() => negotiate(O, L, free)); box(() => club(O, L, 8)); if (played) box(() => O.box(played)); return out;
}
// a year and a bit of a league, with a copy of it at every turn
function live(code) {
  speak(code, code === 'en' ? {} : tableOf(code)); const L = league(5), at = {}, keep = n => { at[n] = copy(L.s); };
  keep('preseason'); L.tidy(); L.open(); days(L, s => s.day >= 30); keep('autumn'); days(L, s => s.day >= 125); keep('spring'); season(L); days(L, s => s.playoffs?.round >= 2); keep('playoffs'); playoffs(L); keep('review'); summer(L, keep); keep('camp'); return { L, at };
}
// the same for a player's career: his screens, a man of his club and the report after a game
function readMine(state) {
  const { app: { office: O } } = open(), L = O.L = new Franchise(copy(state)), root = O.root = document.createElement('div'), out = []; O.kind = 'career'; O.changed = O.draw; O.save = () => { }; root.querySelector = s => all(root, s)[0] || (/main|nav/.test(s) ? { scrollTop: 0, scrollLeft: 0, scrollTo() { } } : null);
  for (const page of MINE) { O.page = page; O.view = {}; O.draw(); out.push(...texts(root)); } const box = f => { f(); out.push(...texts(O.dialogs.at(-1))); O.dialogs = []; }, { p, me } = L.career, g = me.last && L.s.games.find(g => g.i === me.last.g); if (p) box(() => O.player(p)); if (g?.box) box(() => report(O, L, g)); return out;
}
function career(code) {
  speak(code, code === 'en' ? {} : tableOf(code)); const d = new Dice({ rng: 5 }), L = Franchise.create({ seed: 5, career: { man: newcomer(() => d.next(), 'me', 7, 74, NEUTRAL), start: 'first' } }), at = {}, keep = n => { at[n] = copy(L.s); }, C = L.career;
  keep('camp'); L.open(); days(L, s => s.day >= 30); C.ask(-1); keep('unhappy'); C.takeBack(); C.p.inj = { name: 'Sprained ankle', days: 12 }; keep('hurt'); C.p.inj = null; season(L); playoffs(L); keep('review'); C.p.con = { from: L.s.season, y: [5000, 5200], opt: 'player', optAt: 1, rookie: false, kind: 'space' }; L.toDraft(); L.toOptions(); keep('option'); C.decide(false); L.toFreeAgency(); for (let i = 0; i < 5; i++) L.summerDay(); keep('free'); C.retire(); keep('over'); return at;
}
afterEach(() => speak('en'));

describe('league mode in French', () => {
  const en = live('en'), fr = live('fr');
  test('goes the same way as in English, and saves the same', () => { for (const [n, s] of Object.entries(en.at)) assert.deepEqual(fr.at[n], s, n); });
  test('leaves nothing in English', () => {
    speak('fr', tableOf('fr')); const names = new Set([...fr.L.clubs.flatMap(t => [t.nick, t.city, t.arena.name]), 'Hall of Fame']);
    for (const [n, s] of Object.entries(fr.at)) for (let t of [...read(s), ...s.news.map(n => told(n.text))]) { assert.doesNotMatch(t, /[{}]|undefined|NaN|##|\[object/, n); for (const w of names) t = t.replaceAll(w, ''); assert.doesNotMatch(t, /\b(the|of|and|with|his|he|they|their|you|your|are|not|was|for)\b/, n); }
    assert.deepEqual([...missing], []);
  });
  test('its news can be read in either language, whichever it was written in', () => { const line = fr.L.s.news.find(n => n.text.k === 'Training camp opens for the {season} season.').text; speak('en'); assert.match(told(line), /^Training camp opens /); speak('fr', tableOf('fr')); assert.match(told(line), /^Le camp d.entraînement de la saison /); });
  test('news from before it was kept that way still shows as it was written', () => { const s = copy(fr.at.autumn); s.news = [{ ...s.news[0], text: 'An old line about the Owls.', teams: [s.user], weight: 9 }]; s.goal = { ...s.goal, text: 'Make the playoffs' }; for (const code of ['en', 'fr']) { speak(code, tableOf('fr')); assert.ok(read(s).includes('An old line about the Owls.'), code); } });
});

describe('a player’s career in French', () => {
  const en = career('en'), fr = career('fr');
  test('goes the same way as in English, and saves the same', () => { for (const n in en) assert.deepEqual(fr[n], en[n], n); });
  test('leaves nothing in English', () => {
    speak('fr', tableOf('fr')); const L = new Franchise(copy(fr.over)), names = [...L.clubs.flatMap(t => [t.nick, t.city, t.arena.name, t.abbr]), 'Hall of Fame'];
    for (const [n, s] of Object.entries(fr)) for (let t of [...readMine(s), ...s.news.map(n => told(n.text))]) { assert.doesNotMatch(t, /[{}]|undefined|NaN|##|\[object/, n); for (const w of names) t = t.replaceAll(w, ''); assert.doesNotMatch(t, /\b(the|of|and|with|his|he|they|their|you|your|are|not|was|for)\b/i, `${n}: ${t}`); } assert.deepEqual([...missing], []);
  });
});
