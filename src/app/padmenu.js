// Getting round the menus with a gamepad. It works with whatever is on the page: the stick moves to the nearest control in that direction, so a new screen needs nothing
// but data-back on the button that leaves it, data-tabs on a row of tabs, data-look on a screen that uses the right stick for something else, and data-start on the safe answer to a question about something that can't be undone. While a game is on, input.js reads the gamepad instead.
import { $ } from '../dom.js';
import { MENU, PAD, gamepad } from './bindings.js';
const WAIT = .36, AGAIN = .10, SETTLE = .3; // seconds a direction is held before it repeats, between repeats, and before a new screen takes a press
export const CONTROLS = 'button,select,input,summary,a[href]', AXIS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
// Which of these boxes is next in a direction: the index, or -1. To the left and right, anything in the same row comes first; up and down, a box straight ahead beats a nearer one off to the side
export function nearest(from, boxes, dir) {
  const across = dir === 'left' || dir === 'right', [a0, a1, b0, b1] = across ? ['left', 'right', 'top', 'bottom'] : ['top', 'bottom', 'left', 'right'], on = dir === 'right' || dir === 'down'; let best = -1, least = Infinity;
  boxes.forEach((b, i) => {
    const gap = on ? b[a0] - from[a1] : from[a0] - b[a1], give = Math.min(b[a1] - b[a0], from[a1] - from[a0]) * .3; if (gap < -give - 1 || (b[a0] + b[a1] - from[a0] - from[a1]) * (on ? 1 : -1) <= 0) return;
    const aside = Math.max(0, b[b0] - from[b1], from[b0] - b[b1]), off = Math.abs(b[b0] + b[b1] - from[b0] - from[b1]) / 2, s = Math.max(0, gap) + aside * 2 + (across && aside > 0 ? 2000 : 0) + off * .15; if (s < least) { least = s; best = i; }
  }); return best;
}
export const usable = e => e.isConnected && !e.disabled && e.type !== 'file' && e.getClientRects().length > 0;
const box = e => e.getBoundingClientRect(), inView = r => r.bottom > 4 && r.top < innerHeight - 4 && r.right > 4 && r.left < innerWidth - 4;
const sign = e => [e.tagName, e.id, e.getAttribute('aria-label') || (e.labels && e.labels[0] || e).textContent].join('|');
export class PadMenu {
  // on: the gamepad was used last. was: the buttons down in the last frame. at: the screen being shown, and memory: where he was on each. list: a drop-down list being changed, and what it said before
  constructor(app) { this.app = app; this.on = false; this.was = new Set(); this.at = null; this.memory = new WeakMap(); this.list = null; this.dir = null; this.next = 0; this.quiet = 0; for (const n of ['pointerdown', 'keydown']) addEventListener(n, () => this.off(), true); }
  use() { if (this.on) return; this.on = true; this.app.input.last = 'pad'; document.body.classList.add('pad'); }
  off() { if (!this.on) return; this.on = false; this.putBack(); document.body.classList.remove('pad'); }
  // --------------------------------------------------------------- every frame
  step(dt) {
    const g = gamepad(), { app, was } = this; if (!g) { was.clear(); return; } const now = new Set([...g.buttons.keys()].filter(i => g.buttons[i].value > .4)), fresh = [...now].filter(i => !was.has(i)), pressed = n => MENU[n].some(i => fresh.includes(i)); this.was = now;
    if (app.mode === 'play' && !app.replay.now) { this.at = null; if (fresh.length) this.use(); return; } app.input.hold(now); if (app.mode === 'intro' || app.replay.now) { if (fresh.length) { this.use(); app.skip(); } return; }
    const root = this.root(), [x, y, rx, ry] = [0, 1, 2, 3].map(i => g.axes[i] || 0), dir = this.heading(now, x, y); if (app.capture) { this.dir = dir; if (fresh.length) { this.use(); app.capture.button(fresh[0]); } return; } if (root !== this.at) this.enter(root); if (!root) { this.dir = dir; return; } this.quiet -= dt;
    const shown = this.on || !!document.activeElement?.matches(':focus-visible'), turned = dir !== this.dir; if (fresh.length || dir || Math.hypot(rx, ry) > .25) this.use(); if (!this.on) return; const f = this.keep(root);
    this.dir = dir; if (turned) this.next = WAIT; else this.next -= dt; if (dir && (turned || this.next <= 0)) { if (!turned) this.next = AGAIN; if (shown) this.move(root, f, dir); } this.scroll(root, f, rx, ry, dt);
    if (pressed('choose')) { if (shown && f && this.quiet <= 0) this.choose(f); } else if (pressed('back')) this.back(root); else if (pressed('before')) this.tab(root, -1); else if (pressed('after')) this.tab(root, 1); else if (pressed('main') || PAD.pause.some(i => fresh.includes(i))) this.main(root);
  }
  heading(now, x, y) { for (const n in AXIS) if (MENU[n].some(i => now.has(i))) return n; if (Math.max(Math.abs(x), Math.abs(y)) < .5) return null; return Math.abs(x) > Math.abs(y) ? x > 0 ? 'right' : 'left' : y > 0 ? 'down' : 'up'; }
  // --------------------------------------------------------------- the screen, and where he is on it
  // what is on top: the newest dialog, or else the open panel. Null when there is nothing to press
  root() { if (!$('wait').hidden) return null; const d = [...document.querySelectorAll('dialog[open]')].pop(), p = d || [...document.querySelectorAll('.panel')].find(e => !e.hidden); return p && (p.querySelector('.veil') || p) || null; }
  choices(root) { return [...root.querySelectorAll(CONTROLS)].filter(usable); }
  enter(root) { this.at = root; this.list = null; this.quiet = root && root.id === 'endp' ? .8 : SETTLE; if (this.on && root && root.tagName === 'DIALOG' && !this.memory.has(root)) this.focus(root, this.start(root)); }
  // where to begin: the button marked data-start, the main one, or what is chosen now, but never one that leaves the screen or does damage
  start(root) { const all = this.choices(root), near = all.filter(e => inView(box(e))), l = near.length ? near : all; return all.find(e => e.matches('[data-start]')) || l.find(e => e.matches('.go:not(.alt)')) || l.find(e => e.matches('[aria-pressed=true]')) || l.find(e => !e.matches('[data-back],.hot')) || l[0]; }
  focus(root, e) { if (!e) return null; e.focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); this.note(root, e); return e; }
  note(root, e) { this.memory.set(root, { e, sign: sign(e), box: box(e) }); }
  // The control he is on. Screens are often drawn afresh after a press, so then it is the one that looks the same, or the nearest to where it was
  keep(root) {
    const f = document.activeElement, m = this.memory.get(root); if (f && f !== root && root.contains(f) && f.matches(CONTROLS) && usable(f)) { this.note(root, f); return f; } if (!m) return this.focus(root, this.start(root)); if (usable(m.e)) return this.focus(root, m.e);
    const all = this.choices(root).map(e => { const r = box(e); return { e, far: Math.hypot(r.left - m.box.left, r.top - m.box.top) }; }).sort((a, b) => a.far - b.far), same = all.find(q => sign(q.e) === m.sign) || all.find(q => q.far < 120); return this.focus(root, same ? same.e : this.start(root));
  }
  // --------------------------------------------------------------- moving
  move(root, f, dir) {
    const [x, y] = AXIS[dir]; if (this.list) { const { e } = this.list; e.selectedIndex = Math.max(0, Math.min(e.length - 1, e.selectedIndex + x + y)); return; } if (f && f.type === 'range' && x) { this.slide(f, x); return; } if (!f) return;
    let r = box(f); if (r.bottom < 0) r = { ...r.toJSON(), top: 0, bottom: 0 }; else if (r.top > innerHeight) r = { ...r.toJSON(), top: innerHeight, bottom: innerHeight }; // he has scrolled away from it
    const all = this.choices(root).filter(e => e !== f), i = nearest(r, all.map(box), dir), b = i < 0 ? null : box(all[i]), far = b && y && (b.top > innerHeight + 200 || b.bottom < -200); if (b && !far) { this.focus(root, all[i]); return; } if (y) { const s = this.scroller(root, f, 0, y); if (s) s.scrollTop += y * 130; } // nothing to stop at, only something to read
  }
  slide(e, way) { const step = +e.step || 1, by = Math.max(step, Math.round((e.max - e.min) / 40 / step) * step), was = e.value; e.value = +e.value + by * way; if (e.value === was) return; for (const n of ['input', 'change']) e.dispatchEvent(new Event(n, { bubbles: true })); }
  // the nearest thing round a control, or the page itself, that can still scroll that way
  scroller(root, f, x, y) {
    const can = e => { const s = getComputedStyle(e), n = y ? ['scrollTop', 'scrollHeight', 'clientHeight', s.overflowY] : ['scrollLeft', 'scrollWidth', 'clientWidth', s.overflowX], most = e[n[1]] - e[n[2]]; return /auto|scroll/.test(n[3]) && most > 1 && ((y || x) > 0 ? e[n[0]] < most - 1 : e[n[0]] > 0); };
    for (let e = f; e && root.contains(e); e = e.parentElement) if (can(e)) return e; return [root, ...root.querySelectorAll('.main,.lobby')].find(can) || null;
  }
  scroll(root, f, x, y, dt) { if (this.list || root.matches('[data-look]')) return; for (const [a, b] of [[x, 0], [0, y]]) { const v = a || b; if (Math.abs(v) < .25) continue; const s = this.scroller(root, f, a, b); if (s) s.scrollBy(a * Math.abs(a) * 1500 * dt, b * Math.abs(b) * 1500 * dt); } }
  // --------------------------------------------------------------- buttons
  // A drop-down list can't be opened from here, so it is changed in place: press, move, press again
  choose(e) { if (e.tagName !== 'SELECT') { e.click(); return; } if (!this.list) { this.list = { e, was: e.selectedIndex }; e.classList.add('held'); return; } const { was } = this.list; this.list = null; e.classList.remove('held'); if (e.selectedIndex !== was) e.dispatchEvent(new Event('change', { bubbles: true })); }
  putBack() { if (!this.list) return false; const { e, was } = this.list; this.list = null; e.selectedIndex = was; e.classList.remove('held'); return true; }
  back(root) { if (this.putBack()) return; const b = root.querySelector('[data-back]'); if (b) { this.memory.delete(root); b.click(); } else this.focus(root, root.querySelector('nav [aria-current]')); }
  tab(root, by) { this.putBack(); const l = [...root.querySelectorAll('nav button,[data-tabs] button')], i = l.findIndex(e => e.matches('[aria-current],[aria-pressed=true]')); if (l.length) this.focus(root, l[(i + by + l.length) % l.length]).click(); }
  // out of a pause, or to the button that goes on with things
  main(root) { this.putBack(); if (root.id === 'pausep') $('resume').click(); else this.focus(root, root.querySelector('.acts button') || root.querySelector('.go')); }
}
