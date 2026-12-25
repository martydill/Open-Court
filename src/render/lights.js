// The three lamps: a warm key, a cool one from behind, and a fill.
import * as THREE from 'three';
import { lin } from '../game/league.js';
import { grid } from './texels.js';
const SOFT = .035; // metres a shadow's edge spreads for each metre between a thing and its shadow
const CUT = 1, TURNS = 8; // metres the lamps' aim moves in one frame: more than this is a cut to another shot. TURNS: how many ways the shadows' pattern is turned before it repeats
const lamp = (color, power, x, y, z) => { const l = new THREE.DirectionalLight(color, power); l.userData.o = new THREE.Vector3(x, y, z); return l; };
export class Lights {
  constructor(scene, phone) {
    this.key = lamp(0xfff1e0, 4.6, 5, 14, -3.7); this.back = lamp(0xdcebff, 5.2, -5, 13.6, 3.7); this.fill = lamp(0xeaf2ff, 1.7, -5, 9, -10); this.all = [this.key, this.back, this.fill]; this.odd = 0; this.n = 0; this.at = new THREE.Vector2(NaN, NaN); this.cut = true; // odd: which lamp's shadows are drawn when they take turns. at: where the lamps were aimed last. cut: whether that is somewhere else altogether.
    for (const l of [this.key, this.back]) { l.castShadow = true; const m = phone ? 1536 : 2048, c = l.shadow.camera; l.shadow.mapSize.set(m, m); c.left = c.bottom = -9.5; c.right = c.top = 9.5; c.near = 1; c.far = 34; l.shadow.bias = -.0006; l.shadow.normalBias = .028; l.shadow.radius = SOFT * (c.far - c.near) / (c.right - c.left); l.userData.snap = grid(l.userData.o.toArray(), (c.right - c.left) / m); }
    for (const l of this.all) scene.add(l, l.target); this.keyC = new THREE.Color(); this.backC = new THREE.Color();
  }
  // take on the home club's arena light
  tint(hex) { const c = lin(hex), k = 1 / Math.max(...c); this.keyC.setRGB(...c.map(x => (x * k) ** .8)); this.backC.set(0xdcebff).lerp(this.keyC, .35); }
  colour() { this.key.color.copy(this.keyC); this.back.color.copy(this.backC); }
  setUp(gym) { this.key.intensity = gym ? 3.3 : 5.3; this.back.intensity = gym ? 2.9 : 6.2; this.fill.intensity = gym ? 1.1 : 1.3; if (gym) { this.key.color.set(0xfff4e2); this.back.color.set(0xdcebff); } else this.colour(); }
  // the colour of the light along a player's edges
  rim(k) { const { r, g, b } = this.backC; return [r, g, b].map(x => x * k); }
  // shadows are only drawn near what the camera looks at
  aim(x, z) { this.cut = !(Math.hypot(x - this.at.x, z - this.at.y) < CUT); this.at.set(x, z); for (const l of this.all) { const { snap } = l.userData, p = [x, .9, z]; l.target.position.set(...(snap ? snap(p) : p)); l.position.copy(l.target.position).add(l.userData.o); l.target.updateMatrixWorld(); } }
  // on: only one lamp's shadows are drawn each frame. After a cut both are, or the other lamp's would still be where the camera was.
  takeTurns(on) { this.odd ^= 1; [this.key, this.back].forEach((l, k) => { l.shadow.autoUpdate = !on || this.cut || this.odd === k; }); }
  // on: turn the grain in the shadows' edges every frame, for a picture that is blended from frame to frame. softShadow() reads the turn from shadow.intensity.
  grain(on) { this.n = on ? (this.n + 1) % TURNS : 0; for (const l of [this.key, this.back]) l.shadow.intensity = this.n * .618034 % 1; }
}
