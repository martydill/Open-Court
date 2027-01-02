// From the menu to the game and back: pausing, substitutions, loading and the results.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { el, clearPage, storage, Element } from '../page.js';
import { game } from '../helpers.js';
import { FakeContext } from '../sound/audio.js';
const { Match } = await import('../../src/app/match.js'), { TEAMS } = await import('../../src/game/league.js'), audio = await import('../../src/audio.js');

function start({ mode = 'play', load = async () => { } } = {}) {
  clearPage(); globalThis.requestAnimationFrame = fn => setTimeout(fn, 0); const G = game({ user: true }), log = [], app = { G, mode, choice: { me: 0, op: 15, home: true, kit: { me: 'auto', op: 'auto' }, line: {} }, teams: G.T, isOpen: true, booked: null, finale: false, onresume: () => log.push('resumed'), openArena: say => { log.push('load'); return load(say); }, input: { clear: () => log.push('stopped'), resume: () => log.push('look again') }, graphics: { hideLower() { } }, director: { snap: false, angles: { show: () => log.push('camera') } }, squad: { dressSoon: i => log.push('dress ' + i), players: [], faces: { ready: () => true } }, shift: { running: false }, office: { remind() { }, fullTime: () => log.push('office'), abandon: () => log.push('abandon'), confirm: (title, text, yes, fn) => { log.push(title); app.yes = fn; } } }; app.fixture = app.choice; app.match = new Match(app); return { app, G, M: app.match, log };
}
const shown = () => ['menu', 'pausep', 'endp', 'teams', 'team', 'subp', 'coachp', 'shotp', 'ctlp', 'office'].filter(id => !el(id).hidden);

describe('panels', () => { test('only one shows at a time, and the score only behind those that leave room for it', () => { const { M } = start(); for (const [p, hud] of [['menu', false], ['pausep', true], ['coachp', true], ['subp', false], ['shotp', false], ['endp', false]]) { M.show(p); assert.deepEqual(shown(), [p]); assert.equal(!el('hud').hidden, hud, p); } M.show(null); assert.deepEqual(shown(), []); assert.ok(!el('hud').hidden); }); });

describe('pausing', () => {
  test('stops him running, and resuming looks at the buttons again and goes on', () => { const { app, M, log } = start(); M.pause(); assert.equal(app.mode, 'pause'); assert.deepEqual(shown(), ['pausep']); assert.deepEqual(log, ['stopped', 'camera'], 'and the camera shown is the one in use, which a free throw changes'); assert.equal(document.activeElement, el('resume')); M.resume(); assert.equal(app.mode, 'play'); assert.deepEqual(shown(), []); assert.deepEqual(log.slice(2), ['look again', 'resumed']); });
  test('pausing again brings Resume back into view after scrolling to options', () => {
    const { M } = start(); M.pause(); el('pausep').scrollTop = 340; M.resume(); M.pause();
    assert.equal(el('pausep').scrollTop, 0); assert.equal(document.activeElement, el('resume'));
  });
  test('only a game that is being played can be paused', () => { for (const mode of ['menu', 'intro', 'end', 'office']) { const { app, M } = start({ mode }); M.pause(); assert.equal(app.mode, mode); } const { app, G, M } = start(); G.over = true; M.pause(); assert.equal(app.mode, 'play'); });
  test('in another window it leaves the focus alone until he is back', () => { const { app, M } = start(); document.activeElement = document.body; M.pause(true); assert.equal(app.mode, 'pause'); assert.equal(document.activeElement, document.body); M.returned(); assert.equal(document.activeElement, el('resume')); const other = start(); document.activeElement = document.body; other.M.returned(); assert.equal(document.activeElement, document.body, 'and a game that goes on is left alone'); });
});

describe('a step back', () => {
  const leaving = (...ids) => ids.map(id => { const b = { clicks: 0, click() { this.clicks++; } }; el(id).querySelector = s => s === '[data-back]' ? b : null; return b; });
  test('presses the button that leaves the screen being shown, and only that', () => { const { M } = start(), [pause, subs] = leaving('pausep', 'subp'); M.show('subp'); M.back(); assert.deepEqual([pause.clicks, subs.clicks], [0, 1]); M.show('pausep'); M.back(); assert.deepEqual([pause.clicks, subs.clicks], [1, 1]); });
  test('does nothing where there is no way back, or while a match-up loads', () => { const { M } = start(), [b] = leaving('teams'); M.show('menu'); M.back(); M.show(null); M.back(); M.show('teams'); M.busy = true; M.back(); assert.equal(b.clicks, 0); });
});

