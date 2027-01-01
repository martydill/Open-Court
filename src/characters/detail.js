// A second set of triangles for close shots. The original vertices keep
// their indices, so both levels use the same skin, poses and cloth.
import { WOMEN } from '../mode.js';
import { contour, relief } from './scan.js';
import { surfaceFit } from './surface.js';
import { finer } from './finer.js';
import { laceShoes } from './laces.js';

export function refinePlayer(mesh, sizes) {
  const groups = sizes.slice(), parents = [], first = mesh.pos.length / 3;
  function split(group, length, keep = () => true, record) {
    const from = groups.slice(0, group).reduce((a, b) => a + b, 0);
    mesh = finer(mesh, mesh.ix, from, from + groups[group], keep, length, record);
    groups[group] += mesh.added;
  }
  // The jaw and crown have long edges even though the lips and lids
  // already have plenty of points. Leave the join with the neck alone.
  const face = v => {
    const i = v * 3, p = mesh.pos;
    return p[i + 2] > .076 && p[i + 1] > 1.785 && p[i + 1] < 1.924 && Math.abs(p[i]) < .065;
  };
  split(0, (a, b) => face(a) && face(b) ? .0048 : .010, v => mesh.pos[v * 3 + 1] > 1.747, (id, a, b) => parents.push([a, b]));
  // Use the first refinement for hair roots near the temples. The
  // outer layer of the hair gets its own subdivision in growHair.
  const scalp = WOMEN ? mesh.ix.slice(0, groups[0]) : null;
  // Sample individual scan contours across the forehead, nose, cheeks
  // and jaw. Each successive pass can reuse points from the last one.
  const skin = v => {
    const i = 3 * v, p = mesh.pos;
    return p[i+2] > .063 && p[i+1] > 1.753 && p[i+1] < 1.945 && Math.abs(p[i]) < .078;
  };
  const remember = (id, a, b) => parents.push([a, b]);
  if (WOMEN) {
    // The lower left UV island covers the teeth, tongue and mouth
    // interior. Keep its first split and spend the remaining points
    // on the silhouette, especially below the ear and beside the brow.
    const outer = v => {
      const i = v * 3, p = mesh.pos;
      return p[i+1] > 1.749 && p[i+1] < 1.95 && p[i+2] > .012 &&
        (mesh.uv[2*v] >= .21 || mesh.uv[2*v+1] >= .44);
    };
    split(0, (a, b) => skin(a) && skin(b) ? .0024 : .004, outer, remember);
    split(0, .0039, outer, remember);
  } else split(0, .0024, skin, remember);
  const surface = [...new Set(mesh.ix.subarray(0, groups[0]))].filter(skin);
  // Duplicate vertices along UV seams must finish in the same place
  // even when the two charts disagree about depth.
  const seen = new Map(), seams = [];
  for (const v of surface) {
    const key = [0,1,2].map(k => Math.round(mesh.pos[3*v+k] * 2e4)).join();
    if (seen.has(key)) seams.push([seen.get(key), v]);
    else seen.set(key, v);
  }
  split(2, .032); // shoes
  split(4, .027); // socks
  // The narrow folds need several samples from crest to trough.
  split(5, .012);
  split(5, .011, v => mesh.pos[v * 3 + 1] < 1.47);
  split(6, .022); // shorts
  mesh = laceShoes(mesh, groups);
  const finish = surfaceFit(mesh, groups[0]);
  return { mesh, groups, first, parents, surface, seams, finish, scalp };
}

// Carry each player's own changes (including the skull bend) onto the
// curved edges. On the face, recalculate curvature from the fitted normals. A nose
// or a cheek can turn much more sharply than on the shared mesh.
export function fitHead(detail, pos, nor, skull, image) {
  const { mesh, first, parents } = detail;
  const normal = new Float32Array(3);
  for (let i = 0; i < parents.length; i++) {
    const [a, b] = parents[i], o = 3 * (first + i);
    const u = 3 * a, v = 3 * b;
    let length = 0;
    for (let k = 0; k < 3; k++) {
      const x = u + k, y = v + k;
      pos[o + k] = mesh.pos[o + k] + .5 * (pos[x] - mesh.pos[x] + pos[y] - mesh.pos[y]);
      skull[o + k] = .5 * (skull[x] + skull[y]);
      // Carry only the change of normal to the curved midpoint. The
      // next split measures its bow against this same neutral surface.
      normal[k] = mesh.nor[o+k] + .5 * (nor[x]-mesh.nor[x] + nor[y]-mesh.nor[y]);
      length += normal[k] ** 2;
    }
    // Use the change in the two tangent planes, leaving the scanned
    // curve intact under a translation. Avoid the teeth and lip seal.
    const lid = Math.abs(mesh.pos[o + 1] - 1.872) < .012 && Math.abs(mesh.pos[o]) > .013;
    if (!lid && Math.abs(mesh.pos[o]) < .061 && mesh.pos[o + 2] > .076 &&
        mesh.pos[o + 1] > 1.818 && mesh.pos[o + 1] < 1.924) {
      const bow = (P, N, off) => {
        let dot = 0;
        for (let k = 0; k < 3; k++) dot += (P[v + k] - P[u + k] - (off ? off[v + k] - off[u + k] : 0)) * (N[v + k] - N[u + k]);
        return dot / (8 * 127);
      };
      const change = Math.max(-.00045, Math.min(.00045, bow(pos, nor, skull) - bow(mesh.pos, mesh.nor)));
      for (let k = 0; k < 3; k++) pos[o + k] += change * mesh.nor[o + k] / 127;
    }
    const changed = normal.some((n, k) => n !== mesh.nor[o+k]);
    const scale = changed ? 127 / Math.sqrt(length || 1) : 1;
    for (let k = 0; k < 3; k++) nor[o + k] = Math.round(normal[k]*scale);
  }
  // Smooth the fitted surface before restoring measured relief. The
  // women's silhouette also uses this fit on the low resolution scans.
  if (image || WOMEN) detail.finish(pos, nor, skull);
  if (image) contour(detail, pos, nor, relief(image));
}
