// What is drawn first. A pixel that ends up behind something already drawn costs next to nothing, so the dear things that cover others go first and what they cover follows:
// people, then the floor, then the building round it. Left alone, three draws solid things in the order their materials were made, which is the building first.
// It changes only the cost: which of two solid things is in front is settled by their depths. See-through things keep an order of their own.
export const FLOOR = 1, FAR = 2, SKY = 3; // places in the queue, as renderOrder; everything else has 0
// Send the building in `group` to the back: all that shines by itself. What the lamps light, such as the chairs, is close to the floor and stays in front of it. all: outside, where the sun lights the houses too, everything solid goes there. The sky stays behind that
export function recede(group, all) { group.traverse(o => { const m = o.material; if (m && (all || !m.isMeshStandardMaterial) && !m.transparent && o.renderOrder !== SKY) o.renderOrder = FAR; }); }
// Cloth goes before the skin it covers. Not for clothes that lie exactly on the skin anywhere, as the warm-ups do: there the later one is seen.
export function early(material) { material.userData.early = 1; return material; }
// People come before anything else in their place in the queue, one kind of material after the other: every man's head, then every man's skin. Going from man to man instead would change the shader for each part of him, and that costs more than drawing it.
// The kinds are in the order in which they lie on a man, so that where two are in exactly the same place the later one is seen.
const KINDS = ['head', 'skin', 'shoe', 'eye', 'sock', 'shirt', 'towel', 'band', 'hair', 'inside', 'suit'];
export function kind(material, k) { material.userData.kind = KINDS.indexOf(k) - KINDS.length; return material; }
export const byCost = (a, b) => { if (a.groupOrder !== b.groupOrder) return a.groupOrder - b.groupOrder; if (a.renderOrder !== b.renderOrder) return a.renderOrder - b.renderOrder; const m = a.material, n = b.material; if (m !== n) { const p = m.userData, q = n.userData; const d = (q.early || 0) - (p.early || 0) || (p.kind || 0) - (q.kind || 0) || m.id - n.id; if (d) return d; } return a.z - b.z || a.id - b.id; };
// The part of the picture a level rectangle takes up, as [left, bottom, right, top] in shares of it, or null when it is out of sight. m: from the world to the picture, x and z: the rectangle's edges, at height 0.
export function extent(m, [x0, x1], [z0, z1]) {
  const e = m.elements, at = (x, z) => [0, 1, 3].map(k => e[k] * x + e[8 + k] * z + e[12 + k]), P = [at(x0, z0), at(x1, z0), at(x1, z1), at(x0, z1)], NEAR = 1e-3, box = [Infinity, Infinity, -Infinity, -Infinity];
  const add = ([x, y, w]) => { x = x / w * .5 + .5; y = y / w * .5 + .5; box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y); };
  P.forEach((a, i) => { const b = P[(i + 1) % 4]; if (a[2] >= NEAR) add(a); if ((a[2] >= NEAR) !== (b[2] >= NEAR)) { const t = (NEAR - a[2]) / (b[2] - a[2]); add(a.map((v, k) => v + (b[k] - v) * t)); } }); // cut where it passes behind the camera
  return box[0] < 1 && box[1] < 1 && box[2] > 0 && box[3] > 0 ? box.map(v => Math.min(1, Math.max(0, v))) : null;
}
