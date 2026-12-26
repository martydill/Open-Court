// The page with the volume sliders.
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { el, clearPage, storage } from '../page.js';
import { FakeContext } from '../sound/audio.js';
const { SoundPanel } = await import('../../src/app/soundpanel.js'), { VOLUMES, loadVolumes, store } = await import('../../src/app/settings.js'), audio = await import('../../src/audio.js');
beforeEach(() => { storage.kept.clear(); globalThis.AudioContext = FakeContext; if (audio.isOn()) audio.sound(false); });

function start() { clearPage(); for (const id of ['sd', 'sd3']) el(id).checked = true; const shown = [], P = new SoundPanel({ match: { show: n => shown.push(n) } }); return { P, shown, slide: (id, v) => { el(id).value = String(v); el(id).oninput(); }, let: id => el(id).onchange() }; }

describe('the sliders', () => {
  test('begin where they were left, and say so', () => { store('volumes', { all: 60, crowd: 0 }); start(); assert.deepEqual(['vA', 'vC', 'vF', 'vM', 'vS'].map(id => el(id).value), [60, 80, 0, 80, 80]); assert.equal(el('vAo').textContent, '60%'); assert.equal(el('vFo').textContent, 'Off'); assert.equal(el('vF').attrs['aria-valuetext'], 'Off'); });
  test('are remembered when they are let go', () => { const s = start(); s.slide('vM', 35); assert.equal(el('vMo').textContent, '35%'); assert.equal(store('volumes'), null, 'not at every step on the way'); s.let('vM'); assert.deepEqual(store('volumes'), { ...VOLUMES, music: 35 }); });
  test('can all be put back at once', () => { const s = start(); s.slide('vC', 5); s.slide('vS', 0); s.let('vS'); el('soR').onclick(); assert.deepEqual(store('volumes'), VOLUMES); assert.equal(el('vC').value, 80); });
  test('nonsense in the store is as on a first visit, and too much is the most', () => { store('volumes', { all: 'loud', court: 400, crowd: -3, music: null }); assert.deepEqual(loadVolumes(), { all: 80, court: 100, crowd: 0, music: 80, signals: 80 }); store('volumes', { all: 10 }); assert.deepEqual(loadVolumes(true), VOLUMES); assert.equal(store('volumes').all, 10); });
});

describe('the page', () => {
  test('goes back to where it was opened, and to that button', () => { const s = start(); for (const [by, from] of [['sdM', 'menu'], ['sdP', 'pausep']]) { el(by).onclick(); assert.equal(s.shown.at(-1), 'soundp'); el('soX').onclick(); assert.equal(s.shown.at(-1), from); assert.equal(document.activeElement, el(by)); } });
  test('can be heard on the menu too, but leaves it as quiet as it was', () => { start(); el('sdM').onclick(); assert.ok(audio.isOn()); el('soX').onclick(); assert.ok(!audio.isOn()); audio.sound(true); el('sdP').onclick(); el('soX').onclick(); assert.ok(audio.isOn(), 'a game goes on sounding'); });
  test('is silent while the sound is switched off, until it is switched on there', () => { const { P } = start(); el('sd').checked = false; el('sdM').onclick(); assert.ok(!audio.isOn()); P.toggle(true); assert.ok(audio.isOn()); el('soX').onclick(); P.toggle(true); assert.ok(!audio.isOn(), 'the switch on the menu starts nothing by itself'); });
});
