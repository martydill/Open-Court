// Presses his own pores, lines and scars into the bumps and shine of the head he shares with others, and paints his beard, brows and freckles on its picture. A goatee that he has shaved off is covered with the mouth and chin of somebody who has none. Done once when he is dressed, so it costs nothing while he plays.
import * as THREE from 'three';
import { usesContour } from '../characters/likeness.js';
import { FS_VERT, PAINT_FRAG, SKIN_FRAG } from '../shaders.js';
import { bearded, complexion, paint, shaves } from '../characters/complexion.js';
const W = 1216, H = 1024; // both close-up maps use the full scan
export class SkinPress {
  constructor(renderer) {
    const value = v => ({ value: v }), v3 = () => value(new THREE.Vector3()); this.renderer = renderer; this.flat = new THREE.Scene(); this.eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const own = { uShave: value(0), uYoung: value(0), uContour: value(0) }, lent = () => ({ ...own, tMouth: value(null) }), grow = { uBeard: value(new THREE.Vector4()), uGrow: v3() }; this.u = { ...lent(), ...grow, tBase: value(null), uSeed: value(0), uOil: value(0), uGain: value(new THREE.Vector2()), uPore: v3(), uBrow: v3(), uFace: v3(), uSpots: value(new THREE.Vector2()), uScar: value(new THREE.Vector4()) }; this.c = { uDetail: value(0), ...lent(), ...grow, tBase: value(null), uHair: v3(), uMarks: v3(), uMore: v3(), uArch: value(new THREE.Vector4()), uClean: value(1), uStubble: value(new THREE.Vector2()), uMole: value([0, 1, 2].map(() => new THREE.Vector3())) };
    const [bumps, colors] = [[SKIN_FRAG, this.u], [PAINT_FRAG, this.c]].map(([fragmentShader, uniforms]) => new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false })); this.bumps = bumps; this.colors = colors; this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bumps); this.quad.frustumCulled = false; this.flat.add(this.quad);
  }
  // somewhere to keep one man's skin: its bumps and its picture
  sheet() { const keep = (w, h, more) => new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8, ...more }); return { bumps: keep(W, H), colors: keep(W, H, { colorSpace: THREE.SRGBColorSpace }) }; }
  draw(to, material) { const { renderer: R } = this, was = R.getRenderTarget(); this.quad.material = material; R.setRenderTarget(to); R.render(this.flat, this.eye); R.setRenderTarget(was); return to.texture; }
  // pics: the close-ups of his head. pale: whether he has light skin. lent: the close-ups of the man whose mouth he has, in a list, with null for his own; or nothing. Returns the pictures to use instead.
  press(sheet, pics, man, pale, lent) {
    { const f = lent && lent[0]; this.u.tMouth.value = (f || pics).relief; this.c.tMouth.value = (f || pics).near; this.u.uShave.value = f && shaves(man) ? 1 : 0; }
    const { u, c } = this, s = complexion(man), d = paint(man, pale); u.tBase.value = pics.relief; u.uYoung.value = s.young; c.uDetail.value = s.detail; u.uSeed.value = s.seed; u.uOil.value = s.oil; u.uGain.value.set(s.relief, s.shine); u.uPore.value.set(s.pores, s.grain, s.uneven); u.uBrow.value.set(s.brow, s.rows, s.gap); u.uFace.value.set(s.frown, s.eyes, s.smile); u.uSpots.value.set(s.pits, s.bumps); u.uScar.value.set(...(s.scar || [0, 0, 0, 0]));
    // k31 inherits its photographed beard from p07. Reduce its contrast
    // before painting each player's own stubble over it.
    u.uContour.value = usesContour(man) ? 1 : 0;
    const head = man.look.head;
    c.uStubble.value.set(head === 'p07' || head === 'k31' ? .76 : head === 'k32' ? .34 : 0, head === 'a15' || head === 'k15' ? .85 : 0);
    c.tBase.value = pics.near; c.uClean.value = bearded(man.look.head) ? 0 : 1; c.uBeard.value.set(...d.beard); c.uGrow.value.set(d.seed, d.thick, d.low); c.uHair.value.set(...d.color); c.uMarks.value.set(d.brows, d.flush, d.freckles); c.uArch.value.set(...d.arch); c.uMore.value.set(d.lips, d.rings, d.patchy); c.uMole.value.forEach((v, i) => v.set(...(d.moles[i] || [0, 0, 0])));
    return { relief: this.draw(sheet.bumps, this.bumps), near: this.draw(sheet.colors, this.colors) };
  }
}