describe('choosing a club', () => {
  const settle = () => new Promise(r => setTimeout(r, 0)), kit = i => el('tK').kids[i], tile = n => el('tgB').kids.filter(k => k.classes?.has('gr')).flatMap(k => k.kids)[n], club = t => tile([0, 1].flatMap(c => [0, 1, 2].flatMap(d => TEAMS.filter(x => x.conf === c && x.div === d))).findIndex(x => x.id === t));
  test('a uniform looked at on another club’s page changes nothing until that club is chosen, and goes with it', async () => {
    const { app } = start({ mode: 'menu' }), { choice: S } = app; el('cA').onclick(); club(3).onclick(); await settle(); kit(2).onclick(); assert.equal(S.kit.me, 'auto'); el('tX').onclick(); el('tgX').onclick(); assert.deepEqual([S.me, S.kit.me], [0, 'auto']);
    el('cA').onclick(); club(3).onclick(); await settle(); assert.equal(kit(2).attrs['aria-pressed'], 'false'); kit(2).onclick(); el('tGo').onclick(); assert.deepEqual([S.me, S.kit.me], [3, 'alt']); el('cA').onclick(); club(4).onclick(); await settle(); assert.equal(kit(2).attrs['aria-pressed'], 'false', 'the last club’s'); el('tGo').onclick(); assert.deepEqual([S.me, S.kit.me], [4, 'auto']);
  });
  test('your own club’s uniform counts at once, and stays with it when the sides are swapped', async () => { const { app } = start({ mode: 'menu' }), { choice: S } = app; el('cA').onclick(); club(0).onclick(); await settle(); kit(2).onclick(); assert.equal(S.kit.me, 'alt'); el('cA').onclick(); club(15).onclick(); await settle(); el('tGo').onclick(); assert.deepEqual([S.me, S.op, S.kit.me, S.kit.op], [15, 0, 'auto', 'alt']); });
  test('one whose lettering is slow to load doesn’t open once he has gone elsewhere', async () => { start({ mode: 'menu' }); let done; document.fonts = { load: () => new Promise(r => { done = r; }) }; try { el('cA').onclick(); club(3).onclick(); el('tgX').onclick(); done(); await settle(); assert.deepEqual(shown(), ['menu']); } finally { delete document.fonts; } });
  test('the list is drawn again on the way back, as the club may have been edited', async () => { start({ mode: 'menu' }); el('cA').onclick(); club(3).onclick(); await settle(); const was = club(3); el('tX').onclick(); assert.notEqual(club(3), was); assert.deepEqual(shown(), ['teams']); });
});

describe('substitutions by the user', () => {
  const list = () => el('sbL').kids, line = p => list().find(b => b.classes.has('pl') && b.innerHTML.includes(`${p.first} ${p.name}<`)), press = name => list().find(b => b.classes.has('rat')).kids.find(b => b.innerHTML === name);
  const swap = (a, b) => { line(a).onclick(); press('Swap').onclick(); line(b).onclick(); };
  test('are asked for on the list, which says who is coming and going', () => { for (const turned of [false, true]) { const { G, M } = start(), p = G.p[2], was = p.pl, pl = G.bench.pool[0][6]; M.subs('pausep'); assert.deepEqual(shown(), ['subp']); assert.match(el('sbN').textContent, /next stoppage/); swap(...(turned ? [pl, was] : [was, pl])); assert.equal(p.pl, was, 'not yet'); assert.deepEqual([...G.bench.asked], [[was.key, pl]]); assert.match(line(was).innerHTML, /Coming off/); assert.match(line(pl).innerHTML, /Coming on/); } });
  test('can be called off again', () => { const { G, M } = start(), was = G.p[2].pl, pl = G.bench.pool[0][6]; M.subs('pausep'); for (const who of [was, pl]) { swap(was, pl); line(who).onclick(); press('Cancel change').onclick(); assert.equal(G.bench.asked.size, 0); assert.doesNotMatch(line(was).innerHTML + line(pl).innerHTML, /Coming/); line(who).onclick(); assert.equal(press('Cancel change'), undefined); line(who).onclick(); } });
  test('of a man who can’t come on do nothing', () => { const { G, M } = start(), pl = G.bench.pool[0][6]; G.bench.out.add(pl.key); M.subs('pausep'); swap(G.p[2].pl, pl); assert.equal(G.bench.asked.size, 0); });
});

