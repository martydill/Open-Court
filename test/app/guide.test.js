// The controls page: it names the real buttons, leaves none out, and what it says a button does is what happens.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { DT, HOOP, empty, put, run } from '../helpers.js';

// just enough of a page for the panel to be drawn on
const made = () => ({ kids: [], dataset: {}, attrs: {}, classList: { add() { }, remove() { } }, get children() { return this.kids; }, append(...k) { this.kids.push(...k); }, replaceChildren(...k) { this.kids = k; }, setAttribute(k, v) { this.attrs[k] = v; }, addEventListener() { }, focus() { focused = this; }, get text() { return this.kids.map(k => k.text ?? k).join(''); } });
const page = {}, heard = {}; let focused = null, pads = [];
Object.assign(globalThis, { matchMedia: () => ({ matches: false }), location: { search: '' }, document: { getElementById: id => page[id] ??= made(), createElement: tag => Object.assign(made(), { tag }), body: made() }, addEventListener: (n, fn) => { heard[n] = fn; } });
Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => pads }, configurable: true });
const { KEYS, PAD, PLAY, keyName, padName } = await import('../../src/app/bindings.js'), { DEVICES, GUIDE, Guide, linesFor, spell } = await import('../../src/app/guide.js'), { Input } = await import('../../src/app/input.js');
const buttons = (how, device, id) => spell(how, device, id).filter(([, b]) => b).map(([t]) => t), words = (how, device) => spell(how, device).map(([t]) => t).join(''), all = device => GUIDE.flatMap(([, l]) => linesFor(l, device));

function program(mode = 'play') {
  const log = [], app = { mode, shift: { press: () => false }, skip: () => false, G: { controls: { stick: {}, press: n => log.push(n), release: n => log.push('-' + n) } }, director: { at: { yaw: Math.PI }, angles: { next: () => log.push('camera') }, orbit() { } }, match: { shown: null, pause: () => log.push('pause'), back() { if (this.shown === 'ctlp') page.ctX.onclick(); else log.push('back'); }, show(p) { this.shown = p; }, coach: { timeout: () => log.push('timeout') } } };
  app.office = { dialogs: [] }; app.input = new Input(app, made()); app.match.guide = new Guide(app); return { app, log, key: (code, o) => { heard.keydown({ code, preventDefault() { }, ...o }); }, up: code => heard.keyup({ code }) };
}

describe('the bindings', () => {
  test('no key or gamepad button does two things', () => { for (const map of [KEYS, PAD]) { const l = Object.values(map).flat(); assert.equal(new Set(l).size, l.length); } });
  test('every key does what it is listed for', () => {
    for (const n of [...PLAY, 'camera', 'timeout', 'pause']) for (const code of KEYS[n]) { const { log, key, up } = program(); key(code); key(code, { repeat: true }); assert.equal(log[0], n, code); assert.equal(log.length, 1, `${code} held down`); up(code); if (PLAY.includes(n)) assert.equal(log[1], '-' + n); }
    const push = (...codes) => { const { app, key } = program(); codes.forEach(c => key(c)); app.input.read(); const { x, z, sprint } = app.G.controls.stick; return [x, z, sprint].map(v => Math.round(v) + 0).join(); };
    for (const i of [0, 1]) { assert.equal(push(KEYS.up[i]), '0,-1,0'); assert.equal(push(KEYS.down[i]), '0,1,0'); assert.equal(push(KEYS.right[i]), '1,0,0'); assert.equal(push(KEYS.left[i]), '-1,0,0'); assert.equal(push(KEYS.up[i], KEYS.sprint[i]), '0,-1,1'); }
  });
  test('and every gamepad button', () => {
    const pad = (...down) => ({ axes: [0, -1, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ value: +down.includes(i) })) });
    for (const n of [...PLAY, 'camera', 'timeout', 'pause']) for (const i of PAD[n]) { const { app, log } = program(); pads = [pad(i)]; app.input.read(); app.input.read(); assert.deepEqual(log, [n]); pads = [pad()]; app.input.read(); assert.deepEqual(log, PLAY.includes(n) ? [n, '-' + n] : [n]); }
    for (const i of PAD.sprint) { const { app } = program(); pads = [pad(i)]; app.input.read(); assert.equal(app.G.controls.stick.sprint, true); } pads = [];
  });
  test('have the names printed on them', () => { assert.equal(keyName('KeyQ'), 'Q'); assert.equal(keyName('Space'), 'Space'); assert.equal(padName(2), 'X'); assert.equal(padName(2, 'DualSense Wireless Controller (Vendor: 054c Product: 0ce6)'), 'Square'); for (const i of Object.values(PAD).flat()) assert.ok(padName(i) && padName(i, '054c')); });
});

