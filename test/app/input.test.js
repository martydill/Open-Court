// From fingers, keys and sticks to what the game is told: which way he runs, and which button was pressed.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { el, clearPage, press, pad, Element } from '../page.js';
import { game, run, until } from '../helpers.js';
const { Input } = await import('../../src/app/input.js'), { PAD } = await import('../../src/app/bindings.js');

const near = (a, b, why) => assert.ok(Math.abs(a - b) < 1e-9, `${why || ''} ${a} is not ${b}`);
// A program that writes down what it is told. mates: where each teammate is on the screen
let program = null; for (const n of ['keydown', 'keyup', 'blur', 'gamepaddisconnected']) globalThis.addEventListener(n, e => program.heard[n]?.(e));
function start({ mode = 'play', yaw = 0, mates = [] } = {}) {
  clearPage(); pad.now = null; const log = [], team = [{ s: 1, x: -1 }, ...mates.map((at, i) => ({ s: 1, x: i }))], app = {
    mode, skips: false, skip() { if (app.skips) log.push('skip'); return app.skips; }, replay: { now: null }, intro: { end: () => log.push('intro over') }, stage: { project: x => mates[x] },
    G: { ctrl: team[0], team: () => team, controls: { stick: {}, press: n => log.push(n), release: n => log.push('-' + n), ease: () => log.push('eased'), tapPass: q => log.push(`to ${team.indexOf(q)}`) } },
    director: { at: { yaw }, orbit: (x, y) => log.push(['orbit', x, y]), angles: { next: () => log.push('angle'), zoomBy: k => log.push(['zoom', k]), save: () => log.push('saved') } },
    match: { pause: () => log.push('pause'), back: () => log.push('back'), coach: { timeout: () => log.push('timeout') } }, office: { dialogs: [] }, shift: { running: false, press: () => false }
  };
  const canvas = new Element('canvas'), own = globalThis.addEventListener; program = { heard: {} }; globalThis.addEventListener = (n, fn) => { program.heard[n] = fn; }; const input = app.input = new Input(app, canvas); globalThis.addEventListener = own;
  const finger = (n, x, y, o = {}) => canvas.fire('pointer' + n, { pointerId: 1, pointerType: 'touch', clientX: x, clientY: y, ...o }), key = (code, o) => press('keydown', { code, ...o }), up = code => press('keyup', { code });
  return { app, input, canvas, log, finger, key, up, stick() { input.read(); return app.G.controls.stick; }, touchStick(dx, dy) { finger('down', 200, 400); finger('move', 200 + dx, 400 + dy); input.read(); return app.G.controls.stick; } };
}
const buttons = (...down) => Array.from({ length: 17 }, (_, i) => ({ value: down.includes(i) ? 1 : 0 })), gamepad = (axes = [0, 0, 0, 0], ...down) => { pad.now = { axes, buttons: buttons(...down) }; };

describe('which way he runs', () => {
  test('up is away from the camera, wherever it stands', () => { for (const yaw of [0, Math.PI / 2, Math.PI, -2]) { const p = start({ yaw }); p.key('KeyW'); const s = p.stick(); near(s.x, Math.sin(yaw)); near(s.z, Math.cos(yaw)); p.up('KeyW'); p.key('KeyD'); const r = p.stick(); near(r.x, -Math.cos(yaw)); near(r.z, Math.sin(yaw)); } });
  test('two keys at once are no faster than one, and opposite keys cancel', () => { const p = start(); p.key('KeyW'); p.key('ArrowRight'); const s = p.stick(); near(Math.hypot(s.x, s.z), 1); near(s.x, -Math.SQRT1_2); p.key('KeyS'); p.key('KeyA'); const n = p.stick(); near(Math.hypot(n.x, n.z), 0); });
  test('he sprints while shift is down, whichever', () => { for (const k of ['ShiftLeft', 'ShiftRight']) { const p = start(); p.key('KeyW'); assert.equal(p.stick().sprint, false); p.key(k); assert.equal(p.stick().sprint, true); p.up(k); assert.equal(p.stick().sprint, false); } });
  test('leaving the window stops him, and spoils no shot', () => { const p = start(); p.key('KeyW'); p.key('Space'); press('blur'); const s = p.stick(); near(Math.hypot(s.x, s.z), 0); assert.deepEqual(p.log, ['shoot', 'pause', 'eased']); });
  test('leaving the window pauses only a game that is being played', () => { for (const mode of ['menu', 'pause', 'end']) { const p = start({ mode }); press('blur'); assert.ok(!p.log.includes('pause'), mode); } });
  test('a gamepad’s stick works the same, but not when it only drifts', () => { const p = start(); gamepad([0, -.6, 0, 0]); const s = p.stick(); near(s.z, .6); assert.equal(p.input.last, 'pad'); gamepad([.1, .1, 0, 0]); const n = p.stick(); near(Math.hypot(n.x, n.z), 0); gamepad([0, -1, 0, 0], PAD.sprint[1]); assert.equal(p.stick().sprint, true); });
});

