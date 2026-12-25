// The coaching panel: calling a timeout, and telling the team what to do.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { el, clearPage } from '../page.js';
import { empty, game, put } from '../helpers.js';
const { CoachPanel } = await import('../../src/app/coachpanel.js');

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
    const { C, panel } = start('pause'); panel.open(false); assert.deepEqual([on('chP'), on('chD'), on('chF')], [['Our style'], ['Our style'], ['Nobody']]); choose('chP', 'Push it'); choose('chD', 'Protect the paint'); assert.deepEqual([C.calls[0].pace, C.calls[0].guard], ['push', 'paint']); assert.deepEqual([on('chP'), on('chD')], [['Push it'], ['Protect the paint']]); choose('chP', 'Our style'); assert.equal(C.calls[0].pace, ''); assert.equal(C.calls[0].guard, 'paint', 'one leaves the other alone');
  });
  test('the next play can be for any of his five', () => { const { G, C, panel } = start('pause'); panel.open(false); assert.deepEqual(row('chF').map(b => b.textContent), ['Nobody', ...G.team(0).map(p => p.name)]); choose('chF', G.p[2].name); assert.equal(C.calls[0].play, G.p[2].key); assert.deepEqual(on('chF'), [G.p[2].name]); choose('chF', 'Nobody'); assert.equal(C.calls[0].play, null); });
  test('it names the man to double, and goes on naming him when another gets hot', () => { const { G, C, panel } = start('pause'), at = () => row('chD').at(-1).textContent; G.p[7].st.pts = 20; G.score[1] = 20; panel.open(false); assert.equal(at(), `Double ${G.p[7].name}`); choose('chD', at()); assert.equal(C.calls[0].on, G.p[7].key); G.p[8].st.pts = 30; G.score[1] = 50; panel.draw(); assert.equal(at(), `Double ${G.p[7].name}`); });
});

describe('screens and match-ups', () => {
  test('what to do about a screen is one of four', () => { const { G, panel } = start('pause'); panel.open(false); assert.deepEqual(row('chK').map(b => b.textContent), ['Our style', 'Drop back', 'Switch', 'Hedge']); assert.deepEqual(on('chK'), ['Our style']); choose('chK', 'Switch'); assert.equal(G.matchups.screen[0], 'switch'); assert.deepEqual(on('chK'), ['Switch']); });
  test('open from the panel and go back to it, and to the floor from there after a timeout', () => { const { log, app, panel } = start(); panel.timeout(); el('chM').onclick(); assert.equal(log.at(-1), 'matchp'); el('muX').onclick(); assert.equal(log.at(-1), 'coachp'); el('chX').onclick(); assert.equal(app.mode, 'play'); });
  test('a line for each opponent says who has him', () => { const { G, panel } = start('pause'); panel.open(false); el('chM').onclick(); assert.equal(row('muL').length, 5); G.team(1).forEach((q, i) => { assert.equal(line(i, 0).textContent || line(i, 0).kids[0], q.name); assert.equal(line(i, 2).value, G.p[i].key); assert.deepEqual(line(i, 2).children.map(o => o.value), G.team(0).map(p => p.key)); }); assert.ok(el('muR').disabled); });
  test('another man for one opponent moves the other line too, and can be taken back', () => { const { G, panel } = start('pause'); panel.open(false); el('chM').onclick(); const list = line(0, 2); list.value = G.p[2].key; list.onchange(); assert.equal(G.guard(G.p[5]), G.p[2]); assert.deepEqual([line(0, 2).value, line(2, 2).value], [G.p[2].key, G.p[0].key]); assert.equal(document.activeElement, line(0, 2), 'he is still on the same list'); assert.ok(!el('muR').disabled); el('muR').onclick(); assert.equal(G.guard(G.p[5]), G.p[0]); assert.equal(line(0, 2).value, G.p[0].key); assert.ok(el('muR').disabled); });
  test('how closely is said for each of them', () => { const { G, panel } = start('pause'); panel.open(false); el('chM').onclick(); const lit = i => line(i, 3).children.map(b => b.attrs['aria-pressed']); assert.deepEqual(lit(1), ['false', 'true', 'false']); line(1, 3).children[2].onclick(); assert.equal(G.matchups.on(G.p[6]), 1); assert.deepEqual(lit(1), ['false', 'false', 'true']); assert.deepEqual(lit(0), ['false', 'true', 'false']); assert.equal(document.activeElement, line(1, 3).children[2]); line(1, 3).children[1].onclick(); assert.equal(G.matchups.on(G.p[6]), 0); assert.ok(el('muR').disabled); });
});
