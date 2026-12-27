// Changing which key or gamepad button does what: who gives way, what can't be had, what is remembered, and the page for it.
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { el, clearPage, storage, press, pad, Element } from '../page.js';
const { KEYS, PAD, adopt, allowed, bind, changed, kept, keyName, padName, printed, restore, unbind } = await import('../../src/app/bindings.js'), { ROWS, Remap } = await import('../../src/app/remap.js'), { Guide } = await import('../../src/app/guide.js'), { store } = await import('../../src/app/settings.js');
const { Input } = await import('../../src/app/input.js'), { PadMenu } = await import('../../src/app/padmenu.js');
beforeEach(() => { storage.kept.clear(); restore('keys'); restore('pad'); printed({}); pad.now = null; });
// nothing does two things, and everything has something
const sound = () => { for (const m of [KEYS, PAD]) { const l = Object.values(m).flat(); assert.equal(new Set(l).size, l.length); for (const n in m) assert.ok(m[n].length > 0 && m[n].length < 3 && m[n].every(c => c != null), n); } };

describe('putting a key somewhere', () => {
  test('that was free only moves out what was there', () => { assert.deepEqual(bind('keys', 'shoot', 0, 'KeyX'), { from: undefined }); assert.deepEqual(KEYS.shoot, ['KeyX', 'KeyJ']); assert.deepEqual(bind('pad', 'shoot', 1, 11), { from: undefined }); assert.deepEqual(PAD.shoot, [2, 11]); sound(); });
  test('that had something else to do makes the two trade places', () => { assert.deepEqual(bind('keys', 'shoot', 0, 'KeyE'), { from: 'pass' }); assert.deepEqual([KEYS.shoot, KEYS.pass], [['KeyE', 'KeyJ'], ['Space', 'KeyK']]); assert.deepEqual(bind('pad', 'pass', 0, 2), { from: 'shoot' }); assert.deepEqual([PAD.pass, PAD.shoot], [[2], [0]]); sound(); });
  test('in an empty place takes it away from the other, unless that has no more', () => { assert.deepEqual(bind('pad', 'shoot', 1, 5), { from: 'sprint' }); assert.deepEqual([PAD.shoot, PAD.sprint], [[2, 5], [7]]); assert.deepEqual(bind('pad', 'move', 1, 0), { only: 'pass' }); assert.deepEqual([PAD.move, PAD.pass], [[1], [0]]); sound(); });
  test('twice for the same thing changes nothing, or only the order', () => { assert.equal(bind('keys', 'shoot', 0, 'Space'), null); assert.equal(bind('keys', 'camera', 1, 'KeyC'), null); assert.deepEqual(bind('keys', 'shoot', 0, 'KeyJ'), { from: undefined }); assert.deepEqual(KEYS.shoot, ['KeyJ', 'Space']); sound(); });
  test('can’t take Escape, or what the browser needs', () => { for (const c of ['Escape', 'ControlLeft', 'AltRight', 'MetaLeft', 'F5', 'CapsLock', 'Delete', 'Backspace', '', 'Unidentified', undefined]) { assert.ok(!allowed('keys', c), c); assert.equal(bind('keys', 'shoot', 0, c), null); } assert.equal(bind('keys', 'pause', 0, 'KeyX'), null); assert.ok(!unbind('keys', 'pause', 0)); for (const c of [-1, 1.5, '2', null]) assert.ok(!allowed('pad', c)); });
  test('a place can be emptied, but not the last one', () => { assert.ok(unbind('keys', 'shoot', 0)); assert.deepEqual(KEYS.shoot, ['KeyJ']); assert.ok(!unbind('keys', 'shoot', 0)); assert.ok(!unbind('keys', 'shoot', 1)); assert.ok(unbind('keys', 'pause', 1)); sound(); });
});

describe('from one visit to the next', () => {
  test('only what differs is kept, and comes back', () => { assert.deepEqual(kept(), {}); bind('keys', 'shoot', 0, 'KeyE'); unbind('keys', 'pause', 1); const k = JSON.parse(JSON.stringify(kept())), was = JSON.stringify(KEYS); assert.deepEqual(Object.keys(k), ['keys']); restore('keys'); assert.ok(!changed('keys')); adopt(k); assert.equal(JSON.stringify(KEYS), was); sound(); });
  test('nothing kept is as at first', () => { bind('pad', 'shoot', 0, 9); for (const s of [null, undefined, {}, 'x', { pad: null }, { pad: 3 }]) { adopt(s); assert.ok(!changed('pad')); } });
  test('nonsense never leaves anything without a key, or a key with two things to do', () => {
    adopt({ keys: { shoot: ['KeyE', 'KeyE', 'F5'], pass: ['KeyE'], pause: ['KeyP', 'KeyO'], move: 'KeyQ', up: ['Escape'] }, pad: { shoot: [0] } }); sound(); assert.equal(KEYS.pause[0], 'Escape'); assert.deepEqual(KEYS.shoot, ['KeyE']); assert.deepEqual(KEYS.pass, ['KeyK'], 'something without one goes by what it had at first'); assert.deepEqual(PAD.pass, [0], 'and when that is gone, all is as at first'); assert.ok(!changed('pad'));
  });
});

