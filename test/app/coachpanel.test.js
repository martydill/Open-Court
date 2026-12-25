// The coaching panel: calling a timeout, and telling the team what to do.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { el, clearPage } from '../page.js';
import { empty, game, put } from '../helpers.js';
const { CoachPanel } = await import('../../src/app/coachpanel.js');

function start(mode = 'play', o = {}) {
  clearPage(); const G = o.solo ? game({ user: true, ...o }) : empty({ user: true, ...o }), log = [], app = { G, mode, match: { pause() { log.push('pause'); app.mode = 'pause'; }, resume() { log.push('resume'); app.mode = 'play'; }, show: p => log.push(p), subs: from => log.push('subs from ' + from) } }; if (!o.solo) { G.phase = 'live'; G.poss = 0; G.give(put(G.p[0], 0, 4), 'drib'); } return { G, app, log, panel: new CoachPanel(app), C: G.coaching };
}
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
