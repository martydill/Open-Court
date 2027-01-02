// Adjacent seats share a box test. Each view packs whole blocks in their
// original order, so a pan within a block does not upload any seat data.
import * as THREE from 'three';
const BLOCK = 16;

// Three merges pending ranges and clears them after the upload. Leave
// any pending writes intact if a view was prepared but never drawn.
export function uploadSeats(buffer, first, end) {
  const stride = buffer.stride || buffer.itemSize;
  buffer.addUpdateRange(first * stride, (end - first) * stride);
  buffer.needsUpdate = true;
}

export function visibleRows(blocks, buffers, order, frustum) {
  let n = 0, slot = 0, first = -1, end = 0;
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    if (!frustum.intersectsBox(block.box)) continue;
    if (order[slot] !== i) {
      if (first < 0) first = n;
      end = n + block.count;
      order[slot] = i;
      for (let j = 0; j < buffers.length; j++) {
        const b = buffers[j];
        b.array.set(block.parts[j], n * (b.stride || b.itemSize));
      }
    }
    slot++;
    n += block.count;
  }
  if (first >= 0) for (const b of buffers) uploadSeats(b, first, end);
  return n;
}

// The court and the mirror often see different rows. Keep their draws
// independent, sharing the source data and the bounds of each block.
export function seatRows(scene, count, position, margin, sources, make) {
  const point = new THREE.Vector3(), blocks = [];
  for (let start = 0; start < count; start += BLOCK) {
    const end = Math.min(start + BLOCK, count), box = new THREE.Box3();
    for (let i = start; i < end; i++) box.expandByPoint(position(point, i));
    box.expandByVector(margin);
    const parts = sources.map(a => {
      const stride = a.length / count;
      return a.subarray(start * stride, end * stride);
    });
    blocks.push({ box, count: end - start, parts });
  }
  function view() {
    const { mesh, buffers } = make();
    for (const b of buffers) b.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    scene.add(mesh);
    const order = new Int32Array(blocks.length).fill(-1);
    return (frustum, active) => {
      mesh.visible = active;
      if (!active) return;
      const n = visibleRows(blocks, buffers, order, frustum);
      if (mesh.isInstancedMesh) mesh.count = n;
      else mesh.geometry.instanceCount = n;
      mesh.visible = n > 0;
    };
  }
  const main = view(), other = view();
  return (frustum, primary) => {
    main(frustum, primary);
    other(frustum, !primary);
  };
}
