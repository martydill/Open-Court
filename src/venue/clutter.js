// What people leave lying about beside the court: the photographers' cushions and cases, a rack of balls, road cases, cables, and the kit bags by the benches.
import * as THREE from 'three';
import { mixed, pad } from './chairs.js';
import { HX, HZ, SX, SZ } from './bowl.js';
import { CT, ROW } from '../game/court.js';
import { lin, lum } from '../game/league.js';
const BLACK = [.012, .013, .015], GRAY = [.055, .058, .064], STEEL = [.42, .44, .46], WHITE = [.55, .55, .53];
export const box = (w, h, d, x, y, z, r = .012) => pad(w, h, d, Math.min(r, w / 2, h / 2, d / 2), 0, 1).translate(x, y, z), rod = (r, l, x, y, z, axis = 'y', r2 = r, n = 14) => { const g = new THREE.CylinderGeometry(r2, r, l, n); if (axis === 'x') g.rotateZ(Math.PI / 2); if (axis === 'z') g.rotateX(Math.PI / 2); return g.translate(x, y, z); };
const cable = (pts, r = .011) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, r, z))), pts.length * 6, r, 5);
// a hard case with ribs, clasps and a handle. Its middle is over 0, 0 and its front faces z
const hard = (w, h, d, c = BLACK) => [[box(w, h, d, 0, h / 2, 0, .022), c], ...[-.3, .3].flatMap(k => [[box(.035, h + .008, d + .014, k * w, h / 2, 0, .006), GRAY], [box(.05, .05, .02, k * w, h * .62, d / 2 + .008, .006), STEEL]]), [rod(.011, w * .28, 0, h * .58, d / 2 + .034, 'x'), GRAY]];
// a road case: black panels with metal edges, on wheels
const road = (w, h, d) => { const l = [[box(w, h, d, 0, h / 2 + .09, 0, .008), BLACK]]; for (const s of [-1, 1]) for (const t of [-1, 1]) { l.push([box(.028, h, .028, s * (w / 2 - .008), h / 2 + .09, t * (d / 2 - .008), .004), STEEL], [box(w, .028, .028, 0, h / 2 + .09 + s * (h / 2 - .008), t * (d / 2 - .008), .004), STEEL], [box(.028, .028, d, s * (w / 2 - .008), h / 2 + .09 + t * (h / 2 - .008), 0, .004), STEEL], [rod(.045, .035, s * (w / 2 - .10), .045, t * (d / 2 - .10), 'x'), GRAY]); } l.push([box(.12, .09, .012, -w * .2, h * .55 + .09, d / 2 + .004, .003), STEEL], [box(.12, .09, .012, w * .2, h * .55 + .09, d / 2 + .004, .003), STEEL], [box(.30, .16, .006, 0, h * .35 + .09, d / 2 + .003, .002), WHITE]); return l; };
const bag = c => [[pad(.62, .27, .30, .11, .02).translate(0, .135, 0), c], [box(.60, .012, .02, 0, .278, 0, .004), GRAY], ...[-.17, .17].map(x => [new THREE.TorusGeometry(.085, .010, 6, 14, Math.PI).translate(x, .25, .06), BLACK]), ...[-.17, .17].map(x => [box(.03, .27, .308, x, .137, 0, .006), BLACK])];
const put = (list, x, z, yaw = 0, y = 0) => list.map(([g, c]) => [g.rotateY(yaw).translate(x, y, z), c]);
// sits: where the photographers are, as { x, z, yaw }; cushion: how high they sit. rnd: dice
export function buildClutter(scene, zc, { team, away, sits, cushion, plain }, rnd) {
  // Keep each corner and baseline small enough to cull independently in the scene, reflection and shadows.
  const end = () => ({ corner: [], baseline: [], bench: [] }), near = end(), far = end(), side = z => z > 0 ? near : far;
  const g = new THREE.Group(), club = t => { const c = lin(lum(t.col[0]) > .55 ? t.col[1] : t.col[0]); return c.map(v => v * .8 + .008); }, balls = [];
  sits.forEach((s, i) => { const all = side(s.z).baseline; all.push(...put([[pad(.44, cushion - .01, .40, .03, .008).translate(0, cushion / 2, 0), i % 3 ? GRAY : club(team)]], s.x, s.z, s.yaw)); if (i % 2 === 0) all.push(...put(hard(.40, .30, .17, i % 4 ? BLACK : [.10, .085, .05]), s.x + .52, s.z + Math.sign(s.z) * .10, s.yaw + (rnd() - .5) * .5)); else all.push(...put([[rod(.036, .20, 0, .10, 0), BLACK], [rod(.040, .05, 0, .215, 0), WHITE]], s.x - .36, s.z - Math.sign(s.z) * .05)); }); // a cushion each, and beside it a case or a spare lens
  // the corners on the far side from the benches: balls on a rack in one, road cases in the other, both against the boards
  const R = 1.72, q = Math.SQRT1_2, at = (e, w, r = R) => [-(SX + r * q) - w * q, e * (SZ + r * q - w * q)], turn = e => e > 0 ? Math.PI * .75 : Math.PI * .25;
  { const [x, z] = at(1, 0), l = []; for (const s of [-.70, .70]) { for (const d of [-.13, .13]) l.push([rod(.016, 1.06, s, .60, d), STEEL]); l.push([rod(.045, .03, s, .045, .13, 'x'), BLACK], [rod(.045, .03, s, .045, -.13, 'x'), BLACK], [rod(.014, .26, s, .09, 0, 'z'), STEEL], [rod(.014, .26, s, 1.12, 0, 'z'), STEEL]); } for (const y of [.30, .66, 1.02]) for (const d of [-.085, .085]) l.push([rod(.012, 1.40, 0, y, d, 'x'), STEEL]); near.corner.push(...put(l, x, z, turn(1))); const c = Math.cos(turn(1)), s = Math.sin(turn(1)); for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) if (i * 5 + j !== 13) { const u = (j - 2) * .262; balls.push([x + c * u, .30 + .082 + i * .36, z - s * u]); } }
  { const a = at(-1, .42), b = at(-1, -.52); far.corner.push(...put(road(.86, .58, .52), a[0], a[1], turn(-1)), ...put(road(.60, .40, .46), b[0], b[1], turn(-1) + .12), ...put(hard(.50, .20, .36), a[0], a[1], turn(-1) + .2, .69)); }
  // cables from each television man to the boards, with a spare coil, and from the base of each basket
  for (const e of [-1, 1]) { const { corner, baseline } = side(e), x = -(ROW.x - .15), z = CT.Z + 1.05; corner.push([cable([[x - .05, e * (z + .15)], [x - .30, e * (z + .05)], [x - .55, e * (z - .22)], [x - .62, e * (z - .55)], [x - .95, e * (z - .75)], [-HX + .04, e * (z - .80)]]), BLACK]); for (let i = 0; i < 3; i++) corner.push([new THREE.TorusGeometry(.17 + i * .014, .011, 5, 22).rotateX(Math.PI / 2).translate(x - .62 + i * .012, .012 + i * .017, e * (z + .02)), BLACK]);
    baseline.push([cable([[.42, e * 16.7], [.60, e * 17.0], [.52, e * 17.35], [.80, e * (HZ + .1)]]), BLACK], [cable([[-.42, e * 16.8], [-.55, e * 17.1], [-.42, e * (HZ + .1)]]), BLACK]); }
  // kit bags by the staff at the end of each bench, one on top of the other
  for (const [t, e] of [[team, 1], [away, -1]]) { const { bench } = side(e); bench.push(...put(bag(club(t)), HX - .30, e * 13.62, Math.PI / 2 + .1), ...put(bag(BLACK.map(v => v * 1.6)), HX - .34, e * 14.32, Math.PI / 2 - .12)); if (!plain) bench.push(...put(bag(club(t)), HX - .28, e * 13.95, Math.PI / 2, .25)); }
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, envMapIntensity: .8 });
  for (const section of [near, far]) for (const parts of Object.values(section)) {
    const m = new THREE.Mesh(mixed(parts), material); m.castShadow = !plain; m.receiveShadow = true; g.add(m);
  }
  const o = new THREE.Object3D(), b = new THREE.InstancedMesh(new THREE.SphereGeometry(CT.B, 18, 12), new THREE.MeshStandardMaterial({ map: seams(), roughness: .62, envMapIntensity: .6 }), balls.length); balls.forEach(([x, y, z], i) => { o.position.set(x, y, z); o.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6); o.updateMatrix(); b.setMatrixAt(i, o.matrix); }); b.castShadow = !plain; g.add(b); g.position.z = zc; scene.add(g); return g;
}
// leather with black seams, enough for a ball that is only ever seen from across the floor
function seams() { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#c4571f'; g.fillRect(0, 0, 256, 128); g.strokeStyle = '#17110d'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 64); g.lineTo(256, 64); for (const x of [2, 128]) { g.moveTo(x, 0); g.lineTo(x, 128); } for (const x of [64, 192]) { g.moveTo(x - 34, 0); g.bezierCurveTo(x - 20, 40, x - 20, 88, x - 34, 128); g.moveTo(x + 34, 0); g.bezierCurveTo(x + 20, 40, x + 20, 88, x + 34, 128); } g.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
