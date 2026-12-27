// Short, tightly curled hair as a barber leaves it: a hairline of his own with its corners, sides that fade into the skin, waves, and sometimes a line shaved into it.
// Everything goes by a place on the head at rest, in metres, so it is the same on the skin (BARBER in shaders.js) and in the hair that stands on it (hair.js). Always the same for the same man.
import { sm } from '../math.js';
import { dice, whiskers } from './complexion.js';
const CURLY = new Set(['fade', 'twist', 'fro', 'top', 'braids']);
// How usual, where the hair is shaved to the skin, how far above that it has its full length, how much lower both are at the back, and how crisp the hairline is at least
const FADES = { low: [.846, .062, .050, .5], mid: [.862, .062, .034, .6], high: [.880, .052, .016, .7], taper: [.832, .042, .060, .3], even: [.70, .01, 0, 0] };
const USUAL = { fade: [['low', 3], ['mid', 3.2], ['high', 1.3], ['taper', 2.2], ['even', .8]], twist: [['low', 2], ['mid', 3], ['high', 2], ['taper', 1.5]], top: [['mid', 2], ['high', 3]], fro: [['taper', 3], ['low', 1.5], ['even', 1]], braids: [['even', 1]] };
export const FACE = { corner: 46.5, bottom: 1.852, nape: 1.788 }; // where the corners of the hairline are, in degrees round from the nose, and how low hair grows at the sideburns and the nape
// null when his hair is as photographed: straight hair and shaved heads
export function barber(p) {
  const { hair } = p.look; if (!hair || !CURLY.has(hair[0])) return null; const r = dice(p, 97), kinds = USUAL[hair[0]]; let n = r() * kinds.reduce((t, k) => t + k[1], 0); const [kind] = kinds.find(k => (n -= k[1]) < 0) || kinds[0], [low, span, drop, crisp] = FADES[kind], short = hair[0] === 'fade';
  return {
    kind, low: 1 + low + (kind === 'even' ? 0 : (r() - .5) * .012), span, drop,
    crisp: crisp + (1 - crisp) * r(), // 0 as it grows, 1 straight from the clippers
    line: 1.9475 + (r() + r() - 1) * .0065, // how high his forehead is
    back: r() ** 2 * 5, // how far the corners have moved back, in degrees
    round: (r() - .35) * .0045, // how much the hairline drops towards its corners
    waves: short && r() < .42 ? .5 + .5 * r() : 0,
    part: short && r() < .10 ? (r() < .5 ? -1 : 1) : 0, // a line shaved in on one side
    bare: !whiskers(p) // no beard for his sideburns to run into, so they end by the ear
  };
}
// How far inside the hairline a place is, in metres; less than nothing outside it. hairEdge in shaders.js says the same
export function edgeAt([x, y, z], b) {
  const ax = Math.abs(x), a = Math.atan2(ax, z) * 57.2958, t = FACE.corner + b.back * sm(1.915, 1.945, y) + 7 * sm(1.947, 1.922, y) - 2.5 * sm(1.920, 1.900, y) + 16 * sm(1.905, 1.872, y);
  return Math.min(Math.max(y - b.line + b.round * (ax / .05) ** 2, (a - t) * .00148), y - (FACE.bottom + (FACE.nape - FACE.bottom) * sm(98, 128, a)));
}
// how long his hair is there: 0 shaved, 1 as long as it gets. fadeAt in shaders.js
export const lengthAt = ([x, y, z], b) => sm(b.low, b.low + b.span, y + b.drop * sm(82, 150, Math.atan2(Math.abs(x), z) * 57.2958));
