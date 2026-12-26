// What is heard on the floor: the ball, the baskets, shoes and bodies, and the referees' and the scorer's signals. Each takes dice and makes one version of its sound.
import { TAU } from '../math.js';
import { RATE, between, blank, decay, fade, filter, lay, noise, ring, shape, sine, thud, vary } from './wave.js';
// the notes of the air inside a basketball, which is a hollow ball 24 cm across
const AIR = [[946, 1, .045], [1522, .55, .035], [2045, .35, .025], [2580, .2, .018]];
const loose = (r, modes, k = .015, much = .35) => modes.map(([f, a, t]) => [vary(r, f, k), vary(r, a, much), vary(r, t, .2)]); // no two strikes are quite the same
const burst = (r, sec, tau, kind, f, q) => filter(decay(noise(sec, r), tau, .0004), kind, f, q);

// leather on sprung wood: the slap, the floor under it, and the air in the ball
export function bounce(r) {
  const x = blank(.34), f = between(r, .94, 1.07); thud(x, 165 * f, 68 * f, .045, 1); ring(x, loose(r, [[112, .5, .05], [184, .42, .04], [263, .25, .03], [410, .16, .02]]), 1); ring(x, loose(r, AIR.map(([h, a, t]) => [h * f, a, t])), between(r, .10, .17)); lay(x, burst(r, .05, .006, 'band', between(r, 900, 1500), .6), { gain: between(r, .8, 1.2) }); return [fade(x, .0003, .03)];
}
// the ball comes through and the cords whip after it
export function swish(r) { return [net(r, between(r, .34, .46), 5200, 46)]; }
export function cords(r) { return [net(r, between(r, .24, .34), 3400, 26)]; }
function net(r, sec, bright, n) {
  const x = blank(sec + .08), air = shape(noise(sec, r), [[0, 0], [sec * .16, 1], [sec * .34, .5], [sec * .5, .62], [sec, 0]]); filter(air, 'band', [[0, bright * .8], [sec * .3, bright], [sec, bright * .42]], .8); lay(x, air, { gain: 1 });
  for (let i = 0; i < n; i++) { const at = sec * Math.pow(r(), 1.4), g = burst(r, .012, between(r, .0015, .004), 'band', between(r, bright * .45, bright * 1.5), 1.4); lay(x, g, { at, gain: between(r, .3, 1.5) * (1 - at / sec * .7) }); } thud(x, 210, 120, .02, .12, sec * .12); return fade(filter(x, 'high', 260), .004, .05);
}
// A steel ring. Every mode of it comes twice, a little apart, so that it beats
const RIM = [[238, .5, .08], [417, .85, .15], [702, .5, .13], [1128, .62, .15], [1655, .34, .12], [2240, .26, .11], [3085, .16, .07], [4120, .08, .05]];
const steel = (r, k = 1) => loose(r, RIM, .02, .6).flatMap(([f, a, t]) => [[f, a, t * k], [f * between(r, 1.004, 1.012), a * between(r, .3, .8), t * k * .9]]);
export function rim(r) { const x = blank(.95); ring(x, steel(r), .5); thud(x, 190, 95, .03, .9); ring(x, loose(r, AIR), .12); lay(x, burst(r, .04, .004, 'band', 2400, .7), { gain: .7 }); rattle(x, r, .05, 4, .10); return [fade(x, .0003, .1)]; }
// what is loose about a basket, knocking for a moment
function rattle(x, r, from, n, gain) { let t = from; for (let i = 0; i < n; i++) { t += between(r, .022, .05); ring(x, loose(r, [[520, .6, .02], [1340, 1, .015], [2650, .6, .01]], .06), gain * (1 - i / n) * between(r, .5, 1.3), t); } }
export function glass(r) { const x = blank(.6); thud(x, 120, 58, .06, 1); ring(x, loose(r, [[96, .6, .10], [148, .8, .11], [233, .6, .09], [342, .4, .07], [518, .3, .05], [806, .2, .035], [1270, .12, .02]], .03), .6); ring(x, AIR, .10); lay(x, burst(r, .04, .005, 'band', 1300, .7), { gain: .7 }); rattle(x, r, .03, 3, .05); return [fade(x, .0003, .08)]; }
// Both hands on the ring: it gives, hits the stop and shakes the whole stand
export function dunk(r) {
  const x = blank(1.5), at = between(r, .03, .05); thud(x, 150, 42, .13, 1.5); ring(x, steel(r, 1.2), .55); lay(x, burst(r, .09, .014, 'low', 1900), { gain: 1.1 }); thud(x, 110, 55, .07, 1.1, at); ring(x, steel(r, .8), .5, at); ring(x, loose(r, [[74, .8, .22], [131, .6, .18], [208, .35, .13]]), .6, at); rattle(x, r, at + .03, 9, .22); lay(x, net(r, .4, 3800, 34), { at: .05, gain: .5 }); return [fade(x, .0003, .2)];
}
// the ring creaks under his weight, and springs back when he lets go
export function creak(r) { const x = blank(.7); let t = 0; while (t < .5) { ring(x, loose(r, [[318, .7, .02], [745, 1, .018], [1420, .6, .012]], .08), between(r, .15, .5) * (1 - t), t); t += between(r, .016, .06); } thud(x, 95, 70, .08, .5); return [fade(x, .002, .1)]; }
export function spring(r) { const x = blank(1); ring(x, steel(r, 1.1), .5); thud(x, 130, 60, .06, 1); ring(x, steel(r, .6), .3, .09); ring(x, steel(r, .5), .16, .17); rattle(x, r, .02, 11, .22); return [fade(x, .0003, .15)]; }

