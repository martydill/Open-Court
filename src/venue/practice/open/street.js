// A street: the road with its lines, kerbs, pavements, and what stands along it.
import * as THREE from 'three';
import { ground } from './surfaces.js';
import { streetLamp } from './furniture.js';
const g = v => [v, v, v], WHITE = g(.72), YELLOW = [.62, .40, .05], line = (H, x0, x1, z0, z1, c) => ground(H, 'road line', x0, x1, z0, z1, -.134, c);
export const DROP = -.14; // how far the road lies below the pavement
/* Runs along x with its middle at z = 0, from x0 to x1: turn it with Heap.at. road: its width, walk: of the pavement on either side (0 for none). crossings: x of each zebra. lanes: a yellow line down the middle.
   lamps: metres between street lamps, on the sides in lampSides */
export function street(H, x0, x1, { road = 11, walk = [4, 4], crossings = [], lamps = 0, lampSides = [1, -1], parking = true, R, signals = [] } = {}) {
  const w = road / 2; ground(H, 'road', x0, x1, -w, w, DROP, g(.62)); [1, -1].forEach((e, i) => { const a = walk[i]; if (!a) return; ground(H, 'walk', x0, x1, Math.min(e * w, e * (w + a)), Math.max(e * w, e * (w + a)), 0, [1.35, 1.32, 1.25]); H.at(0, 0, e * (w - .06), 0, () => H.box('stone', (x0 + x1) / 2, DROP, 0, x1 - x0, .145, .20, { c: g(.75), skip: 'dlr', foot: .7 })); for (let x = x0 + 6; x < x1; x += 21) H.box('iron', x, DROP - .001, e * (w - .42), .9, .012, .42, { c: g(.03) }); });
  for (const s of [-.11, .11]) line(H, x0, x1, s - .05, s + .05, YELLOW); if (parking) for (const e of [-1, 1]) { line(H, x0, x1, e * (w - 2.3) - .05, e * (w - 2.3) + .05, WHITE); }
  for (const c of crossings) for (let z = -w + .5; z < w - .3; z += .95) { line(H, c - 1.6, c + 1.6, z, z + .48, WHITE); } for (const c of crossings) for (const e of [-1, 1]) line(H, c + e * 3 - .2, c + e * 3 + .2, e > 0 ? .3 : -w + .3, e > 0 ? w - .3 : -.3, WHITE);
  for (let x = x0 + 9; x < x1; x += 17 + R() * 9) { const z = (R() - .5) * 4; H.shape('iron', new THREE.CylinderGeometry(.36, .36, .012, 22).translate(x, DROP + .006, z), { c: g(.07) }); if (R() < .6) ground(H, 'road', x + 3, x + 5 + R() * 4, z - 1.2, z + .5, DROP + .004, g(.36)); } // covers, and patches where it was dug up
  if (lamps) for (let x = x0 + lamps / 2, i = 0; x < x1; x += lamps, i++) for (const e of lampSides) streetLamp(H, x + (e > 0 ? 0 : lamps / 2), e * (w + .55), e > 0 ? Math.PI : 0);
  for (const [x, e] of signals) signal(H, x, e * (w + .5), e);
}
// traffic lights on an arm over the road, on the side e of it
function signal(H, x, z, e) { const c = [.05, .06, .05]; H.rod('iron', [x, 0, z], [x, 5.4, z], .09, { c, sides: 10, end: .07 }).rod('iron', [x, 5.2, z], [x, 5.7, z - e * 4.6], .055, { c, sides: 8 }); for (const [q, y] of [[2.6, 4.55], [4.4, 4.75], [.05, 2.5]]) { const Z = z - e * q; for (const f of [1, -1]) { H.box('paint', x + f * .16, y, Z, .22, .92, .32, { c: [.40, .28, .02], skip: '' }); [[.5, .03, .02], [.06, .05, .01], [.02, .12, .05]].forEach((k, i) => H.shape(i === 0 ? 'lamp' : 'paint', new THREE.CylinderGeometry(.10, .10, .02, 14).rotateZ(Math.PI / 2).translate(x + f * .28, y + .76 - i * .29, Z), { c: i === 0 ? [1, .08, .05] : k })); } } }
// a sign on a post. rows: [colour, height, width] plates
export function post(H, x, z, ry, plates, h = 2.6) { H.at(x, 0, z, ry, () => { H.rod('metal', [0, 0, 0], [0, h, 0], .028, { c: g(.42), sides: 6 }); let y = h - .02; for (const [c, a, w] of plates) { y -= a; H.box('paint', 0, y, .035, w, a - .03, .012, { c, skip: '' }).box('paint', 0, y + .03, .043, w - .06, a - .09, .004, { c: c.map(v => v * .8 + .1), skip: 'b' }); } }); }
