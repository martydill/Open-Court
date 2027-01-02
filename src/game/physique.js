import { WOMEN } from '../mode.js';
// How big each man is and why: a weight and a share of body fat for his height, and the body that adds up to them.
// Everything the skeleton and the skin need follows from height, weight and fat, so nobody looks heavier or stronger than he is listed.
import { clamp } from '../math.js';
const LB = 2.20462, DENSITY = .985; // kilograms in a litre of body
export const inches = s => s * 78.8 - 1, metres = s => inches(s) * .0254;
// Litres in each part of the model at scale 1 with every girth at 1, both sides together. By itself that is a lean, very strong man of 6'6" and 225 lb.
const LITRES = { head: 6, neck: 1.2, chest: 24, waist: 15.5, hips: 13.5, arm: 6.7, fore: 3, hand: 1, thigh: 22.5, calf: 7.8, foot: 2.4 };
// Litres added by one unit of the shapes in characters/flesh.js; the ones left out move flesh from one place to another
const SHAPE = { mus: 6.5, fat: 5.5, taper: 2, top: -.6, barrel: 2.5, seat: 2.2 };
const LEAN0 = 23.7, FAT0 = 2.35; // the model's own lean and fat mass in kilograms per square metre of height

/* Body types. lean: lean mass against the average for the position, in kg per square metre; fat: share of body weight; odds: how common at PG, SG, SF, PF, C */
export const TYPES = {
  Slight: { lean: -1.9, fat: .072, odds: [3, 3, 2, 1, 1.5] },
  Lean: { lean: -.9, fat: .085, odds: [4, 4, 3, 2, 1.5] },
  Athletic: { lean: 0, fat: .095, odds: [3, 3, 4, 3, 2] },
  Strong: { lean: 1.3, fat: .10, odds: [1, 1, 2, 3, 2.5] },
  Stocky: { lean: .3, fat: .155, odds: [1, .6, .6, 1.2, 1.5] },
  Heavy: { lean: 1.5, fat: .175, odds: [0, 0, .2, 1, 2] }
};
// Women have a lower lean mass index at the same position.
if (WOMEN) for (const t of Object.values(TYPES)) t.fat += .09;
// A high vertical can make up a small reach deficit. Round away the
// precision lost in scale(), so a listed 6′6″ clears the 78-inch mark.
export function canRise(p) {
  const tall = Math.round(inches(p.s) * 100) / 100;
  return tall >= 75.5 && p.a.jmp >= 80 && tall + (p.a.jmp - 80) * .17 >= 78;
}
const LEAN = WOMEN ? [18.65, 18.55, 18.45, 18.5, 18.6] : [21.0, 21.2, 21.4, 21.8, 21.9];
const LIKELY = { Bruiser: { Slight: 0, Lean: .3, Strong: 2, Heavy: 2 }, 'Post anchor': { Slight: 0, Lean: .3, Strong: 1.6, Heavy: 2.4, Stocky: 1.5 }, 'High flyer': { Lean: 1.6, Stocky: 0, Heavy: 0 }, Slasher: { Stocky: .2 }, Sharpshooter: { Slight: 1.5 }, Pest: { Slight: 1.3, Heavy: 0 } };