// Rubber that sticks and slips many hundred times a second: a rough note with a string of others above it
export function squeak(r) {
  const kind = r(), long = kind > .82, two = kind < .22, x = blank(long ? .34 : .24), chirp = (at, sec, gain) => { const n = Math.round(sec * RATE), y = new Float32Array(n), f0 = between(r, 950, 1750), up = between(r, 1.05, 1.5) * (r() < .3 ? .7 : 1), rough = noise(sec, r); let p = 0, w = 0; for (let i = 0; i < n; i++) { const u = i / n; w += (rough[i] - w) * .02; p += f0 * (1 + (up - 1) * u * (2 - u)) * (1 + w * .9) / RATE; const c = p % 1; y[i] = (c < .3 ? c / .3 : 1 - (c - .3) / .7) * 2 - 1 + rough[i] * .25; } filter(y, 'high', 900); filter(y, 'band', f0 * between(r, 1.8, 2.5), .8); shape(y, [[0, 0], [sec * .12, 1], [sec * .6, between(r, .5, .9)], [sec, 0]]); lay(x, y, { at, gain }); };
  if (long) chirp(0, between(r, .2, .32), 1); else { chirp(0, between(r, .05, .12), 1); if (two) chirp(between(r, .10, .13), between(r, .04, .09), .8); } lay(x, burst(r, .03, .008, 'band', 700, .8), { gain: .3 }); return [fade(x, .002, .02)];
}
// a running step, and both feet after a jump
export function step(r) { const x = blank(.16), f = between(r, .85, 1.2); thud(x, 118 * f, 62 * f, .022, 1); ring(x, loose(r, [[152, .4, .025], [236, .25, .018]], .1), .8); lay(x, burst(r, .05, between(r, .006, .014), 'band', between(r, 500, 1300), .6), { gain: between(r, .5, 1) }); return [fade(x, .001, .03)]; }
export function land(r) { const x = blank(.4), [a] = step(r), [b] = step(r); thud(x, 105, 48, .055, 1.1); lay(x, a, { gain: .9 }); lay(x, b, { at: between(r, .012, .04), gain: .8 }); return [fade(x, .001, .05)]; }
// palms on leather
export function hands(r) { const x = blank(.14); lay(x, burst(r, .06, between(r, .007, .013), 'band', between(r, 750, 1250), .6), { gain: 1.2 }); thud(x, 230, 140, .012, .5); ring(x, loose(r, AIR), .08); if (r() < .5) lay(x, burst(r, .04, .007, 'band', between(r, 900, 1500), .7), { at: between(r, .012, .03), gain: .6 }); return [fade(x, .0006, .03)]; }
export function swat(r) { const x = blank(.36); lay(x, burst(r, .08, .012, 'band', between(r, 1100, 1700), .5), { gain: 1.7 }); thud(x, 240, 95, .035, .9); ring(x, loose(r, AIR), .3); return [fade(x, .0003, .05)]; }
export function body(r) { const x = blank(.3); thud(x, 128, 62, .04, 1); lay(x, burst(r, .12, .025, 'low', between(r, 500, 900)), { gain: .8 }); lay(x, burst(r, .1, .03, 'band', 2300, .6), { gain: .12 }); return [fade(x, .002, .06)]; }

