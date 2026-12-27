// Practice shot marks: a disc where you made it, a cross where you missed.
import * as THREE from 'three';
const MAX = 150;
function cross() {
  const a = .13, t = .032, g = new THREE.BufferGeometry(), P = [], I = []; for (const q of [Math.PI / 4, -Math.PI / 4]) { const c = Math.cos(q), n = Math.sin(q), b = P.length / 3; for (const [x, z] of [[-a, -t], [a, -t], [a, t], [-a, t]]) P.push(x * c - z * n, 0, x * n + z * c); I.push(b, b + 2, b + 1, b, b + 3, b + 2); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g;
}
export class ShotMarks {
  constructor(scene, zc) {
    this.zc = zc; this.at = new THREE.Object3D(); const marks = (g, color) => { const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .9, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }), MAX); m.count = 0; m.n = 0; m.frustumCulled = false; m.renderOrder = 1; scene.add(m); return m; };
    this.made = marks(new THREE.CircleGeometry(.095, 20).rotateX(-Math.PI / 2), new THREE.Color(.05, .95, .32)); this.missed = marks(cross(), new THREE.Color(1.5, .10, .06));
  }
  add(x, z, made) { const m = made ? this.made : this.missed; this.at.position.set(x, .013, z + this.zc); this.at.updateMatrix(); m.setMatrixAt(m.n % MAX, this.at.matrix); m.n++; m.count = Math.min(MAX, m.n); m.instanceMatrix.needsUpdate = true; } // the oldest go first
  clear() { for (const m of [this.made, this.missed]) m.count = m.n = 0; }
  show(on) { this.made.visible = this.missed.visible = on; }
}
