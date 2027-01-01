// What stands between the lines and the boards: the scorer's table, half-way along the side with the benches, and a row of seats round the rest of the floor.
import * as THREE from 'three';
import { bottle, cap, chairParts, merge, pad } from './chairs.js';
import { buildFans, CREW, STAFF } from './fans.js';
import { ROW } from '../game/court.js';
import { HX } from './bowl.js';
import { TABLE } from './spill.js';
import { lin } from '../game/league.js';
const PITCH = .62, SIDE = ROW.x + .68, END = 17.08; // from seat to seat, and from the middle of the court to the seats along the side and at the ends
const LONG = TABLE.length, DEEP = .62, TOP = TABLE.top, DESK = ROW.x + .9, PLACES = 7; // the table: its length, depth and height, how far out the people behind it sit, and how many they are
// Every seat as { x, z, yaw, part }, in metres from the middle of the court. part: which stretch of the row, for leaving out what the camera can't see
export function places() {
  const out = []; for (let i = 0; i < 42; i++) { const z = (i - 20.5) * PITCH; if (Math.abs(Math.abs(z) - 4.65) > .35) out.push({ x: -SIDE, z, yaw: Math.PI / 2, part: z < -4.65 ? 0 : z < 4.65 ? 1 : 2 }); }
  for (const e of [-1, 1]) for (const s of [-1, 1]) for (let i = 0; i < 10; i++) out.push({ x: s * (ROW.gap + .4 + i * PITCH), z: e * END, yaw: e > 0 ? Math.PI : 0, part: e > 0 ? 3 : 4 }); return out;
}
export const crew = () => Array.from({ length: PLACES }, (_, i) => ({ x: DESK, z: (i - (PLACES - 1) / 2) * .84, yaw: -Math.PI / 2, part: 5 }));
// On a phone some of the bench's chairs, counted from half-way, have these light figures in them in place of the trainers of render/sideline.js
export const HELPERS = [1, 7, 8, 9];
// what somebody in the first row wears if he sits right behind a bench, with the staff and a few security men: x, z from the middle of the court, j: his seat. 0 for anybody else
export const behindBench = (x, z, j) => x < HX - .02 || Math.abs(z) < 3.4 || Math.abs(z) > 11.9 ? 0 : j % 4 === 3 ? CREW : STAFF[z > 0 ? 0 : 1];
const box = (w, h, d, x, y, z, turn = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (turn) g.rotateZ(turn); return g.translate(x, y, z); };
// The table, facing the floor. ledM: makes the material of a lit board. Returns arrow(way): who gets the ball next, 1 for the team attacking the end with z above 0 and -1 for the other
function buildTable(scene, zc, ledM, mat, rnd) {
  const x0 = ROW.x, mid = x0 + DEEP / 2, g = new THREE.Group(), add = (list, m) => { const k = new THREE.Mesh(merge(list), m); k.castShadow = k.receiveShadow = true; g.add(k); return k; }, body = [pad(DEEP + .06, .045, LONG + .08, .012).translate(mid, TOP, 0), box(.05, TOP - .06, LONG, x0 + .04, TOP / 2, 0)], paper = [], glass = [], steel = [];
  for (const s of [-1, 1]) body.push(box(DEEP - .04, TOP - .04, .05, mid, TOP / 2 - .01, s * (LONG / 2 - .03)));
  crew().forEach(({ z }, i) => {
    const y = TOP + .024; if (i % 2 === 0) { body.push(box(.24, .014, .34, mid + .06, y + .007, z), box(.012, .23, .34, mid - .10, y + .115, z, .30)); glass.push(new THREE.PlaneGeometry(.31, .20).rotateY(Math.PI / 2).rotateZ(.30).translate(mid - .092, y + .117, z)); } else { body.push(box(.20, .07, .30, mid - .02, y + .035, z, .16)); steel.push(new THREE.CylinderGeometry(.004, .005, .24, 6).rotateZ(-.5).translate(mid - .02, y + .16, z + .10)); body.push(new THREE.SphereGeometry(.021, 8, 6).translate(mid + .04, y + .27, z + .10)); }
    for (let k = 0; k < 2; k++) paper.push(new THREE.BoxGeometry(.297, .003 + k * .003, .21).rotateY((rnd() - .5) * .5).translate(mid + .12 + rnd() * .04, y + .002, z + .30 + k * .012)); if (rnd() < .7) paper.push(new THREE.CylinderGeometry(.036, .027, .10, 10).translate(mid - .12, y + .05, z - .28));
  });
  add(body, mat(.5, { color: 0x14161a })); add(paper, mat(.8, { color: 0xa8a8a2 })); add(steel, mat(.35, { color: 0x8d9298, metalness: .8 })); g.add(new THREE.Mesh(merge(glass), new THREE.MeshBasicMaterial({ color: new THREE.Color(.42, .56, .74) })));
  const front = new THREE.Mesh(new THREE.PlaneGeometry(LONG - .06, TOP - .14).rotateY(-Math.PI / 2).translate(x0 - .004, TOP / 2 + .012, 0), ledM(1.0, .25)); front.userData.lit = true; g.add(front);
  // the possession arrow stands in the middle of it
  const y = TOP + .15; g.add(new THREE.Mesh(pad(.10, .22, .62, .015).translate(x0 + .13, y, 0), mat(.5, { color: 0x0b0c0e }))); const lamps = [-1, 1].map(s => { const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), t = new THREE.Shape([[.04, -.022], [.15, -.022], [.15, -.07], [.27, 0], [.15, .07], [.15, .022], [.04, .022]].map(p => new THREE.Vector2(...p))); g.add(new THREE.Mesh(new THREE.ShapeGeometry(t).rotateY(-Math.PI / 2 * s).translate(x0 + .076, y, 0), m)); return m; });
  g.position.z = zc; scene.add(g); const arrow = way => lamps.forEach((m, i) => { if ((i ? 1 : -1) === way) m.color.setRGB(2.4, .16, .08); else m.color.setRGB(.05, .012, .01); }); arrow(0); return arrow;
}
// Returns { arrow, fans }. shade: how brightly the people are lit; plain: leave out the shadows; seated: how many of the seats are taken, 0 to 1; bench: the chairs of the two benches, if some are to be filled from here
export function buildCourtside(scene, zc, { team, fans, crowdU, ledM, shade, plain, bench, seated = .95 }, rnd) {
  const mat = (r, more = {}) => new THREE.MeshStandardMaterial({ roughness: r, envMapIntensity: .8, ...more }), arrow = buildTable(scene, zc, ledM, mat, rnd), rows = places(), desk = crew(), o = new THREE.Object3D(), c = new THREE.Color(), people = [], { seat, back, frame } = chairParts(true), parts = [merge([seat, back]), frame], looks = [mat(.6), mat(.35, { metalness: .8, color: 0x54585e })], [r, g, b] = lin(team.arena.seat);
  const at = (s, y = 0) => { o.position.set(s.x, y, s.z + zc); o.rotation.set(0, s.yaw, 0); o.updateMatrix(); return o.matrix; }, all = [...rows, ...desk]; for (let p = 0; p < 6; p++) { const l = all.filter(s => s.part === p); parts.forEach((q, k) => { const m = new THREE.InstancedMesh(q, looks[k], l.length); l.forEach((s, i) => { m.setMatrixAt(i, at(s)); if (!k) m.setColorAt(i, c.setRGB(r * .30 + .012, g * .30 + .012, b * .30 + .012)); }); m.castShadow = !plain; m.receiveShadow = true; scene.add(m); }); }
  for (const s of rows) if (rnd() < seated) people.push([s.x, .01, s.z + zc, s.yaw + (rnd() - .5) * .16, shade, s.part]); for (const s of desk) people.push([s.x, .01, s.z + zc, s.yaw + (rnd() - .5) * .10, shade * .9, s.part, CREW]);
  if (bench) for (const s of bench) if (HELPERS.includes(s.i)) people.push([s.x, .01, s.z + zc, s.yaw, shade * .9, 5, STAFF[s.e > 0 ? 0 : 1]]);
  // drinks on the floor by the seats: bottles, and paper cups under the chairs
  const mine = rows.filter(() => rnd() < .3), drink = [[bottle(), mat(.28, { transparent: true, opacity: .86, color: 0xb9c4cc })], [cap(), mat(.5, { color: 0xe8e8e8 })]].map(([q, m]) => { const k = new THREE.InstancedMesh(q, m, mine.length); scene.add(k); return k; }); mine.forEach(s => { const i = mine.indexOf(s), a = Math.sin(s.yaw), e = Math.cos(s.yaw), m = at({ x: s.x + a * .22 + e * .30, z: s.z + e * .22 - a * .30, yaw: rnd() * 6 }); for (const k of drink) k.setMatrixAt(i, m); });
  const sips = rows.filter(s => !mine.includes(s) && rnd() < .45), tub = new THREE.CylinderGeometry(.045, .032, .13, 10), cups = new THREE.InstancedMesh(tub, mat(.7), sips.length); sips.forEach((s, i) => { const a = Math.sin(s.yaw), e = Math.cos(s.yaw), w = rnd() < .5 ? -1 : 1; cups.setMatrixAt(i, at({ x: s.x + a * .16 + e * .26 * w, z: s.z + e * .16 - a * .26 * w, yaw: 0 }, .065)); if (rnd() < .5) c.setRGB(.60, .59, .56); else c.setRGB(.42, .025, .025); cups.setColorAt(i, c); }); scene.add(cups);
  return { arrow, fans: fans ? buildFans(scene, fans, people, crowdU, rnd, !plain) : null };
}
