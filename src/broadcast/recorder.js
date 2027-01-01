// Remembers the last few seconds as bone matrices, so they can be shown again from anywhere.
import * as THREE from 'three';
import { clamp } from '../math.js';
import { playback } from '../animation/playback.js';
export const FRAMES = 420; const GAP = .0125, REST = 10; // FRAMES: seven seconds at 60 a second, enough for a steal and the dunk it led to. GAP: the least time between two, or a fast screen would fill it too soon. REST: numbers per frame besides the bones: the ball's place, turn and compression, and how far each rim is bent
export class Recorder {
  // others: the people round the floor, who remember their own poses
  constructor(players, ball, baskets, others) { this.players = players; this.others = others; this.ball = ball; this.baskets = baskets; this.size = players[0].bm.length; this.time = new Float32Array(FRAMES); this.feet = new Float32Array(FRAMES * players.length * 2); this.bones = Array.from({ length: FRAMES }, () => null); this.rest = new Float32Array(FRAMES * REST); this.qa = new THREE.Quaternion(); this.qb = new THREE.Quaternion(); this.clear(); }
  clear() { this.n = 0; this.i = this.i || 0; } // frames held, and where the next one goes
  add(G) {
    const last = this.time[(this.i + FRAMES - 1) % FRAMES]; if (this.n && G.t >= last && G.t - last < GAP) return; const { i, size, ball: { position: p, quaternion: q } } = this, m = this.bones[i] || (this.bones[i] = new Float32Array(this.players.length * size)); this.players.forEach((s, k) => m.set(s.bm, k * size)); for (const o of this.others) o.remember(i); this.time[i] = G.t; this.players.forEach((s, k) => { const p = G.p[k]; this.feet.set([p.x, p.z], (i * this.players.length + k) * 2); }); this.rest.set([p.x, p.y, p.z, q.x, q.y, q.z, q.w, G.hoops.rim[0].a, G.hoops.rim[1].a, this.ball.squash || 0], i * REST); this.i = (i + 1) % FRAMES; this.n = Math.min(FRAMES, this.n + 1);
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
    if (!this.n) return;
    const at = k => (this.i - this.n + k + FRAMES) % FRAMES, T = this.time, { size, rest: R, ball } = this;
    let j = 0;
    while (j + 2 < this.n && T[at(j + 1)] < t) j++;
    const a = at(j), b = this.n > 1 ? at(j + 1) : a;
    const prev = j > 0 && T[at(j - 1)] < T[a] ? at(j - 1) : a;
    const next = j + 2 < this.n && T[at(j + 2)] > T[b] ? at(j + 2) : b;
    const span = Math.max(1e-4, T[b] - T[a]), w = clamp((t - T[a]) / span, 0, 1);
    const sample = playback(w, T[a] - T[prev], span, T[next] - T[b]);
    const P = this.bones[prev], A = this.bones[a], B = this.bones[b], N = this.bones[next];
    this.players.forEach((s, k) => {
      for (let i = 0, o = k * size; i < size; i++, o++) s.bm[i] = sample(P[o], A[o], B[o], N[o]);
      s.sk.boneTexture.needsUpdate = true;
    });
    for (const o of this.others) o.recall(a, b, w);
    const v = k => sample(R[prev * REST + k], R[a * REST + k], R[b * REST + k], R[next * REST + k], true);
    ball.position.set(v(0), v(1), v(2));
    ball.quaternion.copy(this.qa.fromArray(R, a * REST + 3)).slerp(this.qb.fromArray(R, b * REST + 3), w);
    ball.squash = v(9);
    this.baskets.tilt[0] = v(7); this.baskets.tilt[1] = v(8);
  }
}
