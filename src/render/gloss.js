// The floor's reflection. It is drawn sharp, and then once more spread out as lacquer spreads whatever is far above it. The floor chooses between the two; see patchCourt in shaders.js.
import * as THREE from 'three';
import { spreadBox } from './quality.js';
const HEIGHT = 270, TALL = .0062, WIDE = .0018; // lines in the spread-out picture, and how far one of its nine steps to each side goes, in heights of the picture
export class Gloss {
  // target(options) makes something to draw on. mat: the material that spreads. court: what the floor's material reads.
  constructor(target, mat, court) {
    this.sharp = target({ depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.sharp.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); this.half = target(); this.soft = target(); this.mat = mat;
    court.uRefl.value = this.sharp.texture; this.depth = court.uReflD; court.uSoft.value = this.soft.texture;
  }
  resize(w, h, cap) {
    // Low can draw the floor without drawing its reflection. Binding the
    // disposed depth texture then would recreate it at the old dimensions
    // and break the framebuffer when the live reflection returns.
    this.depth.value = null;
    this.sharp.setSize(w, h);
    const lines = cap ? Math.min(h, HEIGHT) : HEIGHT;
    this.size = [Math.max(2, Math.round(lines * w / h)), lines];
    this.half.setSize(...this.size);
    this.soft.setSize(...this.size);
  }
  // Only the part of the reflection that the floor shows has to be drawn. box: from extent. Around it goes a margin as wide as the floor's ripples, the smaller copies and the spreading reach.
  frame([x0, y0, x1, y1]) {
    this.depth.value = this.sharp.depthTexture;
    this.half.scissorTest = this.soft.scissorTest = true;
    this.half.scissor.set(...spreadBox([x0, y0, x1, y1], ...this.size, WIDE));
    this.soft.scissor.set(...spreadBox([x0, y0, x1, y1], ...this.size));
    const { sharp } = this, { width: w, height: h } = sharp, mx = Math.ceil(.04 * h + .002 * w) + 16, my = Math.ceil(.08 * h) + 16, l = Math.max(0, Math.floor(x0 * w) - mx), b = Math.max(0, Math.floor(y0 * h) - my); sharp.scissorTest = true; sharp.scissor.set(l, b, Math.min(w, Math.ceil(x1 * w) + mx) - l, Math.min(h, Math.ceil(y1 * h) + my) - b);
  }
  // pass(material, target, w, h) runs a material over the whole picture
  spread(pass) {
    const u = this.mat.uniforms, [w, h] = this.size; u.tC.value = this.sharp.texture; u.tD.value = this.sharp.depthTexture; u.uFirst.value = 1; u.uLod.value = Math.max(0, Math.log2(this.sharp.height / h)); u.uWay.value.set(0, TALL); pass(this.mat, this.half, w, h); u.tC.value = this.half.texture; u.uFirst.value = u.uLod.value = 0; u.uWay.value.set(WIDE * h / w, 0); pass(this.mat, this.soft, w, h);
  }
}
