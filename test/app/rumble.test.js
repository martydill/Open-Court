// The motors in the gamepad: what shakes them, how hard, and when they keep still.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { el, clearPage, pad } from '../page.js';
const { Rumble } = await import('../../src/app/rumble.js');

// a program in which you play man 3; felt: every time the gamepad was told to shake
function start(more = {}, actuator) { clearPage(); el('vb').checked = true; const felt = [], app = { time: 5, mode: 'play', demo: false, input: { last: 'pad' }, G: { o: {}, ctrl: { id: 3 } }, ...more }; pad.now = { buttons: [], axes: [], vibrationActuator: actuator ?? { playEffect(type, how) { assert.equal(type, 'dual-rumble'); felt.push(how); return Promise.resolve(); } } }; const R = new Rumble(app); return { app, R, felt, on(...l) { for (const e of l) { app.time += 1; R.event(e); } return felt; } }; }

describe('the gamepad shakes', () => {
  test('for what your man does or feels', () => { const l = [{ n: 'dunk', by: 3 }, { n: 'block', by: 3 }, { n: 'block', by: 7, on: 3 }, { n: 'steal', by: 3 }, { n: 'bump', v: 3, men: [3, 8] }, { n: 'ankle', by: 3 }, { n: 'charge', by: 3 }, { n: 'dive', by: 3 }, { n: 'hang', by: 3 }]; for (const e of l) { const { felt, on } = start(); on(e); assert.equal(felt.length, 1, e.n); const [f] = felt; assert.ok(f.strongMagnitude >= 0 && f.strongMagnitude <= 1 && f.weakMagnitude > 0 && f.weakMagnitude <= 1 && f.duration > 0 && f.duration < 400); } });
  test('and the horn, but nothing anybody else does', () => { assert.equal(start().on({ n: 'buzzer' }).length, 1); assert.deepEqual(start().on({ n: 'dunk', by: 4 }, { n: 'block', by: 7, on: 4 }, { n: 'bump', v: 6, men: [2, 8] }, { n: 'bump', v: 6 }, { n: 'bump', v: .8, men: [3, 8] }, { n: 'score', by: 3, team: 0 }), []); });
  test('a dunk harder than a steal, and a hard knock harder than a soft one', () => { const [a, b, c, d] = start().on({ n: 'dunk', by: 3 }, { n: 'steal', by: 3 }, { n: 'bump', v: 4.5, men: [3, 6] }, { n: 'bump', v: 2, men: [3, 6] }); assert.ok(a.strongMagnitude > b.strongMagnitude); assert.ok(c.strongMagnitude > d.strongMagnitude); });
  test('a little at a perfect release', () => { const { R, felt } = start(); R.perfect(); assert.equal(felt.length, 1); assert.equal(felt[0].strongMagnitude, 0); });
  test('once for things that happen together', () => { const { R, felt, app } = start(); for (let i = 0; i < 10; i++) { app.time += .01; R.event({ n: 'bump', v: 3, men: [3, 8] }); } assert.equal(felt.length, 1); app.time += .3; R.event({ n: 'bump', v: 3, men: [3, 8] }); assert.equal(felt.length, 2); });
});

describe('it keeps still', () => {
  const e = { n: 'dunk', by: 3 };
  test('when it is switched off, with the keyboard, behind the menu and in a replay or an introduction', () => { for (const more of [{ demo: true }, { mode: 'intro' }, { mode: 'pause' }, { input: { last: 'keys' } }]) assert.deepEqual(start(more).on(e), []); const s = start(); el('vb').checked = false; assert.deepEqual(s.on(e), []); });
  test('with a gamepad that can’t, or says no, and nothing breaks', async () => { for (const a of [{}, { playEffect() { throw new Error('no'); } }, { playEffect: () => Promise.reject(new Error('no')) }, { playEffect() { } }]) assert.doesNotThrow(() => start({}, a).on(e)); await new Promise(r => setTimeout(r)); const s = start(); pad.now = null; assert.doesNotThrow(() => s.on(e)); });
});
