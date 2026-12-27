// Which keys and gamepad buttons do what, and what they are called. The controls and the page that lists them both read this.
// Keys are places on the keyboard, as in KeyboardEvent.code, and the first of each is the one the list mentions most. Gamepad buttons are numbers in the browser's standard layout.
// The user can change both, see remap.js, so whoever reads them has to look each time instead of keeping what was there. What stands here is what they are to begin with.
import { english, tr } from '../i18n.js';
export const KEYS = {
  up: ['KeyW', 'ArrowUp'], left: ['KeyA', 'ArrowLeft'], down: ['KeyS', 'ArrowDown'], right: ['KeyD', 'ArrowRight'], sprint: ['ShiftLeft', 'ShiftRight'],
  shoot: ['Space', 'KeyJ'], pass: ['KeyE', 'KeyK'], move: ['KeyQ', 'KeyL'], screen: ['KeyF', 'KeyI'], play: ['KeyR', 'KeyU'], camera: ['KeyC'], timeout: ['KeyT'], pause: ['Escape', 'KeyP']
};
export const PAD = { sprint: [7, 5], shoot: [2], pass: [0], move: [1], screen: [4], play: [6], camera: [3], timeout: [8], pause: [9] };
// the same buttons in the menus, see padmenu.js
export const MENU = { up: [12], down: [13], left: [14], right: [15], choose: [0], back: [1], before: [4], after: [5], main: [9] };
// what a button does while playing goes to the game; the rest is for the program
export const PLAY = ['shoot', 'pass', 'move', 'screen', 'play'];
// --------------------------------------------------------------- changing them
export const MOST = 2; // keys or buttons for one thing
const MAPS = { keys: KEYS, pad: PAD }, copy = map => Object.fromEntries(Object.entries(map).map(([n, l]) => [n, l.slice()])), FIRST = { keys: copy(KEYS), pad: copy(PAD) }, same = (a, b) => a.length === b.length && a.every((c, i) => c === b[i]);
// Escape goes back in the menus and leaves full screen, so it always pauses and does nothing else
export const fixed = (device, what, i) => device === 'keys' && what === 'pause' && i === 0;
// Not every key can be had: browsers do something of their own with Ctrl, Alt and the F keys, and Backspace and Delete empty a place in the list
const FREE = /^(Key[A-Z]|Digit\d|Numpad(\d|Add|Subtract|Multiply|Divide|Decimal|Enter)|Arrow(Up|Down|Left|Right)|Shift(Left|Right)|Space|Enter|Tab|Backquote|Minus|Equal|Bracket(Left|Right)|Backslash|Intl\w+|Semicolon|Quote|Comma|Period|Slash|Insert|Home|End|Page(Up|Down))$/;
export const allowed = (device, c) => device === 'keys' ? typeof c === 'string' && FREE.test(c) : Number.isInteger(c) && c >= 0 && c < 32;
// Puts c in place i for something. If it did something else, that gets what was in this place. Gives { from }, what else had it, or { only } and changes nothing if that would be left with none, or null if nothing is to be done
export function bind(device, what, i, c) {
  const map = MAPS[device], l = map[what], had = l[i], from = Object.keys(map).find(n => map[n].includes(c)); if (!allowed(device, c) || fixed(device, what, i) || from === what && (had === c || had == null)) return null;
  if (from) { const o = map[from], k = o.indexOf(c); if (had != null) o[k] = had; else if (o.length < 2) return { only: from }; else o.splice(k, 1); } l[Math.min(i, l.length)] = c; return { from: from === what ? undefined : from };
}
// takes away what is in a place, if there is something else for it
export function unbind(device, what, i) { const l = MAPS[device][what]; if (l.length < 2 || l[i] == null || fixed(device, what, i)) return false; l.splice(i, 1); return true; }
export const changed = device => Object.keys(FIRST[device]).some(n => !same(MAPS[device][n], FIRST[device][n]));
export function restore(device) { Object.assign(MAPS[device], copy(FIRST[device])); }
// what to keep for the next visit, and taking it up again. Whatever makes no sense is left out, something that has none goes by what it had at first, and if somebody else has that by now, so does the whole device
export const kept = () => Object.fromEntries(Object.keys(MAPS).filter(changed).map(d => [d, copy(MAPS[d])]));
export function adopt(saved) {
  for (const d in MAPS) {
    restore(d); const had = saved?.[d]; if (!had || typeof had !== 'object') continue; const used = new Set(), out = {}, take = l => l.filter(c => !used.has(c) && used.add(c)); if (d === 'keys') used.add('Escape');
    for (const n in FIRST[d]) out[n] = take((Array.isArray(had[n]) ? had[n] : []).filter(c => allowed(d, c)).slice(0, fixed(d, n, 0) ? MOST - 1 : MOST)); if (d === 'keys') out.pause.unshift('Escape');
    for (const n in out) if (!out[n].length) out[n] = take(FIRST[d][n]); if (Object.values(out).every(l => l.length)) Object.assign(MAPS[d], out);
  }
}
// --------------------------------------------------------------- what they are called
const KEY_NAMES = {
  ShiftLeft: english('Shift'), ShiftRight: english('Shift'), Escape: english('Esc'), Space: english('Space'), Enter: english('Enter'), Tab: english('Tab'), Insert: english('Insert'), Home: english('Home'), End: english('End'), PageUp: english('Page up'), PageDown: english('Page down'),
  ArrowUp: english('Up arrow'), ArrowDown: english('Down arrow'), ArrowLeft: english('Left arrow'), ArrowRight: english('Right arrow')
}, SIDES = { ShiftLeft: english('Left Shift'), ShiftRight: english('Right Shift') }, SIGNS = { Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', IntlBackslash: '<', Add: '+', Subtract: '-', Multiply: '*', Divide: '/', Decimal: '.' };
const XBOX = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', english('View'), english('Menu'), 'LS', 'RS'], SONY = [english('Cross'), english('Circle'), english('Square'), english('Triangle'), 'L1', 'R1', 'L2', 'R2', english('Create'), english('Options'), 'L3', 'R3'], CROSS = [english('D-pad up'), english('D-pad down'), english('D-pad left'), english('D-pad right')];
let caps = {}; export const printed = map => { caps = map; }; // what is on the keys of this keyboard, where it isn't what is on an American one: { KeyW: 'Z' } on a French one. See language.js
// side: say which of two keys with the same name it is
export function keyName(code, side = false) {
  if (caps[code]) return caps[code]; const name = side && SIDES[code] || KEY_NAMES[code]; if (name) return tr(name); if (code === 'NumpadEnter') return tr('Numpad {key}', { key: tr('Enter') });
  const pad = code.match(/^Numpad(.+)$/); return pad ? tr('Numpad {key}', { key: SIGNS[pad[1]] || pad[1] }) : SIGNS[code] || code.replace(/^(Key|Digit|Intl)/, '');
}
// id: what the browser calls the gamepad
export const padName = (i, id = '') => { const n = [...(/054c|dualshock|dualsense|playstation/i.test(id) ? SONY : XBOX), ...CROSS][i]; return !n ? tr('Button {n}', { n: i + 1 }) : n.length > 2 ? tr(n) : n; };
export const gamepad = () => navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) || null : null;
