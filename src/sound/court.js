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
export function swish(r) { return [net(r, between(r, .30, .42), 3900, 46)]; }
export function cords(r) { return [net(r, between(r, .22, .32), 2700, 26)]; }
function net(r, sec, bright, n) {
  const x = blank(sec + .08), air = shape(noise(sec, r), [[0, 0], [sec * .16, 1], [sec * .34, .5], [sec * .5, .62], [sec, 0]]); filter(air, 'band', [[0, bright * .8], [sec * .3, bright], [sec, bright * .42]], .8); lay(x, air, { gain: 1 });
  for (let i = 0; i < n; i++) { const at = sec * Math.pow(r(), 1.4), g = burst(r, .012, between(r, .0015, .004), 'band', between(r, bright * .45, bright * 1.5), 1.4); lay(x, g, { at, gain: between(r, .3, 1.5) * (1 - at / sec * .7) }); } thud(x, 210, 120, .02, .12, sec * .12); return fade(filter(x, 'high', 260), .004, .05);
}
// A steel ring on a spring, bolted to a plate: it clanks more than it rings, so there are many modes and none of them lasts. Every one comes twice, a little apart, so that it beats
const RIM = [[238, .45, .05], [417, .8, .085], [574, .4, .05], [702, .5, .075], [905, .4, .05], [1128, .6, .085], [1390, .35, .055], [1655, .4, .07], [1980, .3, .05], [2240, .32, .06], [2710, .24, .045], [3085, .22, .045], [3640, .15, .035], [4120, .12, .03], [5200, .08, .02]];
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

// Rubber that sticks and slips a few thousand times a second. How hard it grips changes all the time, so the note jumps about and breaks up, and it is over before it could be a tune
export function squeak(r) {
  const n = r() < .55 ? 1 : r() < .7 ? 2 : 3, x = blank(.26), chirp = (at, sec, gain) => {
    const m = Math.round(sec * RATE), y = new Float32Array(m), f0 = between(r, 1500, 3000), to = f0 * (r() < .35 ? between(r, .7, .9) : between(r, 1.05, 1.45)), rough = noise(sec, r), dry = filter(noise(sec, r), 'band', f0 * 1.4, .8); let p = r(), w = 0, hold = 1, grip = 1;
    for (let i = 0; i < m; i++) { const u = i / m; if (i % 96 === 0) { hold = between(r, .25, 1); if (r() < .12) w += between(r, -.12, .12); } grip += (hold - grip) * .02; w += (rough[i] * .05 - w) * .012; p += (f0 + (to - f0) * u * (2 - u)) * (1 + w) / RATE; if (p >= 1) p -= 1; y[i] = (sine(p) + .35 * sine(2 * p) + .16 * sine(3 * p)) * grip + dry[i] * 1.6; }
    lay(x, shape(filter(y, 'high', 1100), [[0, 0], [sec * .15, 1], [sec * .55, between(r, .45, .9)], [sec, 0]]), { at, gain });
  };
  for (let k = 0, at = 0; k < n; k++) { const sec = between(r, .035, n > 1 ? .06 : .13); chirp(at, sec, k ? between(r, .4, .9) : 1); at += sec + between(r, .008, .03); } lay(x, burst(r, .04, .01, 'band', 900, .6), { gain: .4 }); return [fade(x, .002, .02)];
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
  const l = BLOWS[i % BLOWS.length], x = blank(l.reduce((a, b) => a + b + .07, .06)); let at = 0; for (const sec of l) { const n = Math.round(sec * RATE), y = new Float32Array(n), f = [2990, 3325, 3760].map(h => vary(r, h, .008)), p = [0, 0, 0], bend = between(r, .03, .06); let wob = 0; for (let i = 0; i < n; i++) { const t = i / RATE, k = 1 - bend * Math.exp(-t * 45) - .03 * Math.max(0, 1 - (sec - t) * 25) + .003 * Math.sin(t * 190) + wob; if (i % 48 === 0) wob += (r() - .5) * .004 - wob * .12; let v = 0; for (let j = 0; j < 3; j++) { p[j] += f[j] * k / RATE; v += sine(p[j]) + .12 * sine(2 * p[j]); } y[i] = v / 3; } const air = filter(noise(sec, r), 'band', 3400, .7); lay(y, air, { gain: .8 }); lay(x, shape(y, [[0, 0], [.018, 1], [sec * .5, .9], [sec - .03, .95], [sec, 0]]), { at }); at += sec + .07; } return [fade(x, .001, .01)];
}
// The horns of a scoreboard: a steel plate that an electromagnet slaps against its stop, 120 times a second, in front of a short bell. A harsh buzz on one low note, and never a chord, which is what cars have.
// parts: where plate and bell ring, as [hertz, how strong, how wide]. Made of a set number of overtones, or it would hiss
function* horn(sec, f0, parts, r) {
  const x = blank(sec + .12), n = Math.round(sec * RATE), rough = noise(sec, r); for (let h = 1; h * f0 < 7000; h++) { const f = h * f0, a = parts.reduce((s, [c, g, w]) => s + g / (1 + ((f - c) / w) ** 2), .02) * (h % 2 ? 1 : .8), w = TAU * f / RATE, c = 2 * Math.cos(w), p = h * h * .02; let u = Math.sin(p - w), v = Math.sin(p - 2 * w); for (let i = 0; i < n; i++) { const y = c * u - v; x[i] += y * a; v = u; u = y; } if (h % 8 === 0) yield; }
  let slack = 0; for (let i = 0; i < n; i++) { slack += (rough[i] - slack) * .01; x[i] = Math.tanh(x[i] * .3 * (1 + slack * 2.5)) + rough[i] * .012; } yield; return shape(filter(x, 'low', 3200, .6), [[0, 0], [.008, .7], [.05, 1], [sec - .04, .92], [sec, 0], [sec + .12, 0]]);
}
export function* buzzer(r) { return [yield* horn(1.35, 120, [[390, .7, 150], [820, .8, 220], [1500, .32, 260], [2700, .1, 350]], r)]; }
export function* shotHorn(r) { return [yield* horn(.7, 151, [[520, .6, 170], [1050, .8, 240], [1900, .3, 300], [3100, .09, 400]], r)]; }
export function tick(r) { const x = blank(.09); ring(x, [[1046, 1, .018], [2093, .3, .01]], 1); lay(x, burst(r, .01, .002, 'high', 3000), { gain: .2 }); return [fade(x, .001, .02)]; }
// a perfect release
export function chime() { const x = blank(.6); ring(x, [[880, .7, .10], [1760, .2, .06]], 1); ring(x, [[1319, 1, .16], [2638, .25, .09], [3956, .08, .05]], 1, .065); return [fade(x, .002, .05)]; }
// the wipe across the screen
export function whoosh(r) { const x = noise(.7, r); shape(x, [[0, 0], [.28, 1], [.4, .7], [.7, 0]]); filter(x, 'band', [[0, 300], [.3, 1900], [.7, 420]], .8); thud(x, 90, 45, .1, .35, .26); return [fade(x, .02, .05)]; }
