// What the groups of people round the floor have in common: who of them is drawn, and how they are put back for a replay.
import * as THREE from 'three';
import { FRAMES } from '../broadcast/recorder.js';
import { mix } from '../math.js';
const ROOM = 1.6; // metres from the middle of his back that a man keeps within
const CLOSE = 1.5; // metres from the camera, within which nobody is drawn
export class Company {
  // men: the figures, { suit, rig, ran: whether he has a pose yet, k: how far into his job he is, 0 to 1, tape: his poses, as recorded }
  constructor(app, phone) { Object.assign(this, { app, phone, zc: app.stage.zc, men: [], on: false, job: null }); this.sphere = new THREE.Sphere(); }
  meshes() { return this.men.map(c => c.suit.mesh); }
  show(on) { this.on = on; if (!on) for (const m of this.meshes()) m.visible = false; }
  // whether anybody is there to be seen at all
  open(G) { const { stage, mode } = this.app; this.show(!stage.inGym && !G.o.solo && mode !== 'office'); return this.on; }
  // put the poses on the models, for whoever is in the picture and not in the way of it
  view(camera, frustum) { if (!this.on) return; for (const c of this.men) { const { mesh } = c.suit; mesh.visible = c.ran && this.seen(c, camera, frustum); if (mesh.visible) c.suit.show(c.rig); } }
  seen(c, camera, frustum) {
    const i = c.rig.L.C.Spine1 * 3, P = c.rig.P, { mesh } = c.suit, room = mesh.boundingSphere; room.center.set(P[i], P[i + 1], P[i + 2]); room.radius = ROOM; /* three goes by it too, for the reflection and the shadows */ const at = this.sphere.copy(room).translate(mesh.position).center, eye = camera.position; if (at.distanceTo(eye) < CLOSE || !frustum.intersectsSphere(this.sphere)) return false; if (!this.tight) return true;
    const { t } = this.app.director.cam, dx = t.x - eye.x, dz = t.z + this.zc - eye.z, l = dx * dx + dz * dz || 1, k = ((at.x - eye.x) * dx + (at.z - eye.z) * dz) / l; return !(k > 0 && k < .85 && Math.hypot(at.x - eye.x - dx * k, at.z - eye.z - dz * k) < .7);
  }
  // a low camera is on one man, and nobody may walk between them: replays, introductions, the menu and looks at a player
  get tight() { const { replay, mode, cutaway, finale } = this.app; return !!(replay.now || mode === 'intro' || mode === 'menu' || finale || cutaway.shot && cutaway.shot.on); }
  // --------------------------------------------------------------- replays, as in sideline.js
  remember(i) { if (!this.on) return; for (const c of this.men) { if (!c.ran) continue; const { G, P } = c.rig, m = G.length, n = m + P.length + 1; if (!c.tape) c.tape = new Float32Array(FRAMES * n).fill(NaN); c.tape.set(G, i * n); c.tape.set(P, i * n + m); c.tape[i * n + n - 1] = c.k || 0; } }
  recall(a, b, w) { if (!this.on) return; for (const c of this.men) { const { tape: T, rig: { G, P } } = c; if (!T) continue; const m = G.length, n = m + P.length + 1, x = a * n, y = b * n; if (!(T[x] === T[x] && T[y] === T[y])) continue; const v = k => mix(T[x + k], T[y + k], w); for (let k = 0; k < m; k++) G[k] = v(k); for (let k = m; k < n - 1; k++) P[k - m] = v(k); c.k = v(n - 1); } }
}
