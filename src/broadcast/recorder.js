// Remembers the last few seconds as bone matrices, so they can be shown again from anywhere.
import * as THREE from 'three';
import { clamp, mix } from '../math.js';
export const FRAMES = 420; const GAP = .0125, REST = 9; // FRAMES: seven seconds at 60 a second, enough for a steal and the dunk it led to. GAP: the least time between two, or a fast screen would fill it too soon. REST: numbers per frame besides the bones: the ball's place and turn, and how far each rim is bent
export class Recorder {
  // others: the people round the floor, who remember their own poses
  constructor(players, ball, baskets, others) { this.players = players; this.others = others; this.ball = ball; this.baskets = baskets; this.size = players[0].bm.length; this.time = new Float32Array(FRAMES); this.feet = new Float32Array(FRAMES * players.length * 2); this.bones = Array.from({ length: FRAMES }, () => null); this.rest = new Float32Array(FRAMES * REST); this.qa = new THREE.Quaternion(); this.qb = new THREE.Quaternion(); this.clear(); }
  clear() { this.n = 0; this.i = this.i || 0; } // frames held, and where the next one goes
  add(G) {
    const last = this.time[(this.i + FRAMES - 1) % FRAMES]; if (this.n && G.t >= last && G.t - last < GAP) return; const { i, size, ball: { position: p, quaternion: q } } = this, m = this.bones[i] || (this.bones[i] = new Float32Array(this.players.length * size)); this.players.forEach((s, k) => m.set(s.bm, k * size)); for (const o of this.others) o.remember(i); this.time[i] = G.t; this.players.forEach((s, k) => { const p = G.p[k]; this.feet.set([p.x, p.z], (i * this.players.length + k) * 2); }); this.rest.set([p.x, p.y, p.z, q.x, q.y, q.z, q.w, G.hoops.rim[0].a, G.hoops.rim[1].a], i * REST); this.i = (i + 1) % FRAMES; this.n = Math.min(FRAMES, this.n + 1);
  }
  nearest(t) {
    let i = 0, best = Infinity;
    for (let k = 0; k < this.n; k++) {
      const j = (this.i - 1 - k + FRAMES) % FRAMES, d = Math.abs(this.time[j] - t);
      if (d < best) { best = d; i = j; }
    }
    return i;
  }
  // Look at the recording without moving the displayed bodies or ball.
  sample(t, zc) {
    const i = this.nearest(t), time = this.time[i], j = i * REST;
    if (!this.n || Math.abs(time - t) > .1) return null;
    const ball = { x: this.rest[j], y: this.rest[j + 1], z: this.rest[j + 2] - zc };
    return { ball, time, matrices: this.bones[i], size: this.size };
  }
  // where every man stood at time t, near enough: [x, z] by number
  stood(t) { const i = this.nearest(t); return this.players.map((s, k) => { const o = (i * this.players.length + k) * 2; return [this.feet[o], this.feet[o + 1]]; }); }
  // put everything back where it was at time t, between the two nearest frames
  play(t) {
    const at = k => (this.i - this.n + k + FRAMES * 2) % FRAMES, T = this.time, { size, rest: R, ball } = this; let a = 0, b = 0; for (let k = 0; k < this.n - 1; k++) { a = at(k); b = at(k + 1); if (T[b] >= t) break; } const w = clamp((t - T[a]) / Math.max(1e-4, T[b] - T[a]), 0, 1), A = this.bones[a], B = this.bones[b], x = a * REST, y = b * REST, v = k => mix(R[x + k], R[y + k], w);
    this.players.forEach((s, k) => { const o = k * size; for (let i = 0; i < size; i++) s.bm[i] = A[o + i] + (B[o + i] - A[o + i]) * w; s.sk.boneTexture.needsUpdate = true; }); for (const o of this.others) o.recall(a, b, w); ball.position.set(v(0), v(1), v(2)); ball.quaternion.copy(this.qa.fromArray(R, x + 3)).slerp(this.qb.fromArray(R, y + 3), w); this.baskets.tilt[0] = v(7); this.baskets.tilt[1] = v(8);
  }
}