// Picks a type for a generated player from his own dice, so rosters stay as they were, and gives him a weight to go with it.
export function measure(p) {
  let z = 23; for (const c of p.name + p.key) z = (z * 41 + c.charCodeAt(0)) % 2147483647; const r = () => (z = z * 48271 % 2147483647) / 2147483647, n = () => (r() + r() + r() - 1.5) / 1.5; r(); r();
  const like = LIKELY[p.arch] || {}, odds = Object.entries(TYPES).map(([k, t]) => [k, t.odds[p.pos] * (like[k] ?? 1)]); let u = r() * odds.reduce((a, o) => a + o[1], 0), type = 'Athletic'; for (const [k, w] of odds) { if (u < w) { type = k; break; } u -= w; }
  const t = TYPES[type], fat = clamp(t.fat + n() * .02, .055, WOMEN ? .29 : .21), lean = LEAN[p.pos] + t.lean + n() * .7, h = metres(p.s); return { type, fat: +fat.toFixed(3), frame: +clamp(n() * 1.8, -1, 1).toFixed(2), lb: Math.round(lean / (1 - fat) * h * h * LB) };
}
// The weight that goes with a body type at his height and position, and the least and most a man of that height can weigh and still look like a man
export const typical = (p, type) => { const t = TYPES[type]; return Math.round((LEAN[p.pos] + t.lean) / (1 - t.fat) * metres(p.s) ** 2 * LB); };
export const heft = s => (WOMEN ? [18.5, 30] : [20, 31]).map(q => Math.round(q * metres(s) ** 2 * LB));
export const scale = tall => +((tall + 1) / 78.8).toFixed(4); // the other way round from inches()
// Lean and fat mass in kilograms per square metre of height
export const mass = (s, { lb, fat }) => { const q = lb / LB / metres(s) ** 2; return { lean: q * (1 - fat), fat: q * fat }; };
// What a body weighs, in pounds, from the size of its parts
export function weigh(s, b) {
  const L = LITRES, v = L.head * b.hd ** 3 + L.neck * b.nk ** 2 + L.chest * b.ch * b.cz + L.waist * b.wa * b.wz + L.hips * b.hp ** 2 + (L.arm * b.ar ** 2 + L.fore * b.fa ** 2 + L.hand) * b.arm + (L.thigh * b.th ** 2 + L.calf * b.ca ** 2 + L.foot) * b.leg + Object.entries(SHAPE).reduce((a, [k, l]) => a + l * (b[k] || 0), 0);
  return v * s ** 3 * DENSITY * LB;
}
const THIN = .765; // no thighs get thinner than about this for the sake of the rest: a very tall, slight man has less muscle to show instead
const SLIM = { ar: .805, fa: .845 }; // and no arms thinner than this, which are those of the thinnest professionals: he has a little less muscle to show for that too
const RELIEF = .60; // how much more the muscles stand out than on the model, on a man with as much of them. Anybody who plays for a living is defined, and the model's own are flat
const ARMS = .10, MIDDLING = -.66; // how much thicker the arms and neck are on a man with more muscle than most, for each unit of m in physique(), and the m of an ordinary player
// Makes a body weigh what it should by the limbs and neck alone, half as much by those not in `most`, where it would show
function trim(B, s, lb, most = /th|ca/) { for (let i = 0; i < 12; i++) { const k = 1 + (lb / weigh(s, B) - 1) * 1.4; for (const n in TOP) B[n] *= most.test(n) ? k : Math.sqrt(k); } }
function spare(B, s, lb, most) { if (B.th < THIN) { B.mus -= (THIN - B.th) * 5; trim(B, s, lb, most); } }
/* The body for a height, weight and fat. b: limb lengths, head size and personal quirks to start from.
   Girths: th, ca thigh and calf, ar, fa upper arm and forearm, ch, cz chest width and depth, wa, wz waist width and depth, hp hips, nk neck. sh: shoulder breadth.
   mus: how far the muscles stand out, fat: how soft the middle is, cut: how clearly the muscles show through the skin. */
