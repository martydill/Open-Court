// A towel swung round over somebody's head: a small sheet of points held together at their distances, hanging from his fist. Plain maths, no three.js.
import { sm } from '../math.js';
export const COLS = 4, ROWS = 8, LENGTH = .66, BREADTH = .34;
const N = COLS * ROWS, DOWN = LENGTH / (ROWS - 1), across = r => BREADTH / (COLS - 1) * (.16 + .84 * sm(0, 4, r)), STEP = 1 / 90, LINKS = []; // across: from point to point in row r. It is bunched up in his hand
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const i = r * COLS + c; if (c + 1 < COLS) LINKS.push([i, i + 1, across(r)]); if (r + 1 < ROWS) { LINKS.push([i, i + COLS, DOWN]); if (c + 1 < COLS) LINKS.push([i, i + COLS + 1, Math.hypot(DOWN, across(r))], [i + 1, i + COLS, Math.hypot(DOWN, across(r))]); } }
export class Towel {
  constructor() { this.p = new Float32Array(N * 3); this.o = new Float32Array(N * 3); this.hand = null; this.rest = 0; }
  // hanging straight down from `at`; side: a direction along his knuckles
  hang(at, side) { for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const i = (r * COLS + c) * 3, w = (c - (COLS - 1) / 2) * across(r); for (let k = 0; k < 3; k++) this.p[i + k] = this.o[i + k] = at[k] + side[k] * w - (k === 1 ? r * DOWN : 0); } this.hand = [...at]; this.rest = 0; }
  step(dt, at, side) {
    if (!this.hand || Math.hypot(...at.map((v, k) => v - this.hand[k])) > .6) { this.hang(at, side); return; } this.rest = Math.min(.1, this.rest + dt); const from = this.hand, n = Math.floor(this.rest / STEP + 1e-6); if (!n) return; const { p, o } = this, air = Math.exp(-STEP * 1.6);
    for (let s = 1; s <= n; s++) {
      for (let i = COLS * 3; i < N * 3; i++) { const v = (p[i] - o[i]) * air; o[i] = p[i]; p[i] += v - (i % 3 === 1 ? 9.8 * STEP * STEP : 0); }
      for (let c = 0; c < COLS; c++) for (let k = 0; k < 3; k++) { const i = c * 3 + k; o[i] = p[i] = from[k] + (at[k] - from[k]) * s / n + side[k] * (c - (COLS - 1) / 2) * across(0); }
      for (let q = 0; q < 6; q++) for (const [a, b, l] of LINKS) { const i = a * 3, j = b * 3, x = p[j] - p[i], y = p[j + 1] - p[i + 1], z = p[j + 2] - p[i + 2], d = Math.hypot(x, y, z) || 1e-6, e = (d - l) / d, wa = a < COLS ? 0 : b < COLS ? 1 : .5, wb = b < COLS ? 0 : a < COLS ? 1 : .5; p[i] += x * e * wa; p[i + 1] += y * e * wa; p[i + 2] += z * e * wa; p[j] -= x * e * wb; p[j + 1] -= y * e * wb; p[j + 2] -= z * e * wb; }
    } this.rest -= n * STEP; this.hand = [...at];
  }
}
