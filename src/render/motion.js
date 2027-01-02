// Draws how far everything that moves by itself has moved across the picture since the last frame: the players, their hair, the coaches, the referees, everybody on the benches, those at the ends with their cameras and mops, and the ball.
// Each has a twin here that shares its shape and remembers where it was. Faces' expressions and the folds of the cloth are too small to matter, and a shooting shirt is close enough to the man inside it.
import * as THREE from 'three';
import { MOTION_FRAG, motionVert } from '../shaders.js';
const val = value => ({ value });
class Twin {
  // of: the mesh it follows. kind: 'player' or 'coach', which hang on bones, or 'hair' or 'ball', which are stiff. cloth: where the cloth's control points start in the bones' texture, in fours.
  constructor(of, kind, cloth, shared) {
    const boned = kind === 'player' || kind === 'coach', u = { ...shared }; this.of = of; this.hair = kind === 'hair'; this.known = false; // known: it was in the last frame too
    if (boned) { const { image } = of.skeleton.boneTexture; this.bones = image.data; this.was = new THREE.DataTexture(new Float32Array(this.bones.length), image.width, image.height, THREE.RGBAFormat, THREE.FloatType); u.tNow = val(of.skeleton.boneTexture); u.tOld = val(this.was); } else { this.was = new THREE.Matrix4(); u.uWas = val(this.was); }
    this.mesh = new THREE.Mesh(of.geometry, new THREE.ShaderMaterial({ vertexShader: motionVert(kind, cloth), fragmentShader: MOTION_FRAG, uniforms: u, side: THREE.DoubleSide })); this.mesh.matrixAutoUpdate = this.mesh.matrixWorldAutoUpdate = false;
    // Share the moving bounds used in the colour pass. An offscreen twin
    // still remembers its pose in case it enters the next frame.
    this.mesh.frustumCulled = !!of.boundingSphere && of.frustumCulled;
    if (this.mesh.frustumCulled) this.mesh.boundingSphere = of.boundingSphere;
  }
  remember() { if (this.bones) { this.was.image.data.set(this.bones); this.was.needsUpdate = true; } else this.was.copy(this.of.matrixWorld); }
  follow() {
    const { mesh, of } = this; mesh.visible = of.visible; if (!of.visible) return;
    // A figure outside both the camera and the lamps can miss Three's update.
    if (this.bones) of.skeleton.update();
    if (mesh.geometry !== of.geometry) { mesh.geometry = of.geometry; this.known = false; } mesh.matrixWorld.copy(of.matrixWorld);
  }
  dispose() { this.mesh.material.dispose(); if (this.bones) this.was.dispose(); }
}
export class Motion {
  constructor(squad, ball) { this.squad = squad; this.ball = ball; this.scene = new THREE.Scene(); this.twins = new Map(); this.hair = []; this.shared = { uNow: val(new THREE.Matrix4()), uOld: val(new THREE.Matrix4()) }; } // uNow, uOld: from the world to the picture, this frame and last
  include(of, kind, cloth) {
    let t = this.twins.get(of);
    if (!t) { t = new Twin(of, kind, cloth, this.shared); this.twins.set(of, t); this.scene.add(t.mesh); }
    t.here = true;
  }
  player(p) {
    this.include(p.mesh, 'player', p.x0 / 4 + 4);
    this.include(p.hair, 'hair');
    if (p.tail && p.hair.visible) this.include(p.tail.mesh, 'tail');
  }
  // Mark the twins in this frame directly, without rebuilding a list and a set of meshes.
  cast() {
    const { players, coaches, sideline: { crew, staff }, officials: { men }, press } = this.squad;
    this.include(this.ball.mesh, 'ball');
    for (const tools of press.held) for (const m of tools) this.include(m, 'ball');
    for (const p of players) this.player(p);
    for (const c of crew) this.player(c.S);
    for (const c of coaches) this.include(c.mesh, 'coach');
    for (const c of staff) this.include(c.suit.mesh, 'coach');
    for (const c of men) this.include(c.suit.mesh, 'coach');
    for (const c of press.men) this.include(c.suit.mesh, 'coach');
  }
  // now, old: the camera this frame and last, without the shift. cut: the last frame showed something else.
  draw(renderer, target, camera, now, old, cut) {
    const { scene, twins, shared, hair } = this;
    this.cast();
    hair.length = 0;
    for (const t of twins.values()) {
      if (!t.here) { scene.remove(t.mesh); t.dispose(); twins.delete(t.of); continue; }
      t.here = false;
      t.follow();
      const known = t.known;
      t.known = t.mesh.visible;
      if (!t.known) continue;
      if (cut || !known) t.remember();
      if (t.hair) { t.shells = t.mesh.geometry.instanceCount; hair.push(t); }
    }
    // A cut needs today's poses for the following frame, but no velocities.
    if (cut) return;
    shared.uNow.value.copy(now); shared.uOld.value.copy(old);
    renderer.setRenderTarget(target);
    // the outermost shell stands for all of a man's hair
    for (const t of hair) t.mesh.geometry.instanceCount = 1;
    try { renderer.render(scene, camera); }
    finally { for (const t of hair) t.mesh.geometry.instanceCount = t.shells; }
    for (const t of twins.values()) if (t.known) t.remember();
  }
}