describe('the page', () => {
  test('lists every key and gamepad button', () => {
    const keys = new Set(all('keys').flatMap(([, how]) => buttons(how, 'keys'))), run = words('{run}', 'keys'); for (const [n, l] of Object.entries(KEYS)) for (const c of l) assert.ok(keys.has(keyName(c)) || run.includes(keyName(c)) || c.startsWith('Arrow') && run.includes('arrow keys'), `${n}: ${c}`);
    for (const id of ['', '054c']) { const names = new Set(all('pad').flatMap(([, how]) => buttons(how, 'pad', id))); for (const i of Object.values(PAD).flat()) assert.ok(names.has(padName(i, id)), padName(i, id)); }
  });
  test('and every word that can stand on a touch button', () => { const names = new Set(all('touch').flatMap(([, how]) => buttons(how, 'touch'))); for (const w of ['Shoot', 'Jump', 'Pass', 'Switch', 'Spot', 'Ball', 'Move', 'Steal', 'Screen', 'Post up']) assert.ok(names.has(w), w); });
  test('reads as a sentence on every device', () => {
    for (const [d] of DEVICES) for (const [what, how] of all(d)) { const s = words(how, d); assert.ok(s && !/[{}|*]|undefined/.test(s), `${what}: ${s}`); assert.match(s, /^[A-Z]/, `${what}: ${s}`); }
    assert.equal(words('Hold {shoot}, let go', 'keys'), 'Hold Space, let go'); assert.equal(words('{shoot*}', 'keys'), 'Space or J'); assert.equal(words('{shoot|Jump}', 'touch'), 'Jump'); assert.equal(words('{shoot|Jump}', 'pad'), 'X'); assert.equal(words('{sprint*}', 'keys'), 'Shift');
  });
  test('opens on what he plays with, and goes back where it came from', () => {
    const { app, key, log } = program('pause'), { guide } = app.match, on = () => page.ctD.kids.find(b => b.attrs['aria-pressed']).dataset.v; page.ctP.onclick(); assert.equal(app.match.shown, 'ctlp'); assert.equal(on(), 'keys'); assert.equal(focused, page.ctX);
    page.ctD.kids[1].onclick(); assert.equal(on(), 'pad'); assert.match(page.ctL.text, /Left stick/); assert.doesNotMatch(page.ctL.text, /Mouse wheel/); key('Escape'); assert.equal(app.match.shown, 'pausep'); assert.deepEqual(log, [], 'still paused'); key('Escape'); assert.deepEqual(log, ['back']);
    app.input.last = 'touch'; page.ctM.onclick(); assert.equal(on(), 'touch'); page.ctX.onclick(); assert.equal(app.match.shown, 'optp'); assert.equal(guide.from, null); app.input.last = null; pads = [{ id: 'DualSense' }]; page.ctM.onclick(); assert.equal(on(), 'pad'); assert.match(page.ctL.text, /Square/); pads = [];
  });
});

describe('the first help', () => {
  test('names the keys or buttons he has, once in a game and once in practice', () => {
    const { app } = program(), { guide } = app.match, shown = {}; for (const id of ['hint', 'keys']) { const e = document.getElementById(id); e.classList = { add: n => { shown[id] = n; }, remove: () => { shown[id] = null; } }; } const clear = () => { page.keys.kids = []; shown.keys = null; };
    guide.brief(false); assert.deepEqual(shown, { hint: 'on', keys: 'on' }); assert.match(page.keys.text, /Hold Space, let go/); assert.match(page.keys.text, /Pass, switch playerE/); assert.match(page.keys.text, /Esc, then Controls/); page.keys.onanimationend(); assert.deepEqual(shown, { hint: null, keys: null });
    clear(); guide.brief(false); assert.equal(shown.keys, null, 'the next game'); app.input.last = 'pad'; guide.brief(true); assert.match(page.keys.text, /Left stick/); assert.match(page.keys.text, /Next spotA/); guide.brief(true); assert.equal(shown.keys, null, 'even if the last practice ended before the reminder faded');
  });
});

describe('what it says is what happens', () => {
  // p.0 with the ball, 6 m out, running at the hoop at v and pushing the stick to one side (x) and towards it (z)
  const dribbler = (x, z, { v = 0, sprint = false, d = 6 } = {}) => { const G = empty({ user: true }), p = put(G.p[0], 0, HOOP - d); p.a = { ...p.a, han: 85, mid: 85 }; p.vz = v; p.yaw = 0; G.phase = 'live'; G.poss = 0; G.ctrl = p; G.sc = 20; G.give(p, 'drib'); G.controls.stick = { x, z, sprint }; return [G, p]; };
  const move = (...a) => { const [G, p] = dribbler(...a); G.controls.press('move'); return p; };
  test('dribbling', () => {
    assert.equal(move(0, 0).cr.k ?? 'cross', 'cross'); assert.equal(move(1, 0, { v: 3, sprint: true }).cr.k, 'behind'); assert.ok(move(0, 1, { v: 4 }).hs); assert.ok(move(0, -1).bk);
    const [G, p] = dribbler(0, 0); G.controls.press('move'); run(G, .1); G.controls.press('move'); assert.ok(p.sp); const [H, q] = dribbler(0, 0, { d: 8 }); H.controls.press('screen'); assert.equal(H.picks.cur.h, q); H.controls.press('screen'); assert.equal(H.picks.cur, null);
  });
  test('shooting', () => {
    const shoot = (...a) => { const [G, p] = dribbler(...a); G.controls.press('shoot'); return p.act; }; assert.equal(shoot(0, 0).name, 'shot'); assert.equal(shoot(0, -1).kind, 'fade'); for (const x of [-1, 1]) assert.equal(shoot(x, 0, { v: 4, d: 4 }).kind, 'euro'); assert.ok(['layup', 'dunk'].includes(shoot(0, 1, { v: 4, d: 3 }).name));
    const [G, p] = dribbler(0, 0); G.controls.press('shoot'); G.step(DT); G.controls.release('shoot'); assert.ok(p.act.fake);
  });
  test('passing', () => {
    const [G, p] = dribbler(0, 0, { d: 7 }), q = put(G.p[1], 3, HOOP - 7); G.controls.press('shoot'); run(G, .2); G.controls.press('pass'); run(G, .5); assert.notEqual(G.ball.own, p); assert.ok(q);
    const [H, h] = dribbler(0, 0, { d: 8 }), r = put(H.p[4], 1, HOOP - 3.6); r.a = { ...r.a, dunk: 99, jmp: 85 }; r.vz = 4; assert.ok(H.lobs.open(h, r)); assert.equal(H.passing.best(h), r);
  });
});
