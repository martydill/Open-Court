// The three lamps: a warm key, a cool one from behind, and a fill.
import * as THREE from 'three';
import { lin } from '../game/league.js';
const WIDE = 9.5; // metres from the middle to the edge of the area with shadows
// Metres of penumbra per metre of separation. In the arena each shadow
// represents a bank of overhead fixtures. Practice retains its smaller sources.
const BANK = .136, RETURN = .178, SOFT = .035;
const lamp = () => { const l = new THREE.DirectionalLight(); l.userData.o = new THREE.Vector3(); return l; };
const HALL = { key: [null, 8.20, 8.8, 12.2, -6.1], back: [null, 5.15, -8.6, 11.4, 6.8], fill: [0xfff6ee, 1.32, -10, 5, -4] };
const PRACTICE = { key: [5, 14, -3.7], back: [-5, 13.6, 3.7], fill: [-5, 9, -10] };
export class Lights {
  constructor(scene, phone) {
    this.key = lamp(); this.back = lamp(); this.fill = lamp();
    this.all = [this.key, this.back, this.fill]; this.odd = 0; this.fine = false;
    for (const l of [this.key, this.back]) {
      l.castShadow = true;
      const m = phone ? 1536 : 2048, c = l.shadow.camera;
      l.shadow.mapSize.set(m, m); c.near = 1; c.far = 34;
    }
    for (const l of this.all) scene.add(l, l.target);
    this.keyC = new THREE.Color(); this.backC = new THREE.Color();
  }
  // take on the home club's arena light
  tint(hex) { const c = lin(hex), k = 1 / Math.max(...c); this.keyC.setRGB(...c.map(x => (x * k) ** .8)); this.backC.set(0xd4e6ff).lerp(this.keyC, .24); }
  colour() { this.key.color.copy(this.keyC); this.back.color.copy(this.backC); }
  // place: somewhere to practice, from venue/practice/places.js, or nothing for the arena
  setUp(place) {
    this.colour();
    for (const n of ['key', 'back', 'fill']) {
      const l = this[n], [color, power, ...from] = (place || HALL)[n];
      const o = from.length ? from : PRACTICE[n];
      if (color != null) l.color.set(color);
      l.intensity = power; l.userData.o.set(...o);
    }
    this.spread = place ? SOFT : BANK;
    // The wider bank behind the players fills in the key shadow.
    this.backSpread = place ? SOFT : RETURN;
    this.key.shadow.intensity = place ? 1 : .94;
    this.back.shadow.intensity = place ? 1 : .76;
    this.updateShadows();
  }
  dim(k) { this.fill.intensity = HALL.fill[1] * (1 - .7 * k); }
  // the colour of the light along a player's edges
  rim(k) { const { r, g, b } = this.backC; return [r, g, b].map(x => x * k); }
  // shadows are only drawn near what the camera looks at
  aim(x, z) { for (const l of this.all) { l.target.position.set(x, .9, z); l.position.copy(l.target.position).add(l.userData.o); l.target.updateMatrixWorld(); } }
  // size: how far off the camera's subject is, in metres, through an ordinary lens. Two limits, so that it doesn't flicker between them.
  focus(size) {
    const fine = size < (this.fine ? 2.6 : 1.9); if (fine === this.fine) return; this.fine = fine; this.updateShadows();
  }
  updateShadows() {
    const fine = this.fine, w = fine ? 4 : WIDE;
    for (const { shadow } of [this.key, this.back]) {
      const c = shadow.camera; c.left = c.bottom = -w; c.right = c.top = w; c.updateProjectionMatrix();
      shadow.normalBias = fine ? .010 : .028; shadow.bias = fine ? -.0003 : -.0006;
      shadow.radius = (shadow === this.back.shadow ? this.backSpread : this.spread) * (c.far - c.near) / (2 * w);
      shadow.needsUpdate = true;
    }
  }
  resize(size) {
    for (const { shadow } of [this.key, this.back]) if (shadow.mapSize.x !== size || !shadow.map) {
      shadow.mapSize.set(size, size);
      shadow.needsUpdate = true; // refresh both even when the lamps take turns
    }
  }
  takeTurns(on) { this.odd ^= 1; [this.key, this.back].forEach((l, k) => { l.shadow.autoUpdate = !on || this.odd === k; }); }
}