test('every key there is to choose has a name', () => {
  for (const [c, n] of [['Digit1', '1'], ['Numpad4', 'Numpad 4'], ['NumpadAdd', 'Numpad +'], ['NumpadEnter', 'Numpad Enter'], ['BracketLeft', '['], ['ArrowUp', 'Up arrow'], ['ShiftLeft', 'Shift'], ['PageDown', 'Page down']]) { assert.ok(allowed('keys', c), c); assert.equal(keyName(c), n); } assert.equal(keyName('ShiftRight', true), 'Right Shift');
  printed({ Semicolon: 'M' }); assert.equal(keyName('Semicolon'), 'M'); assert.equal(padName(10), 'LS'); assert.equal(padName(10, 'DualSense'), 'L3'); assert.equal(padName(12), 'D-pad up'); assert.equal(padName(20), 'Button 21');
});

// the real page, controls and gamepad menu. The window hears only the newest program
let heard = {}; for (const n of ['keydown', 'keyup', 'blur', 'pointerdown']) globalThis.addEventListener(n, e => (heard[n] || []).forEach(fn => fn(e)));
function program(mode = 'pause') {
  clearPage(); heard = {}; const own = globalThis.addEventListener, log = []; globalThis.addEventListener = (n, fn) => { (heard[n] ||= []).push(fn); }; document.querySelectorAll = () => []; el('wait').hidden = true;
  const app = { mode, shift: { press: () => false }, capture: null, skip: () => false, replay: { now: null }, office: { dialogs: [] }, director: { at: { yaw: 0 }, orbit() { }, angles: { next: () => log.push('camera') } }, G: { controls: { stick: {}, press: n => log.push(n), release: n => log.push('-' + n), ease: () => log.push('eased') } }, match: { shown: '', show(p) { this.shown = p; }, back: () => log.push('back'), pause: () => log.push('pause'), coach: { timeout: () => log.push('timeout') } } };
  app.input = new Input(app, new Element('canvas')); const R = app.match.remap = new Remap(app), menu = new PadMenu(app); app.match.guide = new Guide(app); globalThis.addEventListener = own;
  const slot = (what, i = 0) => R.slots.find(([, w, k]) => w === what && k === i)[0], key = (code, o) => press('keydown', { code, ...o }), up = code => press('keyup', { code }), push = (...down) => { pad.now = { id: '', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ value: +down.includes(i) })) }; menu.step(1 / 60); };
  return { app, log, R, slot, key, up, push, says: () => el('bdN').textContent };
}