describe('loading a match-up', () => {
  test('a second press while it loads does nothing', async () => { let done; const { M, log } = start({ load: () => new Promise(r => { done = r; }) }), one = M.prepare(false); assert.equal(await M.prepare(false), false); assert.ok(el('menu').inert, 'nor does anything else on the menu'); done(); assert.equal(await one, true); assert.equal(el('menu').inert, false); assert.deepEqual(log, ['load']); assert.equal(M.busy, false); });
  test('that fails says so, and can be tried again', async t => { t.mock.method(console, 'error', () => { }); let ok = false; const { M } = start({ load: async () => { if (!ok) throw new Error('503'); } }), one = M.prepare(false); await new Promise(r => setTimeout(r, 20)); assert.match(el('wT').textContent, /did not load/); assert.equal(await one, false); assert.ok(el('wait').hidden); ok = true; assert.equal(await M.prepare(false), true); });
  test('says who plays whom, or nothing in practice', async () => { const { M } = start(); await M.prepare(false); for (const t of [TEAMS[0], TEAMS[15]]) assert.ok(el('wS').textContent.includes(`${t.city} ${t.nick}`)); assert.equal(el('wL').children.length, 2); await M.prepare(true); assert.equal(el('wS').textContent, ''); assert.equal(el('wL').children.length, 1); });
});

describe('the results', () => {
  test('name the winner, and list each club’s men by points, bench and all', () => {
    const { app, G, M } = start(), sub = G.bench.pool[0][7]; G.score = [70, 81]; G.p[1].st.pts = 20; Object.assign(G.bench.line(sub), { pts: 25, fgm: 9, fga: 14 }); G.p[6].st.pts = 33; M.results(); assert.equal(app.mode, 'end'); assert.deepEqual(shown(), ['endp']); assert.equal(el('eT').textContent, `${G.T[1].nick} win`); assert.equal(el('eS').textContent, '81 to 70');
    const [mine, theirs] = el('eB').innerHTML.split('</table>'), names = h => [...h.matchAll(/<\/i>([^<]*)<\/th><td>(\d+)/g)].map(m => [m[1], +m[2]]); assert.deepEqual(names(mine).slice(0, 2), [[sub.name, 25], [G.p[1].name, 20]]); assert.equal(names(mine).length, 6); assert.match(mine, /<td>9\/14<\/td>/); assert.deepEqual(names(theirs)[0], [G.p[6].name, 33]);
  });
  test('of a league game go to the office instead', () => { const { app, M, log } = start(); app.booked = {}; M.results(); assert.deepEqual(log, ['office']); assert.equal(app.mode, 'play'); });
});

describe('quitting', () => {
  const quit = more => { const p = start({ mode: 'pause' }); Object.assign(p.app, more); p.M.menu = () => p.log.push('menu'); p.M.quit(); return p; };
  test('a game asks first, and only a yes ends it', () => { const { app, log } = quit(); assert.deepEqual(log, ['Quit this game?']); assert.equal(app.mode, 'pause'); app.yes(); assert.equal(log.at(-1), 'menu'); });
  test('a league game asks too, and goes back to the office', () => { const { app, log } = quit({ booked: {} }); assert.deepEqual(log, ['Leave this game?']); app.yes(); assert.equal(log.at(-1), 'abandon'); });
  test('practice has nothing to lose', () => { const { log } = quit({ G: { o: { solo: true } } }); assert.deepEqual(log, ['menu']); });
});

