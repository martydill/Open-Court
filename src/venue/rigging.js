// Steel and fittings share a draw call. Each bank of floodlights is an
// instance of one fixture. Only the lenses and the marker strips bloom.
import { DROP, INNER, OUTER, SPACING, END } from './banks.js';
import * as THREE from 'three';
import { bar, block, join, tint } from './practice/site.js';

const STEEL = [.052, .063, .078], EDGE = [.14, .16, .19], BLACK = [.012, .014, .019];
const metal = (g, c) => tint(g, c, (x, y, z, [nx, ny, nz]) => .68 + .36 * nx - .35 * ny + .25 * nz);
const painted = () => new THREE.MeshBasicMaterial({ vertexColors: true });

function floodlight(warm) {
  // Local +Z points at the floor. Cooling fins behind the housing, deep
  // reflectors and a lip in front keep its back and sides dark.
  const parts = [metal(block(1.38, .79, .23, 0, 0, 0), BLACK)];
  for (const s of [-1, 1]) {
    parts.push(metal(block(1.42, .045, .32, 0, s * .4, .04), EDGE));
    parts.push(metal(block(.05, .77, .32, s * .69, 0, .04), STEEL));
  }
  for (let j = -4; j <= 4; j++) parts.push(metal(block(.05, .7, .09, j * .145, 0, -.15), STEEL));
  const lens = warm.map(v => (v * .7 + .3) * 34);
  for (const y of [-.185, .185]) for (const x of [-.495, -.165, .165, .495]) {
    const cup = new THREE.CylinderGeometry(.161, .125, .065, 10, 1, true).rotateX(Math.PI / 2).translate(x, y, .14);
    parts.push(metal(cup, [.85, .88, .93]), tint(new THREE.CircleGeometry(.147, 10).translate(x, y, .16), lens));
  }
  return join(parts);
}

export function buildRig(scene, zc, H, warm, club, roof) {
  const steel = [], lights = [], material = painted();
  const beam = (a, b, r = .035, color = STEEL) => steel.push(metal(bar(a, b, r, null, 5), color));
  const box = (w, h, d, x, y, z, c = STEEL) => steel.push(metal(block(w, h, d, x, y, z), c));
  const markers = club.map((v, i) => .26 * warm[i] + v * 1.9);
  for (const x of [-OUTER, -INNER, INNER, OUTER]) {
    const outer = Math.abs(x) === OUTER;
    // Service deck with a guard rail on each side, triangular web below.
    box(.86, .09, 45, x, H + 1.08, 0);
    for (const s of [-1, 1]) {
      for (const y of [0, 1.04, 1.58, 2.02]) box(.07, y < 1.5 ? .105 : .048, 45, x + s * .39, H + y, 0);
      for (let i = 0; i < 30; i++) {
        const z = -22.5 + i * 1.5, y = i % 2;
        beam([x + s * .39, H + y, z], [x + s * .39, H + 1 - y, z + 1.5], .038, EDGE);
        if (!y) box(.045, 1, .045, x + s * .39, H + 1.55, z);
      }
    }
    for (let z = -END; z <= END; z += SPACING) {
      box(.95, .12, .18, x, H, z);
      box(.12, .45, .12, x, H - .25, z);
      lights.push([x, H - DROP, z]);
      if (outer && z < END) {
        box(.12, .45, .12, x, H - .25, z + SPACING / 2);
        lights.push([x, H - DROP, z + SPACING / 2]);
        steel.push(block(.06, .07, 4.8, x - Math.sign(x) * .44, H + 1.03, z + SPACING / 2, markers));
      }
      if (z % 10 === 0) beam([x, H + 1, z], [x, H + 10, z], .037);
    }
  }
  for (let z = -20; z <= 20; z += roof === 'truss' ? 5 : 10) {
    for (const y of [0, 1]) box(29, .135, .16, 0, H + y, z);
    for (let x = -14; x < 14; x += 2) {
      const y = Math.abs(x / 2) % 2;
      beam([x, H + y, z], [x + 2, H + 1 - y, z], .049, EDGE);
    }
  }
  // Four suspended line arrays. The bottom cabinets aim further down.
  for (const s of [-1, 1]) for (const e of [-1, 1]) {
    const x = 9.7 * s, z = 10 * e;
    for (const d of [-.45, .45]) beam([x + d, H, z], [x + d, H - .85, z], .026, EDGE);
    for (let i = 0; i < 6; i++) {
      const cabinet = join([metal(block(1.17, .265, .64, 0, 0, 0), BLACK),
        metal(block(1.08, .21, .04, 0, 0, .327), STEEL),
        block(.07, .024, .01, .42, -.06, .35, markers)]);
      cabinet.rotateX(.12 + i * .10).rotateY(Math.atan2(-x, -z)).translate(x, H - 1 - i * .29, z + e * .012 * i * i);
      steel.push(cabinet);
    }
  }
  const truss = new THREE.Mesh(join(steel), material);
  truss.position.z = zc; scene.add(truss);
  const banks = new THREE.InstancedMesh(floodlight(warm), material, lights.length), o = new THREE.Object3D();
  lights.forEach(([x, y, z], i) => {
    o.position.set(x, y, z + zc); o.lookAt(x * .19, 0, z * .6 + zc); o.updateMatrix(); banks.setMatrixAt(i, o.matrix);
  });
  scene.add(banks);
  // A sphere around either spans most of the court. Both stay overhead and cast no shadows.
  const steelBox = new THREE.Box3().setFromObject(truss), lightBox = new THREE.Box3().setFromObject(banks);
  return frustum => {
    truss.visible = frustum.intersectsBox(steelBox);
    banks.visible = frustum.intersectsBox(lightBox);
  };
}

// Keep the suspension with the video board so both clear the overhead camera.
export function hang(board, H) {
  const cables = [];
  for (const x of [-1.7, 1.7]) for (const z of [-1.7, 1.7]) {
    cables.push(metal(bar([x, 1, z], [1.6 * x, H, 0], .045), EDGE),
      metal(block(.25, .54, .27, 1.6 * x, H - .24, 0), STEEL));
  }
  board.add(new THREE.Mesh(join(cables), painted()));
}
