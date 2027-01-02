// Draws a frame: the reflection in the floor, the scene, the shade between men, then blur, glow and grade.
import * as THREE from 'three';
import * as S from '../shaders.js';
import { clamp } from '../math.js';
import { LEVELS, drawSize, effects, liveReflection } from './quality.js';
import { Steady } from './steady.js';
import { Hairline } from './hairline.js';
import { Gloss } from './gloss.js';
import { extent } from './order.js';
import { Shade } from './shade.js';
import { Smear } from './smear.js';
const target = o => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o }), times = (n, f) => Array.from({ length: n }, f);
export class Picture {
  // squad, ball: what moves by itself
  constructor(renderer, stage, squad, ball, phone) {
    this.renderer = renderer; this.stage = stage; this.smallScreen = phone; this.w = this.h = 0; // ultra: more pixels, steadied from frame to frame. Call resize() after changing it.
    this.meters = times(2, () => target()); for (const m of this.meters) m.setSize(1, 1);
    this.meterTime = null;
    this.reducedMotion = false; // Keep CRT static still and omit Ultra motion blur.
    this.look = new THREE.Vector3(); this.upVector = new THREE.Vector3();
    const gl = renderer.getContext();
    this.twoSamples = [gl.RGBA16F, gl.DEPTH_COMPONENT24].every(format => gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES).includes(2));
    this.main = target({ depthBuffer: true, samples: 4 }); this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); this.half = target(); this.down = times(6, () => target()); this.up = times(5, () => target());
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.flat = new THREE.Scene(); this.flat.add(this.quad); this.flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.under = new THREE.PerspectiveCamera(); this.bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); this.materials(); this.steady = new Steady(squad, ball, target, this.mat.steady);
    this.hairline = new Hairline(squad.players, this.main, this.half, this.lens);
    this.gloss = new Gloss(target, this.mat.spread, stage.court); this.shade = new Shade(target, this.mat.shade, this.mat.even); this.mat.steady.uniforms.tS.value = this.mat.shrink.uniforms.tS.value = this.mat.final.uniforms.tS.value = this.shade.texture;
    this.smear = new Smear(target, this.mat); for (const m of [this.mat.fast, this.mat.smear]) for (const k of ['tV', 'uShift', 'uBack']) m.uniforms[k].value = this.mat.steady.uniforms[k].value; // the same movement
    this.run = (m, to, w = this.w, h = this.h) => this.pass(m, to, w, h);
  }
  materials() {
    const { main, half, down, up, stage } = this, val = value => ({ value }), pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: S.FS_VERT, fragmentShader, uniforms: { ...uniforms, px: val(new THREE.Vector2()) }, depthTest: false, depthWrite: false });
    this.lens = { uNear: val(stage.camera.near), uFar: val(stage.camera.far), uFocus: val(5), uAper: val(8), uMaxC: val(9) }; this.back = { uIV: val(new THREE.Matrix4()), uBg: val(0), uZc: val(stage.zc), uSteady: val(0) }; const shared = { ...this.back, ...this.lens }, scene = { tC: val(main.texture), tD: val(main.depthTexture) }, dim = { tS: val(null), uShade: val(0) };
    const went = () => ({ ...this.lens, tD: val(main.depthTexture), tV: val(null), uShift: val(null), uBack: val(null), uOpen, uMost }), uOpen = val(0), uMost = val(1);
    const uExp = val(.86), uDof = val(0);
    this.mat = {
      spread: pass(S.SPREAD_FRAG, { tC: val(null), tD: val(null), uLod: val(0), uStep: val(0), uWeights: val(null), uPairs: val(null), uArena: stage.court.uArena }),
      shade: pass(S.SHADE_FRAG, { ...shared, uArena: stage.court.uArena, tD: val(main.depthTexture), uSpan: val(new THREE.Vector2()), uTurn: val(0) }), even: pass(S.EVEN_FRAG, { tC: val(null), uWay: val(new THREE.Vector2()) }),
      fast: pass(S.FAST_FRAG, went()), fastest: pass(S.FASTEST_FRAG, { tC: val(null) }), smear: pass(S.SMEAR_FRAG, { ...went(), tC: val(null), tF: val(null) }),
      steady: pass(S.STEADY_FRAG, { ...scene, ...shared, tC: val(main.texture), tV: val(null), tH: val(null), uShift: val(new THREE.Vector2()), uBack: val(new THREE.Matrix4()), uFresh: val(1), uWeights: val(null), tS: val(null), uShade: val(0) }),
      shrink: pass(S.DOWN_FRAG, { ...scene, ...shared, ...dim, uDof }), blur: pass(S.DOF_FRAG, { uTaps: val(42), tC: val(half.texture), uMaxC: this.lens.uMaxC }), fill: pass(S.FILL_FRAG, { tC: val(down[0].texture) }), glowDown: pass(S.BDOWN, { tC: val(null), uFirst: val(0) }), glowUp: pass(S.BUP, { tC: val(null), tB: val(null), uMix: val(1) }),
      meter: pass(S.METER_FRAG, { uArena: stage.court.uArena, tC: val(half.texture), tLast: val(null), uExp, uDt: val(0) }),
      final: pass(S.FINAL_FRAG, { ...scene, uCRT: val(false), uSprites: val(false), tMeter: val(null), uBroadcast: val(0), tB: val(up[0].texture), uT: val(0), uExp, uArena: stage.court.uArena, uFlash: val(0), uDof, tH: val(half.texture), ...shared, ...dim }) };
  }
  // These full-screen passes are outside the arena scene. Queue their shaders
  // while the starters' faces load, before the first frame needs them.
  compilePasses() {
    const m = this.mat, passes = [m.spread, m.shrink, m.blur, m.fill, m.glowDown, m.glowUp, m.meter, m.final];
    if (this.quality.shade && !this.phone) passes.push(m.shade, m.even);
    if (this.level < 2 && !this.phone) passes.push(this.hairline.blur, this.hairline.patch);
    if (this.ultra) passes.push(m.steady);
    this.renderer.compile(new THREE.Mesh(this.quad.geometry, passes), this.flatCam, this.flat);
  }
  get quality() { return LEVELS[this.level]; }
  set sprites(on) { this.mat.final.uniforms.uSprites.value = on; }
  set crt(on) { this.stage.crt = this.mat.final.uniforms.uCRT.value = on; }
  set exposure(v) { this.mat.final.uniforms.uExp.value = v; this.meterTime = null; }
  resize() {
    this.lastScreen = null;
    const w = innerWidth, h = innerHeight, { mirror } = this.quality, [W, H] = [this.w, this.h] = drawSize(w, h, devicePixelRatio, this.quality, this); this.renderer.setPixelRatio(1); this.renderer.setSize(W, H, false);
    const { samples, shadow, bloom, taps, hardwood, led, sheen } = effects(this.level, this.phone, this.twoSamples);
    this.stage.court.uHardwood.value = hardwood;
    this.stage.ledSpill = led;
    this.stage.sheen = sheen;
    if (this.main.samples !== samples) { this.main.dispose(); this.main.samples = samples; }
    this.stage.lights.resize(shadow); this.bloom = bloom; this.mat.blur.uniforms.uTaps.value = taps;
    this.main.setSize(W, H); this.gloss.resize(Math.ceil(W / mirror), Math.ceil(H / mirror), this.level >= 2); this.shade.resize(...(this.quality.shade && !this.phone ? [W, H] : [4, 4])); this.smear.resize(...(this.ultra ? [W, H] : [4, 4])); this.half.setSize(W >> 1, H >> 1); this.down.forEach((t, i) => { const a = Math.max(2, W >> i + 1), b = Math.max(2, H >> i + 1); t.setSize(a, b); if (this.up[i]) this.up[i].setSize(a, b); });
    this.stage.camera.aspect = w / h; this.lens.uMaxC.value = clamp(H / 95, 5, this.ultra ? 24 : 13); this.back.uSteady.value = this.ultra ? 1 : 0; this.steady.resize(...(this.ultra ? [W, H] : [4, 4]));
  }
  // --------------------------------------------------------------- one frame
  // cam: what the camera director asks for. inMirror(fn) hides whatever shouldn't be reflected while fn draws.
  draw(cam, time, inMirror, live = false) {
    const { renderer: R, stage, mat, lens, quality, main, steady, ultra } = this, { scene, camera, lights } = stage, shallow = cam.dof; if (ultra) steady.shift(camera, this.w, this.h); lens.uFocus.value = cam.f; lens.uAper.value = cam.ap * this.h / 1080 * (30 / cam.fov); mat.final.uniforms.uDof.value = cam.dof; mat.final.uniforms.uT.value = stage.crt && this.reducedMotion ? 0 : time;
    this.lens.uFar.value = camera.far; this.back.uBg.value = shallow || cam.broadcast || stage.inGym || this.level > 4 ? 0 : this.h * .0044 * Math.sqrt(40 / cam.fov); this.back.uIV.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); stage.baskets.thread(2 * Math.tan(cam.fov * Math.PI / 360) / this.h, camera.position);
    const dim = quality.shade && !this.phone ? 1 : 0;
    // Keep depth testing in the scene. Only copy the multisampled depths
    // to a texture when a later pass reads them.
    main.resolveDepthBuffer = !!(ultra || dim || shallow || this.back.uBg.value);
    // The half-size colour buffer still holds the previous frame.
    // Borrow it only while drawing the arena, never during post-processing.
    const screen = stage.arena.screen;
    const next = live && !shallow && this.w >= this.h ? screen : null;
    if (next && next === this.lastScreen) {
      screen.feed.value = this.half.texture;
      screen.aspect.value = this.w / this.h;
    }
    try {
      R.info.reset(); const floor = this.reflect(camera); lights.takeTurns(quality.mirror > 2); R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = true;
      if (floor) {
        this.gloss.frame(floor);
        stage.mirrored(() => inMirror(() => { R.setRenderTarget(this.gloss.sharp); R.render(scene, this.under); }));
        this.gloss.spread(this.run);
      }
      R.setRenderTarget(main);
      const close = shallow && cam.ap > 0 && !cam.broadcast && !this.phone && this.level < 2 && this.hairline.find(camera, cam.f, this.w, this.h);
      scene.matrixWorldAutoUpdate = !floor; // nothing has moved since the reflection
      if (close) this.hairline.draw(this, close);
      else R.render(scene, camera);
    } finally {
      scene.matrixWorldAutoUpdate = true;
      screen.feed.value = null;
      screen.aspect.value = 0;
    }
    // the shade is laid over the scene once, by the first pass that reads it
    if (dim) this.shade.draw(this.run, camera, this.w, this.h, ultra);
    mat.steady.uniforms.uShade.value = ultra ? dim : 0;
    mat.shrink.uniforms.uShade.value = mat.final.uniforms.uShade.value = ultra ? 0 : dim;
    let seen = main.texture;
    if (ultra) {
      const cut = steady.fresh;
      seen = steady.blend(R, camera, this.run);
      if (!this.reducedMotion) seen = this.smear.draw(this.run, seen, steady.spare, time, this.w, this.h, cut);
    }
    mat.shrink.uniforms.tC.value = mat.final.uniforms.tC.value = seen;
    this.finish(shallow, cam.broadcast, time);
    this.lastScreen = next;
    if (ultra) camera.updateProjectionMatrix();
  }
  // a camera as far below the floor as the real one is above it. Returns the part of the picture the floor is in, or null
  reflect(camera) {
    const { court, floor } = this.stage;
    if (!liveReflection(court.uHardwood.value, 'OPEN' in floor.material.defines, court.uReflOn.value)) return null;
    const c = this.under, look = this.look.set(0, 0, -1).applyQuaternion(camera.quaternion).add(camera.position), up = this.upVector.set(0, 1, 0).applyQuaternion(camera.quaternion); c.position.set(camera.position.x, -camera.position.y, camera.position.z); c.up.set(up.x, -up.y, up.z); c.lookAt(look.x, -look.y, look.z);
    c.projectionMatrix.copy(camera.projectionMatrix); c.projectionMatrixInverse.copy(camera.projectionMatrixInverse); c.updateMatrixWorld(); const m = this.stage.court.uReflM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse), { zc: z, floor: { geometry: { parameters: { width, height } } } } = this.stage, box = extent(m, [-width / 2, width / 2], [z - height / 2, z + height / 2]); m.premultiply(this.bias); return box;
  }
  // blur what is out of focus, spread the glow, and put it together on the screen
  finish(shallow, broadcast, time) {
    const { mat, half, down, up, w, h } = this;
    this.pass(mat.shrink, half, w, h);
    const grade = mat.final.uniforms;
    grade.uBroadcast.value = broadcast ? 1 : 0;
    if (broadcast) {
      // Keep both readings on the GPU. A cut back from a replay starts fresh.
      const u = mat.meter.uniforms, [last, next] = this.meters;
      u.tLast.value = this.meterTime === null ? half.texture : last.texture;
      u.uDt.value = this.meterTime === null ? -1 : time - this.meterTime;
      this.pass(mat.meter, next, 1, 1);
      grade.tMeter.value = next.texture;
      this.meters.reverse();
    }
    this.meterTime = broadcast ? time : null;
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
    if (shallow) {
      // Bloom is finished in up[0]. Blur can reuse down[0], then fill can
      // replace half because shallow focus and background blur are exclusive.
      this.pass(mat.blur, down[0], w >> 1, h >> 1);
      this.pass(mat.fill, half, w >> 1, h >> 1);
    }
    this.pass(mat.final, null, w, h);
  }
  pass(m, to, w, h) {
    const r = this.renderer, clear = r.autoClear;
    m.uniforms.px.value.set(1 / w, 1 / h);
    this.quad.material = m;
    r.setRenderTarget(to);
    // Full passes overwrite their scissor. The hair backdrop blends over the scene already there.
    r.autoClear = false;
    try { r.render(this.flat, this.flatCam); }
    finally { r.autoClear = clear; }
  }
}
