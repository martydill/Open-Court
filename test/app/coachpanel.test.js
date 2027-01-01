// The coaching panel: calling a timeout, and telling the team what to do.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { el, clearPage } from '../page.js';
import { empty, game, put } from '../helpers.js';
import { PLAYS, SECTIONS, bookOf, playOf } from '../../src/game/playbook.js';
const { CoachPanel } = await import('../../src/app/coachpanel.js'), { drawing } = await import('../../src/app/playpanel.js');

function start(mode = 'play', o = {}) {
  clearPage(); const G = o.solo ? game({ user: true, ...o }) : empty({ user: true, ...o }), log = [], app = { G, mode, match: { pause() { log.push('pause'); app.mode = 'pause'; }, resume() { log.push('resume'); app.mode = 'play'; }, show: p => log.push(p), subs: from => log.push('subs from ' + from) } }; if (!o.solo) { G.phase = 'live'; G.poss = 0; G.give(put(G.p[0], 0, 4), 'drib'); } return { G, app, log, panel: new CoachPanel(app), C: G.coaching };
}
const line = (i, k) => el('muL').children[i].children[k];
const row = id => el(id).children, on = id => row(id).filter(b => b.attrs['aria-pressed'] === 'true').map(b => b.textContent), choose = (id, text) => row(id).find(b => b.textContent === text).onclick();

describe('a timeout', () => {
  test('stops the game and opens the panel; Done goes back to the floor', () => { const { C, app, log, panel } = start(), n = C.left[0]; panel.timeout(); assert.equal(C.left[0], n - 1); assert.equal(C.now, 0); assert.deepEqual(log, ['pause', 'coachp']); assert.equal(el('chH').textContent, 'Timeout'); assert.ok(el('chT').hidden); assert.equal(el('chN').textContent, `${n - 1} left after this one.`); el('chX').onclick(); assert.equal(app.mode, 'play'); assert.equal(log.at(-1), 'resume'); });
  test('that he can’t have says why, and stops nothing', () => { const { G, C, log, panel } = start(); G.give(G.p[5], 'drib'); const n = C.left[0]; panel.timeout(); assert.equal(C.left[0], n); assert.deepEqual(log, []); assert.match(G.msg.txt, /need the ball/); });
  test('can be called from the pause screen too, but not from the menu or in practice', () => { let s = start('pause'); s.panel.timeout(); assert.deepEqual(s.log, ['coachp']); assert.equal(s.C.now, 0); s = start('menu'); s.panel.timeout(); assert.equal(s.C.now, null); assert.deepEqual(s.log, []); s = start('play', { solo: true }); s.G.msg = null; s.panel.timeout(); assert.equal(s.G.msg, null); assert.deepEqual(s.log, []); });
});

describe('the panel', () => {
  test('opened from the pause screen goes back there', () => { const { log, panel } = start('pause'); el('coach').onclick(); assert.equal(el('chH').textContent, 'Coaching'); assert.ok(!el('chT').hidden); assert.ok(!el('chT').disabled); panel.close(); assert.deepEqual(log, ['coachp', 'pausep']); el('chS').onclick(); assert.equal(log.at(-1), 'subs from coachp'); });
  test('says when there is no timeout to be had, and how many are left', () => { const { G, C, panel } = start('pause'); panel.open(false); assert.equal(el('chT').textContent, `Call a timeout (${C.left[0]} left)`); G.give(G.p[5], 'drib'); panel.draw(); assert.ok(el('chT').disabled); assert.match(el('chN').textContent, /^You need the ball.*\.$/); C.left[0] = 0; panel.draw(); assert.ok(el('chT').disabled); assert.equal(el('chN').textContent, '', 'the button says it already'); });
  test('shows what was called, and changes it', () => {
    const { C, panel } = start('pause'); panel.open(false); assert.deepEqual([on('chP'), on('chD')], [['Our style'], ['Our style']]); choose('chP', 'Push it'); choose('chD', 'Protect the paint'); assert.deepEqual([C.calls[0].pace, C.calls[0].guard], ['push', 'paint']); assert.deepEqual([on('chP'), on('chD')], [['Push it'], ['Protect the paint']]); choose('chP', 'Our style'); assert.equal(C.calls[0].pace, ''); assert.equal(C.calls[0].guard, 'paint', 'one leaves the other alone');
  });
  test('says what the next play is, and opens the playbook', () => { const { G, C, log, panel } = start('pause'); panel.open(false); assert.equal(el('chF').textContent, 'None'); C.call(0, { set: 'pin', play: G.p[1].key }); panel.draw(); assert.equal(el('chF').textContent, `Off a screen for ${G.p[1].name}`); C.call(0, { set: 'give' }); panel.draw(); assert.equal(el('chF').textContent, 'Give and go', 'that one is for whoever has the ball'); C.call(0, { set: '' }); panel.draw(); assert.equal(el('chF').textContent, `A screen for ${G.p[1].name}`); el('chF').onclick(); assert.equal(log.at(-1), 'playp'); el('plX').onclick(); assert.equal(log.at(-1), 'coachp'); });
  test('it names the man to double, and goes on naming him when another gets hot', () => { const { G, C, panel } = start('pause'), at = () => row('chD').at(-1).textContent; G.p[7].st.pts = 20; G.score[1] = 20; panel.open(false); assert.equal(at(), `Double ${G.p[7].name}`); choose('chD', at()); assert.equal(C.calls[0].on, G.p[7].key); G.p[8].st.pts = 30; G.score[1] = 50; panel.draw(); assert.equal(at(), `Double ${G.p[7].name}`); });
});

