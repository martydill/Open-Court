// Everybody on his feet who isn't playing or coaching: the three referees, and one of the staff standing at the far end of each bench.
import * as THREE from 'three';
import { Rig } from '../animation/anim.js';
import { Referees } from '../animation/referees.js';
import { pose } from '../animation/upright.js';
import { makeSuit } from '../characters/bench.js';
import { LOOKS, MODEL, polo, referee } from '../characters/uniform.js';
import { FRAMES } from '../broadcast/recorder.js';
import { json, tex } from '../assets.js';
import { clamp, dice, mix, wrap } from '../math.js';
const POST = { x: 9.75, z: 12.95 }, CLOSE = 1.5, WAYS = ['folded', 'behind', 'front', 'hips', 'folded']; // POST: where the man by the bench stands. CLOSE: metres from the camera, within which nobody is drawn
export class Officials {
  // men: the figures, { suit, rig, ref: which referee, or -1, me: where he is and what he is doing, look: what he watches }
  constructor(app, phone) { Object.assign(this, { app, phone, zc: app.stage.zc, men: [], on: false, crew: new Referees(), G: null, job: null, gone: null, from: null }); this.v = new THREE.Vector3(); this.sphere = new THREE.Sphere(new THREE.Vector3(), 1.6); this.o = [0, 0, 0]; this.r = dice(23); }
  meshes() { return this.men.map(c => c.suit.mesh); }
  // the same three all night, different ones for another match-up; the man by the bench is left out on a phone
  async hire(lib, teams, host) {
    for (const c of this.men.splice(0)) c.suit.dispose(); const now = this.job = {}, r = dice(teams[0].id * 131 + teams[1].id * 17 + 5), kept = new Map(), once = u => { if (!kept.has(u)) kept.set(u, json(u)); return kept.get(u); }, who = LOOKS.map((_, i) => i), take = (i = Math.floor(r() * who.length)) => who.splice(i, 1)[0], size = this.phone ? 512 : 1024; r();
    const list = [0, 1, 2].map(ref => { const [head, tone] = LOOKS[take(ref * 2 + Math.floor(r() * 3))]; return { ref, t: -1, wear: referee(4 + Math.floor(r() * 24) + ref * 24, tone, size), head }; }); if (!this.phone) for (const t of [0, 1]) { const [head, tone] = LOOKS[take()]; list.push({ ref: -1, t, wear: polo(teams[t], tone, 512), head }); }
    await Promise.all(list.map(async ({ ref, t, wear, head }) => { try {
      const suit = await makeSuit(this.app.stage.scene, lib, { model: MODEL, head, wear }, once, tex, this.zc); if (this.job !== now) { suit.dispose(); return; } const e = t === host ? 1 : -1;
      this.men.push({ ref, t, suit, rig: suit.fit(new Rig(suit.bones, 1)), ran: false, tape: null, look: [0, 1.4, 0], me: ref < 0 ? { i: t, x: POST.x, z: e * POST.z, yaw: -Math.PI / 2, vx: 0, vz: 0, pose: null, wait: 1 + r() * 3, gest: null } : this.crew.men[ref] });
    } catch (e) { console.warn(e); } }));
  }
  event(n, e) {
    this.crew.event(n, e, this.app.G); if (n !== 'score' && n !== 'block' && n !== 'steal' && n !== 'end') return; for (const { ref, t, me } of this.men) { const mine = n === 'end' ? e.win === t : e.team === t || e.team == null && e.by != null && (e.by < 5 ? 0 : 1) === t; if (ref < 0 && mine && !e.ft && this.r() < (e.dunk || e.pts === 3 || n === 'end' ? .95 : .5)) { const clip = this.r() < .5 ? 'clap' : 'clap2'; me.pose = null; me.gest = { n: clip, clip, t: -.3 - this.r() * .3, len: 2.2 }; } }
  }
  show(on) { this.on = on; if (!on) for (const m of this.meshes()) m.visible = false; }
  // the man by the bench: his arms one way or another, his eyes on the ball
  stand(me, b, dt) {
    if (me.gest && (me.gest.t += dt) > me.gest.len) me.gest = null; if (me.pose && (me.pose.t += dt) > me.pose.len) { me.pose = null; me.wait = 1 + this.r() * 5; } if (!me.pose && !me.gest && (me.wait -= dt) < 0) me.pose = { n: WAYS[Math.floor(this.r() * WAYS.length)], t: 0, len: 9 + this.r() * 16, side: this.r() < .5 ? 0 : 1 };
    const e = wrap(clamp(Math.atan2(b.x - me.x, b.z - me.z), -2.6, -.55) - me.yaw); if (Math.abs(e) > .4 || me.turning) { me.yaw += clamp(e, -1.8 * dt, 1.8 * dt); me.turning = Math.abs(e) > .06; }
  }
  sync(G, dt) {
    const { stage, mode, intro } = this.app; this.show(!stage.inGym && !G.o.solo && mode !== 'office'); if (!this.on) return; const { crew } = this, b = G.ball; if (G !== this.G) { this.G = G; crew.clear(); } if (mode === 'intro' && intro.now) crew.lineUp(); else crew.step(G, dt); const has = crew.held(G);
    for (const c of this.men) {
      const { me } = c, first = !c.ran; if (!(dt > 0) && !first) continue; if (c.ref < 0) this.stand(me, b, dt); const eye = crew.phase === 'tip' && G.jumpBall.waiting && c.ref >= 0 ? [0, 1.7, 0] : [b.x, Math.min(3.4, b.y), b.z], k = first ? 1 : 1 - Math.exp(-dt * 6); c.look = c.look.map((v, i) => v + (eye[i] - v) * k);
      const mine = has && crew.ball.m === me; pose(c.rig, me, dt || 1 / 60, { look: mine && !crew.ball.toss ? [me.x + Math.sin(me.yaw) * 5, 1.6, me.z + Math.cos(me.yaw) * 5] : c.look, gest: me.gest && me.gest.t >= 0 ? me.gest : null, ball: mine ? has : null, hip: mine ? crew.ball.hip : 0, up: crew.up === me, stroll: G.phase === 'live' ? 0 : .6 }); c.ran = true;
    }
  }
  // The ball goes where a referee has it, and back to where the game has it without a jump. True if it is in his hands
  carry(ball) {
    const G = this.app.G, H = this.crew.ball, at = this.on && this.men.some(c => c.ref >= 0 && H && this.crew.men[c.ref] === H.m) ? this.crew.held(G) : null; if (at) { this.from = at; ball.position.set(at[0], at[1], at[2] + this.zc); return true; }
    if (this.on && H && H.toss && this.from && H.let < .12) { const k = H.let / .12, p = ball.position; p.set(mix(this.from[0], p.x, k), Math.max(p.y, mix(this.from[1], p.y, k)), mix(this.from[2] + this.zc, p.z, k)); } else this.from = null; return false;
  }
  // a soft dark spot on the floor under each referee: B[i] and the next two
  shade(B, i) { for (let k = 0; k < 3; k++) { const c = this.on && this.men.find(c => c.ref === k && c.ran); if (!c) { B[i + k].set(0, -9, 99); continue; } c.rig.bone('Pelvis', this.o); B[i + k].set(this.o[0], Math.max(.55, this.o[1] - .30), this.o[2] + this.zc); } }
  // put the poses on the models, for whoever is in the picture and not in the way of it
  view(camera, frustum) { if (!this.on) return; for (const c of this.men) { const { mesh } = c.suit; mesh.visible = c.ran && this.seen(c, camera, frustum); if (mesh.visible) c.suit.show(c.rig); } }
  seen(c, camera, frustum) {
    const i = c.rig.L.C.Spine1 * 3, P = c.rig.P, at = this.sphere.center.set(P[i], P[i + 1], P[i + 2] + this.zc), eye = camera.position; if (at.distanceTo(eye) < CLOSE || !frustum.intersectsSphere(this.sphere)) return false; if (!this.tight) return true;
    const { t } = this.app.director.cam, dx = t.x - eye.x, dz = t.z + this.zc - eye.z, l = dx * dx + dz * dz || 1, k = ((at.x - eye.x) * dx + (at.z - eye.z) * dz) / l; return !(k > 0 && k < .85 && Math.hypot(at.x - eye.x - dx * k, at.z - eye.z - dz * k) < .7);
  }
  // a low camera is on one man, and nobody may walk between them: replays, introductions and looks at a player
  get tight() { const { replay, mode, cutaway, finale } = this.app; return !!(replay.now || mode === 'intro' || finale || cutaway.shot && cutaway.shot.on); }
  // --------------------------------------------------------------- replays, as in sideline.js
  remember(i) { if (!this.on) return; for (const c of this.men) { if (!c.ran) continue; const { G, P } = c.rig, n = G.length + P.length; if (!c.tape) c.tape = new Float32Array(FRAMES * n).fill(NaN); c.tape.set(G, i * n); c.tape.set(P, i * n + G.length); } }
  recall(a, b, w) { if (!this.on) return; for (const { tape: T, rig: { G, P } } of this.men) { if (!T) continue; const m = G.length, n = m + P.length, x = a * n, y = b * n; if (!(T[x] === T[x] && T[y] === T[y])) continue; const v = k => mix(T[x + k], T[y + k], w); for (let k = 0; k < m; k++) G[k] = v(k); for (let k = m; k < n; k++) P[k - m] = v(k); } }
}
