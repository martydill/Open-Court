// The team benches: a row of padded folding chairs along the touchline for each side, and the things that collect round them.
import * as THREE from 'three';
import { canvas, ctex } from '../art/canvas.js';
import { logo } from '../art/logos.js';
import { lin, lum } from '../game/league.js';
import { seatRows } from './rows.js';
import { ROW } from '../game/court.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const SEAT = .485, CHAIRS = 11; // SEAT: how high the cushion is
const PITCH = .735, FIRST = 3.75, LINE = ROW.x + .63; // from chair to chair, from half-way to the nearest one, and from the middle of the court
// a cushion: a box with round edges and a slight crown
export function pad(w, h, d, r, crown = 0, fine = 2) { const g = new THREE.BoxGeometry(w, h, d, 4 * fine, 2 * fine, 4 * fine), P = g.attributes.position, p = V(0, 0, 0), q = V(0, 0, 0); for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i); q.set(THREE.MathUtils.clamp(p.x, r - w / 2, w / 2 - r), THREE.MathUtils.clamp(p.y, r - h / 2, h / 2 - r), THREE.MathUtils.clamp(p.z, r - d / 2, d / 2 - r)); p.sub(q); if (p.lengthSq() > 0) p.setLength(r); p.add(q); if (p.y > 0) p.y += crown * (1 - (2 * p.x / w) ** 2) * (1 - (2 * p.z / d) ** 2); P.setXYZ(i, p.x, p.y, p.z); } g.computeVertexNormals(); return g; }
const tube = (pts, r = .0115, plain) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p)), false, 'catmullrom', .12), plain ? 5 : 9, r, plain ? 4 : 6);
export function merge(list) { const P = [], N = [], U = [], I = []; for (const g of list) { const o = P.length / 3; P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); U.push(...g.attributes.uv.array); I.push(...Array.from(g.index.array, i => i + o)); g.dispose(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g; }
// several shapes as one, each in its own colour: [[geometry, [r, g, b]], ...]
export function mixed(list) { const n = list.map(([g]) => g.attributes.position.count), out = merge(list.map(([g]) => g)), c = []; list.forEach(([, k], i) => { for (let j = 0; j < n[i]; j++) c.push(...k); }); out.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return out; }
const BACK = { y: SEAT + .335, z: -.262, tilt: -.21 }; // the backrest: its middle and how far it leans
// plain: with fewer triangles, for chairs there are many of
export const chairParts = plain => {
  const fine = plain ? 1 : 2, bar = (p, r) => tube(p, r, plain), seat = pad(.47, .075, .46, .032, .010, fine).translate(0, SEAT - .040, 0), back = pad(.455, .35, .052, .024, 0, fine).rotateX(BACK.tilt).translate(0, BACK.y, BACK.z), frame = []; for (const s of [-1, 1]) { const x = .243 * s; frame.push(bar([[x, .01, .235], [x, SEAT - .06, -.10], [x, SEAT + .12, -.225], [x * .93, SEAT + .47, -.300]]), bar([[x * .93, .01, -.255], [x * .93, SEAT - .085, .165], [x * .93, SEAT - .085, .20]])); for (const z of [.235, -.255]) frame.push(new THREE.CylinderGeometry(.017, .019, .028, 8).translate(z > 0 ? x : x * .93, .014, z)); }
  frame.push(bar([[-.243, .16, .125], [.243, .16, .125]], .009), bar([[-.226, .16, -.125], [.226, .16, -.125]], .009), bar([[-.226, SEAT + .47, -.300], [0, SEAT + .49, -.303], [.226, SEAT + .47, -.300]])); return { seat, back, frame: merge(frame) };
};
export const bottle = () => merge([new THREE.CylinderGeometry(.034, .036, .15, 14).translate(0, .075, 0), new THREE.CylinderGeometry(.020, .034, .035, 14).translate(0, .1675, 0)]), cap = () => merge([new THREE.CylinderGeometry(.021, .022, .026, 12).translate(0, .197, 0), new THREE.CylinderGeometry(.007, .010, .026, 8).translate(0, .222, 0)]);
// a towel folded over twice, sagging a little at the corners
const folded = () => { const g = merge([0, 1, 2].map(i => pad(.30 - i * .012, .016, .21 - i * .010, .007).translate(i * .004, .009 + i * .0155, -i * .003))), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, P.getY(i) - .020 * Math.max(0, Math.abs(P.getX(i)) / .15 - .72) + .0025 * Math.sin(P.getX(i) * 40 + P.getZ(i) * 25)); g.computeVertexNormals(); return g; };
// sides: [{ team, e }] with e 1 or -1, which half of the touchline. Returns the chairs as { x, z, yaw, h, e, i }, i counting from half-way, with z from the middle of the court, and a `leave` for each side saying which are empty
export function buildChairs(scene, zc, sides, rnd) {
  const { seat, back, frame } = chairParts(), o = new THREE.Object3D(), seats = [], tint = t => { const c = lum(t.col[0]) > .55 ? t.col[1] : t.col[0]; return lin(c); }; const mat = (rough, more = {}) => new THREE.MeshStandardMaterial({ roughness: rough, envMapIntensity: .8, ...more });
  // one mesh for each side, so that a bench out of the picture or away from a lamp's shadows costs nothing. room: what everything on that side lies within
  const room = sides.map(({ e }) => new THREE.Sphere(V(LINE, .5, zc + e * (FIRST + (CHAIRS - 1) / 2 * PITCH)), CHAIRS / 2 * PITCH + 1)), mk = (g, m, count, k, cast = true) => { const q = new THREE.InstancedMesh(g, m, count); q.castShadow = cast; q.receiveShadow = true; q.boundingSphere = room[k]; scene.add(q); return q; }, each = (g, m, count) => sides.map((_, k) => mk(g, m, count, k)), cloth = mat(.62), S = each(seat, cloth, CHAIRS), B = each(back, cloth, CHAIRS), F = each(frame, mat(.32, { metalness: .85, color: 0x9aa0a6 }), CHAIRS), c = new THREE.Color();
  const badges = sides.map(({ team }, k) => { const dark = lum(lum(team.col[0]) > .55 ? team.col[1] : team.col[0]) < .36, t = ctex(canvas(256, 192, (g, w, h) => { g.clearRect(0, 0, w, h); logo(g, team, w / 2, 78, 118); g.fillStyle = dark ? '#f4f4f1' : '#14161a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `34px "${team.kit.font}", Anton, Impact, sans-serif`; g.fillText(team.nick.toUpperCase(), w / 2, 164, 210); })), m = mk(new THREE.PlaneGeometry(.36, .27), mat(.6, { map: t, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }), CHAIRS * 2, k, false); return m; });
  sides.forEach(({ team, e }, k) => { const [r, g, b] = tint(team); for (let i = 0; i < CHAIRS; i++) { const x = LINE + (rnd() - .5) * .03, z = e * (FIRST + i * PITCH) + (rnd() - .5) * .03, yaw = -Math.PI / 2 + (rnd() - .5) * .07; seats.push({ x, z, yaw, h: SEAT, e, i }); o.position.set(x, 0, z + zc); o.rotation.set(0, yaw, 0); o.scale.setScalar(1); o.updateMatrix(); for (const q of [S, B, F]) q[k].setMatrixAt(i, o.matrix); const v = .72 + rnd() * .12; c.setRGB(Math.max(.012, r * v), Math.max(.012, g * v), Math.max(.012, b * v)); S[k].setColorAt(i, c); B[k].setColorAt(i, c);
      for (const s of [1, -1]) { const p = new THREE.Object3D(); p.rotation.set(BACK.tilt, 0, 0); p.position.set(0, BACK.y, BACK.z); if (s < 0) p.rotateY(Math.PI); p.translateZ(.0268); p.updateMatrix(); badges[k].setMatrixAt(i * 2 + (s < 0 ? 1 : 0), p.matrix.premultiply(o.matrix)); } } });
  // ---- the clutter: a bottle by most chairs, towels on the empty ones, and a drinks cooler at the far end
  const many = CHAIRS * 2, bots = each(bottle(), mat(.28, { transparent: true, opacity: .86 }), many), tops = each(cap(), mat(.5), many), tows = each(folded(), mat(.96), CHAIRS);
  // Keep only real bottles in the draw range, with each cap at the same index.
  for (const m of [...bots, ...tops]) m.count = 0;
  seats.forEach((s, j) => {
    const k = Math.floor(j / CHAIRS), bot = bots[k], top = tops[k], [r, g, b] = tint(sides[k].team);
    for (let q = 0; q < 2; q++) {
      if (rnd() > (q ? .22 : .72)) continue;
      const at = bot.count++, side = rnd() < .5 ? -1 : 1;
      top.count = bot.count; o.position.set(s.x - .12 + rnd() * .25, 0, s.z + zc + side * (.31 + rnd() * .05)); o.rotation.set(0, rnd() * 6, 0); if (q && rnd() < .4) { o.rotation.set(Math.PI / 2, 0, rnd() * 6); o.position.y = .036; } o.scale.setScalar(.95 + rnd() * .12); o.updateMatrix();
      bot.setMatrixAt(at, o.matrix); top.setMatrixAt(at, o.matrix); const w = rnd() < .5; bot.setColorAt(at, c.setRGB(...(w ? [.55, .60, .64] : [r * .9 + .02, g * .9 + .02, b * .9 + .02]))); top.setColorAt(at, c.setRGB(...(w ? [r + .02, g + .02, b + .02] : [.6, .6, .6])));
    }
  });
  // a table at the far end with a big bright drinks cooler, cups and a pile of towels on it, and a chest of ice beside it
  const crate = sides.map(({ team, e }) => {
    const z = e * (FIRST + CHAIRS * PITCH + .34), loud = lin([team.col[1], team.col[2], team.col[0]].find(q => lum(q) > .10 && lum(q) < .55) || '#ff6a13'), l = [], add = (geo, c, x, y, w = 0) => l.push([geo.translate(x, y, w * e), c]), white = [.76, .76, .73], dark = [.008, .009, .011], drum = (r, h, r2 = r, n = 28) => new THREE.CylinderGeometry(r, r2, h, n);
    add(pad(.48, .46, .92, .015), dark, 0, .23); add(drum(.205, .46, .19), loud, 0, .71, -.20); add(drum(.212, .065), white, 0, .965, -.20); add(drum(.035, .04, .05, 14), white, 0, 1.015, -.20); add(drum(.197, .05, .195), white, 0, .60, -.20); add(drum(.016, .08, .016, 8).rotateZ(Math.PI / 2), dark, -.215, .535, -.20);
    for (let i = 0; i < 6; i++) add(drum(.038, .10, .028, 12), white, -.17 + (i % 2) * .09, .51, .09 + (i >> 1) * .085); for (let i = 0; i < 4; i++) add(pad(.21, .036, .26, .015), i % 2 ? white : loud, .10, .48 + i * .036, .27); add(pad(.36, .30, .52, .03), loud, .02, .15, .80); add(pad(.38, .06, .54, .02), white, .02, .325, .80);
    const m = new THREE.Mesh(mixed(l), mat(.45, { vertexColors: true })); m.castShadow = m.receiveShadow = true; m.position.set(LINE + .08, 0, z + zc); scene.add(m); return m;
  });
  // towels lie on some of the chairs nobody is using
  const leave = (k, empty) => {
    const [r, g, b] = tint(sides[k].team), tow = tows[k];
    tow.count = 0;
    for (let i = 0; i < CHAIRS; i++) {
      if (!empty.has(i) || (i * 7 + k * 3) % 5 > 2) continue;
      const s = seats[k * CHAIRS + i], at = tow.count++;
      o.position.set(s.x - .02, SEAT + .004, s.z + zc + ((i * 13) % 5 - 2) * .012);
      o.rotation.set(0, s.yaw + ((i * 29) % 7 - 3) * .10, 0); o.scale.setScalar(1); o.updateMatrix();
      tow.setMatrixAt(at, o.matrix);
      tow.setColorAt(at, (i * 3 + k) % 4 ? c.setRGB(.60, .60, .58) : c.setRGB(r * .8 + .01, g * .8 + .01, b * .8 + .01));
    }
    tow.visible = tow.count > 0;
    if (tow.visible) tow.instanceMatrix.needsUpdate = tow.instanceColor.needsUpdate = true;
  };
  sides.forEach((_, k) => leave(k, new Set(Array.from({ length: CHAIRS }, (_, i) => i)))); return { seats, leave, crate, lit: [cloth] };
}

// The first rows can empty out during a celebration. One instanced shell
// per place keeps the seat and its back visible when the fan leaves.
export function bowlChairs(scene, seats, color) {
  if (!seats.length) return;
  const back = new THREE.BoxGeometry(.49, .51, .064, 1, 2, 1);
  const p = back.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > .1) p.setX(i, p.getX(i) * .84);
  const fabric = color.map(v => .012 + v * .52), frame = [.016, .020, .025];
  const g = mixed([
    [back.rotateX(-.14).translate(0, .72, -.226), fabric],
    [new THREE.BoxGeometry(.48, .072, .40).translate(0, .438, .025), fabric.map(v => v * .72)],
    [new THREE.BoxGeometry(.28, .43, .095).translate(0, .22, -.088), frame],
    [new THREE.BoxGeometry(.034, .043, .37).translate(.259, .63, .002), frame]
  ]);
  const material = new THREE.MeshBasicMaterial({ vertexColors: true });
  const matrices = new Float32Array(16 * seats.length), colors = new Float32Array(3 * seats.length);
  const o = new THREE.Object3D();
  seats.forEach(([x, y, z, yaw, light], i) => {
    o.position.set(x, y + .02, z); o.rotation.y = yaw; o.updateMatrix();
    o.matrix.toArray(matrices, i * 16);
    colors.fill(light, i * 3, i * 3 + 3);
  });
  const centre = (v, i) => v.set(seats[i][0], seats[i][1] + .5, seats[i][2]);
  return seatRows(scene, seats.length, centre, new THREE.Vector3(.5, .6, .5), [matrices, colors], () => {
    const mesh = new THREE.InstancedMesh(g, material, seats.length);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(colors.length), 3);
    return { mesh, buffers: [mesh.instanceMatrix, mesh.instanceColor] };
  });
}
