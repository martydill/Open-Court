// Tapered segments of the fingers, in court metres from the centre
// of the displayed ball. Two complete hands fit even on a two-hand jam.
import { len3 } from '../math.js';

export const SEGMENTS = 30;
export const REACH = .05;

export class Grip {
  constructor() {
    this.count = { value: 0 };
    this.ends = { value: new Float32Array(8 * SEGMENTS) };
    this.gaps = new Float32Array(SEGMENTS);
  }
  clear() { this.count.value = 0; }
  // Ignore fingers clear of the ball. In a scramble keep the closest
  // ones, even if a player drawn later reaches in for the steal.
  add(x, y, z, r, u, v, w, s, radius) {
    const a = u - x, b = v - y, c = w - z;
    const t = Math.max(0, Math.min(1, -(a * x + b * y + c * z) / (a * a + b * b + c * c || 1)));
    const gap = len3(x + t * a, y + t * b, z + t * c) - radius - Math.max(r, s);
    if (gap >= REACH) return;
    let slot = this.count.value;
    if (slot < SEGMENTS) this.count.value++;
    else {
      slot = 0;
      for (let i = 1; i < SEGMENTS; i++) if (this.gaps[i] > this.gaps[slot]) slot = i;
      if (this.gaps[slot] <= gap) return;
    }
    this.gaps[slot] = gap;
    const m = this.ends.value, k = slot * 8;
    m[k] = x; m[k + 1] = y; m[k + 2] = z; m[k + 3] = r;
    m[k + 4] = u; m[k + 5] = v; m[k + 6] = w; m[k + 7] = s;
  }
}
