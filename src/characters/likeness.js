// Hand-shaped faces, keyed by the name that survives edits, trades and saves.
// A different head in the editor also removes the sculpt and its grooming.
// Only the listed features replace the usual choices made from the name.
const portraits = {
  'Dorian Calder': {
    head: 'hero', share: .09,
    bones: {
      jaw: -.0014, angle: .0023,
      contour: { taper: .0046, angle: .0018, hollow: .0038 },
      chin: { down: .0006, out: .0036, wide: -.0012, cleft: .00085 },
      cheek: { bone: .0032, full: -.0012, up: .0022 },
      brow: { out: .0016, up: -.001, slope: .0015, temple: -.0012 },
      eyes: { apart: .0009, deep: .00065, slant: .023 },
      nose: { slim: 0, wide: -.068, root: .065, out: .0031, down: .0015, hump: .0011, up: .0007, bent: -.00075 },
      odd: { chin: -.0008, jaw: .001, eye: .00037, ear: -.0004 }
    },
    bearing: {
      lid: .135, rest: [{ lift: .18, focus: .12 }, { lift: .39, brow: .105 }],
      mouth: { wide: .041, upper: .06, lower: .15, out: .0006, up: .0004, corner: .00115 }
    },
    skin: { pores: .38, relief: .94, pits: .16, bumps: .14, detail: .46, oil: .35 },
    paint: { beard: [1, 1, 1, 1], thick: .38, low: .46, brows: 1.24, rings: .16, lips: .22 },
    iris: { color: [.069, .030, .012], ring: [.124, .052, .017], size: .959, pupil: .365, red: .14, seed: 19.54 },
    fade: { crisp: .36, line: 1.942, round: -.0036, back: 3.2, waves: .18 },
    hair: { density: 1, length: 1 }
  },
  'Henrik Voss': {
    head: 'O3', share: .11,
    // Stronger corners below the ear and a slight bend in the bridge.
    bones: {
      jaw: .0027, angle: .0034,
      contour: { taper: .0023, angle: .0015, hollow: .0034 },
      chin: { down: .0028, out: .0043, wide: .0023, cleft: .00125 },
      cheek: { bone: .0025, full: -.0014, up: .0014 },
      brow: { out: .0034, up: -.0015, slope: -.0007, temple: .0012 },
      eyes: { apart: .0004, deep: .0013, slant: -.007 },
      nose: { slim: .058, wide: .022, root: -.025, out: .0033, down: .0016, hump: .0025, up: .0004, bent: .0013 },
      odd: { chin: -.0011, jaw: .0007, eye: -.00042, ear: .00055 }
    },
    bearing: {
      lid: .074, rest: [{ lift: .11, focus: .095 }, { lift: .24, focus: .065, brow: .12 }],
      mouth: { wide: .067, upper: .04, lower: .08, out: .0004, up: -.0003, corner: .0011 }
    },
    skin: { pores: .52, relief: .99, shine: .90, detail: .60, oil: .29, uneven: .38, eyes: .13, brow: .16 },
    paint: { beard: [1, 1, 1, 1], thick: .18, low: .66, brows: 1.32, freckles: .58, flush: .48, rings: .20, lips: .08, patchy: .47 },
    iris: { color: [.112, .135, .096], ring: [.172, .097, .038], size: .962, pupil: .37, red: .22, seed: 25.74, inset: .10 },
    hair: { density: .71, length: .81, arch: .595 },
    swept: { rough: .65, strands: 8600 }
  },
  'Ares Marchand': {
    head: 'a10', share: .105,
    // A higher cheek and a straighter jawline, tapering at the chin.
    bones: {
      jaw: .0013, angle: .0024,
      contour: { taper: .0037, angle: .0012, hollow: .0035 },
      chin: { down: .0012, out: .0028, wide: -.0013, cleft: .00038 },
      cheek: { bone: .0038, full: -.0008, up: .0026 },
      brow: { out: .0019, up: -.0006, slope: .001, temple: .0002 },
      eyes: { apart: .0008, deep: .00052, slant: .014 },
      nose: { slim: .014, wide: .035, root: .06, out: .0018, down: .0017, hump: .00045, up: .0009, bent: -.00065 },
      odd: { chin: .0007, jaw: -.0008, eye: .0003, ear: -.0006 }
    },
    bearing: {
      lid: .085, rest: [{ lift: .22, focus: .07 }, { lift: .09, brow: .05 }],
      mouth: { wide: .084, upper: .085, lower: .075, out: .00035, up: -.0007, corner: .00065 }
    },
    skin: { pores: .43, relief: .83, detail: .48, shine: .77, oil: .26, uneven: .41, bumps: .06, pits: .11, smile: .21 },
    paint: { brows: 1.28, rings: .13, lips: -.07, freckles: .09, flush: .35, patchy: .41 },
    iris: { color: [.051, .023, .011], ring: [.091, .042, .017], size: .975, pupil: .38, red: .17, seed: 24.80, inset: .14 },
    hair: { density: 0, arch: .601 },
    swept: { rough: .64, strands: 8400 }
  }
};

export function likeness(p) {
  const [first, last] = p.look?.who || [p.first, p.name];
  const face = portraits[first + ' ' + last];
  return face && face.head === p.look?.head ? face : null;
}
