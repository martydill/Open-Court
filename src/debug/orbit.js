// The camera of the animation viewer: it goes round one spot, nearer or further off, and keeps that spot in the middle of whatever part of the picture the controls leave free.
import { clamp } from '../math.js';
const FOV = 34, TALL = 3.1, WIDE = 2.5; // the lens, in degrees, and how much there has to be room for round a man at zoom 1, in metres
const FRONT = -.95, UP = .10, FLOOR = .15; // where it starts: radians round from straight in front of him, and above him; the lowest it goes, in metres
export class Orbit {
  constructor() { this.reset(); }
  reset() { this.yaw = FRONT; this.el = UP; this.zoom = 1; }
  // dragged by so many pixels: the picture goes with the finger
  turn(dx, dy) { const y = this.yaw - dx * .0075; this.yaw = Math.atan2(Math.sin(y), Math.cos(y)); this.el = clamp(this.el + dy * .006, -.45, 1.5); }
  // k above 1 comes nearer
  by(k) { this.zoom = clamp(this.zoom * k, .2, 7); }
  // metres from the spot. free: the part of the picture that shows, from 0 to 1 across and down: [left, top, right, bottom]
  distance(aspect, [l, t, r, b]) { const h = Math.tan(FOV * Math.PI / 360) * 2; return Math.max(TALL / (h * (b - t)), WIDE / (h * aspect * (r - l))) / this.zoom; }
  // sets the place, aim and lens of cam to look at a spot on the court
  aim(cam, [x, y, z], aspect, free) {
    const { yaw, el } = this, d = this.distance(aspect, free), h = Math.tan(FOV * Math.PI / 360) * d, [l, t, r, b] = free, s = Math.sin(yaw), c = Math.cos(yaw), se = Math.sin(el), ce = Math.cos(el);
    const across = -(l + r - 1) * h * aspect, up = (t + b - 1) * h, m = [c * across - s * se * up, ce * up, -s * across - c * se * up]; // the whole camera moves aside, so that the spot is off the middle by as much as the free part is
    cam.t.set(x + m[0], y + m[1], z + m[2]); cam.p.set(cam.t.x + s * ce * d, Math.max(FLOOR, cam.t.y + se * d), cam.t.z + c * ce * d); cam.fov = FOV; cam.dof = 0; cam.roll = 0; cam.above = false;
  }
}
// A path with its corners taken off: the average of each point and up to n on either side, always as many before as after, so it neither lags nor runs ahead
export const smooth = (l, n) => l.map((p, i) => { const k = Math.min(n, i, l.length - 1 - i), q = p.map(() => 0); for (let j = i - k; j <= i + k; j++) for (let m = 0; m < q.length; m++) q[m] += l[j][m]; return q.map(v => v / (2 * k + 1)); });
