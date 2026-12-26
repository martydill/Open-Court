// The tools every sound is made with: noise, filters, things that ring, and laying one sound over another. Plain maths on lists of samples, so it runs without a browser.
// A sound is a list of channels, one or two, and each channel is a Float32Array of samples from -1 to 1.
import { TAU, clamp } from '../math.js';
export const RATE = 32000; // samples in a second
export const blank = sec => new Float32Array(Math.round(sec * RATE));
export const vary = (r, x, k) => x * (1 + (r() * 2 - 1) * k); // x, up to a share k more or less
export const between = (r, a, b) => a + (b - a) * r();
export const pick = (r, l) => l[Math.floor(r() * l.length)];
// white noise, from dice of its own because the usual ones are slow for this many rolls
export function noise(sec, r) { const x = blank(sec); let s = Math.floor(r() * 2 ** 31) | 1; for (let i = 0; i < x.length; i++) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; x[i] = s / 2 ** 31; } return x; }
// The value at time t on a line through points [time, value], which are in order
export function along(points, t) {
  if (t <= points[0][0]) return points[0][1]; for (let i = 1; i < points.length; i++) if (t < points[i][0]) { const [a, u] = points[i - 1], [b, v] = points[i]; return u + (v - u) * (t - a) / (b - a); } return points[points.length - 1][1];
}
// a sine from a table, for sounds with a great many of them. t: turns, not radians
const WAVE = Float32Array.from({ length: 4097 }, (_, i) => Math.sin(i / 4096 * TAU)); export const sine = t => WAVE[(t - Math.floor(t)) * 4096 | 0];
// louder and softer along such a line
export function shape(x, points) { const step = 32; let g = along(points, 0); for (let i = 0; i < x.length; i += step) { const to = along(points, (i + step) / RATE), d = (to - g) / step; for (let k = i; k < i + step && k < x.length; k++) x[k] *= g += d; g = to; } return x; }
// dies away: after `tau` seconds a third is left
export function decay(x, tau, rise = 0) { const k = Math.exp(-1 / (tau * RATE)), n = rise * RATE; let g = 1; for (let i = 0; i < x.length; i++) { x[i] *= g * (i < n ? i / n : 1); g *= k; } return x; }
export function fade(x, start = .001, end = .01) { const a = Math.max(1, Math.round(start * RATE)), b = Math.max(1, Math.round(end * RATE)), n = x.length; for (let i = 0; i < a && i < n; i++) x[i] *= i / a; for (let i = 0; i < b && i < n; i++) x[n - 1 - i] *= i / b; return x; }
// The usual second-order filter. kind: low, high or band. f: hertz, or points for one that moves; q: how narrow
export class Filter {
  constructor(kind, f, q = .707) { this.kind = kind; this.q = q; this.a = this.b = 0; this.tune(f); }
  tune(f, q = this.q) {
    const w = TAU * clamp(f, 20, RATE * .47) / RATE, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al, { kind } = this; this.a1 = -2 * c / a0; this.a2 = (1 - al) / a0;
    if (kind === 'band') { this.b0 = al / a0; this.b1 = 0; this.b2 = -al / a0; } else { const k = kind === 'low' ? 1 - c : 1 + c; this.b0 = this.b2 = k / 2 / a0; this.b1 = (kind === 'low' ? k : -k) / a0; }
  }
  next(x) { const y = this.b0 * x + this.a; this.a = this.b1 * x - this.a1 * y + this.b; this.b = this.b2 * x - this.a2 * y; return y; }
}
export function filter(x, kind, f, q) { const moves = Array.isArray(f), F = new Filter(kind, moves ? f[0][1] : f, q); for (let i = 0; i < x.length; i++) { if (moves && i % 64 === 0) F.tune(along(f, i / RATE)); x[i] = F.next(x[i]); } return x; }
// Something struck: each of its modes is [hertz, how strong, seconds until a third is left]
export function ring(x, modes, gain = 1, at = 0) {
  const from = Math.round(at * RATE); for (const [f, a, tau] of modes) { if (f > RATE * .47) continue; const w = TAU * f / RATE, k = Math.exp(-1 / (tau * RATE)), c = 2 * k * Math.cos(w), d = k * k, end = Math.min(x.length, from + Math.ceil(tau * 9 * RATE)); let y1 = 0, y2 = -Math.sin(w) / k * a * gain; for (let i = from; i < end; i++) { const y = c * y1 - d * y2; x[i] += y1; y2 = y1; y1 = y; } } return x;
}
// a thud: a low note that falls from f0 to f1 as it dies away
export function thud(x, f0, f1, tau, gain = 1, at = 0) { const from = Math.round(at * RATE), end = Math.min(x.length, from + Math.ceil(tau * 9 * RATE)), k = Math.exp(-1 / (tau * RATE)), q = Math.exp(-1 / (tau * .5 * RATE)); let p = 0, g = gain, d = f0 - f1; for (let i = from; i < end; i++) { p += TAU * (f1 + d) / RATE; x[i] += Math.sin(p) * g; g *= k; d *= q; } return x; }
// Lays one sound over another. at: seconds in; rate: 2 is twice as fast and an octave up; round: what runs over the end goes on at the beginning, for sounds that repeat
export function lay(to, from, { at = 0, gain = 1, rate = 1, round = false } = {}) {
  const n = to.length, end = Math.floor((from.length - 1) / rate); let k = Math.round(at * RATE); if (round) k = (k % n + n) % n; for (let i = Math.max(0, -k); i < end; i++) { let j = k + i; if (j >= n) { if (!round) break; j %= n; } const s = i * rate, a = s | 0; to[j] += (from[a] + (from[a + 1] - from[a]) * (s - a)) * gain; } return to;
}
// the same, somewhere from the left (-1) to the right (1)
export function put([l, r], from, { pan = 0, gain = 1, ...how } = {}) { const a = (pan + 1) * Math.PI / 4; lay(l, from, { ...how, gain: gain * Math.cos(a) }); lay(r, from, { ...how, gain: gain * Math.sin(a) }); }
export const peak = chans => { let m = 0; for (const x of chans) for (let i = 0; i < x.length; i++) { const v = x[i] < 0 ? -x[i] : x[i]; if (v > m) m = v; } return m; };
// how loud a sound is where it is loudest, over a twentieth of a second
export function loudness(chans) { const w = Math.round(RATE / 20); let most = 0; for (let i = 0; i < chans[0].length; i += w) { let s = 0; for (const x of chans) for (let k = i; k < i + w && k < x.length; k++) s += x[k] * x[k]; most = Math.max(most, s / w / chans.length); } return Math.sqrt(most); }
// Makes it that loud, with a pause after each part of the work. Whatever would go over the top is bent rather than cut off
export function* level(chans, to) { const g = to / (loudness(chans) || 1); yield; const over = peak(chans) * g > .9; yield; for (const x of chans) { for (let i = 0; i < x.length; i++) { const v = x[i] * g; x[i] = over ? Math.tanh(v / .95) * .95 : v; } yield; } return chans; }