describe('a finger on the left', () => {
  test('is a stick: half way is half speed, all the way is full speed, farther is a sprint', () => { let s = start().touchStick(0, -23); near(s.z, .5); assert.equal(s.sprint, false); s = start().touchStick(0, -46); near(s.z, 1); assert.equal(s.sprint, false); s = start().touchStick(0, -60); near(s.z, 1); assert.equal(s.sprint, true); s = start().touchStick(46, 0); near(s.x, -1); });
  test('that goes too far pulls the stick along, so turning back is felt at once', () => { const p = start(); p.touchStick(0, -200); near(p.input.stick.y, 1.5); p.finger('move', 200, 400 - 200 + 46); const s = p.stick(); near(s.z, .5); });
  test('stops him when it lifts, and shows the stick only while it is down', () => { const p = start(); p.touchStick(0, -46); assert.ok(el('stick').classes.has('on')); p.finger('up', 200, 354); const s = p.stick(); near(Math.hypot(s.x, s.z), 0); assert.ok(!el('stick').classes.has('on')); assert.deepEqual(p.log, [], 'and is no tap'); });
  test('leaves another finger free to turn the camera', () => { const p = start(); p.touchStick(0, -46); p.finger('down', 800, 300, { pointerId: 2 }); p.finger('move', 820, 310, { pointerId: 2 }); assert.deepEqual(p.log, [['orbit', 20, 10]]); near(p.stick().z, 1); p.finger('up', 820, 310, { pointerId: 2 }); near(p.stick().z, 1); });
});

describe('the rest of the picture', () => {
  test('dragging turns the camera, once it is more than a shaky tap, and the angle is remembered', () => { const p = start(), m = { pointerType: 'mouse' }; p.finger('down', 100, 300, m); p.finger('move', 105, 303, m); assert.deepEqual(p.log, []); p.finger('move', 112, 300, m); p.finger('move', 113, 301, m); p.finger('up', 113, 301, m); assert.deepEqual(p.log, [['orbit', 12, 0], ['orbit', 1, 1], 'saved']); });
  const mates = [[500, 300, true], [560, 300, true], [505, 300, false], [500, 420, true]];
  test('a tap passes to the nearest teammate who can be seen', () => { const at = (x, y, o) => { const p = start({ mates }); p.finger('down', x, y, o); p.finger('up', x, y, o); return p.log; }; assert.deepEqual(at(505, 305, { pointerType: 'mouse' }), ['to 1']); assert.deepEqual(at(550, 300), ['to 2']); assert.deepEqual(at(700, 600), [], 'nobody near'); assert.deepEqual(at(650, 300), [], 'just too far'); });
  test('a tap that the system took away is no pass, nor is one in a replay', () => { const p = start({ mates }); p.finger('down', 700, 300); p.finger('cancel', 500, 300); assert.deepEqual(p.log, []); p.finger('down', 700, 300); p.app.replay.now = {}; p.finger('up', 500, 300); assert.deepEqual(p.log, []); });
  test('a tap on the stick is a pass too, but not one that the system took away or that lifts in a pause or a replay', () => {
    const tap = (end, before = () => { }) => { const p = start({ mates: [[300, 300, true]] }); p.finger('down', 300, 300); before(p.app); p.finger(end, 300, 300); assert.equal(p.input.stick.id, null); return p.log; };
    assert.deepEqual(tap('up'), ['to 1']); assert.deepEqual(tap('cancel'), []); assert.deepEqual(tap('up', app => { app.mode = 'pause'; }), []); assert.deepEqual(tap('up', app => { app.replay.now = {}; }), []);
  });
  test('the wheel zooms, only while he plays', () => { const p = start(); const e = p.canvas.fire('wheel', { deltaY: 100 }); assert.ok(e.prevented); assert.ok(p.log[0][1] > 1); p.canvas.fire('wheel', { deltaY: -100 }); assert.ok(p.log[1][1] < 1); p.app.mode = 'pause'; assert.ok(!p.canvas.fire('wheel', { deltaY: 100 }).prevented); assert.equal(p.log.length, 2); });
  test('the first touch of anything skips what is showing, and does nothing else', () => { const p = start({ mates }); p.app.skips = true; p.finger('down', 500, 300); p.app.skips = false; p.finger('up', 500, 300); assert.deepEqual(p.log, ['skip']); p.app.skips = true; el('bS').fire('pointerdown'); p.key('KeyE'); assert.deepEqual(p.log, ['skip', 'skip', 'skip']); });
});

