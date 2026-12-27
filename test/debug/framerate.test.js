// The frame rate in the corner, and the box in the Debug section that switches it.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { el, clearPage, storage } from '../page.js';
location.search = '?debug'; const { query } = await import('../../src/dom.js'), { store } = await import('../../src/app/settings.js'), { FrameRate } = await import('../../src/debug/framerate.js');
beforeEach(() => { storage.kept.clear(); clearPage(); query.delete('fps'); query.set('debug', ''); });
const shown = () => el('fps').textContent, tick = (on, r) => { el('fr').checked = on; el('fr').onchange(); r.show(20, 1); };

test('is off until the box is ticked, and goes when it is cleared', () => { const r = new FrameRate(); r.show(20, 1); assert.equal(shown(), ''); tick(true, r); assert.equal(shown(), '50 fps, level 1'); tick(false, r); assert.equal(shown(), ''); });
test('is remembered', () => { tick(true, new FrameRate()); assert.equal(store('fps'), true); clearPage(); const r = new FrameRate(); assert.ok(el('fr').checked); r.show(10, 0); assert.equal(shown(), '100 fps, level 0'); });
test('stays away without the Debug section, where nobody could switch it off', () => { store('fps', true); query.delete('debug'); const r = new FrameRate(); r.show(20, 1); assert.equal(shown(), ''); });
test('isn’t switched on by the address any more', () => { query.set('fps', ''); const r = new FrameRate(); r.show(20, 1); assert.equal(shown(), ''); });
