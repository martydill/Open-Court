// What is heard on the courts outside: the street, the city at night, the sea, and soles on hard ground.
// Air and water are noise that swells and fades. It is laid down in pieces that overlap and run on from the end into the beginning, so that nobody hears where it goes round.
import { between, blank, fade, filter, noise, put, shape, thud } from './wave.js';
const both = sec => [blank(sec), blank(sec)];
// an even bed of noise round one pitch, on both sides
function* bed(to, r, sec, f, q, gain) { const n = Math.round(sec), long = 4 * sec / n; for (let i = 0; i < n * 2; i++) { const x = shape(filter(noise(long, r), 'band', f * between(r, .85, 1.2), q), [[0, 0], [long / 2, 1], [long, 0]]); yield; put(to, x, { at: i % n * sec / n, pan: i < n ? between(r, -.9, -.3) : between(r, .3, .9), gain, round: true }); yield; } }
// a car that goes by, from one side to the other
function* car(to, r, at, gain) { const sec = between(r, 3.4, 4.6), way = r() < .5 ? -1 : 1, x = filter(noise(sec, r), 'band', [[0, 260], [sec * .5, 620], [sec, 230]], .7); yield; for (const e of [-1, 1]) { put(to, shape(x.slice(), [[0, 0], [sec * (e < 0 ? .42 : .58), 1], [sec, 0]]), { at, pan: way * e * .7, gain, round: true }); yield; } }
// a small bird in one of the trees
function bird(r) { const x = blank(.5), f = between(r, 3100, 4300), n = 2 + Math.floor(r() * 3); for (let k = 0; k < n; k++) thud(x, f * between(r, 1.1, 1.35), f, .016, .5, .02 + k * between(r, .09, .12)); return fade(x, .004, .05); }
export function* street(r) { const sec = 14, to = both(sec); yield* bed(to, r, sec, 190, .5, .8); yield* bed(to, r, sec, 520, .6, .16); for (const at of [1, 5.5, 10.5]) yield* car(to, r, at + r(), between(r, .5, .9)); for (let i = 0; i < 7; i++) put(to, bird(r), { at: r() * sec, pan: between(r, -.9, .9), gain: between(r, .10, .22), round: true }); return to; }
export function* night(r) { const sec = 14, to = both(sec); yield* bed(to, r, sec, 120, .5, 1); yield* bed(to, r, sec, 340, .8, .28); for (const at of [2, 9]) yield* car(to, r, at + r(), .3); return to; }
// each wave comes in, breaks and hisses back down the sand
export function* surf(r) {
  const sec = 16, to = both(sec); yield* bed(to, r, sec, 260, .5, .35); for (const at of [0, 5.6, 10.4]) { const s = between(r, 4.8, 5.8), up = between(r, 1.2, 1.7), k = between(r, .7, 1); for (const e of [-1, 1]) {
    const x = filter(noise(s, r), 'band', [[0, 280], [up, 780], [s, 380]], .5); yield; put(to, shape(x, [[0, 0], [up * .6, .3], [up, 1], [up + .7, .6], [s, 0]]), { at: at + e * .15, pan: e * .55, gain: k, round: true }); yield;
    const y = filter(noise(s, r), 'band', [[0, 2200], [s, 3600]], .6); yield; put(to, shape(y, [[0, 0], [up, .2], [up + .8, .45], [s, 0]]), { at: at + .4 + e * .15, pan: e * .7, gain: k * .5, round: true }); yield; } } return to;
}
export function scuff(r) { const s = between(r, .09, .16), f = between(r, 1300, 2000); return [fade(shape(filter(noise(s, r), 'band', [[0, f], [s, f * .5]], .8), [[0, 0], [s * .25, 1], [s, 0]]), .004, .02)]; }
