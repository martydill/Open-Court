// The baskets away from the arena: one on a post for the courts outside, and one that hangs from the roof of a school. Rims, nets and boards are where the arena's are, so the ball plays the same.
import * as THREE from 'three';
import { beam, buildRim, glassy, hose, Parts, rimPaint, rod, slab } from '../hoop.js';
import { bar, block, tint } from './site.js';
import { lin } from '../../game/league.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), W = 1.83, H = 1.067, Y0 = 2.9, YC = Y0 + H / 2;
const std = (hex, roughness, metalness = 0, o) => new THREE.MeshStandardMaterial({ color: new THREE.Color(...lin(hex)), roughness, metalness, vertexColors: true, ...o });
// the edge of the board and the square over the rim. add(material, shape, x, y, z)
function outline(add, m, Z) { const box = (w, h, y, t) => { for (const s of [-1, 1]) { add(m, new THREE.BoxGeometry(w, t, .002), 0, y + s * (h - t) / 2, Z); add(m, new THREE.BoxGeometry(t, h - 2 * t, .002), s * (w - t) / 2, y, Z); } }; box(W - .034, H - .034, YC, .05); box(.61, .457, 3.048 + .457 / 2, .05); }
// post: the colour of the steel, pad: of the padding round it, line: on the board
export function postBasket(rimZ, { post = '#3a4247', pad = '#1f4f86', line = '#d8451c', board = '#f1f1ec' } = {}) {
  const hoop = new THREE.Group(), rear = new Parts(), Z = rimZ + .381, B = rear.add.bind(rear), P = (x, y, z) => V(x, y, Z + z), both = fn => { fn(-1); fn(1); }, [enamel, iron] = rimPaint(), steel = std(post, .45, .35), soft = std(pad, .7), paint = std(line, .6), white = std(board, .55), zp = 2.36; buildRim(hoop, rear, rimZ, enamel, iron);
  // the board: a painted steel sheet. Nobody could look through it, so it goes with the post when the camera looks down from above, and so does the plate that holds the rim
  B(white, slab(W, H, .024, .008, 1), 0, YC, Z + .013); outline(B, paint, Z + .001); both(s => { B(steel, slab(.022, H + .03, .05, .006, 1), s * (W / 2 + .006), YC, Z + .022); B(steel, slab(W, .022, .05, .006, 1), 0, YC + s * (H / 2 + .006), Z + .022); });
  // the arms
  for (const [y, t] of [[3.05, .10], [3.62, .08]]) { B(steel, slab(.9, .06, .05, .008, 1), 0, y, Z + .05); both(s => B(steel, beam(P(s * .26, y, .06), P(s * .09, y - .08, zp), t * .7, t))); } both(s => B(steel, beam(P(s * .26, 3.58, .08), P(s * .11, 3.0, zp - .4), .04, .05))); B(steel, beam(P(0, 2.96, 1.05), P(0, 1.98, zp), .07, .07));
  // the post, its cap, padding and foot
  B(steel, rod(P(0, 0, zp), P(0, 3.78, zp), .085, 24)); B(steel, rod(P(0, 3.78, zp), P(0, 3.80, zp), .094, 24)); B(soft, rod(P(0, .10, zp), P(0, 1.92, zp), .165, 28)); for (const y of [.52, 1.01, 1.50]) B(steel, rod(P(0, y - .012, zp), P(0, y + .012, zp), .168, 28)); B(steel, slab(.46, .025, .46, .006, 1), 0, .0125, Z + zp); both(s => both(e => B(iron, rod(P(s * .18, 0, zp + e * .18), P(s * .18, .05, zp + e * .18), .016, 8))));
  rear.into(hoop, true); return hoop;
}
// high: where the roof is. The frame folds up against it when there is no game
export function hungBasket(rimZ, { high = 8.6, pad = '#7a1626' } = {}) {
  const hoop = new THREE.Group(), front = new Parts(), rear = new Parts(), Z = rimZ + .381, F = front.add.bind(front), B = rear.add.bind(rear), P = (x, y, z) => V(x, y, Z + z), both = fn => { fn(-1); fn(1); }, [enamel, iron] = rimPaint(), steel = std('#c9ccc8', .5, .3), soft = std(pad, .6), white = std('#f0f0ee', .5), alloy = std('#9da4a8', .34, .85); buildRim(hoop, front, rimZ, enamel, iron);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(W, H, .013), glassy()); glass.position.set(0, YC, Z + .0085); hoop.add(glass); outline(F, white, Z + .001); both(s => { F(alloy, slab(.016, H + .032, .05, .004, 1), s * (W / 2 + .008), YC, Z + .021); F(alloy, slab(W, .016, .05, .004, 1), 0, YC + s * (H / 2 + .008), Z + .021); });
  for (const [a, b] of [[-.952, -.003], [.003, .952]]) B(soft, slab(b - a, .072, .086, .024), (a + b) / 2, 2.884, Z + .012); both(s => B(soft, slab(.058, .30, .086, .022), s * .931, 3.066, Z + .012));
  // the frame: two masts, what holds them apart, and the braces behind
  both(s => { B(steel, rod(P(s * .42, 2.98, .09), P(s * .42, high, .09), .036, 14)); B(steel, beam(P(s * .42, 3.9, .07), P(s * .88, 3.9, .05), .03, .03)); B(steel, beam(P(s * .42, 3.0, .07), P(s * .88, 3.0, .05), .03, .03)); B(steel, rod(P(s * .42, 4.25, .09), P(s * .42, high, 2.9), .028, 12)); B(steel, rod(P(s * .42, 4.4, .09), P(-s * .42, high - .5, .09), .016, 8)); }); for (const y of [3.02, 3.9, 4.4, high - .5]) B(steel, rod(P(-.42, y, .09), P(.42, y, .09), .026, 10)); B(steel, slab(.30, .28, .018, .004, 1), 0, 3.02, Z + .06); B(steel, rod(P(-1.5, high - .06, .09), P(1.5, high - .06, .09), .05, 12));
  B(iron, hose([P(.42, 4.4, .13), P(.40, 5.5, .5), P(.38, high, 1.4)], .006, 30, 5)); front.into(hoop); rear.into(hoop, true); return hoop;
}
// A plain basket on the side of a hall, with the wall at x: only something to look at. Shapes for join()
export function sideBasket(x, z, hex) {
  const e = Math.sign(x), b = x - e * 1.5, l = []; for (const s of [-1, 1]) l.push(bar([x, 3.75, z + s * .55], [b, 3.7, z + s * .45], .03, '#b9bdb9'), bar([x, 2.7, z + s * .55], [b, 3.15, z + s * .45], .03, '#b9bdb9')); l.push(block(.03, H, W, b, YC, z, '#e9eeee'));
  for (const [w, y] of [[1.75, 2.94], [1.75, 3.92], [.61, 3.07], [.61, 3.48]]) l.push(block(.01, .05, w, b - e * .018, y, z, hex)); for (const [y, h, d] of [[YC, 1, .85], [3.275, .41, .28]]) for (const s of [-1, 1]) l.push(block(.01, h, .05, b - e * .018, y, z + s * d, hex));
  l.push(tint(new THREE.TorusGeometry(.2376, .011, 8, 32).rotateX(Math.PI / 2).translate(b - e * .37, 3.048, z), '#db3f0b'), block(.16, .06, .16, b - e * .08, 3.02, z, '#db3f0b')); return l;
}