describe('screens and match-ups', () => {
  test('what to do about a screen is one of four', () => { const { G, panel } = start('pause'); panel.open(false); assert.deepEqual(row('chK').map(b => b.textContent), ['Our style', 'Drop back', 'Switch', 'Hedge']); assert.deepEqual(on('chK'), ['Our style']); choose('chK', 'Switch'); assert.equal(G.matchups.screen[0], 'switch'); assert.deepEqual(on('chK'), ['Switch']); });
  test('open from the panel and go back to it, and to the floor from there after a timeout', () => { const { log, app, panel } = start(); panel.timeout(); el('chM').onclick(); assert.equal(log.at(-1), 'matchp'); el('muX').onclick(); assert.equal(log.at(-1), 'coachp'); el('chX').onclick(); assert.equal(app.mode, 'play'); });
  test('one point is a point, and any other number points', () => { const { G, panel } = start('pause'); G.p[5].st.pts = 1; G.p[6].st.pts = 2; panel.open(false); el('chM').onclick(); assert.match(panel.men.about(G.p[5]), /, 1 point,/); assert.match(panel.men.about(G.p[6]), /, 2 points,/); });
  test('a line for each opponent says who has him', () => { const { G, panel } = start('pause'); panel.open(false); el('chM').onclick(); assert.equal(row('muL').length, 5); G.team(1).forEach((q, i) => { assert.equal(line(i, 0).textContent || line(i, 0).kids[0], q.name); assert.equal(line(i, 2).value, G.p[i].key); assert.deepEqual(line(i, 2).children.map(o => o.value), G.team(0).map(p => p.key)); }); assert.ok(el('muR').disabled); });
  test('another man for one opponent moves the other line too, and can be taken back', () => { const { G, panel } = start('pause'); panel.open(false); el('chM').onclick(); const list = line(0, 2); list.value = G.p[2].key; list.onchange(); assert.equal(G.guard(G.p[5]), G.p[2]); assert.deepEqual([line(0, 2).value, line(2, 2).value], [G.p[2].key, G.p[0].key]); assert.equal(document.activeElement, line(0, 2), 'he is still on the same list'); assert.ok(!el('muR').disabled); el('muR').onclick(); assert.equal(G.guard(G.p[5]), G.p[0]); assert.equal(line(0, 2).value, G.p[0].key); assert.ok(el('muR').disabled); });
  test('how closely is said for each of them', () => { const { G, panel } = start('pause'); panel.open(false); el('chM').onclick(); const lit = i => line(i, 3).children.map(b => b.attrs['aria-pressed']); assert.deepEqual(lit(1), ['false', 'true', 'false']); line(1, 3).children[2].onclick(); assert.equal(G.matchups.on(G.p[6]), 1); assert.deepEqual(lit(1), ['false', 'false', 'true']); assert.deepEqual(lit(0), ['false', 'true', 'false']); assert.equal(document.activeElement, line(1, 3).children[2]); line(1, 3).children[1].onclick(); assert.equal(G.matchups.on(G.p[6]), 0); assert.ok(el('muR').disabled); });
});

test('in a zone he chooses which, and is told whom a box-and-one is for', () => { const { G, C, panel } = start('pause'); panel.open(false); assert.ok(el('chZ').hidden); choose('chD', 'Zone'); assert.equal(C.calls[0].guard, 'zone'); assert.ok(!el('chZ').hidden); G.p[6].st.pts = 20; G.score[1] = 22; panel.draw(); assert.deepEqual(row('chZ').map(b => b.textContent), ['2-3', '3-2', '1-3-1', '2-1-2', `Box-and-one on ${G.p[6].name}`]); assert.deepEqual(on('chZ'), ['2-3']); choose('chZ', '1-3-1'); assert.equal(C.calls[0].shape, '131'); assert.deepEqual([on('chD'), on('chZ')], [['Zone'], ['1-3-1']]); choose('chD', 'Our style'); assert.ok(el('chZ').hidden); });