describe('the choices on the menu', () => {
  // the buttons and boxes as the page has them, listened to
  function menu() {
    const p = start({ mode: 'menu' }), row = (id, l) => el(id).append(...l.map(v => { const b = new Element('button'); b.dataset.v = v; return b; })); row('diff', ['Rookie', 'Pro', 'All-Star']); row('len', ['240', '720', '1440', '2880']); for (const id of ['quality', 'quality2']) row(id, ['low', 'medium', 'high', 'ultra']);
    Object.assign(p.app, { picture: {}, pace: { preset: 'medium', automatic: true }, setGraphics(preset, automatic) { this.pace = { preset, automatic }; }, director: { angles: { show() { } } } }); p.M.menus.cards = () => { }; p.M.listen(); const on = id => el(id).children.filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.dataset.v), tick = (id, v) => { el(id).checked = v; el(id).onchange({ target: el(id) }); }; return { ...p, on, tick };
  }
  test('CRT mode follows both menus and survives a new visit', () => {
    storage.kept.clear();
    const a = menu();
    assert.equal(a.app.picture.crt, false);
    a.tick('crt', true);
    assert.equal(el('crt2').checked, true);
    assert.equal(a.app.picture.crt, true);
    const b = menu();
    assert.equal(b.app.picture.crt, true);
    b.tick('crt2', false);
    assert.equal(el('crt').checked, false);
    assert.equal(b.app.picture.crt, false);
    storage.kept.clear();
  });
  test('retro sprites persist independently of CRT across both menus', () => {
    storage.kept.clear();
    const a = menu();
    assert.equal(a.app.picture.sprites, false);
    a.tick('sprites2', true);
    assert.equal(el('sprites').checked, true);
    assert.equal(a.app.picture.sprites, true);
    assert.equal(a.app.picture.crt, false);
    a.tick('crt', true);
    const b = menu();
    assert.equal(b.app.picture.sprites, true);
    assert.equal(el('sprites2').checked, true);
    b.tick('sprites', false);
    assert.equal(el('sprites2').checked, false);
    assert.equal(b.app.picture.sprites, false);
    assert.equal(b.app.picture.crt, true);
    storage.kept.clear();
  });
  test('graphics choices stay in sync in both menus', () => {
    const { app, tick, on } = menu();
    assert.deepEqual(on('quality'), ['medium']); assert.equal(el('scaling2').checked, true);
    el('quality').children[3].onclick(); tick('scaling2', false);
    assert.deepEqual(on('quality2'), ['ultra']); assert.equal(el('scaling').checked, false);
    assert.deepEqual(app.pace, { preset: 'ultra', automatic: false });
    el('quality2').children[0].onclick(); assert.deepEqual(on('quality'), ['low']);
    assert.equal(app.pace.automatic, false); tick('scaling', true); assert.equal(el('scaling2').checked, true);
  });
  const boxes = () => ['sd', 'sd2', 'sd3', 'rp', 'rp2', 'an1', 'an2', 'vb', 'vb2', 'ft', 'fo', 'as'].map(id => el(id).checked);
  test('are there again on the next visit', () => {
    storage.kept.clear(); const a = menu(); assert.deepEqual([a.on('diff'), a.on('len'), boxes()], [['Pro'], ['720'], [true, true, true, true, true, false, false, true, true, true, true, true]], 'all but the announcer'); el('diff').children[0].onclick(); el('len').children[2].onclick(); a.tick('sd', false); a.tick('rp2', false); a.tick('an2', true); a.tick('vb', false); a.tick('ft', false); a.tick('fo', false); a.tick('as', false);
    const b = menu(); assert.deepEqual([b.on('diff'), b.on('len'), boxes()], [['Rookie'], ['1440'], [false, false, false, false, false, true, true, false, false, false, false, false]]); assert.equal(b.M.opts.diff, 'Rookie'); assert.equal(b.M.opts.len, 1440); storage.kept.clear();
  });
  test('the first click or key there starts the sound, if it is switched on, and nowhere else', () => {
    storage.kept.clear(); globalThis.AudioContext = FakeContext; const heard = {}, usual = globalThis.addEventListener; try { globalThis.addEventListener = (n, fn) => { heard[n] = fn; }; const { app, tick } = menu(), press = n => heard[n](); audio.sound(false); app.mode = 'office'; press('click'); assert.ok(!audio.isOn()); app.mode = 'menu'; press('keydown'); assert.ok(audio.isOn()); tick('sd', false); assert.ok(!audio.isOn()); press('click'); assert.ok(!audio.isOn(), 'it stays off'); tick('sd', true); assert.ok(audio.isOn()); } finally { globalThis.addEventListener = usual; audio.sound(false); delete globalThis.AudioContext; storage.kept.clear(); }
  });
  test('Play says how the game would be played', () => { storage.kept.clear(); menu(); assert.equal(el('goS').textContent, 'Pro, 3-minute quarters'); el('diff').children[2].onclick(); assert.equal(el('goS').textContent, 'All-Star, 3-minute quarters'); el('len').children[0].onclick(); assert.equal(el('goS').textContent, 'All-Star, 1-minute quarters'); storage.kept.clear(); });
  test('the rest is on a page of its own, which goes back to the button that opened it', () => { menu(); el('opts').onclick(); assert.ok(!el('optp').hidden && el('menu').hidden); assert.equal(document.activeElement, el('opX')); el('opX').onclick(); assert.ok(el('optp').hidden && !el('menu').hidden); assert.equal(document.activeElement, el('opts')); });
  test('foul outs are for single games of the chosen length, or for none', async () => {
    const a = menu(), { M, app } = a; let o; M.prepare = async () => true; M.begin = x => { o = x; }; M.soundOn = () => { }; app.place = () => { }; app.wantsIntro = false; globalThis.window ||= globalThis; window.scrollTo = () => { };
    for (const [i, n] of [[0, 3], [1, 6], [2, 6], [3, 6]]) { el('len').children[i].onclick(); await M.play(); assert.equal(o.dq, n); } a.tick('fo', false); await M.play(); assert.equal(o.dq, 0); storage.kept.clear();
  });
});