describe('buttons and keys', () => {
  test('the buttons on the screen are held as long as the finger is on them', () => { for (const [id, n] of [['bS', 'shoot'], ['bP', 'pass'], ['bM', 'move'], ['bR', 'screen'], ['bL', 'play']]) for (const end of ['pointerup', 'pointercancel']) { const p = start(); el(id).fire('pointerdown', { pointerId: 3 }); assert.ok(el(id).classes.has('dn')); assert.equal(p.input.last, 'touch'); el(id).fire(end, { pointerId: 3 }); assert.ok(!el(id).classes.has('dn')); assert.deepEqual(p.log, [n, '-' + n]); } });
  test('a key held down counts once', () => { const p = start(); for (const c of ['Space', 'KeyC', 'KeyT']) { p.key(c); p.key(c, { repeat: true }); } assert.deepEqual(p.log, ['shoot', 'angle', 'timeout']); });
  test('space and the arrows don’t scroll the page while he plays', () => { const p = start(); for (const c of ['Space', 'ArrowUp', 'ArrowLeft']) assert.ok(p.key(c).prevented, c); assert.ok(!p.key('KeyW').prevented); });
  test('any key skips what is showing, but for those he runs with, and one that is still down', () => {
    for (const c of ['Enter', 'KeyX', 'KeyC', 'KeyT', 'Escape', 'KeyP', 'Space']) { const p = start(); p.app.skips = true; assert.ok(p.key(c).prevented, c); assert.deepEqual(p.log, ['skip'], c); }
    for (const c of ['KeyW', 'ArrowLeft', 'ShiftLeft', 'F5', 'ControlLeft', 'MetaLeft']) { const p = start(); p.app.skips = true; p.key(c); assert.deepEqual(p.log, [], c); } const p = start(); p.app.skips = true; p.key('Enter', { repeat: true }); p.key('Space', { repeat: true }); assert.deepEqual(p.log, []);
  });
  test('a shortcut of the browser’s does nothing in the game, and nothing stays down after it', () => {
    for (const how of ['ctrlKey', 'metaKey', 'altKey']) { const p = start(); for (const c of ['KeyD', 'KeyP', 'KeyC', 'KeyT', 'KeyE', 'KeyR']) assert.ok(!p.key(c, { [how]: true }).prevented); const s = p.stick(); near(Math.hypot(s.x, s.z), 0); assert.deepEqual(p.log, [], how); p.app.mode = 'intro'; assert.ok(!p.key('KeyR', { [how]: true }).prevented); assert.deepEqual(p.log, []); p.key('KeyR'); assert.deepEqual(p.log, ['intro over']); }
    const p = start(); p.key('KeyW'); p.up('MetaLeft'); near(p.stick().z, 0, 'a Mac never says that W came up'); p.key('Space'); p.up('MetaLeft'); p.key('Space'); assert.deepEqual(p.log, ['shoot', '-shoot', 'shoot'], 'nor that Space did'); p.up('Space'); p.touchStick(0, -46); p.up('MetaLeft'); near(p.stick().z, 1, 'a finger stays');
  });
  test('a gamepad button counts once until it comes up', () => { const p = start(); gamepad(undefined, PAD.shoot[0]); p.input.read(); p.input.read(); assert.deepEqual(p.log, ['shoot']); gamepad(); p.input.read(); assert.deepEqual(p.log, ['shoot', '-shoot']); gamepad(undefined, PAD.camera[0], PAD.timeout[0], PAD.pause[0]); p.input.read(); assert.deepEqual(p.log.slice(2).sort(), ['angle', 'pause', 'timeout']); gamepad(); p.input.read(); assert.equal(p.log.length, 5); });
  test('the right stick turns the camera', () => { const p = start(); gamepad([0, 0, .1, .1]); p.input.read(); assert.deepEqual(p.log, []); gamepad([0, 0, 1, -.5]); p.input.read(); assert.deepEqual(p.log, [['orbit', 7, -3.5]]); });
});

