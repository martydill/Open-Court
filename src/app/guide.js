// The controls page: what every button does, on a keyboard, a gamepad or a touch screen. Opened from the options and from the pause screen.
import { $, touch } from '../dom.js';
import { KEYS, MENU, PAD, gamepad, keyName, padName } from './bindings.js';
import { english, tr } from '../i18n.js';
export const DEVICES = [['keys', english('Keyboard')], ['pad', english('Gamepad')], ['touch', english('Touch')]];
// Each line is what he does and how. {shoot} is that button, {shoot*} is all there are for it, and {shoot|Jump} is one whose button on a touch screen says something else just then.
// A third entry names the only devices the line is for.
export const GUIDE = [
  ['Buttons', [
    ['Run', '{run}'], ['Sprint', '{sprint*}'], ['Shoot, jump', '{shoot*}'], ['Pass, switch player', '{pass*}'], ['Dribble move, steal', '{move*}'], ['Screen, post up', '{screen*}'], ['Call a play', '{play*}'],
    ['Turn the camera', '{look}'], ['Zoom', 'Mouse wheel', ['keys']], ['Camera angle', '{camera*}'], ['Timeout', '{timeout*}'], ['Pause', '{pause*}']
  ]],
  ['Shooting', [
    ['Jump shot', 'Hold {shoot}, let go at the top'], ['Layup or dunk', '{shoot} on the way to the hoop'], ['Euro step', '{shoot} at a run, pushing to one side'], ['Fadeaway', '{shoot}, pushing away from the hoop'], ['Lean into a defender', '{shoot}, pushing toward the hoop'],
    ['Shot fake', 'Tap {shoot}'], ['Free throw', 'Hold {shoot}, release in the green']
  ]],
  ['Passing', [
    ['Pass', '{pass}'], ['Pick who gets it', 'Click him', ['keys']], ['Pick who gets it', 'Tap him', ['touch']], ['Out of a shot', '{pass} before the ball leaves his hand'],
    ['Alley-oop', '{pass} when a teammate is running at the rim'], ['Call for a throw-in', '{pass}']
  ]],
  ['Dribbling', [
    ['Crossover', '{move}'], ['Behind the back', '{move} while sprinting to one side, if he can handle the ball'], ['Between the legs', '{move}, standing still with a man on you'], ['In and out', '{move} on the run, pushing to the side the ball is on'], ['Double crossover', 'The same at a walk, with a man on you'], ['Push and pull', '{move} while sprinting across to the other side with a man on you'], ['Hesitation', '{move}, running straight at the hoop'], ['Stepback', '{move}, pushing away from the hoop'],
    ['Spin', '{move} twice, quickly'], ['Call for a screen', '{screen}, and again to send him away']
  ]],
  ['Set plays', [
    ['Call the play you ran last', '{play}'], ['Another play', '{play} again, before it starts'], ['Call it off', '{play|Call off} while it is running'], ['For a throw-in near the basket', '{play}, before the ball is thrown'], ['For the last shot', '{play}, when the time for it is short'], ['See them all', 'Coaching, on the pause screen']
  ]],
  ['Close to the hoop, with a man on you', [
    ['Post up', '{screen|Post up}'], ['Back him down', 'Push toward the hoop'], ['Hook shot', '{shoot}'], ['Turnaround', '{shoot}, pushing away from the hoop'], ['Drop step', '{move}, pushing to the side'],
    ['Fake, step through', 'Tap {shoot}, then press again if he jumps'], ['Get out of it', '{screen|Post up} or {sprint}']
  ]],
  ['Without the ball', [
    ['Switch player', '{pass|Switch}'], ['Steal', '{move|Steal}'], ['Drop back, switch or hedge on screens', '{screen|Screens}'], ['Block or rebound', '{shoot|Jump}'], ['Jump ball', '{shoot|Jump} as it comes down'], ['Dive for a loose ball', '{move|Dive} when it is low and out of reach'], ['Pass from the floor', '{pass}'], ['Tie up a man on the floor', '{move|Steal} beside him'], ['Tip-in', 'Hold {shoot|Jump} under your own basket'], ['Putback dunk', '{shoot|Jump} just as a miss comes off the rim']
  ]],
  ['Practice', [['Next spot', '{pass|Spot}'], ['Get the ball back', '{pass|Ball}']]],
  ['Menus', [
    ['Move around', 'Left stick or D-pad'], ['Choose', '{choose}'], ['Back', '{back}'], ['Next page', '{before} or {after}'], ['Scroll', 'Right stick'], ['Change a slider', 'Left or right'],
    ['Change a list', '{choose}, up or down, then {choose} again'], ['Resume', '{main}'], ['Skip a replay', 'Any button']
  ].map(l => [...l, ['pad']]).concat([['Move around', 'Tab, and Shift with Tab to go back', ['keys']], ['Choose', 'Enter or Space', ['keys']], ['Back', '{pause}', ['keys']]])]
];
// what a new player needs for his first minute in a game, and alone in practice. The touch buttons say what they are for, so there it is left out
export const BRIEF = [
  [['Run', '{run}'], ['Sprint', '{sprint}'], ['Jump shot', 'Hold {shoot}, let go at the top'], ['Pass, switch player', '{pass}'], ['Dribble move, steal', '{move}'], ['Everything else', '{pause}, then Controls']],
  [['Run', '{run}'], ['Sprint', '{sprint}'], ['Jump shot', 'Hold {shoot}, let go at the top'], ['Next spot', '{pass}'], ['Crossover', '{move}'], ['Everything else', '{pause}, then Controls']]
];
const TWIN = { ShiftLeft: 'ShiftRight', ShiftRight: 'ShiftLeft' }, keysFor = what => KEYS[what].map((c, i, l) => keyName(c, !l.includes(TWIN[c]))); // one Shift is only called left or right if the other does something else
// the keys he runs with: the first of each, and the second if there are four of those too
function running() { const l = ['up', 'left', 'down', 'right'].map(k => KEYS[k]), all = i => l.map(q => keyName(q[i], true)).join(' '), keys = all(0); if (l.some(q => !q[1])) return keys; return l.every(q => /^Arrow/.test(q[1])) ? tr('{keys} or the arrow keys', { keys }) : keys + tr(' or ') + all(1); }
// how each device does what isn't a plain button, and the words on the touch buttons. Those in TAPS are drawn as buttons
const words = () => ({
  keys: { run: running(), look: tr('Drag with the mouse') }, pad: { run: tr('Left stick'), look: tr('Right stick') },
  touch: { run: tr('Drag on the left'), sprint: tr('drag farther'), look: tr('Drag on the right'), camera: tr('The camera button'), timeout: tr('Coaching, on the pause screen'), pause: tr('The pause button') }
}), TAPS = { shoot: [english('Shoot'), english('Jump')], pass: [english('Pass'), english('Switch')], move: [english('Move'), english('Steal'), english('Dive')], screen: [english('Screen'), english('Post up')], play: [english('Play##button')] };
// the buttons for something on a device, as [name, is it a button]
function named(device, what, all, says, id) {
  const word = words()[device][what]; if (word) return [[all ? word[0].toUpperCase() + word.slice(1) : word, false]]; let l = device === 'touch' ? (says ? [says] : TAPS[what]).map(s => tr(s)) : device === 'pad' ? (PAD[what] || MENU[what]).map(i => padName(i, id)) : keysFor(what);
  l = [...new Set(l)]; return (all ? l : l.slice(0, 1)).map(n => [n, true]);
}
// what he plays with: whatever he used last, or else what there is
export const using = input => input?.last || (touch ? 'touch' : gamepad() ? 'pad' : 'keys');
// what to call a button in a hint. says: what stands on the one on a touch screen just then
export const nameOf = (what, device, says) => named(device, what, false, says, (gamepad() || {}).id)[0][0];
// a line of the guide in pieces, each [text, is it a button]
export function spell(line, device, id = '') {
  return tr(line).split(/(\{[^}]+\})/).filter(Boolean).flatMap(s => { const m = s.match(/^\{(\w+)(\*)?(?:\|(.+))?\}$/); return m ? named(device, m[1], !!m[2], m[3], id).flatMap((n, i) => i ? [[tr(' or '), false], n] : [n]) : [[s, false]]; });
}
export const linesFor = (lines, device) => lines.filter(([, , only]) => !only || only.includes(device));
export const pageFor = device => GUIDE.map(([title, lines]) => [title, linesFor(lines, device)]).filter(([, lines]) => lines.length);
const el = (tag, ...kids) => { const e = document.createElement(tag); e.append(...kids); return e; };
const list = (lines, device, id) => el('dl', ...lines.flatMap(([what, how]) => [el('dt', tr(what)), el('dd', ...spell(how, device, id).map(([t, button]) => button ? el('kbd', t) : t))]));
export class Guide {
  // from: the panel to go back to while the page is open. device: what it is showing. told: whether he has had the first help, in a game and in practice
  constructor(app) {
    this.app = app; this.from = null; this.device = 'keys'; this.told = [false, false]; $('ctC').onclick = () => app.match.remap.open(this.device, d => this.again(d)); $('ctM').onclick = () => this.open('optp'); $('ctP').onclick = () => this.open('pausep'); $('ctX').onclick = () => this.close();
    $('ctD').replaceChildren(...DEVICES.map(([k, text]) => { const b = el('button', tr(text)); b.dataset.v = k; b.onclick = () => this.draw(k); return b; }));
  }
  // it starts with whatever he has been playing with
  open(from) { const { app } = this; this.from = from; this.draw(using(app.input)); app.match.show('ctlp'); $('ctlp').scrollTop = 0; $('ctX').focus({ preventScroll: true }); }
  // The first help beside the court, once a visit. It fades by itself, and only then is it gone: a replay in between hides it for a while. #hint is for a touch screen, #keys for anything else, and the page shows one of them
  brief(solo) {
    const i = +solo, both = [$('hint'), $('keys')]; if (this.told[i]) { for (const e of both) e.classList.remove('on'); return; } this.told[i] = true; const d = using(this.app.input); $('keys').replaceChildren(list(BRIEF[i], d === 'touch' ? 'keys' : d, (gamepad() || {}).id)); for (const e of both) { e.classList.add('on'); e.onanimationend = () => both.forEach(b => b.classList.remove('on')); }
  }
  // back from changing the buttons
  again(device) { this.draw(device); this.app.match.show('ctlp'); $('ctC').focus({ preventScroll: true }); }
  close() { const { from } = this; this.from = null; this.app.match.show(from); $(from === 'optp' ? 'ctM' : 'ctP').focus({ preventScroll: true }); }
  draw(device) {
    this.device = device; $('ctC').hidden = device === 'touch'; const id = (gamepad() || {}).id; for (const b of $('ctD').children) b.setAttribute('aria-pressed', b.dataset.v === device);
    $('ctL').replaceChildren(...pageFor(device).map(([title, lines]) => el('section', el('h3', tr(title)), list(lines, device, id))));
  }
}
