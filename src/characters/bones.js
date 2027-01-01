import { WOMEN } from '../mode.js';
// The bones and flesh of one man's face. The heads in the game were scanned from a few dozen people, so without this men who share a head would share a face.
// First his whole head goes some of the way towards somebody else's. Not feature by feature: eyes, a nose and a mouth of three different men never make a face anybody would believe, and don't suit the picture of a fourth. Then his proportions are moved a little; skull.js does the rest, once this is done. Worked out from his name, so it is always the same for the same man. look.who: the name he had before the user gave him another.
import { clamp, sm } from '../math.js';
import { HEADS } from '../game/league.js';
import { age, bearded, shaves } from './complexion.js';
import { EYE, free, proportions } from './skull.js';
import { likeness, refinement, usesContour } from './likeness.js';
import { features, fitFeatures } from './anatomy.js';
const well = (d, r) => Math.exp(-(d / r) * (d / r)), at = (x, y, z, [a, b, c], [p, q, r]) => well(x - a, p) * well(y - b, q) * well(z - c, r); // how near a place is to the middle of something, 1 to 0
// Whom he can take after: the scans themselves, not the faces scripts/heads.py made out of them, and only of about the same colouring. A man who has shaved off the goatee in his picture also needs a mouth, from somebody without a beard.
const SCANS = l => l.filter(h => !/^k\d/.test(h)), DARK = SCANS([...new Set([...HEADS.deep, ...HEADS.brown])]);
// How far parts of the face reach: m is the distance from the middle line, y the height and z how far forward, in metres on the shared head at rest. Each eye counts as one with its lids, or they would part.
export const PARTS = {
  eyes: (m, y, z) => sm(1.45, .85, Math.hypot((m - EYE[0]) / .027, (y - EYE[1]) / .022)) * sm(.05, .075, z),
  mouth: (m, y, z) => sm(1.40, .70, Math.hypot(m / .042, (y - 1.803) / .021)) * sm(.055, .09, z)
};
// whether two heads are of about the same coloring, so that a face between the two is one that somebody could have
export const alike = (a, b) => ['light', 'east'].every(k => HEADS[k].includes(a) === HEADS[k].includes(b));
export function bones(p) {
  let s = 53; for (const c of (p.look?.who || [p.first, p.name]).join(' ')) s = (s * 31 + c.charCodeAt(0)) % 2147483647; const r = () => (s = s * 48271 % 2147483647) / 2147483647, n = k => k * clamp((r() + r() - 1) * 1.25, -1, 1); r(); r();
  const head = p.look?.head, kin = (HEADS.light.includes(head) ? SCANS(HEADS.light) : HEADS.east.includes(head) ? HEADS.east : DARK).filter(h => h !== head), from = {}, roll = () => [r(), r()];
  { const [whom, much] = roll(); roll(); const [lip, all] = roll(), l = kin.filter(h => !bearded(h)); roll(); roll(); from.whole = [kin[Math.floor(whom * kin.length)], .08 + .20 * much]; from.mouth = shaves(p) ? [l[Math.floor(lip * l.length)], .75 + .25 * all] : [null, 0]; }
  const fat = clamp(((p.look?.b?.fat || 0) + .1) * 1.2, -.6, 1); // the face goes with the body
  const young = 1 - age(p); // a young man's cheeks are fuller, his jaw and chin lighter, his brow flatter and his nose shorter
  const face = {
    from, // whom he takes after, and how much
    // in metres, at the place where each counts most, unless it says share
    jaw: n(.0050) - .0010 * young, angle: n(.0052) - .0008 * young, chin: { down: n(.0044) - .0026 * young, out: n(.0056), wide: n(.0042), cleft: r() < .16 ? .0005 + r() * .0009 : 0 },
    cheek: { bone: n(.0046), up: n(.0025), full: Math.min(.0036, n(.0040) + .0024 * fat) + .0016 * young }, under: .0014 * Math.max(0, fat),
    brow: { out: n(.0036) - .0016 * young, up: n(.0016), slope: n(.0050), temple: n(.0032) },
    nose: { slim: HEADS.light.includes(head) ? .09 : 0, wide: n(.15), root: n(.14), out: n(.0034), down: n(.0026) - .0012 * young, hump: n(.0022) - .0006 * young, up: n(.0016), bent: n(.0012) }, // wide, root: shares, at the nostrils and between the eyes
    eyes: { apart: n(.0013), deep: n(.0014), slant: n(.035) }, // slant: how much higher the outer corner is for each metre out
    ears: { out: n(.0050), size: n(.11), up: n(.0025) },
    odd: { chin: n(.0014), jaw: n(.0013), eye: n(.0006), ear: n(.0014) } // nobody's two halves are quite alike
  };
  // Restore the planes lost when these scans are blended with another head.
  // Move the eye and its lids together, leaving their fit intact.
  if (head === 'O2') {
    face.cheek.full = .64 * face.cheek.full - .0013;
    face.cheek.bone *= .56;
    face.brow.out += .0016;
    face.jaw -= .0012;
  } else if (head === 'O3') {
    face.brow.out += .0025;
    face.eyes.deep += .0008;
    face.cheek.bone += .0017;
    face.chin.out += .0014;
  } else if (head && head !== 'hero') {
    // On a fuller face, retain the transition from cheekbone to jaw.
    // Keep a shallow brow from flattening the socket when seen from the front.
    const full = sm(.0005, .005, face.cheek.full);
    const flat = sm(.002, -.003, face.brow.out);
    face.cheek.full -= .0016 * full;
    face.cheek.bone += .0012 * sm(.002, -.004, face.cheek.bone);
    face.brow.out += .0018 * flat;
    face.eyes.deep += .00065 * flat;
    face.chin.out += .0011 * sm(.001, -.004, face.chin.out);
  }
  // Link the chin and the corner of the jaw to the width of the lower
  // face relative to the cheekbones. Retain variation within each shape.
  const frame = proportions(p);
  const square = sm(-.055, .055, frame.jaw - frame.cheek);
  face.chin.wide = .70 * face.chin.wide + .0034 * (square - .5);
  face.contour = {
    taper: .0046 - .0035 * square,
    angle: .0017 * (square - .35),
    hollow: .0027 * clamp(.85 - .65 * fat - 65 * face.cheek.full, .22, 1.15)
  };
  // Soft tissue covers more of the orbital rim and cheek on a fuller
  // face. Keep this separate from the width and length of the skull.
  face.relief = clamp(.91 - .32 * fat - 46 * face.cheek.full, .48, 1.18);
  if (WOMEN) face.relief *= .53;
  const portrait = likeness(p);
  if (portrait) {
    face.relief *= .52;
    face.from.whole[1] = portrait.share;
    Object.assign(face, portrait.bones);
  } else {
    // Keep the planes of the original scan. Link nearby features to the
    // proportions of this skull, retaining the small unevenness of each.
    face.from.whole[1] = .08 + .35 * (face.from.whole[1] - .08);
    const long = clamp(frame.low / .08, -1, 1);
    const high = clamp((frame.cheek - frame.cran) / .04, -1, 1);
    const { chin, cheek, brow, eyes, nose } = face;
    face.angle = .76 * face.angle + .0029 * square;
    chin.down = .76 * chin.down + .0013 + .0009 * long;
    chin.out = .76 * chin.out + .0016 + .0008 * square;
    cheek.up = .76 * cheek.up + .0008 * high + .0009 * young;
    cheek.bone = .72 * cheek.bone + .0013 + .0008 * high;
    cheek.full = .80 * cheek.full + .00065 * (young - long);
    face.contour.hollow *= 1 - .32 * young;
    // Match the orbit to the ridge above it and carry its slope into
    // the bridge of the nose. Keep the eye and both lids together.
    brow.out = .75 * brow.out + .0016;
    eyes.deep = .76 * eyes.deep + .18 * brow.out;
    eyes.slant = .86 * eyes.slant + 2.8 * cheek.up;
    nose.out = .84 * nose.out + .0012 + .27 * brow.out;
    nose.down = .80 * nose.down + .0011 + .0007 * long;
    nose.hump = .76 * nose.hump + .20 * nose.out;

    // A broad jaw can have a short chin or project well past the cheeks.
    // Carry its depth around the jawline, fading out before the lips.
    const signed = () => r() * 2 - 1, reach = signed(), width = 2 * square - 1;
    face.contour.depth = .0038 * reach + .0009 * width;
    face.contour.taper += .0017 * signed();
    chin.out += .0024 * reach;
    chin.wide += .0017 * width + n(.0015);
    chin.down += .0014 * long;
    face.angle += .0013 * width;

    // Vary the height and projection of the cheek below the eye, then
    // the tilt of each brow. The two sides have a small natural offset.
    cheek.out = .0034 * signed() + .35 * cheek.bone;
    cheek.up += .0025 * signed();
    brow.arch = .0026 * signed();
    brow.out += .25 * cheek.out + n(.0014);
    face.odd.cheek = n(.0013);
    face.odd.brow = n(.0010);

    // Separate the breadth across the nostrils from the tip and the
    // curvature of the bridge. An upturned tip lifts less at the wings.
    nose.flare = .011 * nose.wide + .0017 * signed();
    nose.round = .16 * signed();
    nose.turn = .0026 * signed();
    nose.hump += .0019 * signed();
    nose.out += .0015 * signed();
    nose.bent *= 1.55;
    face.ears.tilt = .0045 * signed();
    face.ears.lobe = .0036 * signed();
  }
  if (WOMEN) {
    // Keep the individual proportions of each scan, with a gentler
    // transition from the cheekbone to the narrower lower face.
    face.jaw = face.jaw * .50 - .0028;
    face.angle = .50 * face.angle - .0006;
    face.chin.wide = .86 * face.chin.wide + .0014;
    face.chin.down = .74 * face.chin.down + .0007;
    face.chin.out = .60 * face.chin.out - .0036;
    face.contour.taper *= .45;
    // Round the transition below the cheekbone. Spare the lip corners
    // and let the fullness fall off towards the ear.
    face.contour.hollow = .50 * face.contour.hollow - .0014;
    face.contour.depth *= .58;
    face.cheek.up *= .78;
    face.cheek.bone *= .51;
    face.cheek.full = .91 * face.cheek.full + .0022;
    face.cheek.out = .75 * face.cheek.out - .0014;
    face.brow.out = .66 * face.brow.out - .0032;
    face.brow.temple *= .48;
    face.brow.up += .0033;
    face.brow.arch = 1.2 * face.brow.arch + .0026;
    face.brow.slope += .002;
    face.nose.out = .94 * face.nose.out - .0024;
    face.nose.hump -= .0009;
    face.nose.down = .88 * face.nose.down - .0002;
    // Let the base width vary independently of the tip and bridge.
    face.nose.slim = .039 + .069 * (2 * r() - 1);
    face.nose.flare *= 1.14;
    face.nose.turn = .89 * face.nose.turn - .0006;
    // Place both lids with the globe. Spread the difference between
    // the inner and outer corners across the entire orbital region.
    face.eyes.deep = 1.28 * face.eyes.deep - .00045;
    face.eyes.apart = 1.58 * face.eyes.apart - .0013;
    face.eyes.slant = 1.42 * face.eyes.slant + .012;
    face.eyes.fold = .00087 + .00066 * (2 * r() - 1);
    face.eyes.corner = .00028 + .00155 * (2 * r() - 1);
    face.eyes.roll = .00105 + .00075 * (2 * r() - 1);
    // The front edge of the lobe shares a narrow strip with the jaw.
    // A large vertical offset here can turn those triangles inside out.
    face.ears.lobe *= .54;
    face.ears.size *= .64;
    face.ears.up *= .62;

    // A shallow orbit and recessed brow together put both lids on
    // the front plane of the face. Share the correction between the
    // socket and brow, leaving a deep-set eye in place.
    const { eyes, brow, cheek } = face;
    const socket = eyes.deep + .45 * (brow.out + .0016);
    // Keep the socket depths in order. Easing both terms with the
    // same curve would push a shallow eye behind a deeper neighbour.
    eyes.deep += .54 * Math.max(0, .00125 - socket);
    brow.out += .0013 * sm(.00125, -.0025, socket);
    brow.arch += .53 * Math.max(0, .0034 - brow.arch);
    eyes.corner += .72 * Math.max(0, .00064 - eyes.corner);
    eyes.fold += .52 * Math.max(0, .0012 - eyes.fold);
    // Keep the high point of the cheek distinct from the pad beside
    // the mouth. A full lower cheek needs less forward projection.
    const full = sm(.002, .005, cheek.full);
    cheek.full -= .00145 * full;
    cheek.up += .0013 * full;
    face.contour.hollow += .0014 * full;
  }
  const edit = refinement(p);
  if (usesContour(p)) {
    face.features = features(r, edit?.features);
    // Carry the fullness of the cheek up to the lower lid. A second
    // hollow beneath the eye made even the fullest scans look gaunt.
    face.contour.hollow -= .0015 * young;
    face.relief *= 1 - .52 * young;
    face.eyes.deep -= .0011 * young;
    face.brow.out -= .0011 * young;
    face.cheek.pad = .0021 * young;
    face.chin.wide += .0017 * sm(.001, -.002, face.chin.wide);
    face.chin.down -= .0013 * young;
  }
  const edits = edit?.bones;
  if (edits) for (const [part, values] of Object.entries(edits)) Object.assign(face[part], values);
  return face;
}
// Add it to d, the difference between his head and the shared one at the points `at_` of the mesh P. shape(id): that difference for one of the scans, or nothing for the shared head itself
export function mould(d, at_, P, b, shape, headEnd = Infinity) {
  const n = at_.length;
  { const [who, share] = b.from.whole, D = shape(who); for (let i = 0; i < n; i++) { const v = at_[i] * 3, k = P[v + 1] < 1.72 ? 0 : share * free(P[v + 1], P[v + 2]); if (k) for (let q = 0; q < 3; q++) d[i * 3 + q] += ((D ? D[i * 3 + q] : 0) - d[i * 3 + q]) * k; } }
  const [who, share] = b.from.mouth; if (share) {
    const own = d.slice(), D = shape(who), reach = PARTS.mouth, w = new Float32Array(n); let sum = 0; const mean = [0, 0, 0];
    for (let i = 0; i < n; i++) { const v = at_[i] * 3, y = P[v + 1], z = P[v + 2]; w[i] = y < 1.72 ? 0 : reach(Math.abs(P[v]), y, z) * free(y, z); if (!w[i]) continue; sum += w[i]; for (let q = 1; q < 3; q++) mean[q] += ((D ? D[i * 3 + q] : 0) - own[i * 3 + q]) * w[i]; }
    // most of what sets two heads apart is where a part sits, because one head is longer than the other. Only some of that is wanted, or the parts wouldn't fit together.
    for (let q = 1; q < 3; q++) mean[q] *= .65 / Math.max(1e-6, sum); for (let i = 0; i < n; i++) if (w[i]) for (let q = 0; q < 3; q++) d[i * 3 + q] += ((D ? D[i * 3 + q] : 0) - own[i * 3 + q] - mean[q]) * share * w[i];
  }
  const { chin, cheek, brow, nose, eyes, ears, odd, contour } = b;
  // Measure the blended profile before moving the chin. A borrowed mouth
  // can sit much farther forward than the one on the original scan.
  let lip = 0, point = 0;
  for (let i = 0; i < n; i++) {
    const v = at_[i] * 3, y = P[v + 1];
    if (Math.abs(P[v]) > .012 || P[v + 2] < .095) continue;
    const z = P[v + 2] + d[i * 3 + 2];
    if (y > 1.788 && y < 1.816) lip = Math.max(lip, z);
    if (y > 1.752 && y < 1.780) point = Math.max(point, z);
  }
  // The same extra width under the corners of the mouth can leave
  // a step on a narrow chin. Carry the curve up to the cheek instead.
  const taper = WOMEN ? sm(.0038, -.0004, chin.wide) : 0;
  const setback = lip - point - chin.out;
  const projection = chin.out + (point && lip ? .006 * sm(.004, .016, setback) : 0);
  for (let i = 0; i < n; i++) {
    const o = i * 3, v = at_[i] * 3, x = P[v], y = P[v + 1], z = P[v + 2]; if (y < 1.72) continue; const g = free(y, z); if (!g) continue; const m = Math.abs(x), s = Math.sign(x), front = sm(-.01, .05, z), eye = PARTS.eyes(m, y, z); let a = 0, h = 0, f = 0; // a: outwards, h: up, f: forward
    const low = sm(1.835, 1.795, y); a += s * sm(.018, .050, m) * low * (b.jaw * sm(-.02, .03, z) + b.angle * at(m, y, z, [.066, 1.795, .035], [.03, .022, .035])); a += (odd.jaw * sm(.02, .05, m) + odd.chin * well(m, .035)) * low * front;
    { const k = at(m, y, z, [0, 1.765, .115], [.026, .022, .040]); h -= chin.down * k; f += projection * k; a += s * sm(0, .009, m) * chin.wide * at(m, y, z, [.022, 1.768, .105], [.014, .018, .035]); f -= chin.cleft * at(m, y, z, [0, 1.770, .125], [.0035, .008, .03]); f -= b.under * -.5 * k; h -= b.under * 1.6 * at(m, y, z, [.022, 1.752, .070], [.035, .016, .035]); }
    { const k = at(m, y, z, [.060, 1.853, .078], [.021, .018, .032]) * (1 - eye), c = at(m, y, z, [.052, 1.822, .080], [.020, .017, .032]) * (1 - PARTS.mouth(m, y, z)); a += s * (cheek.bone * k * .8 + cheek.full * c * .8); f += cheek.bone * k * .55 + cheek.full * c * .5; h += cheek.up * k; }
    // The jaw runs down and forward from the ear. Bring in its front
    // corners without narrowing the neck or pulling the lips sideways.
    if (y < 1.88 && z > .01) {
      const arch = at(m, y, z, [.043, 1.846, .098], [.024, .016, .033]) * (1 - eye);
      const hollow = at(m, y, z, [.060, 1.819, .067], [.021, .020, .037]);
      const angle = at(m, y, z, [.066, 1.799, .036], [.021, .019, .029]);
      const rim = at(m, y, z, [.046, 1.774, .077], [.027, .021, .052]);
      const side = sm(.010, .032, z) * sm(.009, .032, m) * (1 - PARTS.mouth(m, y, z));
      a += s * side * (contour.angle * angle - contour.taper * rim - contour.hollow * hollow);
      f += side * ((.0017 + cheek.bone * .20) * arch - .58 * contour.hollow * hollow);
      h += .0022 * rim * side;
      if (contour.depth !== undefined) {
        const prominence = side * arch;
        f += side * contour.depth * (.76 * angle + .92 * rim);
        f += prominence * (cheek.out + s * odd.cheek);
        h += prominence * cheek.up;
      }
      if (WOMEN) {
        // On the shared mesh the arch can project past the eye. Set it
        // back under the socket, fading out before the moving lid rim.
        const malar = at(m, y, z, [.045, 1.845, .111], [.032, .027, .056]);
        f -= .0031 * malar * sm(1.869, 1.846, y) * sm(.011, .028, m);
        // Carry the lower lid into the cheek. Stop at the tear duct
        // and the rim, keeping the surface of the moving eye clear.
        if (at_[i] < headEnd) {
          // Carry the pad diagonally up to the outside of the socket.
          // A horizontal ledge here throws a second lower-lid shadow.
          const pad = at(m, y - .21 * (m - .033), z, [.033, 1.846, .116], [.023, .018, .031]);
          const lid = at(m, y, z, [.033, 1.858, .114], [.022, .008, .024]);
          f += (.0017 * pad - .0011 * lid) * sm(1.865, 1.857, y);
        }
        // Chin pad under a shallow fold, with a softer corner where
        // the lip meets the cheek. The lip closure stays independent.
        const fold = at(m, y, z, [.015, 1.786, .116], [.024, .006, .024]);
        const corner = at(m, y, z, [.036, 1.802, .099], [.019, .022, .030]);
        f += .0028 * corner - .0012 * fold;
        // Round the mandibular body between the chin and the angle of
        // the jaw, preserving the different jaw widths across the roster.
        const edge = at(m, y, z, [.036, 1.788, .091], [.017, .021, .028]);
        a += s * .0015 * edge * side;
        h -= .002 * edge * side;
        // Continue the lower contour across the chin pad, clear of
        // the lip seam. Soften the corner below the ear in profile.
        const lower = at(m, y, z, [.029, 1.776, .102], [.015, .014, .028]);
        a += s * .0022 * lower * sm(.005, .021, m);
        h -= .0017 * lower;
        if (taper) {
          const turn = at(m, y, z, [.033, 1.775, .091], [.020, .018, .036]);
          const apple = at(m, y - .19 * (m - .038), z, [.039, 1.837, .103], [.022, .017, .030]);
          a -= s * taper * (.0027 * turn + .0011 * edge);
          h += taper * (.0021 * turn - .0009 * lower);
          f += taper * (.0018 * apple - .0013 * turn);
        }
        h += .0026 * at(m, y, z, [.051, 1.779, .045], [.019, .016, .025]);
        const pad = at(m, y, z, [.047, 1.815, .087], [.024, .034, .049]) * side;
        const jaw = at(m, y, z, [.059, 1.804, .048], [.022, .021, .021]) * side;
        a += s * (.0016 * pad + .0012 * jaw);
        f += .0024 * pad + .002 * jaw;
        // Thicken the cheek beside the nasal fold, leaving the moving
        // corners of the mouth clear of the teeth.
        const cheekPad = at(m, y, z, [.042, 1.825, .105], [.022, .022, .030]);
        f += .0035 * cheekPad;
        // Ease the base of the nose into the two columns of the upper
        // lip. End the groove above the line of contact.
        const philtrum = well(y - 1.818, .008) * sm(.104, .123, z);
        f += philtrum * (.00094 * well(m - .005, .0038) - .00055 * well(m, .003));
        const ala = at(m, y, z, [.014, 1.830, .135], [.008, .008, .019]);
        h -= .00105 * ala;
        f += .0006 * ala;
        // Round the tip above the columella and keep the wings
        // distinct where they turn under towards the upper lip.
        const tip = at(m, y, z, [0, 1.838, .145], [.010, .010, .016]);
        f += .0012 * tip - .0008 * well(m - .010, .0038) * ala;
        h += .0008 * tip;
      }
      // Ease the underside into the throat, leaving the neck seam fixed.
      h += .0024 * at(m, y, z, [.026, 1.759, .059], [.034, .016, .029]) * sm(.01, .04, z);
    }
    if (WOMEN && at_[i] < headEnd && m < .070 && z > .070 && y > 1.848 && y < 1.914) {
      // Shape the fold above the tarsal plate and bring the outer part
      // of the lower lid up towards the corner. The moving rim and the
      // sphere behind it keep their depth throughout a blink.
      const lateral = m - .033, fall = well(lateral, .016) * sm(.105, .115, z);
      const crease = 1.884 - 18 * lateral * lateral;
      const upper = fall * sm(1.876, 1.881, y);
      f += upper * (.00125 * well(y - crease + .0036, .0033)
        - eyes.fold * well(y - crease, .0024) + .0016 * well(y - crease - .008, .007));
      const canthus = well(lateral - .016, .009) * well(y - 1.871, .012) * sm(.080, .105, z);
      // Most of the rise is lateral to the pupil. The medial end of
      // the lid rolls into the tear duct and sits lower.
      const roll = well(lateral - .003, .014) * well(y - 1.865, .005)
        * sm(.105, .115, z);
      h += eyes.corner * canthus + eyes.roll * roll;
      f += .00065 * roll - .00032 * well(y - 1.860, .0035) * fall;
      // Raise the lateral brow and retain some fat above the socket.
      const tail = at(m, y, z, [.048, 1.892, .107], [.014, .012, .026]);
      h += .0023 * tail;
      f += .0019 * tail;
    }
    { const k = at(m, y, z, [.030, 1.893, .118], [.026, WOMEN ? .014 : .008, .04]) * (1 - eye * .7); f += brow.out * k; h += brow.up * k; f += brow.slope * sm(1.905, 1.945, y) * sm(1.985, 1.955, y) * sm(.02, .08, z); a -= s * brow.temple * at(m, y, z, [.066, 1.905, .060], [.018, .020, .030]); }
    { // the nose: its tip and wings, its bridge, and its root between the eyes
      const tip = at(m, y, z, [0, 1.835, .145], [.020, .013, .040]), ridge = at(m, y, z, [0, 1.855, .135], [.010, .012, .03]), root = at(m, y, z, [0, 1.872, .125], [.011, .012, .03]); a += x * (nose.wide * tip * 1.15 + nose.root * Math.max(ridge * .8, root)); a -= x * nose.slim * sm(.040, .021, m) * sm(1.812, 1.828, y) * sm(1.882, 1.850, y) * sm(.085, .110, z); f += nose.out * tip + nose.hump * ridge + nose.out * .35 * root; h += -nose.down * tip + nose.up * tip * sm(.004, .012, m); a += nose.bent * Math.max(tip, ridge * .8);
      if (nose.flare !== undefined && m < .042 && z > .09 && y > 1.81 && y < 1.865) {
        const bulb = at(m, y, z, [0, 1.839, .146], [.013, .011, .017]);
        const wing = at(m, y, z, [.017, 1.835, .136], [.010, .009, .016]) * sm(0, .010, m);
        a += s * nose.flare * wing + x * nose.round * bulb;
        h += nose.turn * bulb;
        f += .36 * nose.flare * wing - .35 * nose.turn * bulb;
      }
    }
    if (brow.arch !== undefined && y > 1.875 && y < 1.93 && z > .05) {
      const k = at(m, y, z, [.034, 1.895, .116], [.029, .013, .034]) * (1 - eye);
      h += k * (brow.arch * (2 * sm(.016, .045, m) - 1) + odd.brow * s);
    }
    // Sculpt the planes on the common undeformed head. The socket
    // translation covers the globe and both lids. The narrower shapes
    // above and below it taper off before the moving lid margins.
    if (z > .030 && y > 1.735 && y < 1.94) {
      const k = b.relief * sm(.030, .074, z) * sm(1.735, 1.757, y) * sm(1.94, 1.916, y);
      const orbit = y - EYE[1], lateral = m - EYE[0];
      const shelf = well(lateral, .028) * well(orbit - .018 + lateral * .075, .009);
      const lower = sm(-.006, -.013, orbit) * well(lateral, .022);
      const crest = well(m - .047, .024) * well(y - 1.844 - .28 * lateral, .016);
      const gaunt = well(m - .052, .020) * well(y - 1.814 - .38 * lateral, .019);
      const trough = well(orbit + .015 - .16 * lateral, .0055);
      f += k * (.0039 * shelf - .0025 * eye + .0036 * crest - .0029 * gaunt
        - .00125 * lower * trough + .0014 * well(m, .012) * well(orbit - .011, .015));
      h -= k * .0016 * shelf;
      a += k * s * (.00025 * crest - .00115 * gaunt);
      // Alar crease continues down and out into the smile line. Form
      // the two columns of the philtrum above the sealed lip edge.
      const line = .021 + .38 * (1.837 - y), nasal = well(y - 1.824, .021);
      const front = k * sm(.087, .111, z);
      f += front * (nasal * (.00135 * well(m - line - .010, .009) - .00165 * well(m - line, .0048))
        + .0015 * well(m, .008) * well(y - 1.850, .019)
        + .0011 * well(m - .014, .006) * well(y - 1.834, .008)
        + .0011 * well(y - 1.815, .007) * (well(m - .005, .0032) - .48 * well(m, .003)));
      // The chin pad projects below a shallow groove. Leave the mouth
      // corners in their own expression space.
      f += front * well(m, .023) * (.0032 * well(y - 1.769, .014)
        - .0018 * well(y - 1.785, .006) + .0014 * well(y - 1.798, .005));
      a += k * s * sm(.002, .016, m) * .0016 * well(m - .021, .017) * well(y - 1.770, .013);
    }
    if (cheek.pad && y < 1.865 && y > 1.794 && z > .06) {
      // Blend the inner cheek into the side of the nose. Stay clear of
      // the moving lid margin, the nostrils and both lip corners.
      const pad = well(m - .031, .023) * well(y - 1.842 - .19 * (m - .031), .023);
      f += cheek.pad * pad * sm(.060, .097, z) * sm(.010, .022, m)
        * sm(1.865, 1.854, y) * sm(1.794, 1.821, y);
    }
    a += s * eyes.apart * eye; f -= eyes.deep * eye; h += (eyes.slant * (m - EYE[0]) + odd.eye * s) * eye;
    { const e = sm(.0725, .0800, m) * sm(1.812, 1.826, y) * sm(1.918, 1.905, y) * sm(-.045, -.030, z) * sm(.034, .022, z); if (e) { const back = sm(.018, -.018, z); a += s * (ears.out + odd.ear * s) * e * (.25 + .75 * back); h += ((y - 1.862) * ears.size + ears.up) * e; f += (z - .012) * ears.size * e; } }
    // The top of the ear and the lobe pivot around the canal. Keep the
    // attachment to the skull in place as the lobe length changes.
    if (ears.tilt !== undefined && m > .070 && z < .040) {
      const rim = sm(.070, .085, m) * sm(.040, .018, z) * sm(1.916, 1.887, y);
      const lobe = rim * sm(1.856, 1.834, y) * sm(1.810, 1.827, y);
      f += ears.tilt * rim * sm(1.820, 1.875, y) - .62 * ears.tilt * lobe;
      h -= ears.lobe * lobe;
      a += s * ears.lobe * .38 * lobe;
    }
    d[o] += a * g; d[o + 1] += h * g; d[o + 2] += f * g;
    if (b.features && at_[i] < headEnd && m < .060 && y > 1.774 && y < 1.898 && z > .083)
      fitFeatures(d, o, b.features, x, y, z);
  } return d;
}
// Whose mouth he has, as the id of a head, if his own came with a goatee that he has shaved off. null: his own
export const kin = p => [bones(p).from.mouth[0]];
