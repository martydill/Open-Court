// The keyboard's place in the menus: kept when a screen is drawn afresh or another comes, and left alone when a pointer or the game is in use.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

const heard = {}, body = { observed: null }; let changed = null;
Object.assign(globalThis, { matchMedia: () => ({ matches: false }), location: { search: '' }, addEventListener: (n, fn) => { heard[n] = fn; }, document: { body, activeElement: body, getElementById: () => null }, MutationObserver: class { constructor(fn) { changed = fn; } observe(e) { body.observed = e; } } });
const { KeyFocus } = await import('../../src/app/keyfocus.js');
// a control on the screen, or with gone set, one that was taken away
const control = (name, more = {}) => ({ name, isConnected: true, getClientRects: () => [1], matches: s => s.includes('button'), ...more });
function start(mode = 'menu') {
  const all = [control('a'), control('b')], root = { contains: e => all.includes(e), closest: () => null }, log = [], app = { mode }, menu = { on: false, root: () => root, note: (r, e) => log.push('at ' + e.name), keep: () => log.push('kept') }; document.activeElement = body; new KeyFocus(app, menu);
  const focus = e => { document.activeElement = e; heard.focusin({ target: e }); }, key = (code, repeat = false) => { const e = { code, repeat, stopped: false, preventDefault() { this.stopped = true; } }; heard.keydown(e); return e; }, lose = e => { e.isConnected = false; document.activeElement = body; log.length = 0; changed(); return log.slice(); };
  return { all, root, log, app, menu, focus, key, lose };
}

describe('the place of the keyboard', () => {
  test('is found again when the control he was on is gone', () => { const p = start(); p.focus(p.all[0]); p.key('Enter'); assert.deepEqual(p.lose(p.all[0]), ['kept']); });
  test('is noted before a press can change anything', () => { const p = start(); p.focus(p.all[1]); p.log.length = 0; p.key('Enter'); assert.deepEqual(p.log, ['at b']); });
  test('is left alone while he still has one', () => { const p = start(); p.focus(p.all[0]); p.key('Tab'); p.log.length = 0; changed(); assert.deepEqual(p.log, []); });
  test('is nobody’s business when he points, plays, or uses a gamepad', () => {
    let p = start(); p.focus(p.all[0]); p.key('Enter'); heard.pointerdown(); assert.deepEqual(p.lose(p.all[0]), []); for (const mode of ['play', 'intro']) { p = start(mode); p.focus(p.all[0]); p.key('Space'); assert.deepEqual(p.lose(p.all[0]), [], mode); } p = start(); p.focus(p.all[0]); p.key('Enter'); p.menu.on = true; assert.deepEqual(p.lose(p.all[0]), []);
  });
  test('is never behind a loading screen', () => { const p = start(); p.focus(p.all[0]); p.key('Enter'); p.root.closest = s => s.includes('[inert]') ? p.root : null; assert.deepEqual(p.lose(p.all[0]), []); });
  test('is kept for a screen reader, whose presses have no pointer', () => { const p = start(); p.focus(p.all[0]); heard.click({ isTrusted: true, detail: 1 }); assert.deepEqual(p.lose(p.all[0]), []); const q = start(); q.focus(q.all[0]); heard.click({ isTrusted: true, detail: 0 }); assert.deepEqual(q.lose(q.all[0]), ['kept']); });
});
test('a key held down presses only the button it went down on', () => { const p = start(); p.focus(p.all[0]); assert.ok(!p.key('Enter').stopped); assert.ok(!p.key('Enter', true).stopped, 'the same one may repeat'); p.focus(p.all[1]); for (const k of ['Enter', 'Space']) assert.ok(p.key(k, true).stopped, k); assert.ok(!p.key('ArrowDown', true).stopped); assert.ok(!p.key('Enter').stopped); });
