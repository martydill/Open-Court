// What throws a shadow, drawn in fewer goes. A shadow has no colors, so a man in seven materials needs drawing only once for those that show one side of themselves to the lamp and once for those that show both.
import * as THREE from 'three';
const made = {}, depth = k => made[k] ||= new THREE.MeshDepthMaterial({ colorWrite: false }); // only the depths are read
// Left alone, three draws every shadow with one material, and works out its shader again each time what comes next bends, or is there many times over, and the last thing didn't. So each of these has one to itself. Nothing with holes in its picture can share, because the holes are the material's.
export function cast(o) { if (o.isMesh && o.castShadow && !o.customDepthMaterial && ![].concat(o.material).some(m => m.alphaTest || m.alphaToCoverage)) { const k = o.isSkinnedMesh ? 'bent' : o.isInstancedMesh ? o.instanceColor ? 'tinted' : 'many' : null; if (k) o.customDepthMaterial = depth(k); } return o; }
// Parts that lie next to each other in the list of triangles and look the same to a lamp, as one. A part that isn't shown is left out.
export function joined(groups, materials, out = []) {
  let last = null, n = 0;
  for (const g of groups) {
    const m = materials[g.materialIndex];
    if (!m?.visible) continue;
    const was = last && materials[last.materialIndex];
    if (last && last.start + last.count === g.start && was.side === m.side && was.shadowSide === m.shadowSide && !was.alphaTest && !m.alphaTest) {
      last.count += g.count;
    } else {
      last = out[n++] ??= {};
      last.start = g.start; last.count = g.count; last.materialIndex = g.materialIndex;
    }
  }
  out.length = n;
  return out;
}
// men(): the meshes of everybody made of several materials
export function castTogether(renderer, men) {
  const lamps = renderer.shadowMap, draw = lamps.render;
  // Reuse one list per visible geometry. The ranges still depend on the
  // current materials and visibility, which can change between draws.
  const was = new Map(), lists = [];
  lamps.render = (...a) => {
    if (!lamps.needsUpdate) return draw.apply(lamps, a);
    try {
      for (const { visible, geometry: g, material } of men()) {
        if (!visible || !Array.isArray(material) || was.has(g)) continue;
        const list = lists[was.size] ??= [];
        was.set(g, g.groups);
        g.groups = joined(g.groups, material, list);
      }
      return draw.apply(lamps, a);
    } finally {
      for (const [g, groups] of was) g.groups = groups;
      was.clear();
    }
  };
}
