// Both baskets as they are drawn: nets that play recorded frames, and rims that bend under a dunker.
import { buildNet } from '../venue/arena.js';
import { unpack } from '../animation/anim.js';
import { clamp } from '../math.js';
const SIZE = 324, SWISH = 7; // numbers in one frame of the net, and the frame where a ball comes through
export class Baskets {
  // The far basket is a mirror image of the near one, so its net frames are turned round once here.
  constructor(scene, { net }, zc) {
    this.scene = scene; this.zc = zc; this.rimZ = net.rim[2]; this.dt = net.dt; const near = unpack(net.net, net.shape.net), edges = unpack(net.netE, net.shape.netE), far = new Float32Array(near.length); for (let i = 0; i < near.length; i += 3) { far[i] = -near[i]; far[i + 1] = near[i + 1]; far[i + 2] = 2 * zc - near[i + 2]; }
    this.frames = [near, far]; this.count = near.length / SIZE; this.nets = [buildNet(scene, edges), buildNet(scene, edges)]; this.bent = new Float32Array(SIZE); this.rims = []; this.tilt = [0, 0]; this.boards = [[], []]; this.copy = null; // tilt: radians, and boards: the parts to hide when they block the view
  }
  get meshes() { return this.nets.map(n => n.mesh); }
  // take over the hoop of a newly built arena
  attach({ hoop, glass }) {
    if (this.copy) this.scene.remove(this.copy); const copy = this.copy = hoop.clone(true); copy.rotation.y = Math.PI; copy.position.z = 2 * this.zc; this.scene.add(copy); this.rims = [hoop, copy].map(h => h.children.find(o => o.name === 'rim')); this.boards = [[], []];
    copy.children.forEach((c, i) => { const o = hoop.children[i], g = o.geometry; if (o.material && o !== glass && g.type !== 'TorusGeometry' && !(g.type === 'PlaneGeometry' && o.position.z < this.rimZ + .39 && o.position.y < 4.1)) { this.boards[0].push(o); this.boards[1].push(c); } });
    for (const n of this.nets) n.f = -1; this.show(0, 0); this.show(1, 0);
  }
  // net k in frame f, hanging from the rim as it is tilted now
  show(k, f) {
    const net = this.nets[k], a = this.tilt[k], N = this.frames[k]; f = clamp(Math.round(f), 0, this.count - 1); if (net.f === f && net.a === a) return; net.f = f; net.a = a; this.rims[k].rotation.x = -a; const o = f * SIZE; if (!a) { net.set(N, o); return; }
    const s = Math.sin(a), sg = k ? -1 : 1, pz = k ? 2 * this.zc - this.rimZ - .36 : this.rimZ + .36, B = this.bent; for (let i = 0; i < SIZE; i += 3) { const q = (pz - N[o + i + 2]) * sg; B[i] = N[o + i]; B[i + 1] = N[o + i + 1] - q * s; B[i + 2] = N[o + i + 2] - sg * .048 * s; } net.set(B, 0);
  }
  // `ago`: seconds since a ball came through
  swing(k, ago, end = 1.05) { this.show(k, ago >= 0 && ago < end ? SWISH + ago / this.dt : 0); }
  follow(G) { for (const k of [0, 1]) { this.tilt[k] = G.hoops.rim[k].a; this.swing(k, G.t - G.hoops.through[k]); } }
  // don't look through the back of a backboard
  clearView({ p, t }) { const near = p.z < 12.2 || p.z < t.z, far = p.z > -12.2 || p.z > t.z; for (const o of this.boards[1]) o.visible = far; for (const o of this.boards[0]) o.visible = near; }
  // the size of a pixel one metre away, for the thickness of the strings
  thread(px) { for (const n of this.nets) n.mesh.material.uniforms.px.value = px; }
}
