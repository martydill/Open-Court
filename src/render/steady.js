// Temporal anti-aliasing. Every frame is drawn a different fraction of a pixel to the side and blended into the ones before it, so fine edges and glints settle instead of flickering.
import * as THREE from 'three';
import { Motion } from './motion.js';
const SHIFTS = [[1, -3], [-1, 3], [5, 1], [-3, -5], [-5, 5], [-7, -1], [3, 7], [7, -7]].map(p => p.map(v => v / 16)); // how far each frame is shifted, in pixels: eight places spread evenly over one pixel
// Every output pixel uses the same nine weights for a given camera shift.
const WEIGHTS = SHIFTS.map(([x, y]) => Float32Array.from({ length: 9 }, (_, i) => {
  const dx = i % 3 - 1 - x, dy = Math.floor(i / 3) - 1 - y;
  return Math.exp(-3.5 * (dx * dx + dy * dy));
}));
const JUMP = 1.2, TURN = Math.cos(.32), ZOOM = 1.2; // metres, radians and times the lens in one frame: more than this is a cut to another shot
export class Steady {
  // target(options) makes something to draw on. main: what the scene is drawn on. mat: the material that blends.
  constructor(squad, ball, target, mat) {
    this.motion = new Motion(squad, ball); this.moved = target({ depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.kept = [target(), target()]; this.mat = mat; this.mat.uniforms.tV.value = this.moved.texture;
    this.n = 0; this.fresh = true; this.now = new THREE.Matrix4(); this.old = new THREE.Matrix4(); this.at = new THREE.Vector3(); this.way = new THREE.Vector3(); this.fov = 0; this.p = new THREE.Vector3(); this.d = new THREE.Vector3(); // fresh: nothing to blend with
  }
  resize(w, h) { for (const t of [this.moved, ...this.kept]) t.setSize(w, h); this.cut(); }
  cut() { this.fresh = true; }
  // After blend, only kept[0] is needed as history. The next blend overwrites kept[1].
  get spare() { return this.kept[1]; }
  // before the scene is drawn: shift the camera
  shift(camera, w, h) {
    const { p, d } = this; camera.getWorldPosition(p); camera.getWorldDirection(d); if (p.distanceTo(this.at) > JUMP || d.dot(this.way) < TURN || Math.max(camera.fov / this.fov, this.fov / camera.fov) > ZOOM) this.cut(); this.at.copy(p); this.way.copy(d); this.fov = camera.fov;
    this.old.copy(this.now); this.now.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); if (this.fresh) this.old.copy(this.now); const [x, y] = SHIFTS[this.n = (this.n + 1) % SHIFTS.length], P = camera.projectionMatrix; P.elements[8] -= 2 * x / w; P.elements[9] -= 2 * y / h; camera.projectionMatrixInverse.copy(P).invert(); this.mat.uniforms.uShift.value.set(x, y);
    this.mat.uniforms.uWeights.value = WEIGHTS[this.n];
  }
  // after it: blend. pass(material, target) runs a material over the whole picture. Returns the finished picture.
  blend(renderer, camera, pass) {
    const { mat: { uniforms: u }, kept } = this; this.motion.draw(renderer, this.moved, camera, this.now, this.old, this.fresh); u.uBack.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse).premultiply(this.old); u.tH.value = kept[0].texture; u.uFresh.value = this.fresh ? 1 : 0; pass(this.mat, kept[1]); kept.reverse(); this.fresh = false; return kept[0].texture;
  }
}
