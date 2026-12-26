// What a man's own skin is like, on top of the bumps of the head he shares with others: pores, lines, pits and scars. Always the same for the same man, whichever club he plays for. look.who: the name he had before the user gave him another.
import { clamp } from '../math.js';
const SCARS = [[.15, .60, 1.2, .034], [.21, .40, .5, .050], [.05, .165, .2, .036], [.09, .71, -.5, .044], [.15, .36, -.9, .036]]; // through an eyebrow, on a cheekbone, the chin, the forehead and the cheek: x, y, slant, length
// Every amount is about 0 to 1 unless it says otherwise. The shader that presses them into the skin is SKIN_FRAG in shaders.js.
export const dice = (p, z) => { for (const c of (p.look?.who || [p.first, p.name]).join(' ')) z = (z * 31 + c.charCodeAt(0)) % 2147483647; const r = () => (z = z * 48271 % 2147483647) / 2147483647; r(); r(); return r; };
export function complexion(p) {
  const r = dice(p, 17), some = (k, lo = .35) => { const a = r(), b = r(); return a < k ? lo + (1 - lo) * b : 0; };
  const wear = r() ** 1.5, line = k => clamp(wear * .75 + r() * .55 - k, 0, 1); // the lines of a face come together
  const skin = {
    seed: r() * 90, // moves every pattern along
    relief: .84 + r() * .34, // how strongly the head's own bumps come through; 1 is as scanned
    shine: .80 + r() * .42, // the same for its shine
    pores: .25 + r() ** 1.3 * .75, grain: 105 + r() * 60, // depth, and how many to the height of the picture
    uneven: r() ** 1.4,
    brow: line(.25), rows: 2 + Math.floor(r() * 4), gap: .024 + r() * .012, // lines across the forehead: depth, number and distance
    frown: line(.35), eyes: line(.15), smile: line(.10),
    pits: some(.30), bumps: some(.35) // marks of old spots on the cheeks; razor bumps on the jaw
  };
  skin.scar = r() < .16 ? (([x, y, a, l]) => [(r() < .5 ? -1 : 1) * (x + r() * .02), y + (r() - .5) * .02, a + (r() - .5) * .5, l * (.7 + r() * .6)])(SCARS[Math.floor(r() * SCARS.length)]) : null;
  return skin;
}
// What is painted on the head's picture for one man: his beard, eyebrows, freckles and moles. PAINT_FRAG in shaders.js does it.
// A beard has four parts, each 0 to 1: moustache, chin with the sides of the mouth, a strap along the jaw, and the cheeks
const BEARDS = [[4, [0, 0, 0, 0]], [2.2, [1, 1, 1, 1], .02, .26], [1.4, [1, 1, 1, 1], .5, .95], [1.5, [1, 1, 0, 0], .4, 1], [.6, [1, 0, 0, 0], .4, .9], [.7, [.35, .25, 1, 0], .4, .95], [.6, [0, 1, 0, 0], .3, .9]]; // how usual, the parts, and how thick at least and at most
const FULL = new Set(['O5', 'a15', 'k15', 'k18']), ROUND_MOUTH = new Set(['D1', 'a17', 'w01', 'a21', 's01', 'p07', 'k13', 'k14', 'k16', 'k17']); // heads that come with a beard, and those with only a moustache and chin, which leaves the rest to grow
export function paint(p, pale) {
  const r = dice(p, 41), { head, hair } = p.look, some = (k, lo) => { const a = r(), b = r(); return a < k ? lo + (1 - lo) * b : 0; }, kinds = FULL.has(head) ? BEARDS.slice(0, 1) : ROUND_MOUTH.has(head) ? [BEARDS[0], BEARDS[1], BEARDS[2], BEARDS[5]] : BEARDS;
  let n = r() * kinds.reduce((t, k) => t + k[0], 0); const [, parts, lo = 0, hi = 0] = kinds.find(k => (n -= k[0]) < 0) || kinds[0];
  return {
    seed: r() * 90, beard: parts, thick: lo + (hi - lo) * r(), low: r(), // low: how far down the cheeks it stops
    color: !pale ? [.0085, .0062, .0048] : hair ? hair[2].map(v => v * .8) : [.030, .018, .011],
    brows: .70 + r() * .65, // 1 is as scanned, less is fainter
    flush: pale ? r() * .8 : r() * .35, // red in the cheeks, nose and ears
    freckles: some(pale ? .28 : .10, .3),
    moles: Array.from({ length: Math.floor(r() ** 2 * 4) }, () => { const a = r() * 6.283, d = .55 + r() * .45; return [Math.cos(a) * d * .24, .40 + Math.sin(a) * d * .26, .0028 + r() * .0030]; })
  };
}