test('free throws register a quick tap, a release on green and a long hold on the same trip', () => {
  const { app, input, key, up } = start(), G = app.G = game({ user: true }), p = G.p[0];
  G.fouls.toLine(p, 3, 'Foul');
  until(G, () => G.phase === 'ft');
  key('Space'); // held while the referee still has the ball
  until(G, () => G.controls.hold);
  run(G, .1); up('Space');
  until(G, () => p.st.fta === 1);
  assert.equal(G.controls.meter.res, 'Early');

  until(G, () => G.ball.own === p && !G.freeThrows.cur.due);
  el('bS').fire('pointerdown', { pointerId: 3 });
  until(G, () => G.controls.meter?.v >= 1 - G.controls.meter?.w);
  run(G, .12); // time to lift a finger after seeing the bar reach green
  el('bS').fire('pointerup', { pointerId: 3 });
  until(G, () => p.st.fta === 2);
  assert.equal(G.controls.meter.res, 'Perfect release');

  until(G, () => G.ball.own === p && !G.freeThrows.cur.due);
  gamepad(undefined, PAD.shoot[0]); input.read();
  until(G, () => p.st.fta === 3, 2);
  gamepad(); input.read();
  assert.equal(G.controls.meter.res, 'Late');
  assert.equal(G.controls.hold, null);
});

describe('a pause in the middle of a shot', () => {
  const pause = (p, fn = () => { }) => { p.app.mode = 'pause'; p.input.clear(); fn(); p.app.mode = 'play'; p.input.resume(); return p.log; };
  const ways = {
    'a key': p => [() => p.key('Space'), () => p.up('Space')], 'a finger': () => [() => el('bS').fire('pointerdown', { pointerId: 3 }), () => el('bS').fire('pointerup', { pointerId: 3 })],
    'a gamepad': p => [() => { gamepad(undefined, PAD.shoot[0]); p.input.read(); }, () => gamepad()]
  };
  for (const way in ways) {
    test(`${way} still down goes on timing it`, () => { const p = start(), [down, up] = ways[way](p); down(); assert.deepEqual(pause(p), ['shoot']); p.input.read(); assert.deepEqual(p.log, ['shoot']); up(); p.input.read(); assert.deepEqual(p.log, ['shoot', '-shoot']); });
    test(`${way} that came up in the pause is told once he plays on`, () => { const p = start(), [down, up] = ways[way](p); down(); assert.deepEqual(pause(p, () => { up(); assert.deepEqual(p.log, ['shoot']); }), ['shoot', 'eased']); p.input.read(); assert.deepEqual(p.log, ['shoot', 'eased']); });
  }
  test('and in another window counts as let go, after the pause', () => { const p = start(); p.key('Space'); assert.deepEqual(pause(p, () => press('blur')), ['shoot', 'eased']); });
  test('with space held doesn’t press the button that plays on, but a new press does', () => { const p = start(); p.key('Space'); p.app.mode = 'pause'; p.input.clear(); assert.ok(p.key('Space', { repeat: true }).prevented); assert.ok(p.up('Space').prevented); assert.ok(!p.key('Space').prevented); assert.ok(!p.up('Space').prevented); });
});

describe('a gamepad that goes dead', () => {
  const pulled = (i = 0) => press('gamepaddisconnected', { gamepad: { index: i } }), hold = (...down) => { gamepad([0, 1, 0, 0], ...down); pad.now.index = 0; };
  test('pauses the game, and nothing on it stays down', () => { const p = start(); hold(PAD.shoot[0]); p.input.read(); p.log.length = 0; p.app.match.pause = () => { p.log.push('pause'); p.app.mode = 'pause'; }; pad.now = null; pulled(); assert.deepEqual(p.log, ['pause']); assert.ok(!p.input.down); p.app.mode = 'play'; p.input.resume(); assert.deepEqual(p.log, ['pause', 'eased']); hold(PAD.shoot[0]); p.input.read(); assert.equal(p.log.at(-1), 'shoot', 'a new press when it is back'); });
  test('is no matter to somebody who plays with the keys, or with another one', () => { const p = start(); hold(); p.input.read(); p.key('KeyW'); pad.now = null; pulled(); near(p.stick().z, 1); const q = start(); hold(); q.input.read(); pulled(1); assert.deepEqual([...p.log, ...q.log], []); });
});

