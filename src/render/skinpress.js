// Gives a man the eyes, nose and mouth of others who share his colouring, then presses his own pores, lines and scars into the bumps and shine of the head he shares with others, and paints his beard, brows and freckles on its picture. Done once when he is dressed, so it costs nothing while he plays.
import * as THREE from 'three';
import { FS_VERT, PAINT_FRAG, SKIN_FRAG } from '../shaders.js';
import { complexion, paint, shaves } from '../characters/complexion.js';
const W = 912, H = 768; // the size of assets/heads/close/<id>_n.jpg
const PW = 1216, PH = 1024; // and of <id>.webp
export class SkinPress {
  constructor(renderer) {
    const value = v => ({ value: v }), v3 = () => value(new THREE.Vector3()); this.renderer = renderer; this.flat = new THREE.Scene(); this.eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const own = { tEyes: value(null), tNose: value(null), tMouth: value(null), uKin: v3(), uShave: value(0), uYoung: value(0) }, lent = () => ({ ...own, tEyes: value(null), tNose: value(null), tMouth: value(null) }), grow = { uBeard: value(new THREE.Vector4()), uGrow: v3() }; this.u = { ...lent(), ...grow, tBase: value(null), uSeed: value(0), uOil: value(0), uGain: value(new THREE.Vector2()), uPore: v3(), uBrow: v3(), uFace: v3(), uSpots: value(new THREE.Vector2()), uScar: value(new THREE.Vector4()) }; this.c = { ...lent(), ...grow, tBase: value(null), uHair: v3(), uMarks: v3(), uMore: v3(), uArch: value(new THREE.Vector4()), uMole: value([0, 1, 2].map(() => new THREE.Vector3())) };
    const [bumps, colors] = [[SKIN_FRAG, this.u], [PAINT_FRAG, this.c]].map(([fragmentShader, uniforms]) => new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false })); this.bumps = bumps; this.colors = colors; this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bumps); this.quad.frustumCulled = false; this.flat.add(this.quad);
  }
  // somewhere to keep one man's skin: its bumps and its picture
  sheet() { const keep = (w, h, more) => new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8, ...more }); return { bumps: keep(W, H), colors: keep(PW, PH, { colorSpace: THREE.SRGBColorSpace }) }; }
  draw(to, material) { const { renderer: R } = this, was = R.getRenderTarget(); this.quad.material = material; R.setRenderTarget(to); R.render(this.flat, this.eye); R.setRenderTarget(was); return to.texture; }
  // pics: the close-ups of his head. pale: whether he has light skin. lent: the close-ups of the men whose eyes, nose and mouth he has, with null for his own; or nothing. Returns the pictures to use instead.
  press(sheet, pics, man, pale, lent) {
    ['tEyes', 'tNose', 'tMouth'].forEach((k, i) => { const f = lent && lent[i]; this.u[k].value = (f || pics).relief; this.c[k].value = (f || pics).near; this.u.uKin.value.setComponent(i, f ? 1 : 0); }); this.u.uShave.value = this.u.uKin.value.z && shaves(man) ? 1 : 0;
    const { u, c } = this, s = complexion(man), d = paint(man, pale); u.tBase.value = pics.relief; u.uYoung.value = s.young; u.uSeed.value = s.seed; u.uOil.value = s.oil; u.uGain.value.set(s.relief, s.shine); u.uPore.value.set(s.pores, s.grain, s.uneven); u.uBrow.value.set(s.brow, s.rows, s.gap); u.uFace.value.set(s.frown, s.eyes, s.smile); u.uSpots.value.set(s.pits, s.bumps); u.uScar.value.set(...(s.scar || [0, 0, 0, 0]));
    c.tBase.value = pics.near; c.uBeard.value.set(...d.beard); c.uGrow.value.set(d.seed, d.thick, d.low); c.uHair.value.set(...d.color); c.uMarks.value.set(d.brows, d.flush, d.freckles); c.uArch.value.set(...d.arch); c.uMore.value.set(d.lips, d.rings, d.patchy); c.uMole.value.forEach((v, i) => v.set(...(d.moles[i] || [0, 0, 0])));
    return { relief: this.draw(sheet.bumps, this.bumps), near: this.draw(sheet.colors, this.colors) };
  }
}
