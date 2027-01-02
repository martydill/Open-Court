// The building: scene, camera, arena or a place to practice, baskets, and the light in it.
import { tubeScale } from './crt.js';
import { floorWear } from '../art/wear.js';
import * as THREE from 'three';
import { showCue } from '../venue/sections.js';
import { buildArena } from '../venue/arena.js';
import { buildPlace } from '../venue/practice/build.js';
import { stock } from '../venue/practice/open/stock.js';
import { placeOf } from '../venue/practice/places.js';
import { sm } from '../math.js';
import { Lights } from './lights.js';
import { Baskets } from './baskets.js';
import { cast } from './casting.js';
const SHADOWS = 34, v3 = (x, y, z) => new THREE.Vector3(x, y, z);
export class Stage {
  // teams: yours and theirs. host: 0 or 1, whose building it is.
  constructor(renderer, { pack, tx, crowd, fans }, teams, host, phone) {
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(42, 1, .15, 140); this.scene.background = new THREE.Color(0x020304); this.tex = { wood: tx.wood, crowd, fans }; this.rimZ = pack.net.rim[2]; this.phone = phone; this.frustum = new THREE.Frustum(); this.m4 = new THREE.Matrix4();
    this.skin = { uBoards: { value: new THREE.Vector4() }, uClay: { value: 0 }, uAO: { value: 1 }, uRim: { value: v3(1, 1, 1) }, uFace: { value: 0 }, uCourtFill: { value: 0 }, uBanks: { value: 0 }, uGive: { value: 1 } }; // shared by the players' materials. uGive: how much more light fair skin gives back than its color says, which it needs under the lamps of the arena and not in the sun
    this.ledSpill = false;
    this.sheen = 0;
    this.skin.led = { uLedOn: { value: 0 }, uLower: { value: new Float32Array(24) }, uZc: { value: 0 } };
    // Keep all 14 casters eligible until Squad.shade first places them.
    const bands = new Int32Array(64).fill((1 << 14) - 1);
    this.court = { ...this.skin.led, uArena: { value: 1 }, uHardwood: { value: 7 }, uWear: { value: floorWear(phone) }, uHeel: { value: Array.from({ length: 20 }, () => v3(0, -9, 0)) }, uClay: this.skin.uClay, uRefl: { value: null }, uReflD: { value: null }, uSoft: { value: null }, uReach: { value: new THREE.Vector2(this.camera.near, this.camera.far) }, uReflM: { value: new THREE.Matrix4() }, uReflOn: { value: 1 }, uSpot: { value: new THREE.Vector4(0, 0, 2.6, 0) }, uBlob: { value: Array.from({ length: SHADOWS }, () => v3(0, -9, 0)) }, uBlobR: { value: [.13, ...Array(20).fill(.125), ...Array(13).fill(.30)] }, uBlobFar: { value: Array(10).fill(0) }, uBlobBands: { value: bands } }; // and by the floor's
    this.site = null; this.siteEnv = null; this.place = null; this.actors = () => []; // site: the last place to practice in that was built, and siteEnv the light in it. place: the one we are in, from places.js, or null in the arena. actors: everything that comes and goes, left out of the captured light
    // Three supplies the current camera here, including each face of the environment map.
    this.scene.onBeforeRender = (renderer, scene, camera) => this.see(camera);
    this.build(teams, host); this.zc = this.arena.zc; this.baskets = new Baskets(this.scene, pack, this.zc); this.baskets.attach(this.arena); this.lights = new Lights(this.scene, phone);
    this.renderer = renderer; this.pmrem = new THREE.PMREMGenerator(renderer); this.court.uRefl.value = new THREE.DataTexture(new Uint8Array(4), 1, 1); this.court.uRefl.value.needsUpdate = true; this.env = this.arenaLight(teams[host]); this.scene.environment = this.env.texture;
  }
  build(teams, host) { this.arena = buildArena(this.scene, this.tex, this.rimZ, this.court, teams[host], teams[1 - host], this.phone); this.scene.traverse(cast); }
  get inGym() { return !!this.place; }
  get floor() { return this.place && this.site.floor || this.arena.floor; }
  // a different match-up: a new arena, and the place to practice is built again next time it is needed, as it may have the club's colours. Call enter() afterwards.
  rebuild(teams, host) {
    this.swap(); this.arena.dispose(); this.build(teams, host); this.baskets.attach(this.arena); this.clear();
    const old = this.env; this.env = this.arenaLight(teams[host]); old.dispose();
  }
  // Capture the same lamps that will light the match, including after a venue change.
  arenaLight(team) {
    this.court.uLedOn.value = 0; // keep the moving panels out of the baked light
    this.blankBoards();
    this.lights.tint(team.arena.light); this.lights.setUp(null); this.lights.aim(0, this.zc);
    this.court.uArena.value = 1;
    const tint = this.arena.crowdU.uTm.value;
    this.skin.uBoards.value.set(tint.x, tint.y, tint.z, this.zc);
    this.house(0);
    return this.capture(4);
  }
  blankBoards() { this.arena.clock('24', '3:00'); this.arena.board('0', '0', '3:00'); }
  // light bouncing around the building, captured with nobody on the floor
  capture(z) {
    const S = this.scene, U = this.court, hide = [this.arena.shafts, ...this.baskets.meshes, ...this.actors()], was = hide.map(o => o.visible), mirror = U.uReflOn.value, env = S.environment; hide.forEach(o => { o.visible = false; }); U.uReflOn.value = 0; S.environment = null;
    // Only the camera turns between the six faces. Draw the lamps' shadows once.
    const shadows = this.renderer.shadowMap, { autoUpdate, needsUpdate } = shadows;
    shadows.autoUpdate = false; shadows.needsUpdate = autoUpdate || needsUpdate;
    try {
      return this.pmrem.fromScene(S, .012, .1, 120, { size: 256, position: v3(0, 1.6, this.zc + z) });
    } finally {
      shadows.autoUpdate = autoUpdate; shadows.needsUpdate = needsUpdate;
      S.environment = env; U.uReflOn.value = mirror; hide.forEach((o, i) => { o.visible = was[i]; });
    }
  }
  // is everything for this place there already?
  has(id) { return !!this.site && this.site.place.id === id; }
  clear() { if (this.site) this.site.dispose(); if (this.siteEnv) this.siteEnv.dispose(); this.site = this.siteEnv = null; }
  // show the site, or the arena without one: its seats, and its floor and baskets where the site has none of its own
  swap(site = null) { const { arena } = this; for (const o of arena.bowl) o.visible = !site; arena.floor.visible = !site || !site.floor; arena.hoop.visible = true; if (this.site) this.site.show(false); const from = site && site.hoop ? site : arena; if (site) site.show(true); this.baskets.attach(from); arena.hoop.visible = from === arena; this.place = site && site.place; }
  // fetch what a place is made of. Do so before enter()
  fetch(id) { return stock(id, this.phone); }
  // into a place to practice, by its id, or back to the arena without one. The first visit builds it, and only the last one is kept. ball, team: the ball's material, and whose colours it has
  enter(id, ball, team) {
    const { scene, lights } = this, place = id ? placeOf(id) : null, built = place && !this.has(place.id); if (built) { this.swap(); this.clear(); this.site = buildPlace(scene, place, { zc: this.zc, rimZ: this.rimZ, court: this.court, tex: this.tex, ball, phone: this.phone, team }); scene.traverse(cast); }
    this.swap(place && this.site);
    this.court.uArena.value = place ? 0 : 1;
    this.court.uLedOn.value = 0;
    lights.setUp(place);
    this.camera.far = place && place.far || 140;
    this.camera.updateProjectionMatrix();
    this.court.uReach.value.y = this.camera.far;
    if (built) {
      if (this.site.daylight) this.site.daylight.bake(this.renderer);
      this.siteEnv = this.capture(5);
    }
    this.court.uReflOn.value = place ? place.shine : 1;
    this.skin.uGive.value = !place ? 1 : place.open ? 0 : .5;
    scene.environment = (place ? this.siteEnv : this.env).texture;
    if (place) {
      scene.environmentIntensity = place.env;
      this.skin.uRim.value.set(place.rim, place.rim, place.rim);
    } else this.house(0);
  }
  // --------------------------------------------------------------- the introductions
  // turn the house lights down: 0 is full light, 1 is dark but for the spotlight
  house(k) {
    this.court.uSpot.value.w = k;
    this.arena.crowdU.uDim.value = .47 * (1 - .72 * k);
    if (this.inGym) return;
    this.scene.environmentIntensity = .68 * (1 - .62 * k);
    this.skin.uRim.value.set(...this.lights.rim(3.3 + 2.2 * k));
    this.lights.dim(k);
  }
  spotlight(x, z, r, k) { this.court.uSpot.value.set(x, z + this.zc, r, k); }
  // --------------------------------------------------------------- every frame
  stir(hype, time, ball, play, calm) {
    this.time = time;
    if (this.inGym) return;
    const U = this.arena.crowdU;
    U.uHype.value = hype; U.uT.value = time; U.uFl.value = calm ? 0 : .2 + hype * .6;
    U.uBall.value.copy(ball);
    if (play) U.uPlay.value.set(play.x, play.z + this.zc, play.age, play.strength);
    else U.uPlay.value.set(0, 0, 5, 0);
    U.uGoal.value = play?.score && play.strength > 0 ? play.age : -1;
    U.uShow.value = calm ? 0 : 1;
    showCue(U.uCue.value, U.uDim.value, U.uGoal.value, play?.strength ?? 0, calm);
    this.court.uLedOn.value = this.ledSpill ? 1 : 0;
    if (this.ledSpill) this.arena.lightBoards();
    this.arena.walk(time, calm);
  }
  // hide what is in the camera's way and light what it looks at
  view(cam, ahead, intro = false) {
    // In a close-up there is a soft lamp by the camera, and the shadows are drawn finer over a smaller area. near: 1 when a head fills the picture, 0 when he is some way off.
    const size = cam.p.distanceTo(cam.t) * cam.fov / 45, near = sm(4, 1, size); this.skin.uFace.value = (this.inGym ? .14 : .44) * near;
    // The group shot is too wide for the portrait lamp. Keep some fill through play
    // and compensate for the house lights dimming during introductions.
    this.skin.uCourtFill.value = this.inGym ? 0 : .14 + .14 * sm(8, 2, size) + .16 * this.court.uSpot.value.w;
    this.skin.uBanks.value = this.inGym ? 0 : this.sheen;
    this.lights.focus(size);
    this.baskets.clearView(cam); this.arena.sb.visible = !this.inGym && (intro || cam.p.y < 7.6); if (this.inGym) this.site.update(cam.p, this.time); this.lights.aim(cam.t.x * .8, cam.t.z + this.zc + ahead); }
  // for the picture reflected in the floor: no floor and no fans, but for those in the seats on the floor, and not even them on a phone
  mirrored(fn) { const { floor } = this, { fans, guests } = this.arena, low = guests && guests.under, far = [floor, fans && fans.group, guests && guests.group].filter(Boolean), was = far.map(o => o.visible); if (low) low.visible = guests.group.visible; for (const o of far) o.visible = false; fn(); if (low) low.visible = false; far.forEach((o, i) => { o.visible = was[i]; }); }
  // mirrored() switches the courtside seats to a separate instance buffer.
  see(camera) {
    if (this.inGym) return;
    const { fans, guests } = this.arena;
    const f = this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    this.arena.showRig(f);
    this.arena.showSeats(f, camera === this.camera);
    if (fans?.group.visible) fans.look(f);
    if (guests?.group.visible) guests.look(f);
    if (guests?.under?.visible) guests.lookUnder(f);
  }
  // where a spot on the court is in the window, in pixels, and whether it is in front of the camera
  project(x, y, z) {
    const p = v3(x, y, z + this.zc).project(this.camera);
    const scale = this.crt ? tubeScale(p.x, p.y) : 1;
    return [(p.x * scale * .5 + .5) * innerWidth, (-p.y * scale * .5 + .5) * innerHeight, p.z < 1];
  }
}
