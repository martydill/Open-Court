// The full screen buttons, on a stand-in for the browser's own full screen.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { el, clearPage } from '../page.js';
const { FullScreen } = await import('../../src/app/fullscreen.js'), IDS = ['fsM', 'fs', 'fsP'], settle = () => new Promise(r => setTimeout(r, 0));

function start({ can = true, allowed = true, lock = true } = {}) {
  clearPage(); const log = []; let heard; const go = e => { document.fullscreenElement = e; heard(); };
  Object.assign(document, { fullscreenEnabled: can, fullscreenElement: null, addEventListener: (n, fn) => { if (n === 'fullscreenchange') heard = fn; }, exitFullscreen: async () => go(null), documentElement: { async requestFullscreen() { if (!allowed) throw new TypeError('no'); go(this); } } });
  navigator.keyboard = lock ? { lock: async l => { log.push('lock ' + l); }, unlock: () => log.push('unlock') } : undefined;
  new FullScreen({ match: { pause: () => log.push('pause') }, office: { say: t => log.push(t) } }); return { log, out: () => go(null) };
}

describe('full screen', () => {
  test('every button goes in and out, and says which', async () => { for (const id of IDS) { start(); assert.equal(el(id).attrs['aria-label'], 'Full screen'); el(id).onclick(); await settle(); assert.equal(document.fullscreenElement, document.documentElement); for (const i of IDS) assert.equal(el(i).attrs['aria-label'], 'Leave full screen'); el(id).onclick(); await settle(); assert.equal(document.fullscreenElement, null); assert.equal(el(id).attrs['aria-label'], 'Full screen'); } });
  test('Esc is kept for the game where the browser lets it', async () => { const { log } = start(); el('fs').onclick(); await settle(); assert.deepEqual(log, ['lock Escape']); el('fs').onclick(); await settle(); assert.deepEqual(log, ['lock Escape', 'unlock'], 'and the button doesn’t pause'); });
  test('getting out any other way pauses, also after the button was used', async () => { const { log, out } = start({ lock: false }); for (let i = 0; i < 2; i++) { el('fs').onclick(); await settle(); } el('fs').onclick(); await settle(); assert.deepEqual(log, []); out(); assert.deepEqual(log, ['pause']); });
  test('a browser that refuses says so', async () => { const { log } = start({ allowed: false }); el('fsM').onclick(); await settle(); assert.equal(log.length, 1); assert.match(log[0], /didn’t allow/); });
  test('there are no buttons where it can’t be done', () => { for (const can of [true, false]) { start({ can }); for (const id of IDS) assert.equal(el(id).hidden, !can); } });
});
