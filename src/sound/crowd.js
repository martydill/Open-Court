// The people in the stands. One voice is made as a throat makes it: a string of sharp pulses, never quite even, shaped by the mouth into vowels. A few dozen of them, laid over each other hundreds of times with small differences, are the people near by.
// Thousands further off have no pitch at all any more: what is left of them is noise in the shape of the vowel they shout. That is wall(), and most of what one hears of an arena. Without it, or with voices that hold a note, a crowd sounds like car horns; test/sound/sounds.test.js measures that.
// What takes long is written as a generator that stops every few voices, so that it can be done in the gaps between frames. See bank.js.
import { TAU, clamp } from '../math.js';
import { Filter, RATE, along, between, blank, decay, fade, filter, lay, loudness, noise, pick, put, shape } from './wave.js';
// where the mouth puts its three strongest bands, for a man who raises his voice
const MOUTH = { a: [820, 1280, 2600], o: [600, 960, 2500], u: [420, 900, 2300], i: [340, 2250, 2950], e: [620, 1750, 2550], n: [300, 1250, 2250], x: [560, 1450, 2500] }, WIDTH = [130, 170, 260], STRONG = [1, .75, .45];
// somebody: how high his voice is, and how short his throat
export const person = r => { const w = r() < .42; return { f: (w ? 205 : 118) * Math.pow(2, (r() - .5) * .75), size: w ? between(r, 1.10, 1.22) : between(r, .94, 1.06) }; };
// One voice. pitch: points [seconds, times his own], loud: points, mouth: [seconds, vowel] in order, air: how much breath is in it, hoarse: how rough, hiss: consonants as [from, to, hertz, gain]
export function voice(r, who, { sec, pitch, loud, mouth, air = .1, hoarse = .2, hiss = [] }) {
  const x = blank(sec), n = x.length, breath = noise(sec, r), F = [0, 1, 2].map(() => new Filter('band', 500, 5)), at = [0, 1, 2].map(k => mouth.map(([t, v]) => [t, MOUTH[v][k] * who.size])), trem = between(r, 4.5, 6.5), ph = r() * TAU; let p = r(), w = 0, dp = 0, g = 0, dg = 0, low = 0, off = 1, hard = 1, odd = false;
  for (let i = 0; i < n; i++) {
    if (i % 64 === 0) { const t = i / RATE; w += (r() - .5) * (.02 + .07 * hoarse) - w * .08; dp = who.f * along(pitch, t) * (1 + w + .012 * Math.sin(t * trem * TAU + ph)) / RATE; const to = along(loud, t); dg = (to - g) / 64; for (let k = 0; k < 3; k++) { const f = along(at[k], t); F[k].tune(f, f / WIDTH[k]); } }
    g += dg; p += dp * off; if (p >= 1) { p -= 1; odd = !odd; off = 1 + (r() - .5) * hoarse * .22; hard = 1 - hoarse * (r() * .7 + (odd ? .5 : 0)); } // no two pulses are alike, and in a rough voice every other one is weak
    // the folds open slowly and slap shut, which is where the high notes come from
    const s = (p < .42 ? .45 * Math.sin(p / .42 * Math.PI) : p < .56 ? -Math.sin((p - .42) / .28 * Math.PI) : 0) * hard + breath[i] * air * (p < .56 ? 1.6 : .7); low += (s - low) * .8; x[i] = (F[0].next(low) * STRONG[0] + F[1].next(low) * STRONG[1] * 1.7 + F[2].next(low) * STRONG[2] * 2.6) * g;
  }
  for (const [a, b, f, gain] of hiss) { const y = filter(noise(b - a, r), 'band', f, .7); lay(x, shape(y, [[0, 0], [Math.min(.02, (b - a) * .3), 1], [(b - a) * .7, .8], [b - a, 0]]), { at: a, gain: gain * .35 }); } return fade(x, .004, .03);
}
// --------------------------------------------------------------- what they shout
// nobody holds a note: every one of them slides up into it and falls off again
const SHOUTS = {
  yeah: r => { const s = between(r, .5, 1.1), h = between(r, 1.5, 2.4); return { sec: s, pitch: [[0, h * .7], [s * .2, h], [s * .5, h * .88], [s, h * .5]], loud: [[0, 0], [.05, 1], [s * .5, .7], [s, 0]], mouth: [[0, 'i'], [.09, 'e'], [s * .45, 'a'], [s, 'a']], hoarse: between(r, .3, .8), air: .16 }; },
  woo: r => { const s = between(r, .5, 1.1), h = between(r, 1.6, 2.5); return { sec: s, pitch: [[0, h * .62], [s * .35, h], [s * .6, h * .92], [s, h * .5]], loud: [[0, 0], [.08, 1], [s * .6, .7], [s, 0]], mouth: [[0, 'u'], [s * .4, 'o'], [s, 'u']], hoarse: between(r, .2, .5), air: .2 }; },
  aah: r => { const s = between(r, .6, 1.5), h = between(r, 1.6, 2.6); return { sec: s, pitch: [[0, h * .8], [s * .15, h], [s * .5, h * .9], [s, h * .6]], loud: [[0, 0], [.07, 1], [s * .6, .75], [s, 0]], mouth: [[0, 'x'], [.1, 'a'], [s, 'a']], hoarse: between(r, .4, .9), air: .24 }; },
  hey: r => { const s = between(r, .24, .38), h = between(r, 1.4, 2); return { sec: s, pitch: [[0, h * .95], [s * .3, h * 1.08], [s, h * .65]], loud: [[0, 0], [.04, .3], [.07, 1], [s * .6, .7], [s, 0]], mouth: [[0, 'e'], [s * .6, 'e'], [s, 'i']], hoarse: between(r, .25, .6), air: .16, hiss: [[0, .06, 1700, .35]] }; },
  aww: r => { const s = between(r, .8, 1.4), h = between(r, 1.05, 1.7); return { sec: s, pitch: [[0, h], [s * .2, h * 1.08], [s, h * .52]], loud: [[0, 0], [.09, 1], [s * .5, .7], [s, 0]], mouth: [[0, 'a'], [s * .5, 'o'], [s, 'o']], hoarse: between(r, .15, .5), air: .2 }; },
  ooh: r => { const s = between(r, .5, 1), h = between(r, 1.1, 1.8); return { sec: s, pitch: [[0, h * .75], [s * .35, h * 1.15], [s, h * .6]], loud: [[0, 0], [.10, 1], [s * .5, .75], [s, 0]], mouth: [[0, 'u'], [s * .4, 'o'], [s, 'u']], hoarse: between(r, .1, .4), air: .2 }; },
  boo: r => { const s = between(r, 1, 2), h = between(r, .8, 1.4); return { sec: s, pitch: [[0, h * 1.12], [.2, h], [s, h * .7]], loud: [[0, 0], [.04, .5], [.12, 1], [s * .7, .8], [s, 0]], mouth: [[0, 'n'], [.06, 'u'], [s, 'u']], hoarse: between(r, .2, .6), air: .18 }; }
};
const shout = (r, k) => voice(r, person(r), SHOUTS[k](r));
// between two fingers
function fingers(r) { const s = between(r, .35, .8), x = blank(s), f = between(r, 1700, 2300), up = between(r, 1.15, 1.6), two = r() < .6; let p = 0; const air = noise(s, r); for (let i = 0; i < x.length; i++) { const u = i / x.length; p += TAU * f * (two ? 1 + (up - 1) * (u < .45 ? Math.sin(u / .45 * Math.PI) * .5 : Math.min(1, (u - .45) / .2) * (1 - Math.max(0, u - .75))) : 1 + (up - 1) * Math.sin(u * Math.PI)) / RATE; x[i] = Math.sin(p) + air[i] * .12; } return shape(x, two ? [[0, 0], [.03, 1], [s * .4, .8], [s * .45, .1], [s * .5, 1], [s * .85, .9], [s, 0]] : [[0, 0], [.04, 1], [s * .8, .9], [s, 0]]); }
export function clap(r) { const x = filter(decay(noise(.05, r), between(r, .004, .009), .0008), 'band', between(r, 850, 2100), between(r, .8, 1.6)); lay(x, x.slice(), { at: between(r, .002, .006), gain: .5 }); return fade(x, .0003, .01); }
// --------------------------------------------------------------- many of them
// Everybody who is too far away to be told from his neighbor: noise in the shape of a vowel, which stirs in every part of it for itself. mouth and loud as for a voice; at: seconds in; low: how much of the voices' own pitch is left in it, as a hum
export function* wall(r, sec, mouth, loud, { round = false, at = 0, low = .3, top = .11, long = sec } = {}) {
  const to = [blank(long), blank(long)], parts = [...[0, 1, 2].flatMap(k => [.86, 1.16].map(d => [mouth.map(([t, v]) => [t, MOUTH[v][k] * 1.05 * d]), 2.2, STRONG[k]])), [[[0, 270]], 1.2, low], [[[0, 4300]], .9, top]];
  for (const x of to) for (const [f, q, a] of parts) {
    const y = noise(sec, r), F = new Filter('band', f[0][1], q), stir = []; if (round) for (let i = y.length - 4000; i < y.length; i++) F.next(y[i]); for (let t = 0; t < sec; t += between(r, .07, .2)) stir.push([t, between(r, .55, 1.45)]); stir.push([sec, stir[0][1]]);
    for (let i = 0; i < y.length; i++) { if (i % 64 === 0 && f.length > 1) F.tune(along(f, i / RATE)); y[i] = F.next(y[i]); } yield; lay(x, shape(shape(y, stir), loud), { at, gain: a * Math.sqrt(1000 / f[0][1]), round }); yield;
  } return to;
}
// lays the wall behind the voices that are there already. much: how loud it is, next to them, or than what
function* behind(to, back, much, than = loudness(to)) { const g = much * than / (loudness(back) || 1); yield; for (let c = 0; c < 2; c++) lay(to[c], back[c], { gain: g }); yield; return to; }
// n voices, each a little different
function* choir(r, n, kinds) { const l = []; for (let i = 0; i < n; i++) { l.push(shout(r, kinds[i % kinds.length])); if (i % 2) yield; } return l; }
// Lays them down again and again. when(): seconds in; the further off somebody sits, the softer he is
function* scatter(to, r, l, n, when, { slow = .82, fast = 1.22, round = false, gain = 1 } = {}) { for (let i = 0; i < n; i++) { const far = r(); put(to, l[i % l.length], { at: when(i), pan: between(r, -.95, .95), gain: gain * (1 - far * .75), rate: between(r, slow, fast), round }); if (i % 8 === 7) yield; } }
// n of them who sit near the microphones and stick out of the rest, each for a moment
function* near(to, r, l, n, when, round = false) { const all = loudness(to); for (let i = 0; i < n; i++) { const x = l[Math.floor(r() * l.length)]; put(to, x, { at: when(i), pan: between(r, -.9, .9), gain: all * between(r, .25, .75) / (loudness([x]) || 1), rate: between(r, .85, 1.25), round }); if (i % 4 === 3) yield; } }
// what the air and the roof take off the top
function* dull(chans, f) { for (const x of chans) { filter(x, 'low', f, .6); yield; filter(x, 'high', 120); yield; } return chans; }
const both = sec => [blank(sec), blank(sec)], close = (chans, a = .01, b = .3) => { for (const x of chans) fade(x, a, b); return chans; };
function* applause(to, r, sec, people, amount, round) { const l = Array.from({ length: 24 }, () => clap(r)); yield; for (let i = 0; i < people; i++) { const beat = between(r, .19, .30), pan = between(r, -.95, .95), g = between(r, .25, 1), n = Math.floor(sec / beat), first = r(); for (let k = 0; k < n; k++) { const t = (k + first + r() * .22) * beat, a = along(amount, t); if (r() < a) put(to, l[(i * 7 + k) % 24], { at: t, pan, gain: g * (.5 + .5 * a), round }); } if (i % 6 === 5) yield; } }
// A basket at home: a wall of voices that comes at once and takes its time to go. big: 0 for two points, 1 for a dunk
export function* cheer(r, i, big = 1) {
  const sec = big ? 4.4 : 2.8, to = both(sec), l = yield* choir(r, big ? 40 : 28, ['yeah', 'aah', 'aah', 'yeah', 'hey', 'aah', 'woo']); yield* scatter(to, r, l, big ? 260 : 120, () => .02 + (r() < .5 ? r() * .4 : Math.pow(r(), 1.4) * (sec - 1.4)));
  yield* behind(to, yield* wall(r, sec, [[0, 'x'], [.3, 'a'], [sec * .6, 'a'], [sec, 'x']], [[0, 0], [.1, .45], [.4, 1], [sec * .4, .85], [sec * .7, .4], [sec, 0]]), 1); yield* near(to, r, l, big ? 16 : 8, () => .1 + r() * (sec - 1.8));
  const claps = both(sec); yield* applause(claps, r, sec - .3, big ? 60 : 45, [[0, 0], [.4, .5], [1, 1], [sec - 1.2, .7], [sec - .3, .1]]); yield* behind(to, claps, big ? .5 : .6); for (let k = 0; k < (big ? 3 : 1); k++) put(to, fingers(r), { at: between(r, .4, sec - 1.4), pan: between(r, -.8, .8), gain: loudness(to) * between(r, .1, .25) }); yield;
  yield* dull(to, 6000); return close(to.map(x => shape(x, [[0, 1], [sec * .4, .9], [sec, .15]])), .004, .7);
}
export const yay = (r, i) => cheer(r, i, 0);
// what everybody lets out at the same moment. mouth: the vowel, for the wall
function* together(r, kind, { sec, n, copies, spread, top, mouth, much = .9 }) { const to = both(sec), l = yield* choir(r, n, [kind]); yield* scatter(to, r, l, copies, () => Math.pow(r(), 1.4) * spread); yield* behind(to, yield* wall(r, sec, mouth, [[0, 0], [.08, .5], [.24, 1], [sec * .45, .65], [sec * .8, .15], [sec, 0]], { top: .06 }), much); yield* near(to, r, l, 7, () => r() * spread * 1.6); yield* dull(to, top); return close(to, .005, .35); }
export const groan = r => together(r, 'aww', { sec: 2.1, n: 30, copies: 150, spread: .38, top: 3600, mouth: [[0, 'a'], [.5, 'o'], [1.3, 'u'], [2.1, 'u']] });
export const ooh = r => together(r, 'ooh', { sec: 1.7, n: 30, copies: 150, spread: .3, top: 4000, mouth: [[0, 'u'], [.4, 'o'], [1.2, 'u'], [1.7, 'u']] });
export function* boo(r) { const to = both(3.4), l = yield* choir(r, 30, ['boo']); yield* scatter(to, r, l, 150, () => Math.pow(r(), 1.3) * 1.3); yield* behind(to, yield* wall(r, 3.4, [[0, 'u'], [3.4, 'u']], [[0, 0], [.3, .7], [.8, 1], [1.8, .7], [3.4, 0]], { top: .05 }), .9); yield* near(to, r, l, 8, () => r() * 1.3); yield* dull(to, 2900); return close(to, .01, .6); }
// a few people near by who can be told from the rest: a handful of them shouting, clapping, or one who whistles. Never one voice alone, which nobody would take for a person
export function* fan(r, i) {
  const k = ['yeah', 'claps', 'hey', null, 'claps', 'aah', 'hey', 'claps'][i % 8], y = blank(k === 'claps' ? 1.9 : 1.7);
  if (k === 'claps') for (let n = 0; n < 4; n++) { const beat = between(r, .19, .28), l = [clap(r), clap(r), clap(r)], from = r() * .2, g = between(r, .3, 1); for (let t = from, j = 0; t < between(r, 1.1, 1.7); t += beat * between(r, .93, 1.07)) lay(y, l[j++ % 3], { at: t, gain: g * between(r, .7, 1) }); }
  else if (k) { for (let n = 0; n < 5; n++) { lay(y, shout(r, n < 3 ? k : pick(r, ['yeah', 'hey', 'aah'])), { at: r() * .3, gain: n ? between(r, .3, .8) : 1 }); yield; } } else lay(y, fingers(r)); yield;
  const back = filter(y.slice(), 'low', 1600); for (const at of [.031, .047, .083]) lay(y, back, { at, gain: .22 }); return [fade(filter(filter(y, 'low', 4800), 'high', 180), .002, .15)];
}
// --------------------------------------------------------------- without end: these go round, and what runs over the end goes on at the beginning
// People talking: no words, only their rhythm. Nobody stands out, because it comes round every few seconds. See fan() for those who do
function babble(r) {
  const sec = between(r, 1.6, 3), who = person(r), beat = between(r, .15, .24), pitch = [], loud = [], mouth = []; let t = 0; const top = between(r, 1, 1.35); while (t < sec - .1) { const on = r() < .84 ? between(r, .5, 1) : 0, d = beat * between(r, .7, 1.4); pitch.push([t, top * between(r, .85, 1.15) * (1 - .2 * t / sec)]); loud.push([t, on * .15], [t + d * .4, on], [t + d * .8, on * .4]); mouth.push([t, pick(r, ['n', 'x', 'i', 'u'])], [t + d * .45, pick(r, ['a', 'e', 'o', 'x', 'i'])]); t += d; } loud.push([sec, 0]); return voice(r, who, { sec, pitch, loud, mouth, hoarse: .1, air: .12 });
}
export function* murmur(r) {
  const sec = 9, to = both(sec), l = []; for (let i = 0; i < 34; i++) { l.push(babble(r)); yield; } yield* scatter(to, r, l, 420, () => r() * sec, { round: true, slow: .88, fast: 1.14 }); yield* behind(to, yield* wall(r, sec, [[0, 'x']], [[0, 1]], { round: true, low: .5, top: .05 }), .7); yield* near(to, r, l, 30, () => r() * sec, true); yield* seamless(to, 2600); return to;
}
// everybody on his feet
export function* roar(r) { const sec = 7, to = both(sec), l = yield* choir(r, 44, ['aah', 'yeah', 'aah', 'aah', 'hey', 'woo']); yield* scatter(to, r, l, 420, () => r() * sec, { round: true }); yield* behind(to, yield* wall(r, sec, [[0, 'a']], [[0, 1]], { round: true }), 1); yield* near(to, r, l, 26, () => r() * sec, true); const claps = both(sec); yield* applause(claps, r, sec, 60, [[0, 1]], true); yield* behind(to, claps, .4); for (let k = 0; k < 4; k++) put(to, fingers(r), { at: r() * sec, pan: between(r, -.9, .9), gain: loudness(to) * between(r, .06, .18), round: true }); yield* seamless(to, 5200); return to; }
export function* clapping(r) { const sec = 6, to = both(sec); yield* applause(to, r, sec, 90, [[0, 1]], true); yield* seamless(to, 5200); return to; }
// The low-pass for a sound that goes round: it runs through the end first, so that it is already swinging at the beginning
function* seamless(chans, f) { for (const x of chans) for (const [kind, h] of [['low', f], ['high', 110]]) { const F = new Filter(kind, h, .6), n = x.length; for (let i = n - RATE / 4 | 0; i < n; i++) F.next(x[i]); for (let i = 0; i < n; i++) x[i] = F.next(x[i]); yield; } }
// --------------------------------------------------------------- together, on the beat
// what the building shouts: syllables as [beats in, how, how loud], and claps, for a round of so many beats
const CHANTS = {
  defense: { bpm: 100, beats: 4, says: [[0, 'de', 1], [.72, 'fense', 1.15]], claps: [2, 3] },
  clapping: { bpm: 126, beats: 8, says: [[7, 'hey', 1]], claps: [0, 1, 2, 2.5, 3, 4, 4.5, 5, 5.5, 6, 7] },
  go: { bpm: 108, beats: 4, says: [[0, 'lets', .9], [1, 'go', 1]], claps: [2, 2.5, 3] }
};
const SAYS = {
  de: r => ({ sec: .36, pitch: [[0, 1.5], [.08, 1.7], [.36, 1.5]], loud: [[0, 0], [.02, .8], [.07, 1], [.27, .8], [.36, 0]], mouth: [[0, 'n'], [.05, 'i'], [.36, 'i']], hoarse: .45, air: .2, hiss: [[0, .02, 3200, .5]] }),
  fense: r => ({ sec: .62, pitch: [[0, 1.55], [.15, 1.6], [.45, 1.25]], loud: [[0, 0], [.07, 0], [.11, 1], [.27, .9], [.36, .45], [.44, 0], [.62, 0]], mouth: [[0, 'e'], [.27, 'e'], [.34, 'n'], [.62, 'n']], hoarse: .45, air: .2, hiss: [[0, .09, 3600, .30], [.41, .6, 6200, .55]] }),
  lets: r => ({ sec: .42, pitch: [[0, 1.5], [.1, 1.65], [.42, 1.5]], loud: [[0, 0], [.05, .5], [.09, 1], [.24, .8], [.29, 0], [.42, 0]], mouth: [[0, 'n'], [.07, 'e'], [.42, 'e']], hoarse: .45, air: .2, hiss: [[.29, .42, 6000, .5]] }),
  go: r => ({ sec: .55, pitch: [[0, 1.6], [.1, 1.75], [.55, 1.2]], loud: [[0, 0], [.02, .4], [.07, 1], [.36, .8], [.55, 0]], mouth: [[0, 'u'], [.08, 'o'], [.5, 'u']], hoarse: .45, air: .2, hiss: [[0, .02, 1500, .5]] }),
  hey: r => SHOUTS.hey(r)
};
function* chant(r, { bpm, beats, says, claps }) {
  const beat = 60 / bpm, sec = beats * beat, to = both(sec), late = () => clamp((r() + r() + r() - 1.5) * .11 + .03, -.04, .16); for (const [t, k, gain] of says) { const l = [], one = both(sec); for (let i = 0; i < 28; i++) { const who = person(r); who.f *= between(r, .72, 1.25); l.push(voice(r, who, SAYS[k](r))); if (i % 2) yield; } yield* scatter(one, r, l, 150, () => t * beat + late(), { round: true, slow: .87, fast: 1.17 }); const { sec: s, mouth, loud } = SAYS[k](r); yield* behind(one, yield* wall(r, s, mouth, loud, { round: true, at: t * beat + .03, long: sec, top: .08 }), .7); yield* behind(to, one, gain, 1); }
  const hits = Array.from({ length: 20 }, () => clap(r)), hands = both(sec); for (const t of claps) { for (let i = 0; i < 120; i++) put(hands, hits[i % 20], { at: t * beat + late() * .7, pan: between(r, -.95, .95), gain: between(r, .3, 1), round: true }); yield; } yield* behind(to, hands, .75, 1); yield* seamless(to, 4400); return to;
}
export const defense = r => chant(r, CHANTS.defense), rhythm = r => chant(r, CHANTS.clapping), letsGo = r => chant(r, CHANTS.go);
