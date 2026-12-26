// The editor's screens on the page from test/page.js, worked the way a user would: by what the buttons and the lines of a form say.
import { resolveObjectURL } from 'node:buffer';
import assert from 'node:assert/strict';
import { Element, clearPage, el, storage } from '../page.js';

// An element that knows what it is in, can be searched, and can be a dialog, a list or a link to a file
class Part extends Element {
  append(...l) { for (const k of l) if (k instanceof Element) { k.remove(); k.parent = this; } super.append(...l); }
  replaceChildren(...l) { for (const k of this.kids) if (k instanceof Element) k.parent = null; this.kids = []; this.append(...l); }
  remove() { if (this.parent) this.parent.kids = this.parent.kids.filter(k => k !== this); this.parent = null; }
  get isConnected() { for (let e = this; e; e = e.parent) if (e === document.body) return true; return false; }
  querySelector(s) { return all(this, s)[0] || null; } querySelectorAll(s) { return all(this, s); }
  get childNodes() { return this.kids; } get childElementCount() { return this.kids.length; } scrollIntoView() { }
  showModal() { this.open = true; } close() { if (!this.open) return; this.open = false; this.onclose?.(); }
  click() { if (this.attrs.download) downloads.push({ name: this.attrs.download, blob: resolveObjectURL(this.attrs.href) }); this.onclick?.({ target: this }); }
  getContext() { const g = this.context ||= new Proxy({}, { get: (o, k) => k in o ? o[k] : () => g }); return g; }
  get selectedIndex() { return this.kids.findIndex(o => o.selected); } set selectedIndex(n) { this.kids.forEach((o, i) => { o.selected = i === n; }); }
}
const below = e => (e.kids || []).filter(k => k instanceof Element).flatMap(k => [k, ...below(k)]);
const fits = (e, s) => [...s.matchAll(/([.[]?)([\w-]+)(?:="([^"]*)")?\]?/g)].every(([, kind, name, v]) => kind === '.' ? e.classes.has(name) : kind === '[' ? name in e.attrs && (v == null || e.attrs[name] === v) : e.tagName === name.toUpperCase());
// s: tags, classes and attributes, one inside the other
export const all = (root, s) => s.split(' ').reduce((l, part) => [...new Set(l.flatMap(below))].filter(e => fits(e, part)), [root]);
export const words = e => typeof e === 'string' ? e : [e.textContent, ...e.kids.map(words)].join(' ').replace(/\s+/g, ' ').trim();

export const downloads = [], pictures = new Map(); // pictures: the browser's database of logos, and of leagues where a test has any
document.createElement = t => new Part(t); document.querySelector = s => all(document.body, s)[0] || null;
const soon = fn => { setTimeout(fn, 0); }, later = globalThis.setTimeout; globalThis.setTimeout = (fn, ms, ...a) => { const t = later(fn, ms, ...a); if (ms > 1000) t.unref(); return t; }; // a message that fades by itself doesn't keep the tests waiting
globalThis.DOMMatrix = class { translate() { return this; } rotate() { return this; } scale() { return this; } };
globalThis.requestAnimationFrame = fn => later(fn, 0);
globalThis.Image = class { set src(v) { this.naturalWidth = this.naturalHeight = 64; soon(() => v.includes(btoa('bad')) ? this.onerror() : this.onload()); } };
globalThis.FileReader = class { readAsDataURL(b) { b.arrayBuffer().then(a => { this.result = `data:${b.type};base64,${Buffer.from(a).toString('base64')}`; this.onload(); }); } };
const does = { getAll: () => [...pictures.values()], get: id => pictures.get(id), put: r => { pictures.set(r.id, r); }, delete: id => { pictures.delete(id); } };
globalThis.indexedDB = { open() { const r = { result: { transaction() { const t = { objectStore: () => Object.fromEntries(Object.entries(does).map(([k, fn]) => [k, (...a) => ({ result: fn(...a) })])) }; soon(() => t.oncomplete()); return t; } } }; soon(() => r.onsuccess()); return r; } };

const { Editor } = await import('../../src/app/editor.js'), { Office } = await import('../../src/office/office.js'), { menus } = await import('../../src/ui.js');
const { TEAMS } = await import('../../src/game/league.js'), { rosters: R } = await import('../../src/game/rosters.js'), { clubs: C } = await import('../../src/game/clubs.js');

// The editor, just opened on club t (-1 for the free agents). line: line-ups set on the clubs' pages
export function open(t = 0, line = {}) {
  clearPage(); document.body = new Part('body'); storage.kept.clear(); pictures.clear(); downloads.length = 0; const said = [];
  const app = { choice: { me: 0, op: 15, home: true, kit: { me: 'auto', op: 'auto' }, line }, portraits: { get: () => null, forget() { }, close() { } }, markers: { hide() { } }, match: { show(p) { app.page = p; }, menu() { app.page = 'menu'; } } };
  app.match.menus = menus(app.choice, { show() { }, save() { }, edit() { } }); const office = app.office = new Office(app), { say } = office; office.say = s => { said.push(s); say.call(office, s); }; const editor = new Editor(app); editor.enter(t);
  const S = {
    app, editor, said, get said1() { return said.at(-1); },
    // what is in front: the newest dialog, or the editor itself
    get top() { return office.dialogs.at(-1) || el('edB'); }, get title() { return office.dialogs.at(-1)?.attrs['aria-label'] ?? null; }, get alert() { return words(all(S.top, '.alert')[0]); },
    find: name => all(S.top, 'button').find(b => words(b) === name || b.attrs['aria-label'] === name),
    tap(name) { const b = S.find(name); assert.ok(b, `no button says ${name}`); assert.ok(!b.disabled, `${name} is switched off`); b.click(); },
    // a man on the list, or a club
    man(p) { const b = all(S.top, '.ed').find(x => words(x).includes(`${p.first} ${p.name}`)); assert.ok(b, `${p.first} ${p.name} isn’t on the list`); b.click(); },
    team(nick) { const b = all(S.top, '.tm').find(x => words(x).includes(nick)); assert.ok(b, `no ${nick}`); return b; },
    // a line of the form where something is typed or slid. box: the part of it, where the same words are used twice
    line(name, box) { const at = box ? all(S.top, 'section').find(e => words(e.kids[0]) === box) : S.top, f = all(at, '.fld').find(e => words(e.kids[0]) === name); assert.ok(f, `no line says ${name}`); return all(f, 'input')[0]; },
    type(name, value, box) { const c = S.line(name, box); c.value = String(value); c.oninput?.({ target: c }); c.onchange?.({ target: c }); return c.value; },
    pick(name, option, box) { const c = all(box ? all(S.top, 'section').find(e => words(e.kids[0]) === box) : S.top, 'select').find(e => e.attrs['aria-label'] === name); assert.ok(c, `no list says ${name}`); const i = c.kids.findIndex(o => words(o) === option); assert.ok(i >= 0, `${name} can’t be ${option}`); c.selectedIndex = i; c.onchange({ target: c }); },
    // Escape
    escape() { const d = S.top; let kept = false; d.oncancel?.({ target: d, preventDefault() { kept = true; } }); if (!kept) d.close(); }
  }; return S;
}
export const again = () => { C.reset(); R.reset(); };
const plain = () => JSON.parse(JSON.stringify([TEAMS.map(({ rev, roster, ...t }) => [t, roster.map(({ rev, wears, ...p }) => p)]), R.free.map(({ rev, ...p }) => p), C.now()]));
// What a visit tomorrow would find is what is there now
export function kept() { const now = plain(), get = k => JSON.parse(storage.getItem('looseball.' + k)); assert.ok(C.load(get('clubs'))); assert.ok(R.load(get('rosters'))); assert.deepEqual(plain(), now, 'not all of it was saved'); }
export { plain };
export async function until(done, what = 'it') { for (let i = 0; i < 400; i++) { if (done()) return; await new Promise(r => later(r, 5)); } throw new Error(`${what} never happened`); }
