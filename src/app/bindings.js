// Which keys and gamepad buttons do what, and what they are called. The controls and the page that lists them both read this.
// Keys are places on the keyboard, as in KeyboardEvent.code, and the first of each is the one the list mentions most. Gamepad buttons are numbers in the browser's standard layout.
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
const KEY_NAMES = { ShiftLeft: english('Shift'), ShiftRight: english('Shift'), Escape: english('Esc'), Space: english('Space') }, XBOX = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', english('View'), english('Menu')], SONY = [english('Cross'), english('Circle'), english('Square'), english('Triangle'), 'L1', 'R1', 'L2', 'R2', english('Create'), english('Options')];
let caps = {}; export const printed = map => { caps = map; }; // the letters on this keyboard, where they aren't the ones in KEYS: { KeyW: 'Z' } on a French one. See language.js
export const keyName = code => caps[code] || (KEY_NAMES[code] ? tr(KEY_NAMES[code]) : code.replace(/^Key/, ''));
// id: what the browser calls the gamepad
export const padName = (i, id = '') => { const n = (/054c|dualshock|dualsense|playstation/i.test(id) ? SONY : XBOX)[i]; return n.length > 2 ? tr(n) : n; };
export const gamepad = () => navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) || null : null;
