// The floor's reflection. It is drawn sharp, and then once more spread out as lacquer spreads whatever is far above it. The floor chooses between the two; see patchCourt in shaders.js.
import * as THREE from 'three';
import { spreadBox } from './quality.js';
const HEIGHT = 270, TALL = .0062, WIDE = .0018; // lines in the spread-out picture, and how far one of its nine steps to each side goes, in heights of the picture
// The vertical pass samples the sharp reflection and its depth at all 19 positions.
const weights = Array.from({ length: 10 }, (_, i) => Math.exp(-i * i * .028) + .10 * Math.exp(-i * i * .006));
const total = weights[0] + 2 * weights.slice(1).reduce((a, b) => a + b);
const kernel = new Float32Array(weights.map(w => w / total));

// Horizontally the two buffers line up, and the furthest tap is only 4.374
// pixels away at 270 lines. Distribute the taps onto the texels they read,
// then let linear filtering combine each adjacent pair in one lookup.
function spreadPairs(lines) {
  const texels = new Float64Array(6);
  texels[0] = kernel[0] / 2; // both sides include the centre
  for (let i = 1; i < kernel.length; i++) {
    const x = i * WIDE * lines, j = Math.floor(x), f = x - j;
    texels[j] += kernel[i] * (1 - f);
    texels[j + 1] += kernel[i] * f;
  }
  const pairs = new Float32Array(6);
  for (let j = 0; j < texels.length; j += 2) {
    const weight = texels[j] + texels[j + 1];
    pairs[j] = weight ? j + texels[j + 1] / weight : 0;
    pairs[j + 1] = weight;
  }
  return pairs;
}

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
    const u = this.mat.uniforms;
    u.uWeights.value = kernel;
    u.uPairs.value = spreadPairs(lines);
    u.uLod.value = Math.max(0, Math.log2(h / lines));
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
    const u = this.mat.uniforms, [w, h] = this.size;
    u.tC.value = this.sharp.texture;
    u.tD.value = this.sharp.depthTexture;
    u.uStep.value = TALL;
    pass(this.mat, this.half, w, h);
    u.tC.value = this.half.texture;
    u.uStep.value = 0;
    pass(this.mat, this.soft, w, h);
  }
}
