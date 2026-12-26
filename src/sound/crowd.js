// The people in the stands. One voice is made as a throat makes it: a buzz with a pitch, shaped by the mouth into vowels. A few dozen of them, laid over each other hundreds of times with small differences, are an arena.
// What takes long is written as a generator that stops every few voices, so that it can be done in the gaps between frames. See bank.js.
import { TAU, clamp } from '../math.js';
import { Filter, RATE, along, between, blank, decay, fade, filter, lay, noise, pick, put, shape, vary } from './wave.js';
// where the mouth puts its three strongest bands, for a man
const MOUTH = { a: [740, 1150, 2500], o: [560, 860, 2450], u: [330, 880, 2250], i: [290, 2250, 2950], e: [540, 1800, 2500], n: [260, 1250, 2250], x: [500, 1450, 2450] }, WIDTH = [95, 130, 190], STRONG = [1, .62, .34];
// somebody: how high his voice is, and how short his throat
export const person = r => { const w = r() < .42; return { f: (w ? 205 : 118) * Math.pow(2, (r() - .5) * .75), size: w ? between(r, 1.10, 1.22) : between(r, .94, 1.06) }; };
// One voice. pitch: points [seconds, times his own], loud: points, mouth: [seconds, vowel] in order, air: how much breath is in it, hoarse: how rough, hiss: consonants as [from, to, hertz, gain]
export function voice(r, who, { sec, pitch, loud, mouth, air = .08, hoarse = .15, hiss = [] }) {
  const x = blank(sec), n = x.length, breath = noise(sec, r), F = [0, 1, 2].map(k => new Filter('band', 500, 5)), at = [0, 1, 2].map(k => mouth.map(([t, v]) => [t, MOUTH[v][k] * who.size])), trem = between(r, 4.5, 6.5), ph = r() * TAU; let p = r(), w = 0, dp = 0, g = 0, dg = 0, low = 0;
  for (let i = 0; i < n; i++) {
    if (i % 64 === 0) { const t = i / RATE; w += (r() - .5) * .02 - w * .1; dp = who.f * along(pitch, t) * (1 + w + .012 * Math.sin(t * trem * TAU + ph)) / RATE; const to = along(loud, t) * (1 - hoarse * r()); dg = (to - g) / 64; for (let k = 0; k < 3; k++) { const f = along(at[k], t); F[k].tune(f, f / (WIDTH[k] * 1.5)); } }
    g += dg; p += dp; if (p >= 1) p -= 1; low += ((p < .62 ? p / .62 : (1 - p) / .38) * 2 - 1 - low) * .7; const s = low + breath[i] * air * 3; x[i] = (F[0].next(s) + F[1].next(s) * STRONG[1] * 1.6 + F[2].next(s) * STRONG[2] * 2.4) * g;
  }
  for (const [a, b, f, gain] of hiss) { const y = filter(noise(b - a, r), 'band', f, .7); lay(x, shape(y, [[0, 0], [Math.min(.02, (b - a) * .3), 1], [(b - a) * .7, .8], [b - a, 0]]), { at: a, gain }); } return fade(x, .004, .03);
}
// --------------------------------------------------------------- what they shout
const SHOUTS = {
  yeah: r => { const s = between(r, .7, 1.4), h = between(r, 1.8, 2.5); return { sec: s, pitch: [[0, h * .8], [s * .2, h], [s, h * .62]], loud: [[0, 0], [.05, 1], [s * .6, .8], [s, 0]], mouth: [[0, 'i'], [.09, 'e'], [s * .5, 'a'], [s, 'a']], hoarse: .3 }; },
  woo: r => { const s = between(r, .8, 1.7), h = between(r, 2, 3); return { sec: s, pitch: [[0, h * .7], [s * .3, h], [s * .75, h * .95], [s, h * .6]], loud: [[0, 0], [.08, 1], [s * .75, .9], [s, 0]], mouth: [[0, 'u'], [s, 'u']], hoarse: .1, air: .05 }; },
  aah: r => { const s = between(r, .9, 2), h = between(r, 1.9, 2.8); return { sec: s, pitch: [[0, h * .9], [s * .15, h], [s, h * .8]], loud: [[0, 0], [.07, 1], [s * .7, .8], [s, 0]], mouth: [[0, 'x'], [.1, 'a'], [s, 'a']], hoarse: .4, air: .14 }; },
  hey: r => { const s = between(r, .28, .42), h = between(r, 1.6, 2.2); return { sec: s, pitch: [[0, h], [s * .3, h * 1.1], [s, h * .75]], loud: [[0, 0], [.04, .3], [.07, 1], [s * .6, .7], [s, 0]], mouth: [[0, 'e'], [s * .6, 'e'], [s, 'i']], hoarse: .25, hiss: [[0, .06, 1700, .35]] }; },
  aww: r => { const s = between(r, .9, 1.6), h = between(r, 1.2, 1.7); return { sec: s, pitch: [[0, h], [s * .2, h * 1.08], [s, h * .58]], loud: [[0, 0], [.09, 1], [s * .5, .75], [s, 0]], mouth: [[0, 'a'], [s * .4, 'o'], [s, 'o']], hoarse: .15, air: .12 }; },
  ooh: r => { const s = between(r, .6, 1.1), h = between(r, 1.3, 1.9); return { sec: s, pitch: [[0, h * .8], [s * .35, h * 1.15], [s, h * .7]], loud: [[0, 0], [.10, 1], [s * .5, .8], [s, 0]], mouth: [[0, 'u'], [s * .4, 'o'], [s, 'u']], hoarse: .1, air: .1 }; },
  boo: r => { const s = between(r, 1.3, 2.4), h = between(r, .95, 1.4); return { sec: s, pitch: [[0, h * 1.05], [.2, h], [s, h * .82]], loud: [[0, 0], [.04, .5], [.12, 1], [s * .8, .85], [s, 0]], mouth: [[0, 'n'], [.06, 'u'], [s, 'u']], hoarse: .1, air: .05 }; }
};
const shout = (r, k) => voice(r, person(r), SHOUTS[k](r));
// between two fingers
function fingers(r) { const s = between(r, .35, .8), x = blank(s), f = between(r, 1700, 2300), up = between(r, 1.15, 1.6), two = r() < .6; let p = 0; const air = noise(s, r); for (let i = 0; i < x.length; i++) { const u = i / x.length; p += TAU * f * (two ? 1 + (up - 1) * (u < .45 ? Math.sin(u / .45 * Math.PI) * .5 : Math.min(1, (u - .45) / .2) * (1 - Math.max(0, u - .75))) : 1 + (up - 1) * Math.sin(u * Math.PI)) / RATE; x[i] = Math.sin(p) + air[i] * .12; } return shape(x, two ? [[0, 0], [.03, 1], [s * .4, .8], [s * .45, .1], [s * .5, 1], [s * .85, .9], [s, 0]] : [[0, 0], [.04, 1], [s * .8, .9], [s, 0]]); }
export function clap(r) { const x = filter(decay(noise(.05, r), between(r, .004, .009), .0008), 'band', between(r, 850, 2100), between(r, .8, 1.6)); lay(x, x.slice(), { at: between(r, .002, .006), gain: .5 }); return fade(x, .0003, .01); }
// --------------------------------------------------------------- many of them
// n voices, each a little different
function* choir(r, n, kinds) { const l = []; for (let i = 0; i < n; i++) { l.push(shout(r, kinds[i % kinds.length])); if (i % 2) yield; } return l; }
// Lays them down again and again. when(): seconds in; the further off somebody sits, the softer he is
function* scatter(to, r, l, n, when, { slow = .9, fast = 1.12, round = false, gain = 1 } = {}) { for (let i = 0; i < n; i++) { const far = r(); put(to, l[i % l.length], { at: when(i), pan: between(r, -.95, .95), gain: gain * (1 - far * .75), rate: between(r, slow, fast), round }); if (i % 8 === 7) yield; } }
// what the air and the roof take off the top
function* dull(chans, f) { for (const x of chans) { filter(x, 'low', f, .6); yield; filter(x, 'high', 120); yield; } return chans; }
const both = sec => [blank(sec), blank(sec)], close = (chans, a = .01, b = .3) => { for (const x of chans) fade(x, a, b); return chans; };
function* applause(to, r, sec, people, amount, round) { const l = Array.from({ length: 24 }, () => clap(r)); yield; for (let i = 0; i < people; i++) { const beat = between(r, .19, .30), pan = between(r, -.95, .95), g = between(r, .25, 1), n = Math.floor(sec / beat), first = r(); for (let k = 0; k < n; k++) { const t = (k + first + r() * .22) * beat, a = along(amount, t); if (r() < a) put(to, l[(i * 7 + k) % 24], { at: t, pan, gain: g * (.5 + .5 * a), round }); } if (i % 6 === 5) yield; } }
// A basket at home: a wall of voices that comes at once and takes its time to go. big: 0 for two points, 1 for a dunk
export function* cheer(r, i, big = 1) {
  const sec = big ? 4.2 : 2.6, to = both(sec), l = yield* choir(r, big ? 30 : 20, ['yeah', 'woo', 'aah', 'yeah', 'aah', 'woo', 'hey']); yield* scatter(to, r, l, big ? 300 : 130, () => .02 + (r() < .55 ? r() * .35 : Math.pow(r(), 1.5) * (sec - 1.6)));
  const claps = both(sec); yield* applause(claps, r, sec - .3, big ? 60 : 45, [[0, 0], [.4, .5], [1, 1], [sec - 1.2, .6], [sec - .3, .1]]); for (let c = 0; c < 2; c++) lay(to[c], claps[c], { gain: 5 }); for (let k = 0; k < (big ? 4 : 1); k++) put(to, fingers(r), { at: between(r, .4, sec - 1.4), pan: between(r, -.8, .8), gain: between(r, .12, .3) }); yield;
  yield* dull(to, 5200); return close(to.map(x => shape(x, [[0, 1], [sec * .4, .9], [sec, .15]])), .004, .7);
}
export const yay = (r, i) => cheer(r, i, 0);
function* together(r, kind, { sec, n, copies, spread, top, slow, fast }) { const to = both(sec), l = yield* choir(r, n, [kind]); yield* scatter(to, r, l, copies, () => Math.pow(r(), 1.4) * spread, { slow, fast }); yield* dull(to, top); return close(to, .005, .35); }
export const groan = r => together(r, 'aww', { sec: 2.1, n: 22, copies: 170, spread: .34, top: 3000 });
export const ooh = r => together(r, 'ooh', { sec: 1.7, n: 22, copies: 170, spread: .26, top: 3400 });
export function* boo(r) { const to = both(3.6), l = yield* choir(r, 20, ['boo']); yield* scatter(to, r, l, 150, () => Math.pow(r(), 1.3) * 1.2); put(to, fingers(r), { at: 1, pan: between(r, -.7, .7), gain: .2 }); yield* dull(to, 2600); return close(to, .01, .6); }
// one fan who can be told from the rest
export function* fan(r, i) { const k = ['woo', 'hey', 'yeah', null, 'aah', 'hey', null, 'woo'][i % 8], x = k ? shout(r, k) : fingers(r); yield; const y = blank(x.length / RATE + .15); lay(y, x); lay(y, filter(x.slice(), 'low', 1600), { at: .06, gain: .3 }); return [fade(filter(y, 'low', 4800), .002, .1)]; }
// --------------------------------------------------------------- without end: these go round, and what runs over the end goes on at the beginning
// People talking: no words, only their rhythm. Nobody stands out, because it comes round every few seconds. See fan() for those who do
function babble(r) {
  const sec = between(r, 1.6, 3), who = person(r), beat = between(r, .15, .24), pitch = [], loud = [], mouth = []; let t = 0; const top = between(r, 1, 1.35); while (t < sec - .1) { const on = r() < .84 ? between(r, .5, 1) : 0, d = beat * between(r, .7, 1.4); pitch.push([t, top * between(r, .85, 1.15) * (1 - .2 * t / sec)]); loud.push([t, on * .15], [t + d * .4, on], [t + d * .8, on * .4]); mouth.push([t, pick(r, ['n', 'x', 'i', 'u'])], [t + d * .45, pick(r, ['a', 'e', 'o', 'x', 'i'])]); t += d; } loud.push([sec, 0]); return voice(r, who, { sec, pitch, loud, mouth, hoarse: .1, air: .12 });
}
export function* murmur(r) {
  const sec = 9, to = both(sec), l = []; for (let i = 0; i < 34; i++) { l.push(babble(r)); yield; } yield* scatter(to, r, l, 420, () => r() * sec, { round: true, slow: .88, fast: 1.14 }); yield* seamless(to, 2300); return to;
}
// everybody on his feet
export function* roar(r) { const sec = 7, to = both(sec), l = yield* choir(r, 36, ['aah', 'woo', 'yeah', 'aah']); yield* scatter(to, r, l, 520, () => r() * sec, { round: true }); for (let k = 0; k < 6; k++) put(to, fingers(r), { at: r() * sec, pan: between(r, -.9, .9), gain: between(r, .15, .4), round: true }); yield* seamless(to, 4600); return to; }
export function* clapping(r) { const sec = 6, to = both(sec); yield* applause(to, r, sec, 90, [[0, 1]], true); yield* seamless(to, 6500); return to; }
// The low-pass for a sound that goes round: it runs through the end first, so that it is already swinging at the beginning
function* seamless(chans, f) { for (const x of chans) for (const [kind, h] of [['low', f], ['high', 110]]) { const F = new Filter(kind, h, .6), n = x.length; for (let i = n - RATE / 4 | 0; i < n; i++) F.next(x[i]); for (let i = 0; i < n; i++) x[i] = F.next(x[i]); yield; } }
// --------------------------------------------------------------- together, on the beat
// what the building shouts: syllables as [beats in, how, how loud], and claps, for a round of so many beats
const CHANTS = {
  defense: { bpm: 100, beats: 4, says: [[0, 'de', 1], [.72, 'fense', 2.6]], claps: [2, 3] },
  clapping: { bpm: 126, beats: 8, says: [[7, 'hey', 1.6]], claps: [0, 1, 2, 2.5, 3, 4, 4.5, 5, 5.5, 6, 7] },
  go: { bpm: 108, beats: 4, says: [[0, 'lets', 1.8], [1, 'go', 1.5]], claps: [2, 2.5, 3] }
};
const SAYS = {
  de: r => ({ sec: .36, pitch: [[0, 1.5], [.08, 1.7], [.36, 1.5]], loud: [[0, 0], [.02, .8], [.07, 1], [.27, .8], [.36, 0]], mouth: [[0, 'n'], [.05, 'i'], [.36, 'i']], hoarse: .25, hiss: [[0, .02, 3200, .5]] }),
  fense: r => ({ sec: .62, pitch: [[0, 1.55], [.15, 1.6], [.45, 1.25]], loud: [[0, 0], [.07, 0], [.11, 1], [.27, .9], [.36, .45], [.44, 0], [.62, 0]], mouth: [[0, 'e'], [.27, 'e'], [.34, 'n'], [.62, 'n']], hoarse: .25, hiss: [[0, .09, 3600, .30], [.41, .6, 6200, .55]] }),
  lets: r => ({ sec: .42, pitch: [[0, 1.5], [.1, 1.65], [.42, 1.5]], loud: [[0, 0], [.05, .5], [.09, 1], [.24, .8], [.29, 0], [.42, 0]], mouth: [[0, 'n'], [.07, 'e'], [.42, 'e']], hoarse: .25, hiss: [[.29, .42, 6000, .5]] }),
  go: r => ({ sec: .55, pitch: [[0, 1.6], [.1, 1.75], [.55, 1.2]], loud: [[0, 0], [.02, .4], [.07, 1], [.36, .8], [.55, 0]], mouth: [[0, 'u'], [.08, 'o'], [.5, 'u']], hoarse: .25, hiss: [[0, .02, 1500, .5]] }),
  hey: r => SHOUTS.hey(r)
};
function* chant(r, { bpm, beats, says, claps }) {
  const beat = 60 / bpm, sec = beats * beat, to = both(sec), late = () => clamp((r() + r() + r() - 1.5) * .11 + .03, -.04, .16); for (const [t, k, gain] of says) { const l = []; for (let i = 0; i < 20; i++) { l.push(voice(r, person(r), SAYS[k](r))); if (i % 2) yield; } yield* scatter(to, r, l, 150, () => t * beat + late(), { round: true, slow: .95, fast: 1.06, gain }); }
  const hits = Array.from({ length: 20 }, () => clap(r)); for (const t of claps) { for (let i = 0; i < 120; i++) put(to, hits[i % 20], { at: t * beat + late() * .7, pan: between(r, -.95, .95), gain: between(r, 1, 3.4), round: true }); yield; } yield* seamless(to, 4400); return to;
}
export const defense = r => chant(r, CHANTS.defense), rhythm = r => chant(r, CHANTS.clapping), letsGo = r => chant(r, CHANTS.go);
