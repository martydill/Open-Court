// The floor's reflection. It is drawn sharp, and then once more spread out as lacquer spreads whatever is far above it. The floor chooses between the two; see patchCourt in shaders.js.
import * as THREE from 'three';
const HEIGHT = 270, TALL = .0062, WIDE = .0018; // lines in the spread-out picture, and how far one of its nine steps to each side goes, in heights of the picture
export class Gloss {
  // target(options) makes something to draw on. mat: the material that spreads. court: what the floor's material reads.
  constructor(target, mat, court) {
    this.sharp = target({ depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.sharp.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); this.half = target(); this.soft = target(); this.mat = mat;
    court.uRefl.value = this.sharp.texture; court.uReflD.value = this.sharp.depthTexture; court.uSoft.value = this.soft.texture;
  }
  resize(w, h) { this.sharp.setSize(w, h); this.size = [Math.max(2, Math.round(HEIGHT * w / h)), HEIGHT]; this.half.setSize(...this.size); this.soft.setSize(...this.size); }
  // pass(material, target, w, h) runs a material over the whole picture
  spread(pass) {
    const u = this.mat.uniforms, [w, h] = this.size; u.tC.value = this.sharp.texture; u.tD.value = this.sharp.depthTexture; u.uFirst.value = 1; u.uLod.value = Math.max(0, Math.log2(this.sharp.height / h)); u.uWay.value.set(0, TALL); pass(this.mat, this.half, w, h); u.tC.value = this.half.texture; u.uFirst.value = u.uLod.value = 0; u.uWay.value.set(WIDE * h / w, 0); pass(this.mat, this.soft, w, h);
  }
}