describe('Escape', () => {
  test('pauses a game, and anywhere else goes a step back', () => { const p = start(); p.key('Escape'); assert.deepEqual(p.log, ['pause']); for (const mode of ['pause', 'menu', 'end', 'office']) { p.log.length = 0; p.app.mode = mode; p.key('Escape'); assert.deepEqual(p.log, ['back'], mode); } });
  test('held down counts once', () => { for (const c of ['Escape', 'KeyP']) { const p = start(); p.key(c); p.app.mode = 'pause'; p.key(c, { repeat: true }); p.app.mode = 'play'; p.key(c, { repeat: true }); assert.deepEqual(p.log, ['pause']); } });
  test('leaves a question about quitting to close itself, and the game paused', () => { const p = start({ mode: 'pause' }); p.app.office.dialogs.push({}); p.key('Escape'); assert.deepEqual(p.log, []); p.app.office.dialogs.pop(); p.key('Escape'); assert.deepEqual(p.log, ['back']); });
  test('the other pause key resumes only from the pause screen', () => {
    const p = start({ mode: 'pause' });
    el('pausep').hidden = true; p.key('KeyP'); assert.deepEqual(p.log, []);
    el('pausep').hidden = false; p.key('KeyP'); assert.deepEqual(p.log, ['back']);
    p.app.office.dialogs.push({}); p.key('KeyP'); assert.deepEqual(p.log, ['back']);
  });
  test('gameplay keys do nothing in menus or a pause', () => { const p = start({ mode: 'menu' }); for (const c of ['Space', 'KeyC', 'KeyT']) p.key(c); p.app.mode = 'pause'; for (const c of ['Space', 'KeyC', 'KeyT']) p.key(c); p.finger('down', 200, 300); p.finger('move', 200, 200); assert.deepEqual(p.log, []); assert.equal(p.input.stick.id, null); });
  test('and any other key ends the introductions, unless it was already down', () => { const p = start({ mode: 'intro' }); p.key('KeyX', { repeat: true }); assert.deepEqual(p.log, []); p.key('KeyX'); assert.deepEqual(p.log, ['intro over']); });
});

describe('actions between frames', () => {
  test('aims using the direction at the press on all three devices', () => {
    const p = start(), aimed = [];
    p.app.G.controls.press = () => aimed.push({ ...p.app.G.controls.stick });
    p.key('KeyS'); p.key('KeyQ'); p.up('KeyS'); p.key('KeyE');
    p.finger('down', 150, 250); p.finger('move', 196, 250); el('bP').fire('pointerdown', { pointerId: 2 });
    gamepad([0, -1], PAD.pass[0]); p.input.read();
    assert.equal(aimed.length, 4);
    for (const [i, [x, z]] of [[0, -1], [0, 0], [-1, 0], [0, 1]].entries()) { near(aimed[i].x, x); near(aimed[i].z, z); }
  });
  test('browser shortcuts do not move, shoot or change camera', () => {
    const p = start(); p.key('KeyC', { ctrlKey: true }); p.key('KeyJ', { metaKey: true }); p.up('KeyJ'); p.key('KeyA', { altKey: true });
    assert.deepEqual(p.log, []); near(p.stick().x, 0);
  });
  test('a shot lasts until the last key or finger is released', () => {
    const p = start(); p.key('Space'); p.key('KeyJ'); p.up('Space');
    el('bS').fire('pointerdown', { pointerId: 2 }); p.up('KeyJ');
    assert.deepEqual(p.log, ['shoot']); el('bS').fire('pointerup', { pointerId: 2 });
    assert.deepEqual(p.log, ['shoot', '-shoot']);
  });
  test('a gamepad release during pause cannot release a held key', () => {
    const p = start(); gamepad(undefined, PAD.shoot[0]); p.input.read(); p.key('Space');
    p.app.mode = 'pause'; p.input.clear(); gamepad(); p.app.mode = 'play'; p.input.resume();
    assert.deepEqual(p.log, ['shoot']); p.up('Space'); assert.deepEqual(p.log, ['shoot', '-shoot']);
  });
  test('a canceled left tap, a pause or a replay never passes the ball', () => {
    for (const why of ['cancel', 'pause', 'replay']) {
      const p = start({ mates: [[150, 250, true]] }); p.finger('down', 150, 250);
      if (why === 'pause') p.app.mode = 'pause';
      if (why === 'replay') p.app.replay.now = {};
      p.finger(why === 'cancel' ? 'cancel' : 'up', 150, 250);
      assert.deepEqual(p.log, []); assert.equal(p.input.stick.id, null);
    }
  });
  test('an interrupted drag leaves the stick and camera free for new fingers', () => {
    const p = start(); p.touchStick(0, -60); p.finger('down', 800, 300, { pointerId: 2 });
    press('blur'); p.finger('move', 860, 310, { pointerId: 2 }); near(p.stick().z, 0);
    assert.ok(!el('stick').classes.has('on')); assert.equal(p.input.look.id, null);
    p.finger('down', 200, 250, { pointerId: 3 }); assert.equal(p.input.stick.id, 3);
  });
});
