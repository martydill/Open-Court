// The organist, what the arena plays in timeouts, breaks and introductions, and the beats on the menu. Every tune was made up for the game.
// A tune is written as steps of a sixteenth: a drum's line has a mark for each step, and a melody is a list of [step, note, steps long], with notes counted in half tones from the A below middle C.
import { TAU } from '../math.js';
import { Filter, RATE, blank, decay, fade, filter, lay, noise, put, ring, shape, sine, thud } from './wave.js';
const hertz = n => 220 * Math.pow(2, n / 12);
// --------------------------------------------------------------- instruments: how each plays a note of so many seconds
// a tone made of overtones, which stays clean however high it is. parts: [how many times the note, how strong]
function tone(sec, f, parts, wobble = 0) { const x = blank(sec), n = x.length; for (const [k, a] of parts) { if (k * f > RATE * .45) continue; const d = k * f / RATE, much = wobble * Math.min(1.6, k) / TAU; let p = k * .27; if (!much) for (let i = 0; i < n; i++) { p += d; x[i] += sine(p) * a; } else for (let i = 0; i < n; i++) { p += d; x[i] += sine(p + much * sine(i * 6.4 / RATE)) * a; } } return x; }
const saw = (n, top = 1) => Array.from({ length: n }, (_, i) => [i + 1, 1 / Math.pow(i + 1, top)]), DRAWBARS = [[.5, .55], [1, 1], [1.5, .45], [2, .7], [3, .32], [4, .38], [5, .12], [6, .14], [8, .16]];
const INSTRUMENTS = {
  organ: (sec, n) => { const x = tone(sec + .05, hertz(n), DRAWBARS, .16); ring(x, [[2100, .5, .003]], 1); return shape(x, [[0, 0], [.006, 1], [sec - .02, .92], [sec + .05, 0]]); },
  bass: (sec, n) => filter(shape(tone(sec, hertz(n - 24), saw(14)), [[0, 0], [.006, 1], [Math.min(sec * .6, .3), .65], [sec, 0]]), 'low', [[0, 1300], [.12, 420], [2, 300]], 1.2),
  brass: (sec, n) => { const x = tone(sec, hertz(n) * .997, saw(20)); lay(x, tone(sec, hertz(n) * 1.004, saw(20))); return filter(shape(x, [[0, 0], [.03, 1], [sec * .7, .8], [sec, 0]]), 'low', [[0, 700], [.05, 3400], [.3, 2000], [2, 1500]], .9); },
  // rounder than the bass, with just enough above the note for small speakers
  sub: (sec, n) => shape(tone(sec, hertz(n - 24), [[1, 1], [2, .4], [3, .2], [4, .08]]), [[0, 0], [.008, 1], [sec * .75, .8], [sec, 0]]),
  // the long bass of a drum machine: it drops onto its note, and is driven hard enough to be heard on small speakers
  eight: (sec, n) => { const x = blank(sec), f = hertz(n - 24); let p = 0; for (let i = 0; i < x.length; i++) { const t = i / RATE; p += f * (1 + 1.6 * Math.exp(-t / .018)) / RATE; x[i] = Math.tanh(2.6 * sine(p) * Math.exp(-t / .9)) * .8; } return filter(fade(x, .002, Math.min(.05, sec / 3)), 'low', 1400); },
  // two square waves a little apart, short and dark
  synth: (sec, n) => { const odd = [1, 3, 5, 7, 9].map(k => [k, 1 / k]), x = tone(sec, hertz(n) * .996, odd); lay(x, tone(sec, hertz(n) * 1.004, odd)); return filter(shape(x, [[0, 0], [.004, 1], [sec * .6, .35], [sec, 0]]), 'low', [[0, 2600], [.15, 700], [2, 500]], 1.4); },
  bell: (sec, n) => { const x = blank(sec + .3), f = hertz(n + 12); ring(x, [[f, 1, .22], [f * 2.76, .3, .08], [f * 5.4, .12, .03]]); return fade(x, .001, .1); },
  strings: (sec, n) => { const x = tone(sec, hertz(n), saw(12, 1.1), .12); lay(x, tone(sec, hertz(n) * 1.006, saw(12, 1.1))); return filter(shape(x, [[0, 0], [Math.min(.35, sec * .3), 1], [sec * .8, .9], [sec, 0]]), 'low', 1900); }
};
// a few men who shout one short word: f: how high, mouth: what the vowel lets through, [hertz, how strong]
function voices(r, f, mouth) {
  const sec = .24, throat = blank(sec); for (let k = 0; k < 5; k++) { const own = f * (.93 + .14 * r()), late = r() * .012, n = throat.length; let p = r(); for (let i = Math.round(late * RATE); i < n; i++) { const t = i / RATE; p += own * (1.12 - .9 * t) / RATE; throat[i] += (p % 1 - .5) * .4; } }
  lay(throat, noise(sec, r), { gain: .12 }); const x = blank(sec); for (const [at, gain] of mouth) lay(x, filter(throat.slice(), 'band', at, 5), { gain }); return fade(shape(x, [[0, 0], [.012, 1], [.12, .8], [sec, 0]]), .001, .02);
}
const DRUMS = {
  kick: () => { const x = blank(.36); thud(x, 170, 46, .085, 1.1); ring(x, [[2400, .25, .002]]); return fade(x, .0005, .05); },
  snare: r => { const x = shape(filter(noise(.24, r), 'high', 900), [[0, 1], [.03, .55], [.1, .22], [.24, 0]]); ring(x, [[186, .9, .04], [331, .5, .025]]); return fade(x, .0005, .02); },
  hands: r => { const x = blank(.26); for (const t of [0, .011, .023, .031]) lay(x, decay(noise(.2, r), t > .03 ? .045 : .004), { at: t }); return fade(filter(x, 'band', 1350, .9), .0005, .03); },
  hat: r => fade(decay(filter(noise(.07, r), 'high', 7600), .014), .0005, .01),
  open: r => fade(decay(filter(noise(.3, r), 'high', 7000), .085), .0005, .04),
  boom: () => { const x = blank(1.1); thud(x, 130, 38, .3, 1.2); ring(x, [[92, .4, .12]]); return fade(x, .001, .2); },
  tom: () => { const x = blank(.4); thud(x, 210, 95, .09, 1); return fade(x, .0005, .05); },
  // a snare with more of the stick and the room in it
  crack: r => { const x = shape(filter(noise(.3, r), 'band', 2300, .45), [[0, 1.6], [.015, 1], [.09, .4], [.13, .1], [.3, 0]]); thud(x, 330, 175, .05, .9); for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * 1.8); return fade(x, .0005, .03); },
  snap: r => { const x = decay(filter(noise(.12, r), 'band', 2500, 2.2), .012); ring(x, [[2150, .5, .012]]); return fade(x, .0005, .02); },
  // a record pushed forward and pulled back under the needle
  scratch: r => { const sec = .17, x = noise(sec, r), n = x.length; let p = 0; for (let i = 0; i < n; i++) { const v = Math.abs(Math.sin(i / n * TAU)); p += (90 + 520 * v) / RATE; x[i] = (x[i] * .5 + (p % 1 - .5) * 1.3) * v; } const push = [[0, 500], [sec * .25, 2900], [sec * .5, 600], [sec * .75, 2300], [sec, 450]]; return fade(filter(x, 'band', push, 1.1), .002, .01); },
  // a shout cut out of a record, from a few men at once, and a deeper one that answers
  chop: r => voices(r, 175, [[620, 1], [1250, .7], [2500, .35]]),
  shout: r => voices(r, 118, [[480, 1], [900, .7], [2400, .25]]),
  // the crackle of an old record
  dust: r => { const x = filter(noise(5, r), 'band', 3000, .5); for (let i = 0; i < x.length; i++) x[i] *= .05; for (let i = 0; i < 45; i++) ring(x, [[1500 + 4500 * r(), .1 + .5 * r() ** 3, .0012]], 1, r() * 4.9); return fade(x, .3, .3); },
  crash: r => { const x = decay(filter(noise(1.8, r), 'high', 4200), .5); ring(x, [[3170, .2, .4], [4630, .2, .3], [5880, .15, .3]]); return fade(x, .001, .3); }
};
// Plays a tune through. Its last notes ring on over its beginning, so it can go round for as long as a timeout takes
// swing: how late every second sixteenth comes, as a share of one
export function* play(r, { bpm, bars, swing: late = .08, drums = {}, parts = [], round = true }) {
  const step = 15 / bpm, sec = bars * 16 * step, to = [blank(sec), blank(sec)], swing = i => i * step + (i % 2 ? step * late : 0);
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
// hip hop for the main menu: drums and bass first, with scratches, shouts and a bare synth on top, and no band. Softer than what the arena plays, because it goes on for as long as he looks around
const BEATS = [
  // boom bap: a hard kick and snare that lean back, a bass line, scratches and a chopped voice
  { bpm: 91, bars: 8, swing: .32, drums: { kick: { line: 'X..X .... ..X. .x.. X..X ...x ..XX ....', gain: 1.15 }, crack: { line: '.... X... .... X..x .... X... .x.. X...', gain: .8 }, hat: { line: 'X.X. X.Xx X.X. X.X. X.X. X.X. XxX. X.X.', gain: .54, pan: .25 }, open: { line: '.... .... .... ..X. .... .... .... ....', gain: .28, pan: .25 }, scratch: { line: '.'.repeat(56) + 'X..X X.X.', gain: .82, pan: -.35 }, chop: { line: '..X. .... .... .... ..X. ..X. .... ....', gain: 1.95, pan: .2 }, dust: { line: 'X' + '.'.repeat(31), gain: .52 } },
    parts: [{ on: 'sub', gain: .5, every: 32, notes: [[0, -2, 2], [3, -2, 3], [10, 1, 2], [13, 3, 2], [16, -2, 2], [19, -2, 3], [26, -4, 1], [27, -4, 2], [30, -5, 2]] }] },
  // trap: counted twice as fast as it feels, so that the hats can roll. A long 808, a clap on the third beat, and three notes of a dark synth
  { bpm: 142, bars: 16, swing: 0, drums: { kick: { line: 'X... .... .... ..X. ..X. .... .... .... X... ..X. .... ..X. .... X... .... ....', gain: 1 }, hands: { line: '.... .... X... ....', gain: 1.61 }, crack: { line: '.... .... X... .... .... .... X... .... .... .... X... .... .... .... X... ..xx', gain: .4 }, hat: { line: 'X.X. X.X. X.X. X.X. X.X. X.X. XXXX X.X. X.X. X.X. X.X. XXXX X.X. X.xx XxXx XXXX', gain: .47, pan: .2 }, open: { line: '.... .... .... .... .... ..X. .... ....', gain: .24, pan: -.25 }, chop: { line: '.'.repeat(52) + 'X... .... X...', gain: 1.95, pan: -.15 } },
    parts: [{ on: 'eight', gain: .62, every: 64, notes: [[0, -5, 12], [14, -5, 4], [18, -5, 12], [32, -2, 6], [38, -2, 8], [46, -4, 6], [53, -4, 10]] }, { on: 'synth', gain: .1, pan: .3, notes: [0, 64].flatMap(b => [[b + 128, 7, 3], [b + 134, 8, 3], [b + 140, 7, 3], [b + 150, 3, 4], [b + 160, 7, 3], [b + 166, 10, 3], [b + 172, 8, 3], [b + 182, 2, 4]]).filter(([t]) => t < 256) }] },
  // bounce: a busy kick, claps, snaps on the offbeats and shouts that answer each other from both sides
  { bpm: 98, bars: 8, swing: .16, drums: { kick: { line: 'X..X ..X. ..X. X... X..X ..X. X.X. .X..', gain: 1.1 }, hands: { line: '.... X... .... X... .... X... .... X.XX', gain: 1.52 }, crack: { line: '.... X... .... X...', gain: .4 }, snap: { line: '..X. ..X. ..X. ..X.', gain: .54, pan: -.35 }, hat: { line: 'XxXx XxXx XxXx XXXX', gain: .36, pan: .3 }, chop: { line: 'X... .... .... .... .... .... X.X. ....', gain: 1.95, pan: .4 }, shout: { line: '.... .... ..X. .... .... .... .... ..X.', gain: 2.40, pan: -.4 }, scratch: { line: '.'.repeat(120) + 'X.XX.X.X', gain: .77, pan: .1 }, tom: { line: '.'.repeat(60) + 'XX.X', gain: .4, pan: -.2 } },
    parts: [{ on: 'eight', gain: .5, every: 32, notes: [[0, 0, 3], [3, 0, 3], [6, 0, 4], [10, 3, 2], [12, 0, 4], [16, -2, 3], [19, -2, 3], [22, -2, 2], [24, 1, 2], [26, 0, 3], [29, -2, 3]] }] }
];
export const beat = (r, i) => play(r, BEATS[i % BEATS.length]);
export const BEAT_COUNT = BEATS.length;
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
