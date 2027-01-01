// Points the camera: following play, behind a free throw, or round the winner.
// Court z runs from -14.3 to 14.3, and the player always attacks +z, up the screen.
import * as THREE from 'three';
import { clamp, sm, mix, hyp } from '../math.js';
import { calm } from '../dom.js';
import { Angles, VIEWS } from './angles.js';
import { Broadcast } from './broadcast.js';
import { Film } from './film.js';
import { HX, HZ } from '../venue/bowl.js';
import { CT } from '../game/court.js';
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), X = 14.6, Z = 20.4, TURN = 2 * Math.PI, SAFE = .88, ABOVE = .85, GLASS = CT.HZ + .38, ASIDE = .85, BEHIND = 6; // X, Z: how far back over the seats it may go. SAFE: how near the edge of the picture your man may be, where 1 is on it. ABOVE: from what tilt on, in radians, the camera looks down from above. GLASS: where the backboards are. ASIDE: how far from the middle it keeps behind them, clear of the post and its arm. BEHIND: how far from the middle the stand is still in its way
const near = (a, b) => Math.round((b - a) / TURN) * TURN; // whole turns that bring angle a within half a turn of b
export class Director {
  constructor(app) {
    this.app = app; this.camera = app.stage.camera; this.angles = new Angles(app); this.film = new Film(calm); this.broadcast = new Broadcast(); this.cam = { p: v3(0, 6, -10), t: v3(0, 1, 0), fov: 42, f: 9, ap: 0, dof: 0, broadcast: false, above: false, thin: 0 }; this.goal = { p: v3(), t: v3() }; // place, aim, lens, focus distance, aperture, dof 1 for a shallow focus, above: it looks down from high up, and thin: how far what holds up the basket in front of it has faded, up to 1
    this.snap = true; this.shake = 0; this.push = 0; this.pushTo = 0; // snap: jump there instead of easing. push: a short push-in after a big basket.
    this.at = { yaw: 0, el: .4, d: 12, fov: 45, lead: 2, ty: 1, x: 0, z: 0 }; this.zoom = this.angles.play.zoom; this.line = { k: 0, spot: null, yaw: 0, el: 0, zoom: 1, tilt: 0 }; this.round = { side: 1, x: 0 }; // eased towards the chosen angle; line: the free-throw view, k 0 to 1 how much of it shows. round: on which side it goes past the post of a basket, and how far it has moved over for that
  }
  get tall() { return this.camera.aspect < .85; }
  ease(dt, rate) { return this.snap ? 1 : 1 - Math.exp(-dt * rate); }
  reset() { this.cam.broadcast = false; this.cam.roll = 0; this.push = this.pushTo = 0; this.snap = true; }
  // dragging: turn and tilt the chosen angle
  orbit(dx, dy) { const v = this.angles.now, y = v.yaw - dx * .0065; v.yaw = Math.atan2(Math.sin(y), Math.cos(y)); if (v === this.angles.ft) this.line.yaw += near(this.line.yaw, v.yaw); v.el = clamp(v.el + dy * .0045, -.6, 1); }
  // move the real camera
  apply(time, dt) {
    this.shake *= Math.exp(-dt * 7);
    const { cam, camera } = this, zc = this.app.stage.zc, s = cam.broadcast ? 0 : this.shake; camera.position.set(cam.p.x, cam.p.y + Math.sin(time * 61) * s * .05, cam.p.z + zc); camera.fov = cam.fov; camera.up.set(0, 1, 0); camera.lookAt(cam.t.x + Math.sin(time * 47) * s * .06, cam.t.y, cam.t.z + zc); if (cam.roll) camera.rotateZ(cam.roll); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  }
  shallow(ap, f = this.cam.p.distanceTo(this.cam.t)) { this.cam.broadcast = false; this.cam.above = false; this.cam.thin = 0; this.cam.dof = 1; this.cam.ap = ap; this.cam.f = f; }
  // --------------------------------------------------------------- during play
  play(dt) {
    const { G, demo } = this.app, { cam, at, angles } = this, was = cam.thin;
    const F = G.phase === 'ft' && G.freeThrows.cur, own = F && !demo && angles.ft.n !== 'line', v = own ? angles.ft : angles.play;
    // Cut between the fixed mount and the travelling angles. Resume tracking
    // from the live play after a replay, with no residual roll or focus blur.
    const tv = v.n === 'broadcast', cut = this.snap || tv !== cam.broadcast;
    cam.broadcast = tv;
    if (tv) {
      if (cut) this.film.rest(dt, true);
      this.broadcast.follow(G, cam, v, { aspect: this.camera.aspect, F: own ? F : null, demo, cut }, dt);
      this.snap = false;
      cam.dof = cam.ap = cam.roll = 0;
      at.el = this.broadcast.tilt;
    } else {
      this.snap = cut;
      this.follow(v, dt, own ? F : null);
      cam.fov = at.fov + this.film.now.wide;
    }
    this.keepInBowl();
    if (!tv) this.focus(v, own ? F : null);
    this.behindShooter(F, F && !own, cut, dt);
    cam.above = (this.line.k > .5 ? this.line.tilt : at.el) > ABOVE;
    this.passPost(cut, dt); this.seeThrough(was, cut, dt);
    this.push += (this.pushTo - this.push) * (1 - Math.exp(-dt * 7)); this.pushTo *= Math.exp(-dt * 1.5);
    if (tv) at.yaw = Math.atan2(cam.t.x - cam.p.x, cam.t.z - cam.p.z); // input follows the pan
    else {
      if (v.n === 'close' && !demo && !F) this.frameRim(G.ctrl, G.hoop(G.ctrl.team));
      cam.fov *= 1 - .13 * this.push;
    }
  }
  // Open the lens on the way into shooting range. Leave a manually
  // turned view alone when the basket is beside or behind the camera.
  frameRim(c, hoop) {
    const { cam, camera } = this, { p, t } = cam;
    const approach = sm(11, 7.8, hyp(c.x, hoop - c.z));
    if (!approach) return;
    const dx = t.x - p.x, dz = t.z - p.z, r = hyp(dx, dz), d = p.distanceTo(t);
    if (!r) return;
    const along = ((hoop - p.z) * dz - p.x * dx) / r, high = CT.RIM - p.y;
    const depth = (along * r - high * (p.y - t.y)) / d;
    if (depth <= 0) return;
    const side = Math.abs(p.x * dz + (hoop - p.z) * dx) / r;
    const up = Math.abs(along * (p.y - t.y) + high * r) / d;
    const need = Math.atan(Math.max(side / camera.aspect, up) / (.85 * depth)) * 360 / Math.PI;
    cam.fov += approach * sm(0, 3, depth) * clamp(need - cam.fov, 0, 25);
  }
  // the cinematic angle keeps him sharp and lets the rest go soft; the others leave that to the picture
  focus(view, F) {
    const { G } = this.app, { cam, film } = this, ap = VIEWS[view.n][this.tall ? 1 : 2].film; cam.dof = 0; cam.roll = film.now.roll; if (!ap) return; const p = film.man(G, F); this.shallow(ap * film.now.blur, cam.p.distanceTo(v3(p.x, 1.2, p.z)));
  }
  follow(view, dt, F) {
    const { G, demo } = this.app, { at, cam, film } = this, V = VIEWS[view.n][this.tall ? 1 : 2], b = G.ball, c = G.ctrl, o = b.own, m = V.me ? (o === c || !o ? .85 : .72) : o ? .25 : .35, bx = o ? o.x : b.x, bz = o ? o.z : b.z, q = this.ease(dt, 6), turn = this.ease(dt, 12);
    let k = this.ease(dt, 4), x = clamp(mix(bx, c.x, m), -7.9, 7.9) * V.fx, z = clamp(mix(bz, c.z, V.me ? m : .2), -14, 14) * V.fz + (V.fw || 0) * (G.poss ? -1 : 1);
    if (V.film) { const p = film.man(G, F); film.step(G, p, { yaw: view.yaw, cam: cam.p, F, cut: this.snap, tall: this.tall }, dt); k = this.ease(dt, 5); x = clamp(p.x + p.vx * .13, -7.9, 7.9); z = clamp(p.z + p.vz * .1, -14.4, 14.4); } else film.rest(dt, this.snap);
    const close = view.n === 'close' && !demo && !F;
    if (close) {
      // Keep following the same body through a pass or release.
      x = c.x; z = c.z; k = this.ease(dt, 16);
    } else if (!demo && !V.film && o !== c) { // the man you control always stays in the picture
      const s = Math.sin(at.yaw), h = Math.cos(at.yaw), dx = c.x - x, dz = c.z - z, dep = dx * s + dz * h, lat = dx * h - dz * s, L = clamp(this.camera.aspect * (V.me ? 2.9 : 4.2), 1.5, V.me ? 4 : 6), e = Math.min(0, dep + (V.me ? -1 : .2)), l = lat - clamp(lat, -L, L); x += e * s + l * h; z += e * h - l * s; if (!this.snap && (e || l)) k = 1 - Math.exp(-dt * 7);
    }
    if (!close && !demo && !V.film && !F) { const was = [x, z]; for (let i = 0; i < 3; i++) [x, z] = this.inSight(c, x, z, V, V.el + view.el, view.zoom); if (!this.snap && (x !== was[0] || z !== was[1])) k = 1 - Math.exp(-dt * 7); }
    if (F && view.n === 'side') z += G.dir(F.p.team) * 1.3; // shooter and hoop both in the picture
    at.x += (x - at.x) * k; at.z += (z - at.z) * k; const f = film.now, yaw = view.yaw + V.yaw + f.swing; at.yaw += near(at.yaw, yaw); at.yaw += turn * (yaw - at.yaw); for (const n of ['d', 'fov', 'lead', 'ty']) at[n] += (V[n] - at[n]) * q; at.el += (clamp(V.el + view.el, .10, 1.35) - at.el) * turn; this.zoom += (view.zoom - this.zoom) * q; this.snap = false;
    // At close range he can outrun the easing. Limit the lag using this frame's angle and zoom.
    if (close) [at.x, at.z] = this.inSight(c, at.x, at.z, at, at.el, this.zoom);
    const s = Math.sin(at.yaw), h = Math.cos(at.yaw), d = at.d * this.zoom + f.back, el = Math.min(at.el + f.rise, 1.35), g = Math.cos(el) * d, [hx, hy] = film.hand(this.app.time), home = sm(-2, -13, at.z * h + at.x * s) * Math.abs(h), lead = at.lead - home * 1.5, ax = at.x + s * lead - h * f.shoulder, az = at.z + h * lead + s * f.shoulder, ty = at.ty + f.lift; cam.t.set(ax + h * hx, ty + hy, az - s * hx); cam.p.set(ax - s * g, at.ty + f.lift * .5 + Math.sin(el) * d, az - h * g);
  }
  // The place to aim from, moved only as far as it takes to have him in the picture: x, z if he is in it already
  inSight(c, x, z, V, tilt, zoom) {
    const s = Math.sin(this.at.yaw), h = Math.cos(this.at.yaw), el = clamp(tilt, .10, 1.35), d = V.d * zoom, up = Math.sin(el) * d, lead = V.lead - sm(-2, -13, z * h + x * s) * Math.abs(h) * 1.5;
    const room = (at, way, edge) => (edge + at * Math.sign(way)) / Math.max(Math.abs(way), 1e-6), g = Math.min(Math.cos(el) * d, room(x + s * lead, s, X), room(z + h * lead, h, Z)), aim = Math.atan2(up, g); // g: how far behind the aim the camera stands, or as far as the edge of the bowl lets it
    const dx = c.x - x, dz = c.z - z, dep = g - lead + dx * s + dz * h, lat = dx * h - dz * s, tall = V.ty + up - 1, half = Math.tan(V.fov * Math.PI / 360) * SAFE, low = aim - Math.atan(half), high = aim + Math.atan(half); // dep, lat: how far in front of the camera he is and to the side. low, high: how steeply it looks down at the top of the picture and at the bottom
    const least = tall > 0 ? high < Math.PI / 2 ? tall / Math.tan(high) : 0 : low < 0 ? tall / Math.tan(low) : 0, most = low > 0 ? tall / Math.tan(low) : Infinity, e = dep - clamp(dep, least, most), far = Math.max(1, dep - e), L = (far * Math.cos(aim) + tall * Math.sin(aim)) * half * this.camera.aspect, l = lat - clamp(lat, -L, L); return [x + e * s + l * h, z + e * h - l * s]; // e, l: how far past the top or bottom and the side he is
  }
  // pull in at the edges and rise over the front rows
  keepInBowl() { const p = this.cam.p, over = Math.max(0, Math.abs(p.x) - X) + Math.max(0, Math.abs(p.z) - Z); p.x = clamp(p.x, -X, X); p.z = clamp(p.z, -Z, Z); const row = Math.max(0, Math.abs(p.x) - HX, Math.abs(p.z) - HZ); p.y = Math.max(p.y + over * .35, row > 0 && !this.app.stage.inGym ? 1.95 + row * .50 : .5); }
  // Behind a basket it steps to one side, or it would run into the post, and your man would be hidden by it. The aim stays, so he stays in the picture. It goes over to the other side only once he is well across.
  passPost(cut, dt) { const { cam: { p, above }, round: R } = this, k = above ? 0 : sm(-1, .5, Math.abs(p.z) - GLASS); if (cut || !k || p.x * R.side < -.5) R.side = p.x < 0 ? -1 : 1; R.x += (Math.max(0, ASIDE - p.x * R.side) * R.side * k - R.x) * (cut ? 1 : 1 - Math.exp(-dt * 8)); p.x += R.x; }
  // From behind a basket, its stand and the shot clock would hide the men in front of it, so they fade while the camera is back there
  seeThrough(was, cut, dt) { const { cam } = this, { p, t } = cam, on = !this.app.demo && !cam.above && Math.abs(p.z) > GLASS && Math.abs(p.x) < BEHIND && t.z * Math.sign(p.z) < Math.abs(p.z); cam.thin = cut ? +on : was + (on - was) * (1 - Math.exp(-dt * 8)); }
  // blend to the view over the shooter's shoulder, and back to play afterwards
  behindShooter(F, on, cut, dt) {
    const { cam, goal, line: L, tall } = this; L.k = on ? cut ? 1 : Math.min(1, L.k + dt * 3) : cut ? 0 : Math.max(0, L.k - dt * 1.5); if (F) L.spot = { d: this.app.G.dir(F.p.team), x: F.p.x, z: F.p.z }; if (!(L.k > 0 && L.spot)) return; const { d, x, z } = L.spot, k = sm(0, 1, L.k);
    goal.p.set(x - d * (tall ? .70 : 1.5), tall ? 2.55 : 2.15, z - d * (tall ? 5.7 : 4.3)); goal.t.set(x * .5 + d * (tall ? .05 : .2), tall ? 1.45 : 1.85, z + d * 2.2); if (!this.app.demo) this.lookRound(L, cut, dt); cam.p.lerp(goal.p, k); cam.t.lerp(goal.t, k); cam.fov = mix(cam.fov, tall ? 70 : 50, k);
  }
  // turn the goal round the shooter by as much as the user has dragged
  lookRound(L, cut, dt) {
    const { p, t } = this.goal, want = this.angles.ft, { x, z } = L.spot, k = r => cut ? 1 : 1 - Math.exp(-dt * r); L.yaw += (want.yaw - L.yaw) * k(12); L.el += (want.el - L.el) * k(12); L.zoom += (want.zoom - L.zoom) * k(6);
    const c = Math.cos(L.yaw), s = Math.sin(L.yaw); for (const v of [p, t]) { const a = v.x - x, b = v.z - z; v.x = x + a * c + b * s; v.z = z - a * s + b * c; }
    const dx = p.x - x, dz = p.z - z, dy = p.y - 1.4, r = hyp(dx, dz), R = hyp(r, dy) * L.zoom, e = L.tilt = clamp(Math.atan2(dy, r) + L.el, -.10, 1.30), g = Math.cos(e) * R / r, away = Math.max(clamp((Math.abs(L.yaw) - .5) / 1.2, 0, 1), clamp(L.el / .9, 0, 1)); p.set(clamp(x + dx * g, -X, X), Math.max(.5, 1.4 + Math.sin(e) * R), clamp(z + dz * g, -Z, Z)); t.x = mix(t.x, x, away * .8); t.z = mix(t.z, z, away * .8); t.y = mix(t.y, 1.3, away); // from the side or above, aim at him instead of the hoop
  }
  // --------------------------------------------------------------- everything else
  // round the player of the game when it is over
  winner(p, dt) { const { cam, goal, tall } = this, r = tall ? 4.6 : 4, a = p.yaw + Math.sin(this.app.time * .22) * .5; cam.roll = 0; goal.t.set(p.x, 1.35, p.z); goal.p.set(p.x + Math.sin(a) * r, 1.25, p.z + Math.cos(a) * r); cam.p.lerp(goal.p, this.ease(dt, 3)); cam.t.lerp(goal.t, this.ease(dt, 4)); this.snap = false; cam.fov = tall ? 44 : 34; this.shallow(7); }
  // a slow swing round one man's head at time t: from angle a at speed w, r metres away and y above, aiming d above, through lens f
  portrait(p, t, { a, w, r, y, d, f = 30 }) { const { cam } = this, u = p.yaw + a + t * w, h = p.rig.bone('Head', [0, 0, 0]), R = r * (this.tall ? 1.25 : 1); cam.p.set(h[0] + Math.sin(u) * R, Math.max(.4, h[1] + y), h[2] + Math.cos(u) * R); cam.t.set(h[0], h[1] + d, h[2]); cam.fov = f; this.shallow(6); }
}
