// Presses a man's own pores, lines and scars into the bumps and shine of the head he shares with others. Done once when he is dressed, so it costs nothing while he plays.
import * as THREE from 'three';
import { FS_VERT, SKIN_FRAG } from '../shaders.js';
import { complexion } from '../characters/complexion.js';
const W = 912, H = 768; // the size of assets/heads/close/<id>_n.jpg
export class SkinPress {
  constructor(renderer) {
    const value = v => ({ value: v }); this.renderer = renderer; this.u = { tBase: value(null), uSeed: value(0), uGain: value(new THREE.Vector2()), uPore: value(new THREE.Vector3()), uBrow: value(new THREE.Vector3()), uFace: value(new THREE.Vector3()), uSpots: value(new THREE.Vector2()), uScar: value(new THREE.Vector4()) };
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: SKIN_FRAG, uniforms: this.u, depthTest: false, depthWrite: false })); this.quad.frustumCulled = false; this.flat = new THREE.Scene(); this.flat.add(this.quad); this.eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  // somewhere to keep one man's skin
  sheet() { return new THREE.WebGLRenderTarget(W, H, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8 }); }
  // base: the bumps and shine of his head. Returns the picture to use instead.
  press(sheet, base, man) {
    const { renderer: R, u } = this, s = complexion(man), was = R.getRenderTarget(); u.tBase.value = base; u.uSeed.value = s.seed; u.uGain.value.set(s.relief, s.shine); u.uPore.value.set(s.pores, s.grain, s.uneven); u.uBrow.value.set(s.brow, s.rows, s.gap); u.uFace.value.set(s.frown, s.eyes, s.smile); u.uSpots.value.set(s.pits, s.bumps); u.uScar.value.set(...(s.scar || [0, 0, 0, 0]));
    R.setRenderTarget(sheet); R.render(this.flat, this.eye); R.setRenderTarget(was); return sheet.texture;
  }
}
