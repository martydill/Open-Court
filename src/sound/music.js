// The organist and what the arena plays in timeouts, breaks and introductions. Every tune was made up for the game.
// A tune is written as steps of a sixteenth: a drum's line has a mark for each step, and a melody is a list of [step, note, steps long], with notes counted in half tones from the A below middle C.
import { TAU } from '../math.js';
import { Filter, RATE, blank, decay, fade, filter, lay, noise, put, ring, shape, sine, thud } from './wave.js';
const hertz = n => 220 * Math.pow(2, n / 12);
// --------------------------------------------------------------- instruments: how each plays a note of so many seconds
// a tone made of overtones, which stays clean however high it is. parts: [how many times the note, how strong]
function tone(sec, f, parts, wobble = 0) { const x = blank(sec), n = x.length; for (const [k, a] of parts) { if (k * f > RATE * .45) continue; const d = k * f / RATE, much = wobble * Math.min(1.6, k) / TAU; let p = k * .27; if (!much) for (let i = 0; i < n; i++) { p += d; x[i] += sine(p) * a; } else for (let i = 0; i < n; i++) { p += d; x[i] += sine(p + much * sine(i * 6.4 / RATE)) * a; } } return x; }
const saw = (n, top = 1) => Array.from({ length: n }, (_, i) => [i + 1, 1 / Math.pow(i + 1, top)]), DRAWBARS = [[.5, .7], [1, 1], [1.5, .3], [2, .5], [3, .16], [4, .2], [6, .05], [8, .06]];
const INSTRUMENTS = {
  // the horn of its loudspeaker turns, so it swells and leans all the time, and each key speaks with a knock and settles
  organ: (sec, n) => { const x = tone(sec + .05, hertz(n), DRAWBARS, .3); for (let i = 0; i < x.length; i++) x[i] *= 1 + .22 * sine(i * 6.4 / RATE + .25); ring(x, [[hertz(n + 19), .7, .05]], 1); return filter(shape(x, [[0, 0], [.008, 1], [.12, .7], [sec - .03, .5], [sec + .05, 0]]), 'low', 2600, .6); },
  bass: (sec, n) => filter(shape(tone(sec, hertz(n - 24), saw(14)), [[0, 0], [.006, 1], [Math.min(sec * .6, .3), .65], [sec, 0]]), 'low', [[0, 1300], [.12, 420], [2, 300]], 1.2),
  // four players who don't start or tune quite alike, and let go of the note at once: a chord that is held sounds like cars
  brass: (sec, n) => { const x = blank(sec); for (const [d, at] of [[.993, 0], [.998, .009], [1.003, .004], [1.009, .013]]) lay(x, tone(sec, hertz(n) * d, saw(18, 1.15), .05), { at }); return filter(shape(x, [[0, 0], [.02, 1], [.09, .55], [Math.max(.1, sec * .6), .25], [sec, 0]]), 'low', [[0, 500], [.03, 2600], [.12, 1300], [.5, 800], [2, 700]], .7); },
  bell: (sec, n) => { const x = blank(sec + .3), f = hertz(n + 12); ring(x, [[f, 1, .22], [f * 2.76, .3, .08], [f * 5.4, .12, .03]]); return fade(x, .001, .1); },
  strings: (sec, n) => { const x = tone(sec, hertz(n), saw(12, 1.1), .12); lay(x, tone(sec, hertz(n) * 1.006, saw(12, 1.1))); return filter(shape(x, [[0, 0], [Math.min(.35, sec * .3), 1], [sec * .8, .9], [sec, 0]]), 'low', 1900); }
};
const DRUMS = {
  kick: () => { const x = blank(.36); thud(x, 170, 46, .085, 1.1); ring(x, [[2400, .25, .002]]); return fade(x, .0005, .05); },
  snare: r => { const x = shape(filter(noise(.24, r), 'high', 900), [[0, 1], [.03, .55], [.1, .22], [.24, 0]]); ring(x, [[186, .9, .04], [331, .5, .025]]); return fade(x, .0005, .02); },
  hands: r => { const x = blank(.26); for (const t of [0, .011, .023, .031]) lay(x, decay(noise(.2, r), t > .03 ? .045 : .004), { at: t }); return fade(filter(x, 'band', 1350, .9), .0005, .03); },
  hat: r => fade(decay(filter(noise(.07, r), 'high', 7600), .014), .0005, .01),
  open: r => fade(decay(filter(noise(.3, r), 'high', 7000), .085), .0005, .04),
  boom: () => { const x = blank(1.1); thud(x, 130, 38, .3, 1.2); ring(x, [[92, .4, .12]]); return fade(x, .001, .2); },
  tom: () => { const x = blank(.4); thud(x, 210, 95, .09, 1); return fade(x, .0005, .05); },
  crash: r => { const x = decay(filter(noise(1.8, r), 'high', 4200), .5); ring(x, [[3170, .2, .4], [4630, .2, .3], [5880, .15, .3]]); return fade(x, .001, .3); }
};
// Plays a tune through. Its last notes ring on over its beginning, so it can go round for as long as a timeout takes
export function* play(r, { bpm, bars, drums = {}, parts = [], round = true }) {
  const step = 15 / bpm, sec = bars * 16 * step, to = [blank(sec), blank(sec)], swing = i => i * step + (i % 2 ? step * .08 : 0);
  for (const k in drums) { const { line, gain = 1, pan = 0 } = drums[k], hit = DRUMS[k](r); for (let i = 0; i < bars * 16; i++) { const c = line.replaceAll(' ', '')[i % line.replaceAll(' ', '').length]; if (c !== '.') put(to, hit, { at: swing(i), pan, gain: gain * (c === 'x' ? .55 : 1), round }); } yield; }
  for (const { on, notes, gain = 1, pan = 0, every = 0 } of parts) { const made = new Map(); for (const [at, n, len] of notes) for (const pitch of [].concat(n)) { const id = pitch + '/' + len; if (!made.has(id)) { made.set(id, INSTRUMENTS[on](len * step * .94, pitch)); yield; } for (let a = at; a < bars * 16; a += every || Infinity) put(to, made.get(id), { at: swing(a), pan, gain, round }); } }
  yield; return to;
}
const seq = (start, len, l) => l.map((n, i) => n == null ? null : [start + i * len, n, len]).filter(Boolean);
// --------------------------------------------------------------- the tunes
const TRACKS = [
  // slow and heavy, in A minor
  { bpm: 94, bars: 8, drums: { kick: { line: 'X..x ..X. ..X. .... X..x ..X. X.X. ....', gain: .85 }, snare: { line: '.... X... .... X... .... X... .... X..x', gain: .55 }, hands: { line: '.... X... .... X...', gain: .5 }, hat: { line: 'X.x. X.xx X.x. X.x.', gain: .22, pan: .3 }, open: { line: '.... .... .... ..X.', gain: .2, pan: .3 } },
    parts: [{ on: 'bass', gain: .4, every: 64, notes: [[0, 0, 3], [3, 0, 2], [7, 3, 2], [10, 5, 3], [14, 3, 2], [16, 0, 3], [19, 0, 2], [23, -2, 2], [26, -4, 3], [30, -2, 2], [32, -4, 3], [35, -4, 2], [39, 0, 2], [42, 3, 3], [46, 0, 2], [48, -2, 3], [51, -2, 2], [55, 2, 2], [58, 5, 3], [62, 7, 2]] }, { on: 'brass', gain: .16, pan: -.25, every: 64, notes: [[6, [0, 3, 7], 2], [22, [0, 3, 7], 2], [38, [-4, 0, 3], 2], [54, [-2, 2, 5], 2], [60, [-2, 2, 5], 3]] }, { on: 'bell', gain: .22, pan: .35, notes: [...seq(64, 2, [12, null, 15, 12, 19, null, 17, 15]), ...seq(80, 2, [12, null, 10, 12, 15, null, 12, 10]), ...seq(96, 2, [8, null, 12, 15, 20, null, 19, 15]), ...seq(112, 2, [14, null, 17, 14, 22, 19, 17, 14])] }] },
  // quick, for getting people on their feet, in E minor
  { bpm: 126, bars: 8, drums: { kick: { line: 'X... X... X... X...', gain: .8 }, hands: { line: '.... X... .... X...', gain: .7 }, open: { line: '..X. ..X. ..X. ..X.', gain: .24, pan: .25 }, hat: { line: 'x.xx x.xx x.xx x.xx', gain: .16, pan: -.3 }, crash: { line: 'X' + '.'.repeat(63), gain: .16 } },
    parts: [{ on: 'bass', gain: .36, every: 64, notes: [...seq(0, 2, [-5, 7, -5, 7, -5, 7, -5, -2]), ...seq(16, 2, [-9, 3, -9, 3, -9, 3, -9, -7]), ...seq(32, 2, [-2, 10, -2, 10, -2, 10, -2, 0]), ...seq(48, 2, [-7, 5, -7, 5, -7, 5, -7, -6])] }, { on: 'brass', gain: .2, pan: .2, every: 64, notes: [[0, [7, 10, 14], 3], [6, [7, 10, 14], 2], [12, [10, 14, 17], 3], [16, [7, 10, 15], 3], [22, [7, 10, 15], 2], [32, [5, 10, 14], 3], [38, [5, 10, 14], 2], [44, [7, 10, 14], 3], [48, [5, 9, 12], 3], [54, [6, 9, 12], 6]] }, { on: 'organ', gain: .1, pan: -.3, notes: [...seq(64, 3, [19, 22, 19, 17, 19]), ...seq(80, 3, [19, 22, 24, 22, 19]), ...seq(96, 3, [17, 19, 22, 19, 17]), ...seq(112, 2, [17, 14, 12, 14, 17, 18, 19, 21])] }] },
  // the organist with a band behind him, in G
  { bpm: 110, bars: 8, drums: { kick: { line: 'X.x. .... X..X .... X.x. ..X. X... ....', gain: .8 }, snare: { line: '.... X..x .x.. X... .... X..x .x.. X.x.', gain: .5 }, hat: { line: 'X.X. X.X. X.X. X.XX', gain: .2, pan: .3 }, tom: { line: '.'.repeat(60) + 'X.xX', gain: .5, pan: -.3 } },
    parts: [{ on: 'bass', gain: .4, every: 64, notes: [...[0, 16].flatMap(b => [[b, -2, 2], [b + 3, -2, 1], [b + 6, 2, 2], [b + 8, 3, 2], [b + 11, 4, 1], [b + 12, 5, 3]]), [32, 3, 2], [35, 3, 1], [38, 7, 2], [40, 8, 2], [44, 10, 3], [48, -2, 2], [51, -2, 1], [54, 2, 2], [56, 5, 2], [60, 3, 3]] }, { on: 'organ', gain: .13, pan: -.2, every: 64, notes: [[2, [10, 14, 17], 1], [4, [10, 14, 17], 2], [10, [10, 14, 19], 1], [12, [10, 14, 20], 3], [18, [10, 14, 17], 1], [20, [10, 14, 17], 2], [26, [10, 14, 19], 1], [28, [10, 14, 20], 3], [34, [10, 15, 19], 1], [36, [10, 15, 19], 2], [42, [12, 15, 19], 1], [44, [12, 15, 20], 3], [50, [10, 14, 17], 1], [52, [10, 14, 17], 2], [56, [9, 12, 17], 2], [60, [9, 12, 15], 3]] }, { on: 'organ', gain: .16, pan: .15, notes: [[64, 22, 3], [67, 24, 1], [68, 26, 4], [74, 24, 2], [76, 22, 3], [80, 22, 3], [83, 24, 1], [84, 26, 2], [86, 29, 6], [96, 27, 3], [99, 26, 1], [100, 24, 4], [106, 22, 2], [108, 20, 3], [112, 22, 6], [120, 17, 2], [122, 20, 2], [124, 22, 4]] }] }
];
export const track = (r, i) => play(r, TRACKS[i % TRACKS.length]);
export const TUNES = TRACKS.length;
// dark and slow while the lights are out, in D minor
export const anthem = r => play(r, { bpm: 80, bars: 4, drums: { boom: { line: 'X... .... ..X. .... X... .... X..X ..X.', gain: 1.1 }, hands: { line: '.... .... X... ....', gain: .8 }, tom: { line: '.'.repeat(56) + 'X.X.XXXX', gain: .5, pan: -.2 }, hat: { line: '..x. ..x. ..x. .xx.', gain: .2, pan: .3 }, crash: { line: 'X' + '.'.repeat(63), gain: .22 } }, parts: [{ on: 'strings', gain: .17, pan: -.2, notes: [[0, [-7, 0, 5, 8], 16], [16, [-11, 1, 5, 8], 16], [32, [-9, 0, 3, 8], 16], [48, [-12, 0, 4, 7], 16]] }, { on: 'bass', gain: .36, notes: [[0, 5, 14], [16, 1, 14], [32, 8, 14], [48, 0, 8], [56, 0, 4], [60, 4, 4]] }, { on: 'brass', gain: .16, pan: .2, notes: [[0, 17, 6], [6, 20, 2], [8, 24, 8], [16, 25, 6], [22, 24, 2], [24, 20, 8], [32, 20, 6], [38, 22, 2], [40, 24, 8], [48, 24, 4], [52, 22, 4], [56, 19, 8]] }] });
// the home team has won, in F
export const victory = r => play(r, { bpm: 118, bars: 8, drums: { kick: { line: 'X... X... X... X.X.', gain: .8 }, snare: { line: '.... X... .... X... .... X... .... X.xx', gain: .5 }, hands: { line: '.... X...', gain: .5 }, hat: { line: 'X.x. X.x.', gain: .2, pan: .3 }, crash: { line: 'X' + '.'.repeat(63), gain: .2 } }, parts: [{ on: 'bass', gain: .36, every: 64, notes: [...seq(0, 2, [-4, -4, 8, -4, -4, -4, 8, -4]), ...seq(16, 2, [1, 1, 13, 1, 1, 1, 13, 1]), ...seq(32, 2, [-7, -7, 5, -7, -7, -7, 5, -7]), ...seq(48, 2, [3, 3, 15, 3, 3, 3, 5, 7])] }, { on: 'brass', gain: .17, pan: -.15, every: 64, notes: [[0, [8, 12, 15], 6], [6, [8, 12, 15], 6], [16, [8, 13, 17], 6], [22, [8, 13, 17], 6], [32, [8, 12, 17], 6], [38, [8, 12, 17], 6], [48, [7, 10, 15], 6], [54, [7, 10, 15], 8]] }, { on: 'organ', gain: .14, pan: .2, notes: [[0, 20, 4], [4, 24, 4], [8, 27, 6], [16, 29, 4], [20, 27, 4], [24, 25, 6], [32, 24, 4], [36, 27, 4], [40, 24, 6], [48, 22, 4], [52, 24, 4], [56, 27, 8], [64, 27, 4], [68, 29, 4], [72, 32, 6], [80, 32, 4], [84, 29, 4], [88, 25, 6], [96, 27, 4], [100, 24, 4], [104, 20, 6], [112, 22, 6], [120, 19, 8]] }] });
// The organist alone, for a moment: what he plays while the home team has the ball and at the end of a quarter
const RIFFS = [
  { bpm: 132, bars: 1, l: [[0, 8, 2], [2, 12, 2], [4, 15, 2], [6, 20, 4], [10, 15, 2], [12, 20, 4]] },
  { bpm: 120, bars: 2, l: [[0, 7, 2], [2, 7, 1], [3, 10, 3], [6, 12, 2], [8, 14, 3], [11, 12, 1], [12, 10, 4], [16, 7, 2], [18, 10, 2], [20, 12, 2], [22, 13, 2], [24, 14, 6]] },
  { bpm: 144, bars: 2, l: [[0, 3, 2], [2, 7, 2], [4, 10, 2], [6, 7, 2], [8, 4, 2], [10, 8, 2], [12, 11, 2], [14, 8, 2], [16, 5, 2], [18, 9, 2], [20, 12, 2], [22, 9, 2], [24, [6, 10, 13, 18], 6]] },
  { bpm: 104, bars: 1, l: [[0, [5, 9, 12], 2], [3, [5, 9, 12], 1], [4, [7, 10, 14], 2], [7, [7, 10, 14], 1], [8, [8, 12, 17], 6]] },
  { bpm: 126, bars: 2, l: [[0, 17, 3], [3, 15, 3], [6, 12, 2], [8, 10, 3], [11, 12, 3], [14, 5, 2], [16, 8, 3], [19, 10, 3], [22, 12, 2], [24, [5, 8, 12], 6]] },
  { bpm: 116, bars: 2, l: [[0, [2, 9], 2], [4, [2, 9], 2], [8, [4, 11], 2], [12, [4, 11], 2], [16, [6, 13], 1], [18, [6, 13], 1], [20, [8, 14], 1], [22, [8, 14], 1], [24, [9, 13, 18], 6]] }
];
export const RIFF_COUNT = RIFFS.length;
export function* riff(r, i) { const { bpm, bars, l } = RIFFS[i % RIFFS.length], to = yield* play(r, { bpm, bars: bars + 1, round: false, parts: [{ on: 'organ', gain: .3, notes: l }, { on: 'organ', gain: .12, notes: l.map(([t, n, d]) => [t, [].concat(n)[0] - 12, d]) }] }), sec = bars * 240 / bpm + .1; return to.map(x => fade(x.slice(0, Math.round(sec * RATE)), .002, .05)); }
// --------------------------------------------------------------- the building
// How the arena answers, or the bare walls of the gym: the first echoes, then what dies away, the high notes first
export function echo(r, { sec, late, bright, first }) {
  return [0, 1].map(() => { const x = blank(sec), y = noise(sec, r), F = new Filter('low', bright, .6), n = x.length, from = late * RATE; for (let i = 0; i < n; i++) { if (i % 256 === 0) F.tune(bright * (1 - .8 * i / n) + 250); x[i] = i < from ? (F.next(0), 0) : F.next(y[i]) * Math.pow(10, -3 * (i - from) / (n - from)) * Math.min(1, (i - from) / 300) * .5; } for (let k = 0; k < first; k++) { const at = late * RATE * (.25 + k / first * 1.3) * (1 + (r() - .5) * .3) | 0; if (at < n) x[at] += (r() < .5 ? -1 : 1) * (1 - k / first * .7) * 1.6; } return fade(x, .0003, .05); });
}
