import { WOMEN } from '../mode.js';
// Short, tightly curled hair as a barber leaves it: a hairline of his own with its corners, sides that fade into the skin, waves, and sometimes a line shaved into it.
// Everything goes by a place on the head at rest, in metres, so it is the same on the skin (BARBER in shaders.js) and in the hair that stands on it (hair.js). Always the same for the same man.
import { sm } from '../math.js';
import { age, dice, fullBeard, whiskers } from './complexion.js';
import { likeness, refinement, usesContour } from './likeness.js';
const CURLY = new Set(['fade', 'twist', 'fro', 'top', 'braids']);
// How usual, where the hair is shaved to the skin, how far above that it has its full length, how much lower both are at the back, and how crisp the hairline is at least
const FADES = { low: [.846, .062, .050, .5], mid: [.862, .062, .034, .6], high: [.880, .052, .016, .7], taper: [.832, .042, .060, .3], even: [.70, .01, 0, 0] };
const USUAL = { fade: [['low', 3], ['mid', 3.2], ['high', 1.3], ['taper', 2.2], ['even', .8]], twist: [['low', 2], ['mid', 3], ['high', 2], ['taper', 1.5]], top: [['mid', 2], ['high', 3]], fro: [['taper', 3], ['low', 1.5], ['even', 1]], braids: [['even', 1]] };
export const FACE = { corner: 46.5, bottom: 1.852, nape: 1.788 }; // where the corners of the hairline are, in degrees round from the nose, and how low hair grows at the sideburns and the nape
// Direction from the centre of the head towards the tie. Used by both
// the combed shells and the individual hairs seen in a close-up.
export const COMB = WOMEN ? [0, .28, -.96] : [0, -.148, -.989];

// Gather the hair behind the ears, with a little variation in how high
// it sits. These draws belong to the player, independent of the team.
export function tieStyle(p) {
  const cut = p.look.hair?.[0];
  if (!WOMEN || !['swept', 'braids', 'twist'].includes(cut)) return null;
  const r = dice(p, 313), bun = cut === 'twist' || r() < (cut === 'swept' ? .075 : .11);
  return {
    bun, braid: !bun && cut === 'braids',
    height: bun ? 1.916 + .026 * r() : 1.897 + .038 * r(),
    length: .196 + .083 * r()
  };
}

// Average the fitted scalp around the tie. Start a few millimetres
// inside the hair so the base stays hidden as the tail swings.
export function tieDepth(pts, height) {
  let depth = 0, weight = 0;
  for (const { at: [x, y, z], t } of pts) {
    if (z > -.04) continue;
    const w = 1 - (x * x + (y - height) ** 2) / (.018 * .018);
    if (w <= 0) continue;
    depth += (z + .45 * t[2]) * w;
    weight += w;
  }
  return weight ? depth / weight + .006 : -.088 + .35 * (height - 1.90);
}

// Match hairTone in the shader. Keep dark roots and vary how far the
// bleach reaches down the sides instead of a hard line on the strands.
export function bleached([x, y, z], color) {
  const edge = y - .10 * z + .004 * Math.sin(z * 90) + .003 * Math.sin(x * 270 + z * 215);
  const light = sm(1.907, 1.962, edge);
  return [.020, .013, .009].map((v, i) => v + (color[i] - v) * light);
}

