// Touch stick and buttons, keyboard, mouse and gamepad.
import { $ } from '../dom.js';
import { hyp } from '../math.js';
import { KEYS, PAD, PLAY, allowed, gamepad } from './bindings.js';
const bound = code => Object.values(KEYS).some(l => l.includes(code)), playKey = code => PLAY.find(n => KEYS[n].includes(code)), STEER = ['up', 'left', 'down', 'right', 'sprint'], BUTTONS = [['bS', 'shoot'], ['bP', 'pass'], ['bM', 'move'], ['bR', 'screen'], ['bL', 'play']];
const REACH = 46, RUN = 1.12; // pixels from the middle of the stick to its edge, and how far past it counts as running
const capture = (e, id) => { try { e.setPointerCapture(id); } catch (x) { } };
export class Input {
  constructor(app, canvas) { this.app = app; this.canvas = canvas; this.keys = new Set(); this.pad = {}; this.shootButtons = new Set(); this.last = null; this.slot = -1; this.eaten = null; this.stick = { id: null, x: 0, y: 0, ox: 0, oy: 0, t: 0, mv: 0 }; this.look = { id: null, x: 0, y: 0, mv: 0 }; this.listenKeys(); this.listenButtons(); this.listenCanvas(); } // shootButtons: the keys, pointers and gamepad currently holding Shoot. last: what he played with last, as in guide.js. slot: which gamepad that was. eaten: the key that remap.js was given, until it comes up. stick and look: the finger on each, where it went down and how far it has moved
  get down() { return this.shootButtons.size > 0; }
  get controls() { return this.app.G.controls; }
  // a pause stops him running, but a shot he has begun waits for him
  clear() {
    this.keys.clear();
    this.look.id = this.stick.id = null;
    this.stick.x = this.stick.y = 0;
    $('stick').classList.remove('on');
  }
  // after a pause: a shoot button still down goes on timing the shot. In a pause nobody reads the gamepad, so look at it now
  resume() { const g = gamepad(); if (this.pad.shoot && !(g && PAD.shoot.some(i => g.buttons[i]?.value > .4))) { this.pad.shoot = false; this.shootButtons.delete('pad'); } if (!this.down) this.controls.ease(); }
  // Something else is on the buttons now, so nobody can say when the one that is down comes up
  forget() { this.clear(); this.shootButtons.clear(); $('bS').classList.remove('dn'); }
  // the window is no longer in front, so nobody will say when the keys come up
  leave() { this.forget(); if (this.app.mode !== 'pause') this.controls.ease(); }
  // the game waits until he is back, and then nothing is held down any more
  away() { if (this.app.mode === 'play') this.app.match.pause(true); this.leave(); }
  // The gamepad is gone: its battery is empty, or somebody pulled the plug. Nothing on it is down any more, and whoever was playing with it needs time to get it back
  unplugged(i) { if (i !== this.slot) return; this.slot = -1; this.pad = {}; if (this.last !== 'pad') { this.letGo('shoot', 'pad'); return; } this.app.match.pause(); this.leave(); }
  // the first press of anything skips what is showing
  act(n, source) {
    if (this.app.skip() || this.app.mode !== 'play' || this.app.shift.press(n)) return;
    if (n === 'shoot') {
      const held = this.down;
      this.shootButtons.add(source);
      if (held) return;
    }
    if (source !== 'pad') this.steer(gamepad());
    this.controls.press(n);
  }
  letGo(n, source) {
    if (n === 'shoot' && (!this.shootButtons.delete(source) || this.down)) return;
    if (this.app.mode !== 'pause') this.controls.release(n);
  }
  timeout() { if (this.app.shift.running) return; if (!this.app.skip() && this.app.mode === 'play') this.app.match.coach.timeout(); }
  // --------------------------------------------------------------- every frame: which way he pushes, turned from the screen to the court
  read() {
    const g = gamepad();
    this.steer(g);
    if (g) this.gamepad(g);
  }
  // Pass, dribble and shot decisions need the direction at the press, even between frames.
  steer(g) {
    const stick = this.stick;
    let { x, y, run } = this.arrows() || { x: stick.x, y: stick.y, run: hyp(stick.x, stick.y) > RUN };
    if (g) {
      const dx = g.axes[0] || 0, dy = -(g.axes[1] || 0);
      if (hyp(dx, dy) > .18) { x = dx; y = dy; this.last = 'pad'; }
      if (PAD.sprint.some(i => g.buttons[i]?.value > .4)) run = true;
    }
    const l = Math.max(1, hyp(x, y)), { yaw } = this.app.director.at, s = Math.sin(yaw), c = Math.cos(yaw);
    Object.assign(this.controls.stick, { x: (s * y - c * x) / l, z: (c * y + s * x) / l, sprint: run });
  }
  arrows() { const k = n => KEYS[n].some(c => this.keys.has(c)) ? 1 : 0, x = k('right') - k('left'), y = k('up') - k('down'); if (!x && !y) return null; const l = hyp(x, y); return { x: x / l, y: y / l, run: !!k('sprint') }; }
  gamepad(g) {
    this.slot = g.index;
    const rx = g.axes[2] || 0, ry = g.axes[3] || 0, down = i => g.buttons[i]?.value > .4;
    if (hyp(rx, ry) > .2) this.app.director.orbit(rx * 7, ry * 7);
    for (const n of [...PLAY, 'pause', 'camera', 'timeout']) { const d = PAD[n].some(down); if (d === !!this.pad[n]) continue; this.pad[n] = d; this.last = 'pad'; if (n === 'pause') { if (d) this.app.match.pause(); } else if (n === 'camera') { if (d) this.app.director.angles.next(); } else if (n === 'timeout') { if (d) this.timeout(); } else if (d) this.act(n, 'pad'); else this.letGo(n, 'pad'); }
  }
  // gamepad buttons that went down in a menu or a replay: the game hears nothing of them until they come up
  hold(down) { for (const n in PAD) if (PAD[n].some(i => down.has(i))) this.pad[n] = true; }
  // --------------------------------------------------------------- keyboard and buttons
  listenKeys() { addEventListener('keydown', e => this.keyDown(e)); addEventListener('keyup', e => { this.keys.delete(e.code); const n = playKey(e.code); if (/^Meta/.test(e.code)) this.unsaid(); if (this.waits(e) || e.code === this.eaten) e.preventDefault(); this.eaten = null; if (n) this.letGo(n, e.code); }); addEventListener('blur', () => this.away()); addEventListener('focus', () => this.app.match.returned()); addEventListener('gamepaddisconnected', e => this.unplugged(e.gamepad.index)); }
  // Cmd came up. A Mac says nothing of the keys that came up while it was down, so none of them counts as held any more. A finger or a gamepad does
  unsaid() { this.keys.clear(); for (const c of KEYS.shoot) this.letGo('shoot', c); }
  // The keys that skip what is showing, as any button on a gamepad does: all but those he runs with, which are often still going when a replay begins, and those that belong to the browser or the system
  skips(e) { return !e.repeat && (allowed('keys', e.code) || e.code === 'Escape') && !STEER.some(n => KEYS[n].includes(e.code)); }
  // Space held since before the pause: it is no press of the button that a pause puts him on
  waits(e) { return this.app.mode === 'pause' && this.shootButtons.has(e.code); }
  keyDown(e) {
    const { app } = this, { mode, match } = app, combined = e.ctrlKey || e.metaKey || e.altKey;
    if (app.capture) { e.preventDefault(); if (!e.repeat) { this.eaten = e.code; app.capture.key(e.code); } return; }
    if (mode === 'intro') { if (combined) return; if (!e.repeat) app.intro.end(); e.preventDefault(); return; }
    if (mode === 'viewer') { app.viewer.key(e); return; }
    if (mode !== 'play') {
      if (e.repeat && this.waits(e)) e.preventDefault();
      const back = e.code === 'Escape' || mode === 'pause' && !combined && KEYS.pause.includes(e.code) && !$('pausep').hidden;
      if (back && !e.repeat && !app.office.dialogs.length) { e.preventDefault(); match.back(); }
      return;
    }
    if (combined) return; // a shortcut of the browser's or the system's. On a Mac nobody would say when the key comes up, and he would run on for ever
    const n = playKey(e.code), is = k => KEYS[k].includes(e.code); this.last = 'keys';
    if (!/^(Key|Digit|Escape)/.test(e.code) && bound(e.code) || /^Arrow|^Space$/.test(e.code)) e.preventDefault(); // or the browser scrolls, searches or goes to the next button
    if (this.skips(e) && app.skip()) { e.preventDefault(); return; }
    if (is('pause')) { if (!e.repeat) match.pause(); return; } if (is('camera') && !e.repeat) { app.director.angles.next(); return; } if (is('timeout') && !e.repeat) { this.timeout(); return; } this.keys.add(e.code); if (!e.repeat && n) this.act(n, e.code);
  }
  listenButtons() { for (const [id, n] of BUTTONS) { const b = $(id), up = e => { b.classList.remove('dn'); this.letGo(n, e.pointerId); }; b.addEventListener('pointerdown', e => { e.preventDefault(); capture(b, e.pointerId); b.classList.add('dn'); this.last = 'touch'; this.act(n, e.pointerId); }); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('contextmenu', e => e.preventDefault()); } }
  // --------------------------------------------------------------- the picture itself: the left side is a stick, the rest turns the camera, and a tap passes
  listenCanvas() {
    const c = this.canvas; c.addEventListener('pointerdown', e => this.fingerDown(e)); c.addEventListener('pointermove', e => this.fingerMove(e)); for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, e => this.fingerUp(e)); c.addEventListener('wheel', e => { if (this.app.mode !== 'play') return; e.preventDefault(); this.app.director.angles.zoomBy(Math.exp(e.deltaY * .0008)); }, { passive: false });
  }
  fingerDown(e) {
    const { stick, look } = this, mouse = e.pointerType === 'mouse', at = { id: e.pointerId, mv: 0 }; if (this.app.skip() || this.app.mode !== 'play') return; if (!mouse) { document.body.classList.add('touch'); this.last = 'touch'; }
    if (!mouse && stick.id == null && e.clientX < innerWidth * .62) { capture(this.canvas, e.pointerId); Object.assign(stick, at, { t: performance.now(), ox: e.clientX, oy: e.clientY, x: 0, y: 0 }); $('stick').classList.add('on'); this.drawStick(); } else if (mouse || look.id == null) { capture(this.canvas, e.pointerId); Object.assign(look, at, { x: e.clientX, y: e.clientY }); }
  }
  fingerMove(e) {
    const { stick: s, look } = this; if (e.pointerId === look.id) { const dx = e.clientX - look.x, dy = e.clientY - look.y; if (!look.mv && hyp(dx, dy) < 9) return; Object.assign(look, { mv: 1, x: e.clientX, y: e.clientY }); this.app.director.orbit(dx, dy); return; }
    if (e.pointerId !== s.id) return; s.x = (e.clientX - s.ox) / REACH; s.y = -(e.clientY - s.oy) / REACH; const l = hyp(s.x, s.y); s.mv = Math.max(s.mv, l); if (l > 1.5) { const k = (l - 1.5) / l * REACH; s.ox += s.x * k; s.oy -= s.y * k; s.x *= 1.5 / l; s.y *= 1.5 / l; } this.drawStick(); // the stick follows a finger that goes too far
  }
  fingerUp(e) {
    const { stick, look, app } = this, canTap = e.type === 'pointerup' && app.mode === 'play' && !app.replay.now; if (e.pointerId === look.id) { look.id = null; if (look.mv) app.director.angles.save(); else if (canTap) this.tap(e.clientX, e.clientY); return; }
    if (e.pointerId !== stick.id) return;
    stick.id = null; stick.x = stick.y = 0; $('stick').classList.remove('on');
    if (canTap && stick.mv < .22 && performance.now() - stick.t < 260) this.tap(e.clientX, e.clientY);
  }
  drawStick() { const { x, y, ox, oy } = this.stick, l = hyp(x, y), k = Math.min(1, 1.25 / Math.max(l, 1e-6)) * REACH; $('stick').style.transform = `translate(${ox}px,${oy}px)`; $('knob').style.transform = `translate(${x * k}px,${-y * k}px)`; $('stick').classList.toggle('run', l > RUN); }
  // pass to the teammate nearest the finger
  tap(x, y) { const { G, stage } = this.app; let mate = null, near = 60; for (const q of G.team(0)) { if (q === G.ctrl) continue; const [a, b, seen] = stage.project(q.x, 1.1 * q.s, q.z), d = hyp(a - x, (b - y) * .7); if (seen && d < near) { near = d; mate = q; } } if (mate) this.controls.tapPass(mate); }
}
