// Contact shading: men who stand close take light from one another. Worked out at half size from the depths of the picture, and smoothed.
// Whatever reads the finished scene first lays it over (shaded in shaders.js), so this only has to leave it in `texture`.
import * as THREE from 'three';
export class Shade {
  // target(options) makes something to draw on. mat: the material that finds it, even: the one that smooths it.
  constructor(target, mat, even) { this.a = target({ format: THREE.RGFormat }); this.b = target({ format: THREE.RGFormat }); this.mat = mat; this.even = even; this.n = 0; }
  get texture() { return this.a.texture; }
  resize(w, h) { for (const t of [this.a, this.b]) t.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1)); }
  // turning: a new pattern every frame, for a picture that is steadied from frame to frame
  draw(pass, camera, w, h, turning) {
    const { a, b, mat: { uniforms: u }, even: { uniforms: e } } = this, tall = .5 / Math.tan(camera.fov * Math.PI / 360); u.uSpan.value.set(tall / camera.aspect, tall); this.n = turning ? (this.n + 1) % 8 : 0; u.uTurn.value = this.n * .618034 % 1; pass(this.mat, a, w, h);
    e.tC.value = a.texture; e.uWay.value.set(1, 0); pass(this.even, b, w, h); e.tC.value = b.texture; e.uWay.value.set(0, 1); pass(this.even, a, w, h);
  }
}
