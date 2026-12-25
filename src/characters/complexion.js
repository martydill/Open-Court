// What a man's own skin is like, on top of the bumps of the head he shares with others: pores, lines, pits and scars. Always the same for the same man, whichever club he plays for. look.who: the name he had before the user gave him another.
import { clamp } from '../math.js';
const SCARS = [[.15, .60, 1.2, .034], [.21, .40, .5, .050], [.05, .165, .2, .036], [.09, .71, -.5, .044], [.15, .36, -.9, .036]]; // through an eyebrow, on a cheekbone, the chin, the forehead and the cheek: x, y, slant, length
// Every amount is about 0 to 1 unless it says otherwise. The shader that presses them into the skin is SKIN_FRAG in shaders.js.
export function complexion(p) {
  let z = 17; for (const c of (p.look?.who || [p.first, p.name]).join(' ')) z = (z * 31 + c.charCodeAt(0)) % 2147483647; const r = () => (z = z * 48271 % 2147483647) / 2147483647, some = (k, lo = .35) => { const a = r(), b = r(); return a < k ? lo + (1 - lo) * b : 0; }; r(); r();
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
