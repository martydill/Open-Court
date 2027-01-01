import { WOMEN } from '../mode.js';
// What a man's own skin is like, on top of the bumps of the head he shares with others: pores, lines, pits and scars. Always the same for the same man, whichever club he plays for. look.who: the name he had before the user gave him another.
import { clamp } from '../math.js';
import { likeness, refinement, usesContour } from './likeness.js';
import { HEADS } from '../game/league.js';
const SCARS = [[.15, .60, 1.2, .034], [.21, .40, .5, .050], [.05, .165, .2, .036], [.09, .71, -.5, .044], [.15, .36, -.9, .036]]; // through an eyebrow, on a cheekbone, the chin, the forehead and the cheek: x, y, slant, length
// Every amount is about 0 to 1 unless it says otherwise. The shader that presses them into the skin is SKIN_FRAG in shaders.js.
export const dice = (p, z) => { for (const c of (p.look?.who || [p.first, p.name]).join(' ')) z = (z * 31 + c.charCodeAt(0)) % 2147483647; const r = () => (z = z * 48271 % 2147483647) / 2147483647; r(); r(); return r; };
// Only a visual age. League games and dated rosters supply years. Give an
// undated player the same age in every game, usually in his twenties.
export function visualYears(p) {
  if (Number.isFinite(p.age)) return p.age;
  const v = dice(p, 97)();
  // The undated women's roster represents players in their twenties.
  // Keep existing ages in range and spread the upper tail back across it.
  if (v >= .88 && usesContour(p)) return 20 + Math.floor(10 * (v - .88) / .12);
  return v < .88 ? 20 + Math.floor(10 * v / .88) : 30 + Math.floor(7 * (v - .88) / .12);
}
// Keep the fine differences in the twenties. The folds of the older scans
// come through more rapidly after thirty, up to full strength at 38.
export function age(p) {
  const years = visualYears(p);
  return clamp(years < 30 ? .02 * (years - 20) : .22 + .10 * (years - 30), 0, 1);
}
// Group scans by the mean change between neighbouring texels on the
// forehead and cheeks, summed over colour and normal maps (8-bit values).
// The softer the scan, the more detail to restore when preparing the face.
const soft = new Set((WOMEN ? 'k24 k06 k02 k01 a01 D4' :
  'm05 k21 a11 k25 a01 k31 k29 D1 p06 k26 m03 p07 D5 p08 p05 a02 k16 a20 b06 k22 a09 a08 a21 k28 k27 b02').split(' ')); // below 3
const crisp = new Set((WOMEN ? 'm02 k12' :
  'k24 k06 b04 a06 k18 D3 k02 c03 k11 k08 k30 D4 a14 k03 b07 k04 O4 m01').split(' ')); // above 6
