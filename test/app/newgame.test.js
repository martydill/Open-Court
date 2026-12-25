// Changing to another game: nothing that was on its way in the old one may turn up in the new one.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

// Just enough of a page to load the program, and next to nothing of three.js: none of what is used here draws.
const code = s => 'data:text/javascript,' + encodeURIComponent(s), classes = { add() { }, remove() { } };
register(code(`export const resolve = (s, c, next) => s === 'three' ? { url: ${JSON.stringify(code('export class Vector3 { }'))}, shortCircuit: true } : next(s, c);`));
Object.assign(globalThis, { matchMedia: () => ({ matches: false }), location: { search: '' }, screen: { width: 1000, height: 1000 }, devicePixelRatio: 1, document: { getElementById: () => ({ classList: classes }) } });
const { App } = await import('../../src/app/app.js'), { Graphics } = await import('../../src/broadcast/graphics.js');

function program() {
  const app = Object.create(App.prototype), clear = { clear() { } }; return Object.assign(app, { makeGame: o => ({ o }), demoGame: () => ({ o: {} }), squad: { dressAll() { } }, reactions: clear, replay: clear, cutaway: clear, director: { reset() { } }, hud: { reset() { } }, graphics: new Graphics(app) });
}
const second = app => { for (let i = 0; i < 60; i++) app.graphics.step(1 / 60); };

describe('a wipe on its way over the screen', () => {
  test('brings nothing from the old game into the new one', () => { for (const o of [undefined, { user: true }]) { const app = program(); let shown = 0; app.graphics.wiping = { t: .2, fn: () => { shown++; } }; app.newGame(o); second(app); assert.equal(shown, 0); assert.equal(app.graphics.wiping, null); } });
  test('can start a new game itself, as the one after the introductions does', () => { const app = program(), o = { user: true }; app.graphics.wiping = { t: .2, fn: () => app.newGame(o) }; second(app); assert.equal(app.G.o, o); assert.equal(app.graphics.wiping, null); });
  test('still does its work when the game stays the same', () => { const app = program(); let shown = 0; app.graphics.wiping = { t: .2, fn: () => { shown++; } }; second(app); assert.equal(shown, 1); });
});
