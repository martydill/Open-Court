// What the cinematic angle adds to following play: it stays at one man's shoulder, turns towards the hoop or the ball, and moves like a camera somebody is carrying.
// Plain maths, so it can be tested without a page. The director turns the result into a place for the camera.
import { clamp, sm, hyp } from '../math.js';
const STILL = { swing: 0, shoulder: 0, back: 0, rise: 0, lift: 0, wide: 0, roll: 0, sway: 0, blur: 0 }, RATE = { swing: 2.6, shoulder: 1.8, back: 3, rise: 4, lift: 5, wide: 2.5, roll: 3, sway: 2, blur: 4 }; // how fast each one follows, per second
const TURN = .55, BACK = 5, NEAR = 2.4; // the most it turns by itself, in radians, the most it backs away, in metres, and how much nearer to the camera than your man the ball may come before it does. Much farther back and he would be too small to play
export class Film {
  // now: turn, metres to the side of him, extra distance, extra tilt, how far the aim is raised, extra lens, lean, how much it is shaken by hand, and how shallow the focus is.
  // calm: the visitor asked for less movement, so it neither leans nor shakes. side: which shoulder, 1 or -1.
  constructor(calm) { this.calm = calm; this.now = { ...STILL }; this.side = 1; this.head = [0, 0, 0]; }
  // the man it follows: the shooter at the line, otherwise yours
  man(G, F) { return F ? F.p : G.ctrl; }
  // any other angle is in use
  rest(dt, cut) { this.ease(STILL, dt, cut); }
  ease(want, dt, cut) { for (const n in RATE) this.now[n] += (want[n] - this.now[n]) * (cut ? 1 : 1 - Math.exp(-dt * RATE[n])); }
  // One frame. p: the man. yaw: where the user has turned the angle to. cam: where the camera was. tall: an upright phone, with less room to the side of him. F: the free throw, if there is one.
  step(G, p, { yaw, cam, F = null, cut = false, tall = false }, dt) {
    const b = G.ball, at = b.own || b, mine = b.own === p, attack = F || mine || G.poss === p.team, hoop = G.hoop(p.team), to = attack && !(b.st === 'free' && !b.own) ? { x: 0, z: hoop } : at;
    const face = yaw + this.now.swing, s = Math.sin(face), c = Math.cos(face), speed = hyp(p.vx, p.vz), left = p.vx * c - p.vz * s; if (Math.abs(p.x) > 1.2) this.side = Math.sign(p.x);
    const behind = mine || F ? 0 : clamp(-NEAR - (at.x - p.x) * s - (at.z - p.z) * c, 0, BACK), up = p.rig.bone('Pelvis', this.head)[1] - 1.05 * p.s, crowd = this.crowd(G, p, cam), near = attack ? sm(7, 3, hyp(p.x, hoop - p.z)) * (1 - crowd) : 0; // near: aim a little higher to get the hoop in
    this.ease({ swing: F ? G.dir(p.team) < 0 ? Math.PI : 0 : this.turn(to, p, yaw), shoulder: this.side * (tall ? .2 : .55), back: behind, rise: crowd * .26 + behind * .022, lift: clamp(up, 0, 1.4) * .7 + near * .4 + (b.own ? 0 : sm(2.6, 5, b.y) * .35), wide: 4 * sm(3.5, 7.5, speed), roll: this.calm ? 0 : clamp(left / 7, -1, 1) * .022, sway: this.calm ? 0 : .4 + .6 * sm(1, 7, speed), blur: 1 / (1 + behind * .5) }, dt, cut);
  }
  // Towards what matters, but never far: the stick works by the picture, so a big turn would bend his run. Less still once the user has looked the other way.
  turn(to, p, yaw) { const s = Math.sin(yaw), c = Math.cos(yaw), dx = to.x - p.x, dz = to.z - p.z; return clamp(Math.atan2(dx * c - dz * s, Math.max(3, dx * s + dz * c)) * .7, -TURN, TURN) * Math.max(0, c); }
  // 0 to 1: how much somebody else is in the way between the camera and him
  crowd(G, p, cam) {
    const dx = p.x - cam.x, dz = p.z - cam.z, d = hyp(dx, dz) || 1; let most = 0; for (const q of G.p) { if (q === p || q.off) continue; const a = ((q.x - cam.x) * dx + (q.z - cam.z) * dz) / d, off = Math.abs((q.x - cam.x) * dz - (q.z - cam.z) * dx) / d; most = Math.max(most, sm(-.6, 0, a) * sm(d - .6, d - 1.4, a) * sm(1.3, .5, off)); } return most;
  }
  // a hand that is never quite still: metres across and up, for the aim
  hand(time) { const k = this.now.sway * .035; return [k * (Math.sin(time * 1.13) + .6 * Math.sin(time * 2.41 + 1)), k * (.7 * Math.sin(time * 1.57 + 2) + .4 * Math.sin(time * 3.07))]; }
}