function detailFor(head, pores) {
  if (WOMEN) return soft.has(head) ? .65 : crisp.has(head) ? .20 : .42;
  if (head === 'O3') return 1;
  if (head === 'O2') return .8;
  if (head === 'hero') return clamp((.8 - pores) * 1.5, 0, .45);
  const base = soft.has(head) ? .83 : crisp.has(head) ? .24 : .56;
  return base + .16 * (1 - pores);
}
export function complexion(p) {
  const r = dice(p, 17), some = (k, lo = .35) => { const a = r(), b = r(); return a < k ? lo + (1 - lo) * b : 0; };
  const wear = r() ** 1.5, old = age(p), line = k => clamp(wear * .75 + r() * .55 - k, 0, 1) * old ** .8; // the lines of a face come together
  const skin = {
    seed: r() * 90, // moves every pattern along
    relief: .84 + r() * .34, // how strongly the head's own bumps come through; 1 is as scanned
    shine: .80 + r() * .42, // the same for its shine
    pores: .25 + r() ** 1.3 * .75, grain: 105 + r() * 60, // depth, and how many to the height of the picture
    uneven: r() ** 1.4 * (.4 + .6 * old),
    brow: line(.20), rows: 2 + Math.floor(r() * 4), gap: .024 + r() * .012, // lines across the forehead: depth, number and distance
    frown: line(.35), eyes: line(.15), smile: line(.10),
    pits: some(.30), bumps: some(.35) // marks of old spots on the cheeks; razor bumps on the jaw
  };
  skin.young = 1 - old; // how much of the scan's own lines and folds is taken out
  skin.oil = .25 + dice(p, 61)() * .75; // how much the forehead, nose and cheekbones shine
  skin.scar = r() < .16 ? (([x, y, a, l]) => [(r() < .5 ? -1 : 1) * (x + r() * .02), y + (r() - .5) * .02, a + (r() - .5) * .5, l * (.7 + r() * .6)])(SCARS[Math.floor(r() * SCARS.length)]) : null;
  // The full scan supplies fine grain. Fill in softer scans without making
  // every cheek as rough as a weathered forehead.
  const k = skin.detail = detailFor(p.look?.head, skin.pores);
  skin.pores = .74 * skin.pores + (1 - .74 * skin.pores) * .38 * k;
  skin.uneven += (1 - skin.uneven) * .18 * k;
  skin.relief += (.99 - skin.relief) * .55 * k;
  skin.shine += (.86 - skin.shine) * .48;
  skin.pits *= 1 - .57 * skin.young;
  skin.bumps *= 1 - .46 * skin.young;
  skin.oil = .17 + skin.oil * .48;
  if (WOMEN) { skin.bumps = 0; skin.pores *= .78; skin.relief *= .8; }
  if (usesContour(p)) {
    skin.relief *= 1 - .23 * skin.young;
    skin.uneven *= 1 - .40 * skin.young;
    skin.pits *= 1 - .45 * skin.young;
  }
  return Object.assign(skin, likeness(p)?.skin);
}
// What is painted on the head's picture for one man: his beard, eyebrows, freckles and moles. PAINT_FRAG in shaders.js does it.
// A beard has four parts, each 0 to 1: moustache, chin with the sides of the mouth, a strap along the jaw, and the cheeks
const BEARDS = [[4, [0, 0, 0, 0]], [2.2, [1, 1, 1, 1], .02, .26], [1.4, [1, 1, 1, 1], .5, .95], [1.5, [1, 1, 0, 0], .4, 1], [.6, [1, 0, 0, 0], .4, .9], [.7, [.35, .25, 1, 0], .4, .95], [.6, [0, 1, 0, 0], .3, .9]]; // how usual, the parts, and how thick at least and at most
const FULL = new Set(['O5', 'a15', 'k15', 'k18']), ROUND_MOUTH = new Set(['D1', 'a17', 'w01', 'a21', 's01', 'p07', 'k31', 'k32', 'k13', 'k14', 'k16', 'k17']); // heads that come with a beard, and those with only a moustache and chin, which leaves the rest to grow
export const fullBeard = head => FULL.has(head);
export const bearded = head => FULL.has(head) || ROUND_MOUTH.has(head);
// Some whose head came with a goatee shave it off, and may then grow something else. The rest of ROUND_MOUTH have stubble too far up the cheeks for that.
const GOATEE = new Set(['D1', 'a17', 'w01', 'k14', 'k16', 'k17']);
export const shaves = p => GOATEE.has(p.look?.head) && dice(p, 83)() < .82 - .4 * age(p);
// whether his beard goes up to his ears
export const whiskers = p => FULL.has(p.look?.head) || paint(p).beard[2] + paint(p).beard[3] > 0;
export function paint(p, pale) {
  const fair = HEADS.light.includes(p.look.head) || HEADS.east.includes(p.look.head), /* on light skin a strap along the jaw looks like a line somebody drew round the face, and a thick moustache or goatee like one he has stuck on, so those are thinner */ old = age(p), r = dice(p, 41), more = dice(p, 67), { head, hair } = p.look, some = (k, lo) => { const a = r(), b = r(); return a < k ? lo + (1 - lo) * b : 0; }, kinds = FULL.has(head) ? BEARDS.slice(0, 1) : ROUND_MOUTH.has(head) && !shaves(p) ? [BEARDS[0], BEARDS[1], BEARDS[2], BEARDS[5]] : BEARDS;
  // young men shave more often, and fewer of them have a thick beard
  const usual = k => k[0] * (k === BEARDS[0] ? 1.5 - .7 * old : k === BEARDS[2] ? .4 + 1.2 * old : fair && k === BEARDS[5] ? .1 : fair && k === BEARDS[4] ? .3 : 1); let n = r() * kinds.reduce((t, k) => t + usual(k), 0); const [, parts, lo = 0, hi = 0] = kinds.find(k => (n -= usual(k)) < 0) || kinds[0];
  const marks = {
    seed: r() * 90, beard: parts, thick: (lo + (hi - lo) * r()) * (fair && !parts[2] ? .55 : 1), low: r(), // low: how far down the cheeks it stops
    color: !pale ? [.0085, .0062, .0048] : hair ? hair[2].map(v => v * .8) : [.030, .018, .011],
    brows: .70 + r() * .65, // 1 is as scanned, less is fainter
    arch: pale && hair ? [...hair[2].map(v => v * .62), 1] : [0, 0, 0, 0], // the colour of his eyebrows, and how much of it: a shade darker than his hair
    flush: pale ? r() * .8 : r() * .35, // red in the cheeks, nose and ears
    freckles: some(pale ? .28 : .10, .3) * (pale && hair ? clamp((hair[2][0] - .02) / .06, .15, 1) : 1),
    lips: more() * 2 - 1, // paler or darker than on the scan
    rings: more() ** 1.7 * (.25 + .75 * old), // darker skin under the eyes
    patchy: (.25 + more() * .75) * (.45 + .55 * old), // how unevenly the skin is coloured
    moles: Array.from({ length: Math.floor(r() ** 2 * 4) }, () => { const a = r() * 6.283, d = .55 + r() * .45; return [Math.cos(a) * d * .24, .40 + Math.sin(a) * d * .26, .0028 + r() * .0030]; })
  };
  marks.thick *= .67 + .33 * old;
  marks.brows = .40 + .69 * marks.brows;
  marks.rings *= .70;
  marks.lips *= .62;
  if (WOMEN) {
    marks.beard = [0, 0, 0, 0]; marks.thick = 0;
    // The scan already defines each arch. The strands supply the
    // remaining density without filling in the skin between them.
    marks.brows = .30 + .56 * marks.brows;
    marks.flush *= .55;
    if (marks.arch[3]) marks.arch[3] = .72;
    marks.rings *= .52;
  }
  Object.assign(marks, likeness(p)?.paint, refinement(p)?.paint);
  if (usesContour(p)) {
    marks.brows += .21;
    marks.patchy *= .60;
  }
  return marks;
}
// Skin can be as dark on two men and still look more golden, redder or cooler. What to multiply his tint by, so that it stays as bright.
export function undertone(p, pale) {
  const r = dice(p, 71), n = () => r() + r() - 1, gold = n() * (pale ? .060 : .085), red = n() * (pale ? .045 : .040), c = [1 + gold * .5 + red * .5, 1 - red * .6, 1 - gold - red * .2], l = c[0] * .3 + c[1] * .5 + c[2] * .2; return c.map(x => x / l);
}
// How much lighter to make skin that would come out darker than anybody's is. l: how light it is, 1 is white. The darkest skin there is sends back about a twentieth of the light; less than that looks like black plastic, because only the shine is left to see
export const deepest = l => Math.cbrt(1 + (.056 / Math.max(.004, l)) ** 3);
// Eyes: how usual, the colour of the iris, and of the ring round the pupil
const BROWN = [[2, [.026, .012, .007], [.040, .018, .009]], [4, [.050, .021, .009], [.075, .032, .012]], [2.4, [.085, .038, .014], [.125, .058, .019]], [.35, [.165, .082, .022], [.120, .050, .014]]];
const LIGHT = [[1.6, [.050, .021, .009], [.075, .032, .012]], [1.6, [.085, .038, .014], [.125, .058, .019]], [1.5, [.105, .078, .030], [.150, .070, .020]], [1.0, [.075, .105, .055], [.140, .085, .028]], [1.5, [.044, .076, .108], [.085, .098, .092]], [.9, [.080, .094, .100], [.100, .096, .072]]];
export function iris(p, light) {
  const eye = likeness(p)?.iris;
  if (eye) return eye;
  const r = dice(p, 73), kinds = light ? LIGHT : BROWN; let k = r() * kinds.reduce((t, l) => t + l[0], 0); const [, color, ring] = kinds.find(l => (k -= l[0]) < 0) || kinds[0], v = .82 + r() * .4;
  const fitted = usesContour(p);
  return {
    color: color.map(x => x * v * (fitted ? .78 : 1)), ring: ring.map(x => x * v),
    size: (fitted ? 1.008 : WOMEN ? .978 : .95) + r() * .07,
    pupil: (fitted ? .433 : .34) + r() * .08,
    red: .06 + r() ** 2 * .58, seed: r() * 40, inset: .10 + .12 * r()
  };
}
