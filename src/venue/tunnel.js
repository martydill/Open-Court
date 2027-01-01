// From the court to the dressing rooms. Work in metres along the
// passage, across it and above the floor. All of it goes in the stairs.
import { TUNNEL } from './bowl.js';

// The seating gap includes the padding. Leave room for the spectators'
// feet behind the inside face of each wall.
export const INSIDE = TUNNEL.w / 2 - .13;

const steel = k => [.88 * k, .94 * k, k];
const scale = (rgb, k) => rgb.map(v => v * k);
const bell = x => Math.exp(-x * x);
const lamps = [.95, 2.45, 3.95];

export function passage(at, quad, bar, first, roof, club, warm) {
  const h = INSIDE, H = TUNNEL.h, end = roof + TUNNEL.deep;
  const dye = club.map(v => .032 + .55 * Math.min(v, .4));
  const pool = (d, spread) => lamps.reduce((sum, a) => sum + bell((d - roof - a) / spread), 0);
  const floor = (a, b, l, r, y, k, glow) => quad(at(a, l, y), at(a, r, y), at(b, r, y), at(b, l, y), k, glow);
  const panel = (a, b, w, y, top, k, glow) => quad(at(a, w, y), at(b, w, y), at(b, w, top), at(a, w, top), k, glow);
  const face = (d, l, r, y, top, k, glow) => quad(at(d, l, y), at(d, r, y), at(d, r, top), at(d, l, top), k, glow);

  // A court-lit apron gives way to separate patches under the lamps.
  // Sample more closely at the skirting and where the roof starts.
  function carpet(d, w) {
    const side = h - Math.abs(w), open = Math.min(1, Math.max(0, (roof - d) / roof));
    const light = pool(d, .55) * bell(w / 1.03) + .36 * bell((d - roof) / .96);
    const shade = (1 - .83 * bell(side / .135)) * (1 - .46 * bell((end - d) / .22));
    const k = dye.map((v, i) => shade * (v * (.38 + 1.25 * open + .92 * light) + warm[i] * (.013 + .12 * light + .036 * open)));
    const p = at(d, w, .012, k);
    p[4] = [d + 1, w];
    return p;
  }
  const across = [-h, -h + .09, -h + .22, -.8, -.44, 0, .44, .8, h - .22, h - .09, h];
  const depths = [-.12, 1, 2, 3, roof - 1.5, roof - .85, roof - .38, roof];
  for (let i = 1; i <= 24; i++) depths.push(roof + TUNNEL.deep * i / 24);
  for (let i = 1; i < depths.length; i++) {
    const a = depths[i - 1], b = depths[i];
    for (let j = 1; j < across.length; j++) {
      const l = across[j - 1], r = across[j];
      quad(carpet(a, l), carpet(a, r), carpet(b, r), carpet(b, l), null, .65 * Math.min(1, Math.max(0, (b - roof + 1) / 2)));
    }
  }

  // Wall wash, with a shadow below the crash rail and at the corners.
  function wall(d, w, y) {
    const beam = pool(d, .78 - .16 * y), amount = (.09 + .17 * y) * (.42 + .87 * beam);
    const shade = (1 - .62 * bell((end - d) / .25)) * (1 - .56 * bell((y - .79) / .12));
    return at(d, w, y, warm.map((v, i) => shade * (v * amount + dye[i] * (y < .92 ? .78 : .24))));
  }
  for (const s of [-1, 1]) {
    const w = s * h, heights = [0, .18, .68, .8, .94, 1.5, 2.25, H];
    for (let i = 0; i < 20; i++) {
      const a = roof + i * TUNNEL.deep / 20, b = roof + (i + 1) * TUNNEL.deep / 20;
      for (let j = 1; j < heights.length; j++) {
        const y = heights[j - 1], top = heights[j];
        quad(wall(a, w, y), wall(b, w, y), wall(b, w, top), wall(a, w, top), null, .72);
      }
      if (i % 4 === 0) panel(a, a + .018, w - s * .008, .16, H, steel(.04), .4);
    }
    panel(first, end, w - s * .023, 0, .145, steel(.017), .35);
    bar(at(first, w - s * .025, .148), at(end, w - s * .025, .148), .025, steel(.18));
    panel(roof, end, w - s * .03, .85, 1.04, dye, .5);
    bar(at(roof, w - s * .052, 1.04), at(end, w - s * .052, 1.04), .048, steel(.36));
    bar(at(roof, w - s * .044, .86), at(end, w - s * .044, .86), .04, steel(.042));
    // Metal coping and padded joints on the open approach.
    const cap = w - s * .04;
    face(first, w, cap - s * .022, 0, .712, steel(.18));
    for (let i = 0; i < 5; i++) {
      const a = first + (roof - first) * i / 5, b = first + (roof - first) * (i + 1) / 5;
      panel(a, b, cap, .16, .69, scale(dye, 1.08 - i * .125));
      panel(a, a + .018, cap - s * .01, .16, .69, steel(.012));
      bar(at(a, cap, .69), at(b, cap, .69), .042, steel(.32 - .04 * i));
    }
    bar(at(roof, w, .05), at(roof, w, H), .11, steel(.095));
    bar(at(roof - .064, w, .1), at(roof - .064, w, H), .024, steel(.32));
    floor(first, end - .25, w - s * .16, w - s * .19, .018, scale(dye, 2.1), .32);
  }

  floor(roof, end, -h, h, H, steel(.047), .48);
  for (const a of lamps) {
    const d = roof + a;
    face(d - .27, -.62, .62, H - .08, H, steel(.23), .6);
    floor(d - .27, d + .27, -.62, .62, H - .08, steel(.35), .6);
    floor(d - .22, d + .22, -.55, .55, H - .09, scale(warm, 2.25), 1);
  }

  // Recess the double doors behind a deep jamb. The slit under each
  // leaf and the high windows pick up the light on the other side.
  const jamb = end - .24;
  face(end, -h, h, 0, H, steel(.017), .5);
  face(jamb, -h, h, 2.24, H, scale(warm, .23), .64);
  floor(jamb, end, -1, 1, 2.24, steel(.048), .6);
  for (const s of [-1, 1]) {
    face(jamb, s, s * h, 0, 2.24, scale(warm, .145), .6);
    panel(jamb, end, s, 0, 2.24, steel(.07), .6);
    bar(at(jamb, s, 0), at(jamb, s, 2.24), .075, steel(.18));
    const leaf = (z, a, b, y, top, k, glow = .65) => face(end - z, s * a, s * b, y, top, k, glow);
    leaf(.02, .014, .968, .04, 2.2, dye.map(v => .04 + .44 * v));
    leaf(.035, .055, .92, .07, .34, steel(.155));
    leaf(.035, .12, .4, 1.29, 1.97, steel(.015));
    leaf(.046, .15, .37, 1.32, 1.94, scale(warm, .68), .9);
    leaf(.04, .055, .89, .91, 1.05, steel(.02));
    bar(at(end - .098, .1 * s, 1.016), at(end - .098, .84 * s, 1.016), .062, steel(.45));
    leaf(.03, .024, .958, .027, .049, scale(warm, .83), 1);
  }
  bar(at(jamb, -1, 2.24), at(jamb, 1, 2.24), .075, steel(.18));
  // Nonslip sill and uneven wear where shoes cross the join.
  floor(roof - .11, roof + .11, -h, h, .022, steel(.25), .4);
  for (const a of [-.085, -.035, .015, .065]) floor(roof + a, roof + a + .016, -h, h, .027, steel(.09), .35);
  for (let i = 0; i < 26; i++) {
    const a = roof + .075 * Math.sin(23 * i), w = .91 * Math.sin(17 * i);
    floor(a, a + .018, w, w + .03 + .11 * bell(Math.cos(i)), .031, steel(i % 3 ? .42 : .056), .32);
  }
  floor(jamb - .04, end, -1, 1, .024, steel(.23), .6);
}