// A whistle without a pea: three chambers that don't quite agree, so it shrills. Short, long, or twice
const BLOWS = [[.34], [.5], [.72], [.16, .42], [.14, .16, .4], [.95]];
export function whistle(r, i = 0) {
  const l = BLOWS[i % BLOWS.length], x = blank(l.reduce((a, b) => a + b + .07, .06)); let at = 0; for (const sec of l) { const n = Math.round(sec * RATE), y = new Float32Array(n), f = [2990, 3325, 3760].map(h => vary(r, h, .008)), p = [0, 0, 0], bend = between(r, .03, .06); for (let i = 0; i < n; i++) { const t = i / RATE, k = 1 - bend * Math.exp(-t * 45) - .03 * Math.max(0, 1 - (sec - t) * 25) + .003 * Math.sin(t * 190); let v = 0; for (let j = 0; j < 3; j++) { p[j] += f[j] * k / RATE; v += sine(p[j]) + .12 * sine(2 * p[j]); } y[i] = v / 3; } const air = filter(noise(sec, r), 'band', 3400, .7); lay(y, air, { gain: .3 }); lay(x, shape(y, [[0, 0], [.018, 1], [sec * .5, .9], [sec - .03, .95], [sec, 0]]), { at }); at += sec + .07; } return [fade(x, .001, .01)];
}
// The horns: several reeds a little out of tune. Made of a set number of overtones, or they would hiss
function* horn(sec, notes, r, dark) { const x = blank(sec + .12), n = Math.round(sec * RATE); for (const f0 of notes) for (const off of [.997, 1.003]) { const f = f0 * off; for (let h = 1; h * f < dark * 3 && h < 26; h++) { const a = 1 / h / (1 + (h * f / dark) ** 2), w = TAU * f * h / RATE, p = r() * TAU, c = 2 * Math.cos(w); let u = Math.sin(p - w), v = Math.sin(p - 2 * w); for (let i = 0; i < n; i++) { const y = c * u - v; x[i] += y * a; v = u; u = y; } if (h % 8 === 0) yield; } } return shape(x, [[0, 0], [.012, 1], [sec - .05, .95], [sec, .0], [sec + .12, 0]]); }
export function* buzzer(r) { return [yield* horn(1.7, [174, 219, 261, 348], r, 1500)]; }
export function* shotHorn(r) { return [yield* horn(.85, [294, 440, 587], r, 1900)]; }
export function tick(r) { const x = blank(.09); ring(x, [[1046, 1, .018], [2093, .3, .01]], 1); lay(x, burst(r, .01, .002, 'high', 3000), { gain: .2 }); return [fade(x, .001, .02)]; }
// a perfect release
export function chime() { const x = blank(.6); ring(x, [[880, .7, .10], [1760, .2, .06]], 1); ring(x, [[1319, 1, .16], [2638, .25, .09], [3956, .08, .05]], 1, .065); return [fade(x, .002, .05)]; }
// the wipe across the screen
export function whoosh(r) { const x = noise(.7, r); shape(x, [[0, 0], [.28, 1], [.4, .7], [.7, 0]]); filter(x, 'band', [[0, 300], [.3, 1900], [.7, 420]], .8); thud(x, 90, 45, .1, .35, .26); return [fade(x, .02, .05)]; }
