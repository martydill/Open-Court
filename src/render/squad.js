// The ten players and two coaches you see, the benches (see sideline.js), the referees (see officials.js) and the photographers and others at the ends (see press.js). They follow whichever game the app is showing.
import * as THREE from 'three';
import { handContact } from '../characters/contact.js';
import { playerMaker } from '../characters/players.js';
import { loadSuit, makeCoach } from '../characters/bench.js';
import { NCL } from '../animation/cloth.js';
import { CT } from '../game/court.js';
import { effort } from '../animation/effort.js';
import { Face } from '../animation/face.js';
import { json, tex } from '../assets.js';
import { clamp } from '../math.js';
import { BLOB_RADIUS, shadowBands } from './floor-shadows.js';
import { FaceCache } from './faces.js';
import { kin } from '../characters/bones.js';
import { SkinPress } from './skinpress.js';
import { Sideline } from './sideline.js';
import { Officials } from './officials.js';
import { PressRow } from './press.js';
const ROOM = 2.4; // metres from his middle that a man keeps within, whatever he does
export class Squad {
  static loadCoaches(teams) { return teams.map(t => loadSuit(t.coach, json, tex).catch(e => { console.warn(e); return null; })); }
  static faceCache(phone) { return new FaceCache(phone ? 16 : 20, !phone); }
  constructor(app, { pack, tx }, phone, faces) {
    const { scene, skin, zc } = app.stage; this.app = app; this.zc = zc; this.faces = faces; this.lend = phone ? null : this.faces.lend; const make = playerMaker(scene, pack, tx, skin, zc, new SkinPress(app.renderer), phone); this.players = Array.from({ length: 10 }, () => make(this.faces.get, false, this.lend)); this.sideline = new Sideline(app, make, phone); this.officials = new Officials(app, phone); this.press = new PressRow(app, phone); this.coaches = []; this.queue = []; this.seen = { G: null, t: 0 }; // seen: the game and time drawn last
    this.closeUp = phone ? new FaceCache(1, true) : null;
    this.contact = handContact(pack);
    this.frustum = new THREE.Frustum(); this.m4 = new THREE.Matrix4(); this.sphere = new THREE.Sphere(); this.o = [0, 0, 0];
  }
  meshes() { return [...this.players.flatMap(p => [p.mesh, p.hair, p.lash, p.band]), ...this.coaches.map(c => c.mesh), ...this.sideline.meshes(), ...this.officials.meshes(), ...this.press.meshes()]; }
  // everybody made of several materials
  bodies() {
    const meshes = this.casters ??= [];
    meshes.length = 0;
    for (const p of this.players) meshes.push(p.mesh);
    for (const c of this.coaches) meshes.push(c.mesh);
    for (const c of this.sideline.crew) meshes.push(c.S.mesh);
    for (const c of this.sideline.staff) meshes.push(c.suit.mesh);
    for (const c of this.officials.men) meshes.push(c.suit.mesh);
    for (const c of this.press.men) meshes.push(c.suit.mesh);
    return meshes;
  }
  shells(k) { for (const p of this.players) p.shells(k); this.sideline.shells(k); }
  // --------------------------------------------------------------- clothes and faces
  // Players are dressed one at a time so a change of line-up never stalls a frame for long.
  // Phones only need a full scan for the player in front. Keep his usual
  // face available while it loads and ignore late arrivals after a switch.
  feature(star) {
    if (!this.closeUp) return;
    const { app, closeUp } = this, head = star.pl.look.head;
    closeUp.load(head).then(() => {
      if (app.mode !== 'menu' || app.G.p[star.id] !== star || app.showcase.star !== star) return;
      closeUp.trim(new Set([head]));
      this.dressSoon(star.id);
    }).catch(e => console.warn(e));
  }
  dress(i) {
    const { G, teams, kits, mode, showcase } = this.app, p = G.p[i], look = p.pl.look;
    if (!this.faces.ready(look.head)) { this.faces.load(look.head).then(() => this.dressSoon(i), e => console.warn(e)); return; }
    const scan = mode === 'menu' && showcase.star === p && this.closeUp?.ready(look.head) ? this.closeUp : null;
    this.players[i].dress(p.pl, teams[p.team], kits[p.team], scan);
    if (p.face) p.face.mood = look.mood;
  }
  // fetch the features these men have from others, so that nobody's face changes in front of the camera. Doing without them is no reason to stop.
  features(men) { return this.lend ? Promise.all(men.map(p => this.lend(kin(p)))).catch(e => { console.warn(e); }) : null; }
  dressSoon(i) { if (!this.queue.includes(i)) this.queue.push(i); }
  // everybody on the floor; in practice your five, since you can change places with any of them
  dressAll(onlyMine = false) {
    const { G } = this.app, five = onlyMine || G.o.solo;
    this.queue.length = 0;
    G.p.forEach((p, i) => { if (five ? i < 5 : !p.off) this.dress(i); });
    this.sideline.dressAll();
  }
  async hireCoaches(lib, teams, host, suits = Squad.loadCoaches(teams)) {
    for (const c of this.coaches.splice(0)) c.dispose();
    const coaches = await Promise.all(suits.map(async (suit, k) => {
      const loaded = await suit;
      try { return loaded && makeCoach(this.app.stage.scene, lib, teams[k].coach, k, this.zc, k === host ? 1 : -1, loaded); }
      catch (e) { console.warn(e); return null; }
    }));
    this.coaches.push(...coaches.filter(Boolean)); this.sideline.hire(lib, teams); this.officials.hire(lib, teams, host); this.press.hire(lib, teams[host]);
  }
  // --------------------------------------------------------------- every frame
  // copy the poses from the game
  sync() {
    const { G, stage } = this.app, S = this.seen, dt = G === S.G ? clamp(G.t - S.t, 0, .2) : 0; if (G !== S.G) { S.G = G; for (const q of this.players) q.cl.on = false; } S.t = G.t;
    if (this.queue.length) {
      const i = this.queue.shift();
      // A late face from the previous game must not overwrite a model
      // being dressed off camera for the next menu lineup.
      if (this.app.mode !== 'menu' || G.p[i].team === 0) this.dress(i);
    }
    for (const c of this.coaches) { c.mesh.visible = !stage.inGym; if (!stage.inGym) c.update(dt, G.ball, G.p); }
    this.sideline.sync(G, dt); this.officials.sync(G, dt); this.press.sync(G, dt);
    G.p.forEach((p, i) => { if (p.off) return; const q = this.players[i]; if (!p.face) p.face = new Face(p, q.mood); if (dt > 0) p.face.update(G, dt); p.rig.write(q.bm); q.bm.set(p.face.w, q.x0); effort(p.rig, q.brawn, q.bm, q.x0); q.wet.value = p.wet || 0; q.cloth.step(q.cl, q.bm, dt, q.x0 + 16); q.sk.boneTexture.needsUpdate = true; });
  }
  // the soft dark spots on the floor: one under the ball, two under each player's feet and one under his hips, and one under each referee
  shade(ball, replay) {
    const { uBlob: { value: B }, uBlobFar: { value: far }, uBlobBands: { value: bands }, uHeel: { value: heels } } = this.app.stage.court, o = this.o;
    if (ball.visible) B[0].copy(ball.position); else B[0].set(0, -9, 99);
    // The recorder moves the ball mesh directly. The rigs still describe live play.
    if (replay) return shadowBands(bands, B);
    const players = this.app.G.p;
    for (let i = 0; i < players.length; i++) {
      const { off, rig } = players[i], first = 2 * i + 1, hips = B[21 + i];
      if (off) {
        B[first].set(0, -9, 99); B[first + 1].set(0, -9, 99); hips.set(0, -9, 99);
        continue;
      }
      rig.bone('Pelvis', o);
      hips.set(o[0], Math.max(.55, o[1] - .15), o[2] + this.zc);
      let reach = 0;
      for (let k = 0; k < 2; k++) {
        const side = k ? 'R ' : 'L ', toe = B[first + k];
        rig.bone(side + 'Toe0', o);
        toe.set(o[0], o[1] + .05, o[2] + this.zc);
        reach = Math.max(reach, Math.hypot(toe.x - hips.x, toe.z - hips.z));
        rig.bone(side + 'Foot', o);
        // The ankle sits above the sole even when the heel is planted.
        heels[2 * i + k].set(o[0], o[1] - rig.L.H[side + 'Foot'][1] * rig.s, o[2] + this.zc);
      }
      far[i] = (BLOB_RADIUS + reach) ** 2;
    }
    this.officials.shade(B, 31);
    shadowBands(bands, B);
  }
  // skip whoever is out of the picture, and settle the hair of the rest. three goes by the same spheres (boundingSphere) to leave men out of the reflection and out of each lamp's shadows
  view(camera, fov, dt) {
    const P = this.app.G.p; this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); this.players.forEach((q, i) => { if (P[i].off) { q.mesh.visible = false; return; } const m = q.bm, room = q.mesh.boundingSphere; room.center.set(m[12] + m[4], m[13] + m[5], m[14] + m[6]); room.radius = ROOM; this.sphere.copy(room).translate(q.mesh.position); q.mesh.visible = !!q.key && this.frustum.intersectsSphere(this.sphere); });
    // Use the displayed ball, including replay interpolation. Its centre
    // goes after the cloth offsets, in the same space as the bones.
    const { mesh: ball, grip } = this.app.ball;
    grip.clear();
    const { picture } = this.app;
    const focal = picture.h * camera.projectionMatrix.elements[5] * .5;
    this.players.forEach((q, i) => {
      if (P[i].off) { q.hair.visible = q.lash.visible = q.band.visible = false; return; }
      const j = q.x0 + 16 + 4 * NCL;
      q.bm[j] = ball.position.x;
      q.bm[j + 1] = ball.position.y;
      q.bm[j + 2] = ball.position.z - this.zc;
      q.bm[j + 3] = ball.visible ? CT.B : 0;
      this.contact(q.bm, j, q.mesh.visible ? grip : null);
      q.sk.boneTexture.needsUpdate = true;
      let pixelsPerMetre = Infinity;
      if (picture.phone && q.mesh.visible) {
        // Use depth along the lens axis, including the court offset.
        const centre = this.sphere.center.copy(q.mesh.boundingSphere.center).add(q.mesh.position);
        const depth = -centre.applyMatrix4(camera.matrixWorldInverse).z;
        if (depth > 0) pixelsPerMetre = focal / depth;
      }
      q.place(dt, camera.position, fov, this.app.mode === 'menu' && this.app.showcase.star === P[i], pixelsPerMetre);
    });
    this.sideline.view(camera, fov, dt, this.frustum); this.officials.view(camera, this.frustum); this.press.view(camera, this.frustum);
  }
  bald(fn) { const v = this.players.map(p => p.hair.visible); for (const p of this.players) p.hair.visible = false; this.sideline.bald(fn); this.players.forEach((p, i) => { p.hair.visible = v[i]; }); } // hair is left out of distant reflections
}
