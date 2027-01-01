// Both baskets as they are drawn: nets that play recorded frames, and rims that bend under a dunker.
import { buildNet } from '../venue/net.js';
import { unpack } from '../animation/anim.js';
import { len3, sm } from '../math.js';
import { netPose, SIZE } from './net.js';
const FAINT = .2; // how much is left of a stand that has faded
export class Baskets {
  // The far basket is a mirror image of the near one, so its net frames are turned round once here.
  constructor(scene, { net }, zc) {
    this.scene = scene; this.zc = zc; this.rimZ = net.rim[2]; this.dt = net.dt; this.hit = net.hit; const near = unpack(net.net, net.shape.net), edges = unpack(net.netE, net.shape.netE), far = new Float32Array(near.length); for (let i = 0; i < near.length; i += 3) { far[i] = -near[i]; far[i + 1] = near[i + 1]; far[i + 2] = 2 * zc - near[i + 2]; }
    this.frames = [near, far]; this.count = near.length / SIZE; this.nets = [buildNet(scene, edges), buildNet(scene, edges)]; this.bent = new Float32Array(SIZE); this.rims = []; this.tilt = [0, 0]; this.boards = [[], []]; this.ghosts = [[], []]; this.copy = null; // tilt: radians, and boards: the parts to hide when they block the view, and ghosts: the same parts, to see through
  }
  get meshes() { return this.nets.map(n => n.mesh); }
  // take over the hoop of a newly built arena
  attach({ hoop }) {
    for (const o of this.ghosts.flat()) { o.removeFromParent(); o.material.dispose(); } if (this.copy) this.scene.remove(this.copy); const copy = this.copy = hoop.clone(true); copy.rotation.y = Math.PI; copy.position.z = 2 * this.zc; this.scene.add(copy); this.rims = [hoop, copy].map(h => h.children.find(o => o.name === 'rim'));
    [hoop, copy].forEach((h, k) => { this.boards[k] = h.children.filter(o => o.userData.behind); this.ghosts[k] = this.boards[k].filter(o => !o.material.transparent).map(o => this.ghost(h, o)); });
    for (const n of this.nets) n.f = -1; this.show(0, 0); this.show(1, 0);
  }
  // They are in the scene from the start, so that their shaders are ready when they are needed
  ghost(hoop, o) { const m = o.material.clone(), g = o.clone(); Object.assign(m, { transparent: true, depthWrite: false, forceSinglePass: true, onBeforeCompile: o.material.onBeforeCompile, customProgramCacheKey: o.material.customProgramCacheKey }); g.material = m; g.userData = {}; g.visible = false; hoop.add(g); return g; }
  // net k in frame f, hanging from the rim as it is tilted now
  show(k, f, entry, ball) {
    const net = this.nets[k], a = this.tilt[k], frames = this.frames[k];
    if (!f && !net.f && net.a === a) return;
    net.f = f;
    net.a = a;
    this.rims[k].rotation.x = -a;
    if (!f && !a) { net.set(frames); return; }
    netPose(this.bent, frames, f, this.center(k), k ? -1 : 1, a, entry, ball, this.hit);
    net.set(this.bent);
  }
  center(k) { return k ? 2 * this.zc - this.rimZ : this.rimZ; }
  // ago is in seconds. Use the same world-space ball the camera sees.
  swing(k, ago, entry, ball) {
    const f = this.hit + ago / this.dt;
    this.show(k, ago >= 0 && f < this.count - 1 ? f : 0, entry, ball);
  }
  follow(G, ball) {
    for (const k of [0, 1]) {
      this.tilt[k] = G.hoops.rim[k].a;
      this.swing(k, G.t - G.hoops.through[k], G.hoops.entry[k], ball);
    }
  }
  // From above, what stands behind the glass would cover the men under it. From anywhere else it stays, or the board would hang in the air, but from behind it fades as far as `thin` says.
  clearView({ p, t, above, thin = 0 }) {
    [1, -1].forEach((s, k) => {
      const free = p.z * s < 12.2 || p.z * s < t.z * s, on = free || !above, faint = on && !free && thin > .02, left = 1 - (1 - FAINT) * thin;
      for (const o of this.boards[k]) o.visible = on && (!faint || !!o.material.transparent); for (const o of this.ghosts[k]) { o.visible = faint; o.material.opacity = left; }
    });
  }
  // Fade the knots in when the rim spans 90 to 180 pixels.
  thread(px, camera) {
    for (const [k, net] of this.nets.entries()) {
      const distance = len3(camera.x, camera.y - 2.82, camera.z - this.center(k));
      net.detail(px, sm(90, 180, .475 / (px * distance)));
    }
  }
}
