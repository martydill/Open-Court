// Draws a frame: the reflection in the floor, the scene, the shade between men, then blur, glow and grade.
import * as THREE from 'three';
import * as S from '../shaders.js';
import { clamp } from '../math.js';
import { LEVELS, drawSize, effects } from './quality.js';
import { Steady } from './steady.js';
import { Gloss } from './gloss.js';
import { extent } from './order.js';
import { Shade } from './shade.js';
import { Smear } from './smear.js';
const target = o => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o }), times = (n, f) => Array.from({ length: n }, f);
export class Picture {
  // squad, ball: what moves by itself
  constructor(renderer, stage, squad, ball, phone) {
    this.renderer = renderer; this.stage = stage; this.phone = phone; this.level = phone ? 2 : 0; this.w = this.h = 0; this.ultra = false; // ultra: more pixels, steadied from frame to frame. Call resize() after changing it.
    this.trails = true; // trails: whether Ultra blurs what moves fast
    this.look = new THREE.Vector3(); this.upVector = new THREE.Vector3();
    const gl = renderer.getContext();
    this.twoSamples = [gl.RGBA16F, gl.DEPTH_COMPONENT24].every(format => gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES).includes(2));
    this.main = target({ depthBuffer: true, samples: 4 }); this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); this.half = target(); this.dof = target(); this.dof2 = target(); this.down = times(6, () => target()); this.up = times(5, () => target());
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.flat = new THREE.Scene(); this.flat.add(this.quad); this.flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.under = new THREE.PerspectiveCamera(); this.bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); this.materials(); this.steady = new Steady(squad, ball, target, this.mat.steady);
    this.gloss = new Gloss(target, this.mat.spread, stage.court); this.shade = new Shade(target, this.mat.shade, this.mat.even); this.mat.steady.uniforms.tS.value = this.mat.shrink.uniforms.tS.value = this.mat.final.uniforms.tS.value = this.shade.texture;
    this.smear = new Smear(target, this.mat); for (const m of [this.mat.fast, this.mat.smear]) for (const k of ['tV', 'uShift', 'uBack']) m.uniforms[k].value = this.mat.steady.uniforms[k].value; // the same movement
    this.run = (m, to, w = this.w, h = this.h) => this.pass(m, to, w, h);
  }
  materials() {
    const { main, half, dof, dof2, up, stage } = this, val = value => ({ value }), pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: S.FS_VERT, fragmentShader, uniforms: { ...uniforms, px: val(new THREE.Vector2()) }, depthTest: false, depthWrite: false });
    this.lens = { uNear: val(stage.camera.near), uFar: val(stage.camera.far), uFocus: val(5), uAper: val(8), uMaxC: val(9) }; this.back = { uIV: val(new THREE.Matrix4()), uBg: val(0), uZc: val(stage.zc), uSteady: val(0) }; const shared = { ...this.back, ...this.lens }, scene = { tC: val(main.texture), tD: val(main.depthTexture) }, dim = { tS: val(null), uShade: val(0) };
    const way = () => ({ tC: val(null), uWay: val(new THREE.Vector2()) }), went = () => ({ ...this.lens, tD: val(main.depthTexture), tV: val(null), uShift: val(null), uBack: val(null), uOpen, uMost }), uOpen = val(0), uMost = val(1);
    this.mat = {
      spread: pass(S.SPREAD_FRAG, { ...way(), tD: val(null), uLod: val(0), uFirst: val(0) }), shade: pass(S.SHADE_FRAG, { ...shared, tD: val(main.depthTexture), uSpan: val(new THREE.Vector2()), uTurn: val(0) }), even: pass(S.EVEN_FRAG, way()),
      fast: pass(S.FAST_FRAG, went()), fastest: pass(S.FASTEST_FRAG, { tC: val(null) }), smear: pass(S.SMEAR_FRAG, { ...went(), tC: val(null), tF: val(null) }),
      steady: pass(S.STEADY_FRAG, { ...scene, ...shared, tC: val(main.texture), tV: val(null), tH: val(null), uShift: val(new THREE.Vector2()), uBack: val(new THREE.Matrix4()), uFresh: val(1), tS: val(null), uShade: val(0) }),
      shrink: pass(S.DOWN_FRAG, { ...scene, ...shared, ...dim }), blur: pass(S.DOF_FRAG, { uTaps: val(42), tC: val(half.texture), uMaxC: this.lens.uMaxC }), fill: pass(S.FILL_FRAG, { tC: val(dof.texture) }), glowDown: pass(S.BDOWN, { tC: val(null), uFirst: val(0) }), glowUp: pass(S.BUP, { tC: val(null), tB: val(null), uMix: val(1) }),
      final: pass(S.FINAL_FRAG, { ...scene, tDof: val(dof2.texture), tB: val(up[0].texture), uT: val(0), uExp: val(.86), uGrain: val(.022), uFlash: val(0), uDof: val(0), tH: val(half.texture), ...shared, ...dim }) };
  }
  // These full-screen passes are outside the arena scene. Queue their shaders
  // while the starters' faces load, before the first frame needs them.
  compilePasses() {
    const m = this.mat, passes = [m.spread, m.shrink, m.blur, m.fill, m.glowDown, m.glowUp, m.final];
    if (this.quality.shade && !this.phone) passes.push(m.shade, m.even);
    if (this.ultra) passes.push(m.steady);
    this.renderer.compile(new THREE.Mesh(this.quad.geometry, passes), this.flatCam, this.flat);
  }
  get quality() { return LEVELS[this.level]; }
  set exposure(v) { this.mat.final.uniforms.uExp.value = v; }
  // one step better (-1) or worse (1). False when there is none.
  change(d) { if (!LEVELS[this.level + d]) return false; this.level += d; return true; }
  resize() {
    const w = innerWidth, h = innerHeight, { mirror } = this.quality, [W, H] = [this.w, this.h] = drawSize(w, h, devicePixelRatio, this.quality, this); this.renderer.setPixelRatio(1); this.renderer.setSize(W, H, false);
    const { samples, shadow, bloom, taps, hardwood } = effects(this.level, this.phone, this.twoSamples);
    this.stage.court.uHardwood.value = hardwood;
    if (this.main.samples !== samples) { this.main.dispose(); this.main.samples = samples; }
    this.stage.lights.resize(shadow); this.bloom = bloom; this.mat.blur.uniforms.uTaps.value = taps;
    this.main.setSize(W, H); this.gloss.resize(Math.ceil(W / mirror), Math.ceil(H / mirror), this.level >= 2); this.shade.resize(...(this.quality.shade && !this.phone ? [W, H] : [4, 4])); this.smear.resize(...(this.ultra ? [W, H] : [4, 4])); for (const t of [this.half, this.dof, this.dof2]) t.setSize(W >> 1, H >> 1); this.down.forEach((t, i) => { const a = Math.max(2, W >> i + 1), b = Math.max(2, H >> i + 1); t.setSize(a, b); if (this.up[i]) this.up[i].setSize(a, b); });
    this.stage.camera.aspect = w / h; this.lens.uMaxC.value = clamp(H / 95, 5, this.ultra ? 24 : 13); this.back.uSteady.value = this.ultra ? 1 : 0; this.steady.resize(...(this.ultra ? [W, H] : [4, 4]));
  }
  // --------------------------------------------------------------- one frame
  // cam: what the camera director asks for. inMirror(fn) hides whatever shouldn't be reflected while fn draws.
  draw(cam, time, inMirror) {
    const { renderer: R, stage, mat, lens, quality, main, steady, ultra } = this, { scene, camera, lights } = stage, shallow = cam.dof; if (ultra) steady.shift(camera, this.w, this.h); lens.uFocus.value = cam.f; lens.uAper.value = cam.ap * this.h / 1080 * (30 / cam.fov); mat.final.uniforms.uDof.value = cam.dof; mat.final.uniforms.uT.value = time;
    this.lens.uFar.value = camera.far; this.back.uBg.value = shallow || stage.inGym || this.level > 4 ? 0 : this.h * .0052 * Math.sqrt(40 / cam.fov); this.back.uIV.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); stage.baskets.thread(2 * Math.tan(cam.fov * Math.PI / 360) / this.h);
    R.info.reset(); const floor = stage.court.uReflOn.value > 0 ? this.reflect(camera) : null; lights.takeTurns(quality.mirror > 2); R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = true; stage.see(camera);
    if (floor) {
      stage.see(this.under, true); this.gloss.frame(floor);
      stage.mirrored(() => inMirror(() => { R.setRenderTarget(this.gloss.sharp); R.render(scene, this.under); }));
      // Outdoor paint always samples the blurred reflection, even at the lowest quality.
      if (stage.court.uHardwood.value > 1 || 'OPEN' in stage.floor.material.defines) this.gloss.spread(this.run);
    }
    scene.matrixWorldAutoUpdate = !floor; R.setRenderTarget(main); R.render(scene, camera); scene.matrixWorldAutoUpdate = true; // nothing has moved since the reflection
    // the shade is laid over the scene once, by the first pass that reads it
    const dim = quality.shade && !this.phone ? 1 : 0; if (dim) this.shade.draw(this.run, camera, this.w, this.h, ultra); mat.steady.uniforms.uShade.value = ultra ? dim : 0; mat.shrink.uniforms.uShade.value = mat.final.uniforms.uShade.value = ultra ? 0 : dim;
    let seen = main.texture; if (ultra) { seen = steady.blend(R, camera, this.run); if (this.trails) seen = this.smear.draw(this.run, seen, time, this.w, this.h); } mat.shrink.uniforms.tC.value = mat.final.uniforms.tC.value = seen; this.finish(shallow); if (ultra) camera.updateProjectionMatrix();
  }
  // a camera as far below the floor as the real one is above it. Returns the part of the picture the floor is in, or null
  reflect(camera) {
    const c = this.under, look = this.look.set(0, 0, -1).applyQuaternion(camera.quaternion).add(camera.position), up = this.upVector.set(0, 1, 0).applyQuaternion(camera.quaternion); c.position.set(camera.position.x, -camera.position.y, camera.position.z); c.up.set(up.x, -up.y, up.z); c.lookAt(look.x, -look.y, look.z);
    c.projectionMatrix.copy(camera.projectionMatrix); c.projectionMatrixInverse.copy(camera.projectionMatrixInverse); c.updateMatrixWorld(); const m = this.stage.court.uReflM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse), { zc: z, floor: { geometry: { parameters: { width, height } } } } = this.stage, box = extent(m, [-width / 2, width / 2], [z - height / 2, z + height / 2]); m.premultiply(this.bias); return box;
  }
  // blur what is out of focus, spread the glow, and put it together on the screen
  finish(shallow) {
    const { mat, half, down, up, w, h } = this; this.pass(mat.shrink, half, w, h); if (shallow) { this.pass(mat.blur, this.dof, w >> 1, h >> 1); this.pass(mat.fill, this.dof2, w >> 1, h >> 1); }
    let src = half;
    for (let i = 0; i < this.bloom; i++) {
      const u = mat.glowDown.uniforms; u.tC.value = src.texture; u.uFirst.value = i ? 0 : 1;
      this.pass(mat.glowDown, down[i], src.width, src.height); src = down[i];
    }
    for (let i = this.bloom - 2; i >= 0; i--) {
      const u = mat.glowUp.uniforms; u.tC.value = src.texture; u.tB.value = down[i].texture;
      u.uMix.value = i === this.bloom - 2 ? down.length - i - 1 : 1; // give the widest remaining glow the weight of the omitted levels
      this.pass(mat.glowUp, up[i], src.width, src.height); src = up[i];
    }
    this.pass(mat.final, null, w, h);
  }
  pass(m, to, w, h) { m.uniforms.px.value.set(1 / w, 1 / h); this.quad.material = m; this.renderer.setRenderTarget(to); this.renderer.render(this.flat, this.flatCam); }
}
// Watches the frame rate, and lowers the picture quality until it holds or raises it again when there is room.
export class Pace {
  constructor(picture) { this.picture = picture; this.avg = 16; this.frames = this.slow = this.good = 0; this.failed = -1; } // failed: the best level that was too slow
  // start again from the best
  reset() { this.picture.level = this.picture.phone ? 2 : 0; this.avg = 16; this.frames = this.slow = this.good = 0; this.failed = -1; }
  // ms: how long the last frame took. True when the quality has changed.
  frame(ms) {
    const P = this.picture; this.frames++; if (ms > 250) return false; this.avg += (ms - this.avg) * .05; if (this.frames < 40) return false; if (this.avg > 21.5) { this.slow++; this.good = 0; } else { this.slow = 0; this.good++; }
    if (this.slow > 40 && P.change(1)) { this.failed = P.level - 1; this.slow = this.frames = 0; this.avg = 16; return true; } if (this.good > 900 && P.level - 1 > this.failed && P.change(-1)) { this.good = this.frames = 0; return true; } return false;
  }
}
