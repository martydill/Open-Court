// The bones and flesh of one man's face. The heads in the game were scanned from a few dozen people, so without this men who share a head would share a face.
// First he is given the eyes, nose and mouth of three others (render/skinpress.js puts the same features on his picture), and a share of two more men's jaw and brow. Then his proportions are moved a little. Worked out from his name, so it is always the same for the same man. look.who: the name he had before the user gave him another.
import { clamp, sm } from '../math.js';
import { HEADS } from '../game/league.js';
import { bearded, shaves } from './complexion.js';
const well = (d, r) => Math.exp(-(d / r) * (d / r)), at = (x, y, z, [a, b, c], [p, q, r]) => well(x - a, p) * well(y - b, q) * well(z - c, r); // how near a place is to the middle of something, 1 to 0
// Who can lend a feature: the scans themselves, not the faces scripts/heads.py made out of them, and only to somebody of about the same colouring. A mouth can't be lent by a man with a beard, or to one.
const SCANS = l => l.filter(h => !/^k\d/.test(h)), DARK = SCANS([...new Set([...HEADS.deep, ...HEADS.brown])]);
const EYE = [.0326, 1.8716];
// How far each part of the face reaches: m is the distance from the middle line, y the height and z how far forward, in metres on the shared head at rest. Each eye counts as one with its lids, or they would part.
export const PARTS = {
  eyes: (m, y, z) => sm(1.45, .85, Math.hypot((m - EYE[0]) / .027, (y - EYE[1]) / .022)) * sm(.05, .075, z),
  nose: (m, y, z) => sm(1.35, .60, Math.hypot(m / .026, (y - 1.843) / .030)) * sm(.085, .115, z),
  mouth: (m, y, z) => sm(1.40, .70, Math.hypot(m / .042, (y - 1.803) / .021)) * sm(.055, .09, z),
  jaw: (m, y, z) => sm(1.835, 1.800, y) * sm(-.03, .02, z) * sm(.70, 1.40, Math.hypot(m / .042, (y - 1.803) / .021)),
  brow: (m, y, z) => sm(1.886, 1.900, y) * sm(1.955, 1.925, y) * sm(.02, .06, z)
};
// The neck stays as it is: the body joins it there, and it is the same for everybody.
const free = (y, z) => { const low = 1.730 + .045 * sm(.075, .020, z); return sm(low, low + .040, y); };
export function bones(p) {
  let s = 53; for (const c of (p.look?.who || [p.first, p.name]).join(' ')) s = (s * 31 + c.charCodeAt(0)) % 2147483647; const r = () => (s = s * 48271 % 2147483647) / 2147483647, n = k => k * clamp((r() + r() - 1) * 1.25, -1, 1); r(); r();
  const head = p.look?.head, kin = (HEADS.light.includes(head) ? SCANS(HEADS.light) : HEADS.east.includes(head) ? HEADS.east : DARK).filter(h => h !== head), from = {};
  for (const k in PARTS) { const own = k === 'mouth' && bearded(head) && !shaves(p), l = k === 'mouth' ? kin.filter(h => !bearded(h)) : kin, who = l[Math.floor(r() * l.length)], share = r(); from[k] = [own ? null : who, own ? 0 : k === 'jaw' || k === 'brow' ? .25 + .50 * share : .75 + .25 * share]; }
  const fat = clamp(((p.look?.b?.fat || 0) + .1) * 1.2, -.6, 1); // the face goes with the body
  return {
    from, // whose part he has, and how much of it
    // in metres, at the place where each counts most, unless it says share
    long: n(.028), broad: n(.030), // the face below the eyes and the whole face, as a share
    jaw: n(.0040), angle: n(.0032), chin: { down: n(.0034), out: n(.0036), wide: n(.0026), cleft: r() < .16 ? .0005 + r() * .0009 : 0 },
    cheek: { bone: n(.0030), up: n(.0025), full: n(.0026) + .0022 * fat }, under: .0014 * Math.max(0, fat),
    brow: { out: n(.0028), up: n(.0016), slope: n(.0036), temple: n(.0024) },
    nose: { wide: n(.18), root: n(.14), out: n(.0034), down: n(.0026), hump: n(.0022), up: n(.0016), bent: n(.0012) }, // wide, root: shares, at the nostrils and between the eyes
    eyes: { apart: n(.0013), deep: n(.0014), slant: n(.035) }, // slant: how much higher the outer corner is for each metre out
    ears: { out: n(.0050), size: n(.11), up: n(.0025) },
    odd: { chin: n(.0014), jaw: n(.0013), eye: n(.0006), ear: n(.0014) } // nobody's two halves are quite alike
  };
}
// Add it to d, the difference between his head and the shared one at the points `at_` of the mesh P. shape(id): that difference for one of the scans, or nothing for the shared head itself
export function mould(d, at_, P, b, shape) {
  const n = at_.length, own = d.slice();
  for (const k in PARTS) {
    const [who, share] = b.from[k]; if (!share) continue; const D = shape(who), reach = PARTS[k], w = new Float32Array(n); let sum = 0; const mean = [0, 0, 0];
    for (let i = 0; i < n; i++) { const v = at_[i] * 3, y = P[v + 1], z = P[v + 2]; w[i] = y < 1.72 ? 0 : reach(Math.abs(P[v]), y, z) * free(y, z); if (!w[i]) continue; sum += w[i]; for (let q = 1; q < 3; q++) mean[q] += ((D ? D[i * 3 + q] : 0) - own[i * 3 + q]) * w[i]; }
    // most of what sets two heads apart is where a part sits, because one head is longer than the other. Only some of that is wanted, or the parts wouldn't fit together.
    for (let q = 1; q < 3; q++) mean[q] *= .65 / Math.max(1e-6, sum); for (let i = 0; i < n; i++) if (w[i]) for (let q = 0; q < 3; q++) d[i * 3 + q] += ((D ? D[i * 3 + q] : 0) - own[i * 3 + q] - mean[q]) * share * w[i];
  }
  const { chin, cheek, brow, nose, eyes, ears, odd } = b;
  for (let i = 0; i < n; i++) {
    const o = i * 3, v = at_[i] * 3, x = P[v], y = P[v + 1], z = P[v + 2]; if (y < 1.72) continue; const g = free(y, z); if (!g) continue; const m = Math.abs(x), s = Math.sign(x), front = sm(-.01, .05, z), eye = PARTS.eyes(m, y, z); let a = 0, h = 0, f = 0; // a: outwards, h: up, f: forward
    a += x * b.broad * front * sm(1.96, 1.90, y); h += (y - 1.872) * b.long * sm(1.880, 1.862, y) * front;
    const low = sm(1.835, 1.795, y); a += s * sm(.018, .050, m) * low * (b.jaw * sm(-.02, .03, z) + b.angle * at(m, y, z, [.066, 1.795, .035], [.03, .022, .035])); a += (odd.jaw * sm(.02, .05, m) + odd.chin * well(m, .035)) * low * front;
    { const k = at(m, y, z, [0, 1.765, .115], [.026, .022, .040]); h -= chin.down * k; f += chin.out * k; a += s * chin.wide * at(m, y, z, [.022, 1.768, .105], [.014, .018, .035]); f -= chin.cleft * at(m, y, z, [0, 1.770, .125], [.0035, .008, .03]); f -= b.under * -.5 * k; h -= b.under * 1.6 * at(m, y, z, [.022, 1.752, .070], [.035, .016, .035]); }
    { const k = at(m, y, z, [.060, 1.853, .078], [.018, .013, .030]) * (1 - eye), c = at(m, y, z, [.052, 1.822, .080], [.020, .017, .032]) * (1 - PARTS.mouth(m, y, z)); a += s * (cheek.bone * k * .8 + cheek.full * c * .8); f += cheek.bone * k * .55 + cheek.full * c * .5; h += cheek.up * k; }
    { const k = at(m, y, z, [.030, 1.893, .118], [.026, .008, .04]) * (1 - eye * .7); f += brow.out * k; h += brow.up * k; f += brow.slope * sm(1.905, 1.945, y) * sm(1.985, 1.955, y) * sm(.02, .08, z); a -= s * brow.temple * at(m, y, z, [.066, 1.905, .060], [.018, .020, .030]); }
    { // the nose: its tip and wings, its bridge, and its root between the eyes
      const tip = at(m, y, z, [0, 1.835, .145], [.020, .013, .040]), ridge = at(m, y, z, [0, 1.855, .135], [.010, .012, .03]), root = at(m, y, z, [0, 1.872, .125], [.011, .012, .03]); a += x * (nose.wide * tip * 1.15 + nose.root * Math.max(ridge * .8, root)); f += nose.out * tip + nose.hump * ridge + nose.out * .35 * root; h += -nose.down * tip + nose.up * tip * sm(.004, .012, m); a += nose.bent * Math.max(tip, ridge * .8);
    }
    a += s * eyes.apart * eye; f -= eyes.deep * eye; h += (eyes.slant * (m - EYE[0]) + odd.eye * s) * eye;
    { const e = sm(.0725, .0800, m) * sm(1.812, 1.826, y) * sm(1.918, 1.905, y) * sm(-.045, -.030, z) * sm(.034, .022, z); if (e) { const back = sm(.018, -.018, z); a += s * (ears.out + odd.ear * s) * e * (.25 + .75 * back); h += ((y - 1.862) * ears.size + ears.up) * e; f += (z - .012) * ears.size * e; } }
    d[o] += a * g; d[o + 1] += h * g; d[o + 2] += f * g;
  } return d;
}
// Whose eyes with their brows, nose and mouth he has, as ids of heads. null: his own
export const kin = p => { const { from } = bones(p); return [from.eyes[0], from.nose[0], from.mouth[0]]; };
