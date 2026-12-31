// Draws how far everything that moves by itself has moved across the picture since the last frame: the players, their hair, the coaches, the referees, everybody on the benches, those at the ends with their cameras and mops, and the ball.
// Each has a twin here that shares its shape and remembers where it was. Faces' expressions and the folds of the cloth are too small to matter, and a shooting shirt is close enough to the man inside it.
import * as THREE from 'three';
import { MOTION_FRAG, motionVert } from '../shaders.js';
const val = value => ({ value });
class Twin {
  // of: the mesh it follows. kind: 'player' or 'coach', which hang on bones, or 'hair' or 'ball', which are stiff. cloth: where the cloth's control points start in the bones' texture, in fours.
  constructor(of, kind, cloth, shared) {
    const boned = kind === 'player' || kind === 'coach', u = { ...shared }; this.of = of; this.known = false; // known: it was in the last frame too
    if (boned) { const { image } = of.skeleton.boneTexture; this.bones = of.skeleton.boneMatrices; this.was = new THREE.DataTexture(new Float32Array(this.bones.length), image.width, image.height, THREE.RGBAFormat, THREE.FloatType); u.tNow = val(of.skeleton.boneTexture); u.tOld = val(this.was); } else { this.was = new THREE.Matrix4(); u.uWas = val(this.was); }
    this.mesh = new THREE.Mesh(of.geometry, new THREE.ShaderMaterial({ vertexShader: motionVert(kind, cloth), fragmentShader: MOTION_FRAG, uniforms: u, side: THREE.DoubleSide })); this.mesh.frustumCulled = this.mesh.matrixAutoUpdate = this.mesh.matrixWorldAutoUpdate = false;
  }
  remember() { if (this.bones) { this.was.image.data.set(this.bones); this.was.needsUpdate = true; } else this.was.copy(this.of.matrixWorld); }
  follow(cut) {
    const { mesh, of } = this; mesh.visible = of.visible; if (!of.visible) return; if (mesh.geometry !== of.geometry) { mesh.geometry = of.geometry; this.known = false; } mesh.matrixWorld.copy(of.matrixWorld); if (cut || !this.known) this.remember();
  }
  dispose() { this.mesh.material.dispose(); if (this.bones) this.was.dispose(); }
}
export class Motion {
  constructor(squad, ball) { this.squad = squad; this.ball = ball; this.scene = new THREE.Scene(); this.twins = new Map(); this.shared = { uNow: val(new THREE.Matrix4()), uOld: val(new THREE.Matrix4()) }; } // uNow, uOld: from the world to the picture, this frame and last
  cast() { const { squad: { players, coaches, sideline: { crew, staff }, officials: { men }, press }, ball } = this; return [[ball.mesh, 'ball'], ...press.held.flat().map(m => [m, 'ball']), ...[...players, ...crew.map(c => c.S)].flatMap(p => [[p.mesh, 'player', p.x0 / 4 + 4], [p.hair, 'hair'], ...(p.tail && p.hair.visible ? [[p.tail.mesh, 'tail']] : [])]), ...[...coaches, ...[...staff, ...men, ...press.men].map(c => c.suit)].map(c => [c.mesh, 'coach'])]; }
  // now, old: the camera this frame and last, without the shift. cut: the last frame showed something else.
  draw(renderer, target, camera, now, old, cut) {
    const { scene, twins, shared } = this, cast = this.cast(), here = new Set(cast.map(c => c[0])); shared.uNow.value.copy(now); shared.uOld.value.copy(old); for (const [of, t] of twins) if (!here.has(of)) { scene.remove(t.mesh); t.dispose(); twins.delete(of); }
    for (const [of, kind, cloth] of cast) { let t = twins.get(of); if (!t) { t = new Twin(of, kind, cloth, shared); twins.set(of, t); scene.add(t.mesh); } t.follow(cut); }
    // the outermost shell stands for all of a man's hair
    const hair = cast.filter(([of, kind]) => kind === 'hair' && of.visible).map(([of]) => of.geometry), n = hair.map(g => g.instanceCount); for (const g of hair) g.instanceCount = 1; renderer.setRenderTarget(target); renderer.render(scene, camera); hair.forEach((g, i) => { g.instanceCount = n[i]; });
    for (const t of twins.values()) { t.known = t.mesh.visible; if (t.known) t.remember(); }
  }
}