// Most crops keep the photographed sides. A few have a taper below the combed top.
export function barber(p) {
  const style = p.look.hair?.[0], taper = style === 'crop' && refinement(p)?.taper;
  if (!taper && !CURLY.has(style)) return null;
  const r = dice(p, 97), kinds = USUAL[style];
  let kind = taper;
  if (!kind) {
    let n = r() * kinds.reduce((t, k) => t + k[1], 0);
    [kind] = kinds.find(k => (n -= k[1]) < 0) || kinds[0];
  }
  const [low, span, drop, crisp] = FADES[kind], short = style === 'fade';
  const cut = {
    kind, low: 1 + low + (kind === 'even' ? 0 : (r() - .5) * .012), span, drop,
    crisp: crisp + (1 - crisp) * r(), // 0 as it grows, 1 straight from the clippers
    line: 1.9475 + (r() + r() - 1) * .0065, // how high his forehead is
    back: r() ** 2 * 5, // how far the corners have moved back, in degrees
    round: (r() - .35) * .0045, // how much the hairline drops towards its corners
    waves: short && r() < .42 ? .5 + .5 * r() : 0,
    part: short && r() < .10 ? (r() < .5 ? -1 : 1) : 0, // a line shaved in on one side
    covered: p.look.head === 'a10', // the scan has hair over the upper ear
    bare: !whiskers(p), // no beard for his sideburns to run into, so they end by the ear
    full: fullBeard(p.look.head) // the photograph has a whole beard, which goes on up into his hair
  };
  const young = 1 - age(p);
  cut.back *= 1 - .52 * young;
  cut.line -= .0025 * young;
  if (WOMEN) {
    cut.line -= .012;
    cut.back *= .32;
    cut.round += .007;
    cut.crisp *= .38;
  }
  if (short) Object.assign(cut, likeness(p)?.fade, refinement(p)?.fade);
  return cut;
}
// How far inside the hairline a place is, in metres; less than nothing outside it. hairEdge in shaders.js says the same
export function edgeAt([x, y, z], b) {
  const ax = Math.abs(x), a = Math.atan2(ax, z) * 57.2958, t = FACE.corner + b.back * sm(1.915, 1.945, y) + 7 * sm(1.947, 1.922, y) - 2.5 * sm(1.920, 1.900, y) + 16 * sm(1.905, 1.872, y);
  return Math.min(Math.max(y - b.line + b.round * (ax / .05) ** 2, (a - t) * .00148), y - (FACE.bottom + (FACE.nape - FACE.bottom) * sm(98, 128, a)));
}
// how long his hair is there: 0 shaved, 1 as long as it gets. fadeAt in shaders.js
export const lengthAt = ([x, y, z], b) => sm(b.low, b.low + b.span, y + b.drop * sm(82, 150, Math.atan2(Math.abs(x), z) * 57.2958));
const light = c => c[0] * .3 + c[1] * .5 + c[2] * .2;
// What his skin looks like where a barber would shave it, going by the photograph: in front of the ears, by the temples, at the nape and on the cheek below the ears, which are seldom the same. Whatever is as dark as his hair doesn't count.
// off: how much of the sideburns in the photograph goes, 0 to 1. Only on a head that has some: elsewhere, what is dark below the ears is the shade of the jaw or of a beard, and has to stay, or he gets a patch there.
// l: points of his head as { at, c }, the place and the colour there; brow: the colour of his forehead; crown: how light his hair is; cut: from barber()
export function shaven(l, brow, crown, cut) {
  const skin = Math.max(.02, light(brow)), all = l.map(({ at, c }) => ({ a: Math.atan2(Math.abs(at[0]), at[2]) * 57.3, y: at[1], c, l: light(c) })).sort((a, b) => a.l - b.l), within = (from, to, low, high) => all.filter(p => p.a > from && p.a < to && p.y > low && p.y < high);
  const bare = (from, to, low, high, or, least = .25) => { const m = within(from, to, low, high).filter(p => p.l > crown + least * (skin - crown)); return m.length > 3 ? m[m.length >> 1].c : or; };
  const side = within(42, 64, 1.838, 1.878), some = side.length ? side[Math.floor(side.length * .6)].c : brow, cheek = bare(47, 82, 1.793, 1.838, some);
  // how light the darkest of it is, next to his cheek: 0 is hair, 1 is skin. Further round than 64 degrees are the ear and the hollows in it
  const darkest = (part, ...where) => { const m = within(...where); return m.length ? (m[Math.floor(m.length * part)].l - crown) / Math.max(.004, light(cheek) - crown) : 1; }, by = darkest(.10, 47, 64, 1.838, 1.862), below = darkest(.25, 47, 82, 1.793, 1.838);
  const off = (cut.bare ? sm(.92, .80, by) : cut.full ? 0 : sm(.45, .25, by)) * sm(.35, .42, below);
  // on a head with thick sideburns, most of what is there is hair. With a whole beard it fades into that
  const temple = cut.full || light(some) > crown + .5 * (skin - crown) ? some : bare(42, 64, 1.838, 1.878, brow.map(x => x * .8), .5);
  // band: whether they are so thick that no skin is left between the temple and the jaw. Then it has to look like the skin in front of it, or it shows as a stripe
  const band = off * sm(.15, 0, by), front = (or, from, to, low, high) => { const c = band ? bare(from, to, low, high, or) : or; return or.map((x, i) => x + (c[i] - x) * band); };
  // the hair on his neck throws a shade some way down, and only below that is there plain skin on every head
  const foot = bare(90, 180, 1.700, 1.738, temple), nape = bare(84, 150, 1.765, 1.795, foot, .6);
  return { sides: [front(temple, 32, 42, 1.838, 1.872), front(bare(42, 56, 1.872, 1.905, temple), 32, 42, 1.872, 1.905), nape, front(bare(47, 82, 1.793, 1.838, some), 36, 48, 1.798, 1.822), foot], off, band };
}

// The short locks left out when gathering the hair. Pick the part and
// curl independently of the ponytail so that both survive a roster edit.
export function fringeStyle(p) {
  const cut = p.look.hair?.[0];
  if (!usesContour(p) || !['swept', 'braids', 'twist'].includes(cut)) return null;
  const r = dice(p, 951), pick = r();
  const style = p.look.band ? 'temple' : cut === 'braids' ? (pick < .53 ? 'temple' : 'plait')
    : cut === 'twist' || pick > .73 ? 'curl' : pick < .56 ? 'part' : 'temple';
  return { style, part: (r() - .5) * .048, length: .103 + .068 * r(), wave: r() };
}
