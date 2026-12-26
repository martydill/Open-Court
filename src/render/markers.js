// The marks round the players: a ring under yours that shows his energy, one under the man a pass would find, one where a play wants you to go, and an arrow overhead.
import * as THREE from 'three';
const SEG = 48, rgb = (...c) => new THREE.Color(...c);
export class Markers {
  constructor(scene, zc) {
    this.zc = zc; const ring = (r0, r1, color, opacity) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, SEG).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })); m.position.y = .014; m.renderOrder = 2; m.visible = false; scene.add(m); return m; };
    this.dim = ring(.40, .475, rgb(.02, .03, .035), .55); this.ring = ring(.40, .475, rgb(2.6, .75, .12), .95); this.target = ring(.40, .44, rgb(.3, 1.6, 1.7), .8); this.goal = ring(.52, .60, rgb(2.2, 2.0, .7), .85); this.arrow = new THREE.Mesh(new THREE.ConeGeometry(.10, .16, 3).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: rgb(2.4, .7, .12) })); this.arrow.visible = false; scene.add(this.arrow); this.all = [this.ring, this.target, this.goal, this.arrow, this.dim]; this.head = [0, 0, 0];
  }
  hide() { for (const m of this.all) m.visible = false; }
  // hides them for as long as fn runs
  without(fn) { const v = this.all.map(m => m.visible); this.hide(); fn(); this.all.forEach((m, i) => { m.visible = v[i]; }); }
  // energy runs 0 to 1 and shortens the ring; low turns it red
  under(p, on, energy, low) {
    for (const m of [this.ring, this.dim]) { m.visible = on; m.position.x = p.x; m.position.z = p.z + this.zc; m.scale.setScalar(p.act && p.act.name !== 'pass' ? .75 : 1); } this.dim.position.y = .012; this.ring.geometry.setDrawRange(0, 6 * Math.max(1, Math.round(SEG * energy))); this.ring.material.color.setRGB(low ? 2.8 : 2.6, low ? .12 : .75, low ? .10 : .12);
  }
  over(p, on, time) { this.arrow.visible = on; if (!on) return; const h = p.rig.bone('Head', this.head); this.arrow.position.set(h[0], h[1] + .42 + Math.sin(time * 5) * .02, h[2] + this.zc); this.arrow.rotation.y = time * 2; }
  put(m, q) { m.visible = !!q; if (q) { m.position.x = q.x; m.position.z = q.z + this.zc; } }
  aim(q) { this.put(this.target, q); }
  place(q) { this.put(this.goal, q); }
}
