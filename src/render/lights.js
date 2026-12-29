// The three lamps: a warm key, a cool one from behind, and a fill.
import * as THREE from 'three';
import { lin } from '../game/league.js';
const WIDE = 9.5; // metres from the middle to the edge of the area with shadows
const SOFT = .035; // metres a shadow's edge spreads for each metre between a thing and its shadow
const lamp = (color, power, x, y, z) => { const l = new THREE.DirectionalLight(color, power); l.userData.o = new THREE.Vector3(x, y, z); return l; };
const HALL = { key: [null, 5.3, 5, 14, -3.7], back: [null, 6.2, -5, 13.6, 3.7], fill: [0xeaf2ff, 1.3, -5, 9, -10] }; // the arena's lamps: colour, or none where it is the club's, power and where they shine from
export class Lights {
  constructor(scene, phone) {
    this.key = lamp(0xfff1e0, 4.6, 5, 14, -3.7); this.back = lamp(0xdcebff, 5.2, -5, 13.6, 3.7); this.fill = lamp(0xeaf2ff, 1.7, -5, 9, -10); this.all = [this.key, this.back, this.fill]; this.odd = 0; this.fine = false; // fine: shadows for a close-up. odd: which lamp's shadows are drawn when they take turns
    for (const l of [this.key, this.back]) { l.castShadow = true; const m = phone ? 1536 : 2048, c = l.shadow.camera; l.shadow.mapSize.set(m, m); c.left = c.bottom = -WIDE; c.right = c.top = WIDE; c.near = 1; c.far = 34; l.shadow.bias = -.0006; l.shadow.normalBias = .028; l.shadow.radius = SOFT * (c.far - c.near) / (c.right - c.left); }
    for (const l of this.all) scene.add(l, l.target); this.keyC = new THREE.Color(); this.backC = new THREE.Color();
  }
  // take on the home club's arena light
  tint(hex) { const c = lin(hex), k = 1 / Math.max(...c); this.keyC.setRGB(...c.map(x => (x * k) ** .8)); this.backC.set(0xdcebff).lerp(this.keyC, .35); }
  colour() { this.key.color.copy(this.keyC); this.back.color.copy(this.backC); }
  // place: somewhere to practice, from venue/practice/places.js, or nothing for the arena
  setUp(place) { this.colour(); for (const n of ['key', 'back', 'fill']) { const l = this[n], [color, power, ...from] = (place || HALL)[n], o = from.length ? from : HALL[n].slice(2); if (color != null) l.color.set(color); l.intensity = power; l.userData.o.set(...o); } }
  // the colour of the light along a player's edges
  rim(k) { const { r, g, b } = this.backC; return [r, g, b].map(x => x * k); }
  // shadows are only drawn near what the camera looks at
  aim(x, z) { for (const l of this.all) { l.target.position.set(x, .9, z); l.position.copy(l.target.position).add(l.userData.o); l.target.updateMatrixWorld(); } }
  // size: how far off the camera's subject is, in metres, through an ordinary lens. Two limits, so that it doesn't flicker between them.
  focus(size) {
    const fine = size < (this.fine ? 2.6 : 1.9); if (fine === this.fine) return; this.fine = fine; const w = fine ? 4 : WIDE;
    for (const l of [this.key, this.back]) { const c = l.shadow.camera; c.left = c.bottom = -w; c.right = c.top = w; c.updateProjectionMatrix(); l.shadow.normalBias = fine ? .010 : .028; l.shadow.bias = fine ? -.0003 : -.0006; l.shadow.radius = SOFT * (c.far - c.near) / (2 * w); }
  }
  resize(size) {
    for (const { shadow } of [this.key, this.back]) if (shadow.mapSize.x !== size || !shadow.map) {
      shadow.mapSize.set(size, size);
      shadow.needsUpdate = true; // refresh both even when the lamps take turns
    }
  }
  takeTurns(on) { this.odd ^= 1; [this.key, this.back].forEach((l, k) => { l.shadow.autoUpdate = !on || this.odd === k; }); }
}
