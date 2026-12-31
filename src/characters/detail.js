// A second set of triangles for close shots. The original vertices keep
// their indices, so both levels use the same skin, poses and cloth.
import { finer } from './finer.js';

export function refinePlayer(mesh, sizes) {
  const groups = sizes.slice(), parents = [], first = mesh.pos.length / 3;
  function split(group, length, keep = () => true, record) {
    const from = groups.slice(0, group).reduce((a, b) => a + b, 0);
    mesh = finer(mesh, mesh.ix, from, from + groups[group], keep, length, record);
    groups[group] += mesh.added;
  }
  // The jaw and crown have long edges even though the lips and lids
  // already have plenty of points. Leave the join with the neck alone.
  split(0, .010, v => mesh.pos[v * 3 + 1] > 1.747, (id, a, b) => parents.push([a, b]));
  split(2, .026); // shoes
  split(4, .024); // socks
  split(5, .023); // jersey
  split(6, .022); // shorts
  return { mesh, groups, first, parents };
}

// Carry each player's own changes (including the skull bend) onto the
// curved edges. Keep the curvature already in the shared rest shape.
export function fitHead({ mesh, first, parents }, pos, nor, skull) {
  for (let i = 0; i < parents.length; i++) {
    const [a, b] = parents[i], o = 3 * (first + i);
    let length = 0;
    for (let k = 0; k < 3; k++) {
      const u = 3 * a + k, v = 3 * b + k;
      pos[o + k] = mesh.pos[o + k] + .5 * (pos[u] - mesh.pos[u] + pos[v] - mesh.pos[v]);
      skull[o + k] = .5 * (skull[u] + skull[v]);
      length += (nor[u] + nor[v]) ** 2;
    }
    const scale = 127 / Math.sqrt(length || 1);
    for (let k = 0; k < 3; k++) nor[o + k] = Math.round((nor[3 * a + k] + nor[3 * b + k]) * scale);
  }
}
