// Draws a frame: the reflection in the floor, the scene, then blur, glow and grade.
import * as THREE from 'three';
import * as S from '../shaders.js';
import { clamp } from '../math.js';
// picture quality, best first: share of full resolution, reflection divisor, and how much of the players' hair is drawn
const LEVELS = [[1, 2, 1], [.85, 2, 1], [.85, 3, .75], [.7, 3, .75], [.6, 4, .6], [.5, 4, .5], [.42, 5, .4]].map(([scale, mirror, hair]) => ({ scale, mirror, hair }));
const target = o => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o }), times = (n, f) => Array.from({ length: n }, f);
export class Picture {
  constructor(renderer, stage, phone) {
    this.renderer = renderer; this.stage = stage; this.phone = phone; this.level = phone ? 2 : 0; this.w = this.h = 0;
    this.main = target({ depthBuffer: true, samples: 4 }); this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); this.mirror = target({ depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.half = target(); this.dof = target(); this.dof2 = target(); this.down = times(6, () => target()); this.up = times(5, () => target()); stage.court.uRefl.value = this.mirror.texture;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.flat = new THREE.Scene(); this.flat.add(this.quad); this.flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.under = new THREE.PerspectiveCamera(); this.bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); this.materials();
  }
  materials() {
    const { main, half, dof, dof2, up, stage } = this, val = value => ({ value }), pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: S.FS_VERT, fragmentShader, uniforms: { ...uniforms, px: val(new THREE.Vector2()) }, depthTest: false, depthWrite: false });
    this.lens = { uNear: val(stage.camera.near), uFar: val(stage.camera.far), uFocus: val(5), uAper: val(8), uMaxC: val(9) }; this.back = { uIV: val(new THREE.Matrix4()), uBg: val(0), uZc: val(stage.zc) }; const shared = { ...this.back, ...this.lens }, scene = { tC: val(main.texture), tD: val(main.depthTexture) };
    this.mat = {
      shrink: pass(S.DOWN_FRAG, { ...scene, ...shared }), blur: pass(S.DOF_FRAG, { tC: val(half.texture), uMaxC: this.lens.uMaxC }), fill: pass(S.FILL_FRAG, { tC: val(dof.texture) }), glowDown: pass(S.BDOWN, { tC: val(null), uFirst: val(0) }), glowUp: pass(S.BUP, { tC: val(null), tB: val(null), uMix: val(1) }),
      final: pass(S.FINAL_FRAG, { ...scene, tDof: val(dof2.texture), tB: val(up[0].texture), uT: val(0), uExp: val(.86), uGrain: val(.022), uFlash: val(0), uDof: val(0), tH: val(half.texture), ...shared }) };
  }
  get quality() { return LEVELS[this.level]; }
  set exposure(v) { this.mat.final.uniforms.uExp.value = v; }
  // one step better (-1) or worse (1). False when there is none.
  change(d) { if (!LEVELS[this.level + d]) return false; this.level += d; return true; }
  resize() {
    const w = innerWidth, h = innerHeight, { scale, mirror } = this.quality, k = Math.min(devicePixelRatio || 1, 2, Math.sqrt((this.phone ? 1.5e6 : 2.4e6) / (w * h))) * scale, W = this.w = Math.max(64, Math.round(w * k)), H = this.h = Math.max(64, Math.round(h * k)); this.renderer.setPixelRatio(1); this.renderer.setSize(W, H, false);
    this.main.setSize(W, H); this.mirror.setSize(Math.ceil(W / mirror), Math.ceil(H / mirror)); for (const t of [this.half, this.dof, this.dof2]) t.setSize(W >> 1, H >> 1); this.down.forEach((t, i) => { const a = Math.max(2, W >> i + 1), b = Math.max(2, H >> i + 1); t.setSize(a, b); if (this.up[i]) this.up[i].setSize(a, b); });
    this.stage.camera.aspect = w / h; this.lens.uMaxC.value = clamp(H / 95, 5, 13);
  }
  // --------------------------------------------------------------- one frame
  // cam: what the camera director asks for. inMirror(fn) hides whatever shouldn't be reflected while fn draws.
  draw(cam, time, inMirror) {
    const { renderer: R, stage, mat, lens, quality } = this, { scene, camera, lights } = stage, shallow = cam.dof; lens.uFocus.value = cam.f; lens.uAper.value = cam.ap * this.h / 1080 * (30 / cam.fov); mat.final.uniforms.uDof.value = cam.dof; mat.final.uniforms.uT.value = time;
    this.back.uBg.value = shallow || stage.inGym || this.level > 4 ? 0 : this.h * .0052 * Math.sqrt(40 / cam.fov); this.back.uIV.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); stage.baskets.thread(2 * Math.tan(cam.fov * Math.PI / 360) / this.h);
    R.info.reset(); this.reflect(camera); lights.takeTurns(quality.mirror > 2); R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = true; stage.mirrored(() => inMirror(() => { R.setRenderTarget(this.mirror); R.render(scene, this.under); })); R.setRenderTarget(this.main); R.render(scene, camera); this.finish(shallow);
  }
  // a camera as far below the floor as the real one is above it
  reflect(camera) {
    const c = this.under, look = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).add(camera.position), up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion); c.position.set(camera.position.x, -camera.position.y, camera.position.z); c.up.set(up.x, -up.y, up.z); c.lookAt(look.x, -look.y, look.z);
    c.projectionMatrix.copy(camera.projectionMatrix); c.projectionMatrixInverse.copy(camera.projectionMatrixInverse); c.updateMatrixWorld(); this.stage.court.uReflM.value.copy(this.bias).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
  }
  // blur what is out of focus, spread the glow, and put it together on the screen
  finish(shallow) {
    const { mat, half, down, up, w, h } = this; this.pass(mat.shrink, half, w, h); if (shallow) { this.pass(mat.blur, this.dof, w >> 1, h >> 1); this.pass(mat.fill, this.dof2, w >> 1, h >> 1); }
    let src = half; down.forEach((t, i) => { const u = mat.glowDown.uniforms; u.tC.value = src.texture; u.uFirst.value = i ? 0 : 1; this.pass(mat.glowDown, t, src.width, src.height); src = t; }); for (let i = 4; i >= 0; i--) { const u = mat.glowUp.uniforms; u.tC.value = src.texture; u.tB.value = down[i].texture; this.pass(mat.glowUp, up[i], src.width, src.height); src = up[i]; } this.pass(mat.final, null, w, h);
  }
  pass(m, to, w, h) { m.uniforms.px.value.set(1 / w, 1 / h); this.quad.material = m; this.renderer.setRenderTarget(to); this.renderer.render(this.flat, this.flatCam); }
}
// Watches the frame rate, and lowers the picture quality until it holds or raises it again when there is room.
export class Pace {
  constructor(picture) { this.picture = picture; this.avg = 16; this.frames = this.slow = this.good = 0; this.failed = -1; } // failed: the best level that was too slow
  // ms: how long the last frame took. True when the quality has changed.
  frame(ms) {
    const P = this.picture; this.frames++; if (ms > 250) return false; this.avg += (ms - this.avg) * .05; if (this.frames < 40) return false; if (this.avg > 21.5) { this.slow++; this.good = 0; } else { this.slow = 0; this.good++; }
    if (this.slow > 40 && P.change(1)) { this.failed = P.level - 1; this.slow = this.frames = 0; this.avg = 16; return true; } if (this.good > 900 && P.level - 1 > this.failed && P.change(-1)) { this.good = this.frames = 0; return true; } return false;
  }
}
