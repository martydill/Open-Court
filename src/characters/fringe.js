// Face-framing locks. The hairline follows the same skull bend as the
// scalp. The ends hang independently of the tie at the back of the head.
import * as THREE from 'three';
import { sm, TAU } from '../math.js';
import { dice } from './complexion.js';
import { fringeStyle } from './barber.js';

// Distances in metres. The plait keeps the three main locks together
// until the last crossing. Its loose fibres can still escape the braid.
const LOCKS = {
  temple: { steps: 6, thick: 3, loose: 9, radius: .00076, spread: .0021, swing: .0021, taper: .28 },
  plait: { steps: 33, thick: 3, loose: 6, radius: .00153, spread: .0018, swing: .0010, taper: .87 },
  curl: { steps: 24, thick: 7, loose: 26, radius: .00086, spread: .0027, swing: .0057, taper: .86 },
  part: { steps: 13, thick: 13, loose: 52, radius: .00041, spread: .0028, swing: .0016, taper: .10 }
};

// Guide points in the shared head space, in millimetres. Leave the root
// buried in the combed hair and turn around the outside of the brow.
function guide({ style, part, length, wave }, side, drop, layer, bend) {
  const x = part * 380 * side, low = Math.min(1796, 1910 - 1000 * length * drop);
  const temple = style === 'temple';
  const points = temple ? [
    [62, 1916, 43], [73, 1897, 53], [78, 1877, 50],
    [81, 1859, 46], [78, 1836 - wave * 30, 52]
  ] : style === 'part' ? [
    [33 + x, 1957, 60],
    [38 + x + layer * 10, 1954, 86 - .5 * x - layer * 14],
    [49 + x + layer * 10, 1930 + layer * 9, 101 - .64 * x - layer * 20],
    [64 + 7 * layer, 1906 + layer * 10, 97 - layer * 28],
    [75 + 6 * layer, 1882 + layer * 8, 89 - layer * 39],
    [86 + wave * 4, 1842, 72 - layer * 35], [80 + 7 * wave, low, 65 - layer * 24]
  ] : [
    [38, 1950, 55], [45, 1945, 91], [52, 1920, 109],
    [64, 1892, 110], [72, 1852, 102], [77, 1819, 88], [72, low, 87]
  ];
  return new THREE.CatmullRomCurve3(points.map(([x, y, z]) => {
    const p = bend([side * x / 1000, y / 1000, z / 1000]);
    return new THREE.Vector3(...p);
  }));
}

// Sweep each bundle as overlapping slender locks. The fine strands
// separate from the main locks at slightly different lengths.
export function fringe(p, bend, small) {
  const cut = fringeStyle(p);
  if (!cut) return null;
  const locks = LOCKS[cut.style], { thick, swing, taper } = locks;
  const braid = cut.style === 'plait', temple = cut.style === 'temple', part = cut.style === 'part', curl = cut.style === 'curl';
  const steps = (small ? 1 : 2) * locks.steps, loose = small ? 0 : locks.loose;
  const pos = [], normal = [], color = [], uv = [], flow = [], index = [], sway = [], lift = [];
  const turn = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), n = new THREE.Vector3();
  for (const side of [-1, 1]) {
    const r = dice(p, 973 + side), drop = .89 + .22 * r();
    const frequency = TAU * (3.75 + cut.wave + .65 * r()), phase = r() * TAU;
    // A loose part falls in overlapping groups. The high group sweeps
    // behind the temple, the low one falls in front of the ear.
    const layers = part ? [.06 + .23 * r(), .53 + .13 * r(), .94] : [0];
    const curves = layers.map(layer => guide(cut, side, drop, layer, bend));
    for (let j = 0; j < thick + loose; j++) {
      const fine = j >= thick, sides = small || fine ? 3 : part ? 4 : 6, stride = sides + 1;
      const base = pos.length / 3, path = [], shade = 1.26 + 1.57 * r();
      const size = braid && !fine ? 1 : .68 + (curl && fine ? .19 : .32) * r(), start = TAU * r();
      // Spread the roots in a fan over the hairline. Let finer fibres
      // separate from the edges and cross back through the locks.
      const curve = curves[j % curves.length];
      const spread = fine ? .9 + r() * .66 : Math.sqrt(j / thick);
      const radius = fine ? (curl ? .000145 : .000105) : locks.radius * (part || curl ? .62 + .68 * r() : 1);
      const angle = j * 2.4;
      const spreadWidth = braid && !fine ? 0 : spread * locks.spread;
      for (let i = 0; i <= steps; i++) {
        const t = size * i / steps, q = curve.getPoint(t), free = sm(.08, .42, t);
        const a = angle + t * (part ? 5.3 : .92);
        const b = frequency * t + phase + (part ? 1.9 : curl ? .77 : .24) * spread * Math.sin(start);
        if (part || curl) {
          // Let loose fibres bow away from the thicker groups midway
          // along a lock, and rejoin them at unequal heights.
          const bow = Math.sin(Math.PI * t) * (fine ? .0050 : .0021);
          q.x += side * bow * Math.sin(start + 8 * t);
          q.y += bow * Math.cos(start + 4 * t);
        }
        q.x += side * (spreadWidth * Math.cos(a) + free * swing * Math.cos(b));
        q.z += spreadWidth * Math.sin(a) + free * swing * Math.sin(b);
        q.y += spreadWidth * Math.sin(angle) * (1 - t);
        if (braid) {
          const over = TAU * (t * 9 + j / 3);
          q.x += .00146 * Math.sin(over);
          q.z += .00096 * Math.sin(2 * over);
        }
        path.push(q);
      }
      // Transport the cross-section along the curve without flipping
      // the highlights when the tangent turns through the vertical.
      u.set(0, 0, 1);
      for (let i = 0; i <= steps; i++) {
        const t = i / steps, q = path[i];
        turn.subVectors(path[Math.min(steps, i + 1)], path[Math.max(0, i - 1)]).normalize();
        v.crossVectors(turn, u).normalize();
        u.crossVectors(v, turn);
        // The last loop of a curl turns across the silhouette. Keep a
        // solid core until the final few millimetres so that the tip
        // doesn't break up into isolated pixels as the head moves.
        const width = radius * (curl ? 1 - .46 * t : 1) * (1 - .96 * sm(taper, 1, t));
        const flex = (temple ? .004 : .019) * size * t * t;
        for (let k = 0; k <= sides; k++) {
          const angle = TAU * (k % sides) / sides;
          n.copy(u).multiplyScalar(Math.cos(angle)).addScaledVector(v, Math.sin(angle));
          pos.push(q.x + width * n.x, q.y + width * n.y, q.z + width * n.z);
          normal.push(n.x, n.y, n.z);
          flow.push(turn.x, turn.y, turn.z);
          color.push(shade, shade, shade);
          uv.push(k / sides + start, t);
          sway.push(flex, 0, 0);
          lift.push(side * flex * .36, 0, flex);
          if (!i || k === sides) continue;
          const l = base + (i - 1) * stride + k;
          index.push(l, l + 1, l + stride, l + 1, l + 1 + stride, l + stride);
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [key, a] of [['position', pos], ['normal', normal], ['color', color], ['aFlow', flow], ['uv', uv]])
    g.setAttribute(key, new THREE.Float32BufferAttribute(a, key === 'uv' ? 2 : 3));
  g.morphTargetsRelative = true;
  g.morphAttributes.position = [sway, lift].map(a => new THREE.Float32BufferAttribute(a, 3));
  g.setIndex(index);
  g.computeBoundingSphere();
  return g;
}