export function physique(s, w, b) {
  const q = mass(s, w), m = (q.lean - (WOMEN ? 21 : LEAN0)) / 3.5, f = (q.fat - (WOMEN ? 4.4 : FAT0)) / 3, fr = w.frame, g = (muscle, fat, frame = 0) => 1 + muscle * m + fat * f + frame * fr, o = k => b[k] || 0;
  const G = { th: g(.10, .05) + o('th'), ca: g(.09, .02) + o('ca'), ar: g(.05, .01) + .035 + o('ar'), fa: g(.035, .01) + .03 + o('fa'), ch: g(.07, .035, .025) + o('ch'), cz: g(.07, .06) + o('cz'), wa: g(.075, .045, -.01) - .04 + o('wa'), wz: g(.06, .11) - .02 + o('wa'), hp: g(.08, .06, -.012), nk: g(.12, .06) + o('nk') };
  const B = { leg: b.leg, arm: b.arm, hd: b.hd, sh: g(.03, 0, .035) + o('sh'), mus: clamp(-.10 + .6 * m, -.85, .4), fat: clamp(f, -.4, 1.7), cut: clamp(1.20 + .45 * m - 4.5 * (w.fat - .09), .25, 1.3), ...G };
  if (WOMEN) {
    // Redistribute volume before solving for the listed weight. The jersey,
    // collision envelope and skeleton all use these same girths.
    B.sh *= .915; B.ch *= .924; B.cz *= 1.04; B.wa *= .955; B.wz *= .95;
    B.hp *= 1.045; B.ar *= .90; B.fa *= .94; B.nk *= .89; B.th *= 1.045;
  }
  // the rest of the weight goes on, or comes off, all over, but less at the limbs, where it would show as muscle
  for (let i = 0; i < 12; i++) { const k = 1 + (w.lb / weigh(s, B) - 1) * .55; for (const n in G) B[n] *= /ar|fa|ca|nk/.test(n) ? Math.sqrt(k) : k; }
  // how far his muscles stand out is settled last. What that adds comes off the arms, legs and neck again, most of it at the thighs, under his shorts, and enough at the arms that they are better shaped but hardly thicker: the skeleton follows the chest, shoulders and hips, and a game must play out the same
  const solid = clamp(RELIEF + .6 * m, -.25, .6), more = solid - B.mus; B.mus = solid - 4 * clamp(w.fat - .12, 0, .1); B.ar -= .05 * more; B.fa -= .05 * more;
  // and a slight man shows it at the arms and neck first, as a strong one does
  const thick = clamp(ARMS * (m - MIDDLING), -.035, .02); B.ar *= 1 + thick; B.fa *= 1 + (thick > 0 ? .2 : .6) * thick; B.nk *= 1 + .8 * thick;
  // The base arms are already well developed. Let the larger girths
  // grow more slowly and put the remaining mass mostly in the thighs.
  B.ar -= .75 * Math.max(0, B.ar - (WOMEN ? .84 : .92));
  B.fa -= .40 * Math.max(0, B.fa - (WOMEN ? .865 : .91));
  trim(B, s, w.lb, /th/); spare(B, s, w.lb, /th/); for (const n in B) B[n] = +B[n].toFixed(3); return B;
}
/* The way a man happens to be made, whatever he weighs: slope, taper, calf, top, barrel and seat, each from -1 to 1 (see SHAPES in characters/flesh.js).
   A trunk is never much wider at the waist than the model's own, or it hangs like a skirt: most men taper a little.
   They have their own dice, thrown from his name, so rosters stay as they were. Shoulders squarer than -.6 would lift the straps of his shirt. */
export function frame(who) {
  let z = 31; for (const c of who) z = (z * 43 + c.charCodeAt(0)) % 2147483647; const r = () => (z = z * 48271 % 2147483647) / 2147483647; r(); r();
  const dial = (low = 1) => { const u = r() * 2 - 1, v = Math.abs(u) ** .6; return u < 0 ? -v * low : v; }, r2 = x => Math.round(x * 100) / 100 + 0; // few men are average in everything; + 0 because -0 can't be saved
  return { slope: r2(dial(.6)), taper: r2(.4 + .6 * dial()), calf: r2(dial()), top: r2(dial()), barrel: r2(dial()), seat: r2(dial()) };
}
// A body from physique() with a frame's shapes added, at the same weight. Only the limbs and neck make up the difference:
// the skeleton follows the chest, shoulders and hips, and a game must play out the same.
const TOP = { ar: .034, fa: .010, nk: .08, th: -.10, ca: -.115 }; // how much thicker a full unit of top makes each; what gets thinner does so by less
export function figure(b, f, s, lb) {
  const B = { ...b, ...f }; for (const n in TOP) { const d = TOP[n] * f.top; B[n] *= 1 + (d < 0 ? .5 * d : d); }
  trim(B, s, lb); spare(B, s, lb, /th/); for (const [n, l] of [['ar', LITRES.arm], ['fa', LITRES.fore]]) if (B[n] < SLIM[n]) { B.mus -= l * B.arm * (SLIM[n] ** 2 - B[n] ** 2) / SHAPE.mus; B[n] = SLIM[n]; } B.mus = +B.mus.toFixed(3);
  for (const n in TOP) B[n] = +B[n].toFixed(3); return B;
}
// A new body for a man in a league saved when bodies were worked out differently, from what doesn't change: his bones, height, weight and name.
// Raise BODIES when they are again. Nobody's arms are longer than LONGEST.
export const BODIES = 7, LONGEST = .995;
export function remake(p) { const { b, w = measure(p) } = p.look; return figure(physique(p.s, w, { leg: b.leg, arm: Math.min(b.arm, LONGEST), hd: b.hd }), frame((p.look.who || [p.first, p.name]).join('')), p.s, w.lb); }
