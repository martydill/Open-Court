import { WOMEN } from '../mode.js';

// Hand-shaped faces, keyed by the name that survives edits, trades and saves.
// A different head in the editor also removes the sculpt and its grooming.
// Only the listed features replace the usual choices made from the name.
const portraits = {
  'Simon Lucero': {
    head: 'k19', share: .26,
    // The composite has a low nose tip and a recessed mouth. Bring the
    // lip line forward and keep the chin just behind it in profile.
    bones: {
      jaw: -.0006, angle: .0018,
      contour: { taper: .0035, angle: .0014, hollow: .0036 },
      chin: { down: -.0006, out: .0011, wide: .0008, cleft: .00065 },
      cheek: { bone: .0024, full: -.0010, up: .0017 },
      brow: { out: .0037, up: -.0012, slope: .0007, temple: .001 },
      eyes: { apart: .0011, deep: .0013, slant: .008 },
      nose: { slim: .042, wide: .019, root: .061, out: -.0005, down: -.0016, hump: .0023, up: .00028, bent: -.00054 },
      ears: { out: .0018, size: .021, up: -.0014 },
      odd: { chin: -.0004, jaw: .0008, eye: -.00031, ear: .00055 }
    },
    bearing: {
      lid: .105, open: 0, rest: [{ lift: .42, focus: .12 }, { lift: .27, brow: .08 }],
      mouth: { wide: .092, upper: .092, lower: .12, out: .00235, up: -.0005, corner: .0014 }
    },
    skin: { pores: .40, relief: .91, shine: .87, detail: .45, oil: .32, uneven: .48, eyes: .14, smile: .15 },
    paint: { beard: [1, 1, 1, 1], thick: .21, low: .58, brows: 1.35, freckles: .57, flush: .56, rings: .23, lips: -.10, patchy: .68 },
    iris: { color: [.114, .093, .044], ring: [.160, .073, .028], size: 1.02, pupil: .35, red: .18, seed: 36.57, inset: .14 },
    hair: { density: .74, length: .77, arch: .593 }
  },
  'Tobin Ashby': {
    head: 'k19', share: .16,
    // Softer cheek, straight bridge, a longer and narrower chin.
    bones: {
      jaw: -.0018, angle: -.0006,
      contour: { taper: .0043, angle: .00055, hollow: .0028 },
      chin: { down: .0026, out: .0028, wide: -.0012, cleft: .00018 },
      cheek: { bone: .00065, full: .0012, up: .0006 },
      brow: { out: .0026, up: -.0006, slope: -.0005, temple: -.0006 },
      eyes: { apart: .00065, deep: .0011, slant: -.012 },
      nose: { slim: .035, wide: .07, root: .024, out: .00035, down: .00015, hump: .00065, up: .00064, bent: .00032 },
      ears: { out: .0007, size: -.036, up: -.0009 },
      odd: { chin: .0007, jaw: -.0006, eye: .00022, ear: -.00024 }
    },
    bearing: {
      lid: .085, rest: [{ lift: .14, brow: .09 }, { lift: .30, focus: .05 }],
      mouth: { wide: .063, upper: .12, lower: .24, out: .002, up: .0002, corner: .00105 }
    },
    skin: { pores: .35, relief: .86, shine: .91, detail: .41, oil: .30, uneven: .42, eyes: .07, bumps: .04, pits: .05 },
    paint: { beard: [0, 0, 0, 0], thick: 0, brows: 1.20, freckles: .26, flush: .42, rings: .14, lips: .12, patchy: .46 },
    iris: { color: [.095, .129, .089], ring: [.144, .098, .043], size: 1.025, pupil: .36, red: .14, seed: 4.12, inset: .15 },
    hair: { density: 0, arch: .593 }
  },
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

function matched(p, table) {
  const [first, last] = p.look?.who || [p.first, p.name];
  const face = table[first + ' ' + last];
  return face && face.head === p.look?.head ? face : null;
}

// Smaller adjustments sit on top of the player's generated features. These
// leave the other dimensions, age response and individual asymmetry intact.
// Comb runs from -1 (toward his right) to 1 (toward his left).
const refinements = {
  // On k19 keep the lip ahead of the chin and shorten the nose in profile.
  'Noah Carraway': {
    head: 'k19', comb: -.82, lid: .125,
    bones: { nose: { out: .0006, down: -.0007, turn: .0009 }, chin: { out: .0023, wide: .0021 }, brow: { arch: -.0011 } },
    mouth: { out: .0026, upper: .15, lower: .13 }, paint: { brows: 1.27, lips: -.18, beard: [1, 1, 1, 1], thick: .19, low: .53 }
  },
  'Griffin Nkemelu': {
    head: 'k19', comb: .68,
    bones: { nose: { out: .001, down: .0002, round: .09 }, chin: { wide: -.0022, down: .0026 }, brow: { arch: .0021 } },
    mouth: { out: .00235, wide: .088, lower: .22 }, paint: { brows: 1.15, flush: .34, freckles: .28 }
  },
  // k31 has the jaw and mouth of p07, but a different, more projecting nose.
  'Armand Ndiaye': {
    head: 'k31', lid: .11, bones: { nose: { out: -.0019, turn: .0012 }, cheek: { out: .0006 } },
    mouth: { out: .0026, wide: .095, upper: .13 }, paint: { beard: [1, 1, 1, 1], thick: .25, low: .46 }
  },
  'Cyrus Valcourt': {
    head: 'k31', comb: -.55, bones: { nose: { out: -.002, down: -.0008, turn: .0015 }, chin: { wide: .002 } },
    mouth: { out: .0031, wide: .06, lower: .16 }, paint: { beard: [.6, .65, 0, .38], thick: .16, low: .75 }
  },
  'Bishop Easterly': {
    head: 'k31', lid: .145, bones: { nose: { out: -.0006, turn: .001 }, chin: { out: .0044 }, cheek: { out: .0008 } },
    mouth: { out: .0019, lower: .18 }, paint: { beard: [.85, .94, .62, .9], thick: .32, low: .62 }
  },
  'Blaine Bancroft': { head: 'p07', bones: { nose: { out: -.00045 } }, paint: { beard: [.68, .78, .45, .58], thick: .17, low: .68 } },

  // Relax the raised cheeks below the orbit without changing the eye socket.
  'Emeka Havlik': {
    head: 'D2', lid: .17, bones: { cheek: { up: .0003, out: -.0013, bone: .0004, full: .0028 }, contour: { hollow: .0006 }, chin: { out: .0024 } },
    paint: { brows: 1.12 }
  },
  'Alonzo Renfro': { head: 'D2', bones: { cheek: { out: -.0009, full: .002, bone: .0008 }, contour: { hollow: .0009 } } },
  'Zeke Dalgaard': { head: 'D2', bones: { cheek: { out: -.0013, full: .0014, bone: .0006 } } },
  'Otis Uzoma': {
    head: 'k23', lid: .16, bones: { cheek: { out: -.0007, up: -.0003, bone: .0005, full: .002 }, chin: { out: .003, down: .0004 } },
    paint: { flush: .12, brows: 1.14, rings: .12, lips: -.12 }
  },
  'Milo Aubrey': { head: 'k05', lid: .20, bones: { brow: { out: .0032, up: -.0011 }, eyes: { deep: .0014 } } },
  'Brock Okafor': { head: 'a15', lid: .175, bones: { brow: { up: -.0014, arch: -.0008 }, eyes: { deep: .0011 } }, paint: { brows: .89 } },
  'Micah Fontaine': { head: 'b01', lid: .155, bones: { chin: { down: .0007, out: .0017 } } },
  'Demarco Asante': { head: 'k27', lid: .135, paint: { flush: .22, rings: .12 } },
  'Pablo Underhill': { head: 'd01', lid: .14, paint: { brows: 1.22 } },

  // Keep a different silhouette, expression or haircut on similar faces.
  'Titus Toure': {
    head: 'D3', lid: .17, bones: { brow: { slope: -.003, arch: -.002, out: .003 }, chin: { down: .0028, wide: .0032, out: .0038 }, contour: { taper: .0016 }, nose: { wide: .095, out: .0004 } },
    fade: { line: 1.948, waves: .84, crisp: .46 }, mouth: { wide: .12, lower: .24, corner: .0002, tilt: -.0004 },
    paint: { beard: [.85, 1, 0, .35], thick: .35, low: .74, brows: 1.22 }
  },
  'Gabe Darrow': { taper: 'mid', head: 'p05', comb: -.80, bones: { chin: { wide: -.0021, down: .0026 }, contour: { taper: .0056 } } },
  'Kian Faulk': { head: 'D1', fade: { waves: .90, back: 3.8 }, paint: { beard: [1, 1, .8, .92], thick: .53, low: .42 } },
  'Teo Farrow': { head: 'b02', comb: .82, bones: { brow: { temple: -.0024, arch: .0016 } }, paint: { brows: 1.29 } },
  'Dante Corbray': { head: 'a08', comb: -.70, bones: { brow: { arch: -.002 }, chin: { down: .0023, wide: -.0018 } }, paint: { beard: [1, 1, .6, .82], thick: .29, low: .59 } },
  'Griffin Bassey': { head: 'a10', comb: -.62, bones: { chin: { wide: .0025, down: .0002, out: .0021 }, cheek: { out: .0016 } } },
  'Augie Sumner': { head: 'k21', comb: .77, mouth: { lower: .17, bow: .0013 }, paint: { beard: [.8, .9, 0, .38], thick: .24 } },
  'Griffin Gentry': { taper: 'mid', head: 'a10', comb: .90, bones: { brow: { slope: .0032 }, cheek: { full: .0023 } } },
  'Ahmad Achterberg': { head: 'a16', comb: -.93, bones: { brow: { slope: -.0038, arch: .0017 }, chin: { wide: -.0019, down: .0024 } }, paint: { brows: 1.27, thick: .32 } },
  'Soren Coyle': { head: 'a09', comb: -.90, bones: { brow: { arch: .002, slope: .0032 }, chin: { wide: .002 } } },
  'Marcel Hyacinth': { head: 'D3', fade: { part: -1 }, bones: { brow: { arch: .0021, up: .0012 } }, mouth: { corner: .00036, tilt: .00058, lower: .18 } },
  'Armand Rainey': { head: 'k15', fade: { part: 1, waves: .68 }, bones: { chin: { wide: -.0018, down: .0022 } } },
  'Lamar Iroha': { head: 'k27', comb: -.86, lid: .105, bones: { brow: { arch: .0021, slope: .0036 } }, paint: { flush: .25, brows: 1.21 } },
  'Blaine Koroma': { taper: 'high', head: 'a10', comb: -.96, bones: { brow: { arch: -.0021 }, chin: { down: .0031 } }, paint: { beard: [1, 1, 0, .6], thick: .28 } },
  'Xavier Ramsay': { head: 'a16', comb: .45, bones: { brow: { temple: .0028 }, chin: { wide: .0028 } }, paint: { beard: [0, 0, 0, 0], brows: 1.16 } },
  'Rhett Ravenel': { head: 'a21', fade: { part: 1, waves: .85, back: 2.6 }, paint: { beard: [1, 1, 1, 1], thick: .46, low: .30 } },
  'Finn Barnaby': { head: 'a21', fade: { waves: .78, line: 1.95 }, paint: { beard: [0, 0, 0, 0], thick: 0 } },
  'Javon Buckley': { head: 'b02', comb: -.95, paint: { beard: [.8, 1, 0, 0], thick: .48, brows: 1.2 } },
  'Vaughn Hargrove': { head: 'w01', fade: { part: -1, waves: .72 }, paint: { beard: [.8, 1, 1, .8], thick: .38 } },

  'Cyrus Duarte': { head: 'D4', paint: { beard: [1, 1, .5, .78], thick: .32, low: .49 } },
  'Marco Obasi': { head: 'b02', paint: { beard: [.76, .92, .54, .72], thick: .23, low: .63 } },
  'Eli Gainsborough': { head: 'k10', paint: { beard: [.86, 1, .65, .79], thick: .35, low: .56 } },
  'Nico Merritt': { head: 'b02', paint: { beard: [.9, 1, .6, .82], thick: .34, low: .59 } },
  'Lucian Boateng': { head: 'k10', paint: { beard: [1, 1, .55, .86], thick: .38, low: .46 } },
  'Zeke Warfield': { head: 'm04', paint: { beard: [.38, .42, .61, .52], thick: .30, low: .70 } },
  'Hayes Coldwell': { head: 'p05', comb: .68, paint: { beard: [.75, .82, .4, .56], thick: .13 } },
  'Vaughn Broussard': { head: 'd01', comb: .63 },
  'Obi Pendergrass': { taper: 'low', head: 'a10', comb: .72, bones: { chin: { down: .0006 } } },
  'Ezra Veracruz': { head: 'a10', comb: -.51 },
  'Darnell Gaspard': { head: 'w01', fade: { crisp: .38, waves: .44, back: 1.5 } },

  'Kwame Keane': { head: 'k24', mouth: { out: .0016, upper: .15, lower: .22 }, paint: { lips: -.62 } },
  'Jamal Deering': { head: 'D3', mouth: { corner: .00025, tilt: -.00024, lower: .18 }, paint: { lips: -.52 } },
  'Ezra Egbuna': { head: 'D3', mouth: { lower: .17, out: .0014 }, paint: { lips: -.53 } },
  'Anders Kovac': { head: 'D5', paint: { lips: -.54, flush: .23 } },
  'Keenan Rourke': { head: 'k32', paint: { lips: -.5 } },
  'Travis Larkspur': { head: 'k14', mouth: { lower: .24, upper: .12 }, paint: { lips: -.65, thick: .23 } },
  'Titus Glover': { head: 'a17', mouth: { lower: .19, bow: .0012 }, paint: { lips: -.56 } },
  'Malik Moody': { head: 'k14', paint: { lips: -.58 } },
  'Javon Ekpo': { head: 'k12', paint: { lips: -.54 } },
  'Marquise Briar': { head: 'D3', mouth: { lower: .15 }, paint: { lips: -.48 } },
  'Quincy Echevarria': { head: 'k17', mouth: { lower: .14, upper: .09 }, paint: { lips: -.33 } },
  'Zeke Amadi': { head: 'D3', mouth: { lower: .16 }, paint: { lips: -.55 } },
  'Vince Sissoko': { head: 'k14', paint: { lips: -.68 } }
};

// Fit the brow, socket and cheek together. These are final distances
// on the women's rig, after the proportional adjustments in bones.js.
// Keep each scan's own asymmetry, colouring and expression tracks.
const women = {
  'Eden Bakare': {
    head: 'b02',
    features: { nose: 1, mouth: 0, eyes: 0 },
    frame: { cran: -.012, cheek: .012, jaw: -.038, low: -.004, up: .003 },
    bones: {
      cheek: { bone: .00065, up: .0015, out: .0011, full: .0032 },
      chin: { wide: .0012, down: .0003, out: -.0031, cleft: .00024 },
      eyes: { deep: .00004, apart: -.0017, slant: .044, corner: .00102, fold: .0011 },
      brow: { arch: .0024, out: -.00235, up: .0013 },
      nose: { out: .00115, wide: -.018, slim: .098, down: -.0011, round: .013, flare: .00024 }
    },
    mouth: { wide: -.081, upper: -.069, lower: -.145, corner: .00205, up: -.00085, tilt: .00010, bow: .00073 },
    lid: .064, paint: { brows: .79 }
  },
  'Lauren Nakamura': {
    head: 'k11',
    features: { nose: 0, mouth: 1, eyes: 2 },
    frame: { cheek: .022, low: .002, jaw: -.047, deep: -.025 },
    bones: {
      chin: { wide: .0023, down: .00048, out: -.0015, cleft: .00023 },
      eyes: { apart: .00014, deep: .00090, slant: .028, corner: .00061, fold: .00089 },
      brow: { up: .00095, arch: .0017 },
      nose: { down: .0018, turn: -.0001, out: -.0013, flare: .00028, hump: -.0014 }
    },
    mouth: { wide: -.064, out: -.00062, corner: .0021, lower: -.06, up: -.00110, bow: .00068 },
    lid: .070, paint: { brows: .85 }
  },
  'Alana Dacosta': {
    head: 'k12',
    features: { nose: 1, mouth: 1, eyes: 3 },
    frame: { cheek: .034, low: -.008, jaw: -.029, deep: -.013 },
    bones: {
      cheek: { full: .0041, out: .0014, up: .0016 },
      chin: { wide: .00082, down: .00091, out: -.0014 },
      eyes: { deep: .00080, apart: -.0007, slant: .023, fold: .0015, corner: .00097 },
      nose: { down: .0004, out: .0014, slim: .071, flare: -.00026 }
    },
    mouth: { wide: -.006, corner: .00172, up: -.00160, upper: -.087, lower: -.24, tilt: .0002, bow: .00056 },
    lid: .081, paint: { brows: .75 }
  },
  'Azra Dubois': {
    head: 'k29', wisps: .78,
    features: { nose: 3, mouth: 2, eyes: 1 },
    frame: { cran: .008, cheek: .010, jaw: -.075, up: -.026, low: -.003 },
    bones: {
      cheek: { up: .0013, bone: .00085, out: .0008 },
      chin: { down: .0002, out: -.00195, wide: .00045 },
      brow: { out: -.0015, arch: .0026, up: .0033 },
      eyes: { apart: -.00035, deep: .00110, slant: .051, corner: .0011, roll: .00045 },
      nose: { slim: .075, out: .00057, turn: .0011, down: -.0006 }
    },
    mouth: { wide: -.035, corner: .00195, upper: -.135, lower: -.17, bow: .00104 },
    lid: .073, paint: { brows: .86, lips: .33 }
  },
  'Azra Ellery': {
    head: 'c03',
    features: { nose: 2, mouth: 3, eyes: 2 },
    frame: { cheek: .041, jaw: -.053, low: -.014 },
    bones: {
      cheek: { full: .0026, up: .0012, out: .0009 },
      chin: { wide: .0024, out: -.0026, down: -.0003 },
      brow: { up: .0016, out: -.0024, arch: .0022 },
      eyes: { apart: -.0019, deep: .00090, slant: .036, roll: .00135 },
      nose: { out: -.0019, down: .00072, turn: -.0004, slim: .064, flare: -.00048 }
    },
    mouth: { wide: -.056, corner: .00217, up: -.00063, tilt: .0006, bow: .00064 },
    lid: .092, paint: { brows: .78, lips: .5 }
  },
  'Diana Fontaine': {
    head: 'k27', wisps: 1,
    features: { nose: 0, mouth: 0, eyes: 3 },
    frame: { jaw: -.072, deep: -.019, up: -.022, low: -.003 },
    bones: {
      cheek: { out: .0005, up: .0016 },
      chin: { wide: -.0006, out: -.0017, down: .00082 },
      brow: { arch: .0022, up: .0032 },
      eyes: { deep: .00016, slant: .022, corner: .00078, apart: -.0002 },
      nose: { turn: -.00038, flare: -.00017, round: .009, out: .00048, hump: -.00060, down: .0012 }
    },
    mouth: { wide: -.048, up: -.00160, out: -.00049, corner: .0029, tilt: -.00018, bow: .00071 },
    lid: .067, paint: { brows: .83, lips: -.12 }
  }
};

export const likeness = p => WOMEN ? null : matched(p, portraits);
export const refinement = p => matched(p, WOMEN ? women : refinements);
// Keep the original Melina portraits, including after a roster rename.
const original = new Set(['Melina Nkemelu', 'Melina Yorke', 'Melina Cisse']);
export const usesContour = p => WOMEN && !original.has((p.look?.who || [p.first, p.name]).join(' '));
