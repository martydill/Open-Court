// A page and a three.js just good enough to load the parts of the program that show the game, and to see what they put on the screen.
// Import this before anything in src/ that needs a page, and import that with `await import`.
import { register } from 'node:module';

export class Element {
  constructor(tag = 'div') { Object.assign(this, { tagName: tag.toUpperCase(), textContent: '', hidden: false, checked: false, disabled: false, value: '', dataset: {}, attrs: {}, kids: [], played: [], listeners: {}, classes: new Set() }); this.style = { setProperty: (k, v) => { this.style[k] = v; } }; }
  get className() { return [...this.classes].join(' '); } set className(v) { this.classes = new Set(v.split(' ').filter(Boolean)); }
  get classList() { const c = this.classes; return { add: (...l) => l.forEach(n => c.add(n)), remove: (...l) => l.forEach(n => c.delete(n)), contains: n => c.has(n), toggle: (n, on = !c.has(n)) => { if (on) c.add(n); else c.delete(n); return on; } }; }
  get children() { return this.kids; } get firstChild() { return this.kids[0] ||= new Element('#text'); }
  append(...k) { this.kids.push(...k); } replaceChildren(...k) { this.kids = k; } remove() { this.gone = true; }
  setAttribute(k, v) { this.attrs[k] = String(v); } getAttribute(k) { return this.attrs[k] ?? null; }
  querySelector() { return null; } querySelectorAll(s) { return s === 'i' ? [this.first ||= new Element('i'), this.second ||= new Element('i')] : []; } // the two bands of the wipe
  animate(frames, how) { const a = { frames, how, cancel() { } }; this.played.push(a); return a; } getAnimations() { return this.played; }
  addEventListener(n, fn) { (this.listeners[n] ||= []).push(fn); } focus() { document.activeElement = this; } blur() { } setPointerCapture() { }
  getContext() { const g = this.context ||= new Proxy({}, { get: (o, k) => k in o ? o[k] : () => g }); return g; }
  // something happens to it: what a listener would hear
  fire(n, e = {}) { const sent = { type: n, target: this, prevented: false, preventDefault() { this.prevented = true; }, ...e }; (this.listeners[n] || []).forEach(fn => fn(sent)); return sent; }
}
const ids = {}, win = new Element('window');
export const el = id => ids[id] ??= new Element();
export const clearPage = () => { for (const k in ids) delete ids[k]; document.body = new Element('body'); };
export const press = (n, e) => win.fire(n, e); // on the window: keydown, keyup, blur
export const pad = { now: null }; // the gamepad that is plugged in
const kept = new Map(); export const storage = { kept, getItem: k => kept.has(k) ? kept.get(k) : null, setItem: (k, v) => { kept.set(k, String(v)); } };

Object.assign(globalThis, {
  matchMedia: () => ({ matches: false }), location: { search: '' }, screen: { width: 1000, height: 1000 }, devicePixelRatio: 1, innerWidth: 1000, innerHeight: 700, localStorage: storage, Path2D: class { constructor() { return new Proxy({}, { get: () => () => { } }); } }, addEventListener: (n, fn) => win.addEventListener(n, fn),
  DOMMatrix: class { translate() { return this; } rotate() { return this; } scale() { return this; } },
  document: { body: new Element('body'), activeElement: null, getElementById: el, createElement: t => new Element(t), addEventListener() { } }
});
Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [pad.now] }, configurable: true });

const THREE = `
export class Texture { constructor(image) { this.image = image; } }
export class Vector3 {
  constructor(x = 0, y = 0, z = 0) { this.set(x, y, z); } set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } copy(v) { return this.set(v.x, v.y, v.z); }
  lerp(v, k) { return this.set(this.x + (v.x - this.x) * k, this.y + (v.y - this.y) * k, this.z + (v.z - this.z) * k); } distanceTo(v) { return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z); }
}
export class Quaternion {
  constructor(x = 0, y = 0, z = 0, w = 1) { this.set(x, y, z, w); } set(x, y, z, w) { this.x = x; this.y = y; this.z = z; this.w = w; return this; } copy(q) { return this.set(q.x, q.y, q.z, q.w); } fromArray(a, i = 0) { return this.set(a[i], a[i + 1], a[i + 2], a[i + 3]); }
  slerp(q, k) { let d = this.x * q.x + this.y * q.y + this.z * q.z + this.w * q.w; const s = d < 0 ? -1 : 1; d = Math.min(1, Math.abs(d)); const t = Math.acos(d), n = Math.sin(t), a = n < 1e-6 ? 1 - k : Math.sin((1 - k) * t) / n, b = (n < 1e-6 ? k : Math.sin(k * t) / n) * s; return this.set(this.x * a + q.x * b, this.y * a + q.y * b, this.z * a + q.z * b, this.w * a + q.w * b); }
}`;
const code = s => 'data:text/javascript,' + encodeURIComponent(s);
register(code(`export const resolve = (s, c, next) => s === 'three' ? { url: ${JSON.stringify(code(THREE))}, shortCircuit: true } : next(s, c);`));
