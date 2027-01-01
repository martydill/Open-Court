// Motion blur: whatever moves while the shutter is open is spread along its way. Part of Ultra, which already knows how far everything has moved; see steady.js.
import * as THREE from 'three';
import { TILE } from '../shaders.js';
import { shutter } from './quality.js';
const MOST = 1 / 32; // the longest blur, in heights of the picture
export class Smear {
  // target(options) makes something to draw on. mat: the materials fast, fastest and smear.
  constructor(target, mat) { this.fast = target({ format: THREE.RGFormat }); this.near = target({ format: THREE.RGFormat }); this.mat = mat; this.time = 0; mat.fastest.uniforms.tC.value = this.fast.texture; mat.smear.uniforms.tF.value = this.near.texture; }
  resize(w, h) { for (const t of [this.fast, this.near]) t.setSize(Math.ceil(w / TILE), Math.ceil(h / TILE)); this.mat.smear.uniforms.uMost.value = h * MOST; }
  // picture: the steadied one. time: the clock on the wall, in seconds. Returns the picture to go on with.
  draw(pass, picture, out, time, w, h, cut) {
    const { mat, near } = this, open = cut ? 0 : shutter(time - this.time); this.time = time; if (!open) return picture; mat.smear.uniforms.uOpen.value = open; mat.smear.uniforms.tC.value = picture;
    pass(mat.fast, this.fast, w, h); pass(mat.fastest, near, w, h); pass(mat.smear, out, w, h); return out.texture;
  }
}