describe('the playbook', () => {
  const book = () => { const s = start('pause'); s.panel.open(false); el('chF').onclick(); return s; }, name = b => b.kids.find(k => k.tagName === 'B').kids[0], lit = id => row(id).findIndex(b => b.attrs['aria-pressed'] === 'true');
  const cards = kind => bookOf(TEAM()).filter(p => p.kind === kind), TEAM = () => shown.T[0]; let shown;
  const section = (s, i) => { shown = s.G; row('plK')[i].onclick(); return SECTIONS[i][0]; };
  test('has a card for every play the club has, section by section, with a drawing, and one for none', () => { const s = book(); SECTIONS.forEach(([kind, text], i) => { assert.equal(section(s, i), kind); assert.equal(row('plK')[i].kids[0], text); assert.equal(lit('plK'), i); assert.deepEqual(row('plL').map(name), ['No play', ...cards(kind).map(p => p.name)]); row('plL').slice(1).forEach(b => assert.match(b.kids[0].innerHTML, /^<svg.*class="(?:run|pass)".*<\/svg>$/)); assert.equal(lit('plL'), 0); }); assert.match(el('plN').textContent, new RegExp(`${bookOf(s.G.T[0]).length} plays`)); });
  test('it opens where the play he has called is, or at what could be run now', () => { const s = book(); assert.equal(lit('plK'), 0); s.C.call(0, { inb: 'box' }); el('chF').onclick(); assert.equal(lit('plK'), 2); assert.equal(name(row('plL')[lit('plL')]), 'Box'); s.C.call(0, { inb: '' }); s.C.call(1, { guard: 'zone' }); el('chF').onclick(); assert.equal(lit('plK'), 1); });
  test('a play is chosen there, and taken back', () => { const s = book(), { G, C } = s; section(s, 0); const [, second] = cards('half'); row('plL')[2].onclick(); assert.equal(C.calls[0].set, second.id); assert.equal(lit('plL'), 2); assert.equal(document.activeElement, row('plL')[2]); assert.equal(G.plays.last.half, second.id, 'the button calls it again'); row('plL')[0].onclick(); assert.equal(C.calls[0].set, ''); assert.equal(lit('plL'), 0); });
  test('one for a throw-in is kept beside the other, and the panel names both', () => { const s = book(), { C } = s; section(s, 0); row('plL')[1].onclick(); const a = playOf(C.calls[0].set); section(s, 2); row('plL')[1].onclick(); const b = playOf(C.calls[0].inb); assert.equal(b.kind, 'base'); assert.equal(C.calls[0].set, a.id); section(s, 3); assert.equal(lit('plL'), 0, 'that one is thrown in from elsewhere'); el('plX').onclick(); assert.equal(el('chF').textContent, `${a.name}. Throw-in: ${b.name}`); C.call(0, { set: '' }); s.panel.draw(); assert.equal(el('chF').textContent, `Throw-in: ${b.name}`); });
  test('so is the man it is for', () => { const { G, C } = book(); assert.deepEqual(row('plF').map(b => b.kids[0]), ['Whoever suits it', ...G.team(0).map(p => p.name)]); assert.equal(lit('plF'), 0); row('plF')[3].onclick(); assert.equal(C.calls[0].play, G.p[2].key); assert.equal(lit('plF'), 3); assert.equal(name(row('plL')[0]), `A screen for ${G.p[2].name}`); row('plF')[0].onclick(); assert.equal(C.calls[0].play, null); });
  test('every drawing stays inside its frame, and shows a pass or somebody going at the basket', () => { for (const p of PLAYS) { const svg = drawing(p); assert.doesNotMatch(svg, /NaN|undefined/, p.id); if (!p.steps.some(s => s.drive)) assert.match(svg, /class="pass"/, p.id); const [x0, y0, w, h] = svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number), inside = (x, y, r) => assert.ok(x >= x0 + r && x <= x0 + w - r && y >= y0 + r && y <= y0 + h - r, `${p.id} ${x} ${y}`); for (const [, d] of svg.matchAll(/class="(?:run|pass)" d="([^"]+)"/g)) for (const [, x, y] of d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)) inside(+x, +y, 0); for (const [, x, y] of svg.matchAll(/class="(?:man|star)" cx="([^"]+)" cy="([^"]+)"/g)) inside(+x, +y, .4); } });
});

test('the coach can choose either eligible throw-in spot during a timeout', () => {
  const { G, panel } = start();
  G.per = 4; G.clock = 30; G.ball.z = -8; G.ball.st = 'hold';
  panel.timeout();
  assert.ok(!el('chSpot').hidden); assert.ok(G.next.s.z > 0);
  el('chSpot').onclick(); assert.ok(G.next.s.z < 0);
  el('chSpot').onclick(); assert.ok(G.next.s.z > 0);
});

test('the challenge button is available only until the whistle is resolved', () => {
  const { G, panel } = start('pause');
  G.dead('Out of bounds', 1); G.officials.offer(0, false);
  panel.open(false); assert.ok(!el('chReview').hidden);
  el('chReview').onclick(); assert.ok(el('chReview').hidden);
  assert.equal(G.msg.txt, 'Call confirmed');
});