describe('the page', () => {
  test('has a line for everything', () => { for (const m of [KEYS, PAD]) for (const n in m) assert.ok(ROWS.some(r => r[0] === n), n); });
  test('is opened from the controls for what they show, and goes back there', () => {
    const { app, R } = program(); el('ctP').onclick(); app.match.guide.draw('pad'); el('ctC').onclick(); assert.equal(app.match.shown, 'bindp'); assert.equal(R.device, 'pad'); assert.equal(el('bdP').attrs['aria-pressed'], 'true'); assert.equal(R.slots.length, Object.keys(PAD).length * 2); el('bdK').onclick(); assert.equal(R.slots.length, Object.keys(KEYS).length * 2); el('bdX').onclick(); assert.equal(app.match.shown, 'ctlp'); assert.equal(app.match.guide.device, 'keys'); assert.equal(document.activeElement, el('ctC')); el('ctX').onclick(); assert.equal(app.match.shown, 'pausep');
    app.match.guide.draw('touch'); assert.ok(el('ctC').hidden, 'a touch screen has nothing to change'); app.match.guide.draw('keys'); assert.ok(!el('ctC').hidden);
  });
  test('waits for a key, puts it there and remembers it', () => {
    const { app, R, slot, key, up, says } = program(); R.open('keys', () => { }); const b = slot('shoot'); assert.equal(b.textContent, 'Space'); assert.equal(b.attrs['aria-label'], 'Shoot, jump, 1: Space'); assert.equal(slot('camera', 1).textContent, '–'); b.onclick(); assert.equal(b.textContent, 'Press…'); assert.equal(document.activeElement, b); key('Enter', { repeat: true }); assert.ok(app.capture, 'the Enter that pressed the button is still down');
    let stopped = 0; key('KeyE', { preventDefault: () => stopped++ }); press('keyup', { code: 'KeyE', preventDefault: () => stopped++ }); assert.equal(stopped, 2); assert.equal(app.capture, null); assert.equal(b.textContent, 'E'); assert.equal(slot('pass').textContent, 'Space'); assert.equal(says(), 'Shoot, jump: E or J. Pass, switch player: Space or K.'); assert.deepEqual(store('bindings').keys.shoot, ['KeyE', 'KeyJ']); up('KeyE');
    restore('keys'); program(); assert.deepEqual(KEYS.shoot, ['KeyE', 'KeyJ'], 'on the next visit too');
  });
  test('Esc, another press or another button is a change of mind, and leaves the page open', () => { const { app, R, log, slot, key } = program(); R.open('keys', () => { }); for (const stop of [() => key('Escape'), () => press('pointerdown', {}), () => el('bdP').onclick()]) { slot('shoot').onclick(); assert.ok(app.capture); stop(); assert.equal(app.capture, null); } assert.deepEqual(log, []); assert.ok(!changed('keys')); key('Escape'); assert.deepEqual(log, ['back']); });
  test('says why something can’t be, and goes on waiting', () => { const { app, R, slot, key, says } = program(); R.open('keys', () => { }); slot('timeout', 1).onclick(); key('F5'); assert.match(says(), /can’t be used/); assert.ok(app.capture); key('KeyC'); assert.match(says(), /^Camera angle has nothing but C/); assert.ok(app.capture); key('Escape'); slot('pass', 1).onclick(); key('Delete'); assert.equal(app.capture, null); assert.deepEqual(KEYS.pass, ['KeyE']); slot('pass').onclick(); key('Backspace'); assert.match(says(), /needs at least one/); assert.deepEqual(KEYS.pass, ['KeyE']); assert.ok(slot('pause').disabled); });
  test('a gamepad is listened to in the same way, and its button does nothing else', () => {
    const { app, R, slot, push, says } = program(); R.open('pad', () => { }); push(0); slot('shoot').onclick(); push(0); assert.ok(app.capture, 'the press that chose the place is still down'); push(); push(11); assert.equal(app.capture, null); assert.deepEqual(PAD.shoot, [11]); assert.equal(says(), 'Shoot, jump: RS.'); assert.deepEqual(store('bindings').pad.shoot, [11]); push(); el('bdK').onclick(); slot('shoot').onclick(); push(3); assert.equal(app.capture, null); assert.deepEqual(KEYS.shoot, ['Space', 'KeyJ']);
  });
  test('puts everything back for one of the two', () => { const { R, slot, key } = program(); bind('pad', 'shoot', 0, 11); R.open('keys', () => { }); slot('shoot').onclick(); key('KeyX'); el('bdR').onclick(); assert.equal(slot('shoot').textContent, 'Space'); assert.deepEqual(Object.keys(store('bindings')), ['pad']); });
});

describe('what was changed', () => {
  test('is what the game hears, and what the controls page says', () => {
    const { app, log, key, up, push } = program('play'); bind('keys', 'shoot', 0, 'Tab'); bind('keys', 'up', 0, 'KeyO'); bind('pad', 'shoot', 0, 13); let stopped = 0; key('Tab', { preventDefault: () => stopped++ }); up('Tab'); key('Space'); assert.deepEqual(log, ['shoot', '-shoot']); assert.equal(stopped, 1, 'the browser would go to the next button'); key('KeyT', { ctrlKey: true, preventDefault: () => stopped++ }); assert.equal(stopped, 1, 'but its own shortcuts are left to it'); log.length = 0;
    key('KeyO'); app.input.read(); assert.equal(Math.round(app.G.controls.stick.z), 1); push(13); app.input.read(); push(2); app.input.read(); assert.deepEqual(log, ['shoot', '-shoot']);
    const text = e => typeof e === 'string' ? e : e.kids.length ? e.kids.map(text).join('') : e.textContent; app.match.guide.draw('keys'); assert.match(text(el('ctL')), /Shoot, jumpTab or J/); assert.match(text(el('ctL')), /O A S D or the arrow keys/); bind('keys', 'pass', 0, 'ShiftRight'); app.match.guide.draw('keys'); assert.match(text(el('ctL')), /Pass, switch playerRight Shift or K/); assert.match(text(el('ctL')), /SprintLeft Shift or E/);
  });
  test('the button that pauses also goes on, wherever it is', () => { const { push } = program(); bind('pad', 'pause', 0, 8); const p = new Element('section'), b = new Element('button'); p.id = 'pausep'; p.contains = () => true; p.matches = () => false; b.matches = () => true; b.isConnected = true; b.getClientRects = () => [1]; b.getBoundingClientRect = () => ({ left: 0, top: 0 }); p.querySelectorAll = () => [b]; document.querySelectorAll = s => s === '.panel' ? [p] : []; document.activeElement = b; let on = 0; el('resume').click = () => on++; push(); push(8); assert.equal(on, 1); });
  test('a shot held through a change of buttons is let go when the game goes on', () => { const { app, R, log, slot, key, up } = program('play'); key('Space'); app.mode = 'pause'; R.open('keys', () => { }); slot('shoot').onclick(); key('KeyX'); up('KeyX'); up('Space'); app.mode = 'play'; app.input.resume(); assert.deepEqual(log, ['shoot', 'eased']); });
});
